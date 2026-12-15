// The questionnaire. Edit this file to change, reorder or add questions.
// Field types:
//   long   — multi-line text
//   short  — one-line text
//   choice — pick one option     (options: [...], optional warnIf: 'option text' + warning)
//   scale  — 1 to 5 rating       (low / high labels)
// Every field needs an id that is unique within its question.

export const QUESTIONS = [
  {
    id: 'why',
    title: 'Decide why you’re building before deciding what',
    guidance: 'Write down what drives you besides money. If money is the only answer, you’ll quit when it gets hard. Only shortlist ideas you could work on for years without getting bored.',
    fields: [
      { id: 'drives', type: 'long', label: 'What drives you besides money?' },
      {
        id: 'longevity', type: 'choice', label: 'Could you work on this kind of thing for years without getting bored?',
        options: ['Yes', 'Not sure', 'No, it’s mostly about the money'],
        warnIf: 'No, it’s mostly about the money',
        warning: 'If money is the only answer, you’ll likely quit when it gets hard. Look for a different idea.',
      },
    ],
  },
  {
    id: 'problems',
    title: 'List the problems you’ve dealt with firsthand',
    guidance: 'Think across your work and your life. Then look for the ones where you already know the pain better than most people. Your best idea is usually sitting inside your past problems.',
    fields: [
      { id: 'list', type: 'long', label: 'Problems you’ve dealt with firsthand (one per line)', rows: 6 },
      { id: 'edge', type: 'long', label: 'Which of these do you know better than most people, and why?' },
    ],
  },
  {
    id: 'want',
    title: 'Ask yourself what you would want to exist',
    guidance: 'Don’t ask other people what they want at this stage. They tend to describe tools that already exist, which leads to a stale product.',
    fields: [
      { id: 'wish', type: 'long', label: 'What would you want to exist?', rows: 5 },
    ],
  },
  {
    id: 'weird',
    title: 'Pick the weirdest version that excites you',
    guidance: 'Being stoked about an idea is what gets the best work out of you. Users will tell you what they think after launch, so save their opinions until then.',
    fields: [
      { id: 'version', type: 'long', label: 'Describe the weirdest version that excites you', rows: 5 },
      { id: 'excitement', type: 'scale', label: 'How excited are you about it?', low: 'Meh', high: 'Can’t stop thinking about it' },
    ],
  },
];

/** True when a field has an answer. */
export function isAnswered(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

/** A question counts as answered when all of its fields are filled in. */
export function questionDone(q, answers) {
  const a = answers[q.id] || {};
  return q.fields.every(f => isAnswered(a[f.id]));
}
