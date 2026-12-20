// Progress calculations and the "Product ideas" spreadsheet.

import { STEPS, SCORECARD, MOTIONS, motionDisplay, fundingDisplay } from './workflow.js';
import { buildXlsx } from './xlsx.js';
import { signal, lastReviewed, reviewDue, problemStatus } from './backlog.js';

export const val = (entry, group, key) => {
  const v = entry.answers[group]?.[key];
  return v === undefined || v === null ? '' : String(v);
};

/** The steps a big gate checks automatically: every earlier step that has a gate. */
export function priorGatedSteps(step) {
  if (!step.bigGate) return [];
  return STEPS.slice(0, STEPS.indexOf(step)).filter(s => s.gate.length);
}

/** Where a gate item's tick is stored: [group, key]. Items keep their key when moved between steps. */
export function gateKey(step, g, i) {
  return [g.store || `g_${step.id}`, g.id || `g${i}`];
}

export function gateProgress(entry, step) {
  let total = step.gate.length;
  let done = step.gate.filter((g, i) => val(entry, ...gateKey(step, g, i)) === '1').length;
  // A big gate also requires every earlier gate to be passed (ticked automatically).
  for (const prior of priorGatedSteps(step)) {
    total++;
    if (gateProgress(entry, prior).passed) done++;
  }
  return { done, total, passed: total > 0 && done === total };
}

/** Index of the first step whose gate isn't passed (10 = all gates passed → Grow). */
export function currentStepIndex(entry) {
  const i = STEPS.findIndex(s => s.gate.length && !gateProgress(entry, s).passed);
  return i === -1 ? STEPS.length - 1 : i;
}

export function gatesPassed(entry) {
  const gated = STEPS.filter(s => s.gate.length);
  return { passed: gated.filter(s => gateProgress(entry, s).passed).length, total: gated.length };
}

export function motionOf(entry) {
  const label = val(entry, 's5', 'motion');
  return MOTIONS.find(m => m.label === label) || null;
}

export function statusOf(entry) {
  if (val(entry, 'status', 'state') === 'killed') return 'Killed';
  if (gatesPassed(entry).passed === gatesPassed(entry).total) return 'Growing';
  return 'Active';
}

export function scorecardSummary(entry) {
  let gPass = 0, gFail = 0, gTotal = 0, sSum = 0, sCount = 0, sTotal = 0;
  for (const q of SCORECARD) {
    const v = val(entry, 'score', q.id);
    if (q.type === 'gate') { gTotal++; if (v === 'pass') gPass++; else if (v === 'fail') gFail++; }
    else { sTotal++; const n = Number(v); if (n >= 1 && n <= 5) { sSum += n; sCount++; } }
  }
  return { gPass, gFail, gTotal, sSum, sCount, sTotal, avg: sCount ? Math.round((sSum / sCount) * 10) / 10 : null };
}

/** Per-category results, in scorecard order. */
export function scorecardByCategory(entry) {
  const cats = [];
  for (const q of SCORECARD) {
    let c = cats.find(x => x.category === q.category);
    if (!c) { c = { category: q.category, gPass: 0, gFail: 0, gTotal: 0, sSum: 0, sCount: 0, sTotal: 0 }; cats.push(c); }
    const v = val(entry, 'score', q.id);
    if (q.type === 'gate') { c.gTotal++; if (v === 'pass') c.gPass++; else if (v === 'fail') c.gFail++; }
    else { c.sTotal++; const n = Number(v); if (n >= 1 && n <= 5) { c.sSum += n; c.sCount++; } }
  }
  for (const c of cats) c.avg = c.sCount ? Math.round((c.sSum / c.sCount) * 10) / 10 : null;
  return cats;
}

export function ideaName(entry) {
  return entry.title.trim() || `Untitled idea (${new Date(entry.createdAt).toLocaleDateString()})`;
}

const dateOnly = iso => (iso ? String(iso).slice(0, 10) : '');

/** Build the workbook: one summary row per idea, every answer, quick scorecard results and the problem backlog. */
export function ideasWorkbook(entries, problems = []) {
  const sorted = [...entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const gated = STEPS.filter(s => s.gate.length);

  const summary = {
    name: 'Product ideas',
    columns: [
      { header: 'Idea', width: 28 },
      { header: 'Status', width: 10 },
      { header: 'Current step', width: 30 },
      { header: 'Gates passed', width: 12 },
      ...gated.map(s => ({ header: `Step ${STEPS.indexOf(s) + 1} gate`, width: 11 })),
      { header: 'End state (Z)', width: 36 },
      { header: 'Next problem (A → B)', width: 36 },
      { header: 'Problem (one sentence)', width: 40 },
      { header: 'Customer', width: 36 },
      { header: 'Industry / sector', width: 30 },
      { header: 'Why now', width: 36 },
      { header: 'Sales model', width: 22 },
      { header: 'Funding', width: 22 },
      { header: 'Public / private', width: 22 },
      { header: 'First-release wedge', width: 36 },
      { header: 'Stop date', width: 12 },
      { header: 'Paying customers', width: 12 },
      { header: 'Retention trend', width: 18 },
      { header: 'Quick scorecard: pass / fail / total', width: 18 },
      { header: 'Quick scorecard: average (1–5)', width: 14 },
      { header: 'Kill reason', width: 30 },
      { header: 'From backlog problem', width: 30 },
      { header: 'Created', width: 11 },
      { header: 'Updated', width: 11 },
    ],
    rows: sorted.map(e => {
      const cur = currentStepIndex(e);
      const gp = gatesPassed(e);
      const sc = scorecardSummary(e);
      return [
        ideaName(e),
        statusOf(e),
        `Step ${cur + 1}: ${STEPS[cur].title}`,
        `${gp.passed} / ${gp.total}`,
        ...gated.map(s => { const p = gateProgress(e, s); return p.passed ? '✔' : p.done ? `${p.done}/${p.total}` : ''; }),
        val(e, 'ov', 'end_state'),
        val(e, 'ov', 'next_problem'),
        val(e, 's2', 'chosen'),
        val(e, 's3', 'customer'),
        val(e, 's1', 'industry'),
        val(e, 's1', 'why_now'),
        motionDisplay(val(e, 's5', 'motion')),
        fundingDisplay(val(e, 's4', 'funding')),
        val(e, 's4', 'visibility'),
        val(e, 's5', 'wedge'),
        val(e, 's6', 'stop_date'),
        val(e, 's8', 'customer_count'),
        val(e, 's9', 'retention_trend'),
        sc.gPass + sc.gFail ? `${sc.gPass} / ${sc.gFail} / ${sc.gTotal}` : '',
        sc.avg ?? '',
        val(e, 'status', 'state') === 'killed' ? val(e, 'status', 'reason') : '',
        (problems.find(p => p.id === val(e, 'origin', 'problem')) || {}).title || '',
        dateOnly(e.createdAt),
        dateOnly(e.updatedAt),
      ];
    }),
  };

  const answers = { name: 'All answers', columns: [
    { header: 'Idea', width: 26 }, { header: 'Step', width: 30 }, { header: 'Section', width: 26 },
    { header: 'Question', width: 50 }, { header: 'Answer', width: 60 },
  ], rows: [] };
  for (const e of sorted) {
    const name = ideaName(e);
    for (const [key, label] of [['end_state', 'End state (Z)'], ['next_problem', 'Next problem (A → B)']]) {
      if (val(e, 'ov', key)) answers.rows.push([name, 'Overview', '', label, val(e, 'ov', key)]);
    }
    STEPS.forEach((s, si) => {
      for (const sec of s.sections) {
        for (const f of sec.fields) {
          let a;
          const g = f.store || s.id;
          if (f.type === 'checklist') a = f.items.filter((_, i) => val(e, g, `${f.id}__${i}`) === '1').join('\n');
          else a = val(e, g, f.id);
          if (f.id === 'motion') a = motionDisplay(a);
          if (f.id === 'funding') a = fundingDisplay(a);
          if (a) answers.rows.push([name, `Step ${si + 1}: ${s.title}`, sec.title, f.label, a]);
        }
      }
      s.gate.forEach((g, gi) => {
        if (val(e, ...gateKey(s, g, gi)) === '1') answers.rows.push([name, `Step ${si + 1}: ${s.title}`, 'Gate', g.text, '✔ True']);
      });
    });
  }

  const score = { name: 'Quick scorecard', columns: [
    { header: 'Idea', width: 26 }, { header: '#', width: 5 }, { header: 'Category', width: 14 },
    { header: 'Question', width: 60 }, { header: 'Type', width: 11 }, { header: 'Result', width: 9 },
  ], rows: [] };
  for (const e of sorted) {
    for (const q of SCORECARD) {
      const v = val(e, 'score', q.id);
      if (!v) continue;
      score.rows.push([ideaName(e), q.n, q.category, q.question, q.type === 'gate' ? 'Pass / Fail' : '1–5', q.type === 'gate' ? (v === 'pass' ? 'Pass' : 'Fail') : Number(v)]);
    }
  }

  const byId = id => entries.find(e => e.id === id);
  const pval = (p, g, k) => { const v = p.answers[g]?.[k]; return v === undefined || v === null ? '' : String(v); };
  const backlog = { name: 'Problem backlog', columns: [
    { header: 'Problem', width: 40 }, { header: 'Signal (2–12)', width: 10 }, { header: 'Status', width: 15 },
    { header: 'Who had it', width: 22 }, { header: 'Trying to do', width: 28 }, { header: 'Workaround today', width: 28 }, { header: 'Existing solutions', width: 28 },
    { header: 'Source', width: 22 }, { header: 'Industry', width: 18 },
    { header: 'How often (1–5)', width: 10 }, { header: 'How painful (1–5)', width: 10 },
    { header: 'Raised unprompted', width: 10 }, { header: 'Already paid for', width: 10 },
    { header: 'Evaluated as idea', width: 26 }, { header: 'Notes', width: 40 },
    { header: 'Noted', width: 11 }, { header: 'Last reviewed', width: 11 }, { header: 'Review due', width: 9 },
  ], rows: [...problems]
    .sort((a, b) => (signal(b) ?? -1) - (signal(a) ?? -1) || b.updatedAt.localeCompare(a.updatedAt))
    .map(p => {
      const idea = byId(pval(p, 'status', 'idea'));
      const num = k => { const n = Number(pval(p, 'r', k)); return n >= 1 && n <= 5 ? n : ''; };
      return [
        p.title, signal(p) ?? '', problemStatus(p, byId),
        pval(p, 'p', 'who'), pval(p, 'p', 'trying'), pval(p, 'p', 'workaround'), pval(p, 'p', 'existing'),
        pval(p, 'p', 'source'), pval(p, 'p', 'industry'),
        num('frequency'), num('severity'), pval(p, 'r', 'unprompted'), pval(p, 'r', 'paying'),
        idea ? ideaName(idea) : '', pval(p, 'p', 'notes'),
        dateOnly(p.createdAt), lastReviewed(p), reviewDue(p) ? 'Yes' : '',
      ];
    }) };

  return buildXlsx([summary, answers, score, backlog]);
}
