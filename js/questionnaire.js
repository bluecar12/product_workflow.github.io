// Questionnaire page: answer the questions; answers autosave to the storage chosen on the landing page.

import { h, uid, debounce, toast, downloadBlob, slugify, todayISO } from './util.js';
import { reopenStore, normalizeEntry, ENTRY_FORMAT } from './storage/stores.js';
import { QUESTIONS, isAnswered, questionDone } from './questions.js';
import { registerServiceWorker } from './sw-register.js';

const BACKUP_FORMAT = 'product-workflow/backup@2';
const $ = id => document.getElementById(id);

const state = { store: null, entries: [], current: null, dirty: false };

// ------------------------------------------------------------------ entries

function newEntry() {
  const now = new Date().toISOString();
  return { format: ENTRY_FORMAT, id: uid('idea'), title: '', answers: {}, createdAt: now, updatedAt: now };
}

function displayTitle(e) {
  return e.title.trim() || `Untitled (${new Date(e.createdAt).toLocaleDateString()})`;
}

function answer(qid, fid) { return state.current.answers[qid]?.[fid] ?? ''; }

function setAnswer(qid, fid, value) {
  const a = state.current.answers;
  (a[qid] ||= {})[fid] = value;
  changed();
}

function changed() {
  state.current.updatedAt = new Date().toISOString();
  state.dirty = true;
  if (!state.entries.includes(state.current)) state.entries.unshift(state.current);
  setStatus('Saving…');
  save();
  updateProgress();
}

const save = debounce(async () => {
  const entry = state.current;
  try {
    await state.store.save(entry, toMarkdown(entry));
    state.dirty = false;
    setStatus(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    refreshPicker();
  } catch (e) {
    setStatus('Not saved', true);
    toast(`Couldn’t save: ${e.message}`, 'error', 6000);
  }
}, 500);

function setStatus(text, error = false) {
  const el = $('save-status');
  el.textContent = text;
  el.classList.toggle('error', error);
}

window.addEventListener('beforeunload', (e) => {
  if (state.dirty) { save.flush(); e.preventDefault(); e.returnValue = ''; }
});

// ------------------------------------------------------------------ rendering

function render() {
  const main = $('main');
  main.replaceChildren(
    h('div', { class: 'picker card' },
      h('label', { class: 'small muted', for: 'entry-select' }, 'Exploration'),
      h('div', { class: 'row' },
        h('select', { id: 'entry-select', class: 'input', onchange: (e) => openEntry(e.target.value) }),
        h('button', { class: 'btn', type: 'button', onclick: () => { save.flush(); state.current = newEntry(); render(); $('title').focus(); } }, '+ New'),
      ),
      h('input', {
        id: 'title', class: 'input title', type: 'text', maxlength: 200, value: state.current.title,
        placeholder: 'Give this exploration a name (optional)', 'aria-label': 'Exploration name',
        oninput: (e) => { state.current.title = e.target.value; changed(); },
      }),
      h('div', { class: 'progress' },
        h('div', { class: 'bar' }, h('span', { id: 'progress-fill' })),
        h('span', { id: 'progress-text', class: 'small muted' }),
      ),
    ),
    ...QUESTIONS.map((q, i) => questionCard(q, i)),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', type: 'button', onclick: downloadMarkdown }, 'Download answers (.md)'),
      h('button', { class: 'btn', type: 'button', onclick: printPdf }, 'Save as PDF'),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn danger', type: 'button', onclick: deleteCurrent }, 'Delete'),
    ),
    h('footer', { class: 'backup small muted' },
      h('span', null, 'Backup: '),
      h('button', { class: 'linkish', type: 'button', onclick: exportBackup }, 'Export all answers'),
      ' · ',
      h('button', { class: 'linkish', type: 'button', onclick: () => $('import-input').click() }, 'Import a backup'),
    ),
  );
  refreshPicker();
  updateProgress();
}

function questionCard(q, i) {
  return h('section', { class: 'card question', id: `q-${q.id}` },
    h('div', { class: 'q-head' },
      h('span', { class: 'q-num', dataset: { q: q.id } }, String(i + 1)),
      h('h2', null, q.title),
    ),
    h('p', { class: 'guidance' }, q.guidance),
    q.fields.map(f => fieldControl(q, f)),
  );
}

function fieldControl(q, f) {
  const id = `${q.id}__${f.id}`;
  const value = answer(q.id, f.id);
  const wrap = h('div', { class: 'field' });

  if (f.type === 'long' || f.type === 'short') {
    wrap.append(
      h('label', { for: id }, f.label),
      f.type === 'long'
        ? h('textarea', { id, class: 'input', rows: f.rows || 4, value, oninput: (e) => setAnswer(q.id, f.id, e.target.value) })
        : h('input', { id, class: 'input', type: 'text', value, oninput: (e) => setAnswer(q.id, f.id, e.target.value) }),
    );
  } else if (f.type === 'choice') {
    const warn = h('p', { class: 'warn small', hidden: !(f.warnIf && value === f.warnIf) }, f.warning || '');
    wrap.append(
      h('fieldset', null,
        h('legend', null, f.label),
        h('div', { class: 'options' }, f.options.map(opt => h('label', { class: 'option' },
          h('input', {
            type: 'radio', name: id, value: opt, checked: value === opt,
            onchange: () => { setAnswer(q.id, f.id, opt); warn.hidden = !(f.warnIf && opt === f.warnIf); },
          }),
          h('span', null, opt),
        ))),
      ),
      warn,
    );
  } else if (f.type === 'scale') {
    wrap.append(
      h('fieldset', null,
        h('legend', null, f.label),
        h('div', { class: 'scale' },
          h('span', { class: 'small muted' }, f.low || '1'),
          [1, 2, 3, 4, 5].map(n => h('label', { class: 'scale-pt' },
            h('input', { type: 'radio', name: id, value: String(n), checked: String(value) === String(n), onchange: () => setAnswer(q.id, f.id, String(n)) }),
            h('span', null, String(n)),
          )),
          h('span', { class: 'small muted' }, f.high || '5'),
        ),
      ),
    );
  }
  return wrap;
}

function refreshPicker() {
  const sel = $('entry-select');
  if (!sel) return;
  const list = [...state.entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!list.includes(state.current)) list.unshift(state.current);
  sel.replaceChildren(...list.map(e => h('option', { value: e.id, selected: e === state.current }, displayTitle(e))));
}

function updateProgress() {
  const done = QUESTIONS.filter(q => questionDone(q, state.current.answers)).length;
  const fill = $('progress-fill');
  if (fill) fill.style.width = `${Math.round((done / QUESTIONS.length) * 100)}%`;
  const t = $('progress-text');
  if (t) t.textContent = done === QUESTIONS.length ? `All ${QUESTIONS.length} answered ✔` : `${done} of ${QUESTIONS.length} answered`;
  document.querySelectorAll('.q-num').forEach(el => {
    const q = QUESTIONS.find(x => x.id === el.dataset.q);
    el.classList.toggle('done', !!q && questionDone(q, state.current.answers));
  });
}

function openEntry(id) {
  save.flush();
  const e = state.entries.find(x => x.id === id);
  if (e) { state.current = e; render(); window.scrollTo(0, 0); }
}

async function deleteCurrent() {
  const e = state.current;
  if (!confirm(`Delete “${displayTitle(e)}”? This can’t be undone, except from a backup.`)) return;
  try { await state.store.remove(e.id); } catch (err) { toast(`Couldn’t delete: ${err.message}`, 'error'); return; }
  state.entries = state.entries.filter(x => x !== e);
  state.dirty = false;
  state.current = state.entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] || newEntry();
  render();
  toast('Deleted');
}

// ------------------------------------------------------------------ export

function formatAnswer(f, v) {
  if (!isAnswered(v)) return '_No answer yet_';
  if (f.type === 'scale') return `${v} / 5${f.low && f.high ? ` (1 = ${f.low}, 5 = ${f.high})` : ''}`;
  // Two trailing spaces = a Markdown line break, so multi-line answers keep their lines.
  return String(v).trim().split(/\r?\n/).join('  \n');
}

function toMarkdown(e) {
  const lines = [
    `# ${e.title.trim() || 'Product idea exploration'}`, '',
    `_Started ${new Date(e.createdAt).toLocaleDateString()} · Last updated ${new Date(e.updatedAt).toLocaleDateString()}_`, '',
  ];
  QUESTIONS.forEach((q, i) => {
    lines.push(`## ${i + 1}. ${q.title}`, '');
    for (const f of q.fields) {
      lines.push(`**${f.label}**`, '', formatAnswer(f, e.answers[q.id]?.[f.id]), '');
    }
  });
  return lines.join('\n');
}

function fileBase(e) { return `${slugify(e.title, 'exploration')}-${todayISO()}`; }

function downloadMarkdown() {
  downloadBlob(new Blob([toMarkdown(state.current)], { type: 'text/markdown;charset=utf-8' }), `${fileBase(state.current)}.md`);
}

function printPdf() {
  const e = state.current;
  const root = $('print-root');
  root.replaceChildren(
    h('h1', null, e.title.trim() || 'Product idea exploration'),
    h('p', { class: 'meta' }, `Started ${new Date(e.createdAt).toLocaleDateString()} · Last updated ${new Date(e.updatedAt).toLocaleDateString()}`),
    QUESTIONS.map((q, i) => h('section', null,
      h('h2', null, `${i + 1}. ${q.title}`),
      q.fields.map(f => [h('h3', null, f.label), h('p', { class: 'answer' }, formatAnswer(f, e.answers[q.id]?.[f.id]).replace(/^_|_$/g, '').replace(/  \n/g, '\n'))]),
    )),
  );
  const prev = document.title;
  document.title = fileBase(e); // suggested PDF file name
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); document.title = prev; root.replaceChildren(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 30);
}

// ------------------------------------------------------------------ backup

function exportBackup() {
  save.flush();
  const data = { format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), entries: state.entries.filter(e => e !== null) };
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `product-workflow-backup-${todayISO()}.json`);
  toast(`Backup downloaded (${data.entries.length} exploration${data.entries.length === 1 ? '' : 's'})`, 'ok');
}

async function importBackup(file) {
  if (file.size > 20 * 1024 * 1024) { toast('That file is too large to be a backup', 'error'); return; }
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('That file isn’t valid JSON', 'error'); return; }
  const raw = Array.isArray(data?.entries) ? data.entries : Array.isArray(data) ? data : null;
  if (!raw) { toast('No answers found in that file', 'error'); return; }
  const incoming = [];
  for (const r of raw) { try { incoming.push(normalizeEntry(r)); } catch { /* skip */ } }
  if (!incoming.length) { toast('No valid answers found in that file', 'error'); return; }
  const clashes = incoming.filter(e => state.entries.some(x => x.id === e.id)).length;
  if (!confirm(`Import ${incoming.length} exploration(s)?${clashes ? `\n\n${clashes} already exist here and will be replaced by the backup copy.` : ''}`)) return;
  try {
    for (const e of incoming) {
      await state.store.save(e, toMarkdown(e));
      state.entries = state.entries.filter(x => x.id !== e.id);
      state.entries.push(e);
    }
  } catch (err) { toast(`Import stopped: ${err.message}`, 'error', 6000); }
  state.current = incoming[0];
  render();
  toast(`Imported ${incoming.length} exploration(s)`, 'ok');
}

// ------------------------------------------------------------------ boot

async function start(store) {
  state.store = store;
  $('storage-label').textContent = `Saved in: ${store.label}`;
  state.entries = await store.list();
  state.current = [...state.entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] || newEntry();
  render();
}

async function init() {
  registerServiceWorker();
  $('import-input').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) await importBackup(f);
  });
  try {
    const r = await reopenStore();
    if (r.store) return start(r.store);
    if (r.needsReconnect) {
      const s = r.needsReconnect;
      $('main').replaceChildren(h('section', { class: 'card' },
        h('h2', null, 'Reconnect your folder'),
        h('p', null, `Your browser needs permission to use “${s.dir.name}” again.`),
        h('button', {
          class: 'btn primary', type: 'button', onclick: async () => {
            try { await s.ensurePermission(true); await s.open(); await start(s); } catch (e) { toast(e.message, 'error', 6000); }
          },
        }, `Reconnect “${s.dir.name}”`),
        h('p', { class: 'small' }, h('a', { href: 'index.html' }, 'Or choose a different place')),
      ));
      return;
    }
    location.replace('index.html'); // nothing set up yet
  } catch (e) {
    $('main').replaceChildren(h('section', { class: 'card' },
      h('h2', null, 'Couldn’t open your saved answers'),
      h('p', null, e.message),
      h('a', { class: 'btn', href: 'index.html' }, 'Back to setup'),
    ));
  }
}

init();
