/* CappyOffice 1.0.1 · wspólny eksport aplikacji Kapi: DOCX, PDF, PPTX, XLSX, ZIP, BMP i druk. Bez zależności, działa offline i z file://.
   https://github.com/thecappiestsoft/CappyOffice · licencja MIT · © 2026 CappySoft.pl
   Ten plik jest kopią modułu. Nie zmieniaj go w aplikacji: popraw CappyOffice i podmień kopię przez tools/podmien.js.

   const office = CappyOffice.create({ app: 'CappyPlanner', lang: () => 'pl' });   // docx, pdf, pptx, xlsx, print, svgToCanvas, …
   const { makeZip, readZip } = CappyOffice.zip; */
'use strict';
(function (root) {
const VERSION = '1.0.1';
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const xesc = s => esc(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

/* ============ CRC32, ZIP i kompresja ============ */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const enc = new TextEncoder();
const u8 = x => (x instanceof Uint8Array ? x : typeof x === 'string' ? enc.encode(x) : new Uint8Array(x));
/** files: [{name, data}] → Blob ZIP (metoda STORE – zgodna z Office, LibreOffice, Visio) */
function makeZip(files, mime = 'application/zip') {
  const parts = [], central = []; let off = 0;
  const dosT = (() => { const d = new Date(); return { t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), d: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; })();
  for (const f of files) {
    const name = enc.encode(f.name), data = u8(f.data), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, dosT.t, true); h.setUint16(12, dosT.d, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, dosT.t, true); c.setUint16(14, dosT.d, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const csize = central.reduce((s, p) => s + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: mime });
}
/** odczyt ZIP (STORE i DEFLATE) → { name: Uint8Array } */
async function readZip(buf) {
  const b = new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let eo = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eo = i; break; }
  if (eo < 0) throw new Error('ZIP?');
  const n = dv.getUint16(eo + 10, true); let p = dv.getUint32(eo + 16, true); const out = {};
  for (let k = 0; k < n; k++) {
    const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(b.slice(p + 46, p + 46 + nl));
    const lnl = dv.getUint16(lo + 26, true), lxl = dv.getUint16(lo + 28, true); const data = b.slice(lo + 30 + lnl + lxl, lo + 30 + lnl + lxl + csz);
    out[name] = meth === 8 ? await inflateRaw(data) : data;
    p += 46 + nl + xl + cl;
  }
  return out;
}
async function streamBytes(data, ts) { const s = new Blob([data]).stream().pipeThrough(ts); return new Uint8Array(await new Response(s).arrayBuffer()); }
const inflateRaw = d => streamBytes(d, new DecompressionStream('deflate-raw'));
const deflateRaw = d => streamBytes(u8(d), new CompressionStream('deflate-raw'));
const zlibDeflate = d => streamBytes(u8(d), new CompressionStream('deflate'));
function b64(u) { let s = ''; const c = 0x8000; for (let i = 0; i < u.length; i += c) s += String.fromCharCode.apply(null, u.subarray(i, i + c)); return btoa(s); }
function unb64(s) { const bin = atob(s.replace(/\s+/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

/* ============ stałe formatów ============ */
const PAPER = { a4: [595.28, 841.89], a3: [841.89, 1190.55], letter: [612, 792] };
/** numer kolumny od zera → litery Excela (0 → A, 26 → AA) */
const colName = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const GRP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const THEME = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Kapi"><a:themeElements><a:clrScheme name="Kapi"><a:dk1><a:srgbClr val="1E293B"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="312E81"/></a:dk2><a:lt2><a:srgbClr val="F1F5F9"/></a:lt2><a:accent1><a:srgbClr val="4F46E5"/></a:accent1><a:accent2><a:srgbClr val="DB2777"/></a:accent2><a:accent3><a:srgbClr val="0D9488"/></a:accent3><a:accent4><a:srgbClr val="EA580C"/></a:accent4><a:accent5><a:srgbClr val="16A34A"/></a:accent5><a:accent6><a:srgbClr val="0284C7"/></a:accent6><a:hlink><a:srgbClr val="2563EB"/></a:hlink><a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink></a:clrScheme><a:fontScheme name="Kapi"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Kapi"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="28575"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;

/* ============ eksport dla jednej aplikacji ============ */
/** app: nazwa wpisywana do plików i stopki druku; lang: 'pl' | 'en' albo funkcja zwracająca bieżący język */
function create({ app, lang = 'pl' }) {
const getLang = typeof lang === 'function' ? lang : () => lang;
const t = (pl, en) => (getLang() === 'en' ? en : pl);
const O = {};

O.svgToCanvas = (svg, scale = 2) => new Promise((res, rej) => {
  const m = /width="([\d.]+)" height="([\d.]+)"/.exec(svg); const W = +m[1], H = +m[2];
  const img = new Image(); const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  img.onload = () => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * scale)); c.height = Math.max(1, Math.round(H * scale)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c._scale = scale; res(c); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(t('Nie udało się narysować obrazu.', 'Could not render the image.'))); };
  img.src = url;
});
O.blob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
O.pngBytes = async c => new Uint8Array(await (await O.blob(c, 'image/png')).arrayBuffer());
O.bmp = c => {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; const row = Math.ceil(w * 3 / 4) * 4; const size = 54 + row * h;
  const b = new Uint8Array(size), v = new DataView(b.buffer);
  b[0] = 66; b[1] = 77; v.setUint32(2, size, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true); v.setInt32(18, w, true); v.setInt32(22, h, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, row * h, true); v.setInt32(38, 3780, true); v.setInt32(42, 3780, true);
  for (let y = 0; y < h; y++) { const o = 54 + (h - 1 - y) * row; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = d[i + 3] / 255; b[o + x * 3] = Math.round(d[i + 2] * a + 255 * (1 - a)); b[o + x * 3 + 1] = Math.round(d[i + 1] * a + 255 * (1 - a)); b[o + x * 3 + 2] = Math.round(d[i] * a + 255 * (1 - a)); } }
  return new Blob([b], { type: 'image/bmp' });
};

/* ---------- PDF ---------- */
O.pdf = async (canvases, o = {}) => {
  const objs = []; const add = s => { objs.push(s); return objs.length; };
  const kids = []; const catalogId = add(null), pagesId = add(null);
  for (const c of canvases) {
    const w = c.width, h = c.height, sc = c._scale || 2; const d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const rgb = new Uint8Array(w * h * 3); for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { const a = d[i + 3] / 255; rgb[j] = d[i] * a + 255 * (1 - a); rgb[j + 1] = d[i + 1] * a + 255 * (1 - a); rgb[j + 2] = d[i + 2] * a + 255 * (1 - a); }
    const z = await zlibDeflate(rgb); const iw = w / sc * 0.75, ih = h / sc * 0.75;
    let PW, PH;
    if (o.paper === 'fit' || !PAPER[o.paper || 'a4']) { PW = iw + 56; PH = ih + 56; }
    else { [PW, PH] = PAPER[o.paper || 'a4']; const land = o.orient === 'landscape' || (o.orient !== 'portrait' && iw > ih); if (land) [PW, PH] = [PH, PW]; }
    const k = Math.min((PW - 56) / iw, (PH - 56) / ih, o.paper === 'fit' ? 1 : 1.6); const dw = iw * k, dh = ih * k; const dx = (PW - dw) / 2, dy = PH - 28 - dh;
    const imgId = add({ dict: `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${z.length} >>`, data: z });
    const content = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im1 Do Q`;
    const cId = add({ dict: `<< /Length ${content.length} >>`, data: u8(content) });
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PW.toFixed(2)} ${PH.toFixed(2)}] /Resources << /XObject << /Im1 ${imgId} 0 R >> >> /Contents ${cId} 0 R >>`));
  }
  objs[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  const hex = s => { let h = 'FEFF'; for (const ch of String(s)) { const c = ch.codePointAt(0); if (c <= 0xffff) h += c.toString(16).padStart(4, '0').toUpperCase(); } return h; };
  const infoId = add(`<< /Producer (${app} - CappySoft.pl) /Title <${hex(o.title || '')}> >>`);
  const parts = []; let len = 0; const offs = [];
  const push = x => { const v = typeof x === 'string' ? u8(x) : x; parts.push(v); len += v.length; };
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  objs.forEach((ob, i) => { offs.push(len); if (typeof ob === 'string') push(`${i + 1} 0 obj\n${ob}\nendobj\n`); else { push(`${i + 1} 0 obj\n${ob.dict}\nstream\n`); push(ob.data); push('\nendstream\nendobj\n'); } });
  const xref = len; push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(x => String(x).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
};

function props(title) {
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  return [{ name: 'docProps/core.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xesc(title)}</dc:title><dc:creator>${app}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>` },
    { name: 'docProps/app.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>${app} – CappySoft.pl</Application></Properties>` }];
}

/* ---------- DOCX: nagłówki, tekst, listy, obrazy i tabele ---------- */
/** blocks: [{ k: 'h1'|'h2'|'h3'|'p'|'li'|'note', text, lvl } | { k: 'img', png, w, h } | { k: 'pb' }
    | { k: 'table', rows: [[…]], head: true, widths: [ułamki szerokości], fills: [kolor wiersza bez #] }] */
O.docx = (title, blocks) => {
  const imgs = []; const lang = getLang() === 'en' ? 'en-US' : 'pl-PL';
  const run = (txt, rpr = '') => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${xesc(txt)}</w:t></w:r>`;
  const body = blocks.map(b => {
    if (b.k === 'pb') return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    if (b.k === 'img') { imgs.push(b.png); const i = imgs.length; let cx = b.w * 9525, cy = b.h * 9525; const k = Math.min(1, 6.3 * 914400 / cx, 8.4 * 914400 / cy); cx = Math.round(cx * k); cy = Math.round(cy * k); return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${i}" name="Mapa ${i}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${i}" name="map${i}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rImg${i}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`; }
    if (b.k === 'h1' || b.k === 'h2' || b.k === 'h3') return `<w:p><w:pPr><w:pStyle w:val="Heading${b.k[1]}"/></w:pPr>${run(b.text)}</w:p>`;
    if (b.k === 'table') { const W = 9638; const cols = Math.max(1, ...b.rows.map(r => r.length)); const cw = b.widths ? b.widths.map(f => Math.round(W * f)) : Array(cols).fill(Math.round(W / cols)); const cell = (txt, i, head, fill) => `<w:tc><w:tcPr><w:tcW w:w="${cw[i] || cw[0]}" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="FFEDD5"/>' : fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}</w:tcPr><w:p><w:pPr><w:spacing w:after="0"/></w:pPr>${run(String(txt == null ? '' : txt), `<w:sz w:val="18"/>${head ? '<w:b/>' : ''}`)}</w:p></w:tc>`; return `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>`).join('')}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cw.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${b.rows.map((r, ri) => `<w:tr>${Array.from({ length: cols }, (_, i) => cell(r[i], i, b.head && ri === 0, b.fills && b.fills[ri])).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`; }
    if (b.k === 'li') return `<w:p><w:pPr><w:ind w:left="${360 + (b.lvl || 0) * 360}" w:hanging="240"/><w:spacing w:after="40"/></w:pPr>${run(['•', '◦', '▪', '–'][(b.lvl || 0) % 4] + '\t' + b.text)}</w:p>`;
    if (b.k === 'note') return `<w:p><w:pPr><w:ind w:left="${600 + (b.lvl || 0) * 360}"/><w:spacing w:after="60"/></w:pPr>${run(b.text, '<w:i/><w:color w:val="64748B"/><w:sz w:val="20"/>')}</w:p>`;
    return `<w:p>${run(b.text)}</w:p>`;
  }).join('');
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const H = (n, sz, col) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${n === 1 ? 240 : 200}" w:after="100"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:color w:val="${col}"/><w:sz w:val="${sz}"/></w:rPr></w:style>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="${lang}"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="120"/></w:pPr></w:style>${H(1, 36, '3730A3')}${H(2, 28, '6D28D9')}${H(3, 24, '0F766E')}</w:styles>`;
  return makeZip([
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` },
    { name: 'word/_rels/document.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${imgs.map((_, i) => `<Relationship Id="rImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/map${i + 1}.png"/>`).join('')}</Relationships>` },
    { name: 'word/document.xml', data: doc }, { name: 'word/styles.xml', data: styles },
    ...imgs.map((p, i) => ({ name: `word/media/map${i + 1}.png`, data: p })), ...props(title),
  ], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
};

/* ---------- PPTX: slajdy z obrazem lub punktami ---------- */
/** slides: [{ title, color, image: {png, w, h}, bullets: [{ text, lvl }] }] */
O.pptx = (title, slides) => {
  const SW = 12192000, SH = 6858000; const files = []; const lang = getLang() === 'en' ? 'en-US' : 'pl-PL';
  const hexc = v => { const c = String(v); return (/^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? c.replace(/[0-9a-f]/gi, '$&$&') : '#312e81').slice(1).toUpperCase(); }; // tylko pełny kolor, niczego innego nie wpuszczamy do XML
  slides.forEach((s, i) => {
    const n = i + 1; let tree = GRP;
    tree += `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="260000"/><a:ext cx="${SW - 914400}" cy="760000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" anchor="ctr"/><a:lstStyle/><a:p><a:r><a:rPr lang="${lang}" sz="3200" b="1"><a:solidFill><a:srgbClr val="${hexc(s.color)}"/></a:solidFill></a:rPr><a:t>${xesc(s.title)}</a:t></a:r></a:p></p:txBody></p:sp>`;
    tree += `<p:sp><p:nvSpPr><p:cNvPr id="4" name="Bar"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="1020000"/><a:ext cx="1400000" cy="60000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${hexc(s.color)}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
    const both = s.image && s.bullets && s.bullets.length; const half = both ? Math.round((SW - 914400) * 0.5) : 0;
    if (s.image) {
      const AW = both ? SW - 914400 - half - 200000 : SW - 914400, AX = both ? 457200 + half + 200000 : 457200;
      let cx = s.image.w * 9525, cy = s.image.h * 9525; const k = Math.min(AW / cx, (SH - 1500000) / cy, both ? 1.4 : 9); cx = Math.round(cx * k); cy = Math.round(cy * k);
      tree += `<p:pic><p:nvPicPr><p:cNvPr id="3" name="Map"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${Math.round(AX + (AW - cx) / 2)}" y="${Math.round(1250000 + (SH - 1250000 - 250000 - cy) / 2)}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
    }
    if (s.bullets && s.bullets.length) {
      const sz = s.bullets.length > 14 ? 1600 : s.bullets.length > 9 ? 2000 : 2400;
      tree += `<p:sp><p:nvSpPr><p:cNvPr id="5" name="Content"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="609600" y="1300000"/><a:ext cx="${both ? half - 152400 : SW - 1219200}" cy="${SH - 1700000}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${s.bullets.map(b => `<a:p><a:pPr marL="${342900 + b.lvl * 457200}" indent="-342900"><a:spcBef><a:spcPts val="${b.lvl ? 300 : 900}"/></a:spcBef><a:buFont typeface="Arial"/><a:buChar char="${['•', '–', '◦', '·'][b.lvl % 4]}"/></a:pPr><a:r><a:rPr lang="${lang}" sz="${Math.max(1200, sz - b.lvl * 300)}"${b.lvl ? '' : ' b="1"'}><a:solidFill><a:srgbClr val="${b.lvl ? '334155' : '1E293B'}"/></a:solidFill></a:rPr><a:t>${xesc(b.text)}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`;
    }
    files.push({ name: `ppt/slides/slide${n}.xml`, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS}><p:cSld><p:spTree>${tree}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>` });
    files.push({ name: `ppt/slides/_rels/slide${n}.xml.rels`, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>${s.image ? `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/img${n}.png"/>` : ''}</Relationships>` });
    if (s.image) files.push({ name: `ppt/media/img${n}.png`, data: s.image.png });
  });
  const ids = slides.map((_, i) => i + 1);
  files.unshift(
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${ids.map(i => `<Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` },
    { name: 'ppt/presentation.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${ids.map(i => `<p:sldId id="${255 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${SW}" cy="${SH}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/></p:presentation>` },
    { name: 'ppt/_rels/presentation.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>${ids.map(i => `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>`).join('')}</Relationships>` },
    { name: 'ppt/slideMasters/slideMaster1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${GRP}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>` },
    { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>` },
    { name: 'ppt/slideLayouts/slideLayout1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${GRP}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>` },
    { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>` },
    { name: 'ppt/theme/theme1.xml', data: THEME }, ...props(title),
  );
  return makeZip(files, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
};

/* ---------- XLSX: składanie skoroszytu z gotowych arkuszy ---------- */
/** sheets: [{ name, xml, filter: 'A1:L8' }], styles: xl/styles.xml. Treść arkuszy i style tworzy aplikacja, moduł dokłada resztę pakietu.
    title dodaje właściwości dokumentu; bez niego plik ich nie ma. */
O.xlsx = ({ title, sheets, styles }) => {
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', meta = title != null; const PT = 'application/vnd.openxmlformats-', SM = PT + 'officedocument.spreadsheetml.';
  const part = (name, type) => `<Override PartName="/${name}" ContentType="${type}"/>`;
  const RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PK = 'http://schemas.openxmlformats.org/package/2006/';
  const rel = (i, type, target) => `<Relationship Id="rId${i}" Type="${type}" Target="${target}"/>`;
  const abs = ref => ref.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2');
  const names = sheets.map((s, i) => (s.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xesc(s.name.replace(/'/g, "''"))}'!${abs(s.filter)}</definedName>` : '')).join('');
  return makeZip([
    { name: '[Content_Types].xml', data: `${H}<Types xmlns="${PK}content-types"><Default Extension="rels" ContentType="${PT}package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part('xl/workbook.xml', SM + 'sheet.main+xml')}${sheets.map((_, i) => part(`xl/worksheets/sheet${i + 1}.xml`, SM + 'worksheet+xml')).join('')}${part('xl/styles.xml', SM + 'styles+xml')}${meta ? part('docProps/core.xml', PT + 'package.core-properties+xml') + part('docProps/app.xml', PT + 'officedocument.extended-properties+xml') : ''}</Types>` },
    { name: '_rels/.rels', data: `${H}<Relationships xmlns="${PK}relationships">${rel(1, RT + '/officeDocument', 'xl/workbook.xml')}${meta ? rel(2, PK + 'relationships/metadata/core-properties', 'docProps/core.xml') + rel(3, RT + '/extended-properties', 'docProps/app.xml') : ''}</Relationships>` },
    { name: 'xl/workbook.xml', data: `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${RT}"><sheets>${sheets.map((s, i) => `<sheet name="${xesc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${names ? `<definedNames>${names}</definedNames>` : ''}</workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `${H}<Relationships xmlns="${PK}relationships">${sheets.map((_, i) => rel(i + 1, RT + '/worksheet', `worksheets/sheet${i + 1}.xml`)).join('')}${rel(sheets.length + 1, RT + '/styles', 'styles.xml')}</Relationships>` },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: s.xml })), { name: 'xl/styles.xml', data: styles },
    ...(meta ? [{ name: 'docProps/core.xml', data: `${H}<cp:coreProperties xmlns:cp="${PK}metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xesc(title)}</dc:title><dc:creator>${app}</dc:creator></cp:coreProperties>` },
      { name: 'docProps/app.xml', data: `${H}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>${app} – CappySoft.pl</Application></Properties>` }] : []),
  ], SM + 'sheet');
};

/* ---------- druk: lista SVG w ramce ---------- */
O.print = (title, svgs, o = {}) => {
  const paper = { a4: [210, 297], a3: [297, 420], letter: [216, 279] }[o.paper || 'a4'] || [210, 297];
  const dims = svgs.map(s => { const m = /width="([\d.]+)" height="([\d.]+)"/.exec(s); return [+m[1], +m[2]]; });
  const land = o.orient === 'landscape' || (o.orient !== 'portrait' && dims.some(([w, h]) => w > h * 1.1));
  const [PW, PH] = land ? [paper[1], paper[0]] : paper; const head = o.title !== false;
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  const d = f.contentDocument; d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:${PW}mm ${PH}mm;margin:10mm}html,body{margin:0}body{font-family:"Segoe UI",Arial,sans-serif}section{width:${PW - 20}mm;height:${PH - 20}mm;display:flex;flex-direction:column;break-after:page;page-break-after:always;overflow:hidden}section:last-child{break-after:auto;page-break-after:auto}h2{font-size:13pt;margin:0 0 3mm;color:#312e81}.d{flex:1;display:flex;align-items:center;justify-content:center;min-height:0}.d svg{max-width:100%;max-height:100%;width:auto;height:auto}footer{font-size:7.5pt;color:#94a3b8;text-align:right}</style></head><body>${svgs.map((s, i) => `<section>${head ? `<h2>${esc(o.titles ? o.titles[i] : title)}</h2>` : ''}<div class="d">${s}</div><footer>${app} · © 2026 CappySoft.pl</footer></section>`).join('')}</body></html>`);
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 350);
};
return O;
}

const CappyOffice = { VERSION, create, colName, zip: { crc32, makeZip, readZip, inflateRaw, deflateRaw, zlibDeflate, b64, unb64, u8 } };
root.CappyOffice = CappyOffice;
if (typeof module === 'object' && module.exports) module.exports = CappyOffice;
})(typeof window === 'object' ? window : globalThis);
