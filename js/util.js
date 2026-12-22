/* KapiPlanner · narzędzia wspólne (DOM, tekst, geometria, ZIP, CRC, kompresja, pobieranie) */
'use strict';
const KP = window.KP = window.KP || {};

KP.lang = 'pl';
/** tekst w bieżącym języku */
const t = (pl, en) => (KP.lang === 'en' && en !== undefined ? en : pl);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xesc = s => esc(s).replace(/'/g, '&apos;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (v, g = 1) => Math.round(v / g) * g;
let _uid = Date.now() % 100000;
const uid = (p = 'n') => p + (++_uid).toString(36) + Math.random().toString(36).slice(2, 5);
const deep = o => JSON.parse(JSON.stringify(o));
const fmtN = v => String(Math.round(v * 100) / 100);

/* ---------- pomiar i łamanie tekstu ---------- */
const F = n => String(Math.round(n * 10) / 10);
const FONT = '"Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif';
const MONO = 'Consolas, "JetBrains Mono", "Cascadia Mono", Menlo, monospace';
let _mctx = null;
function measure(text, size = 13, bold = false, italic = false, mono = false) {
  if (!_mctx) {
    try { _mctx = document.createElement('canvas').getContext('2d'); } catch (e) { _mctx = null; }
  }
  if (!_mctx) return String(text).length * size * 0.56;
  _mctx.font = `${italic ? 'italic ' : ''}${bold ? '700 ' : ''}${size}px ${typeof mono === 'string' ? mono : mono ? MONO : FONT}`;
  return _mctx.measureText(String(text)).width;
}
/** łamie tekst do szerokości w (zachowuje twarde nowe linie) */
function wrap(text, w, size = 13, bold = false, italic = false, font) {
  const out = [];
  for (const para of String(text == null ? '' : text).split('\n')) {
    if (!para) { out.push(''); continue; }
    const words = para.split(/(\s+)/);
    let line = '';
    for (const wd of words) {
      const cand = line + wd;
      if (line && measure(cand.trimEnd(), size, bold, italic, font) > w) {
        out.push(line.trimEnd()); line = wd.trimStart();
        // bardzo długie słowo – tniemy po znakach
        while (measure(line, size, bold, italic, font) > w && line.length > 1) {
          let k = line.length - 1; while (k > 1 && measure(line.slice(0, k), size, bold, italic, font) > w) k--;
          out.push(line.slice(0, k)); line = line.slice(k);
        }
      } else line = cand;
    }
    out.push(line.trimEnd());
  }
  return out;
}

/* ---------- geometria ---------- */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const center = n => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
function rectHit(r, p, pad = 0) { return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad; }
function rectsOverlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function bboxOf(items) {
  if (!items.length) return { x: 0, y: 0, w: 0, h: 0 };
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const r of items) { x1 = Math.min(x1, r.x); y1 = Math.min(y1, r.y); x2 = Math.max(x2, r.x + r.w); y2 = Math.max(y2, r.y + r.h); }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); return L; }
/** punkt w połowie łamanej i kierunek odcinka */
function polyAt(pts, f = 0.5) {
  const L = polyLen(pts) * f; let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    if (acc + d >= L && d > 0) { const k = (L - acc) / d; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k, dx: (pts[i].x - pts[i - 1].x) / d, dy: (pts[i].y - pts[i - 1].y) / d }; }
    acc += d;
  }
  const a = pts[0], b = pts[pts.length - 1] || a; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dx: 1, dy: 0 };
}
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y; const L = dx * dx + dy * dy;
  let k = L ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / L : 0; k = clamp(k, 0, 1);
  return Math.hypot(p.x - (a.x + dx * k), p.y - (a.y + dy * k));
}

/* ---------- ZIP, CRC32, kompresja, base64: z modułu KapiOffice ---------- */
const { crc32, makeZip, readZip, inflateRaw, deflateRaw, zlibDeflate, b64, unb64, u8 } = KapiOffice.zip;

/* ---------- pobieranie plików ---------- */
function download(name, data, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function safeName(s) { return String(s || 'diagram').trim().replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'diagram'; }
function readFileAs(file, how = 'text') {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; if (how === 'text') r.readAsText(file); else if (how === 'url') r.readAsDataURL(file); else r.readAsArrayBuffer(file); });
}

Object.assign(KP, { F, t, esc, xesc, $, $$, clamp, round, uid, deep, fmtN, measure, wrap, FONT, MONO, dist, center, rectHit, rectsOverlap, bboxOf, polyLen, polyAt, segDist, crc32, makeZip, readZip, inflateRaw, deflateRaw, zlibDeflate, b64, unb64, u8, download, safeName, readFileAs });
