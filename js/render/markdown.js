// Minimal Markdown → block AST, shared by the HTML preview and the DOCX writer.
// Supported: # headings, paragraphs (single newlines = line breaks), **bold**, *italic*,
// `code`, [links](https://…), - / * / 1. lists, > quotes, ``` code blocks, --- rules,
// and pipe tables.
//
// Missing-value placeholders arrive as \u0001<index>\u0002 sentinels (digits only),
// so they can't be mangled by inline parsing.

const TABLE_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const UL = /^\s*[-*+]\s+(.*)$/;
const OL = /^\s*(\d{1,9})[.)]\s+(.*)$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
const FENCE = /^\s*```/;

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
    if (s[i] === '|') { cells.push(cur.trim()); cur = ''; continue; }
    cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

function isBlockStart(line, next) {
  return HEADING.test(line) || HR.test(line) || FENCE.test(line) || /^\s*>/.test(line) ||
    UL.test(line) || OL.test(line) || (line.includes('|') && next !== undefined && TABLE_SEP.test(next));
}

export function parseBlocks(src) {
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    if (FENCE.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !FENCE.test(lines[i])) buf.push(lines[i++]);
      i++; // closing fence
      blocks.push({ type: 'code', text: buf.join('\n') });
      continue;
    }
    let m;
    if ((m = HEADING.exec(line))) { blocks.push({ type: 'heading', level: m[1].length, text: m[2] }); i++; continue; }
    if (HR.test(line)) { blocks.push({ type: 'hr' }); i++; continue; }
    if (/^\s*>/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      blocks.push({ type: 'quote', text: buf.join('\n') });
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
      const header = splitRow(line);
      const align = splitRow(lines[i + 1]).map(c => {
        const l = c.startsWith(':'), r = c.endsWith(':');
        return l && r ? 'center' : r ? 'right' : l ? 'left' : '';
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(splitRow(lines[i++]));
      const n = header.length;
      blocks.push({ type: 'table', header, align, rows: rows.map(r => { const c = r.slice(0, n); while (c.length < n) c.push(''); return c; }) });
      continue;
    }
    if (UL.test(line) || OL.test(line)) {
      const ordered = OL.test(line) && !UL.test(line);
      const start = ordered ? parseInt(OL.exec(line)[1], 10) : 1;
      const items = [];
      while (i < lines.length) {
        const l = lines[i];
        const um = UL.exec(l), om = OL.exec(l);
        if (ordered ? om : um) { items.push(ordered ? om[2] : um[1]); i++; continue; }
        // continuation line (indented, non-empty, not a new block)
        if (l.trim() && /^\s{2,}/.test(l) && items.length && !UL.test(l) && !OL.test(l)) {
          items[items.length - 1] += '\n' + l.trim(); i++; continue;
        }
        break;
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', start, items });
      continue;
    }
    // paragraph
    const buf = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1])) buf.push(lines[i++]);
    blocks.push({ type: 'p', text: buf.join('\n') });
  }
  return blocks;
}

/**
 * Inline parse → runs: { text, bold?, italic?, code?, href?, missing?: index }
 * Newlines inside text are preserved as '\n' (renderers turn them into line breaks).
 */
export function parseInline(text, marks = {}) {
  const runs = [];
  const re = /(`+)([\s\S]*?[^`])\1(?!`)|\*\*([\s\S]+?)\*\*|\*([^\s*][\s\S]*?)\*|\[([^\]\n]+)\]\(([^)\s]+)\)|\u0001(\d+)\u0002/g;
  let last = 0;
  let m;
  const pushText = (t) => { if (t) runs.push({ ...marks, text: t.replace(/\\([*`[\]_\\|])/g, '$1') }); };
  while ((m = re.exec(text))) {
    pushText(text.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) runs.push({ ...marks, code: true, text: m[2] });
    else if (m[3] !== undefined) runs.push(...parseInline(m[3], { ...marks, bold: true }));
    else if (m[4] !== undefined) runs.push(...parseInline(m[4], { ...marks, italic: true }));
    else if (m[5] !== undefined) {
      const href = /^(https?:|mailto:)/i.test(m[6]) ? m[6] : null;
      runs.push(...parseInline(m[5], href ? { ...marks, href } : marks));
    } else if (m[7] !== undefined) runs.push({ ...marks, missing: Number(m[7]), text: '' });
  }
  pushText(text.slice(last));
  return runs;
}
