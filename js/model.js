/* CappyPlanner · model: daty i dni robocze, święta, zadania, zależności, harmonogram, ścieżka krytyczna, historia */
'use strict';
(function () {
const { t, uid, deep, plain, isObj, text, oneOf, safeId, color, uniqueIds } = KP;
KP.FORMAT = 'KapiPlanner'; KP.VERSION = 1; KP.EXT = '.CappyPlanner';

/* ---------- daty (numer dnia od 1970-01-01, UTC) ---------- */
const DAY = 86400000;
KP.d2n = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY) : NaN; };
KP.n2d = n => new Date(n * DAY).toISOString().slice(0, 10);
KP.dow = n => (new Date(n * DAY).getUTCDay() + 6) % 7; // 0 = poniedziałek
KP.todayN = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const MON = () => (KP.lang === 'en' ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru']);
const MONF = () => (KP.lang === 'en' ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] : ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień']);
const DOWS = () => (KP.lang === 'en' ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : ['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd']);
KP.MON = MON; KP.MONF = MONF; KP.DOWS = DOWS;
KP.ymd = n => { const d = new Date(n * DAY); return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()]; };
KP.fmtD = (n, long) => { if (!isFinite(n)) return '–'; const [y, m, d] = KP.ymd(n); return long ? `${d} ${MON()[m]} ${y}` : `${String(d).padStart(2, '0')}.${String(m + 1).padStart(2, '0')}.${y}`; };
KP.fmtShort = n => { const [, m, d] = KP.ymd(n); return `${d} ${MON()[m]}`; };

/* ---------- polskie święta ---------- */
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return Math.round(Date.UTC(y, mo - 1, da) / DAY); }
KP.plHolidays = y => {
  const e = easter(y); const D = (m, d) => KP.n2d(Math.round(Date.UTC(y, m - 1, d) / DAY));
  const L = [[D(1, 1), 'Nowy Rok'], [D(1, 6), 'Trzech Króli'], [KP.n2d(e), 'Wielkanoc'], [KP.n2d(e + 1), 'Poniedziałek Wielkanocny'], [D(5, 1), 'Święto Pracy'], [D(5, 3), 'Święto Konstytucji 3 Maja'], [KP.n2d(e + 49), 'Zielone Świątki'], [KP.n2d(e + 60), 'Boże Ciało'], [D(8, 15), 'Wniebowzięcie NMP'], [D(11, 1), 'Wszystkich Świętych'], [D(11, 11), 'Święto Niepodległości'], [D(12, 25), 'Boże Narodzenie'], [D(12, 26), 'Drugi dzień świąt']];
  if (y >= 2025) L.push([D(12, 24), 'Wigilia']);
  return L.map(([d, n]) => ({ d, n })).sort((a, b) => (a.d < b.d ? -1 : 1));
};

/* ---------- dni robocze ---------- */
let _hol = null, _holKey = '';
const holSet = () => { const k = (KP.P.holidays || []).map(h => h.d).join(); if (k !== _holKey) { _holKey = k; _hol = new Set((KP.P.holidays || []).map(h => KP.d2n(h.d))); } return _hol; };
KP.isWork = n => (KP.P.workdays || [0, 1, 2, 3, 4]).includes(KP.dow(n)) && !holSet().has(n);
KP.isHoliday = n => holSet().has(n);
KP.holidayName = n => { const h = (KP.P.holidays || []).find(x => KP.d2n(x.d) === n); return h ? h.n : ''; };
KP.nextWork = n => { let k = 0; while (!KP.isWork(n) && k++ < 400) n++; return n; };
KP.prevWork = n => { let k = 0; while (!KP.isWork(n) && k++ < 400) n--; return n; };
/** koniec zadania (ostatni dzień roboczy) dla startu i liczby dni roboczych */
KP.endOf = (s, dur) => { if (dur <= 0) return s; let n = KP.nextWork(s), k = 1; while (k < dur) { n++; if (KP.isWork(n)) k++; } return n; };
/** liczba dni roboczych w przedziale [a, b] */
KP.workBetween = (a, b) => { let k = 0; for (let n = a; n <= b; n++) if (KP.isWork(n)) k++; return k; };

/* ---------- projekt ---------- */
KP.COLORS = ['#2563eb', '#16a34a', '#ea580c', '#9333ea', '#db2777', '#0891b2', '#ca8a04', '#dc2626', '#475569', '#0d9488'];
KP.newProject = () => {
  const start = KP.nextMonday();
  return { format: KP.FORMAT, version: KP.VERSION, title: t('Nowy projekt', 'New project'), start: KP.n2d(start), workdays: [0, 1, 2, 3, 4], holidays: KP.plHolidays(KP.ymd(start)[0]).concat(KP.plHolidays(KP.ymd(start)[0] + 1)),
    columns: [{ id: 'c1', name: t('Do zrobienia', 'To do'), color: '#64748b' }, { id: 'c2', name: t('W toku', 'In progress'), color: '#2563eb' }, { id: 'c3', name: t('Do sprawdzenia', 'Review'), color: '#ca8a04' }, { id: 'c4', name: t('Gotowe', 'Done'), color: '#16a34a', done: true }],
    people: [], tasks: [], view: { tab: 'gantt', zoom: 'day', crit: false } };
};
KP.nextMonday = () => { const n = KP.todayN(); return n + ((7 - KP.dow(n)) % 7 || 0); };
KP.newTask = (name, start, dur = 3, extra = {}) => Object.assign({ id: uid('t'), name: name || t('Nowe zadanie', 'New task'), start: KP.n2d(start), dur, progress: 0, col: (KP.P && KP.P.columns[0] || {}).id || 'c1', who: [], deps: [], prio: 'mid', notes: '', tags: [], check: [] }, extra);
KP.task = id => KP.P.tasks.find(x => x.id === id) || null;
KP.person = id => KP.P.people.find(x => x.id === id) || null;
KP.col = id => KP.P.columns.find(x => x.id === id) || KP.P.columns[0];
KP.doneCol = () => KP.P.columns.find(c => c.done) || KP.P.columns[KP.P.columns.length - 1];
KP.children = id => KP.P.tasks.filter(x => x.parent === id);
KP.isGroup = tk => KP.P.tasks.some(x => x.parent === tk.id);
KP.depth = tk => { let d = 0, p = tk.parent, k = 0; while (p && k++ < 50) { d++; const q = KP.task(p); p = q && q.parent; } return d; };

/** wyliczone wartości: s, e (numery dni), dur, progress (dla grup – z podzadań) */
KP.calc = () => {
  const C = new Map(); const T = KP.P.tasks;
  for (const tk of T) { const s = KP.nextWork(KP.d2n(tk.start)); C.set(tk.id, { s, e: tk.ms ? s : KP.endOf(s, Math.max(1, tk.dur | 0)), dur: tk.ms ? 0 : Math.max(1, tk.dur | 0), progress: +tk.progress || 0, group: false }); }
  const order = [...T].sort((a, b) => KP.depth(b) - KP.depth(a));
  for (const tk of order) { const ch = T.filter(x => x.parent === tk.id); if (!ch.length) continue; const cs = ch.map(x => C.get(x.id)); const c = C.get(tk.id); c.group = true; c.s = Math.min(...cs.map(x => x.s)); c.e = Math.max(...cs.map(x => x.e)); c.dur = KP.workBetween(c.s, c.e); const w = cs.reduce((a, x) => a + Math.max(1, x.dur), 0); c.progress = Math.round(cs.reduce((a, x) => a + x.progress * Math.max(1, x.dur), 0) / w); }
  return C;
};
/** widoczna kolejność wierszy (drzewo, zwinięte grupy ukrywają podzadania) */
KP.rows = (all) => {
  const out = []; const T = KP.P.tasks; const byP = new Map(); for (const tk of T) { const k = tk.parent && KP.task(tk.parent) ? tk.parent : ''; if (!byP.has(k)) byP.set(k, []); byP.get(k).push(tk); }
  const rec = (pid, d) => { for (const tk of byP.get(pid) || []) { out.push({ tk, d }); if (!tk.collapsed || all) rec(tk.id, d + 1); } };
  rec('', 0); return out;
};
/** przesuwa następniki tak, by zaczynały się po końcu poprzedników (zależność koniec–początek) */
KP.schedule = () => {
  for (let it = 0; it < 30; it++) {
    const C = KP.calc(); let changed = false;
    for (const tk of KP.P.tasks) {
      if (!tk.deps || !tk.deps.length || KP.isGroup(tk)) continue;
      let min = -Infinity; for (const d of tk.deps) { const c = C.get(d); if (c) min = Math.max(min, c.e + 1); }
      if (min === -Infinity) continue; min = KP.nextWork(min); const s = KP.d2n(tk.start);
      if (KP.nextWork(s) < min) { tk.start = KP.n2d(min); changed = true; }
    }
    if (!changed) break;
  }
};
KP.wouldCycle = (from, to) => { // czy dodanie from → to (to zależy od from) tworzy cykl
  if (from === to) return true; const seen = new Set(); const st = [from];
  while (st.length) { const x = st.pop(); if (x === to) return true; if (seen.has(x)) continue; seen.add(x); const tk = KP.task(x); if (tk) st.push(...(tk.deps || [])); }
  return false;
};
/** ścieżka krytyczna: zadania bez zapasu (w dniach roboczych) */
KP.critical = () => {
  const C = KP.calc(); const T = KP.P.tasks.filter(x => !KP.isGroup(x)); if (!T.length) return new Set();
  const end = Math.max(...T.map(x => C.get(x.id).e)); const succ = new Map(T.map(x => [x.id, []]));
  for (const x of T) for (const d of x.deps || []) if (succ.has(d)) succ.get(d).push(x.id);
  const back = (n, dur) => { let k = 1; n = KP.prevWork(n); while (k < dur) { n--; if (KP.isWork(n)) k++; } return n; };
  const LF = new Map(); const order = [...T].sort((a, b) => C.get(b.id).e - C.get(a.id).e || C.get(b.id).s - C.get(a.id).s);
  for (const x of order) { let lf = KP.prevWork(end); for (const s of succ.get(x.id)) { const c = C.get(s); const ls = back(LF.get(s), Math.max(1, c.dur)); lf = Math.min(lf, KP.prevWork(ls - 1)); } LF.set(x.id, lf); }
  const out = new Set(); for (const x of T) { const c = C.get(x.id); if (LF.get(x.id) <= c.e) out.add(x.id); }
  return out;
};
KP.stats = () => {
  const C = KP.calc(); const T = KP.P.tasks.filter(x => !KP.isGroup(x)); const today = KP.todayN(); const done = KP.doneCol();
  const isDone = x => x.col === done.id || x.progress >= 100;
  const late = T.filter(x => !isDone(x) && C.get(x.id).e < today).length;
  const s = T.length ? Math.min(...T.map(x => C.get(x.id).s)) : KP.d2n(KP.P.start), e = T.length ? Math.max(...T.map(x => C.get(x.id).e)) : s;
  const w = T.reduce((a, x) => a + Math.max(1, C.get(x.id).dur), 0) || 1;
  return { n: T.length, done: T.filter(isDone).length, late, s, e, days: KP.workBetween(s, e), pct: Math.round(T.reduce((a, x) => a + (isDone(x) ? 100 : x.progress) * Math.max(1, C.get(x.id).dur), 0) / w) };
};
/** synchronizacja kolumny Kanban i postępu */
KP.setCol = (tk, colId) => { const c = KP.col(colId); const first = KP.P.columns[0]; tk.col = c.id; if (c.done) tk.progress = 100; else if (c === first) tk.progress = 0; else if (tk.progress >= 100) tk.progress = 50; };
KP.setProgress = (tk, v) => { tk.progress = Math.max(0, Math.min(100, Math.round(v))); const d = KP.doneCol(); const first = KP.P.columns[0]; if (tk.progress >= 100) tk.col = d.id; else if (tk.col === d.id) tk.col = (KP.P.columns[1] || first).id; else if (tk.progress > 0 && tk.col === first.id && KP.P.columns.length > 2) tk.col = KP.P.columns[1].id; };

/* ---------- normalizacja ---------- */
const day = s => { const n = KP.d2n(text(s)); return isFinite(n) ? KP.n2d(n) : ''; };
const refs = v => (Array.isArray(v) ? v.map(safeId).filter(Boolean) : []);
const flags = (x, ...keys) => { for (const k of keys) if (k in x) x[k] = !!x[k]; };
/** czyszczenie pojedynczych elementów projektu: z pliku i z każdej zmiany od współpracujących osób; null = nie da się użyć */
const CL = KP.clean = {
  t: v => {
    const x = plain(v); if (!isObj(x)) return null; x.id = safeId(x.id); x.start = day(x.start); if (!x.id || !x.start) return null;
    x.name = text(x.name); flags(x, 'ms', 'collapsed', 'ckSync'); x.dur = Math.min(9999, Math.max(x.ms ? 0 : 1, x.dur | 0)); x.progress = Math.max(0, Math.min(100, +x.progress || 0));
    x.deps = refs(x.deps); x.who = refs(x.who); x.col = safeId(x.col); if ('parent' in x && !(x.parent = safeId(x.parent))) delete x.parent;
    x.prio = oneOf(x.prio, ['low', 'mid', 'high'], 'mid'); x.notes = text(x.notes); x.tags = Array.isArray(x.tags) ? x.tags.map(g => text(g)).filter(Boolean) : [];
    x.check = Array.isArray(x.check) ? x.check.filter(isObj).map(c => Object.assign(c, { t: text(c.t), done: !!c.done })) : [];
    if ('ord' in x && typeof x.ord !== 'number') delete x.ord; if ('color' in x && !color(x.color)) delete x.color;
    if ('ed' in x) { if (isObj(x.ed)) x.ed = { n: text(x.ed.n), c: color(x.ed.c), at: text(x.ed.at) }; else delete x.ed; }
    return x;
  },
  p: v => { const x = plain(v); if (!isObj(x) || !(x.id = safeId(x.id))) return null; x.name = text(x.name); x.color = color(x.color, '#475569'); return x; },
  c: v => { const x = plain(v); if (!isObj(x) || !(x.id = safeId(x.id))) return null; x.name = text(x.name); x.color = color(x.color, '#64748b'); flags(x, 'done'); if ('wip' in x && !((x.wip = x.wip | 0) > 0)) delete x.wip; return x; },
  k: v => { const x = plain(v); if (!isObj(x) || !(x.id = safeId(x.id))) return null; x.task = safeId(x.task); for (const f of ['who', 'by', 'at', 'text']) x[f] = text(x[f]); x.c = color(x.c); return x; },
  /** ustawienia projektu; niepoprawne pola pomijamy */
  m: v => {
    const o = isObj(v) ? v : {}, r = {}; if ('title' in o && typeof o.title !== 'object') r.title = text(o.title); if (day(o.start)) r.start = day(o.start);
    if (Array.isArray(o.workdays)) { const w = [...new Set(o.workdays.filter(n => Number.isInteger(n) && n >= 0 && n <= 6))]; if (w.length) r.workdays = w; }
    if (Array.isArray(o.holidays)) r.holidays = plain(o.holidays).filter(h => isObj(h) && day(h.d)).map(h => Object.assign(h, { d: day(h.d), n: text(h.n) }));
    return r;
  },
};
const items = (L, f) => uniqueIds((Array.isArray(L) ? L : []).map(f).filter(Boolean));
KP.normalize = P => {
  if (!P || P.format !== KP.FORMAT || !Array.isArray(P.tasks)) throw new Error(t('To nie jest plik CappyPlanner.', 'This is not a CappyPlanner file.'));
  const d = KP.newProject(); const keep = { title: d.title, start: d.start, workdays: d.workdays, holidays: d.holidays }, own = d.columns; const src = plain(P);
  P = Object.assign(d, src, keep, CL.m(src), { format: KP.FORMAT, version: +src.version || KP.VERSION });
  const v = isObj(src.view) ? src.view : {}; v.tab = oneOf(v.tab, ['gantt', 'kanban', 'cal'], 'gantt'); v.zoom = oneOf(v.zoom, ['day', 'week', 'month'], 'day'); v.crit = !!v.crit; flags(v, 'narrow');
  if (!(Array.isArray(v.cal) && Number.isInteger(v.cal[0]) && Math.abs(v.cal[0]) < 1e4 && oneOf(v.cal[1], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], -1) >= 0)) delete v.cal; P.view = v;
  if ('room' in P && !/^[\w-]{1,64}$/.test(text(P.room))) delete P.room;
  P.columns = items(P.columns, CL.c); if (!P.columns.length) P.columns = own; P.people = items(P.people, CL.p); P.tasks = items(P.tasks, CL.t); P.comments = items(P.comments, CL.k);
  const ids = new Set(P.tasks.map(x => x.id)); const cols = new Set(P.columns.map(c => c.id)); const ppl = new Set(P.people.map(x => x.id));
  for (const x of P.tasks) { x.deps = x.deps.filter(i => ids.has(i) && i !== x.id); x.who = x.who.filter(i => ppl.has(i)); if (!cols.has(x.col)) x.col = P.columns[0].id; if (x.parent && !ids.has(x.parent)) delete x.parent; }
  P.comments = P.comments.filter(c => ids.has(c.task));
  return P;
};

/* ---------- historia ---------- */
KP.hist = { undo: [], redo: [] };
const snap = () => JSON.stringify(Object.assign({}, KP.P, { view: null }));
KP.pushHist = () => { KP.hist.undo.push(snap()); if (KP.hist.undo.length > 120) KP.hist.undo.shift(); KP.hist.redo = []; };
KP.clearHist = () => { KP.hist.undo = []; KP.hist.redo = []; };
const restore = s => { const v = KP.P.view; KP.P = KP.normalize(JSON.parse(s)); KP.P.view = v; };
KP.undo = () => { if (!KP.hist.undo.length) return false; KP.hist.redo.push(snap()); restore(KP.hist.undo.pop()); return true; };
KP.redo = () => { if (!KP.hist.redo.length) return false; KP.hist.undo.push(snap()); restore(KP.hist.redo.pop()); return true; };
let lastKey = '', lastAt = 0;
KP.change = (fn, o = {}) => { const now = Date.now(); if (!(o.merge && o.merge === lastKey && now - lastAt < 1500)) KP.pushHist(); lastKey = o.merge || ''; lastAt = now; fn(); if (!o.noSchedule) KP.schedule(); KP.dirty(); KP.render(); };
KP.dirty = () => { KP.collab && KP.collab.scan(); KP.app && KP.app.autosave(); };
KP.deep = deep;
})();
