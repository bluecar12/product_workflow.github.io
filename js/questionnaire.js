// Workflow page: run each product idea through the playbook's 10 steps and gates.
// Answers autosave to the storage chosen on the landing page. Output: a spreadsheet of ideas.

import { h, uid, debounce, toast, downloadBlob, todayISO } from './util.js';
import { reopenStore, normalizeEntry, ENTRY_FORMAT, SPREADSHEET_NAME } from './storage/stores.js';
import { PRINCIPLES, STEPS, TRACKS, FUNDING_TRACKS, fundingTrackFor, MOTIONS, SCORECARD, TRUISMS } from './workflow.js';
import { val, gateProgress, currentStepIndex, gatesPassed, motionOf, statusOf, scorecardSummary, ideaName, ideasWorkbook } from './ideas.js';
import { registerServiceWorker } from './sw-register.js';

const BACKUP_FORMAT = 'product-workflow/backup@3';
const $ = id => document.getElementById(id);
/** replaceChildren that accepts nested arrays and skips null/false. */
const fill = (el, items) => el.replaceChildren(...[items].flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
const state = { store: null, entries: [], current: null, view: 'overview', dirty: false };

// ------------------------------------------------------------------ data

function newEntry() {
  const now = new Date().toISOString();
  return { format: ENTRY_FORMAT, id: uid('idea'), title: '', answers: {}, createdAt: now, updatedAt: now };
}

function set(group, key, value) {
  (state.current.answers[group] ||= {})[key] = value;
  changed();
}

function changed({ rerenderNav = true } = {}) {
  state.current.updatedAt = new Date().toISOString();
  state.dirty = true;
  if (!state.entries.includes(state.current)) state.entries.push(state.current);
  setStatus('Saving…');
  save();
  if (rerenderNav) renderNav();
}

const writeSheet = debounce(async () => {
  try { await state.store.writeSpreadsheet(ideasWorkbook(state.entries)); }
  catch (e) { toast(`Couldn’t update ${SPREADSHEET_NAME}: ${e.message}`, 'error', 6000); }
}, 2500);

const save = debounce(async () => {
  const entry = state.current;
  try {
    await state.store.save(entry);
    state.dirty = false;
    setStatus(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    writeSheet();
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

const sortedEntries = () => [...state.entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

// ------------------------------------------------------------------ navigation

function go(view) {
  save.flush();
  state.view = view;
  renderNav();
  renderMain();
  window.scrollTo(0, 0);
}

function openEntry(id) {
  save.flush();
  const e = state.entries.find(x => x.id === id);
  if (e) { state.current = e; go('overview'); }
}

function renderNav() {
  const nav = $('nav');
  const e = state.current;
  const list = sortedEntries();
  if (!list.includes(e)) list.unshift(e);
  const cur = currentStepIndex(e);

  const item = (view, label, extra, cls = '') => h('button', {
    type: 'button', class: `nav-item ${cls}${state.view === view ? ' active' : ''}`, onclick: () => go(view),
  }, h('span', { class: 'nav-label' }, label), extra || null);

  fill(nav, [
    h('div', { class: 'nav-idea' },
      h('label', { class: 'small muted', for: 'idea-select' }, 'Product idea'),
      h('select', { id: 'idea-select', class: 'input', onchange: ev => openEntry(ev.target.value) },
        list.map(x => h('option', { value: x.id, selected: x === e }, ideaName(x)))),
      h('button', { class: 'btn small block', type: 'button', onclick: () => { save.flush(); state.current = newEntry(); go('overview'); requestAnimationFrame(() => $('idea-title')?.focus()); } }, '+ New idea'),
    ),
    item('overview', 'Overview'),
    h('div', { class: 'nav-group small muted' }, 'Steps'),
    STEPS.map((s, i) => {
      const p = gateProgress(e, s);
      const mark = !s.gate.length ? (i === cur ? '●' : '') : p.passed ? '✔' : p.done ? `${p.done}/${p.total}` : '';
      return item(s.id, `${i + 1}. ${s.title}`, h('span', { class: `nav-mark${p.passed ? ' ok' : ''}` }, mark), i > cur ? 'ahead' : '');
    }),
    h('div', { class: 'nav-group small muted' }, 'More'),
    item('scorecard', 'Industry scorecard', h('span', { class: 'nav-mark' }, scoreMark(e))),
    item('ideas', 'All ideas (spreadsheet)', h('span', { class: 'nav-mark' }, String(state.entries.length))),
  ]);
}

function scoreMark(e) {
  const s = scorecardSummary(e);
  return s.gPass + s.gFail + s.sCount ? `${s.gPass + s.gFail + s.sCount}/${SCORECARD.length}` : '';
}

function renderMain() {
  const main = $('main');
  const v = state.view;
  if (v === 'overview') fill(main, overviewView());
  else if (v === 'scorecard') fill(main, scorecardView());
  else if (v === 'ideas') fill(main, ideasView());
  else fill(main, stepView(STEPS.findIndex(s => s.id === v)));
}

// ------------------------------------------------------------------ overview

function killedBanner(e) {
  if (val(e, 'status', 'state') !== 'killed') return null;
  return h('div', { class: 'banner killed' },
    h('strong', null, 'This idea was killed'),
    ` on ${val(e, 'status', 'date')}${val(e, 'status', 'step') ? ` at ${val(e, 'status', 'step')}` : ''}. `,
    val(e, 'status', 'reason') ? h('span', null, `Reason: ${val(e, 'status', 'reason')}. `) : null,
    h('button', { class: 'linkish', type: 'button', onclick: () => { set('status', 'state', 'active'); renderMain(); } }, 'Revive it'),
  );
}

function killIdea() {
  const e = state.current;
  const step = STEPS[currentStepIndex(e)];
  const reason = prompt(`Kill “${ideaName(e)}”?\n\nWhat does the data say? (This goes in the spreadsheet.)`, '');
  if (reason === null) return;
  const s = (e.answers.status ||= {});
  s.state = 'killed';
  s.reason = reason.trim();
  s.date = todayISO();
  s.step = `Step ${STEPS.indexOf(step) + 1}`;
  changed();
  renderMain();
  toast('Idea killed. Every failure is tuition. Pick the next problem from your backlog.', 'ok', 6000);
}

function overviewView() {
  const e = state.current;
  const cur = currentStepIndex(e);
  const gp = gatesPassed(e);
  const motion = motionOf(e);
  const truism = TRUISMS[Math.floor(Math.random() * TRUISMS.length)];
  return [
    h('section', { class: 'card' },
      h('input', {
        id: 'idea-title', class: 'input title', type: 'text', maxlength: 200, value: e.title,
        placeholder: 'Name this product idea', 'aria-label': 'Product idea name',
        oninput: ev => { e.title = ev.target.value; changed(); },
      }),
      killedBanner(e),
      h('div', { class: 'progress' },
        h('div', { class: 'bar' }, h('span', { style: `width:${Math.round((gp.passed / gp.total) * 100)}%` })),
        h('span', { class: 'small muted' }, `${gp.passed} of ${gp.total} gates passed`),
      ),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => go(STEPS[cur].id) },
          gp.passed ? `Continue: Step ${cur + 1}, ${STEPS[cur].title} →` : 'Start Step 1: Choose the industry →'),
        h('span', { class: 'spacer' }),
        val(e, 'status', 'state') !== 'killed' ? h('button', { class: 'btn danger', type: 'button', onclick: killIdea }, 'Kill this idea') : null,
      ),
    ),
    h('section', { class: 'card' },
      h('h2', null, 'Think A → B, with Z in view'),
      textField('ov', { id: 'end_state', type: 'long', label: 'Your end state (Z)' }),
      textField('ov', { id: 'next_problem', type: 'long', label: 'The next problem to solve (A → B). Solve only this one, then repeat.' }),
    ),
    h('section', { class: 'card' },
      h('h2', null, 'Your forks'),
      h('dl', { class: 'forks' },
        forkRow('Go-to-market motion', val(e, 's5', 'motion'), 's5'),
        forkRow('Funding', val(e, 's4', 'funding'), 's4'),
        forkRow('Build in public or private', val(e, 's4', 'visibility'), 's4'),
      ),
      motion ? null : h('p', { class: 'small muted' }, 'Until you choose a motion in Step 5, steps with a fork show the advice for both tracks.'),
    ),
    h('section', { class: 'card' },
      h('h2', null, 'How to use this playbook'),
      h('ul', { class: 'principles' }, PRINCIPLES.map(([a, b]) => h('li', null, h('strong', null, a), ' ', b))),
    ),
    h('p', { class: 'truism' }, `“${truism}”`),
    backupFooter(),
  ];
}

function forkRow(label, value, stepId) {
  return [
    h('dt', null, label),
    h('dd', null, value || h('span', { class: 'muted' }, 'Not decided'), ' ',
      h('button', { class: 'linkish small', type: 'button', onclick: () => go(stepId) }, value ? 'change' : 'decide')),
  ];
}

// ------------------------------------------------------------------ steps

function adviceBox(title, points, note) {
  return h('aside', { class: 'advice' },
    h('h3', null, title),
    note ? h('p', { class: 'small' }, note) : null,
    h('ul', null, points.map(p => h('li', null, p))),
  );
}

function forkAdvice(step) {
  const out = [];
  const e = state.current;
  if (step.fork === 'motion' || step.id === 's4') {
    const m = motionOf(e);
    const key = step.id;
    const tracks = m ? [m.track] : ['A', 'B'];
    const boxes = tracks.map(t => TRACKS[t][key] ? adviceBox(TRACKS[t].name, TRACKS[t][key], m?.note) : null).filter(Boolean);
    if (boxes.length) {
      out.push(h('div', { class: 'fork-head small' },
        h('span', { class: 'fork-badge' }, '⑂ Fork'),
        m ? ` Showing advice for ${m.label}.` : ` Choose your motion ${step.id === 's5' ? 'below' : 'in Step 5'} to see only your track. Showing both for now.`));
      out.push(h('div', { class: `advice-grid${boxes.length > 1 ? ' two' : ''}` }, boxes));
    }
  }
  if (step.fork === 'funding') {
    const ft = fundingTrackFor(val(e, 's4', 'funding'));
    if (ft) out.push(adviceBox(`Funding track: ${FUNDING_TRACKS[ft].name}`, FUNDING_TRACKS[ft].points));
  }
  return out;
}

function compareTable() {
  const rows = [
    ['Volume', 'Low', 'High'],
    ['Deal size', 'Large', 'Small'],
    ['How you win', 'Connections, inside deals, a skilled seller', 'Reach, trust, a strong brand or persona'],
    ['Brand needed', 'Credibility, not a big public persona', 'Public trust (personal or company brand)'],
    ['Cost of sale', 'High, supported by large contracts', 'Must stay low'],
  ];
  return h('table', { class: 'compare' },
    h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'Sales-led (Track A)'), h('th', null, 'Marketing-led (Track B)'))),
    h('tbody', null, rows.map(r => h('tr', null, r.map((c, i) => (i ? h('td', null, c) : h('th', null, c)))))),
  );
}

function stepView(i) {
  const step = STEPS[i];
  const e = state.current;
  const cur = currentStepIndex(e);
  const prev = STEPS[i - 1];
  const p = gateProgress(e, step);
  const motion = motionOf(e);

  const sections = step.sections.map(sec => h('section', { class: 'card' },
    h('h2', null, sec.title),
    sec.guidance ? h('p', { class: 'guidance' }, sec.guidance) : null,
    sec.compare ? compareTable() : null,
    sec.fields.map(f => fieldControl(step.id, f)),
    sec.compare && motion?.note ? h('p', { class: 'small note' }, motion.note) : null,
  ));

  const gate = step.gate.length ? h('section', { class: `card gate${p.passed ? ' passed' : ''}`, id: 'gate' },
    h('h2', null, p.passed ? '✅ Gate passed' : '✅ Gate to proceed'),
    h('p', { class: 'small muted' }, 'Don’t move on until every item is true. If the gate fails, go back a step or kill the idea.'),
    step.gate.map((g, gi) => h('label', { class: 'gate-item' },
      h('input', {
        type: 'checkbox', checked: val(e, `g_${step.id}`, `g${gi}`) === '1',
        onchange: ev => { set(`g_${step.id}`, `g${gi}`, ev.target.checked ? '1' : ''); renderMain(); },
      }),
      h('span', null, g.text),
    )),
  ) : null;

  const next = STEPS[i + 1];
  return [
    h('div', { class: 'step-head' },
      h('div', { class: 'small muted' }, `Step ${i + 1} of ${STEPS.length}`),
      h('h1', null, step.title),
    ),
    killedBanner(e),
    i > cur && prev ? h('div', { class: 'banner' },
      `Step ${cur + 1}’s gate isn’t passed yet. The playbook says don’t move on until it is. `,
      h('button', { class: 'linkish', type: 'button', onclick: () => go(STEPS[cur].id) }, `Go to Step ${cur + 1}`)) : null,
    ...forkAdvice(step),
    ...sections,
    gate,
    h('div', { class: 'step-nav' },
      prev ? h('button', { class: 'btn', type: 'button', onclick: () => go(prev.id) }, `← Step ${i}`) : h('button', { class: 'btn', type: 'button', onclick: () => go('overview') }, '← Overview'),
      h('span', { class: 'spacer' }),
      val(e, 'status', 'state') !== 'killed' ? h('button', { class: 'btn danger', type: 'button', onclick: killIdea }, 'Kill this idea') : null,
      next ? h('button', {
        class: `btn ${p.passed || !step.gate.length ? 'primary' : ''}`, type: 'button', onclick: () => go(next.id),
        title: p.passed ? '' : 'The gate isn’t passed yet',
      }, p.passed || !step.gate.length ? `Step ${i + 2}: ${next.title} →` : `Continue to Step ${i + 2} anyway →`) : null,
    ),
  ];
}

// ------------------------------------------------------------------ fields

function textField(group, f) {
  const id = `${group}__${f.id}`;
  const v = val(state.current, group, f.id);
  return h('div', { class: 'field' },
    h('label', { for: id }, f.label),
    f.type === 'long'
      ? h('textarea', { id, class: 'input', rows: f.rows || 3, value: v, oninput: ev => set(group, f.id, ev.target.value) })
      : h('input', { id, class: 'input', type: 'text', value: v, oninput: ev => set(group, f.id, ev.target.value) }),
  );
}

function fieldControl(group, f) {
  if (f.type === 'long' || f.type === 'short') return textField(group, f);
  const e = state.current;
  const id = `${group}__${f.id}`;
  const v = val(e, group, f.id);
  if (f.type === 'choice') {
    const warn = h('p', { class: 'warn small', hidden: !(f.warnIf && v === f.warnIf) }, f.warning || '');
    return h('div', { class: 'field' },
      h('fieldset', null, h('legend', null, f.label),
        h('div', { class: 'options' }, f.options.map(opt => h('label', { class: 'option' },
          h('input', {
            type: 'radio', name: id, value: opt, checked: v === opt,
            onchange: () => {
              set(group, f.id, opt);
              warn.hidden = !(f.warnIf && opt === f.warnIf);
              if (f.id === 'motion' || f.id === 'funding') renderMain(); // fork advice changes
            },
          }),
          h('span', null, opt))))),
      warn,
    );
  }
  if (f.type === 'checklist') {
    return h('div', { class: 'field' },
      h('fieldset', null, h('legend', null, f.label),
        h('div', { class: 'options' }, f.items.map((it, i) => h('label', { class: 'option' },
          h('input', { type: 'checkbox', checked: val(e, group, `${f.id}__${i}`) === '1', onchange: ev => set(group, `${f.id}__${i}`, ev.target.checked ? '1' : '') }),
          h('span', null, it))))),
    );
  }
  return null;
}

// ------------------------------------------------------------------ scorecard

function scorecardView() {
  const e = state.current;
  const summary = h('div', { class: 'score-summary' });
  const paint = () => {
    const s = scorecardSummary(e);
    fill(summary, [
      h('div', null, h('strong', null, `${s.gPass}`), ` of ${s.gTotal} gate questions passed`, s.gFail ? h('span', { class: 'fail' }, ` · ${s.gFail} failed`) : null),
      h('div', null, h('strong', null, s.avg ?? '–'), ` average score (${s.sCount} of ${s.sTotal} scored)`),
    ]);
    renderNav();
  };
  let lastCat = '';
  const rows = [];
  for (const q of SCORECARD) {
    if (q.category !== lastCat) { rows.push(h('tr', { class: 'cat' }, h('th', { colspan: 3 }, q.category))); lastCat = q.category; }
    const v = val(e, 'score', q.id);
    const name = `score__${q.id}`;
    const opts = q.type === 'gate' ? [['pass', 'Pass'], ['fail', 'Fail']] : [1, 2, 3, 4, 5].map(n => [String(n), String(n)]);
    rows.push(h('tr', null,
      h('td', { class: 'num' }, String(q.n)),
      h('td', null, q.question, h('span', { class: `qtype ${q.type}` }, q.type === 'gate' ? 'Gate' : '1–5')),
      h('td', { class: 'pick' }, opts.map(([value, label]) => h('label', { class: `pill-opt ${value}` },
        h('input', { type: 'radio', name, value, checked: v === value, onchange: () => { set('score', q.id, value); paint(); } }),
        h('span', null, label))),
      v ? h('button', { class: 'linkish small clear', type: 'button', title: 'Clear', onclick: () => { set('score', q.id, ''); renderMain(); } }, '×') : null),
    ));
  }
  paint();
  return [
    h('div', { class: 'step-head' }, h('div', { class: 'small muted' }, 'Appendix'), h('h1', null, 'Industry scorecard')),
    h('p', { class: 'muted' }, 'Gate questions are pass/fail; scored questions are rated 1–5 (5 = most favorable for you). Use it alongside Step 1.'),
    h('section', { class: 'card' }, summary),
    h('section', { class: 'card flush' }, h('table', { class: 'scorecard' }, h('tbody', null, rows))),
  ];
}

// ------------------------------------------------------------------ all ideas (spreadsheet)

function downloadSheet() {
  save.flush();
  const bytes = ideasWorkbook(state.entries);
  downloadBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `product-ideas-${todayISO()}.xlsx`);
}

function ideasView() {
  const list = sortedEntries();
  const fsMode = state.store.kind === 'fs';
  return [
    h('div', { class: 'step-head' }, h('h1', null, 'All product ideas')),
    h('section', { class: 'card' },
      h('p', null, 'Every idea you run through the playbook is one row in the spreadsheet. It also includes a sheet with all answers and one with scorecard results.'),
      fsMode ? h('p', { class: 'small muted' }, `It’s also kept up to date automatically as ${SPREADSHEET_NAME} in your folder.`) : null,
      h('button', { class: 'btn primary', type: 'button', onclick: downloadSheet, disabled: !list.length }, 'Download spreadsheet (.xlsx)'),
    ),
    list.length ? h('section', { class: 'card flush scroll' },
      h('table', { class: 'ideas' },
        h('thead', null, h('tr', null, ['Idea', 'Status', 'Current step', 'Gates', 'Motion', 'Problem', 'Updated'].map(c => h('th', null, c)))),
        h('tbody', null, list.map(e => {
          const cur = currentStepIndex(e);
          const gp = gatesPassed(e);
          return h('tr', { class: e === state.current ? 'active' : '' },
            h('td', null, h('button', { class: 'linkish', type: 'button', onclick: () => openEntry(e.id) }, ideaName(e))),
            h('td', null, h('span', { class: `status ${statusOf(e).toLowerCase()}` }, statusOf(e))),
            h('td', null, `${cur + 1}. ${STEPS[cur].title}`),
            h('td', null, `${gp.passed}/${gp.total}`),
            h('td', null, val(e, 's5', 'motion') || '—'),
            h('td', { class: 'clip' }, val(e, 's2', 'chosen') || '—'),
            h('td', null, new Date(e.updatedAt).toLocaleDateString()),
          );
        })),
      ),
    ) : h('p', { class: 'muted' }, 'No saved ideas yet. Name an idea on the Overview and start Step 1.'),
    h('div', { class: 'row' },
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn danger small', type: 'button', onclick: deleteCurrent }, `Delete “${ideaName(state.current)}”`),
    ),
    backupFooter(),
  ];
}

async function deleteCurrent() {
  const e = state.current;
  if (!confirm(`Delete “${ideaName(e)}” and all its answers? This can’t be undone, except from a backup.`)) return;
  try { await state.store.remove(e.id); } catch (err) { toast(`Couldn’t delete: ${err.message}`, 'error'); return; }
  state.entries = state.entries.filter(x => x !== e);
  state.dirty = false;
  state.current = sortedEntries()[0] || newEntry();
  writeSheet();
  go('ideas');
  toast('Deleted');
}

// ------------------------------------------------------------------ backup

function backupFooter() {
  return h('footer', { class: 'backup small muted' },
    'Backup: ',
    h('button', { class: 'linkish', type: 'button', onclick: exportBackup }, 'Export all ideas'),
    ' · ',
    h('button', { class: 'linkish', type: 'button', onclick: () => $('import-input').click() }, 'Import a backup'),
  );
}

function exportBackup() {
  save.flush();
  const data = { format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), entries: state.entries };
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `product-workflow-backup-${todayISO()}.json`);
  toast(`Backup downloaded (${data.entries.length} idea${data.entries.length === 1 ? '' : 's'})`, 'ok');
}

async function importBackup(file) {
  if (file.size > 20 * 1024 * 1024) { toast('That file is too large to be a backup', 'error'); return; }
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('That file isn’t valid JSON', 'error'); return; }
  const raw = Array.isArray(data?.entries) ? data.entries : Array.isArray(data) ? data : null;
  if (!raw) { toast('No ideas found in that file', 'error'); return; }
  const incoming = [];
  for (const r of raw) { try { incoming.push(normalizeEntry(r)); } catch { /* skip */ } }
  if (!incoming.length) { toast('No valid ideas found in that file', 'error'); return; }
  const clashes = incoming.filter(e => state.entries.some(x => x.id === e.id)).length;
  if (!confirm(`Import ${incoming.length} idea(s)?${clashes ? `\n\n${clashes} already exist here and will be replaced by the backup copy.` : ''}`)) return;
  try {
    for (const e of incoming) {
      await state.store.save(e);
      state.entries = state.entries.filter(x => x.id !== e.id);
      state.entries.push(e);
    }
  } catch (err) { toast(`Import stopped: ${err.message}`, 'error', 6000); }
  state.current = incoming[0];
  writeSheet();
  go('ideas');
  toast(`Imported ${incoming.length} idea(s)`, 'ok');
}

// ------------------------------------------------------------------ boot

async function start(store) {
  state.store = store;
  $('storage-label').textContent = `Saved in: ${store.label}`;
  state.entries = await store.list();
  state.current = sortedEntries()[0] || newEntry();
  $('app').hidden = false;
  go('overview');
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
      $('setup-msg').replaceChildren(h('section', { class: 'card' },
        h('h2', null, 'Reconnect your folder'),
        h('p', null, `Your browser needs permission to use “${s.dir.name}” again.`),
        h('button', {
          class: 'btn primary', type: 'button', onclick: async () => {
            try { await s.ensurePermission(true); await s.open(); $('setup-msg').replaceChildren(); await start(s); } catch (e) { toast(e.message, 'error', 6000); }
          },
        }, `Reconnect “${s.dir.name}”`),
        h('p', { class: 'small' }, h('a', { href: 'index.html' }, 'Or choose a different place')),
      ));
      return;
    }
    location.replace('index.html'); // nothing set up yet
  } catch (e) {
    $('setup-msg').replaceChildren(h('section', { class: 'card' },
      h('h2', null, 'Couldn’t open your saved ideas'),
      h('p', null, e.message),
      h('a', { class: 'btn', href: 'index.html' }, 'Back to setup'),
    ));
  }
}

init();
