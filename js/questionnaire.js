// Workflow page: run each product idea through the playbook's 10 steps and gates.
// Answers autosave to the storage chosen on the landing page. Output: a spreadsheet of ideas.

import { h, uid, debounce, toast, downloadBlob, todayISO } from './util.js';
import { reopenStore, normalizeEntry, ENTRY_FORMAT, SPREADSHEET_NAME } from './storage/stores.js';
import { PRINCIPLES, STEPS, TRACKS, fundingDisplay, MOTIONS, motionDisplay, SCORECARD, TRUISMS } from './workflow.js';
import { val, gateKey, gateProgress, priorGatedSteps, currentStepIndex, gatesPassed, motionOf, statusOf, scorecardSummary, scorecardByCategory, ideaName, ideasWorkbook } from './ideas.js';
import { registerServiceWorker } from './sw-register.js';
import { backlogView } from './backlog.js';
import { readingView, readingCounts } from './reading.js';

const BACKUP_FORMAT = 'product-workflow/backup@3';
const $ = id => document.getElementById(id);
/** replaceChildren that accepts nested arrays and skips null/false. */
const fill = (el, items) => el.replaceChildren(...[items].flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
const state = { store: null, entries: [], problems: [], current: null, view: 'overview', dirty: false, backlogFilter: 'active', openProblemId: null };

// ------------------------------------------------------------------ data

function newEntry() {
  const now = new Date().toISOString();
  return { format: ENTRY_FORMAT, kind: 'idea', id: uid('idea'), title: '', answers: {}, createdAt: now, updatedAt: now };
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
  try { await state.store.writeSpreadsheet(ideasWorkbook(state.entries, state.problems)); }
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

const dirtyProblems = new Set();
const saveProblems = debounce(async () => {
  const list = [...dirtyProblems];
  dirtyProblems.clear();
  try {
    for (const p of list) await state.store.save(p);
    setStatus(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    writeSheet();
  } catch (e) {
    list.forEach(p => dirtyProblems.add(p));
    setStatus('Not saved', true);
    toast(`Couldn’t save: ${e.message}`, 'error', 6000);
  }
}, 500);

function problemChanged(p, rerender = false) {
  p.updatedAt = new Date().toISOString();
  if (!state.problems.includes(p)) state.problems.push(p);
  dirtyProblems.add(p);
  setStatus('Saving…');
  saveProblems();
  if (rerender) { state.openProblemId = p.id; renderNav(); renderMain(); }
}

const ideaById = id => state.entries.find(e => e.id === id);

function evaluateProblem(p) {
  save.flush();
  const idea = newEntry();
  idea.title = p.title;
  idea.answers.s2 = { chosen: p.title };
  if (p.answers.p?.industry) idea.answers.s1 = { industry: p.answers.p.industry };
  idea.answers.origin = { problem: p.id };
  state.entries.push(idea);
  state.current = idea;
  (p.answers.status ||= {}).idea = idea.id;
  problemChanged(p);
  changed();
  go('overview');
  toast('New idea created from your backlog. Start with the quick scorecard for a fast read.', 'ok', 6000);
}

function setStatus(text, error = false) {
  const el = $('save-status');
  el.textContent = text;
  el.classList.toggle('error', error);
}

window.addEventListener('beforeunload', (e) => {
  if (state.dirty || dirtyProblems.size) { save.flush(); saveProblems.flush(); e.preventDefault(); e.returnValue = ''; }
});

const sortedEntries = () => [...state.entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

// ------------------------------------------------------------------ navigation

function go(view) {
  save.flush();
  saveProblems.flush();
  if (view !== 'backlog') state.openProblemId = null;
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
  const bigIdx = STEPS.findIndex(s => s.bigGate);
  const bigPassed = bigIdx === -1 || gateProgress(e, STEPS[bigIdx]).passed;

  const item = (view, label, extra, cls = '') => h('button', {
    type: 'button', class: `nav-item ${cls}${state.view === view ? ' active' : ''}`, onclick: () => go(view),
  }, h('span', { class: 'nav-label' }, label), extra || null);

  const activeProblems = state.problems.filter(p => p.answers.status?.state !== 'archived').length;
  fill(nav, [
    h('div', { class: 'nav-group small muted first' }, 'Find problems'),
    item('backlog', 'Problem backlog', h('span', { class: 'nav-mark' }, activeProblems ? String(activeProblems) : '')),
    h('div', { class: 'nav-group small muted' }, 'Find solutions'),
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
      return item(s.id, `${i + 1}. ${s.title}`, h('span', { class: `nav-mark${p.passed ? ' ok' : ''}` }, mark), i > bigIdx && !bigPassed ? 'ahead' : '');
    }),
    h('div', { class: 'nav-group small muted' }, 'Appendix'),
    item('scorecard', 'Quick scorecard', h('span', { class: 'nav-mark' }, scoreMark(e))),
    item('reading', 'Reading list', h('span', { class: 'nav-mark' }, (() => { const c = readingCounts(); return c.read ? `${c.read}/${c.total}` : ''; })())),
    h('div', { class: 'nav-bottom' },
      h('div', { class: 'nav-group small muted' }, 'Output'),
      item('ideas', 'Export to spreadsheet', h('span', { class: 'nav-mark' }, String(state.entries.length)))),
  ]);
}

function scoreMark(e) {
  const s = scorecardSummary(e);
  return s.gPass + s.gFail + s.sCount ? `${s.gPass + s.gFail + s.sCount}/${SCORECARD.length}` : '';
}

function renderMain() {
  const main = $('main');
  const v = state.view;
  if (v === 'backlog') fill(main, backlogView({
    problems: state.problems, ideaById, filter: state.backlogFilter, openId: state.openProblemId,
    setFilter: f => { state.backlogFilter = f; renderMain(); },
    change: problemChanged,
    add: p => { state.openProblemId = null; problemChanged(p, true); toast('Added to your backlog', 'ok'); },
    remove: async p => {
      if (!confirm(`Delete “${p.title || 'this problem'}” from your backlog?`)) return;
      try { await state.store.remove(p.id); } catch (err) { toast(`Couldn’t delete: ${err.message}`, 'error'); return; }
      state.problems = state.problems.filter(x => x !== p);
      dirtyProblems.delete(p);
      writeSheet(); renderNav(); renderMain();
    },
    evaluate: evaluateProblem,
    openIdea: id => openEntry(id),
  }));
  else if (v === 'start') fill(main, startView());
  else if (v === 'reading') fill(main, readingView(renderNav));
  else if (v === 'overview') fill(main, overviewView());
  else if (v === 'scorecard') fill(main, scorecardView());
  else if (v === 'ideas') fill(main, ideasView());
  else fill(main, stepView(STEPS.findIndex(s => s.id === v)));
}

// ------------------------------------------------------------------ start

function startView() {
  return [
    h('div', { class: 'step-head' }, h('h1', null, 'Where do you want to start?')),
    h('div', { class: 'start-grid' },
      h('button', { class: 'start-card', type: 'button', onclick: () => go('backlog') },
        h('h2', null, 'Find a new problem'),
        h('p', null, 'No idea yet? Capture problems as you notice them, let them age, and review them monthly. Evaluate the ones that keep coming back.'),
        h('span', { class: 'start-cta' }, 'Open the problem backlog →')),
      h('button', { class: 'start-card', type: 'button', onclick: () => { state.current = newEntry(); go('overview'); requestAnimationFrame(() => $('idea-title')?.focus()); } },
        h('h2', null, 'Evaluate a problem I have'),
        h('p', null, 'Already have a problem or idea? Get a fast read with the quick scorecard, then take it through the steps, one gate at a time.'),
        h('span', { class: 'start-cta' }, 'Start evaluating →')),
    ),
  ];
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
  const reason = prompt(`Kill “${ideaName(e)}”?\n\nWhy are you killing this idea? (This goes in the spreadsheet.)`, '');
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
      originLink(e),
      h('div', { class: 'progress' },
        h('div', { class: 'bar' }, h('span', { style: `width:${Math.round((gp.passed / gp.total) * 100)}%` })),
        h('span', { class: 'small muted' }, `${gp.passed} of ${gp.total} gates passed`),
      ),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => go(STEPS[cur].id) },
          gp.passed ? `Continue: Step ${cur + 1}, ${STEPS[cur].title} →` : `Start Step 1: ${STEPS[0].title} →`),
        h('button', { class: 'btn', type: 'button', onclick: () => go('scorecard') }, 'Quick scorecard'),
        h('span', { class: 'spacer' }),
        val(e, 'status', 'state') !== 'killed' ? h('button', { class: 'btn danger', type: 'button', onclick: killIdea }, 'Kill this idea') : null,
      ),
    ),
    h('section', { class: 'card' },
      h('h2', null, 'How to use this playbook'),
      PRINCIPLES.map(g => h('div', { class: 'principles-group' },
        h('h3', { class: 'group-title' }, g.title),
        h('ol', { class: 'principles-grid' }, g.tips.map(([t, d]) => h('li', null, h('h4', null, t), h('p', null, d)))))),
    ),
    h('section', { class: 'card' },
      h('h2', null, 'Think A → B, with Z in view'),
      h('p', { class: 'guidance' }, 'If you are successful in building a company around this idea, what does that look like? What is one step in that direction?'),
      textField('ov', { id: 'end_state', type: 'long', label: 'Your end state (Z)' }),
      textField('ov', { id: 'next_problem', type: 'long', label: 'The next problem to solve (A → B). Solve only this one, then repeat.' }),
    ),
    h('section', { class: 'card' },
      h('h2', null, 'Your forks'),
      h('dl', { class: 'forks' },
        forkRow('Sales model', motionDisplay(val(e, 's5', 'motion')), 's3'),
        forkRow('Funding', fundingDisplay(val(e, 's4', 'funding')), 's4'),
        forkRow('Build in public or private', val(e, 's4', 'visibility'), 's4'),
      ),
      motion ? null : h('p', { class: 'small muted' }, 'Until you choose a sales model in Step 3, steps with a fork show the advice for both tracks.'),
    ),
    h('p', { class: 'truism' }, `“${truism}”`),
    backupFooter(),
  ];
}

function originLink(e) {
  const pid = val(e, 'origin', 'problem');
  const p = pid && state.problems.find(x => x.id === pid);
  if (!p) return null;
  return h('p', { class: 'small muted origin' }, 'From your problem backlog: ',
    h('button', { class: 'linkish', type: 'button', onclick: () => { state.openProblemId = p.id; go('backlog'); } }, p.title || 'Untitled problem'));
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

// Returns { motion: [...], funding: [...] } so each part can sit next to the section it belongs to.
function forkAdvice(step) {
  const out = [];
  const fund = [];
  const e = state.current;
  if (step.fork === 'motion' || step.id === 's4') {
    const m = motionOf(e);
    const key = step.id;
    const tracks = m ? m.tracks : ['A', 'B'];
    const boxes = tracks.map(t => TRACKS[t][key] ? adviceBox(TRACKS[t].name, TRACKS[t][key], m?.note) : null).filter(Boolean);
    if (boxes.length) {
      out.push(h('div', { class: 'fork-head small' },
        h('span', { class: 'fork-badge' }, '⑂ Fork'),
        m ? ` Showing advice for ${m.name} (${m.tag}).` : ` Choose your sales model ${step.id === 's3' ? 'above' : 'in Step 3'} to see only your track. Showing both for now.`));
      out.push(h('div', { class: `advice-grid${boxes.length > 1 ? ' two' : ''}` }, boxes));
    }
  }
  return { motion: out, funding: fund };
}

// Track boxes for one section (sec.trackAdvice = { key, suffix }), shown just above it.
function sectionTrackAdvice(ta) {
  const m = motionOf(state.current);
  const boxes = (m ? m.tracks : ['A', 'B']).map(t => TRACKS[t][ta.key] ? adviceBox(TRACKS[t].name + (ta.suffix || ''), TRACKS[t][ta.key]) : null).filter(Boolean);
  return boxes.length ? h('div', { class: `advice-grid${boxes.length > 1 ? ' two' : ''}` }, boxes) : null;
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

  const anchor = t => `sec-${String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  // adviceAfter / adviceBefore: true places all fork advice after (or before) that section; 'motion' or 'funding' places just that part.
  const fa = forkAdvice(step);
  const part = k => (k === true ? [...fa.motion, ...fa.funding] : fa[k] || []);
  const placed = new Set(step.sections.flatMap(sec => [sec.adviceBefore, sec.adviceAfter].flatMap(k => (k === true ? ['motion', 'funding'] : k ? [k] : []))));
  const advice = ['motion', 'funding'].filter(k => !placed.has(k)).flatMap(k => fa[k]);
  const sections = step.sections.map(sec => [sec.adviceBefore ? part(sec.adviceBefore) : null, sec.trackAdvice ? sectionTrackAdvice(sec.trackAdvice) : null, h('section', { class: 'card', id: anchor(sec.title) },
    h('h2', null, sec.title, sec.badge ? h('span', { class: 'badge-extra' }, sec.badge) : null),
    sec.guidance ? h('p', { class: 'guidance' }, sec.guidance,
      sec.jump ? [' ', h('button', { class: 'linkish', type: 'button', onclick: () => document.getElementById(anchor(sec.jump.to))?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, sec.jump.label)] : null,
      sec.link ? [' ', h('button', { class: 'linkish', type: 'button', onclick: () => go(sec.link.step) }, sec.link.label)] : null) : null,
    sec.link && motion ? h('p', { class: 'small' }, 'Your sales model: ', h('strong', null, `${motion.name} (${motion.tag})`)) : null,
    sec.howto ? h('ol', { class: 'howto' }, sec.howto.map(t => h('li', null, t))) : null,
    sec.compare ? compareTable() : null,
    sec.fields.map(f => fieldControl(f.store || step.id, f)),
    sec.compare && motion?.note ? h('p', { class: 'small note' }, motion.note) : null,
  ), sec.adviceAfter ? part(sec.adviceAfter) : null]);

  const big = !!step.bigGate;
  const bigIdx = STEPS.findIndex(s => s.bigGate);
  const bigPassed = bigIdx === -1 || gateProgress(e, STEPS[bigIdx]).passed;
  const gate = step.gate.length ? h('section', { class: `card gate${big ? ' big' : ''}${p.passed ? ' passed' : ''}`, id: 'gate' },
    h('h2', null, p.passed ? (big ? '✅ Big gate passed' : '✅ Gate passed') : (big ? '🚦 The big gate' : '✅ Gate')),
    h('p', { class: 'small muted' }, big
      ? 'This is the one that matters most. Don’t spend money validating or building until every item is true. If it fails, go back a step or kill the idea.'
      : 'Tick each item once it’s true. It’s fine to move back and forth between steps and finish this later.'),
    big ? h('div', { class: 'prior-gates' },
      h('div', { class: 'gate-sub small' }, 'To get here, you’ve passed… (ticks itself)'),
      priorGatedSteps(step).map(ps => {
        const pp = gateProgress(e, ps);
        const n = STEPS.indexOf(ps) + 1;
        return h('div', { class: `prior-item${pp.passed ? ' ok' : ''}` },
          h('span', { class: 'prior-mark', 'aria-hidden': 'true' }, pp.passed ? '✔' : ''),
          h('span', { class: 'prior-label' }, `Step ${n}: ${ps.title}`),
          h('span', { class: 'small muted' }, pp.passed ? 'Gate passed' : `${pp.done} of ${pp.total} ticked`),
          pp.passed ? null : h('button', { class: 'linkish small', type: 'button', onclick: () => go(ps.id) }, `Go to Step ${n}`));
      }),
      h('div', { class: 'gate-sub small' }, 'And for this step:')) : null,
    step.gate.map((g, gi) => h('label', { class: 'gate-item' },
      h('input', {
        type: 'checkbox', checked: val(e, ...gateKey(step, g, gi)) === '1',
        onchange: ev => { set(...gateKey(step, g, gi), ev.target.checked ? '1' : ''); renderMain(); },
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
    i > bigIdx && !bigPassed ? h('div', { class: 'banner' },
      `Step ${bigIdx + 1}, the conviction check, isn’t passed yet. It’s the big gate: pass it before you spend money validating or building. `,
      h('button', { class: 'linkish', type: 'button', onclick: () => go(STEPS[bigIdx].id) }, `Go to Step ${bigIdx + 1}`)) : null,
    advice.length ? advice : null,
    sections,
    gate,
    h('div', { class: 'step-nav' },
      prev ? h('button', { class: 'btn', type: 'button', onclick: () => go(prev.id) }, `← Step ${i}`) : h('button', { class: 'btn', type: 'button', onclick: () => go('overview') }, '← Overview'),
      h('span', { class: 'spacer' }),
      val(e, 'status', 'state') !== 'killed' ? h('button', { class: 'btn danger', type: 'button', onclick: killIdea }, 'Kill this idea') : null,
      next ? h('button', {
        class: `btn ${big && !p.passed ? '' : 'primary'}`, type: 'button', onclick: () => go(next.id),
        title: big && !p.passed ? 'The big gate isn’t passed yet' : '',
      }, big && !p.passed ? `Continue to Step ${i + 2} anyway →` : `Step ${i + 2}: ${next.title} →`) : null,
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
          f.optionInfo?.[opt]
            ? h('span', { class: 'opt-rich' },
              h('span', { class: 'opt-name' }, f.optionInfo[opt].name, f.optionInfo[opt].tag ? h('span', { class: 'track-tag' }, f.optionInfo[opt].tag) : null),
              h('span', { class: 'opt-desc' }, f.optionInfo[opt].desc))
            : h('span', null, f.optionLabels?.[opt] || opt))))),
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
  const byCat = h('table', { class: 'by-cat small' });
  const paint = () => {
    const s = scorecardSummary(e);
    fill(summary, [
      h('div', null, h('strong', null, `${s.gPass}`), ` of ${s.gTotal} pass/fail questions passed`, s.gFail ? h('span', { class: 'fail' }, ` · ${s.gFail} failed`) : null),
      h('div', null, h('strong', null, s.avg ?? '–'), ` average rating (${s.sCount} of ${s.sTotal} rated)`),
    ]);
    fill(byCat, [
      h('thead', null, h('tr', null, h('th', null, 'Category'), h('th', null, 'Average (1–5)'), h('th', null, 'Pass / Fail'))),
      h('tbody', null, scorecardByCategory(e).map(c => h('tr', null,
        h('td', null, c.category),
        h('td', null, c.sTotal ? (c.avg === null ? '–' : h('span', { class: `avg ${c.avg < 3 ? 'low' : c.avg >= 4 ? 'high' : ''}` }, String(c.avg))) : ''),
        h('td', null, c.gTotal ? [`${c.gPass} / ${c.gTotal}`, c.gFail ? h('span', { class: 'fail' }, ` (${c.gFail} failed)`) : null] : ''),
      ))),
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
      h('td', null, q.question, h('span', { class: `qtype ${q.type}` }, q.type === 'gate' ? 'Pass / Fail' : '1–5'),
        q.low ? h('div', { class: 'anchors small muted' }, `1 = ${q.low} · 5 = ${q.high}`) : null),
      h('td', { class: 'pick' }, opts.map(([value, label]) => h('label', { class: `pill-opt ${value}` },
        h('input', { type: 'radio', name, value, checked: v === value, onchange: () => { set('score', q.id, value); paint(); } }),
        h('span', null, label))),
      v ? h('button', { class: 'linkish small clear', type: 'button', title: 'Clear', onclick: () => { set('score', q.id, ''); renderMain(); } }, '×') : null),
    ));
  }
  paint();
  return [
    h('div', { class: 'step-head' }, h('div', { class: 'small muted' }, 'Appendix'), h('h1', null, 'Product Idea Quick Scorecard')),
    h('p', { class: 'muted' }, 'A fast, rough read on an idea. Answer yes/no questions with Pass or Fail. Rate the rest from 1 to 5; each shows what 1 and 5 mean, and 5 is always the best case for you.'),
    h('section', { class: 'card' }, summary, h('details', { class: 'cat-details', open: true }, h('summary', { class: 'small muted' }, 'By category'), byCat)),
    h('section', { class: 'card flush' }, h('table', { class: 'scorecard' }, h('tbody', null, rows))),
  ];
}

// ------------------------------------------------------------------ all ideas (spreadsheet)

function downloadSheet() {
  save.flush();
  const bytes = ideasWorkbook(state.entries, state.problems);
  downloadBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `product-ideas-${todayISO()}.xlsx`);
}

function ideasView() {
  const list = sortedEntries();
  const fsMode = state.store.kind === 'fs';
  return [
    h('div', { class: 'step-head' }, h('h1', null, 'Export to spreadsheet')),
    h('section', { class: 'card' },
      h('p', null, 'Every idea you evaluate is one row in the spreadsheet. It also has sheets for all answers, quick scorecard results and your problem backlog.'),
      fsMode ? h('p', { class: 'small muted' }, `It’s also kept up to date automatically as ${SPREADSHEET_NAME} in your folder.`) : null,
      h('button', { class: 'btn primary', type: 'button', onclick: downloadSheet, disabled: !list.length }, 'Download spreadsheet (.xlsx)'),
    ),
    list.length ? h('section', { class: 'card flush scroll' },
      h('table', { class: 'ideas' },
        h('thead', null, h('tr', null, ['Idea', 'Status', 'Current step', 'Gates', 'Sales model', 'Problem', 'Updated'].map(c => h('th', null, c)))),
        h('tbody', null, list.map(e => {
          const cur = currentStepIndex(e);
          const gp = gatesPassed(e);
          return h('tr', { class: e === state.current ? 'active' : '' },
            h('td', null, h('button', { class: 'linkish', type: 'button', onclick: () => openEntry(e.id) }, ideaName(e))),
            h('td', null, h('span', { class: `status ${statusOf(e).toLowerCase()}` }, statusOf(e))),
            h('td', null, `${cur + 1}. ${STEPS[cur].title}`),
            h('td', null, `${gp.passed}/${gp.total}`),
            h('td', null, motionDisplay(val(e, 's5', 'motion')) || '—'),
            h('td', { class: 'clip' }, val(e, 's2', 'chosen') || '—'),
            h('td', null, new Date(e.updatedAt).toLocaleDateString()),
          );
        })),
      ),
    ) : h('p', { class: 'muted' }, 'No saved ideas yet. Name an idea on the Overview, or pick one from your problem backlog and click “Evaluate this”.'),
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
    h('button', { class: 'linkish', type: 'button', onclick: exportBackup }, 'Export everything'),
    ' · ',
    h('button', { class: 'linkish', type: 'button', onclick: () => $('import-input').click() }, 'Import a backup'),
  );
}

function exportBackup() {
  save.flush();
  saveProblems.flush();
  const data = { format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), entries: [...state.entries, ...state.problems] };
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `product-evaluation-tool-backup-${todayISO()}.json`);
  toast(`Backup downloaded (${state.entries.length} idea${state.entries.length === 1 ? '' : 's'}, ${state.problems.length} problem${state.problems.length === 1 ? '' : 's'})`, 'ok');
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
  const all = [...state.entries, ...state.problems];
  const clashes = incoming.filter(e => all.some(x => x.id === e.id)).length;
  const nIdeas = incoming.filter(e => e.kind !== 'problem').length, nProblems = incoming.length - nIdeas;
  if (!confirm(`Import ${nIdeas} idea(s) and ${nProblems} problem(s)?${clashes ? `\n\n${clashes} already exist here and will be replaced by the backup copy.` : ''}`)) return;
  try {
    for (const e of incoming) {
      await state.store.save(e);
      const key = e.kind === 'problem' ? 'problems' : 'entries';
      state[key] = state[key].filter(x => x.id !== e.id);
      state[key].push(e);
    }
  } catch (err) { toast(`Import stopped: ${err.message}`, 'error', 6000); }
  state.current = state.entries.find(e => incoming.includes(e)) || state.current;
  writeSheet();
  go('ideas');
  toast(`Imported ${nIdeas} idea(s) and ${nProblems} problem(s)`, 'ok');
}

// ------------------------------------------------------------------ boot

async function start(store) {
  state.store = store;
  $('storage-label').textContent = `Saved in: ${store.label}`;
  const all = await store.list();
  state.entries = all.filter(e => e.kind !== 'problem');
  state.problems = all.filter(e => e.kind === 'problem');
  state.current = sortedEntries()[0] || newEntry();
  $('app').hidden = false;
  const hash = location.hash.replace('#', '');
  if (hash) history.replaceState(null, '', location.pathname);
  if (hash === 'backlog') go('backlog');
  else if (hash === 'new') { state.current = newEntry(); go('overview'); }
  else if (!state.entries.length && !state.problems.length) go('start');
  else go('overview');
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
