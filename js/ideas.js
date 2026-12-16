// Progress calculations and the "Product ideas" spreadsheet.

import { STEPS, SCORECARD, MOTIONS } from './workflow.js';
import { buildXlsx } from './xlsx.js';

export const val = (entry, group, key) => {
  const v = entry.answers[group]?.[key];
  return v === undefined || v === null ? '' : String(v);
};

export function gateProgress(entry, step) {
  const total = step.gate.length;
  const done = step.gate.filter((_, i) => val(entry, `g_${step.id}`, `g${i}`) === '1').length;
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

export function ideaName(entry) {
  return entry.title.trim() || `Untitled idea (${new Date(entry.createdAt).toLocaleDateString()})`;
}

const dateOnly = iso => (iso ? String(iso).slice(0, 10) : '');

/** Build the workbook: one summary row per idea, plus every answer in long form. */
export function ideasWorkbook(entries) {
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
      { header: 'Why now', width: 36 },
      { header: 'Motion', width: 22 },
      { header: 'Funding', width: 22 },
      { header: 'Public / private', width: 22 },
      { header: 'First-release wedge', width: 36 },
      { header: 'Decision maker', width: 18 },
      { header: 'Stop date', width: 12 },
      { header: 'Paying customers', width: 12 },
      { header: 'Retention trend', width: 18 },
      { header: 'Scorecard gates (pass / fail / total)', width: 18 },
      { header: 'Scorecard average (1–5)', width: 12 },
      { header: 'Kill reason', width: 30 },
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
        val(e, 's1', 'why_now'),
        val(e, 's5', 'motion'),
        val(e, 's4', 'funding'),
        val(e, 's4', 'visibility'),
        val(e, 's5', 'wedge'),
        val(e, 's5', 'decision_maker'),
        val(e, 's6', 'stop_date'),
        val(e, 's8', 'customer_count'),
        val(e, 's9', 'retention_trend'),
        sc.gPass + sc.gFail ? `${sc.gPass} / ${sc.gFail} / ${sc.gTotal}` : '',
        sc.avg ?? '',
        val(e, 'status', 'state') === 'killed' ? val(e, 'status', 'reason') : '',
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
          if (f.type === 'checklist') a = f.items.filter((_, i) => val(e, s.id, `${f.id}__${i}`) === '1').join('\n');
          else a = val(e, s.id, f.id);
          if (a) answers.rows.push([name, `Step ${si + 1}: ${s.title}`, sec.title, f.label, a]);
        }
      }
      s.gate.forEach((g, gi) => {
        if (val(e, `g_${s.id}`, `g${gi}`) === '1') answers.rows.push([name, `Step ${si + 1}: ${s.title}`, 'Gate', g.text, '✔ True']);
      });
    });
  }

  const score = { name: 'Scorecard', columns: [
    { header: 'Idea', width: 26 }, { header: '#', width: 5 }, { header: 'Category', width: 14 },
    { header: 'Question', width: 60 }, { header: 'Type', width: 8 }, { header: 'Result', width: 9 },
  ], rows: [] };
  for (const e of sorted) {
    for (const q of SCORECARD) {
      const v = val(e, 'score', q.id);
      if (!v) continue;
      score.rows.push([ideaName(e), q.n, q.category, q.question, q.type === 'gate' ? 'Gate' : 'Scored', q.type === 'gate' ? (v === 'pass' ? 'Pass' : 'Fail') : Number(v)]);
    }
  }

  return buildXlsx([summary, answers, score]);
}
