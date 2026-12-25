/* CappyPlanner · wykres Gantta: geometria, rysowanie (ekran i eksport), przeciąganie pasków, zależności */
'use strict';
(function () {
const { t, esc, $, F, color } = KP;
const G = KP.gantt = {};
const RH = 34, HH = 54;
const PX = { day: 32, week: 13, month: 4.6 };
const mix = (hex, w, k) => { const p = h => parseInt(String(h).replace('#', '').padEnd(6, '0').slice(0, 6), 16); const a = p(hex), b = p(w); const c = s => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1); };
KP.mix = mix;
const textOn = hex => { const v = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16); return 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255) > 160 ? '#1e293b' : '#ffffff'; };
KP.textOn = textOn;
KP.colorOf = tk => color(tk.color) || (tk.who && tk.who[0] && KP.person(tk.who[0]) ? color(KP.person(tk.who[0]).color) : '') || (KP.col(tk.col) && KP.col(tk.col).done ? '#16a34a' : '#3b82f6');

/** geometria osi czasu */
G.geo = (C, zoom = (KP.P.view || {}).zoom || 'day') => {
  const px = PX[zoom] || PX.day; let a = KP.d2n(KP.P.start), b = a + 30;
  for (const c of C.values()) { a = Math.min(a, c.s); b = Math.max(b, c.e); }
  const today = KP.todayN(); if (today > a - 60 && today < b + 60) { a = Math.min(a, today); b = Math.max(b, today); }
  if (zoom === 'day') { a -= 2; b += 10; a -= KP.dow(a); }
  else if (zoom === 'week') { a -= 7; b += 21; a -= KP.dow(a); }
  else { const [y, m] = KP.ymd(a - 5); a = Math.round(Date.UTC(y, m, 1) / 864e5); const [y2, m2] = KP.ymd(b + 40); b = Math.round(Date.UTC(y2, m2 + 1, 1) / 864e5) - 1; }
  return { a, b, px, zoom, W: Math.ceil((b - a + 1) * px), x: n => (n - a) * px };
};

/* ---------- nagłówek osi ---------- */
G.head = (g, o = {}) => {
  const ink = o.mono ? '#000' : '#334155', mut = o.mono ? '#444' : '#64748b', ln = o.mono ? '#000' : '#e2e8f0';
  let s = `<rect width="${g.W}" height="${HH}" fill="${o.mono ? '#fff' : '#f8fafc'}"/>`;
  // górny wiersz: miesiące (lub lata)
  let n = g.a; while (n <= g.b) {
    const [y, m] = KP.ymd(n); let end;
    if (g.zoom === 'month') { end = Math.round(Date.UTC(y + 1, 0, 1) / 864e5) - 1; } else end = Math.round(Date.UTC(y, m + 1, 1) / 864e5) - 1;
    const x1 = g.x(n), x2 = g.x(Math.min(end, g.b) + 1); const lbl = g.zoom === 'month' ? String(y) : `${KP.MONF()[m]} ${y}`;
    s += `<path d="M${F(x1)} 0V${HH}" stroke="${ln}"/><text x="${F(x1 + 6)}" y="18" font-size="12" font-weight="700" fill="${ink}">${esc(x2 - x1 > 60 ? lbl : KP.MON()[m])}</text>`;
    n = end + 1;
  }
  s += `<path d="M0 26H${g.W}" stroke="${ln}"/>`;
  const today = KP.todayN();
  if (g.zoom === 'day') for (let d = g.a; d <= g.b; d++) { const x = g.x(d); const we = !KP.isWork(d); const [, , dd] = KP.ymd(d); s += `<path d="M${F(x)} 26V${HH}" stroke="${ln}"/>${d === today && !o.mono ? `<rect x="${F(x + 1)}" y="28" width="${g.px - 2}" height="${HH - 30}" rx="5" fill="#fee2e2"/>` : ''}<text x="${F(x + g.px / 2)}" y="40" font-size="11.5" text-anchor="middle" font-weight="${d === today ? 800 : 600}" fill="${d === today && !o.mono ? '#dc2626' : we ? mut : ink}">${dd}</text><text x="${F(x + g.px / 2)}" y="51" font-size="8.5" text-anchor="middle" fill="${mut}">${KP.DOWS()[KP.dow(d)]}</text>`; }
  else if (g.zoom === 'week') for (let d = g.a; d <= g.b; d += 7) { const x = g.x(d); const wk = isoWeek(d); s += `<path d="M${F(x)} 26V${HH}" stroke="${ln}"/><text x="${F(x + 3.5 * g.px)}" y="39" font-size="11" text-anchor="middle" font-weight="600" fill="${ink}">${KP.lang === 'en' ? 'W' : 't'}${wk}</text><text x="${F(x + 3.5 * g.px)}" y="50" font-size="8.5" text-anchor="middle" fill="${mut}">${KP.fmtShort(d)}</text>`; }
  else { let d = g.a; while (d <= g.b) { const [y, m] = KP.ymd(d); const e = Math.round(Date.UTC(y, m + 1, 1) / 864e5); const x1 = g.x(d), x2 = g.x(e); s += `<path d="M${F(x1)} 26V${HH}" stroke="${ln}"/><text x="${F((x1 + x2) / 2)}" y="44" font-size="11" text-anchor="middle" font-weight="600" fill="${ink}">${KP.MON()[m]}</text>`; d = e; } }
  return s + `<path d="M0 ${HH - 0.5}H${g.W}" stroke="${o.mono ? '#000' : '#cbd5e1'}"/>`;
};
function isoWeek(n) { const d = new Date(n * 864e5); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day + 3); const f = new Date(Date.UTC(d.getUTCFullYear(), 0, 4)); return 1 + Math.round(((d - f) / 864e5 - 3 + ((f.getUTCDay() + 6) % 7)) / 7); }
KP.isoWeek = isoWeek;

/* ---------- ciało: tło, paski, zależności ---------- */
G.body = (rows, C, g, o = {}) => {
  const H = rows.length * RH; const mono = o.mono; const crit = o.crit || new Set(); const sel = o.sel; let s = '';
  s += `<rect width="${g.W}" height="${Math.max(H, 10)}" fill="#ffffff"/>`;
  rows.forEach((r, i) => { if (i % 2 && !mono) s += `<rect y="${i * RH}" width="${g.W}" height="${RH}" fill="#f8fafc"/>`; if (sel === r.tk.id && !mono) s += `<rect y="${i * RH}" width="${g.W}" height="${RH}" fill="#fff7ed"/>`; });
  // dni wolne
  if (g.zoom !== 'month') for (let d = g.a; d <= g.b; d++) { if (!KP.isWork(d)) { const hol = KP.isHoliday(d); s += `<rect x="${F(g.x(d))}" width="${F(g.px)}" height="${H}" fill="${mono ? '#ffffff' : hol ? '#fde7e7' : '#f1f5f9'}"${mono ? '' : ' opacity="0.85"'}>${hol ? `<title>${esc(KP.holidayName(d))}</title>` : ''}</rect>`; if (mono && hol) s += `<path d="M${F(g.x(d))} 0V${H}M${F(g.x(d + 1))} 0V${H}" stroke="#bbb" stroke-dasharray="2 3"/>`; } }
  // linie siatki
  const step = g.zoom === 'day' ? 1 : g.zoom === 'week' ? 7 : 0;
  if (step) for (let d = g.a; d <= g.b + 1; d += step) s += `<path d="M${F(g.x(d))} 0V${H}" stroke="${mono ? '#ddd' : '#eef2f7'}"/>`;
  else { let d = g.a; while (d <= g.b) { const [y, m] = KP.ymd(d); s += `<path d="M${F(g.x(d))} 0V${H}" stroke="${mono ? '#ddd' : '#e2e8f0'}"/>`; d = Math.round(Date.UTC(y, m + 1, 1) / 864e5); } }
  const today = KP.todayN(); if (today >= g.a && today <= g.b) s += `<path d="M${F(g.x(today) + g.px / 2)} 0V${H}" stroke="${mono ? '#000' : '#ef4444'}" stroke-width="2" stroke-dasharray="${mono ? '5 3' : ''}"/>`;
  const idx = new Map(rows.map((r, i) => [r.tk.id, i]));
  // zależności
  let deps = '';
  for (const r of rows) for (const d of r.tk.deps || []) {
    if (!idx.has(d)) continue; const a = C.get(d), b = C.get(r.tk.id); const ia = idx.get(d), ib = idx.get(r.tk.id);
    const x1 = g.x(a.e + 1) - (a.dur === 0 ? g.px / 2 - 8 : 0), y1 = ia * RH + RH / 2, x2 = g.x(b.s) + (b.dur === 0 ? g.px / 2 - 8 : 0), y2 = ib * RH + RH / 2;
    const c = crit.has(d) && crit.has(r.tk.id) && !mono ? '#dc2626' : mono ? '#000' : '#64748b'; const on = o.selDep === d + '>' + r.tk.id;
    let p; if (x2 - x1 >= 16) p = `M${F(x1)} ${F(y1)}H${F(x1 + 8)}V${F(y2)}H${F(x2 - 1)}`; else { const ym = ib > ia ? ib * RH : (ib + 1) * RH; p = `M${F(x1)} ${F(y1)}H${F(x1 + 8)}V${F(ym)}H${F(x2 - 10)}V${F(y2)}H${F(x2 - 1)}`; }
    deps += `<g class="g-dep${on ? ' on' : ''}" data-dep="${esc(d + '>' + r.tk.id)}"><path d="${p}" fill="none" stroke="transparent" stroke-width="10"/><path d="${p}" fill="none" stroke="${on ? '#ea580c' : c}" stroke-width="${on ? 2.4 : 1.5}" stroke-linejoin="round"/><path d="M${F(x2)} ${F(y2)}l-7 -4v8z" fill="${on ? '#ea580c' : c}"/></g>`;
  }
  // paski
  let bars = '';
  rows.forEach((r, i) => {
    const tk = r.tk, c = C.get(tk.id); const y = i * RH; const x1 = g.x(c.s), x2 = g.x(c.e + 1); const col = mono ? '#000000' : KP.colorOf(tk); const isC = crit.has(tk.id) && !mono;
    let b = `<g class="g-bar${sel === tk.id ? ' sel' : ''}" data-bar="${esc(tk.id)}">`;
    if (c.group) { const h = 9, yy = y + 11; b += `<path d="M${F(x1)} ${yy}H${F(x2)}V${yy + h}L${F(x2 - 7)} ${yy + h + 6}L${F(x2 - 14)} ${yy + h}H${F(x1 + 14)}L${F(x1 + 7)} ${yy + h + 6}L${F(x1)} ${yy + h}Z" fill="${mono ? '#fff' : color(tk.color, '#334155')}" stroke="${mono ? '#000' : 'none'}"/>${c.progress && !mono ? `<rect x="${F(x1)}" y="${yy}" width="${F((x2 - x1) * c.progress / 100)}" height="4" fill="#f59e0b"/>` : ''}`; }
    else if (c.dur === 0) { const cx = g.x(c.s) + g.px / 2, cy = y + RH / 2; b += `<path d="M${F(cx)} ${F(cy - 9)}L${F(cx + 9)} ${F(cy)}L${F(cx)} ${F(cy + 9)}L${F(cx - 9)} ${F(cy)}Z" fill="${mono ? '#fff' : tk.progress >= 100 ? '#16a34a' : '#7c3aed'}" stroke="${mono ? '#000' : isC ? '#dc2626' : '#ffffff'}" stroke-width="${isC || mono ? 2 : 1.5}"/>`; }
    else {
      const yy = y + 7, h = RH - 14, w = Math.max(4, x2 - x1 - 2), p = Math.max(0, Math.min(100, c.progress));
      b += `<rect class="g-body" x="${F(x1 + 1)}" y="${yy}" width="${F(w)}" height="${h}" rx="6" fill="${mono ? '#ffffff' : mix(col, '#ffffff', 0.55)}" stroke="${mono ? '#000' : isC ? '#dc2626' : mix(col, '#000000', 0.1)}" stroke-width="${isC ? 2.2 : mono ? 1.3 : 1}"/>`;
      if (p) b += mono ? `<rect x="${F(x1 + 1)}" y="${yy + h - 5}" width="${F(w * p / 100)}" height="5" fill="#000"/>` : `<rect x="${F(x1 + 1)}" y="${yy}" width="${F(w * p / 100)}" height="${h}" rx="6" fill="${col}"/>${p < 100 ? `<rect x="${F(x1 + 1 + w * p / 100 - 6)}" y="${yy}" width="6" height="${h}" fill="${col}"/>` : ''}`;
      if (!o.noUi) b += `<rect class="g-h g-rs" data-h="rs" x="${F(x1 + w - 6)}" y="${yy}" width="10" height="${h}" fill="transparent"/><path class="g-h g-pg" data-h="pg" d="M${F(x1 + 1 + w * p / 100)} ${yy + h - 2}l5 7h-10z" fill="${mix(col, '#000000', 0.25)}"/><circle class="g-h g-cn" data-h="dep" cx="${F(x1 + w + 12)}" cy="${y + RH / 2}" r="5.5" fill="#ffffff" stroke="${col}" stroke-width="2"/>`;
    }
    // podpis
    const lbl = tk.name + (c.group || c.dur === 0 ? '' : ` ${c.progress}%`); const inner = !c.group && c.dur > 0 && KP.measure(lbl, 11.5, true) + 14 < x2 - x1;
    if (inner) b += `<text x="${F(x1 + 8)}" y="${y + RH / 2 + 4}" font-size="11.5" font-weight="700" fill="${mono ? '#000' : c.progress > 45 ? textOn(col) : mix(col, '#000000', 0.45)}" pointer-events="none">${esc(lbl)}</text>`;
    else b += `<text x="${F((c.dur === 0 ? g.x(c.s) + g.px / 2 + 14 : x2 + (o.noUi ? 6 : 22)))}" y="${y + RH / 2 + 4}" font-size="11.5" font-weight="${c.group ? 800 : 600}" fill="${mono ? '#000' : '#334155'}" pointer-events="none">${esc(c.dur === 0 ? '◆ ' + tk.name + ' · ' + KP.fmtShort(c.s) : lbl)}</text>`;
    bars += b + '</g>';
  });
  return s + `<g class="g-deps">${deps}</g>` + bars;
};

/* ---------- tabela zadań w SVG (eksport) ---------- */
G.tableCols = () => [['name', t('Zadanie', 'Task'), 230], ['s', t('Start', 'Start'), 78], ['e', t('Koniec', 'End'), 78], ['dur', t('Dni', 'Days'), 40], ['p', '%', 50], ['who', t('Osoby', 'People'), 150]];
G.tableSVG = (rows, C, o = {}) => {
  const cols = G.tableCols(); const W = cols.reduce((a, c) => a + c[2], 0); const mono = o.mono; let s = `<rect width="${W}" height="${HH + rows.length * RH}" fill="#ffffff"/><rect width="${W}" height="${HH}" fill="${mono ? '#fff' : '#f8fafc'}"/>`;
  let x = 0; for (const [k, l, w] of cols) { s += `<text x="${x + 8}" y="${HH / 2 + 5}" font-size="12" font-weight="700" fill="${mono ? '#000' : '#334155'}">${esc(l)}</text>`; x += w; }
  s += `<path d="M0 ${HH - 0.5}H${W}" stroke="${mono ? '#000' : '#cbd5e1'}"/>`;
  rows.forEach((r, i) => {
    const tk = r.tk, c = C.get(tk.id), y = HH + i * RH; if (i % 2 && !mono) s += `<rect y="${y}" width="${W}" height="${RH}" fill="#f8fafc"/>`;
    let x = 0; const vals = { name: tk.name, s: KP.fmtD(c.s), e: KP.fmtD(c.e), dur: c.dur, p: c.progress + '%', who: (tk.who || []).map(id => (KP.person(id) || {}).name).filter(Boolean).join(', ') };
    for (const [k, , w] of cols) { const ind = k === 'name' ? r.d * 14 : 0; const v = String(vals[k]); let tx = v; while (tx.length > 2 && KP.measure(tx, 12, c.group && k === 'name') > w - 14 - ind) tx = tx.slice(0, -2); if (tx !== v) tx += '…'; s += `<text x="${x + 8 + ind}" y="${y + RH / 2 + 4}" font-size="12" font-weight="${c.group && k === 'name' ? 700 : 400}" fill="${mono ? '#000' : '#1e293b'}">${k === 'name' && c.dur === 0 ? '◆ ' : ''}${esc(tx)}</text>`; x += w; }
    s += `<path d="M0 ${y + RH - 0.5}H${W}" stroke="${mono ? '#ddd' : '#eef2f7'}"/>`;
  });
  return { svg: s + `<path d="M${W - 0.5} 0V${HH + rows.length * RH}" stroke="${mono ? '#000' : '#cbd5e1'}"/>`, W };
};
/** pełny wykres Gantta jako SVG (eksport, druk) */
G.svg = (o = {}) => {
  const C = KP.calc(); const rows = KP.rows(o.expand); const g = G.geo(C, o.zoom); const crit = KP.P.view.crit ? KP.critical() : new Set();
  const tb = o.table === false ? { svg: '', W: 0 } : G.tableSVG(rows, C, o); const pad = 16, titleH = o.title ? 36 : 0;
  const W = tb.W + g.W + pad * 2, H = HH + rows.length * RH + pad * 2 + titleH;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${esc(KP.FONT)}"><rect width="${W}" height="${H}" fill="#ffffff"/>${o.title ? `<text x="${pad}" y="${pad + 18}" font-size="19" font-weight="700" fill="${o.mono ? '#000' : '#1e293b'}">${esc(o.title)}</text>` : ''}<g transform="translate(${pad},${pad + titleH})">${tb.svg}<g transform="translate(${tb.W},0)">${G.head(g, o)}<g transform="translate(0,${HH})">${G.body(rows, C, g, Object.assign({ noUi: true, crit }, o))}</g></g><rect width="${tb.W + g.W}" height="${HH + rows.length * RH}" fill="none" stroke="${o.mono ? '#000' : '#cbd5e1'}"/></g></svg>`;
};
G.RH = RH; G.HH = HH;
})();
