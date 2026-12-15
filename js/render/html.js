// Block AST → safe HTML string. All text is escaped; only http(s)/mailto links survive.

import { escapeHtml } from '../util.js';
import { parseBlocks, parseInline } from './markdown.js';

/**
 * @param {string} md  markdown containing \u0001n\u0002 missing sentinels
 * @param {string[]} missingPaths  index → path, for placeholder labels
 * @param {{placeholders?: 'mark'|'text'}} opts
 */
export function markdownToHtml(md, missingPaths = [], opts = {}) {
  const mode = opts.placeholders || 'mark';
  const inline = (text) => parseInline(text).map(r => {
    if (r.missing !== undefined) {
      const p = escapeHtml(missingPaths[r.missing] || '?');
      return mode === 'mark' ? `<mark class="missing" title="No value yet">${p}</mark>` : `[${p}]`;
    }
    let s = escapeHtml(r.text).replace(/\n/g, '<br>');
    if (r.code) s = `<code>${s}</code>`;
    if (r.italic) s = `<em>${s}</em>`;
    if (r.bold) s = `<strong>${s}</strong>`;
    if (r.href) s = `<a href="${escapeHtml(r.href)}" target="_blank" rel="noopener noreferrer">${s}</a>`;
    return s;
  }).join('');

  return parseBlocks(md).map(b => {
    switch (b.type) {
      case 'heading': return `<h${b.level}>${inline(b.text)}</h${b.level}>`;
      case 'p': return `<p>${inline(b.text)}</p>`;
      case 'hr': return '<hr>';
      case 'quote': return `<blockquote><p>${inline(b.text)}</p></blockquote>`;
      case 'code': return `<pre><code>${escapeHtml(b.text)}</code></pre>`;
      case 'ul': return `<ul>${b.items.map(it => `<li>${inline(it)}</li>`).join('')}</ul>`;
      case 'ol': return `<ol${b.start !== 1 ? ` start="${b.start}"` : ''}>${b.items.map(it => `<li>${inline(it)}</li>`).join('')}</ol>`;
      case 'table': {
        const al = i => (b.align[i] ? ` style="text-align:${b.align[i]}"` : '');
        const head = b.header.map((c, i) => `<th${al(i)}>${inline(c)}</th>`).join('');
        const rows = b.rows.map(r => `<tr>${r.map((c, i) => `<td${al(i)}>${inline(c)}</td>`).join('')}</tr>`).join('');
        return `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
      }
      default: return '';
    }
  }).join('\n');
}

/** Replace sentinels with plain "[path]" placeholders, for Markdown/text export. */
export function sentinelsToText(md, missingPaths) {
  // eslint-disable-next-line no-control-regex
  return md.replace(/\u0001(\d+)\u0002/g, (_, i) => `[${missingPaths[Number(i)] || '?'}]`);
}

/** Standalone HTML document (for "Export HTML"). Inline CSS only; no scripts. */
export function standaloneHtml(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
body{font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;max-width:46rem;margin:2.5rem auto;padding:0 1.25rem;color:#1b1f24}
h1,h2,h3{line-height:1.25}table{border-collapse:collapse;width:100%;margin:1rem 0}
th,td{border:1px solid #c9ced6;padding:.4rem .6rem;text-align:left}th{background:#f2f4f7}
blockquote{border-left:3px solid #c9ced6;margin:1rem 0;padding:.1rem 1rem;color:#4a5260}
pre{background:#f2f4f7;padding:.75rem;overflow:auto}code{font-family:ui-monospace,Consolas,monospace}
</style></head><body>
${bodyHtml}
</body></html>
`;
}
