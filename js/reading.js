// Appendix: reading list, organized by category. Edit freely.
// core: true marks the "start here" picks. Read status is remembered in this browser only.

import { h } from './util.js';

export const READING = [
  {
    category: 'Understand your customer',
    when: 'Steps 1 and 3: choosing the problem, defining the customer and buyer',
    books: [
      { title: 'The Mom Test', author: 'Rob Fitzpatrick', core: true, note: 'How to ask questions that get honest answers instead of polite compliments. Use it for discovery conversations and for writing your signup form.' },
      { title: 'Deploy Empathy', author: 'Michele Hansen', note: 'In-depth customer interviewing, for when you want to go deeper than a few short conversations.' },
    ],
  },
  {
    category: 'Positioning and offer',
    when: 'Step 5: shaping the solution',
    books: [
      { title: 'Obviously Awesome', author: 'April Dunford', core: true, note: 'How to describe what you do so the right buyers get it right away.' },
      { title: '$100M Offers', author: 'Alex Hormozi', note: 'How to structure and price an offer that’s hard to say no to, including founding-member and pre-sale offers.' },
    ],
  },
  {
    category: 'Marketing foundations',
    when: 'Track B (marketing-led), from Step 5 on',
    books: [
      { title: 'This Is Marketing', author: 'Seth Godin', core: true, note: 'Marketing to a small, specific audience you serve well, rather than shouting at everyone.' },
      { title: 'Building a StoryBrand', author: 'Donald Miller', note: 'A simple framework for landing pages and messaging where the customer is the hero and your product is the guide.' },
    ],
  },
  {
    category: 'Channels and traction',
    when: 'Steps 7–10: validation, first customers and growth',
    books: [
      { title: 'Traction', author: 'Gabriel Weinberg & Justin Mares', core: true, note: 'The main ways to get customers and how to test each one cheaply.' },
      { title: '$100M Leads', author: 'Alex Hormozi', note: 'Practical lead generation: content, paid ads and lead magnets.' },
    ],
  },
  {
    category: 'Copywriting',
    when: 'Landing pages, ads and outreach (Steps 7–8)',
    books: [
      { title: 'Everybody Writes', author: 'Ann Handley', core: true, note: 'Clear writing for marketing.' },
      { title: 'Breakthrough Advertising', author: 'Eugene Schwartz', note: 'The classic on how ready a buyer is to buy and how that changes your message. It’s dense, so read it once your messaging is already working.' },
    ],
  },
  {
    category: 'Building in public',
    when: 'Step 4: deciding public vs. private, and ongoing',
    books: [
      { title: 'Show Your Work!', author: 'Austin Kleon', note: 'A short, practical guide to sharing your process. Works for a personal persona or a brand account.' },
    ],
  },
  {
    category: 'Sales-led selling',
    when: 'Track A (sales-led): large deals with several decision-makers',
    books: [
      { title: 'SPIN Selling', author: 'Neil Rackham', note: 'Research-based questioning for complex, high-value sales.' },
      { title: 'The Challenger Sale', author: 'Matthew Dixon & Brent Adamson', note: 'Teaching buyers something new about their business, and tailoring the message to each stakeholder.' },
      { title: 'Gap Selling', author: 'Keenan', note: 'Selling by understanding the gap between the buyer’s current state and where they want to be.' },
      { title: 'Predictable Revenue', author: 'Aaron Ross', note: 'Building a repeatable outbound sales process.' },
      { title: 'Sales Pitch', author: 'April Dunford', note: 'Turning your positioning into a sales pitch that works with real buyers.' },
    ],
  },
  {
    category: 'Systems and AI automation',
    when: 'Throughout, and once the basics work',
    books: [
      { title: 'The E-Myth Revisited', author: 'Michael Gerber', note: 'Building systems instead of doing everything yourself, which is the mindset behind automating your work.' },
      { title: 'AI Engineering', author: 'Chip Huyen', note: 'Solid basics for building with large language models if you want to go beyond no-code tools.' },
    ],
    extra: 'For automation, hands-on practice matters more than books, because the tools change faster than books get published. Learn from the tools’ own docs and templates (for example n8n workflow templates, Clay University, and the Anthropic and OpenAI API docs).',
  },
];

const KEY = 'pw.readingList';
function loadRead() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } }
function saveRead(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* storage disabled */ } }
const bookKey = b => `${b.title}|${b.author}`;

export function readingCounts() {
  const read = loadRead();
  const all = READING.flatMap(c => c.books);
  return { read: all.filter(b => read[bookKey(b)]).length, total: all.length };
}

export function readingView(onChange) {
  const read = loadRead();
  const core = READING.flatMap(c => c.books.filter(b => b.core));
  const counter = h('span', { class: 'small muted' });
  const paint = () => { const c = readingCounts(); counter.textContent = `${c.read} of ${c.total} read`; };
  paint();
  const bookItem = b => h('li', { class: 'book' },
    h('label', null,
      h('input', {
        type: 'checkbox', checked: !!read[bookKey(b)],
        onchange: e => { if (e.target.checked) read[bookKey(b)] = 1; else delete read[bookKey(b)]; saveRead(read); paint(); onChange?.(); },
      }),
      h('span', null,
        h('strong', null, b.title), ` by ${b.author}`, b.core ? h('span', { class: 'core-tag' }, 'Start here') : null,
        h('span', { class: 'book-note' }, b.note)),
    ));
  return [
    h('div', { class: 'step-head' }, h('div', { class: 'small muted' }, 'Appendix'), h('h1', null, 'Reading list')),
    h('p', { class: 'muted' }, 'Books organized by category, with the steps and tracks where each helps most. Tick the ones you’ve read; that is remembered in this browser only.'),
    h('section', { class: 'card' },
      h('div', { class: 'row' }, h('h2', null, 'Start here: the core five'), h('span', { class: 'spacer' }), counter),
      h('p', { class: 'guidance' }, 'If you only read five: ', core.map((b, i) => [i ? ', ' : '', h('em', null, b.title)]), '. Read the “Start here” book in each category first; the others are for going deeper.'),
    ),
    READING.map(c => h('section', { class: 'card' },
      h('h2', null, c.category),
      h('p', { class: 'guidance' }, c.when),
      h('ul', { class: 'books' }, c.books.map(bookItem)),
      c.extra ? h('p', { class: 'small muted' }, c.extra) : null,
    )),
  ];
}
