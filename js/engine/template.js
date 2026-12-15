// Tiny logic-light template engine.
//   {{ path }}                         value
//   {{ path | upper }}                 filters: upper lower title trim date money
//                                      number:2 currency:"EUR" default:"text"
//   {{#if path}} … {{else}} … {{/if}}
//   {{#unless path}} … {{/unless}}
// Missing values are reported through opts.onMissing(path) so callers can
// highlight them (preview) or leave a visible placeholder (exports).

import { toNumber } from './formula.js';

const TAG_RE = /\{\{\s*([\s\S]*?)\s*\}\}/g;
const cache = new Map();

export function compile(src) {
  src = String(src ?? '');
  if (cache.has(src)) return cache.get(src);
  const root = { type: 'root', children: [] };
  // Each frame: the block node and the array new nodes are appended to.
  const stack = [{ node: root, target: root.children }];
  const errors = [];
  const top = () => stack[stack.length - 1];
  let last = 0;
  let m;
  TAG_RE.lastIndex = 0;
  while ((m = TAG_RE.exec(src))) {
    if (m.index > last) top().target.push({ type: 'text', value: src.slice(last, m.index) });
    last = TAG_RE.lastIndex;
    const tag = m[1];
    let mm;
    if ((mm = /^#(if|unless)\s+(.+)$/.exec(tag))) {
      const node = { type: mm[1], expr: parseExpr(mm[2]), children: [], elseChildren: null };
      top().target.push(node);
      stack.push({ node, target: node.children });
    } else if (tag === 'else') {
      const f = top();
      if ((f.node.type === 'if' || f.node.type === 'unless') && f.node.elseChildren === null) {
        f.node.elseChildren = [];
        f.target = f.node.elseChildren;
      } else errors.push('{{else}} without a matching {{#if}}');
    } else if ((mm = /^\/(if|unless)$/.exec(tag))) {
      if (top().node.type === mm[1]) stack.pop();
      else errors.push(`{{/${mm[1]}}} without a matching {{#${mm[1]}}}`);
    } else if (tag.startsWith('!')) {
      // {{! comment }}
    } else if (!tag) {
      errors.push('Empty {{ }} tag');
    } else {
      top().target.push({ type: 'var', expr: parseExpr(tag) });
    }
  }
  if (last < src.length) top().target.push({ type: 'text', value: src.slice(last) });
  while (stack.length > 1) errors.push(`{{#${stack.pop().node.type}}} is never closed`);
  const compiled = { root, errors };
  if (cache.size > 500) cache.clear();
  cache.set(src, compiled);
  return compiled;
}

function splitPipes(s) {
  const parts = [];
  let cur = '';
  let q = null;
  for (const ch of s) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '|') { parts.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur.trim());
  return parts;
}

function unquote(s) {
  s = s.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1);
  return s;
}

export function parseExpr(s) {
  const [head, ...rest] = splitPipes(s);
  const filters = rest.filter(Boolean).map(f => {
    const i = f.indexOf(':');
    if (i === -1) return { name: f.trim().toLowerCase(), arg: undefined, quoted: false };
    const rawArg = f.slice(i + 1).trim();
    return { name: f.slice(0, i).trim().toLowerCase(), arg: unquote(rawArg), quoted: /^["']/.test(rawArg) };
  });
  const literal = /^(["']).*\1$/.test(head) ? unquote(head) : undefined;
  return { path: literal === undefined ? head : null, literal, filters };
}

function blank(v) {
  return v === undefined || v === null || typeof v === 'object' ||
    (typeof v === 'string' && v.trim() === '') || (typeof v === 'number' && Number.isNaN(v));
}

function parseISODate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim());
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

const FILTERS = {
  upper: v => String(v).toUpperCase(),
  lower: v => String(v).toLowerCase(),
  title: v => String(v).toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()),
  trim: v => String(v).trim(),
  date: (v, arg) => {
    const d = parseISODate(v);
    if (!d) return v;
    const style = ['short', 'medium', 'long', 'full'].includes(arg) ? arg : 'long';
    return new Intl.DateTimeFormat(undefined, { dateStyle: style }).format(d);
  },
  number: (v, arg) => {
    const n = toNumber(v);
    if (Number.isNaN(n)) return v;
    const d = arg === undefined ? undefined : Math.max(0, Math.min(10, parseInt(arg, 10) || 0));
    return new Intl.NumberFormat(undefined, d === undefined ? {} : { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  },
  money: v => {
    const n = toNumber(v);
    if (Number.isNaN(n)) return v;
    return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  },
  currency: (v, arg) => {
    const n = toNumber(v);
    if (Number.isNaN(n)) return v;
    const plain = () => new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
    if (!/^[A-Za-z]{3}$/.test(String(arg || '').trim())) return plain();
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: String(arg).trim().toUpperCase() }).format(n); }
    catch { return plain(); }
  },
  // {{ passed | yesno:"Build it|Drop it" }}  → first text when truthy, second otherwise
  yesno: (v, arg) => {
    const [yes, no] = String(arg ?? 'Yes|No').split('|');
    return truthy(v) ? (yes ?? 'Yes') : (no ?? 'No');
  },
  percent: v => {
    const n = toNumber(v);
    return Number.isNaN(n) ? v : `${n}%`;
  },
};
export const FILTER_NAMES = [...Object.keys(FILTERS), 'default'];

/**
 * Evaluate an expression. Returns { value, missing: boolean, path }.
 */
export function evalExpr(expr, lookup) {
  let v = expr.literal !== undefined ? expr.literal : lookup(expr.path);
  let missing = blank(v);
  for (const f of expr.filters) {
    // Unquoted arguments may name a variable: {{ total | currency:currency }}
    let arg = f.arg;
    if (arg !== undefined && !f.quoted && /^[A-Za-z_][\w.]*$/.test(arg)) {
      const av = lookup(arg);
      if (av !== undefined && av !== null && typeof av !== 'object') arg = String(av);
    }
    if (f.name === 'default') {
      if (missing) { v = arg ?? ''; missing = false; }
      continue;
    }
    if (missing) continue;
    const fn = FILTERS[f.name];
    if (fn) v = fn(v, arg);
  }
  return { value: v, missing, path: expr.path || '' };
}

function truthy(v) {
  if (blank(v)) return false;
  if (typeof v === 'number') return v !== 0;
  const s = String(v).trim().toLowerCase();
  return !(s === 'false' || s === 'no' || s === '0');
}

/**
 * Render a template string.
 * @param {string} src
 * @param {(path:string)=>any} lookup
 * @param {{onMissing?:(path:string)=>string}} opts
 * @returns {{text:string, missing:string[], errors:string[]}}
 */
export function render(src, lookup, opts = {}) {
  const { root, errors } = compile(src);
  const missing = [];
  const onMissing = opts.onMissing || (() => '');
  let out = '';
  const walk = (nodes) => {
    for (const n of nodes) {
      if (n.type === 'text') out += n.value;
      else if (n.type === 'var') {
        const r = evalExpr(n.expr, lookup);
        if (r.missing) { missing.push(r.path); out += onMissing(r.path); }
        else out += String(r.value);
      } else if (n.type === 'if' || n.type === 'unless') {
        const r = evalExpr(n.expr, lookup);
        let cond = !r.missing && truthy(r.value);
        if (n.type === 'unless') cond = !cond;
        walk(cond ? n.children : (n.elseChildren || []));
      }
    }
  };
  walk(root.children);
  return { text: out, missing, errors };
}

/** All variable paths referenced by a template (for dependency/unused hints). */
export function templateRefs(src) {
  const refs = new Set();
  const walk = nodes => {
    for (const n of nodes) {
      if ((n.type === 'var' || n.type === 'if' || n.type === 'unless') && n.expr.path) refs.add(n.expr.path);
      if (n.children) walk(n.children);
      if (n.elseChildren) walk(n.elseChildren);
    }
  };
  walk(compile(src).root.children);
  return [...refs];
}
