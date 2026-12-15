// Product Workflow — local-first linked document builder.
// Everything runs in this tab. No fetch/XHR is used anywhere (and CSP connect-src 'none'
// would block it). Data lives only in the folder you pick or in this browser's IndexedDB.

import { h, clear, debounce, toast, slugify, toKey, KEY_RE, downloadBlob, todayISO } from './util.js';
import { Resolver, newDoc, newField, normalizeDoc, rewriteDocRefs, FIELD_TYPES, FIELD_MODES } from './engine/model.js';
import { render as renderTemplate, compile, FILTER_NAMES } from './engine/template.js';
import { markdownToHtml, sentinelsToText, standaloneHtml } from './render/html.js';
import { markdownToDocx } from './render/docx.js';
import { makeZip } from './render/zip.js';
import { IdbStore, FsStore, fsSupported, getSavedDirHandle, forgetDirHandle } from './storage/stores.js';
import { BLANK_TEMPLATES, STARTER_KITS } from './starter.js';

const MODE_KEY = 'pw.storageMode';
const AUTO_OUT_KEY = 'pw.autoWriteOutputs';
const BACKUP_FORMAT = 'product-workflow/backup@1';

const state = {
  store: null,
  docs: new Map(),
  selectedId: null,
  filter: '',
  resolver: null,
  pending: new Set(),
  saving: 0,
  lastError: '',
  autoOutputs: safeLS(AUTO_OUT_KEY) === '1',
};

const $ = id => document.getElementById(id);

function safeLS(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k);
    if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
  } catch { /* storage disabled */ }
  return null;
}

// ------------------------------------------------------------------ resolver

function resolver() {
  if (!state.resolver) state.resolver = new Resolver(state.docs);
  return state.resolver;
}
function invalidate() { state.resolver = null; }

function sortedDocs() {
  return [...state.docs.values()].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
}

/** Render a document's body. Returns markdown with missing-value sentinels. */
function renderDoc(id) {
  const doc = state.docs.get(id);
  const res = resolver().result(id);
  const missing = [];
  const out = renderTemplate(doc.body, res.lookup, {
    onMissing: (p) => { missing.push(p); return `\u0001${missing.length - 1}\u0002`; },
  });
  return { md: out.text, missing, templateErrors: out.errors, linkErrors: res.errors };
}

function outputNames() {
  const names = new Map();
  const used = new Map();
  for (const d of sortedDocs()) {
    const base = slugify(d.title, 'document');
    const n = (used.get(base) || 0) + 1;
    used.set(base, n);
    names.set(d.id, n === 1 ? base : `${base}-${d.id.slice(-6)}`);
  }
  return names;
}

// ------------------------------------------------------------------ persistence

const flushSaves = debounce(() => doFlush(), 500);

function markChanged(doc, { structural = false } = {}) {
  doc.updatedAt = new Date().toISOString();
  state.pending.add(doc.id);
  invalidate();
  setSaveStatus('Unsaved changes…');
  flushSaves();
  if (structural) renderAll(); else refreshLive();
}

async function doFlush() {
  if (!state.store || !state.pending.size) return;
  const ids = [...state.pending];
  state.pending.clear();
  state.saving++;
  setSaveStatus('Saving…');
  try {
    for (const id of ids) {
      const d = state.docs.get(id);
      if (d) await state.store.save(d);
    }
    if (state.autoOutputs && state.store.canWriteOutputs) {
      const affected = new Set(ids);
      for (const id of ids) resolver().dependents(id).forEach(x => affected.add(x));
      await writeOutputs([...affected].filter(id => state.docs.has(id)), { quiet: true });
    }
    state.lastError = '';
    setSaveStatus(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
  } catch (e) {
    ids.forEach(id => state.pending.add(id));
    state.lastError = e.message || String(e);
    setSaveStatus('Save failed', true);
    toast(`Could not save: ${state.lastError}`, 'error', 6000);
  } finally {
    state.saving--;
  }
}

function setSaveStatus(text, isError = false) {
  const el = $('save-status');
  el.textContent = text;
  el.classList.toggle('error', isError);
}

async function writeOutputs(ids, { quiet = false } = {}) {
  if (!state.store?.canWriteOutputs) return;
  const names = outputNames();
  let n = 0;
  for (const id of ids) {
    const r = renderDoc(id);
    await state.store.writeOutput(`${names.get(id)}.md`, sentinelsToText(r.md, r.missing));
    n++;
  }
  if (!quiet) toast(`Wrote ${n} file${n === 1 ? '' : 's'} to output/`, 'ok');
}

window.addEventListener('beforeunload', (e) => {
  if (state.pending.size || state.saving) { flushSaves.flush(); e.preventDefault(); e.returnValue = ''; }
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    flushSaves.flush();
    if (!state.pending.size) doFlush();
  }
});

// ------------------------------------------------------------------ storage setup

async function useStore(store, { copyFrom } = {}) {
  await store.open();
  const { docs, problems } = await store.list();
  if (copyFrom && copyFrom.length) {
    const existing = new Set(docs.map(d => d.id));
    const toCopy = copyFrom.filter(d => !existing.has(d.id));
    for (const d of toCopy) { await store.save(d); docs.push(d); }
    if (toCopy.length) toast(`Copied ${toCopy.length} document(s) into ${store.label}`, 'ok');
  }
  state.store = store;
  state.docs = new Map(docs.map(d => [d.id, d]));
  state.pending.clear();
  invalidate();
  if (!state.docs.has(state.selectedId)) state.selectedId = sortedDocs()[0]?.id || null;
  safeLS(MODE_KEY, store.kind);
  $('welcome').hidden = true;
  $('app').hidden = false;
  updateBadge();
  setSaveStatus(`${docs.length} document${docs.length === 1 ? '' : 's'} loaded`);
  if (problems.length) toast(`Some files were skipped: ${problems.slice(0, 2).join('; ')}${problems.length > 2 ? '…' : ''}`, 'error', 8000);
  renderAll();
}

function updateBadge() {
  const b = $('storage-badge');
  if (!state.store) { b.textContent = 'Not connected'; b.dataset.kind = ''; return; }
  b.textContent = state.store.label;
  b.dataset.kind = state.store.kind;
  b.title = state.store.kind === 'fs'
    ? 'Documents are saved as JSON files in the folder you chose.'
    : 'Documents are saved in this browser (IndexedDB). Use Export backup regularly.';
}

async function pickFolder() {
  const previous = state.store ? [...state.docs.values()] : null;
  let store;
  try {
    store = await FsStore.pick((msg) => confirm(msg));
  } catch (e) {
    if (e.name !== 'AbortError') toast(`Could not open folder: ${e.message}`, 'error', 6000);
    return;
  }
  let copyFrom = null;
  if (previous && previous.length && state.store?.kind === 'idb' &&
      confirm(`Copy your ${previous.length} document(s) from browser storage into “${store.dir.name}”?`)) copyFrom = previous;
  await flushPending();
  await useStore(store, { copyFrom });
}

async function useBrowserStorage() {
  const previous = state.store?.kind === 'fs' ? [...state.docs.values()] : null;
  let copyFrom = null;
  if (previous && previous.length && confirm(`Copy your ${previous.length} document(s) from the folder into browser storage?`)) copyFrom = previous;
  await flushPending();
  await useStore(new IdbStore(), { copyFrom });
}

async function flushPending() {
  if (state.pending.size) { flushSaves.flush(); await doFlush(); }
}

function showWelcome({ reconnect = null } = {}) {
  const w = clear($('welcome'));
  const supported = fsSupported();
  const cards = [];

  if (reconnect) {
    cards.push(h('div', { class: 'card choice primary' },
      h('h3', null, 'Reconnect your folder'),
      h('p', null, `Your browser needs permission again to read and write “${reconnect.name}”.`),
      h('button', {
        class: 'btn primary', type: 'button', onclick: async () => {
          try {
            const s = new FsStore(reconnect);
            await s.ensurePermission(true);
            await useStore(s);
          } catch (e) { toast(e.message, 'error', 6000); }
        },
      }, `Reconnect “${reconnect.name}”`),
    ));
  }

  cards.push(h('div', { class: `card choice${!reconnect && supported ? ' primary' : ''}` },
    h('h3', null, 'Use a folder on this computer'),
    h('p', null, 'Recommended. Each document is saved as a plain JSON file, and rendered Markdown goes into an output/ subfolder. You can back the folder up or sync it however you like.'),
    supported
      ? h('button', { class: 'btn primary', type: 'button', onclick: pickFolder }, 'Choose folder…')
      : h('p', { class: 'muted small' }, 'This browser does not support folder access (it is available in desktop Chrome, Edge, Opera and other Chromium browsers). Use browser storage instead.'),
  ));

  cards.push(h('div', { class: 'card choice' },
    h('h3', null, 'Use browser storage'),
    h('p', null, 'Works in every modern browser, including Firefox and Safari on iPhone and iPad. Data stays in this browser profile only, so use Export backup regularly.'),
    h('button', { class: 'btn', type: 'button', onclick: useBrowserStorage }, 'Use browser storage'),
  ));

  w.append(
    h('div', { class: 'welcome-inner' },
      h('h1', null, 'Product Workflow'),
      h('p', { class: 'lead' }, 'Build linked document templates: data you enter in one document flows into every document that links to it. Everything runs in your browser, and nothing is ever uploaded.'),
      h('div', { class: 'choices' }, cards),
      state.store ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { w.hidden = true; $('app').hidden = false; } }, 'Cancel') : null,
      h('p', { class: 'muted small privacy-note' }, 'Privacy: this page’s Content Security Policy blocks all outgoing network connections. After the first visit the app also works offline.'),
    ),
  );
  w.hidden = false;
  $('app').hidden = true;
}

// ------------------------------------------------------------------ rendering: sidebar

function renderAll() {
  renderSidebar();
  renderEditor();
  renderPreview();
}

function refreshLive() {
  renderSidebar();
  // update computed values shown next to fields
  const doc = state.docs.get(state.selectedId);
  if (doc) {
    const res = resolver().result(doc.id);
    document.querySelectorAll('[data-resolved-key]').forEach(el => paintResolved(el, res.fields[el.dataset.resolvedKey], doc.fields.find(f => f.key === el.dataset.resolvedKey)));
    const le = document.getElementById('link-errors');
    if (le) paintLinkErrors(le, res.errors);
    const te = document.getElementById('template-errors');
    if (te) paintTemplateErrors(te, doc.body);
  }
  renderPreview();
}

function renderSidebar() {
  const sb = clear($('sidebar'));
  if (!state.store) return;
  const r = resolver();

  const tplSelect = h('select', { class: 'input', 'aria-label': 'Template for new document' },
    BLANK_TEMPLATES.map(t => h('option', { value: t.id }, t.name)));
  sb.append(
    h('div', { class: 'sidebar-section' },
      h('div', { class: 'row gap' },
        tplSelect,
        h('button', {
          class: 'btn primary', type: 'button', title: 'Create a new document', onclick: () => {
            const t = BLANK_TEMPLATES.find(x => x.id === tplSelect.value) || BLANK_TEMPLATES[0];
            addDocs([t.build()]);
          },
        }, 'New'),
      ),
      starterKitPicker(),
    ),
  );

  const search = h('input', {
    class: 'input', type: 'search', placeholder: 'Filter documents…', value: state.filter, 'aria-label': 'Filter documents',
    oninput: (e) => { state.filter = e.target.value; renderDocList(list); },
  });
  const list = h('ul', { class: 'doc-list' });
  sb.append(h('div', { class: 'sidebar-section grow' }, search, list));
  renderDocList(list);

  const storageSec = h('div', { class: 'sidebar-section storage-section' },
    h('div', { class: 'small muted' }, state.store.kind === 'fs' ? 'Saving to folder' : 'Saving in this browser'),
  );
  if (state.store.kind === 'fs') {
    storageSec.append(
      h('button', { class: 'btn small block', type: 'button', onclick: () => writeOutputs([...state.docs.keys()]).catch(e => toast(e.message, 'error')) }, 'Write all to output/ (Markdown)'),
      h('label', { class: 'check small' },
        h('input', {
          type: 'checkbox', checked: state.autoOutputs,
          onchange: (e) => { state.autoOutputs = e.target.checked; safeLS(AUTO_OUT_KEY, e.target.checked ? '1' : '0'); },
        }),
        ' Update output/ automatically on save'),
      h('button', {
        class: 'btn small block ghost', type: 'button', onclick: async () => {
          await flushPending();
          try { await useStore(state.store); toast('Reloaded from folder', 'ok'); } catch (e) { toast(e.message, 'error'); }
        },
      }, 'Reload from folder'),
    );
  } else {
    storageSec.append(h('p', { class: 'small muted' }, 'Tip: Export backup regularly. Clearing site data deletes browser storage.'));
  }
  storageSec.append(h('button', { class: 'btn small block ghost', type: 'button', onclick: () => exportAllZip() }, 'Download all as ZIP (Markdown)'));
  sb.append(storageSec);

  function renderDocList(ul) {
    clear(ul);
    const q = state.filter.trim().toLowerCase();
    const docs = sortedDocs().filter(d => !q || d.title.toLowerCase().includes(q));
    if (!docs.length) {
      ul.append(h('li', { class: 'empty muted small' }, state.docs.size ? 'No matches.' : 'No documents yet. Create one above, or add the linked starter set.'));
      return;
    }
    for (const d of docs) {
      const res = r.result(d.id);
      const ups = d.links.length;
      const downs = r.directDependents(d.id).length;
      ul.append(h('li', null,
        h('button', {
          type: 'button', class: `doc-item${d.id === state.selectedId ? ' active' : ''}`,
          onclick: () => select(d.id),
        },
        h('span', { class: 'doc-title' }, d.title || 'Untitled'),
        h('span', { class: 'doc-meta' },
          ups ? h('span', { class: 'pill', title: `Pulls data from ${ups} document(s)` }, `↑${ups}`) : null,
          downs ? h('span', { class: 'pill', title: `${downs} document(s) pull data from this one` }, `↓${downs}`) : null,
          res.errors.length ? h('span', { class: 'pill warn', title: res.errors.join('\n') }, '!') : null,
        )),
      ));
    }
  }
}

function starterKitPicker() {
  const sel = h('select', { class: 'input', 'aria-label': 'Linked starter set' },
    STARTER_KITS.map(k => h('option', { value: k.id, title: k.description }, k.name)));
  return h('div', { class: 'row gap kit-row' },
    sel,
    h('button', {
      class: 'btn small', type: 'button', title: 'Add a set of documents that are already linked together',
      onclick: () => {
        const kit = STARTER_KITS.find(k => k.id === sel.value) || STARTER_KITS[0];
        addDocs(kit.build());
        toast(kit.hint, 'ok', 6000);
      },
    }, '+ Add set'),
  );
}

function select(id) {
  state.selectedId = id;
  renderAll();
  $('editor').scrollTop = 0;
}

function addDocs(docs) {
  for (const d of docs) { state.docs.set(d.id, d); state.pending.add(d.id); }
  invalidate();
  flushSaves();
  state.selectedId = docs[0].id;
  renderAll();
}

// ------------------------------------------------------------------ rendering: editor

function renderEditor() {
  const ed = clear($('editor'));
  const doc = state.docs.get(state.selectedId);
  if (!state.store) return;
  if (!doc) {
    ed.append(h('div', { class: 'empty-state' },
      h('h2', null, 'No document selected'),
      h('p', { class: 'muted' }, 'Create a document from the sidebar, or add a linked starter set: “Product idea evaluation” (idea brief → pressure test → validation → traction → pricing → go/no-go) or “Client → Engagement → Invoice”.'),
    ));
    return;
  }
  const r = resolver();
  const res = r.result(doc.id);

  // Header
  ed.append(h('div', { class: 'editor-head' },
    h('input', {
      class: 'title-input', value: doc.title, 'aria-label': 'Document title', maxlength: 300,
      oninput: (e) => { doc.title = e.target.value; markChanged(doc); },
    }),
    h('div', { class: 'row gap' },
      h('button', { class: 'btn small ghost', type: 'button', onclick: () => duplicateDoc(doc) }, 'Duplicate'),
      h('button', { class: 'btn small danger', type: 'button', onclick: () => deleteDoc(doc) }, 'Delete'),
    ),
  ));

  ed.append(linksCard(doc, res, r));
  ed.append(fieldsCard(doc, res, r));
  ed.append(templateCard(doc, r));
}

function linksCard(doc, res, r) {
  const others = sortedDocs().filter(d => d.id !== doc.id);
  const card = h('section', { class: 'card' },
    h('div', { class: 'card-head' },
      h('h2', null, 'Linked documents'),
      h('span', { class: 'muted small' }, 'This document can use fields from these'),
    ),
  );

  if (!doc.links.length) card.append(h('p', { class: 'muted small' }, 'No links yet. Add a link to pull data from another document.'));

  doc.links.forEach((link, idx) => {
    const target = state.docs.get(link.docId);
    card.append(h('div', { class: 'link-row' },
      h('input', {
        class: 'input mono alias', value: link.alias, title: 'Alias used in this document, e.g. {{client.legal_name}}', 'aria-label': 'Link alias',
        onchange: (e) => renameAlias(doc, idx, e.target.value),
      }),
      h('span', { class: 'arrow', 'aria-hidden': 'true' }, '→'),
      h('select', {
        class: 'input', 'aria-label': 'Linked document',
        onchange: (e) => { link.docId = e.target.value; markChanged(doc, { structural: true }); },
      },
      h('option', { value: '' }, '— choose document —'),
      others.map(o => h('option', { value: o.id, selected: o.id === link.docId }, o.title)),
      link.docId && !target ? h('option', { value: link.docId, selected: true }, '(missing document)') : null,
      ),
      target ? h('button', { class: 'btn small ghost', type: 'button', title: 'Open linked document', onclick: () => select(target.id) }, 'Open') : null,
      h('button', {
        class: 'btn small ghost icon', type: 'button', title: 'Remove link', 'aria-label': 'Remove link',
        onclick: () => { doc.links.splice(idx, 1); markChanged(doc, { structural: true }); },
      }, '×'),
    ));
  });

  card.append(h('div', { class: 'row gap wrap' },
    h('button', {
      class: 'btn small', type: 'button', disabled: !others.length,
      title: others.length ? '' : 'Create another document first',
      onclick: () => {
        const target = others.find(o => !doc.links.some(l => l.docId === o.id)) || others[0];
        let alias = toKey(target.title, 'linked');
        const taken = new Set([...doc.links.map(l => l.alias), ...doc.fields.map(f => f.key), 'today', 'doc']);
        let n = 2; const base = alias;
        while (taken.has(alias)) alias = `${base}_${n++}`;
        doc.links.push({ alias, docId: target.id });
        markChanged(doc, { structural: true });
      },
    }, '+ Add link'),
  ));

  const errBox = h('div', { id: 'link-errors' });
  paintLinkErrors(errBox, res.errors);
  card.append(errBox);

  const deps = r.directDependents(doc.id).map(id => state.docs.get(id));
  if (deps.length) {
    card.append(h('div', { class: 'used-by' },
      h('span', { class: 'muted small' }, 'Used by: '),
      deps.map(d => h('button', { class: 'chip', type: 'button', onclick: () => select(d.id) }, d.title)),
    ));
  }
  return card;
}

function paintLinkErrors(el, errors) {
  clear(el);
  if (errors.length) el.append(h('ul', { class: 'errors' }, errors.map(e => h('li', null, e))));
}

function fieldsCard(doc, res, r) {
  const card = h('section', { class: 'card' },
    h('div', { class: 'card-head' },
      h('h2', null, 'Fields'),
      h('span', { class: 'muted small' }, 'Use in the template as {{key}}'),
    ),
  );
  const paths = r.availablePaths(doc.id);
  const linkPaths = paths.filter(p => p.via && p.via !== 'built-in');

  if (!doc.fields.length) card.append(h('p', { class: 'muted small' }, 'No fields yet. Fields hold the data for this document. Other documents that link here can use them.'));

  doc.fields.forEach((f, idx) => {
    const row = h('div', { class: `field-row mode-${f.mode}` });
    const keyInput = h('input', {
      class: 'input mono key', value: f.key, title: 'Variable key', 'aria-label': 'Field key', spellcheck: 'false',
      onchange: (e) => renameKey(doc, idx, e.target.value),
    });
    const head = h('div', { class: 'field-head' },
      h('input', {
        class: 'input label', value: f.label, 'aria-label': 'Field label', placeholder: 'Label',
        oninput: (e) => { f.label = e.target.value; markChanged(doc); },
      }),
      keyInput,
      h('select', {
        class: 'input type', 'aria-label': 'Field type',
        onchange: (e) => { f.type = e.target.value; markChanged(doc, { structural: true }); },
      }, FIELD_TYPES.map(t => h('option', { value: t, selected: t === f.type }, { text: 'Text', longtext: 'Long text', number: 'Number', date: 'Date' }[t]))),
      h('select', {
        class: 'input mode', 'aria-label': 'Value source',
        onchange: (e) => { f.mode = e.target.value; markChanged(doc, { structural: true }); },
      }, FIELD_MODES.map(m => h('option', { value: m, selected: m === f.mode }, { manual: 'Manual', linked: 'Linked', formula: 'Formula' }[m]))),
      h('div', { class: 'field-tools' },
        h('button', { class: 'btn small ghost icon', type: 'button', title: 'Move up', 'aria-label': 'Move up', disabled: idx === 0, onclick: () => moveField(doc, idx, -1) }, '↑'),
        h('button', { class: 'btn small ghost icon', type: 'button', title: 'Move down', 'aria-label': 'Move down', disabled: idx === doc.fields.length - 1, onclick: () => moveField(doc, idx, 1) }, '↓'),
        h('button', {
          class: 'btn small ghost icon', type: 'button', title: 'Delete field', 'aria-label': 'Delete field',
          onclick: () => { if (confirm(`Delete field “${f.label}”? Templates that use {{${f.key}}} will show it as missing.`)) { doc.fields.splice(idx, 1); markChanged(doc, { structural: true }); } },
        }, '×'),
      ),
    );
    row.append(head);

    let control;
    if (f.mode === 'manual') {
      const common = {
        class: 'input value', 'aria-label': `${f.label} value`, dataset: { fieldKey: f.key },
        oninput: (e) => { f.value = e.target.value; markChanged(doc); },
      };
      if (f.type === 'longtext') control = h('textarea', { ...common, rows: 3, value: f.value });
      else if (f.type === 'date') control = h('input', { ...common, type: 'date', value: f.value });
      else if (f.type === 'number') control = h('input', { ...common, type: 'text', inputmode: 'decimal', value: f.value });
      else control = h('input', { ...common, type: 'text', value: f.value });
    } else if (f.mode === 'linked') {
      const known = linkPaths.some(p => p.path === f.source);
      control = h('select', {
        class: 'input value', 'aria-label': `${f.label} source`, dataset: { fieldKey: f.key },
        onchange: (e) => { f.source = e.target.value; markChanged(doc); },
      },
      h('option', { value: '' }, linkPaths.length ? '— choose a field from a linked document —' : '— add a link above first —'),
      linkPaths.map(p => h('option', { value: p.path, selected: p.path === f.source }, p.path)),
      f.source && !known ? h('option', { value: f.source, selected: true }, `${f.source} (not found)`) : null,
      );
    } else {
      control = h('input', {
        class: 'input value mono', type: 'text', value: f.formula, placeholder: 'e.g. rate * hours', spellcheck: 'false',
        'aria-label': `${f.label} formula`, dataset: { fieldKey: f.key },
        oninput: (e) => { f.formula = e.target.value; markChanged(doc); },
      });
    }
    const resolved = h('div', { class: 'resolved', dataset: { resolvedKey: f.key } });
    paintResolved(resolved, res.fields[f.key], f);
    row.append(h('div', { class: 'field-body' }, control, resolved));
    card.append(row);
  });

  card.append(h('div', { class: 'row gap wrap' },
    h('button', {
      class: 'btn small', type: 'button', onclick: () => {
        const taken = new Set([...doc.fields.map(x => x.key), ...doc.links.map(l => l.alias), 'today', 'doc']);
        let key = 'new_field'; let n = 2;
        while (taken.has(key)) key = `new_field_${n++}`;
        doc.fields.push(newField('New field', key));
        markChanged(doc, { structural: true });
        requestAnimationFrame(() => {
          const rows = document.querySelectorAll('.field-row .label');
          const last = rows[rows.length - 1];
          if (last) { last.focus(); last.select(); }
        });
      },
    }, '+ Add field'),
    h('details', { class: 'help small' },
      h('summary', null, 'How fields work'),
      h('ul', null,
        h('li', null, h('b', null, 'Manual'), ': type the value here.'),
        h('li', null, h('b', null, 'Linked'), ': copies a value from a linked document and updates automatically when that value changes.'),
        h('li', null, h('b', null, 'Formula'), ': arithmetic on other fields, e.g. ', h('code', null, 'round(rate * hours * 1.2, 2)'), '. Functions: round, floor, ceil, abs, min, max, sum, if(test, a, b), and, or, not. Comparisons (>=, <, == …) give 1 (true) or 0 (false).'),
        h('li', null, 'Fields are evaluated top to bottom, so a field can only use fields above it.'),
        h('li', null, 'Renaming a key or link alias updates every template and formula that uses it.'),
      ),
    ),
  ));
  return card;
}

function paintResolved(el, info, field) {
  clear(el);
  el.className = 'resolved';
  if (!info || !field) return;
  if (info.error) { el.classList.add('err'); el.textContent = info.error; return; }
  if (field.mode === 'manual' && !String(field.value).includes('{{')) {
    if (info.missing) { el.classList.add('missing'); el.textContent = 'No value yet'; }
    return;
  }
  if (info.missing) { el.classList.add('missing'); el.textContent = field.mode === 'formula' ? 'Waiting for input values' : 'Source has no value yet'; return; }
  el.classList.add('ok');
  el.append(h('span', { class: 'muted' }, '= '), String(info.value));
}

function templateCard(doc, r) {
  const ta = h('textarea', {
    class: 'input template mono', rows: 16, value: doc.body, spellcheck: 'false', 'aria-label': 'Template (Markdown)',
    oninput: (e) => { doc.body = e.target.value; markChanged(doc); },
  });
  const paths = r.availablePaths(doc.id);
  const insert = h('select', {
    class: 'input', 'aria-label': 'Insert variable',
    onchange: (e) => {
      const v = e.target.value;
      if (!v) return;
      const snippet = `{{${v}}}`;
      const s = ta.selectionStart ?? ta.value.length, en = ta.selectionEnd ?? s;
      ta.setRangeText(snippet, s, en, 'end');
      ta.focus();
      ta.dispatchEvent(new Event('input'));
      e.target.value = '';
    },
  },
  h('option', { value: '' }, 'Insert variable…'),
  groupPaths(paths).map(([group, items]) => h('optgroup', { label: group }, items.map(p => h('option', { value: p.path }, p.path)))),
  );
  const errs = h('div', { id: 'template-errors' });
  paintTemplateErrors(errs, doc.body);
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' },
      h('h2', null, 'Template'),
      h('div', { class: 'row gap' }, insert),
    ),
    ta,
    errs,
    h('details', { class: 'help small' },
      h('summary', null, 'Template syntax'),
      h('ul', null,
        h('li', null, h('code', null, '{{field}}'), ', ', h('code', null, '{{alias.field}}'), ', ', h('code', null, '{{alias.alias2.field}}'), ' insert values. Built-ins: ', h('code', null, '{{today}}'), ', ', h('code', null, '{{doc.title}}'), '.'),
        h('li', null, 'Filters: ', FILTER_NAMES.map((f, i) => [i ? ', ' : '', h('code', null, f)]), '. Examples: ', h('code', null, '{{start_date | date}}'), ', ', h('code', null, '{{total | currency:"EUR"}}'), ', ', h('code', null, '{{total | currency:currency}}'), ', ', h('code', null, '{{name | default:"—"}}'), '.'),
        h('li', null, 'Conditions: ', h('code', null, '{{#if field}}…{{else}}…{{/if}}'), ', ', h('code', null, '{{#unless field}}…{{/unless}}'), '.'),
        h('li', null, 'Markdown: # headings, **bold**, *italic*, lists, > quotes, tables, ---.'),
      ),
    ),
  );
}

function groupPaths(paths) {
  const groups = new Map();
  for (const p of paths) {
    const g = p.via === 'built-in' ? 'Built-in' : p.via ? `From “${p.via}”` : 'This document';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(p);
  }
  return [...groups.entries()];
}

function paintTemplateErrors(el, body) {
  clear(el);
  const { errors } = compile(body);
  if (errors.length) el.append(h('ul', { class: 'errors' }, errors.map(e => h('li', null, e))));
}

// ------------------------------------------------------------------ field / alias operations

function moveField(doc, idx, dir) {
  const j = idx + dir;
  if (j < 0 || j >= doc.fields.length) return;
  [doc.fields[idx], doc.fields[j]] = [doc.fields[j], doc.fields[idx]];
  markChanged(doc, { structural: true });
}

/** All alias chains by which `fromDoc` reaches `targetId`, e.g. ["engagement.client"]. */
function aliasChains(fromDoc, targetId, depth = 0, seen = new Set()) {
  if (depth > 5 || seen.has(fromDoc.id)) return [];
  const out = [];
  const nextSeen = new Set(seen).add(fromDoc.id);
  for (const l of fromDoc.links) {
    if (l.docId === targetId) out.push(l.alias);
    const sub = state.docs.get(l.docId);
    if (sub) for (const c of aliasChains(sub, targetId, depth + 1, nextSeen)) out.push(`${l.alias}.${c}`);
  }
  return out;
}

/** Rewrite references to `<chain>.<oldName>` across documents that reach `doc`. */
function propagateRename(doc, oldName, newName) {
  let touched = 0;
  for (const other of state.docs.values()) {
    if (other.id === doc.id) continue;
    let changed = false;
    for (const chain of aliasChains(other, doc.id)) {
      if (rewriteDocRefs(other, `${chain}.${oldName}`, `${chain}.${newName}`)) changed = true;
    }
    if (changed) { touched++; other.updatedAt = new Date().toISOString(); state.pending.add(other.id); }
  }
  return touched;
}

function renameKey(doc, idx, raw) {
  const f = doc.fields[idx];
  let key = KEY_RE.test(raw) ? raw : toKey(raw);
  const taken = new Set([...doc.fields.filter((_, i) => i !== idx).map(x => x.key), ...doc.links.map(l => l.alias), 'today', 'doc']);
  if (taken.has(key)) { toast(`“${key}” is already used in this document`, 'error'); renderEditor(); return; }
  if (key === f.key) { renderEditor(); return; }
  const old = f.key;
  f.key = key;
  rewriteDocRefs(doc, old, key);
  const touched = propagateRename(doc, old, key);
  if (touched) toast(`Renamed ${old} → ${key} here and in ${touched} linked document(s)`, 'ok');
  markChanged(doc, { structural: true });
}

function renameAlias(doc, idx, raw) {
  const link = doc.links[idx];
  let alias = KEY_RE.test(raw) ? raw : toKey(raw, 'linked');
  const taken = new Set([...doc.links.filter((_, i) => i !== idx).map(l => l.alias), ...doc.fields.map(f => f.key), 'today', 'doc']);
  if (taken.has(alias)) { toast(`“${alias}” is already used in this document`, 'error'); renderEditor(); return; }
  if (alias === link.alias) { renderEditor(); return; }
  const old = link.alias;
  link.alias = alias;
  rewriteDocRefs(doc, old, alias);
  propagateRename(doc, old, alias);
  markChanged(doc, { structural: true });
}

function duplicateDoc(doc) {
  const copy = normalizeDoc(JSON.parse(JSON.stringify(doc)));
  const fresh = newDoc();
  copy.id = fresh.id;
  copy.title = `${doc.title} (copy)`;
  copy.createdAt = copy.updatedAt = fresh.createdAt;
  addDocs([copy]);
}

async function deleteDoc(doc) {
  const deps = resolver().directDependents(doc.id).map(id => state.docs.get(id).title);
  const msg = deps.length
    ? `Delete “${doc.title}”?\n\nThese documents link to it and will show missing values:\n• ${deps.join('\n• ')}`
    : `Delete “${doc.title}”?`;
  if (!confirm(`${msg}\n\nThis cannot be undone (except from a backup).`)) return;
  state.docs.delete(doc.id);
  state.pending.delete(doc.id);
  invalidate();
  try { await state.store.remove(doc.id); } catch (e) { toast(`Could not delete file: ${e.message}`, 'error'); }
  state.selectedId = sortedDocs()[0]?.id || null;
  renderAll();
}

// ------------------------------------------------------------------ preview & exports

function renderPreview() {
  const pv = clear($('preview'));
  const doc = state.docs.get(state.selectedId);
  if (!state.store || !doc) return;
  const out = renderDoc(doc.id);
  const uniqueMissing = [...new Set(out.missing)];

  const exportBtn = (label, title, fn) => h('button', { class: 'btn small', type: 'button', title, onclick: fn }, label);
  const bar = h('div', { class: 'preview-bar' },
    h('span', { class: 'preview-label' }, 'Preview'),
    h('div', { class: 'row gap wrap' },
      exportBtn('Markdown', 'Download as .md', () => exportDoc(doc, 'md')),
      exportBtn('Word', 'Download as .docx', () => exportDoc(doc, 'docx')),
      exportBtn('PDF', 'Opens the print dialog. Choose “Save as PDF”.', () => printDoc(doc)),
      exportBtn('HTML', 'Download as a standalone .html file', () => exportDoc(doc, 'html')),
      exportBtn('JSON', 'Download the resolved field values as JSON', () => exportDoc(doc, 'json')),
      state.store.canWriteOutputs
        ? h('button', { class: 'btn small primary', type: 'button', title: 'Write rendered Markdown into output/ in your folder', onclick: () => writeOutputs([doc.id]).catch(e => toast(e.message, 'error')) }, 'Save to output/')
        : null,
    ),
  );
  pv.append(bar);

  if (uniqueMissing.length) {
    pv.append(h('div', { class: 'missing-bar' },
      h('span', null, `${uniqueMissing.length} value${uniqueMissing.length === 1 ? '' : 's'} still empty: `),
      uniqueMissing.slice(0, 12).map(p => h('button', {
        class: 'chip warn', type: 'button', title: 'Go to the field that supplies this value',
        onclick: () => jumpToSource(doc, p),
      }, p)),
      uniqueMissing.length > 12 ? h('span', { class: 'muted' }, ` +${uniqueMissing.length - 12} more`) : null,
    ));
  }

  const paper = h('article', { class: 'paper', onclick: confirmExternalLink });
  // markdownToHtml escapes every text node; only whitelisted tags are produced.
  paper.innerHTML = markdownToHtml(out.md, out.missing, { placeholders: 'mark' });
  pv.append(paper);
}

/**
 * Links in documents never open silently: the full address is shown first, because a
 * template can put field values into a URL (e.g. https://site/?name={{client.name}}).
 */
function confirmExternalLink(e) {
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  e.preventDefault();
  const href = a.getAttribute('href');
  if (!/^(https?:|mailto:)/i.test(href)) return;
  let shown = href;
  try { shown = decodeURI(href); } catch { /* keep raw */ }
  const ok = confirm(`This link leaves Product Workflow and opens:\n\n${shown}\n\nAnything in this address (including values filled in from your documents) will be visible to that site. Open it?`);
  if (ok) window.open(href, '_blank', 'noopener,noreferrer');
}

/** Navigate to whichever document/field supplies `path` (following link aliases). */
function jumpToSource(doc, path) {
  const parts = path.split('.');
  let cur = doc;
  while (parts.length > 1) {
    const link = cur.links.find(l => l.alias === parts[0]);
    const next = link && state.docs.get(link.docId);
    if (!next) break;
    cur = next;
    parts.shift();
  }
  if (cur.id !== state.selectedId) select(cur.id);
  requestAnimationFrame(() => {
    const el = document.querySelector(`[data-field-key="${CSS.escape(parts[0])}"]`);
    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); }
    else toast(`“${parts.join('.')}” is not a field in “${cur.title}”`, 'info');
  });
}

function exportDoc(doc, kind) {
  const out = renderDoc(doc.id);
  const base = outputNames().get(doc.id) || slugify(doc.title);
  if (kind === 'md') {
    downloadBlob(new Blob([sentinelsToText(out.md, out.missing)], { type: 'text/markdown;charset=utf-8' }), `${base}.md`);
  } else if (kind === 'docx') {
    downloadBlob(markdownToDocx(out.md, out.missing, doc.title), `${base}.docx`);
  } else if (kind === 'html') {
    const body = markdownToHtml(out.md, out.missing, { placeholders: 'text' });
    downloadBlob(new Blob([standaloneHtml(doc.title, body)], { type: 'text/html;charset=utf-8' }), `${base}.html`);
  } else if (kind === 'json') {
    const res = resolver().result(doc.id);
    const data = { title: doc.title, generatedAt: new Date().toISOString(), values: plain(res.ctx), missing: [...new Set(out.missing)] };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${base}.data.json`);
  }
  if (out.missing.length) toast(`Exported with ${new Set(out.missing).size} empty value(s), marked as [name]`, 'info', 4500);
}

function plain(obj) {
  // Convert the null-prototype context into a plain JSON-friendly object.
  return JSON.parse(JSON.stringify(obj));
}

function printDoc(doc) {
  const out = renderDoc(doc.id);
  const root = $('print-root');
  root.innerHTML = markdownToHtml(out.md, out.missing, { placeholders: 'text' });
  const prevTitle = document.title;
  document.title = doc.title; // becomes the suggested PDF file name
  document.body.classList.add('printing');
  const done = () => {
    document.body.classList.remove('printing');
    document.title = prevTitle;
    clear(root);
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 30);
}

function exportAllZip() {
  if (!state.docs.size) { toast('Nothing to export yet'); return; }
  const names = outputNames();
  const files = sortedDocs().map(d => {
    const r = renderDoc(d.id);
    return { name: `${names.get(d.id)}.md`, data: sentinelsToText(r.md, r.missing) };
  });
  downloadBlob(new Blob([makeZip(files)], { type: 'application/zip' }), `product-workflow-output-${todayISO()}.zip`);
}

// ------------------------------------------------------------------ backup

function exportBackup() {
  if (!state.store) { toast('Choose a storage option first'); return; }
  const data = {
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    documents: sortedDocs(),
  };
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `product-workflow-backup-${todayISO()}.json`);
  toast(`Backup downloaded (${state.docs.size} documents)`, 'ok');
}

async function importBackup(file) {
  if (!state.store) { toast('Choose a storage option first'); return; }
  if (file.size > 50 * 1024 * 1024) { toast('That file is too large to be a backup', 'error'); return; }
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('That file is not valid JSON', 'error'); return; }
  const raw = Array.isArray(data) ? data : Array.isArray(data?.documents) ? data.documents
    : (data && data.id && data.fields) ? [data] : null;
  if (!raw) { toast('No documents found in that file', 'error'); return; }
  const docs = [];
  let bad = 0;
  for (const r of raw) { try { docs.push(normalizeDoc(r)); } catch { bad++; } }
  const clashes = docs.filter(d => state.docs.has(d.id)).length;
  const msg = `Import ${docs.length} document(s)${bad ? ` (${bad} invalid entries will be skipped)` : ''}?` +
    (clashes ? `\n\n${clashes} have the same ID as existing documents and will REPLACE them.` : '');
  if (!docs.length || !confirm(msg)) return;
  for (const d of docs) { state.docs.set(d.id, d); state.pending.add(d.id); }
  invalidate();
  flushSaves.flush();
  await doFlush();
  if (!state.docs.has(state.selectedId)) state.selectedId = docs[0].id;
  renderAll();
  toast(`Imported ${docs.length} document(s)`, 'ok');
}

// ------------------------------------------------------------------ boot

function wireTopbar() {
  $('btn-export-backup').addEventListener('click', exportBackup);
  $('btn-import-backup').addEventListener('click', () => $('import-input').click());
  $('import-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) await importBackup(file);
  });
  $('btn-storage').addEventListener('click', async () => {
    await flushPending();
    showWelcome();
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* offline support unavailable */ });
  });
}

async function boot() {
  wireTopbar();
  registerServiceWorker();
  const mode = safeLS(MODE_KEY);
  try {
    if (mode === 'fs' && fsSupported()) {
      const handle = await getSavedDirHandle();
      if (handle) {
        const s = new FsStore(handle);
        if ((await s.permission()) === 'granted') { await useStore(s); return; }
        showWelcome({ reconnect: handle });
        return;
      }
    } else if (mode === 'idb') {
      await useStore(new IdbStore());
      return;
    }
  } catch (e) {
    toast(`Could not reopen storage: ${e.message}`, 'error', 6000);
    if (e.name === 'NotFoundError') await forgetDirHandle();
  }
  showWelcome();
}

boot();
