// Safe arithmetic formula evaluator (no eval / Function — CSP forbids it anyway).
// Grammar:
//   cmp    := expr (('<' | '<=' | '>' | '>=' | '==' | '!=') expr)?   → 1 or 0
//   expr   := term (('+' | '-') term)*
//   term   := unary (('*' | '/' | '%') unary)*
//   unary  := ('-' | '+') unary | primary
//   primary:= NUMBER | PATH | FUNC '(' args ')' | '(' expr ')'
// PATH is a dotted variable reference, e.g. rate or engagement.hourly_rate.

export class MissingValueError extends Error {
  constructor(path) { super(`Missing value: ${path}`); this.path = path; this.missing = true; }
}

const FUNCS = {
  round: (x, n = 0) => { const f = 10 ** n; return Math.round((x + Number.EPSILON) * f) / f; },
  floor: Math.floor,
  ceil: Math.ceil,
  abs: Math.abs,
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  sum: (...a) => a.reduce((s, x) => s + x, 0),
  if: (c, a, b = 0) => (c ? a : b),
  and: (...a) => (a.every(Boolean) ? 1 : 0),
  or: (...a) => (a.some(Boolean) ? 1 : 0),
  not: (x) => (x ? 0 : 1),
};

function tokenize(src) {
  const tokens = [];
  const re = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)|(\*\*|<=|>=|==|!=|[-+*/%(),<>]))/y;
  let i = 0;
  const s = String(src);
  while (i < s.length) {
    if (/^\s*$/.test(s.slice(i))) break;
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m) throw new Error(`Unexpected character "${s.slice(i).trim()[0]}" in formula`);
    i = re.lastIndex;
    if (m[1] !== undefined) tokens.push({ t: 'num', v: parseFloat(m[1]) });
    else if (m[2] !== undefined) tokens.push({ t: 'id', v: m[2] });
    else if (m[3] === '**') throw new Error('Use * for multiplication; ** is not supported');
    else tokens.push({ t: 'op', v: m[3] });
  }
  return tokens;
}

/** Return the dotted paths a formula references (for dependency display). */
export function formulaRefs(src) {
  try {
    const toks = tokenize(src);
    const out = [];
    toks.forEach((tk, idx) => {
      if (tk.t === 'id' && !(toks[idx + 1] && toks[idx + 1].v === '(')) out.push(tk.v);
    });
    return out;
  } catch { return []; }
}

export function toNumber(v) {
  if (typeof v === 'number') return v;
  if (v === undefined || v === null) return NaN;
  const s = String(v).trim().replace(/[,\s]/g, '').replace(/^[^\d.+-]+/, '');
  if (s === '') return NaN;
  return Number(s);
}

/**
 * Evaluate a formula.
 * @param {string} src
 * @param {(path:string)=>any} lookup returns the raw value for a path
 * @returns {number}
 * @throws MissingValueError when a referenced value is blank, Error on bad syntax / non-numbers
 */
export function evaluateFormula(src, lookup) {
  if (!src || !String(src).trim()) throw new MissingValueError('(empty formula)');
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const eat = (v) => {
    const tk = toks[p];
    if (!tk || tk.v !== v) throw new Error(`Expected "${v}" in formula`);
    p++;
  };

  function cmp() {
    const a = expr();
    const tk = peek();
    if (tk && tk.t === 'op' && ['<', '<=', '>', '>=', '==', '!='].includes(tk.v)) {
      p++;
      const b = expr();
      switch (tk.v) {
        case '<': return a < b ? 1 : 0;
        case '<=': return a <= b ? 1 : 0;
        case '>': return a > b ? 1 : 0;
        case '>=': return a >= b ? 1 : 0;
        case '==': return Math.abs(a - b) < 1e-9 ? 1 : 0;
        default: return Math.abs(a - b) >= 1e-9 ? 1 : 0;
      }
    }
    return a;
  }
  function expr() {
    let v = term();
    while (peek() && (peek().v === '+' || peek().v === '-')) {
      const op = toks[p++].v;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  function term() {
    let v = unary();
    while (peek() && (peek().v === '*' || peek().v === '/' || peek().v === '%')) {
      const op = toks[p++].v;
      const r = unary();
      if (op === '*') v *= r;
      else if (op === '/') { if (r === 0) throw new Error('Division by zero'); v /= r; }
      else v %= r;
    }
    return v;
  }
  function unary() {
    const tk = peek();
    if (tk && tk.t === 'op' && (tk.v === '-' || tk.v === '+')) {
      p++;
      const v = unary();
      return tk.v === '-' ? -v : v;
    }
    return primary();
  }
  function primary() {
    const tk = toks[p++];
    if (!tk) throw new Error('Formula ends unexpectedly');
    if (tk.t === 'num') return tk.v;
    if (tk.t === 'op' && tk.v === '(') { const v = cmp(); eat(')'); return v; }
    if (tk.t === 'id') {
      if (peek() && peek().v === '(') {
        const fn = FUNCS[tk.v.toLowerCase()];
        if (!fn) throw new Error(`Unknown function "${tk.v}"`);
        p++;
        const args = [];
        if (!(peek() && peek().v === ')')) {
          args.push(cmp());
          while (peek() && peek().v === ',') { p++; args.push(cmp()); }
        }
        eat(')');
        return fn(...args);
      }
      const raw = lookup(tk.v);
      if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
        throw new MissingValueError(tk.v);
      }
      if (typeof raw === 'object') throw new Error(`"${tk.v}" is a linked document, not a value`);
      const n = toNumber(raw);
      if (Number.isNaN(n)) throw new Error(`"${tk.v}" is not a number`);
      return n;
    }
    throw new Error(`Unexpected "${tk.v}" in formula`);
  }

  const v = cmp();
  if (p < toks.length) throw new Error(`Unexpected "${toks[p].v}" in formula`);
  if (!Number.isFinite(v)) throw new Error('Result is not a finite number');
  return Number(v.toFixed(10));
}
