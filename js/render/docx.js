// Markdown → .docx (Office Open XML), generated entirely in the browser.

import { escapeXml } from '../util.js';
import { parseBlocks, parseInline } from './markdown.js';
import { makeZip } from './zip.js';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function runXml(r, missingPaths) {
  const props = [];
  let text = r.text;
  if (r.missing !== undefined) {
    text = `[${missingPaths[r.missing] || '?'}]`;
    props.push('<w:highlight w:val="yellow"/>');
  }
  if (r.bold) props.push('<w:b/>');
  if (r.italic) props.push('<w:i/>');
  if (r.code) props.push('<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="20"/>');
  if (r.href) props.push('<w:color w:val="1F4E99"/><w:u w:val="single"/>');
  const rPr = props.length ? `<w:rPr>${props.join('')}</w:rPr>` : '';
  const pieces = String(text).split('\n');
  const body = pieces.map((t, i) => (i ? '<w:br/>' : '') + (t ? `<w:t xml:space="preserve">${escapeXml(t)}</w:t>` : '')).join('');
  let xml = `<w:r>${rPr}${body}</w:r>`;
  if (r.href && r.missing === undefined) {
    // Show the URL after link text, so the destination survives without a relationship part.
    xml += `<w:r><w:t xml:space="preserve"> (${escapeXml(r.href)})</w:t></w:r>`;
  }
  return xml;
}

function para(inlineText, missingPaths, { style, prefix, jc, bold } = {}) {
  const pPr = [];
  if (style) pPr.push(`<w:pStyle w:val="${style}"/>`);
  if (jc) pPr.push(`<w:jc w:val="${jc}"/>`);
  const runs = parseInline(inlineText, bold ? { bold: true } : {});
  if (prefix) runs.unshift({ text: prefix });
  return `<w:p>${pPr.length ? `<w:pPr>${pPr.join('')}</w:pPr>` : ''}${runs.map(r => runXml(r, missingPaths)).join('')}</w:p>`;
}

function blocksToXml(blocks, missingPaths) {
  const out = [];
  for (const b of blocks) {
    switch (b.type) {
      case 'heading': out.push(para(b.text, missingPaths, { style: `Heading${Math.min(b.level, 3)}` })); break;
      case 'p': out.push(para(b.text, missingPaths)); break;
      case 'quote': out.push(para(b.text, missingPaths, { style: 'Quote' })); break;
      case 'code':
        out.push(`<w:p><w:pPr><w:pStyle w:val="Code"/></w:pPr>${runXml({ text: b.text }, missingPaths)}</w:p>`);
        break;
      case 'hr':
        out.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="A0A7B4"/></w:pBdr></w:pPr></w:p>');
        break;
      case 'ul': b.items.forEach(it => out.push(para(it, missingPaths, { style: 'ListBullet', prefix: '•\t' }))); break;
      case 'ol': b.items.forEach((it, i) => out.push(para(it, missingPaths, { style: 'ListBullet', prefix: `${b.start + i}.\t` }))); break;
      case 'table': {
        const n = b.header.length;
        const colW = Math.floor(9000 / Math.max(1, n));
        const jc = i => ({ center: 'center', right: 'right' }[b.align[i]] || undefined);
        const cell = (txt, i, header) =>
          `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/>${header ? '<w:shd w:val="clear" w:color="auto" w:fill="EEF1F5"/>' : ''}</w:tcPr>${para(txt, missingPaths, { jc: jc(i), bold: header, style: 'TableText' })}</w:tc>`;
        const border = 'w:val="single" w:sz="4" w:space="0" w:color="B8BFCA"';
        out.push(
          `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top ${border}/><w:left ${border}/><w:bottom ${border}/><w:right ${border}/><w:insideH ${border}/><w:insideV ${border}/></w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
          `<w:tblGrid>${Array.from({ length: n }, () => `<w:gridCol w:w="${colW}"/>`).join('')}</w:tblGrid>` +
          `<w:tr><w:trPr><w:tblHeader/></w:trPr>${b.header.map((c, i) => cell(c, i, true)).join('')}</w:tr>` +
          b.rows.map(r => `<w:tr>${r.map((c, i) => cell(c, i, false)).join('')}</w:tr>`).join('') +
          '</w:tbl>',
        );
        out.push('<w:p/>');
        break;
      }
    }
  }
  return out.join('');
}

function pageSize() {
  // US Letter for US/Canada locales, A4 elsewhere.
  const lang = (navigator.language || 'en-US');
  const letter = /-(US|CA|PH|MX|CL|CO|VE)$/i.test(lang);
  return letter ? { w: 12240, h: 15840 } : { w: 11906, h: 16838 };
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W_NS}">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="1F3A5F"/><w:sz w:val="34"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="220" w:after="100"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="1F3A5F"/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="180" w:after="80"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="567"/><w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="B8BFCA"/></w:pBdr></w:pPr><w:rPr><w:i/><w:color w:val="4A5260"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F2F4F7"/><w:spacing w:after="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="20"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="left" w:pos="720"/></w:tabs><w:spacing w:after="60"/><w:ind w:left="720" w:hanging="360"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr></w:style>
</w:styles>`;

/**
 * @param {string} md  markdown with \u0001n\u0002 sentinels
 * @param {string[]} missingPaths
 * @param {string} title
 * @returns {Blob}
 */
export function markdownToDocx(md, missingPaths, title = 'Document') {
  const { w, h } = pageSize();
  const body = blocksToXml(parseBlocks(md), missingPaths);
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W_NS}" xmlns:r="${R_NS}"><w:body>${body || '<w:p/>'}<w:sectPr><w:pgSz w:w="${w}" w:h="${h}"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  const files = [
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { name: 'docProps/core.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escapeXml(title)}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>` },
    { name: 'word/_rels/document.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: 'word/styles.xml', data: STYLES },
    { name: 'word/document.xml', data: documentXml },
  ];
  return new Blob([makeZip(files)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
