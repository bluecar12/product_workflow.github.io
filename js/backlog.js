// Problem backlog: capture problems as you notice them, let them age, review them monthly,
// and hand the promising ones to the evaluation workflow.

import { h, uid, todayISO } from './util.js';
import { ENTRY_FORMAT } from './storage/stores.js';

export const SOURCES = [
  'Day-to-day frustration',
  'People I know from the inside (a profession, community or industry)',
  'Niche passion',
  'Gap in an industry',
  'Other',
];

export const REVIEW_DAYS = 30;

export const WHERE_TO_LOOK = [
  ['Things that frustrate you day to day', 'Small annoyances often point to large markets: if you feel the friction, thousands of others probably do too.'],
  ['People you have unique connections to', 'A profession, community or industry you know from the inside. What did you complain about in past jobs? What workarounds did you build? What did you wish someone would sell you?'],
  ['Niche passions you have', 'Good ideas usually come from at least two of these three lists.'],
  ['Gaps in a growing industry', 'Pick a growing industry, then look where time, money and errors pile up: handoffs between companies or teams, processes run on spreadsheets or paper, work growing faster than headcount, new compliance work nobody has tooled for, and segments too small for big vendors. Read forums, 1–3 star reviews, job postings and conference agendas. Ask AI to role-play operators, buyers and regulators describing their headaches, then confirm with real people.'],
];

export const CAPTURE_TIPS = [
  'Write problems down when they happen: who had the problem, what they were trying to do, and what workaround they used.',
  'Spreadsheets, manual work and paid consultants are signs the problem is real.',
  'Describe the problem without mentioning a solution or technology. “Interesting to build” and “painful enough to pay for” are different questions.',
  'You don’t have to work on a problem right away. Let it age, and revisit the list monthly. Problems that keep resurfacing earn a deeper look; ones that fade weren’t worth solving.',
];

export function newProblem(title = '') {
  const now = new Date().toISOString();
  return { format: ENTRY_FORMAT, kind: 'problem', id: uid('prob'), title, answers: { p: {}, r: {}, status: { state: 'active' } }, createdAt: now, updatedAt: now };
}

const pv = (p, g, k) => { const v = p.answers[g]?.[k]; return v === undefined || v === null ? '' : String(v); };

/** 2–12: frequency + severity (1–5 each) + 1 if raised unprompted + 1 if people already pay. null until rated. */
export function signal(p) {
  const f = Number(pv(p, 'r', 'frequency')), s = Number(pv(p, 'r', 'severity'));
  if (!(f >= 1 && s >= 1)) return null;
  return f + s + (pv(p, 'r', 'unprompted') === 'Yes' ? 1 : 0) + (pv(p, 'r', 'paying') === 'Yes' ? 1 : 0);
}

export function lastReviewed(p) { return pv(p, 'r', 'reviewed') || p.createdAt.slice(0, 10); }

export function reviewDue(p) {
  if (pv(p, 'status', 'state') === 'archived') return false;
  const d = new Date(lastReviewed(p) + 'T00:00:00');
  return (Date.now() - d.getTime()) / 86400000 >= REVIEW_DAYS;
}

export function problemStatus(p, ideaById) {
  if (pv(p, 'status', 'state') === 'archived') return 'Archived';
  const idea = pv(p, 'status', 'idea') && ideaById(pv(p, 'status', 'idea'));
  return idea ? 'Being evaluated' : 'In backlog';
}

/**
 * Render the backlog page.
 * api: { problems, ideaById(id), change(p), add(p), remove(p), evaluate(p), openIdea(id), rerender(), fill(el, items), filter, setFilter(f) }
 */
export function backlogView(api) {
  const { problems } = api;
  const active = problems.filter(p => pv(p, 'status', 'state') !== 'archived');
  const due = active.filter(reviewDue).length;

  // quick capture
  const title = h('input', { class: 'input', type: 'text', placeholder: 'The problem, in one line (no solutions yet)', maxlength: 300, 'aria-label': 'Problem' });
  const who = h('input', { class: 'input', type: 'text', placeholder: 'Who had it?', 'aria-label': 'Who had it' });
  const workaround = h('input', { class: 'input', type: 'text', placeholder: 'What workaround do they use today?', 'aria-label': 'Workaround' });
  const source = h('select', { class: 'input', 'aria-label': 'Where it came from' },
    h('option', { value: '' }, 'Where did it come from?'), SOURCES.map(s => h('option', { value: s }, s)));
  const addBtn = h('button', {
    class: 'btn primary', type: 'button', onclick: () => {
      if (!title.value.trim()) { title.focus(); return; }
      const p = newProblem(title.value.trim());
      p.answers.p = { who: who.value.trim(), workaround: workaround.value.trim(), source: source.value };
      api.add(p);
    },
  }, 'Add to backlog');
  title.addEventListener('keydown', e => { if (e.key === 'Enter') addBtn.click(); });

  const filters = [['active', `Active (${active.length})`], ['due', `Review due (${due})`], ['archived', `Archived (${problems.length - active.length})`]];
  let list = problems;
  if (api.filter === 'active') list = active;
  else if (api.filter === 'due') list = active.filter(reviewDue);
  else if (api.filter === 'archived') list = problems.filter(p => pv(p, 'status', 'state') === 'archived');
  list = [...list].sort((a, b) => (signal(b) ?? -1) - (signal(a) ?? -1) || b.updatedAt.localeCompare(a.updatedAt));

  return [
    h('div', { class: 'step-head' }, h('div', { class: 'small muted' }, 'Find'), h('h1', null, 'Problem backlog')),
    h('p', { class: 'muted' }, 'Keep a running list of problems you notice, even small ones. Let them age, review them monthly, and evaluate the ones that keep coming back.'),
    h('section', { class: 'card' },
      h('h2', null, 'Capture a problem'),
      h('div', { class: 'capture' }, title, who, workaround, source, addBtn),
      h('details', { class: 'help small' },
        h('summary', null, 'Tips for capturing problems'),
        h('ul', null, CAPTURE_TIPS.map(t => h('li', null, t)))),
    ),
    h('details', { class: 'card where', open: problems.length === 0 },
      h('summary', null, h('h2', { class: 'inline' }, 'Where to look for problems')),
      h('div', { class: 'where-grid' }, WHERE_TO_LOOK.map(([a, b]) => h('div', { class: 'where-item' }, h('h3', null, a), h('p', null, b)))),
    ),
    h('div', { class: 'row filter-row' },
      filters.map(([id, label]) => h('button', { class: `chip-btn${api.filter === id ? ' on' : ''}`, type: 'button', onclick: () => api.setFilter(id) }, label)),
      h('span', { class: 'spacer' }),
      h('span', { class: 'small muted' }, 'Sorted by signal: how often × how painful, plus raised unprompted and already paid for.'),
    ),
    list.length
      ? list.map(p => problemCard(p, api))
      : h('p', { class: 'muted' }, api.filter === 'due' ? 'Nothing is due for review.' : 'No problems here yet. Capture one above.'),
  ];
}

function scaleRow(p, api, key, label, low, high) {
  const v = pv(p, 'r', key);
  return h('div', { class: 'review-row' },
    h('div', { class: 'review-label' }, h('strong', null, label), h('span', { class: 'small muted' }, ` 1 = ${low} · 5 = ${high}`)),
    h('div', null, [1, 2, 3, 4, 5].map(n => h('label', { class: 'pill-opt' },
      h('input', { type: 'radio', name: `${p.id}_${key}`, checked: v === String(n), onchange: () => { (p.answers.r ||= {})[key] = String(n); api.change(p, true); } }),
      h('span', null, String(n))))),
  );
}

function yesNoRow(p, api, key, label) {
  const v = pv(p, 'r', key);
  return h('div', { class: 'review-row' },
    h('div', { class: 'review-label' }, h('strong', null, label)),
    h('div', null, ['Yes', 'No'].map(o => h('label', { class: `pill-opt ${o === 'Yes' ? 'pass' : 'fail'}` },
      h('input', { type: 'radio', name: `${p.id}_${key}`, checked: v === o, onchange: () => { (p.answers.r ||= {})[key] = o; api.change(p, true); } }),
      h('span', null, o)))),
  );
}

function textInput(p, api, key, label, long) {
  const id = `${p.id}__${key}`;
  const v = key === 'title' ? p.title : pv(p, 'p', key);
  const on = e => { if (key === 'title') p.title = e.target.value; else (p.answers.p ||= {})[key] = e.target.value; api.change(p); };
  return h('div', { class: 'field' },
    h('label', { for: id }, label),
    long ? h('textarea', { id, class: 'input', rows: 3, value: v, oninput: on }) : h('input', { id, class: 'input', type: 'text', value: v, oninput: on }));
}

function problemCard(p, api) {
  const sig = signal(p);
  const status = problemStatus(p, api.ideaById);
  const ideaId = pv(p, 'status', 'idea');
  const idea = ideaId && api.ideaById(ideaId);
  const archived = status === 'Archived';
  return h('details', { class: `card problem${archived ? ' archived' : ''}`, open: api.openId === p.id },
    h('summary', null,
      h('span', { class: `signal${sig === null ? ' none' : sig >= 9 ? ' high' : sig <= 5 ? ' low' : ''}`, title: 'Signal (2–12)' }, sig === null ? '–' : String(sig)),
      h('span', { class: 'problem-title' }, p.title || 'Untitled problem'),
      h('span', { class: 'chips' },
        reviewDue(p) ? h('span', { class: 'mini due' }, 'Review due') : null,
        idea ? h('span', { class: 'mini eval' }, 'Being evaluated') : null,
        archived ? h('span', { class: 'mini' }, 'Archived') : null,
      ),
    ),
    h('div', { class: 'problem-body' },
      textInput(p, api, 'title', 'Problem (one line, no solutions)'),
      h('div', { class: 'two-col' },
        textInput(p, api, 'who', 'Who had it?'),
        textInput(p, api, 'trying', 'What were they trying to do?'),
      ),
      textInput(p, api, 'workaround', 'What workaround do they use today? (spreadsheets, manual work, consultants)'),
      h('div', { class: 'two-col' },
        h('div', { class: 'field' },
          h('label', { for: `${p.id}__source` }, 'Where it came from'),
          h('select', { id: `${p.id}__source`, class: 'input', onchange: e => { (p.answers.p ||= {}).source = e.target.value; api.change(p); } },
            h('option', { value: '' }, '—'), SOURCES.map(s => h('option', { value: s, selected: pv(p, 'p', 'source') === s }, s)))),
        textInput(p, api, 'industry', 'Industry (if you know it)'),
      ),
      textInput(p, api, 'notes', 'Notes (each time it comes up again, jot it down here)', true),
      h('div', { class: 'review' },
        h('h3', null, 'Monthly review'),
        scaleRow(p, api, 'frequency', 'How often does it happen?', 'Yearly', 'Daily'),
        scaleRow(p, api, 'severity', 'How painful is it?', 'Mild annoyance', 'Costs money or sleep weekly'),
        yesNoRow(p, api, 'unprompted', 'Do others bring it up unprompted?'),
        yesNoRow(p, api, 'paying', 'Does anyone already pay to solve it (even badly)?'),
        h('div', { class: 'row' },
          h('span', { class: 'small muted' }, `Noted ${p.createdAt.slice(0, 10)} · last reviewed ${lastReviewed(p)}`),
          h('span', { class: 'spacer' }),
          h('button', { class: 'btn small', type: 'button', onclick: () => { (p.answers.r ||= {}).reviewed = todayISO(); api.change(p, true); } }, 'Mark reviewed today'),
        ),
      ),
      h('div', { class: 'row problem-actions' },
        idea
          ? h('button', { class: 'btn primary', type: 'button', onclick: () => api.openIdea(idea.id) }, `Open “${idea.title || 'idea'}” →`)
          : h('button', { class: 'btn primary', type: 'button', onclick: () => api.evaluate(p) }, 'Evaluate this →'),
        h('span', { class: 'spacer' }),
        h('button', {
          class: 'btn small', type: 'button', onclick: () => {
            (p.answers.status ||= {}).state = archived ? 'active' : 'archived';
            api.change(p, true);
          },
        }, archived ? 'Restore' : 'Archive (it faded)'),
        h('button', { class: 'btn small danger', type: 'button', onclick: () => api.remove(p) }, 'Delete'),
      ),
    ),
  );
}
