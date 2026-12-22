/* KapiPlanner · eksport i import: obrazy, PDF, Word, PowerPoint, Excel (z wykresem Gantta w komórkach), CSV, MS Project XML,
   GanttProject, iCalendar, Markdown, HTML; import z Trello, MS Project, GanttProject, CSV; druk */
'use strict';
(function () {
const { t, esc, xesc, color, download, safeName, readFileAs, makeZip } = KP;
const IO = KP.io = {};
const O = () => KP.office;
const leafs = () => KP.P.tasks.filter(x => !KP.isGroup(x));
const statusOf = tk => KP.col(tk.col).name;
const whoOf = tk => (tk.who || []).map(id => (KP.person(id) || {}).name).filter(Boolean).join(', ');
const PRIO = () => ({ low: t('niski', 'low'), mid: t('średni', 'medium'), high: t('wysoki', 'high') });

/* ============ Kanban jako SVG ============ */
IO.kanbanSVG = (o = {}) => {
  const C = KP.calc(); const mono = o.mono; const CW = 250, GAP = 14, pad = 18, titleH = o.title ? 36 : 0; const today = KP.todayN();
  const cols = KP.P.columns.map(col => ({ col, cards: leafs().filter(x => x.col === col.id).sort((a, b) => (a.ord ?? 1e9) - (b.ord ?? 1e9) || C.get(a.id).s - C.get(b.id).s) }));
  let maxH = 0; const out = [];
  cols.forEach(({ col, cards }, ci) => {
    const x = pad + ci * (CW + GAP); let y = pad + titleH + 40; let s = '';
    for (const tk of cards) {
      const c = C.get(tk.id); const lines = KP.wrap(tk.name, CW - 30, 13, true).slice(0, 3); const h = 22 + lines.length * 17 + 22 + ((tk.tags || []).length ? 18 : 0);
      const tc = mono ? '#000' : KP.colorOf(tk); const late = c.e < today && !col.done && c.progress < 100;
      s += `<rect x="${x + 8}" y="${y}" width="${CW - 16}" height="${h}" rx="8" fill="#ffffff" stroke="${mono ? '#000' : '#e2e8f0'}"/><rect x="${x + 8}" y="${y}" width="5" height="${h}" rx="2" fill="${tc}"/>`;
      lines.forEach((l, i) => { s += `<text x="${x + 20}" y="${y + 20 + i * 17}" font-size="13" font-weight="700" fill="${mono ? '#000' : '#1e293b'}">${esc(l)}</text>`; });
      let yy = y + 20 + lines.length * 17;
      if ((tk.tags || []).length) { let tx = x + 20; for (const tg of tk.tags) { const w = KP.measure(tg, 10.5) + 12; s += `<rect x="${tx}" y="${yy - 6}" width="${w}" height="15" rx="7.5" fill="${mono ? '#fff' : '#f1f5f9'}" stroke="${mono ? '#000' : 'none'}"/><text x="${tx + 6}" y="${yy + 5}" font-size="10.5" fill="${mono ? '#000' : '#475569'}">${esc(tg)}</text>`; tx += w + 4; } yy += 18; }
      s += `<text x="${x + 20}" y="${yy + 8}" font-size="11" fill="${mono ? '#000' : late ? '#dc2626' : '#64748b'}" font-weight="${late ? 700 : 400}">📅 ${KP.fmtShort(c.e)}${c.progress && c.progress < 100 ? ` · ${c.progress}%` : ''}${tk.prio === 'high' ? ' · 🔥' : ''}</text>`;
      let ax = x + CW - 22; for (const p of (tk.who || []).map(KP.person).filter(Boolean).slice(0, 3)) { s += `<circle cx="${ax}" cy="${yy + 4}" r="9" fill="${mono ? '#fff' : color(p.color, '#475569')}" stroke="${mono ? '#000' : '#fff'}" stroke-width="1.5"/><text x="${ax}" y="${yy + 7.5}" font-size="8.5" font-weight="700" text-anchor="middle" fill="${mono ? '#000' : '#fff'}">${esc(KP.initials(p.name))}</text>`; ax -= 16; }
      y += h + 8;
    }
    maxH = Math.max(maxH, y - pad - titleH);
    out.push({ x, col, cards, s });
  });
  const H = Math.max(160, maxH + 14); const W = pad * 2 + cols.length * (CW + GAP) - GAP; const TH = H + pad * 2 + titleH;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${TH}" viewBox="0 0 ${W} ${TH}" font-family="${esc(KP.FONT)}"><rect width="${W}" height="${TH}" fill="#ffffff"/>${o.title ? `<text x="${pad}" y="${pad + 18}" font-size="19" font-weight="700" fill="${mono ? '#000' : '#1e293b'}">${esc(o.title)}</text>` : ''}`;
  for (const { x, col, cards, s } of out) svg += `<rect x="${x}" y="${pad + titleH}" width="${CW}" height="${H}" rx="12" fill="${mono ? '#fff' : '#f1f5f9'}" stroke="${mono ? '#000' : 'none'}"/><rect x="${x}" y="${pad + titleH}" width="${CW}" height="5" rx="2" fill="${mono ? '#000' : color(col.color, '#64748b')}"/><text x="${x + 14}" y="${pad + titleH + 27}" font-size="14" font-weight="800" fill="${mono ? '#000' : '#1e293b'}">${esc(col.name)} <tspan font-weight="400" fill="${mono ? '#000' : '#64748b'}">· ${cards.length}</tspan></text>` + s;
  return svg + '</svg>';
};
IO.svgOf = (view, o = {}) => { o = Object.assign({}, o, { title: o.title === true ? KP.P.title : o.title || '' }); return view === 'kanban' ? IO.kanbanSVG(o) : KP.gantt.svg(o); };
IO.canvas = (view, o = {}) => O().svgToCanvas(IO.svgOf(view, o), o.scale || 2);
const views = o => (o.view === 'both' ? ['gantt', 'kanban'] : [o.view || 'gantt']);

/* ============ tabela zadań ============ */
IO.tableRows = () => {
  const C = KP.calc(); const rows = KP.rows(true); const num = new Map(rows.map((r, i) => [r.tk.id, i + 1]));
  return rows.map((r, i) => { const tk = r.tk, c = C.get(tk.id); return { n: i + 1, tk, c, d: r.d, name: tk.name, s: c.s, e: c.e, dur: c.dur, p: c.progress, status: c.group ? '' : statusOf(tk), who: whoOf(tk), prio: c.group ? '' : PRIO()[tk.prio || 'mid'], deps: (tk.deps || []).map(d => num.get(d)).filter(Boolean).join(', '), tags: (tk.tags || []).join(', '), notes: tk.notes || '', ms: c.dur === 0, group: c.group }; });
};

/* ============ CSV ============ */
const CSVH = () => [t('Nr', 'No'), t('Zadanie', 'Task'), 'Start', t('Koniec', 'End'), t('Dni robocze', 'Workdays'), t('Postęp %', 'Progress %'), 'Status', t('Osoby', 'People'), t('Priorytet', 'Priority'), t('Poprzedniki', 'Predecessors'), t('Nadrzędne', 'Parent'), t('Kamień milowy', 'Milestone'), t('Tagi', 'Tags'), t('Notatki', 'Notes')];
IO.toCSV = () => {
  const q = v => { let s = String(v == null ? '' : v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // tekst ma zostać tekstem, nie formułą arkusza
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const R = IO.tableRows(); const num = new Map(R.map(r => [r.tk.id, r.n]));
  return '\uFEFF' + [CSVH()].concat(R.map(r => [r.n, r.name, KP.n2d(r.s), KP.n2d(r.e), r.dur, r.p, r.status, r.who, r.prio, r.deps, r.tk.parent ? num.get(r.tk.parent) : '', r.ms ? t('tak', 'yes') : '', r.tags, r.notes])).map(row => row.map(q).join(';')).join('\r\n') + '\r\n';
};
function parseCSV(txt) {
  txt = txt.replace(/^\uFEFF/, ''); const first = txt.split(/\r?\n/)[0]; const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : (first.includes('\t') ? '\t' : ',');
  const rows = []; let row = [], cur = '', inQ = false;
  for (let i = 0; i < txt.length; i++) { const ch = txt[i]; if (inQ) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; } else if (ch === '"') inQ = true; else if (ch === sep) { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
const parseDate = s => { s = String(s || '').trim(); let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return KP.d2n(`${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`); m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s); if (m) return KP.d2n(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`); return NaN; };
IO.fromCSV = txt => {
  const rows = parseCSV(txt); if (rows.length < 2) throw new Error(t('Plik CSV jest pusty.', 'The CSV file is empty.'));
  const H = rows[0].map(h => h.trim().toLowerCase()); const find = (...ks) => H.findIndex(h => ks.some(k => h === k || h.startsWith(k)));
  const ix = { n: find('nr', 'no', 'id', '#'), name: find('zadanie', 'task', 'nazwa', 'name', 'title'), s: find('start', 'początek', 'begin'), e: find('koniec', 'end', 'finish', 'termin', 'due'), dur: find('dni', 'workdays', 'czas', 'duration'), p: find('postęp', 'progress', '%', 'complete'), st: find('status', 'kolumna', 'column'), who: find('osoby', 'people', 'osoba', 'assignee', 'resource'), prio: find('priorytet', 'priority'), deps: find('poprzedniki', 'predecessors', 'zależności', 'depends'), par: find('nadrzędne', 'parent'), ms: find('kamień', 'milestone'), tags: find('tagi', 'tags', 'etykiety', 'labels'), notes: find('notatki', 'notes', 'opis', 'description') };
  if (ix.name < 0) ix.name = 0;
  const P = KP.newProject(); const keep = KP.P; KP.P = P; const byNum = new Map(); const people = new Map();
  try {
    const S0 = KP.d2n(P.start); const later = [];
    rows.slice(1).forEach((r, i) => {
      const g = k => (ix[k] >= 0 ? (r[ix[k]] || '').trim().replace(/^'(?=[=+\-@\t\r])/, '') : ''); if (!g('name')) return;
      let s = parseDate(g('s')); const e = parseDate(g('e')); if (!isFinite(s)) s = S0;
      const ms = /^(tak|yes|1|true|x)$/i.test(g('ms')); let dur = parseInt(g('dur'), 10); if (!(dur >= 0)) dur = isFinite(e) ? Math.max(1, KP.workBetween(s, e)) : 1;
      const tk = KP.newTask(g('name'), s, ms ? 0 : Math.max(1, dur)); if (ms) tk.ms = true;
      KP.setProgress(tk, parseFloat(g('p')) || 0);
      const st = g('st'); if (st) { let c = P.columns.find(c => c.name.toLowerCase() === st.toLowerCase()); if (!c) { c = { id: KP.uid('c'), name: st, color: KP.COLORS[P.columns.length % KP.COLORS.length] }; P.columns.splice(P.columns.length - 1, 0, c); } KP.setCol(tk, c.id); }
      for (const n of g('who').split(/[,;]/).map(x => x.trim()).filter(Boolean)) { if (!people.has(n)) { const p = { id: KP.uid('p'), name: n, color: KP.COLORS[people.size % KP.COLORS.length] }; people.set(n, p); P.people.push(p); } tk.who.push(people.get(n).id); }
      const pr = g('prio').toLowerCase(); tk.prio = /wys|high|1/.test(pr) ? 'high' : /nis|low|3/.test(pr) ? 'low' : 'mid';
      tk.tags = g('tags').split(',').map(x => x.trim()).filter(Boolean); tk.notes = g('notes');
      byNum.set(g('n') || String(i + 1), tk); later.push([tk, g('deps'), g('par')]); P.tasks.push(tk);
    });
    for (const [tk, deps, par] of later) { tk.deps = deps.split(/[,; ]+/).map(x => byNum.get(x.trim())).filter(Boolean).map(x => x.id).filter(id => id !== tk.id); const p = par && byNum.get(par.trim()); if (p && p !== tk) tk.parent = p.id; }
    P.title = t('Import z CSV', 'CSV import'); KP.schedule();
  } finally { KP.P = keep; }
  return P;
};

/* ============ Excel (XLSX) – tabela i Gantt w komórkach ============ */
IO.toXLSX = () => {
  const R = IO.tableRows(); const C = KP.calc(); const xd = n => n + 25569; // numer seryjny Excela
  const colL = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const str = (r, c, v, st = 0) => `<c r="${colL(c)}${r}" t="inlineStr"${st ? ` s="${st}"` : ''}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
  const num = (r, c, v, st = 0) => `<c r="${colL(c)}${r}"${st ? ` s="${st}"` : ''}><v>${v}</v></c>`;
  const H = CSVH().filter((_, i) => i !== 10 && i !== 11);
  let rows = `<row r="1">${H.map((h, i) => str(1, i, h, 1)).join('')}</row>`;
  R.forEach((r, i) => { const n = i + 2; rows += `<row r="${n}">${num(n, 0, r.n)}${str(n, 1, '   '.repeat(r.d) + (r.ms ? '◆ ' : '') + r.name, r.group ? 10 : 0)}${num(n, 2, xd(r.s), 2)}${num(n, 3, xd(r.e), 2)}${num(n, 4, r.dur)}${num(n, 5, r.p / 100, 3)}${str(n, 6, r.status)}${str(n, 7, r.who)}${str(n, 8, r.prio)}${str(n, 9, r.deps)}${str(n, 10, r.tags)}${str(n, 11, r.notes)}</row>`; });
  const sheet1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="5"/><col min="2" max="2" width="38"/><col min="3" max="4" width="12"/><col min="5" max="6" width="10"/><col min="7" max="7" width="16"/><col min="8" max="8" width="22"/><col min="9" max="10" width="12"/><col min="11" max="11" width="16"/><col min="12" max="12" width="40"/></cols><sheetData>${rows}</sheetData><autoFilter ref="A1:L${R.length + 1}"/></worksheet>`;
  // arkusz 2: Gantt w komórkach
  const g = KP.gantt.geo(C, 'day'); const days = []; for (let d = g.a; d <= g.b; d++) days.push(d);
  let r2 = `<row r="1">${str(1, 0, t('Zadanie', 'Task'), 1)}${days.map((d, i) => (KP.ymd(d)[2] === 1 || i === 0 ? str(1, i + 1, KP.MON()[KP.ymd(d)[1]] + ' ' + KP.ymd(d)[0], 1) : str(1, i + 1, '', 1))).join('')}</row><row r="2">${str(2, 0, '', 1)}${days.map((d, i) => num(2, i + 1, KP.ymd(d)[2], KP.isWork(d) ? 11 : 12)).join('')}</row>`;
  R.forEach((r, i) => { const n = i + 3; const done = r.p >= 100; const st = r.group ? 9 : r.ms ? 8 : done ? 5 : r.p > 0 ? 6 : 4; r2 += `<row r="${n}">${str(n, 0, '   '.repeat(r.d) + r.name, r.group ? 10 : 0)}${days.map((d, j) => (d >= r.s && d <= r.e && (r.ms || r.group || KP.isWork(d)) ? (j === days.indexOf(r.s) || d === r.s ? str(n, j + 1, r.ms ? '◆' : r.p ? r.p + '%' : '', st) : `<c r="${colL(j + 1)}${n}" s="${st}"/>`) : !KP.isWork(d) ? `<c r="${colL(j + 1)}${n}" s="7"/>` : '')).join('')}</row>`; });
  const sheet2 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="2" topLeftCell="B3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="34"/><col min="2" max="${days.length + 1}" width="3.4"/></cols><sheetData>${r2}</sheetData></worksheet>`;
  const fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><sz val="8"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="10"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('FFEDD5')}${fill('93C5FD')}${fill('86EFAC')}${fill('FDBA74')}${fill('E2E8F0')}${fill('C4B5FD')}${fill('334155')}${fill('F8FAFC')}</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="4" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="5" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="6" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="7" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="8" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="9" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="6" borderId="0" xfId="0" applyFill="1"/></cellXfs></styleSheet>`;
  return makeZip([
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xesc(t('Zadania', 'Tasks'))}" sheetId="1" r:id="rId1"/><sheet name="Gantt" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${xesc(t('Zadania', 'Tasks'))}'!$A$1:$L$${R.length + 1}</definedName></definedNames></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/worksheets/sheet1.xml', data: sheet1 }, { name: 'xl/worksheets/sheet2.xml', data: sheet2 }, { name: 'xl/styles.xml', data: styles },
    { name: 'docProps/core.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xesc(KP.P.title)}</dc:title><dc:creator>KapiPlanner</dc:creator></cp:coreProperties>` },
    { name: 'docProps/app.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>KapiPlanner – CappySoft.pl</Application></Properties>` },
  ], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
};

/* ============ MS Project XML (MSPDI) – też ProjectLibre, GanttProject ============ */
IO.toMSP = () => {
  const R = IO.tableRows(); const uid = new Map(R.map((r, i) => [r.tk.id, i + 1])); const dt = (n, h) => `${KP.n2d(n)}T${h}:00:00`;
  const tasks = R.map((r, i) => `<Task><UID>${i + 1}</UID><ID>${i + 1}</ID><Name>${xesc(r.name)}</Name><Type>1</Type><IsNull>0</IsNull><Start>${dt(r.s, '08')}</Start><Finish>${dt(r.e, r.ms ? '08' : '16')}</Finish><Duration>PT${r.dur * 8}H0M0S</Duration><DurationFormat>7</DurationFormat><PercentComplete>${r.p}</PercentComplete><OutlineLevel>${r.d + 1}</OutlineLevel><Summary>${r.group ? 1 : 0}</Summary><Milestone>${r.ms ? 1 : 0}</Milestone><Priority>${{ low: 300, mid: 500, high: 800 }[r.tk.prio] || 500}</Priority>${r.notes ? `<Notes>${xesc(r.notes)}</Notes>` : ''}${(r.tk.deps || []).filter(d => uid.has(d)).map(d => `<PredecessorLink><PredecessorUID>${uid.get(d)}</PredecessorUID><Type>1</Type></PredecessorLink>`).join('')}</Task>`).join('');
  const res = KP.P.people.map((p, i) => `<Resource><UID>${i + 1}</UID><ID>${i + 1}</ID><Name>${xesc(p.name)}</Name><Type>1</Type></Resource>`).join('');
  let a = 0; const asg = R.flatMap(r => (r.tk.who || []).map(w => `<Assignment><UID>${++a}</UID><TaskUID>${uid.get(r.tk.id)}</TaskUID><ResourceUID>${KP.P.people.findIndex(p => p.id === w) + 1}</ResourceUID><Units>1</Units></Assignment>`)).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Project xmlns="http://schemas.microsoft.com/project"><SaveVersion>14</SaveVersion><Name>${xesc(KP.P.title)}</Name><Title>${xesc(KP.P.title)}</Title><Author>KapiPlanner</Author><StartDate>${dt(KP.d2n(KP.P.start), '08')}</StartDate><MinutesPerDay>480</MinutesPerDay><MinutesPerWeek>2400</MinutesPerWeek><DaysPerMonth>20</DaysPerMonth><Tasks><Task><UID>0</UID><ID>0</ID><Name>${xesc(KP.P.title)}</Name><OutlineLevel>0</OutlineLevel><Summary>1</Summary></Task>${tasks}</Tasks><Resources>${res}</Resources><Assignments>${asg}</Assignments></Project>\n`;
};
const xml = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.querySelector('parsererror')) throw new Error(t('Niepoprawny plik XML.', 'Invalid XML file.')); return d; };
const kid = (el, n) => [...el.children].find(c => c.localName === n);
const kidT = (el, n) => { const k = kid(el, n); return k ? k.textContent.trim() : ''; };
IO.fromMSP = src => {
  const d = xml(src); const P = KP.newProject(); const keep = KP.P; KP.P = P;
  try {
    P.title = kidT(d.documentElement, 'Title') || kidT(d.documentElement, 'Name') || 'MS Project'; const byUid = new Map(); const stack = []; const deps = [];
    const res = new Map(); const tasksEl = kid(d.documentElement, 'Resources'); if (tasksEl) [...tasksEl.children].forEach((r, i) => { const n = kidT(r, 'Name'); if (!n) return; const p = { id: KP.uid('p'), name: n, color: KP.COLORS[i % KP.COLORS.length] }; P.people.push(p); res.set(kidT(r, 'UID'), p.id); });
    const T = kid(d.documentElement, 'Tasks'); for (const el of T ? [...T.children] : []) {
      const lvl = +kidT(el, 'OutlineLevel') || 0; if (lvl === 0 || kidT(el, 'IsNull') === '1') continue; const s = KP.d2n(kidT(el, 'Start')); const f = KP.d2n(kidT(el, 'Finish')); if (!isFinite(s)) continue;
      const ms = kidT(el, 'Milestone') === '1'; const m = /PT(\d+)H/.exec(kidT(el, 'Duration')); let dur = m ? Math.round(+m[1] / 8) : isFinite(f) ? KP.workBetween(s, f) : 1;
      const tk = KP.newTask(kidT(el, 'Name') || '?', s, ms ? 0 : Math.max(1, dur)); if (ms) tk.ms = true; KP.setProgress(tk, +kidT(el, 'PercentComplete') || 0); tk.notes = kidT(el, 'Notes'); const pr = +kidT(el, 'Priority'); tk.prio = pr >= 700 ? 'high' : pr && pr <= 300 ? 'low' : 'mid';
      while (stack.length && stack[stack.length - 1].lvl >= lvl) stack.pop(); if (stack.length) tk.parent = stack[stack.length - 1].tk.id; stack.push({ lvl, tk });
      byUid.set(kidT(el, 'UID'), tk); for (const pl of [...el.children].filter(c => c.localName === 'PredecessorLink')) deps.push([tk, kidT(pl, 'PredecessorUID')]); P.tasks.push(tk);
    }
    for (const [tk, u] of deps) { const p = byUid.get(u); if (p) tk.deps.push(p.id); }
    const A = kid(d.documentElement, 'Assignments'); for (const a of A ? [...A.children] : []) { const tk = byUid.get(kidT(a, 'TaskUID')); const p = res.get(kidT(a, 'ResourceUID')); if (tk && p && !tk.who.includes(p)) tk.who.push(p); }
    if (P.tasks.length) P.start = KP.n2d(Math.min(...P.tasks.map(x => KP.d2n(x.start)))); KP.schedule();
  } finally { KP.P = keep; }
  return P;
};

/* ============ GanttProject (.gan) ============ */
IO.toGan = () => {
  const C = KP.calc(); const num = new Map(KP.P.tasks.map((x, i) => [x.id, i + 1]));
  const rec = pid => KP.P.tasks.filter(x => (x.parent || '') === pid).map(x => { const c = C.get(x.id); const succ = KP.P.tasks.filter(y => (y.deps || []).includes(x.id)); return `<task id="${num.get(x.id)}" name="${xesc(x.name)}" color="${xesc(KP.colorOf(x))}" meeting="${c.dur === 0}" start="${KP.n2d(c.s)}" duration="${c.dur}" complete="${c.progress}" expand="${!x.collapsed}">${x.notes ? `<notes><![CDATA[${String(x.notes).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/]]>/g, ']]]]><![CDATA[>')}]]></notes>` : ''}${succ.map(y => `<depend id="${num.get(y.id)}" type="2" difference="0" hardness="Strong"/>`).join('')}${rec(x.id)}</task>`; }).join('');
  let a = 0; void a;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<project name="${xesc(KP.P.title)}" company="" webLink="" view-date="${xesc(KP.P.start)}" view-index="0" gantt-divider-location="300" resource-divider-location="300" version="3.2" locale="${xesc(KP.lang)}"><tasks empty-milestones="true">${rec('')}</tasks><resources>${KP.P.people.map((p, i) => `<resource id="${i}" name="${xesc(p.name)}" function="Default:0" contacts="" phone=""/>`).join('')}</resources><allocations>${KP.P.tasks.flatMap(x => (x.who || []).map(w => `<allocation task-id="${num.get(x.id)}" resource-id="${KP.P.people.findIndex(p => p.id === w)}" function="Default:0" responsible="true" load="100.0"/>`)).join('')}</allocations></project>\n`;
};
IO.fromGan = src => {
  const d = xml(src); const P = KP.newProject(); const keep = KP.P; KP.P = P;
  try {
    P.title = d.documentElement.getAttribute('name') || 'GanttProject'; const byId = new Map(); const succ = [];
    const rr = d.getElementsByTagName('resources')[0]; const res = new Map(); if (rr) [...rr.children].forEach((r, i) => { const p = { id: KP.uid('p'), name: r.getAttribute('name') || '?', color: KP.COLORS[i % KP.COLORS.length] }; P.people.push(p); res.set(r.getAttribute('id'), p.id); });
    const rec = (el, parent) => { for (const x of [...el.children].filter(c => c.localName === 'task')) { const s = KP.d2n(x.getAttribute('start')); const dur = +x.getAttribute('duration') || 0; const ms = x.getAttribute('meeting') === 'true' || dur === 0; const tk = KP.newTask(x.getAttribute('name') || '?', isFinite(s) ? s : KP.d2n(P.start), ms ? 0 : Math.max(1, dur)); if (ms) tk.ms = true; KP.setProgress(tk, +x.getAttribute('complete') || 0); const col = x.getAttribute('color'); if (col && /^#[0-9a-f]{6}$/i.test(col)) tk.color = col; const nt = [...x.children].find(c => c.localName === 'notes'); if (nt) tk.notes = nt.textContent.trim(); if (parent) tk.parent = parent.id; if (x.getAttribute('expand') === 'false') tk.collapsed = true; byId.set(x.getAttribute('id'), tk); P.tasks.push(tk); for (const dp of [...x.children].filter(c => c.localName === 'depend')) succ.push([tk, dp.getAttribute('id')]); rec(x, tk); } };
    const ts = d.getElementsByTagName('tasks')[0]; if (ts) rec(ts, null);
    for (const [pred, sid] of succ) { const s = byId.get(sid); if (s) s.deps.push(pred.id); }
    const al = d.getElementsByTagName('allocations')[0]; if (al) for (const a of [...al.children]) { const tk = byId.get(a.getAttribute('task-id')); const p = res.get(a.getAttribute('resource-id')); if (tk && p) tk.who.push(p); }
    for (const tk of P.tasks) if (KP.P.tasks.some(x => x.parent === tk.id)) { tk.ms = false; }
    if (P.tasks.length) P.start = KP.n2d(Math.min(...P.tasks.map(x => KP.d2n(x.start)))); KP.schedule();
  } finally { KP.P = keep; }
  return P;
};

/* ============ Trello (JSON) ============ */
IO.fromTrello = J => {
  const P = KP.newProject(); const keep = KP.P; KP.P = P;
  try {
    P.title = J.name || 'Trello'; const lists = (J.lists || []).filter(l => !l.closed).sort((a, b) => a.pos - b.pos);
    if (lists.length) { P.columns = lists.map((l, i) => ({ id: 'l' + l.id, name: l.name, color: KP.COLORS[i % KP.COLORS.length] })); const d = P.columns.find(c => /done|gotowe|zrobione|ukończone|zakończone/i.test(c.name)) || P.columns[P.columns.length - 1]; d.done = true; }
    const mem = new Map(); (J.members || []).forEach((m, i) => { const p = { id: KP.uid('p'), name: m.fullName || m.username || '?', color: KP.COLORS[i % KP.COLORS.length] }; P.people.push(p); mem.set(m.id, p.id); });
    const labels = new Map((J.labels || []).map(l => [l.id, l.name || l.color])); const checks = new Map(); (J.checklists || []).forEach(c => { if (!checks.has(c.idCard)) checks.set(c.idCard, []); checks.get(c.idCard).push(...(c.checkItems || []).sort((a, b) => a.pos - b.pos).map(i => ({ t: i.name, done: i.state === 'complete' }))); });
    const S0 = KP.d2n(P.start);
    (J.cards || []).filter(c => !c.closed).sort((a, b) => a.pos - b.pos).forEach((c, i) => {
      const due = c.due ? KP.d2n(c.due) : NaN; let s = c.start ? KP.d2n(c.start) : isFinite(due) ? KP.prevWork(due - 2) : S0 + i % 10;
      const dur = isFinite(due) ? Math.max(1, KP.workBetween(s, due)) : 2; const tk = KP.newTask(c.name, s, dur); tk.notes = c.desc || ''; tk.ord = i * 10;
      tk.who = (c.idMembers || []).map(m => mem.get(m)).filter(Boolean); tk.tags = [...new Set((c.idLabels || []).map(l => labels.get(l)).concat((c.labels || []).map(l => l.name || l.color)).filter(Boolean))]; tk.check = checks.get(c.id) || [];
      KP.setCol(tk, P.columns.some(x => x.id === 'l' + c.idList) ? 'l' + c.idList : P.columns[0].id); if (c.dueComplete) KP.setCol(tk, KP.doneCol().id);
      P.tasks.push(tk);
    });
  } finally { KP.P = keep; }
  return P;
};

/* ============ iCalendar ============ */
IO.toICS = () => {
  const C = KP.calc(); const fold = l => { const o = []; while (l.length > 73) { o.push(l.slice(0, 73)); l = ' ' + l.slice(73); } o.push(l); return o.join('\r\n'); }; const e = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n?|\n/g, '\\n').replace(/[\u0000-\u001f]/g, '');
  const d = n => KP.n2d(n).replace(/-/g, ''); const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = leafs().map(tk => { const c = C.get(tk.id); return ['BEGIN:VEVENT', `UID:${e(tk.id)}@kapiplanner`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d(c.s)}`, `DTEND;VALUE=DATE:${d(c.e + 1)}`, `SUMMARY:${e((c.dur === 0 ? '◆ ' : '') + tk.name)}`, `DESCRIPTION:${e(`${t('Postęp', 'Progress')}: ${c.progress}%. ${t('Status', 'Status')}: ${statusOf(tk)}.${whoOf(tk) ? ' ' + t('Osoby', 'People') + ': ' + whoOf(tk) + '.' : ''}${tk.notes ? '\n' + tk.notes : ''}`)}`, `CATEGORIES:${e(KP.P.title)}`, 'END:VEVENT'].map(fold).join('\r\n'); });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CappySoft.pl//KapiPlanner//PL', 'CALSCALE:GREGORIAN', fold(`X-WR-CALNAME:${e(KP.P.title)}`), ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
};

/* ============ Markdown i HTML ============ */
/** tekst w Markdown: bez znaczników HTML i przypadkowych odnośników */
const md = s => String(s == null ? '' : s).replace(/</g, '&lt;').replace(/\]\(/g, ']\\(').replace(/\s*[\r\n]+\s*/g, ' ');
IO.toMarkdown = () => {
  const s = KP.stats(); const R = IO.tableRows(); const L = [`# ${md(KP.P.title)}`, '', `${t('Termin', 'Dates')}: ${KP.fmtD(s.s)} – ${KP.fmtD(s.e)} (${s.days} ${t('dni roboczych', 'workdays')}) · ${t('postęp', 'progress')}: **${s.pct}%** · ${t('zadania', 'tasks')}: ${s.done}/${s.n}${s.late ? ` · ⚠️ ${t('po terminie', 'overdue')}: ${s.late}` : ''}`, '', `## ${t('Harmonogram', 'Schedule')}`, '', `| # | ${t('Zadanie', 'Task')} | Start | ${t('Koniec', 'End')} | ${t('Dni', 'Days')} | % | ${t('Osoby', 'People')} |`, '|---:|---|---|---|---:|---:|---|'];
  R.forEach(r => L.push(`| ${r.n} | ${'&nbsp;&nbsp;'.repeat(r.d)}${r.group ? '**' + md(r.name) + '**' : (r.ms ? '◆ ' : '') + md(r.name)} | ${KP.fmtD(r.s)} | ${KP.fmtD(r.e)} | ${r.dur} | ${r.p} | ${md(r.who)} |`));
  L.push('', `## Kanban`);
  for (const col of KP.P.columns) { const cards = leafs().filter(x => x.col === col.id); L.push('', `### ${md(col.name)} (${cards.length})`, ''); cards.forEach(x => { L.push(`- [${col.done ? 'x' : ' '}] ${md(x.name)}${whoOf(x) ? ` — ${md(whoOf(x))}` : ''}`); (x.check || []).forEach(c => L.push(`  - [${c.done ? 'x' : ' '}] ${md(c.t)}`)); }); }
  return L.join('\n') + '\n';
};
IO.toHtml = () => {
  const s = KP.stats(); const R = IO.tableRows();
  return `<!DOCTYPE html><html lang="${esc(KP.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(KP.P.title)}</title><style>body{margin:0;font-family:"Segoe UI",Arial,sans-serif;background:#fff7ed;color:#1e293b}header{padding:14px 20px;background:linear-gradient(100deg,#7c2d12,#ea580c 55%,#f59e0b);color:#fff}h1{margin:0;font-size:20px}main{padding:16px 20px}section{background:#fff;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.07);padding:14px 16px;margin-bottom:16px}.sc{overflow:auto}.sc svg{display:block}.stats{display:flex;gap:14px;flex-wrap:wrap}.stats div{background:#fff7ed;border-radius:10px;padding:8px 14px}.stats b{font-size:20px;display:block}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border-bottom:1px solid #e2e8f0;padding:6px 8px;text-align:left}th{background:#ffedd5}footer{text-align:center;color:#94a3b8;font-size:12px;padding:10px}</style></head><body><header><h1>📅 ${esc(KP.P.title)}</h1></header><main><section class="stats"><div><b>${s.pct}%</b>${t('postęp', 'progress')}</div><div><b>${s.done}/${s.n}</b>${t('zadania gotowe', 'tasks done')}</div><div><b>${KP.fmtD(s.e)}</b>${t('koniec projektu', 'project end')}</div><div><b>${s.late}</b>${t('po terminie', 'overdue')}</div></section><section><h2>Gantt</h2><div class="sc">${KP.gantt.svg({})}</div></section><section><h2>Kanban</h2><div class="sc">${IO.kanbanSVG({})}</div></section><section><h2>${t('Zadania', 'Tasks')}</h2><table><tr><th>#</th><th>${t('Zadanie', 'Task')}</th><th>Start</th><th>${t('Koniec', 'End')}</th><th>%</th><th>Status</th><th>${t('Osoby', 'People')}</th></tr>${R.map(r => `<tr><td>${r.n}</td><td style="padding-left:${8 + r.d * 16}px">${r.group ? '<b>' + esc(r.name) + '</b>' : esc(r.name)}</td><td>${KP.fmtD(r.s)}</td><td>${KP.fmtD(r.e)}</td><td>${r.p}%</td><td>${esc(r.status)}</td><td>${esc(r.who)}</td></tr>`).join('')}</table></section></main><footer>KapiPlanner · © 2026 <a href="https://cappysoft.pl">CappySoft.pl</a></footer></body></html>`;
};

/* ============ Word i PowerPoint ============ */
IO.toDocx = async (o = {}) => {
  const s = KP.stats(); const R = IO.tableRows(); const blocks = [{ k: 'h1', text: KP.P.title }, { k: 'p', text: `${t('Termin', 'Dates')}: ${KP.fmtD(s.s)} – ${KP.fmtD(s.e)} (${s.days} ${t('dni roboczych', 'workdays')}). ${t('Postęp', 'Progress')}: ${s.pct}%. ${t('Zadania gotowe', 'Tasks done')}: ${s.done}/${s.n}.${s.late ? ' ' + t('Po terminie', 'Overdue') + ': ' + s.late + '.' : ''}` }];
  for (const v of ['gantt', 'kanban']) { const c = await IO.canvas(v, { scale: 2, mono: o.mono }); blocks.push({ k: 'h2', text: v === 'gantt' ? t('Wykres Gantta', 'Gantt chart') : t('Tablica Kanban', 'Kanban board') }, { k: 'img', png: await O().pngBytes(c), w: c.width / 2, h: c.height / 2 }); }
  blocks.push({ k: 'pb' }, { k: 'h2', text: t('Lista zadań', 'Task list') }, { k: 'table', head: true, widths: [0.05, 0.35, 0.12, 0.12, 0.07, 0.07, 0.22], rows: [['#', t('Zadanie', 'Task'), 'Start', t('Koniec', 'End'), t('Dni', 'Days'), '%', t('Osoby', 'People')]].concat(R.map(r => [r.n, '  '.repeat(r.d) + (r.ms ? '◆ ' : '') + r.name, KP.fmtD(r.s), KP.fmtD(r.e), r.dur, r.p + '%', r.who])), fills: [null].concat(R.map(r => (r.group ? 'F1F5F9' : null))) });
  const withNotes = R.filter(r => r.notes || (r.tk.check || []).length); if (withNotes.length) { blocks.push({ k: 'h2', text: t('Notatki i listy kontrolne', 'Notes and checklists') }); for (const r of withNotes) { blocks.push({ k: 'h3', text: r.name }); if (r.notes) blocks.push({ k: 'p', text: r.notes }); (r.tk.check || []).forEach(c => blocks.push({ k: 'li', text: (c.done ? '☑ ' : '☐ ') + c.t, lvl: 0 })); } }
  return O().docx(KP.P.title, blocks);
};
IO.toPptx = async (o = {}) => {
  const slides = []; const s = KP.stats();
  for (const v of ['gantt', 'kanban']) { const c = await IO.canvas(v, { scale: 2, mono: o.mono }); slides.push({ title: (v === 'gantt' ? t('Harmonogram', 'Schedule') : 'Kanban') + ' – ' + KP.P.title, color: o.mono ? '#000' : '#ea580c', image: { png: await O().pngBytes(c), w: c.width / 2, h: c.height / 2 } }); }
  slides.push({ title: t('Podsumowanie', 'Summary'), color: '#ea580c', bullets: [{ text: `${t('Postęp', 'Progress')}: ${s.pct}%`, lvl: 0 }, { text: `${t('Zadania gotowe', 'Tasks done')}: ${s.done}/${s.n}`, lvl: 0 }, { text: `${t('Koniec projektu', 'Project end')}: ${KP.fmtD(s.e)}`, lvl: 0 }].concat(s.late ? [{ text: `${t('Po terminie', 'Overdue')}: ${s.late}`, lvl: 0 }] : []).concat(KP.P.columns.map(c => ({ text: `${c.name}: ${leafs().filter(x => x.col === c.id).length}`, lvl: 1 }))) });
  return O().pptx(KP.P.title, slides);
};

/* ============ lista formatów ============ */
IO.groups = () => ({ proj: t('Projekt', 'Project'), img: t('Obrazy', 'Images'), doc: t('Dokumenty', 'Documents'), data: t('Arkusze i dane', 'Spreadsheets & data'), apps: t('Inne programy', 'Other apps') });
IO.formats = () => {
  const nm = safeName(KP.P.title);
  const img = (ext, type, q) => async o => { for (const v of views(o)) { const c = await IO.canvas(v, o); const blob = type === 'bmp' ? O().bmp(c) : await O().blob(c, type, q ? o.quality : undefined); download(`${nm}-${v}.${ext}`, blob); } };
  return [
    { id: 'kpl', grp: 'proj', icon: '🦫', name: t('Projekt KapiPlanner', 'KapiPlanner project'), ext: KP.EXT, run: () => KP.app.save() },
    { id: 'png', grp: 'img', icon: '🖼️', name: 'PNG', ext: '.png', opts: ['view', 'scale', 'title'], run: img('png', 'image/png') },
    { id: 'jpg', grp: 'img', icon: '📷', name: 'JPG', ext: '.jpg', opts: ['view', 'scale', 'title', 'quality'], run: img('jpg', 'image/jpeg', true) },
    { id: 'svg', grp: 'img', icon: '✒️', name: t('SVG (wektor)', 'SVG (vector)'), ext: '.svg', opts: ['view', 'title'], run: o => views(o).forEach(v => download(`${nm}-${v}.svg`, IO.svgOf(v, { title: o.title ? KP.P.title : '' }), 'image/svg+xml')) },
    { id: 'pdf', grp: 'doc', icon: '📕', name: 'PDF', ext: '.pdf', opts: ['view', 'paper', 'orient', 'title', 'mono'], run: async o => { const cs = []; for (const v of views(o)) cs.push(await IO.canvas(v, Object.assign({}, o, { scale: 2, title: o.title ? KP.P.title : '' }))); download(`${nm}.pdf`, await O().pdf(cs, { paper: o.paper, orient: o.orient, title: KP.P.title })); } },
    { id: 'docx', grp: 'doc', icon: '📘', name: t('Word – raport', 'Word – report'), ext: '.docx', opts: ['mono'], run: async o => download(`${nm}.docx`, await IO.toDocx(o)) },
    { id: 'pptx', grp: 'doc', icon: '📙', name: t('PowerPoint – prezentacja', 'PowerPoint – slides'), ext: '.pptx', opts: ['mono'], run: async o => download(`${nm}.pptx`, await IO.toPptx(o)) },
    { id: 'html', grp: 'doc', icon: '🌍', name: t('Strona HTML – raport', 'HTML report'), ext: '.html', run: () => download(`${nm}.html`, IO.toHtml(), 'text/html') },
    { id: 'md', grp: 'doc', icon: '📝', name: 'Markdown', ext: '.md', text: IO.toMarkdown, run: () => download(`${nm}.md`, IO.toMarkdown(), 'text/markdown') },
    { id: 'xlsx', grp: 'data', icon: '📗', name: t('Excel (tabela + Gantt)', 'Excel (table + Gantt)'), ext: '.xlsx', run: () => download(`${nm}.xlsx`, IO.toXLSX()) },
    { id: 'csv', grp: 'data', icon: '🧾', name: 'CSV', ext: '.csv', text: IO.toCSV, run: () => download(`${nm}.csv`, IO.toCSV(), 'text/csv') },
    { id: 'ics', grp: 'data', icon: '📆', name: t('Kalendarz (iCalendar)', 'Calendar (iCalendar)'), ext: '.ics', text: IO.toICS, run: () => download(`${nm}.ics`, IO.toICS(), 'text/calendar') },
    { id: 'msp', grp: 'apps', icon: '📊', name: 'MS Project / ProjectLibre (XML)', ext: '.xml', text: IO.toMSP, run: () => download(`${nm}.xml`, IO.toMSP(), 'application/xml') },
    { id: 'gan', grp: 'apps', icon: '📈', name: 'GanttProject', ext: '.gan', text: IO.toGan, run: () => download(`${nm}.gan`, IO.toGan(), 'application/xml') },
  ];
};
IO.importFormats = () => [[KP.EXT, t('projekt KapiPlanner', 'KapiPlanner project')], ['.json', t('tablica Trello (Menu → Drukuj i eksportuj → JSON)', 'Trello board (Menu → Print & export → JSON)')], ['.xml', 'MS Project / ProjectLibre (MSPDI)'], ['.gan', 'GanttProject'], ['.csv', t('CSV (np. z Excela)', 'CSV (e.g. from Excel)')]];
IO.accept = [KP.EXT, '.kapiplanner', '.json', '.xml', '.gan', '.csv', '.txt'].join(',');
IO.openFile = async file => {
  const n = (file.name || '').toLowerCase();
  try {
    const txt = await readFileAs(file, 'text'); let P = null, kind = '';
    if (/\.csv$|\.txt$/.test(n)) { P = IO.fromCSV(txt); kind = 'CSV'; }
    else if (/\.gan$/.test(n) || /<project[\s>]/.test(txt) && /<tasks/.test(txt) && !/schemas\.microsoft\.com\/project/.test(txt)) { P = IO.fromGan(txt); kind = 'GanttProject'; }
    else if (/\.xml$/.test(n) || /schemas\.microsoft\.com\/project/.test(txt)) { P = IO.fromMSP(txt); kind = 'MS Project'; }
    else { const J = JSON.parse(txt); if (J.format === KP.FORMAT) return KP.app.loadProject(J, file.name); if (Array.isArray(J.lists) && Array.isArray(J.cards)) { P = IO.fromTrello(J); kind = 'Trello'; } }
    if (!P) throw new Error(t('Nie rozpoznano formatu pliku.', 'Unrecognised file format.'));
    if (!P.title || /^Import/.test(P.title)) P.title = file.name.replace(/\.[^.]+$/, '');
    KP.app.loadProject(P); KP.ui.toast('📥 ' + t('Zaimportowano', 'Imported') + ` (${kind}): ${P.tasks.length} ${t('zadań', 'tasks')}`);
  } catch (e) { console.error(e); KP.ui.toast('⛔ ' + (e.message || e), 'err'); }
};

/* ============ druk ============ */
IO.print = (o = {}) => {
  const V = views(o); const svgs = V.map(v => IO.svgOf(v, { mono: o.mono, title: '' }));
  const paper = { a4: [210, 297], a3: [297, 420], letter: [216, 279] }[o.paper || 'a4'] || [210, 297];
  const land = o.orient !== 'portrait'; const [PW, PH] = land ? [paper[1], paper[0]] : paper; const ink = o.mono ? '#000' : '#9a3412';
  const R = IO.tableRows(); const s = KP.stats();
  const table = o.table ? `<section class="tb"><h2>${t('Lista zadań', 'Task list')}</h2><table><tr><th>#</th><th>${t('Zadanie', 'Task')}</th><th>Start</th><th>${t('Koniec', 'End')}</th><th>${t('Dni', 'Days')}</th><th>%</th><th>Status</th><th>${t('Osoby', 'People')}</th></tr>${R.map(r => `<tr${r.group ? ' class="g"' : ''}><td>${r.n}</td><td style="padding-left:${2 + r.d * 4}mm">${r.ms ? '◆ ' : ''}${esc(r.name)}</td><td>${KP.fmtD(r.s)}</td><td>${KP.fmtD(r.e)}</td><td>${r.dur}</td><td>${r.p}%</td><td>${esc(r.status)}</td><td>${esc(r.who)}</td></tr>`).join('')}</table><footer>KapiPlanner · © 2026 CappySoft.pl</footer></section>` : '';
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  const d = f.contentDocument; d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(KP.P.title)}</title><style>@page{size:${PW}mm ${PH}mm;margin:9mm}html,body{margin:0}body{font-family:"Segoe UI",Arial,sans-serif;color:#000}section{width:${PW - 18}mm;height:${PH - 18}mm;display:flex;flex-direction:column;break-after:page;page-break-after:always;overflow:hidden}section.tb{height:auto;display:block;overflow:visible}section:last-child{break-after:auto;page-break-after:auto}h2{font-size:13pt;margin:0 0 1mm;color:${ink}}.sub{font-size:9pt;color:#333;margin-bottom:2mm}.d{flex:1;display:flex;align-items:flex-start;justify-content:center;min-height:0}.d svg{max-width:100%;max-height:100%;width:auto;height:auto}table{border-collapse:collapse;width:100%;font-size:9pt}th,td{border:0.2mm solid ${o.mono ? '#000' : '#cbd5e1'};padding:1mm 1.5mm;text-align:left}th{background:${o.mono ? '#fff' : '#ffedd5'}}tr.g td{font-weight:700}footer{font-size:7.5pt;color:#555;text-align:right;margin-top:2mm}</style></head><body>${V.map((v, i) => `<section>${o.title !== false ? `<h2>${esc(KP.P.title)} – ${v === 'gantt' ? t('harmonogram', 'schedule') : 'Kanban'}</h2><div class="sub">${KP.fmtD(s.s)} – ${KP.fmtD(s.e)} · ${t('postęp', 'progress')} ${s.pct}% · ${t('gotowe', 'done')} ${s.done}/${s.n}</div>` : ''}<div class="d">${svgs[i]}</div><footer>KapiPlanner · © 2026 CappySoft.pl</footer></section>`).join('')}${table}</body></html>`);
  d.close(); setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 400);
};
})();
