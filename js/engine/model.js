// Document model, validation, dependency resolution between linked documents.

import { uid, KEY_RE, toKey, todayISO } from '../util.js';
import { evaluateFormula, MissingValueError } from './formula.js';
import { render } from './template.js';

export const DOC_SCHEMA = 'product-workflow/document@1';
export const FIELD_TYPES = ['text', 'longtext', 'number', 'date'];
export const FIELD_MODES = ['manual', 'linked', 'formula'];

export function newField(label = 'New field', key) {
  return { key: key || toKey(label), label, type: 'text', mode: 'manual', value: '', source: '', formula: '' };
}

export function newDoc(title = 'Untitled document') {
  const now = new Date().toISOString();
  return {
    schema: DOC_SCHEMA,
    id: uid('doc'),
    title,
    links: [],
    fields: [],
    body: `# {{doc.title}}\n\n`,
    createdAt: now,
    updatedAt: now,
  };
}

const str = (v, max = 200000) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);

/** Validate and coerce untrusted JSON (from disk or a backup) into a safe document. */
export function normalizeDoc(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Not a document object');
  const id = str(raw.id, 80);
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new Error('Document has an invalid id');
  const seenKeys = new Set();
  const fields = (Array.isArray(raw.fields) ? raw.fields : []).slice(0, 500).map((f, i) => {
    f = f && typeof f === 'object' ? f : {};
    let key = str(f.key, 48);
    if (!KEY_RE.test(key)) key = toKey(f.label || key, `field_${i + 1}`);
    while (seenKeys.has(key)) key = `${key}_${i + 1}`;
    seenKeys.add(key);
    return {
      key,
      label: str(f.label, 200) || key,
      type: FIELD_TYPES.includes(f.type) ? f.type : 'text',
      mode: FIELD_MODES.includes(f.mode) ? f.mode : 'manual',
      value: str(f.value, 100000),
      source: str(f.source, 300),
      formula: str(f.formula, 2000),
    };
  });
  const seenAlias = new Set();
  const links = (Array.isArray(raw.links) ? raw.links : []).slice(0, 100).map((l, i) => {
    l = l && typeof l === 'object' ? l : {};
    let alias = str(l.alias, 48);
    if (!KEY_RE.test(alias)) alias = toKey(alias, `link_${i + 1}`);
    while (seenAlias.has(alias)) alias = `${alias}_${i + 1}`;
    seenAlias.add(alias);
    return { alias, docId: str(l.docId, 80) };
  });
  return {
    schema: DOC_SCHEMA,
    id,
    title: str(raw.title, 300) || 'Untitled document',
    links,
    fields,
    body: str(raw.body, 1000000),
    createdAt: str(raw.createdAt, 40) || new Date().toISOString(),
    updatedAt: str(raw.updatedAt, 40) || new Date().toISOString(),
  };
}

function getPath(obj, path) {
  if (!path) return undefined;
  let cur = obj;
  for (const part of String(path).split('.')) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    if (!Object.prototype.hasOwnProperty.call(cur, part)) return undefined;
    cur = cur[part];
  }
  return cur;
}

/**
 * Resolves documents against each other. Construct once per change; results are memoised.
 * result(docId) → {
 *   ctx:      object exposed to downstream docs ({alias:{…}, fieldKey: value})
 *   fields:   { key: { value, missing, error } }
 *   errors:   string[]  (link problems)
 *   lookup:   (path) => value  (ctx + globals: today, doc.title, doc.id)
 * }
 */
export class Resolver {
  constructor(docsById) {
    this.docs = docsById;
    this.memo = new Map();
  }

  globalsFor(doc) {
    return { today: todayISO(), doc: { title: doc.title, id: doc.id } };
  }

  result(id, stack = []) {
    if (this.memo.has(id)) return this.memo.get(id);
    const doc = this.docs.get(id);
    if (!doc) return null;
    const ctx = Object.create(null);
    const errors = [];
    const fields = Object.create(null);
    const globals = this.globalsFor(doc);
    const lookup = (path) => {
      const v = getPath(ctx, path);
      return v !== undefined ? v : getPath(globals, path);
    };
    const nextStack = [...stack, id];
    let cyclic = false;

    for (const link of doc.links) {
      if (!link.docId) { errors.push(`Link “${link.alias}” does not point to a document yet.`); ctx[link.alias] = {}; continue; }
      if (!this.docs.has(link.docId)) { errors.push(`Link “${link.alias}” points to a document that no longer exists.`); ctx[link.alias] = {}; continue; }
      if (nextStack.includes(link.docId)) {
        const names = [...nextStack, link.docId].map(d => this.docs.get(d)?.title || d);
        errors.push(`Circular link: ${names.join(' → ')}`);
        ctx[link.alias] = {};
        cyclic = true;
        continue;
      }
      const sub = this.result(link.docId, nextStack);
      ctx[link.alias] = sub ? sub.ctx : {};
      if (sub && sub.cyclic) {
        cyclic = true;
        errors.push(`Link “${link.alias}” is part of a circular chain — some values may be blank.`);
      }
    }

    for (const f of doc.fields) {
      let value = '';
      let missing = false;
      let error = '';
      try {
        if (f.mode === 'linked') {
          value = f.source ? lookup(f.source) : undefined;
          if (value !== null && typeof value === 'object') { error = 'Points to a whole document — choose a field'; value = ''; }
          if (value === undefined || value === null) value = '';
          if (!f.source) error = 'Choose a source field';
          missing = !error && String(value).trim() === '';
        } else if (f.mode === 'formula') {
          value = evaluateFormula(f.formula, lookup);
        } else {
          value = f.value ?? '';
          if (typeof value === 'string' && value.includes('{{')) {
            const r = render(value, lookup);
            value = r.text;
          }
          missing = String(value).trim() === '';
        }
      } catch (e) {
        value = '';
        if (e instanceof MissingValueError) missing = true;
        else error = e.message || String(e);
      }
      fields[f.key] = { value, missing, error };
      ctx[f.key] = value;
    }

    const res = { ctx, fields, errors, lookup, globals, cyclic };
    this.memo.set(id, res);
    return res;
  }

  /** Docs that link to `id`, directly or transitively. */
  dependents(id) {
    const out = new Set();
    const visit = (target) => {
      for (const d of this.docs.values()) {
        if (out.has(d.id) || d.id === id) continue;
        if (d.links.some(l => l.docId === target)) { out.add(d.id); visit(d.id); }
      }
    };
    visit(id);
    return [...out];
  }

  directDependents(id) {
    return [...this.docs.values()].filter(d => d.links.some(l => l.docId === id)).map(d => d.id);
  }

  /** Flattened list of variable paths usable inside `id` (for pickers). */
  availablePaths(id) {
    const doc = this.docs.get(id);
    const res = this.result(id);
    if (!doc || !res) return [];
    const out = [];
    const walk = (obj, prefix, depth, via) => {
      for (const k of Object.keys(obj)) {
        const v = obj[k];
        const p = `${prefix}${k}`;
        if (v && typeof v === 'object') { if (depth < 4) walk(v, p + '.', depth + 1, via); }
        else out.push({ path: p, value: v, via });
      }
    };
    for (const l of doc.links) {
      const sub = res.ctx[l.alias];
      if (sub && typeof sub === 'object') walk(sub, `${l.alias}.`, 1, l.alias);
    }
    for (const f of doc.fields) out.push({ path: f.key, value: res.ctx[f.key], via: '' });
    out.push({ path: 'today', value: res.globals.today, via: 'built-in' });
    out.push({ path: 'doc.title', value: doc.title, via: 'built-in' });
    return out;
  }
}

// ---- reference rewriting (keeps links intact when keys or aliases are renamed) ----

function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function rewriteIn(str, fromPath, toPath, insideTags) {
  if (!str) return str;
  const re = new RegExp(`(^|[^A-Za-z0-9_.])${escRe(fromPath)}(?![A-Za-z0-9_])`, 'g');
  if (!insideTags) return str.replace(re, `$1${toPath}`);
  return str.replace(/\{\{[\s\S]*?\}\}/g, seg => seg.replace(re, `$1${toPath}`));
}

/** Rewrite references from `fromPath` to `toPath` within one doc (body tags, linked sources, formulas). Returns true if changed. */
export function rewriteDocRefs(doc, fromPath, toPath) {
  let changed = false;
  const body = rewriteIn(doc.body, fromPath, toPath, true);
  if (body !== doc.body) { doc.body = body; changed = true; }
  for (const f of doc.fields) {
    const src = f.source && (f.source === fromPath || f.source.startsWith(fromPath + '.'))
      ? toPath + f.source.slice(fromPath.length) : f.source;
    if (src !== f.source) { f.source = src; changed = true; }
    const fo = rewriteIn(f.formula, fromPath, toPath, false);
    if (fo !== f.formula) { f.formula = fo; changed = true; }
    if (f.value && f.value.includes('{{')) {
      const v = rewriteIn(f.value, fromPath, toPath, true);
      if (v !== f.value) { f.value = v; changed = true; }
    }
  }
  return changed;
}
