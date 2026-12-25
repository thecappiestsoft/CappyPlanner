/* CappyPlanner · interfejs: pasek, menu, panel zadania i projektu, okna (start, eksport, druk, pomoc), klawiatura */
'use strict';
(function () {
const { t, esc, $, $$, color: col } = KP;
const UI = KP.ui = {};
const V = () => KP.views;

/* ---------- preferencje ---------- */
KP.prefs = (() => { try { return KP.cleanPrefs(JSON.parse(localStorage.getItem('kapiplanner.prefs'))); } catch (e) { return {}; } })();
KP.savePrefs = () => { try { localStorage.setItem('kapiplanner.prefs', JSON.stringify(KP.prefs)); } catch (e) { } };

/* ---------- powiadomienia, menu, okna ---------- */
UI.toast = (msg, kind = '') => { const box = $('#toasts'); const d = document.createElement('div'); d.className = 'toast ' + kind; d.textContent = msg; box.appendChild(d); setTimeout(() => d.classList.add('out'), kind === 'err' ? 5200 : 2800); setTimeout(() => d.remove(), kind === 'err' ? 5700 : 3300); };
UI.copy = txt => { navigator.clipboard.writeText(txt).then(() => UI.toast('📋 ' + t('Skopiowano', 'Copied'))).catch(() => UI.toast('⛔ ' + t('Nie udało się skopiować', 'Copy failed'), 'err')); };
UI.closeMenus = () => { $$('.menu').forEach(m => m.remove()); $$('.tb-menu.open').forEach(b => b.classList.remove('open')); };
UI.menuAt = (x, y, items) => {
  UI.closeMenus(); const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<div class="m-sep"></div>' : it.head ? `<div class="m-head">${esc(it.head)}</div>` : `<button class="m-it${it.danger ? ' danger' : ''}" data-i="${i}" role="menuitem"${it.disabled ? ' disabled' : ''}><span class="m-ic">${it.icon || ''}</span><span class="m-l">${esc(it.label)}</span>${it.key ? `<span class="m-k">${esc(it.key)}</span>` : ''}</button>`).join('');
  document.body.appendChild(m); const r = m.getBoundingClientRect(); m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 6)) + 'px'; m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 6)) + 'px';
  m.addEventListener('click', ev => { const b = ev.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i]; UI.closeMenus(); if (it && it.on) it.on(); });
};
document.addEventListener('pointerdown', ev => { if (!ev.target.closest('.menu') && !ev.target.closest('.tb-menu') && !ev.target.closest('[data-menu-btn]') && !ev.target.closest('[data-colmenu]')) UI.closeMenus(); }, true);
UI.modal = (html, cls = '') => { UI.closeModal(); const w = document.createElement('div'); w.className = 'modal-wrap'; w.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(w); w.addEventListener('pointerdown', ev => { if (ev.target === w && !cls.includes('sticky')) UI.closeModal(); }); w.addEventListener('click', ev => { if (ev.target.closest('[data-close]')) UI.closeModal(); }); return w.querySelector('.modal'); };
UI.closeModal = () => { $$('.modal-wrap').forEach(m => m.remove()); };
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('.modal-wrap') && !$('.modal.sticky')) { UI.closeModal(); ev.stopPropagation(); } }, true);
UI.ask = (title, val, cb, multi) => { const m = UI.modal(`<div class="mh">${esc(title)}</div><div class="mb">${multi ? `<textarea class="big" rows="6">${esc(val)}</textarea>` : `<input class="big" value="${esc(val)}">`}</div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-ok>OK</button></div>`, 'small'); const i = m.querySelector('input,textarea'); i.focus(); i.select && i.select(); const ok = () => { const v = i.value; UI.closeModal(); cb(v); }; m.querySelector('[data-ok]').onclick = ok; i.addEventListener('keydown', e => { if (e.key === 'Enter' && (!multi || e.ctrlKey)) { e.preventDefault(); ok(); } }); };
UI.confirm = (title, msg, cb, okLbl) => { const m = UI.modal(`<div class="mh">${esc(title)}</div><div class="mb"><p>${msg}</p></div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri danger" data-ok>${esc(okLbl || 'OK')}</button></div>`, 'small'); m.querySelector('[data-ok]').onclick = () => { UI.closeModal(); cb(); }; };

/* ---------- operacje na zadaniach ---------- */
const sel = () => KP.task(V().sel);
UI.addTask = (o = {}) => {
  const cur = sel(); const C = KP.calc(); let start, parent = o.parent;
  if (o.col) start = KP.todayN();
  else if (cur) { const c = C.get(cur.id); if (KP.isGroup(cur) && parent === undefined) { parent = cur.id; start = c.s; } else { if (parent === undefined) parent = cur.parent; start = KP.nextWork(c.e + 1); } }
  else { const st = KP.stats(); start = KP.P.tasks.length ? KP.nextWork(st.e + 1) : KP.nextWork(Math.max(KP.d2n(KP.P.start), KP.todayN())); }
  const tk = KP.newTask(o.name || t('Nowe zadanie', 'New task'), KP.nextWork(start), o.dur || 3);
  if (o.ms) { tk.ms = true; tk.dur = 0; tk.name = o.name || t('Kamień milowy', 'Milestone'); }
  if (parent) tk.parent = parent; if (o.col) { KP.setCol(tk, o.col); const L = KP.P.tasks.filter(x => x.col === o.col); tk.ord = (Math.max(0, ...L.map(x => x.ord || 0)) || L.length * 10) + 10; }
  KP.change(() => { const i = cur ? KP.P.tasks.indexOf(cur) : -1; const after = i >= 0 && !(KP.isGroup(cur) && parent === cur.id) ? lastDesc(cur) : (parent ? lastDesc(KP.task(parent)) : -1); if (after >= 0) KP.P.tasks.splice(after + 1, 0, tk); else KP.P.tasks.push(tk); if (parent) { const p = KP.task(parent); if (p.collapsed) p.collapsed = false; } });
  V().select(tk.id); setTimeout(() => UI.focusName(true), 30); return tk;
};
const lastDesc = tk => { let i = KP.P.tasks.indexOf(tk); const ids = new Set([tk.id]); for (let k = i + 1; k < KP.P.tasks.length; k++) { const x = KP.P.tasks[k]; if (x.parent && ids.has(x.parent)) { ids.add(x.id); i = k; } } return i; };
UI.delTask = (id = V().sel) => {
  const tk = KP.task(id); if (!tk) return; const ids = new Set([id]); let ch = true; while (ch) { ch = false; for (const x of KP.P.tasks) if (x.parent && ids.has(x.parent) && !ids.has(x.id)) { ids.add(x.id); ch = true; } }
  const rows = KP.rows(); const i = rows.findIndex(r => r.tk.id === id); const next = rows.slice(i + 1).find(r => !ids.has(r.tk.id)) || rows.slice(0, i).reverse().find(r => !ids.has(r.tk.id));
  KP.change(() => { KP.P.tasks = KP.P.tasks.filter(x => !ids.has(x.id)); KP.P.tasks.forEach(x => { x.deps = (x.deps || []).filter(d => !ids.has(d)); }); });
  V().select(next ? next.tk.id : null, true); UI.toast('🗑 ' + (ids.size > 1 ? t(`Usunięto ${ids.size} zadań`, `Deleted ${ids.size} tasks`) : t('Usunięto zadanie', 'Task deleted')) + ' · Ctrl+Z ' + t('cofa', 'undoes'));
};
UI.dupTask = () => { const tk = sel(); if (!tk || KP.isGroup(tk)) return; const n = KP.deep(tk); n.id = KP.uid('t'); n.name = tk.name + ' (2)'; n.ord = (tk.ord || 0) + 1; KP.change(() => KP.P.tasks.splice(KP.P.tasks.indexOf(tk) + 1, 0, n)); V().select(n.id); };
/** wcięcie: zadanie staje się podzadaniem poprzedniego (które staje się grupą) */
UI.indent = () => { const tk = sel(); if (!tk) return; const rows = KP.rows(); const i = rows.findIndex(r => r.tk.id === tk.id); const d = rows[i] ? rows[i].d : 0; let p = null; for (let k = i - 1; k >= 0; k--) { if (rows[k].d === d) { p = rows[k].tk; break; } if (rows[k].d < d) break; } if (!p) { UI.toast('ℹ️ ' + t('Nad zadaniem musi być inne zadanie na tym samym poziomie.', 'There must be a task on the same level above.')); return; } if ((tk.deps || []).includes(p.id) || (p.deps || []).includes(tk.id)) { KP.change(() => { tk.deps = (tk.deps || []).filter(x => x !== p.id); p.deps = (p.deps || []).filter(x => x !== tk.id); }); } KP.change(() => { if (!KP.isGroup(p)) { /* zwykłe zadanie zamienia się w grupę – zależności przechodzą na podzadanie */ p.collapsed = false; } tk.parent = p.id; p.collapsed = false; KP.P.tasks.forEach(x => { if (x.deps && x.deps.includes(p.id) && x !== tk) x.deps = x.deps.map(d2 => (d2 === p.id ? tk.id : d2)); }); if (p.deps && p.deps.length) { tk.deps = [...new Set([...(tk.deps || []), ...p.deps])]; p.deps = []; } }); V().select(tk.id, true); };
UI.outdent = () => { const tk = sel(); if (!tk || !tk.parent) return; const p = KP.task(tk.parent); KP.change(() => { tk.parent = p.parent; if (!tk.parent) delete tk.parent; const arr = KP.P.tasks; arr.splice(arr.indexOf(tk), 1); arr.splice(lastDesc(p) + 1, 0, tk); }); V().select(tk.id, true); };
UI.moveTask = dir => { const tk = sel(); if (!tk) return; const sib = KP.P.tasks.filter(x => (x.parent || '') === (tk.parent || '')); const i = sib.indexOf(tk); const o = sib[i + dir]; if (!o) return; KP.change(() => { const arr = KP.P.tasks; const blockOf = x => { const s = arr.indexOf(x), e = lastDesc(x); return arr.slice(s, e + 1); }; const a = blockOf(tk); arr.splice(arr.indexOf(tk), a.length); const j = dir < 0 ? arr.indexOf(o) : lastDesc(o) + 1; arr.splice(j, 0, ...a); }, { noSchedule: true }); V().select(tk.id); };
UI.renameInline = (id, el) => {
  const tk = KP.task(id); if (!tk) return; if (!el || !el.isConnected) el = $(`.g-row[data-id="${CSS.escape(id)}"] .gname, .kb-card[data-id="${CSS.escape(id)}"] .kb-t`); if (!el) return UI.focusName(true); const r = el.getBoundingClientRect(); const i = document.createElement('input'); i.className = 'inl-ed'; i.value = tk.name;
  Object.assign(i.style, { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: Math.max(160, r.width + 30) + 'px', height: r.height + 8 + 'px' }); document.body.appendChild(i); i.focus(); i.select();
  let done = false; const fin = ok => { if (done) return; done = true; const v = i.value.trim(); i.remove(); if (ok && v && v !== tk.name) KP.change(() => { tk.name = v; }, { noSchedule: true }); };
  i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); }); i.addEventListener('blur', () => fin(true));
};
UI.focusName = (select) => { const i = $('#insp [data-f="name"]'); if (i) { i.focus(); if (select) i.select(); } };

/* ---------- menu kolumny Kanban ---------- */
UI.colMenu = (id, x, y) => {
  const c = KP.col(id); const L = KP.P.columns; const i = L.indexOf(c);
  UI.menuAt(x, y, [{ head: c.name }, { icon: '✏️', label: t('Zmień nazwę…', 'Rename…'), on: () => UI.ask(t('Nazwa kolumny', 'Column name'), c.name, v => v.trim() && KP.change(() => { c.name = v.trim(); }, { noSchedule: true })) },
    { icon: '🎨', label: t('Zmień kolor', 'Change colour'), on: () => { const k = (KP.COLORS.indexOf(c.color) + 1) % KP.COLORS.length; KP.change(() => { c.color = KP.COLORS[k]; }, { noSchedule: true }); } },
    { icon: '🚦', label: t('Limit kart (WIP)…', 'Card limit (WIP)…'), on: () => UI.ask(t('Ile kart może być naraz w tej kolumnie? (0 = bez limitu)', 'How many cards at once in this column? (0 = no limit)'), String(c.wip || 0), v => KP.change(() => { const n = Math.max(0, parseInt(v, 10) || 0); if (n) c.wip = n; else delete c.wip; }, { noSchedule: true })) },
    { icon: c.done ? '✅' : '⬜', label: t('Kolumna „gotowe” (100%)', '“Done” column (100%)'), on: () => KP.change(() => { L.forEach(x => { delete x.done; }); c.done = true; KP.P.tasks.filter(x => x.col === c.id).forEach(x => { x.progress = 100; }); }, { noSchedule: true }) },
    '-', { icon: '◀', label: t('Przesuń w lewo', 'Move left'), disabled: i === 0, on: () => KP.change(() => { L.splice(i, 1); L.splice(i - 1, 0, c); }, { noSchedule: true }) }, { icon: '▶', label: t('Przesuń w prawo', 'Move right'), disabled: i === L.length - 1, on: () => KP.change(() => { L.splice(i, 1); L.splice(i + 1, 0, c); }, { noSchedule: true }) },
    '-', { icon: '🗑', label: t('Usuń kolumnę', 'Delete column'), danger: true, disabled: L.length < 2, on: () => { const n = KP.P.tasks.filter(x => x.col === c.id).length; const go = () => KP.change(() => { L.splice(i, 1); const to = L[Math.max(0, i - 1)]; if (c.done && !L.some(x => x.done)) L[L.length - 1].done = true; KP.P.tasks.filter(x => x.col === c.id).forEach(x => KP.setCol(x, to.id)); }, { noSchedule: true }); if (n) UI.confirm(t('Usunąć kolumnę?', 'Delete column?'), t(`${n} kart(y) przejdzie do sąsiedniej kolumny.`, `${n} card(s) will move to the neighbouring column.`), go, t('Usuń', 'Delete')); else go(); } }]);
};

/* ---------- górny pasek i menu ---------- */
UI.renderTop = () => {
  const v = KP.P.view; $('#title').value = KP.P.title; $('#title').style.width = Math.max(140, Math.min(300, KP.measure(KP.P.title, 15, true) + 30)) + 'px'; $('#langBtn').textContent = KP.lang.toUpperCase();
  $$('[data-l]').forEach(el => { const [pl, en] = el.dataset.l.split('|'); if (el.dataset.lt === 'title') el.title = t(pl, en); else if (el.dataset.lt === 'ph') el.placeholder = t(pl, en); else el.textContent = t(pl, en); });
  $('#undoBtn').disabled = !KP.hist.undo.length; $('#redoBtn').disabled = !KP.hist.redo.length; document.title = `${KP.P.title} – CappyPlanner`;
  $$('#zoomSeg button').forEach(b => b.classList.toggle('on', b.dataset.zoom === (v.zoom || 'day'))); $('#zoomSeg').style.display = v.tab === 'gantt' ? '' : 'none';
  $('#critBtn').classList.toggle('on', !!v.crit); $('#critBtn').style.display = v.tab === 'gantt' ? '' : 'none';
  const me = KP.me(); $('#meBtn').innerHTML = me.name ? `<span class="av" style="background:${col(me.color, '#475569')}">${esc(KP.initials(me.name))}</span><span class="me-n">${esc(me.name)}</span>` : `🙂 <span class="me-n">${t('Kim jesteś?', 'Who are you?')}</span>`;
  const mp = KP.myPerson(); $('#mineBtn').classList.toggle('on', !!mp && V().filter.who === mp.id);
  const who = $('#fWho'); who.innerHTML = `<option value="">👥 ${t('wszyscy', 'everyone')}</option>` + KP.P.people.map(p => `<option value="${esc(p.id)}"${V().filter.who === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join(''); if (!KP.person(V().filter.who)) V().filter.who = '';
};
UI.undo = () => { if (KP.undo()) { KP.render(); KP.dirty(); } };
UI.redo = () => { if (KP.redo()) { KP.render(); KP.dirty(); } };
UI.setTab = tab => { KP.P.view.tab = tab; KP.render(); KP.app.saveView(); };
UI.setZoom = z => { KP.P.view.zoom = z; KP.render(); if (V().sel) V().reveal(V().sel); KP.app.saveView(); };
const MENUS = {
  file: () => [{ icon: '🆕', label: t('Nowy projekt…', 'New project…'), on: () => UI.start() }, { icon: '📂', label: t('Otwórz / importuj…', 'Open / import…'), key: 'Ctrl+O', on: () => KP.app.open() }, { icon: '💾', label: t('Zapisz', 'Save'), key: 'Ctrl+S', on: () => KP.app.save() }, { icon: '📑', label: t('Zapisz jako…', 'Save as…'), key: 'Ctrl+Shift+S', on: () => KP.app.save(true) }, '-',
    { icon: '👥', label: t('Wspólna praca na żywo…', 'Work together live…'), on: () => UI.collabDlg() }, { icon: '🙂', label: t('Kim jestem…', 'Who am I…'), on: () => UI.meDlg() }, '-', { icon: '📤', label: t('Eksportuj…', 'Export…'), key: 'Ctrl+E', on: () => UI.exportDlg() }, { icon: '🖨️', label: t('Drukuj…', 'Print…'), key: 'Ctrl+P', on: () => UI.printDlg() }],
  edit: () => [{ icon: '↶', label: t('Cofnij', 'Undo'), key: 'Ctrl+Z', on: UI.undo }, { icon: '↷', label: t('Ponów', 'Redo'), key: 'Ctrl+Y', on: UI.redo }, '-', { icon: '＋', label: t('Nowe zadanie', 'New task'), key: 'Enter', on: () => UI.addTask() }, { icon: '◆', label: t('Nowy kamień milowy', 'New milestone'), key: 'M', on: () => UI.addTask({ ms: true }) }, { icon: '📁', label: t('Nowa grupa zadań', 'New task group'), on: addGroup }, '-',
    { icon: '⧉', label: t('Duplikuj zadanie', 'Duplicate task'), key: 'Ctrl+D', on: UI.dupTask, disabled: !sel() }, { icon: '→', label: t('Zrób podzadaniem (wcięcie)', 'Make subtask (indent)'), key: 'Tab', on: UI.indent, disabled: !sel() }, { icon: '←', label: t('Wyciągnij z grupy', 'Move out of group'), key: 'Shift+Tab', on: UI.outdent, disabled: !sel() || !sel().parent }, { icon: '⬆', label: t('Przesuń wyżej', 'Move up'), key: 'Alt+↑', on: () => UI.moveTask(-1), disabled: !sel() }, { icon: '⬇', label: t('Przesuń niżej', 'Move down'), key: 'Alt+↓', on: () => UI.moveTask(1), disabled: !sel() }, '-', { icon: '🗑', label: t('Usuń zadanie', 'Delete task'), key: 'Del', danger: true, on: () => UI.delTask(), disabled: !sel() }],
  view: () => [{ head: t('Widok', 'View') }, { icon: '📊', label: t('Harmonogram Gantta', 'Gantt chart'), key: '1', on: () => UI.setTab('gantt') }, { icon: '🗂', label: 'Kanban', key: '2', on: () => UI.setTab('kanban') }, { icon: '📅', label: t('Kalendarz', 'Calendar'), key: '3', on: () => UI.setTab('cal') }, '-',
    { icon: '🔎', label: t('Skala: dni', 'Scale: days'), on: () => UI.setZoom('day') }, { icon: '🔍', label: t('Skala: tygodnie', 'Scale: weeks'), on: () => UI.setZoom('week') }, { icon: '🗓', label: t('Skala: miesiące', 'Scale: months'), on: () => UI.setZoom('month') }, { icon: KP.P.view.crit ? '✅' : '⬜', label: t('Pokaż ścieżkę krytyczną', 'Show critical path'), on: toggleCrit }, { icon: KP.P.view.narrow ? '✅' : '⬜', label: t('Wąska tabela (tylko nazwy)', 'Narrow table (names only)'), on: () => { KP.P.view.narrow = !KP.P.view.narrow; KP.render(); KP.app.saveView(); } }, '-',
    { icon: '📍', label: t('Przewiń do dziś', 'Scroll to today'), key: 'T', on: UI.toToday }, { icon: document.body.classList.contains('dark') ? '☀️' : '🌙', label: document.body.classList.contains('dark') ? t('Jasny interfejs', 'Light interface') : t('Ciemny interfejs', 'Dark interface'), on: () => KP.app.theme() }],
  help: () => [{ icon: '⌨️', label: t('Skróty i wskazówki', 'Shortcuts & tips'), key: 'F1', on: UI.help }, { icon: '🦫', label: t('Ekran startowy', 'Start screen'), on: () => UI.start() }, { icon: 'ℹ️', label: t('O programie', 'About'), on: UI.about }],
};
const addGroup = () => { const cur = sel(); const g = UI.addTask({ name: t('Nowa grupa', 'New group'), parent: cur ? cur.parent : undefined }); const ch = KP.newTask(t('Pierwsze zadanie', 'First task'), KP.d2n(g.start), 3); ch.parent = g.id; KP.change(() => { KP.P.tasks.splice(KP.P.tasks.indexOf(g) + 1, 0, ch); }); V().select(g.id); setTimeout(() => UI.focusName(true), 30); };
const toggleCrit = () => { KP.P.view.crit = !KP.P.view.crit; KP.render(); KP.app.saveView(); if (KP.P.view.crit) UI.toast('❗ ' + t('Czerwone zadania nie mają zapasu – ich opóźnienie przesunie koniec projektu.', 'Red tasks have no slack – a delay moves the project end.')); };
UI.toToday = () => { if (KP.P.view.tab === 'cal') { const [y, m] = KP.ymd(KP.todayN()); KP.P.view.cal = [y, m]; KP.render(); return; } if (KP.P.view.tab !== 'gantt') return; const sc = $('#gScroll'); const g = KP.gantt.geo(KP.calc()); if (sc) sc.scrollLeft = Math.max(0, g.x(KP.todayN()) - sc.clientWidth / 3); };

/* ---------- panel boczny ---------- */
let lastSel = null;
UI.afterRender = () => { UI.renderTop(); UI.renderSide(); UI.status(); KP.collab.marks(); if (lastSel !== V().sel) { lastSel = V().sel; KP.collab.presence(); } };
const when = iso => { if (!iso) return ''; const d = new Date(iso); const now = new Date(); const same = d.toDateString() === now.toDateString(); return d.toLocaleString(KP.lang === 'en' ? 'en-GB' : 'pl-PL', same ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
const PRIO = () => [['low', '⬇ ' + t('niski', 'low')], ['mid', t('średni', 'medium')], ['high', '🔥 ' + t('wysoki', 'high')]];
UI.renderSide = () => {
  const box = $('#insp'); if (!box) return; const act = document.activeElement; const keep = act && box.contains(act) && act.dataset.f ? [act.dataset.f, act.selectionStart, act.selectionEnd] : null; const st = box.scrollTop;
  const tk = sel(); const dep = V().selDep;
  box.innerHTML = tk ? taskPanel(tk) : dep ? depPanel(dep) : projectPanel();
  box.scrollTop = st; if (keep) { const i = box.querySelector(`[data-f="${keep[0]}"]`); if (i) { i.focus(); try { i.setSelectionRange(keep[1], keep[2]); } catch (e) { } } }
};
function taskPanel(tk) {
  const C = KP.calc(); const c = C.get(tk.id); const grp = c.group; const rows = KP.rows(true); const num = new Map(rows.map((r, i) => [r.tk.id, i + 1]));
  const seg = (k, list, cur) => `<div class="seg">${list.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-set="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const late = !grp && c.e < KP.todayN() && c.progress < 100;
  let h = `<div class="ins-title"><span class="tk-dot" style="background:${KP.colorOf(tk)}">${grp ? '📁' : c.dur === 0 ? '◆' : ''}</span><b>${grp ? t('Grupa zadań', 'Task group') : c.dur === 0 ? t('Kamień milowy', 'Milestone') : t('Zadanie', 'Task')} #${num.get(tk.id)}</b><button class="btn xs ghost" data-act="close" title="${t('Zamknij (Esc)', 'Close (Esc)')}">✕</button></div>`;
  h += `<div class="ins-sec"><label class="fld"><span>${t('Nazwa', 'Name')}</span><input data-f="name" value="${esc(tk.name)}"></label>`;
  if (grp) h += `<div class="grp-info"><div><span>${t('Od', 'From')}</span><b>${KP.fmtD(c.s, true)}</b></div><div><span>${t('Do', 'To')}</span><b>${KP.fmtD(c.e, true)}</b></div><div><span>${t('Dni rob.', 'Workdays')}</span><b>${c.dur}</b></div><div><span>${t('Postęp', 'Progress')}</span><b>${c.progress}%</b></div></div><p class="hint">${t('Daty i postęp grupy liczą się same z podzadań. Przeciągnij pasek grupy, aby przesunąć wszystkie naraz.', 'Group dates and progress come from its subtasks. Drag the group bar to move them all.')}</p>`;
  else {
    h += `<div class="row2"><label class="fld"><span>Start</span><input type="date" data-f="start" value="${KP.n2d(c.s)}"></label>${c.dur === 0 ? '' : `<label class="fld"><span>${t('Dni robocze', 'Workdays')}</span><input type="number" min="1" max="999" data-f="dur" value="${c.dur}"></label>`}</div>`;
    if (c.dur) h += `<div class="row2"><label class="fld"><span>${t('Koniec', 'End')}</span><input type="date" data-f="end" value="${KP.n2d(c.e)}"></label><div class="fld"><span>&nbsp;</span><span class="dur-info${late ? ' late' : ''}">${late ? '⏰ ' + t('po terminie', 'overdue') : c.e - c.s + 1 + ' ' + t('dni kalend.', 'calendar days')}</span></div></div>`;
    h += `<label class="chk"><input type="checkbox" data-f="ms"${tk.ms ? ' checked' : ''}> ◆ ${t('kamień milowy (ważny moment, 0 dni)', 'milestone (key moment, 0 days)')}</label>`;
    const pr = +tk.progress || 0; if (!tk.ms) h += `<label class="fld"><span>${t('Postęp', 'Progress')}: <b class="pv">${pr}%</b></span><input type="range" min="0" max="100" step="5" data-f="progress" value="${pr}"></label><div class="quick">${[0, 25, 50, 75, 100].map(p => `<button class="btn xs${pr === p ? ' on' : ''}" data-prog="${p}">${p}%</button>`).join('')}</div>`;
    h += `<label class="fld"><span>${t('Status (kolumna Kanban)', 'Status (Kanban column)')}</span><select data-f="col">${KP.P.columns.map(x => `<option value="${esc(x.id)}"${x.id === tk.col ? ' selected' : ''}>${esc(x.name)}${x.done ? ' ✔' : ''}</option>`).join('')}</select></label>`;
  }
  h += '</div>';
  // osoby
  h += `<div class="ins-sec"><div class="ins-h">👥 ${t('Kto to robi', 'Who does it')}</div><div class="chips">${KP.P.people.map(p => `<button class="chip${(tk.who || []).includes(p.id) ? ' on' : ''}" data-who="${esc(p.id)}" style="--pc:${col(p.color, '#475569')}"><span class="av" style="background:${col(p.color, '#475569')}">${esc(KP.initials(p.name))}</span>${esc(p.name)}</button>`).join('')}<button class="chip add" data-act="addperson">＋ ${t('osoba', 'person')}</button></div></div>`;
  if (!grp) {
    // priorytet, kolor, tagi
    h += `<div class="ins-sec"><div class="fld"><span>${t('Priorytet', 'Priority')}</span>${seg('prio', PRIO(), tk.prio || 'mid')}</div><div class="fld"><span>${t('Kolor paska', 'Bar colour')}</span><div class="swatches"><button class="sw none${tk.color ? '' : ' on'}" data-color="" title="${t('jak osoba', 'like the person')}"></button>${KP.COLORS.map(x => `<button class="sw${tk.color === x ? ' on' : ''}" data-color="${x}" style="background:${x}"></button>`).join('')}</div></div><label class="fld"><span>${t('Tagi (po przecinku)', 'Tags (comma separated)')}</span><input data-f="tags" value="${esc((tk.tags || []).join(', '))}" placeholder="${t('np. ankieta, prezentacja', 'e.g. survey, slides')}"></label></div>`;
    // zależności
    const cand = rows.filter(r => r.tk.id !== tk.id && !KP.isGroup(r.tk) && !(tk.deps || []).includes(r.tk.id) && !KP.wouldCycle(r.tk.id, tk.id));
    h += `<div class="ins-sec"><div class="ins-h">🔗 ${t('Zaczyna się po', 'Starts after')}</div>${(tk.deps || []).map(d => { const x = KP.task(d); return x ? `<div class="dep-it"><span>#${num.get(d)} ${esc(x.name)}</span><small>${t('koniec', 'ends')} ${KP.fmtShort(C.get(d).e)}</small><button class="btn xs ghost" data-deldep="${esc(d)}" title="${t('Usuń powiązanie', 'Remove link')}">✕</button></div>` : ''; }).join('') || `<p class="hint">${t('Brak – zadanie może zacząć się w dowolnym momencie.', 'None – the task can start any time.')}</p>`}<select data-f="adddep"><option value="">＋ ${t('dodaj poprzednika…', 'add predecessor…')}</option>${cand.map(r => `<option value="${esc(r.tk.id)}">#${num.get(r.tk.id)} ${esc(r.tk.name)}</option>`).join('')}</select>${KP.P.tasks.some(x => (x.deps || []).includes(tk.id)) ? `<p class="hint">➡ ${t('Czekają na nie', 'Waiting for it')}: ${KP.P.tasks.filter(x => (x.deps || []).includes(tk.id)).map(x => '<b>' + esc(x.name) + '</b>').join(', ')}</p>` : ''}<p class="hint">${t('Na wykresie: przeciągnij kółko z prawej strony paska na inne zadanie.', 'On the chart: drag the dot at the right end of a bar onto another task.')}</p></div>`;
    // lista kontrolna
    const ck = tk.check || []; const done = ck.filter(x => x.done).length;
    h += `<div class="ins-sec"><div class="ins-h">☑ ${t('Lista kontrolna', 'Checklist')}${ck.length ? ` · ${done}/${ck.length}` : ''}</div>${ck.length ? `<div class="ck-bar"><i style="width:${Math.round(done / ck.length * 100)}%"></i></div>` : ''}${ck.map((x, i) => `<div class="ck-it"><input type="checkbox" data-ck="${i}"${x.done ? ' checked' : ''}><input class="ck-t${x.done ? ' done' : ''}" data-ckt="${i}" data-f="ck${i}" value="${esc(x.t)}"><button class="btn xs ghost" data-ckdel="${i}">✕</button></div>`).join('')}<input class="ck-new" data-f="cknew" placeholder="＋ ${t('nowy punkt i Enter', 'new item, then Enter')}">${ck.length ? `<label class="chk sm"><input type="checkbox" data-f="cksync"${tk.ckSync ? ' checked' : ''}> ${t('postęp = odhaczone punkty', 'progress = ticked items')}</label>` : ''}</div>`;
  }
  h += `<div class="ins-sec"><label class="fld"><span>📝 ${t('Notatki', 'Notes')}</span><textarea data-f="notes" rows="3" placeholder="${t('Szczegóły, linki, uwagi…', 'Details, links, remarks…')}">${esc(tk.notes || '')}</textarea></label></div>`;
  const cm = (KP.P.comments || []).filter(c => c.task === tk.id); const meId = KP.me().id;
  h += `<div class="ins-sec"><div class="ins-h">💬 ${t('Komentarze', 'Comments')}${cm.length ? ' · ' + cm.length : ''}</div>${cm.map(c => `<div class="cm"><span class="av" style="background:${col(c.c, '#94a3b8')}">${esc(KP.initials(c.who))}</span><div class="cm-b"><div class="cm-h"><b>${esc(c.who)}</b><small>${esc(when(c.at))}</small>${c.by === meId ? `<button class="btn xs ghost" data-cmdel="${esc(c.id)}" title="${t('Usuń komentarz', 'Delete comment')}">✕</button>` : ''}</div><div class="cm-t">${esc(c.text)}</div></div></div>`).join('')}<textarea class="cm-new" data-f="cmnew" rows="2" placeholder="${KP.me().name ? t('Napisz komentarz… (Enter – wyślij)', 'Write a comment… (Enter to send)') : t('Najpierw powiedz, kim jesteś (🙂 u góry)', 'First tell us who you are (🙂 at the top)')}"></textarea></div>`;
  if (tk.ed && tk.ed.n) h += `<p class="hint ed">✎ ${t('Ostatnio zmienił(a)', 'Last changed by')} <b style="color:${col(tk.ed.c, 'inherit')}">${esc(tk.ed.n)}</b> · ${esc(when(tk.ed.at))}</p>`;
  h += `<div class="ins-sec btns"><button class="btn sm" data-act="dup"${grp ? ' disabled' : ''}>⧉ ${t('Duplikuj', 'Duplicate')}</button><button class="btn sm" data-act="indent" title="Tab">→ ${t('Podzadanie', 'Subtask')}</button>${tk.parent ? `<button class="btn sm" data-act="outdent" title="Shift+Tab">← ${t('Z grupy', 'Out of group')}</button>` : ''}<button class="btn sm" data-act="sub">＋ ${t('Dodaj podzadanie', 'Add subtask')}</button><button class="btn sm danger" data-act="del">🗑 ${t('Usuń', 'Delete')}</button></div>`;
  return h;
}
function depPanel(key) {
  const [a, b] = key.split('>'); const A = KP.task(a), B = KP.task(b); if (!A || !B) return projectPanel();
  return `<div class="ins-title"><span class="tk-dot" style="background:#ea580c">🔗</span><b>${t('Powiązanie', 'Dependency')}</b><button class="btn xs ghost" data-act="close">✕</button></div><div class="ins-sec"><p><b>${esc(B.name)}</b> ${t('zaczyna się dopiero po zakończeniu', 'starts only after')} <b>${esc(A.name)}</b>.</p><p class="hint">${t('To zależność typu „koniec → początek”. Gdy przesuniesz pierwsze zadanie, drugie przesunie się samo.', 'A “finish → start” link. Move the first task and the second follows.')}</p><button class="btn sm danger" data-act="deldep">🗑 ${t('Usuń powiązanie', 'Remove link')}</button></div>`;
}
function projectPanel() {
  const s = KP.stats(); const P = KP.P; const today = KP.todayN(); const C = KP.calc();
  const leaves = P.tasks.filter(x => !KP.isGroup(x)); const next = leaves.filter(x => C.get(x.id).progress < 100 && C.get(x.id).e >= today).sort((a, b) => C.get(a.id).e - C.get(b.id).e).slice(0, 4);
  const DOWS = KP.DOWS();
  let h = `<div class="ins-title"><span class="tk-dot" style="background:#ea580c">🦫</span><b>${t('Projekt', 'Project')}</b></div>`;
  h += `<div class="ins-sec"><div class="ring-row"><svg viewBox="0 0 64 64" width="72" height="72"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--line)" stroke-width="8"/><circle cx="32" cy="32" r="26" fill="none" stroke="#ea580c" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(s.pct / 100 * 163.4).toFixed(1)} 200" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor">${s.pct}%</text></svg><div class="kpi"><div><b>${s.done}</b>/${s.n} ${t('gotowe', 'done')}</div><div>${KP.fmtD(s.s, true)} → ${KP.fmtD(s.e, true)}</div><div>${s.days} ${t('dni roboczych', 'workdays')}</div>${s.late ? `<div class="late">⏰ ${s.late} ${t('po terminie', 'overdue')}</div>` : `<div class="ok">✔ ${t('nic nie jest spóźnione', 'nothing is overdue')}</div>`}</div></div>
${next.length ? `<div class="ins-h">⏭ ${t('Najbliższe terminy', 'Next deadlines')}</div>${next.map(x => `<button class="next-it" data-goto="${esc(x.id)}"><span class="dot" style="background:${KP.colorOf(x)}"></span><span>${esc(x.name)}</span><small>${KP.fmtShort(C.get(x.id).e)}</small></button>`).join('')}` : ''}</div>`;
  const mp = KP.myPerson();
  if (mp) { const mine = leaves.filter(x => (x.who || []).includes(mp.id) && C.get(x.id).progress < 100 && C.get(x.id).s <= today + 7).sort((a, b) => C.get(a.id).e - C.get(b.id).e);
    h += `<div class="ins-sec mine"><div class="ins-h">📌 ${t('Moje zadania', 'My tasks')} · ${esc(mp.name)}</div>${mine.map(x => { const c = C.get(x.id); const st = c.e < today ? `<small class="late">⏰ ${KP.fmtShort(c.e)}</small>` : c.s <= today ? `<small class="now">${t('teraz', 'now')} · ${t('do', 'till')} ${KP.fmtShort(c.e)}</small>` : `<small>${t('od', 'from')} ${KP.fmtShort(c.s)}</small>`; return `<button class="next-it" data-goto="${esc(x.id)}"><span class="dot" style="background:${KP.colorOf(x)}"></span><span>${esc(x.name)}</span>${st}</button>`; }).join('') || `<p class="hint">🎉 ${t('Na najbliższy tydzień nie masz nic do zrobienia.', 'Nothing for you in the coming week.')}</p>`}</div>`; }
  h += `<div class="ins-sec"><div class="ins-h">👥 ${t('Zespół', 'Team')}</div>${P.people.map(p => { const n = leaves.filter(x => (x.who || []).includes(p.id)); const d = n.filter(x => C.get(x.id).progress >= 100).length; return `<div class="pp-it"><button class="av big" style="background:${col(p.color, '#475569')}" data-pcolor="${esc(p.id)}" title="${t('Zmień kolor', 'Change colour')}">${esc(KP.initials(p.name))}</button><input data-pname="${esc(p.id)}" value="${esc(p.name)}"><small title="${t('zadania: gotowe / wszystkie', 'tasks: done / all')}">${d}/${n.length}</small>${mp === p ? `<span class="me-tag" title="${t('To ty (na tym urządzeniu)', 'That’s you (on this device)')}">${t('ty', 'you')}</span>` : ''}<button class="btn xs ghost" data-pdel="${esc(p.id)}" title="${t('Usuń osobę', 'Remove person')}">✕</button></div>`; }).join('') || `<p class="hint">${t('Dodaj osoby, aby przypisywać im zadania i filtrować widok.', 'Add people to assign tasks and filter the view.')}</p>`}<button class="btn sm" data-act="addperson">＋ ${t('Dodaj osobę', 'Add person')}</button></div>`;
  h += `<div class="ins-sec"><div class="ins-h">📅 ${t('Kalendarz pracy', 'Work calendar')}</div><label class="fld"><span>${t('Początek projektu', 'Project start')}</span><input type="date" data-pf="start" value="${esc(P.start)}"></label><div class="fld"><span>${t('Dni robocze', 'Working days')}</span><div class="seg">${DOWS.map((d, i) => `<button class="${(P.workdays || []).includes(i) ? 'on' : ''}" data-wd="${i}">${d}</button>`).join('')}</div></div><div class="fld"><span>${t('Dni wolne', 'Days off')} (${(P.holidays || []).length})</span><div class="hol-list">${(P.holidays || []).slice().sort((a, b) => (a.d < b.d ? -1 : 1)).filter(x => KP.d2n(x.d) >= s.s - 7 && KP.d2n(x.d) <= s.e + 60).map(x => `<span class="hol">${KP.fmtShort(KP.d2n(x.d))} · ${esc(x.n)}<button data-hdel="${esc(x.d)}">✕</button></span>`).join('') || `<small class="hint">${t('brak w czasie projektu', 'none during the project')}</small>`}</div><div class="row2"><input type="date" data-pf="hnew"><button class="btn sm" data-act="addhol">＋ ${t('Dodaj wolne', 'Add day off')}</button></div><div class="row2"><button class="btn xs" data-act="plhol">🇵🇱 ${t('Święta w Polsce', 'Polish holidays')}</button><button class="btn xs" data-act="clrhol">✕ ${t('Wyczyść', 'Clear')}</button></div></div></div>`;
  h += `<div class="ins-sec tips"><div class="ins-h">💡 ${t('Wskazówki', 'Tips')}</div><ul><li>${t('<b>Enter</b> – nowe zadanie, <b>Tab</b> – zrób z niego podzadanie.', '<b>Enter</b> – new task, <b>Tab</b> – make it a subtask.')}</li><li>${t('Na wykresie przeciągaj paski: środek przesuwa, prawy brzeg zmienia długość, dolny suwak – postęp.', 'Drag bars: middle moves, right edge resizes, bottom slider sets progress.')}</li><li>${t('Kółko na końcu paska przeciągnij na inne zadanie, aby je powiązać.', 'Drag the dot at the bar end onto another task to link them.')}</li><li>${t('W Kanbanie przenoś karty między kolumnami – postęp zmieni się sam.', 'In Kanban move cards between columns – progress updates itself.')}</li></ul></div>`;
  return h;
}
function sideEvents() {
  const box = $('#insp');
  const upd = (fn, o) => { const tk = sel(); if (tk) KP.change(() => fn(tk), o); };
  box.addEventListener('input', ev => {
    const i = ev.target; const f = i.dataset.f;
    if (f === 'name') upd(tk => { tk.name = i.value; }, { merge: 'name', noSchedule: true });
    else if (f === 'notes') upd(tk => { tk.notes = i.value; }, { merge: 'notes', noSchedule: true });
    else if (f === 'tags') upd(tk => { tk.tags = i.value.split(',').map(x => x.trim()).filter(Boolean); }, { merge: 'tags', noSchedule: true });
    else if (f === 'progress') { upd(tk => { KP.setProgress(tk, +i.value); }, { merge: 'prog', noSchedule: true }); }
    else if (f && f.startsWith('ck') && i.dataset.ckt) upd(tk => { tk.check[+i.dataset.ckt].t = i.value; }, { merge: 'ckt', noSchedule: true });
    else if (i.dataset.pname) { const p = KP.person(i.dataset.pname); KP.change(() => { p.name = i.value; }, { merge: 'pname', noSchedule: true }); }
  });
  box.addEventListener('change', ev => {
    const i = ev.target; const f = i.dataset.f;
    if (f === 'start' && i.value) upd(tk => { tk.start = i.value; const C = KP.calc(); const min = Math.max(-Infinity, ...(tk.deps || []).map(d => C.get(d).e + 1)); if (KP.d2n(i.value) < min) UI.toast('ℹ️ ' + t('Zadanie czeka na poprzednika – start przesunięto.', 'The task waits for its predecessor – start was moved.')); });
    else if (f === 'dur') upd(tk => { tk.dur = Math.max(1, Math.min(999, parseInt(i.value, 10) || 1)); });
    else if (f === 'end' && i.value) upd(tk => { const s = KP.calc().get(tk.id).s; const e = KP.prevWork(Math.max(s, KP.d2n(i.value))); tk.dur = Math.max(1, KP.workBetween(s, e)); });
    else if (f === 'ms') upd(tk => { tk.ms = i.checked; tk.dur = i.checked ? 0 : 3; });
    else if (f === 'col') upd(tk => KP.setCol(tk, i.value), { noSchedule: true });
    else if (f === 'adddep' && i.value) upd(tk => { tk.deps = (tk.deps || []).concat(i.value); });
    else if (f === 'cksync') upd(tk => { tk.ckSync = i.checked; syncCk(tk); }, { noSchedule: true });
    else if (i.dataset.ck) upd(tk => { tk.check[+i.dataset.ck].done = i.checked; syncCk(tk); }, { noSchedule: true });
    else if (i.dataset.pf === 'start' && i.value) KP.change(() => { KP.P.start = i.value; });
  });
  box.addEventListener('keydown', ev => {
    const i = ev.target; ev.stopPropagation();
    if (i.dataset.f === 'cknew' && ev.key === 'Enter' && i.value.trim()) { const v = i.value.trim(); upd(tk => { tk.check = (tk.check || []).concat({ t: v, done: false }); syncCk(tk); }, { noSchedule: true }); setTimeout(() => { const n = $('#insp [data-f="cknew"]'); n && n.focus(); }, 0); }
    if (i.dataset.f === 'name' && ev.key === 'Enter') { i.blur(); $('#main').focus(); }
    if (i.dataset.f === 'cmnew' && ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); const v = i.value.trim(); if (!v) return; const me = KP.me(); if (!me.name) { UI.meDlg(); return; } const tk = sel(); if (!tk) return; KP.change(() => { KP.P.comments.push({ id: KP.uid('k'), task: tk.id, who: me.name, c: me.color, by: me.id, at: new Date().toISOString(), text: v.slice(0, 2000) }); }, { noSchedule: true }); setTimeout(() => { const n = $('#insp [data-f="cmnew"]'); n && n.focus(); }, 0); }
    if (ev.key === 'Escape') { i.blur(); $('#main').focus(); }
  });
  box.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset; const tk = sel();
    if (d.set) return upd(x => { x[d.set] = d.v; }, { noSchedule: true });
    if (d.prog) return upd(x => KP.setProgress(x, +d.prog), { noSchedule: true });
    if (d.color !== undefined) return upd(x => { if (d.color) x.color = d.color; else delete x.color; }, { noSchedule: true });
    if (d.who) return upd(x => { const w = x.who || []; x.who = w.includes(d.who) ? w.filter(y => y !== d.who) : w.concat(d.who); }, { noSchedule: true });
    if (d.deldep) return upd(x => { x.deps = x.deps.filter(y => y !== d.deldep); });
    if (d.ckdel) return upd(x => { x.check.splice(+d.ckdel, 1); syncCk(x); }, { noSchedule: true });
    if (d.goto) return V().select(d.goto);
    if (d.cmdel) return KP.change(() => { KP.P.comments = KP.P.comments.filter(c => c.id !== d.cmdel); }, { noSchedule: true });
    if (d.pcolor) { const p = KP.person(d.pcolor); return KP.change(() => { p.color = KP.COLORS[(KP.COLORS.indexOf(p.color) + 1) % KP.COLORS.length]; }, { noSchedule: true }); }
    if (d.pdel) { const p = KP.person(d.pdel); return UI.confirm(t('Usunąć osobę?', 'Remove person?'), t(`<b>${esc(p.name)}</b> zniknie z przypisanych zadań.`, `<b>${esc(p.name)}</b> will be removed from assigned tasks.`), () => KP.change(() => { KP.P.people = KP.P.people.filter(x => x !== p); KP.P.tasks.forEach(x => { x.who = (x.who || []).filter(y => y !== p.id); }); }, { noSchedule: true }), t('Usuń', 'Remove')); }
    if (d.wd) return KP.change(() => { const w = new Set(KP.P.workdays); const k = +d.wd; if (w.has(k)) { if (w.size > 1) w.delete(k); } else w.add(k); KP.P.workdays = [...w].sort(); });
    if (d.hdel) return KP.change(() => { KP.P.holidays = KP.P.holidays.filter(x => x.d !== d.hdel); });
    const a = d.act; if (!a) return;
    if (a === 'close') { V().sel = null; V().selDep = null; KP.render(); }
    if (a === 'del') UI.delTask(); if (a === 'dup') UI.dupTask(); if (a === 'indent') UI.indent(); if (a === 'outdent') UI.outdent();
    if (a === 'sub' && tk) { const n = KP.newTask(t('Podzadanie', 'Subtask'), KP.calc().get(tk.id).s, 2); n.parent = tk.id; n.who = (tk.who || []).slice(); KP.change(() => { tk.collapsed = false; if (!KP.isGroup(tk)) { n.start = tk.start; n.dur = Math.max(1, tk.dur || 1); n.progress = tk.progress; n.col = tk.col; n.deps = tk.deps; tk.deps = []; n.name = tk.name; tk.name = tk.name + ' – ' + t('etap', 'phase'); } KP.P.tasks.splice(lastDesc(tk) + 1, 0, n); }); V().select(n.id); setTimeout(() => UI.focusName(true), 30); }
    if (a === 'addperson') UI.ask(t('Imię osoby', 'Person’s name'), '', v => { if (!v.trim()) return; const p = { id: KP.uid('p'), name: v.trim(), color: KP.COLORS[KP.P.people.length % KP.COLORS.length] }; KP.change(() => { KP.P.people.push(p); if (tk) tk.who = (tk.who || []).concat(p.id); }, { noSchedule: true }); });
    if (a === 'deldep') { const [x, y] = V().selDep.split('>'); const B = KP.task(y); V().selDep = null; KP.change(() => { B.deps = B.deps.filter(z => z !== x); }); }
    if (a === 'addhol') { const v = $('#insp [data-pf="hnew"]').value; if (!v) { UI.toast('ℹ️ ' + t('Najpierw wybierz datę.', 'Pick a date first.')); return; } UI.ask(t('Nazwa dnia wolnego', 'Name of the day off'), t('Dzień wolny', 'Day off'), n => KP.change(() => { KP.P.holidays = (KP.P.holidays || []).filter(x => x.d !== v).concat({ d: v, n: n.trim() || t('wolne', 'off') }); })); }
    if (a === 'plhol') { const s = KP.stats(); const y0 = KP.ymd(s.s)[0], y1 = KP.ymd(s.e)[0]; KP.change(() => { const have = new Set((KP.P.holidays || []).map(x => x.d)); for (let y = y0; y <= y1 + 1; y++) KP.plHolidays(y).forEach(x => { if (!have.has(x.d)) KP.P.holidays.push(x); }); }); }
    if (a === 'clrhol') KP.change(() => { KP.P.holidays = []; });
  });
}
const syncCk = tk => { if (!tk.ckSync || !(tk.check || []).length) return; KP.setProgress(tk, tk.check.filter(x => x.done).length / tk.check.length * 100); };
UI.syncCk = syncCk;

/* ---------- pasek stanu ---------- */
UI.status = () => {
  const s = KP.stats(); const tk = sel();
  $('#stLeft').innerHTML = `<span>📋 ${t('zadania', 'tasks')}: ${s.n}</span><span>✔ ${s.done}</span><span>📈 ${s.pct}%</span>${s.late ? `<span class="st-late">⏰ ${s.late} ${t('po terminie', 'overdue')}</span>` : ''}<span>📅 ${KP.fmtD(s.s)} – ${KP.fmtD(s.e)}</span>${tk ? `<span>▸ ${esc(tk.name)}</span>` : ''}${KP.collab.room ? `<span class="st-co">👥 ${t('na żywo', 'live')}: ${KP.collab.peers.size + 1} ${t('os.', 'ppl')}</span>` : ''}<span class="st-save">${esc(KP.app.savedLabel())}</span>`;
};

/* ---------- eksport ---------- */
const HINT = () => ({ kpl: t('Plik projektu – otworzysz go ponownie w CappyPlanner.', 'Project file – reopen it in CappyPlanner.'), png: t('Obraz wykresu lub tablicy – do prezentacji i sprawozdań.', 'An image of the chart or board – for slides and reports.'), jpg: t('Mniejszy plik, białe tło.', 'Smaller file, white background.'), svg: t('Grafika wektorowa – ostra przy każdym powiększeniu.', 'Vector – sharp at any zoom.'), pdf: t('Wykres i/lub tablica na stronach PDF.', 'Chart and/or board on PDF pages.'), docx: t('Raport: postęp, wykres Gantta, tablica zadań z terminami i osobami.', 'Report: progress, Gantt chart, task table with dates and people.'), pptx: t('Slajdy: podsumowanie, harmonogram, Kanban, zadania osób.', 'Slides: summary, schedule, Kanban, tasks per person.'), html: t('Strona z raportem – otworzysz ją w każdej przeglądarce.', 'A report page – opens in any browser.'), md: t('Tekstowa lista zadań z terminami (np. do README).', 'A text task list with dates (e.g. for a README).'), xlsx: t('Arkusz „Zadania” i kolorowy wykres Gantta zrobiony z komórek.', 'A “Tasks” sheet and a coloured Gantt chart made of cells.'), csv: t('Tabela dla Excela, Arkuszy Google i innych programów.', 'A table for Excel, Google Sheets and other apps.'), ics: t('Terminy do Kalendarza Google, Outlooka lub telefonu.', 'Deadlines for Google Calendar, Outlook or your phone.'), msp: t('Plik XML dla Microsoft Project i ProjectLibre.', 'An XML file for Microsoft Project and ProjectLibre.'), gan: t('Plik dla darmowego programu GanttProject.', 'A file for the free GanttProject app.') });
const seg = (o, k, list) => `<div class="seg">${list.map(([v, l]) => `<button class="${o[k] === v ? 'on' : ''}" data-o="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
const VIEWS = () => [['gantt', '📊 ' + t('Gantt', 'Gantt')], ['kanban', '🗂 Kanban'], ['both', t('oba', 'both')]];
function optsHtml(op, o) {
  return (op.includes('view') ? `<div class="fld"><span>${t('Co eksportować', 'What to export')}</span>${seg(o, 'view', VIEWS())}</div>` : '') +
    (op.includes('scale') ? `<div class="fld"><span>${t('Rozdzielczość', 'Resolution')}</span>${seg(o, 'scale', [[1, '1×'], [2, '2×'], [3, '3×']])}</div>` : '') +
    (op.includes('quality') ? `<label class="fld"><span>${t('Jakość', 'Quality')}: ${Math.round((+o.quality || 0.92) * 100)}%</span><input type="range" min="0.5" max="1" step="0.02" data-o="quality" value="${+o.quality || 0.92}"></label>` : '') +
    (op.includes('mono') ? `<div class="fld"><span>${t('Kolory', 'Colours')}</span>${seg(o, 'mono', [[false, '🎨 ' + t('kolorowo', 'colour')], [true, '🖤 ' + t('oszczędzanie tuszu', 'ink saver')]])}</div>` : '') +
    (op.includes('paper') ? `<div class="fld"><span>${t('Papier', 'Paper')}</span>${seg(o, 'paper', [['a4', 'A4'], ['a3', 'A3'], ['letter', 'Letter']])}</div><div class="fld"><span>${t('Orientacja', 'Orientation')}</span>${seg(o, 'orient', [['landscape', t('pozioma', 'landscape')], ['portrait', t('pionowa', 'portrait')]])}</div>` : '') +
    (op.includes('title') ? `<label class="chk"><input type="checkbox" data-o="title"${o.title ? ' checked' : ''}> ${t('dodaj tytuł projektu', 'add project title')}</label>` : '');
}
const thumb = (o, mono) => (o.view === 'both' ? ['gantt', 'kanban'] : [o.view || 'gantt']).map(v => `<div class="thumb">${KP.io.svgOf(v, { mono, title: o.title ? KP.P.title : '' })}</div>`).join('');
UI.exportDlg = (selId) => {
  const F = KP.io.formats(); const G = KP.io.groups(); let cur = F.find(f => f.id === (selId || KP.prefs.lastExport)) || F[1];
  const o = Object.assign({ view: KP.P.view.tab === 'kanban' ? 'kanban' : 'gantt', scale: 2, quality: 0.92, paper: 'a4', orient: 'landscape', title: true, mono: false }, KP.prefs.expOpts || {});
  const m = UI.modal(`<div class="mh">📤 ${t('Eksportuj', 'Export')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb exp"><div class="exp-list"></div><div class="exp-r"><div class="exp-prev"></div><div class="exp-opts"></div></div></div><div class="mf"><span class="hint">${t('Wszystko powstaje w przeglądarce – nic nie jest wysyłane.', 'Everything is made in your browser – nothing is uploaded.')}</span><span class="sp"></span><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-act="go">${t('Eksportuj', 'Export')}</button></div>`, 'wide');
  const list = m.querySelector('.exp-list'); list.innerHTML = Object.entries(G).map(([g, gn]) => `<div class="exp-g">${esc(gn)}</div>` + F.filter(f => f.grp === g).map(f => `<button class="exp-it" data-f="${f.id}"><span class="ei">${f.icon}</span><span>${esc(f.name)}</span><small>${esc(f.ext)}</small></button>`).join('')).join('');
  const draw = () => {
    list.querySelectorAll('.exp-it').forEach(b => b.classList.toggle('on', b.dataset.f === cur.id)); const prev = m.querySelector('.exp-prev'); const op = cur.opts || [];
    if (cur.text) prev.innerHTML = `<pre class="code small">${esc(String(cur.text()).split('\n').slice(0, 60).join('\n'))}</pre><button class="btn xs" data-act="copytxt">📋 ${t('Kopiuj tekst', 'Copy text')}</button>`;
    else prev.innerHTML = thumb(op.includes('view') ? o : { view: cur.id === 'pptx' || cur.id === 'docx' ? 'both' : 'gantt', title: true }, op.includes('mono') && o.mono);
    m.querySelector('.exp-opts').innerHTML = optsHtml(op, o) + `<div class="hint">${esc(HINT()[cur.id] || '')}</div>`;
  };
  m.addEventListener('click', async ev => {
    const f = ev.target.closest('[data-f]'); if (f) { cur = F.find(x => x.id === f.dataset.f); draw(); return; }
    const ob = ev.target.closest('[data-o][data-v]'); if (ob) { const v = ob.dataset.v; o[ob.dataset.o] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; draw(); return; }
    const a = ev.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'copytxt') UI.copy(cur.text());
    if (a.dataset.act === 'go') { a.disabled = true; a.textContent = '⏳ ' + t('Przygotowuję…', 'Preparing…'); KP.prefs.lastExport = cur.id; KP.prefs.expOpts = o; KP.savePrefs(); try { await cur.run(o); if (cur.id !== 'kpl') UI.toast('✅ ' + t('Wyeksportowano', 'Exported') + ': ' + cur.name); UI.closeModal(); } catch (e) { console.error(e); UI.toast('⛔ ' + e.message, 'err'); a.disabled = false; a.textContent = t('Eksportuj', 'Export'); } }
  });
  m.addEventListener('change', ev => { const el = ev.target; if (!el.dataset.o) return; o[el.dataset.o] = el.type === 'checkbox' ? el.checked : +el.value; draw(); });
  draw();
};

/* ---------- druk ---------- */
UI.printDlg = () => {
  const o = Object.assign({ view: KP.P.view.tab === 'kanban' ? 'kanban' : 'gantt', paper: 'a4', orient: 'landscape', title: true, mono: false, table: false }, KP.prefs.printOpts || {});
  const m = UI.modal(`<div class="mh">🖨️ ${t('Drukuj', 'Print')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb exp pr"><div class="exp-prev"></div><div class="exp-opts"></div></div><div class="mf"><span class="hint">${t('W oknie drukowania możesz też wybrać „Zapisz jako PDF”.', 'In the print window you can also choose “Save as PDF”.')}</span><span class="sp"></span><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-act="go">🖨️ ${t('Drukuj', 'Print')}</button></div>`, 'wide');
  const draw = () => {
    m.querySelector('.exp-prev').innerHTML = thumb(o, o.mono);
    m.querySelector('.exp-opts').innerHTML = `<div class="fld"><span>${t('Co drukować', 'What to print')}</span>${seg(o, 'view', VIEWS())}</div><div class="fld"><span>${t('Kolory', 'Colours')}</span>${seg(o, 'mono', [[false, '🎨 ' + t('kolorowo', 'colour')], [true, '🖤 ' + t('oszczędzanie tuszu', 'ink saver')]])}<small class="hint">${o.mono ? t('Czarne linie i teksty, paski tylko z obramowaniem i jasnym kreskowaniem, bez kolorowych teł.', 'Black lines and text, outlined bars with light hatching, no coloured backgrounds.') : t('Wykres w kolorach osób i kolumn.', 'Chart in people and column colours.')}</small></div><div class="fld"><span>${t('Papier', 'Paper')}</span>${seg(o, 'paper', [['a4', 'A4'], ['a3', 'A3'], ['letter', 'Letter']])}</div><div class="fld"><span>${t('Orientacja', 'Orientation')}</span>${seg(o, 'orient', [['landscape', t('pozioma', 'landscape')], ['portrait', t('pionowa', 'portrait')]])}</div><label class="chk"><input type="checkbox" data-o="title"${o.title ? ' checked' : ''}> ${t('tytuł i podsumowanie na górze', 'title and summary at the top')}</label><br><label class="chk"><input type="checkbox" data-o="table"${o.table ? ' checked' : ''}> ${t('dodatkowo lista zadań w tabeli', 'also a task list table')}</label>`;
  };
  m.addEventListener('click', ev => { const b = ev.target.closest('[data-o][data-v]'); if (b) { const v = b.dataset.v; o[b.dataset.o] = v === 'true' ? true : v === 'false' ? false : v; draw(); return; } if (ev.target.closest('[data-act="go"]')) { KP.prefs.printOpts = o; KP.savePrefs(); UI.closeModal(); KP.io.print(o); } });
  m.addEventListener('change', ev => { const el = ev.target; if (el.dataset.o) { o[el.dataset.o] = el.checked; draw(); } });
  draw();
};

/* ---------- ekran startowy, pomoc, o programie ---------- */
UI.start = (first) => {
  const recent = KP.app.recent();
  const thumbs = KP.TEMPLATES.map(tp => { const keep = KP.P; KP.P = KP.normalize(tp.make()); const v = KP.P.view.tab === 'kanban' ? 'kanban' : 'gantt'; const s = KP.io.svgOf(v, {}).replace(/width="[\d.]+" height="[\d.]+"/, 'width="100%" height="100%" preserveAspectRatio="xMinYMin slice"'); KP.P = keep; return s; });
  const m = UI.modal(`<div class="start"><div class="st-hero"><div class="st-logo">${KP.LOGO(64)}</div><div><h1>CappyPlanner</h1><p>${t('Zaplanuj projekt na osi czasu (harmonogram Gantta) i śledź pracę na tablicy Kanban. Jedno i to samo zadanie widać w obu miejscach.', 'Plan a project on a timeline (Gantt chart) and track work on a Kanban board. Each task shows up in both.')}</p></div>${first ? '' : '<button class="btn xs ghost st-x" data-close>✕</button>'}</div>
<div class="st-sec">${t('Zacznij od przykładu', 'Start from an example')}</div><div class="st-grid">${KP.TEMPLATES.map((tp, i) => `<button class="st-card" data-tpl="${tp.id}"><div class="st-th">${thumbs[i]}</div><b>${tp.icon} ${esc(tp.name())}</b></button>`).join('')}<button class="st-card blank" data-act="blank"><div class="st-th"><span>＋</span></div><b>📄 ${t('Pusty projekt', 'Blank project')}</b></button></div>
<div class="st-row"><button class="btn" data-act="open">📂 ${t('Otwórz lub importuj plik…', 'Open or import a file…')}</button>${KP.app.hasAutosave() && first ? `<button class="btn pri" data-act="continue">↩ ${t('Wróć do ostatniej pracy', 'Continue last work')}</button>` : ''}<span class="hint">${t('Import: Trello (JSON), MS Project / ProjectLibre (XML), GanttProject, CSV', 'Import: Trello (JSON), MS Project / ProjectLibre (XML), GanttProject, CSV')}</span></div>
${recent.length ? `<div class="st-sec">${t('Ostatnie projekty', 'Recent projects')}</div><div class="st-recent">${recent.map((r, i) => `<button data-recent="${i}"><b>${esc(r.title)}</b><span>${esc(new Date(r.at).toLocaleString(KP.lang === 'en' ? 'en-GB' : 'pl-PL'))} · ${+r.n || 0} ${t('zadań', 'tasks')}</span></button>`).join('')}</div>` : ''}<div class="st-foot">© 2026 CappySoft.pl</div></div>`, 'startm' + (first ? ' sticky' : ''));
  m.addEventListener('click', ev => {
    const tp = ev.target.closest('[data-tpl]'); if (tp) { UI.closeModal(); KP.app.newProject(KP.template(tp.dataset.tpl)); return; }
    const r = ev.target.closest('[data-recent]'); if (r) { UI.closeModal(); KP.app.openRecent(+r.dataset.recent); return; }
    const a = ev.target.closest('[data-act]'); if (!a) return; const k = a.dataset.act;
    if (k === 'blank') { UI.closeModal(); KP.app.newProject(null); } if (k === 'open') { UI.closeModal(); KP.app.open(); } if (k === 'continue') UI.closeModal();
  });
};
UI.help = () => {
  const K = [['Enter', t('nowe zadanie pod zaznaczonym', 'new task below the selected one')], ['M', t('nowy kamień milowy', 'new milestone')], ['F2 / ' + t('dwuklik', 'double-click'), t('zmień nazwę', 'rename')], ['Tab / Shift+Tab', t('zrób podzadaniem / wyciągnij z grupy', 'make subtask / move out of group')], ['↑ ↓', t('poprzednie / następne zadanie', 'previous / next task')], ['Alt+↑ / Alt+↓', t('przesuń zadanie w górę / w dół', 'move task up / down')], ['← →', t('przesuń zadanie o dzień (Shift: o tydzień)', 'move task by a day (Shift: a week)')], ['+ / −', t('wydłuż / skróć o dzień', 'lengthen / shorten by a day')], ['Del', t('usuń zadanie', 'delete task')], ['Ctrl+D', t('duplikuj', 'duplicate')], ['1 / 2 / 3', t('Gantt / Kanban / Kalendarz', 'Gantt / Kanban / Calendar')], ['T', t('przewiń do dziś', 'scroll to today')], ['Ctrl+F', t('szukaj', 'search')], ['Ctrl+Z / Ctrl+Y', t('cofnij / ponów', 'undo / redo')], ['Ctrl+S / Ctrl+O', t('zapisz / otwórz', 'save / open')], ['Ctrl+E / Ctrl+P', t('eksport / druk', 'export / print')]];
  UI.modal(`<div class="mh">⌨️ ${t('Skróty i wskazówki', 'Shortcuts & tips')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb help"><table>${K.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join('')}</table><ul>
<li>${t('<b>Pasek zadania</b>: przeciągnij środek, aby przesunąć; prawy brzeg, aby zmienić długość; mały trójkąt u dołu, aby ustawić postęp.', '<b>Task bar</b>: drag the middle to move, the right edge to resize, the small triangle at the bottom to set progress.')}</li>
<li>${t('<b>Powiązanie</b>: przeciągnij kółko z prawej strony paska na zadanie, które ma poczekać. Kliknij strzałkę, aby ją zaznaczyć i usunąć.', '<b>Dependency</b>: drag the dot on the right of a bar onto the task that must wait. Click an arrow to select and delete it.')}</li>
<li>${t('<b>Dni robocze</b>: soboty, niedziele i święta są pomijane. Kalendarz pracy zmienisz w panelu projektu (kliknij puste miejsce).', '<b>Workdays</b>: weekends and holidays are skipped. Change the work calendar in the project panel (click an empty area).')}</li>
<li>${t('<b>Ścieżka krytyczna</b> (❗) pokazuje zadania, których opóźnienie przesunie koniec całego projektu.', 'The <b>critical path</b> (❗) shows tasks whose delay moves the end of the whole project.')}</li>
<li>${t('<b>Kanban</b>: kolumna „Gotowe” ustawia 100%, pierwsza kolumna 0%. Limit kart (WIP) ustawisz w menu ⋯ kolumny.', '<b>Kanban</b>: the “Done” column sets 100%, the first one 0%. Set a card limit (WIP) in the column ⋯ menu.')}</li></ul></div>`, 'wide');
};
UI.about = () => UI.modal(`<div class="mh">ℹ️ ${t('O programie', 'About')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb about"><div class="st-logo">${KP.LOGO(72)}</div><h2>CappyPlanner 1.0</h2><p>${t('Harmonogram Gantta połączony z tablicą Kanban – do planowania projektów szkolnych, wycieczek, nauki i pracy zespołowej. Działa w przeglądarce, bez instalacji i bez internetu.', 'A Gantt chart linked with a Kanban board – for school projects, trips, study plans and teamwork. Runs in the browser, no install, works offline.')}</p><p>${t('Licencja', 'Licence')}: MIT · © 2026 <a href="https://cappysoft.pl" target="_blank" rel="noopener">CappySoft.pl</a></p></div>`, 'small');

/* ---------- kim jestem ---------- */
UI.meDlg = (cb, sticky) => {
  const me = KP.me(); let color = me.color; const ppl = KP.P.people;
  const m = UI.modal(`<div class="mh">🙂 ${t('Kim jesteś?', 'Who are you?')}${sticky ? '' : '<button class="btn xs ghost" data-close>✕</button>'}</div><div class="mb">
<p class="hint">${t('Imię i kolor zapisują się <b>tylko w tej przeglądarce</b>, nie ma kont ani haseł. Dzięki temu widzisz swoje zadania, a przy zmianach i komentarzach widać, kto je zrobił.', 'Your name and colour are saved <b>only in this browser</b>, with no accounts or passwords. You can then see your own tasks, and changes and comments show who made them.')}</p>
${ppl.length ? `<div class="fld"><span>${t('Wybierz siebie z zespołu', 'Pick yourself from the team')}</span><div class="chips">${ppl.map(p => `<button class="chip${p.name === me.name ? ' on' : ''}" data-pick="${esc(p.id)}" style="--pc:${col(p.color, '#475569')}"><span class="av" style="background:${col(p.color, '#475569')}">${esc(KP.initials(p.name))}</span>${esc(p.name)}</button>`).join('')}</div></div>` : ''}
<label class="fld"><span>${t('…albo wpisz imię', '…or type your name')}</span><input class="big" data-me="name" value="${esc(me.name)}" maxlength="40" placeholder="${t('np. Ola', 'e.g. Ola')}"></label>
<div class="fld"><span>${t('Kolor', 'Colour')}</span><div class="swatches">${KP.COLORS.map(c => `<button class="sw${c === color ? ' on' : ''}" data-mc="${c}" style="background:${c}"></button>`).join('')}</div></div>
<label class="chk"><input type="checkbox" data-me="team" checked> ${t('dodaj mnie do zespołu tego projektu, jeśli mnie w nim nie ma', 'add me to this project’s team if I’m not in it')}</label></div>
<div class="mf">${sticky ? '' : `<button class="btn" data-close>${t('Anuluj', 'Cancel')}</button>`}<button class="btn pri" data-ok>OK</button></div>`, 'small' + (sticky ? ' sticky' : ''));
  const inp = m.querySelector('[data-me="name"]'); setTimeout(() => inp.focus(), 30);
  m.addEventListener('click', ev => { const c = ev.target.closest('[data-mc]'); if (c) { color = c.dataset.mc; m.querySelectorAll('[data-mc]').forEach(b => b.classList.toggle('on', b === c)); return; } const pk = ev.target.closest('[data-pick]'); if (pk) { const p = KP.person(pk.dataset.pick); inp.value = p.name; color = p.color; m.querySelectorAll('[data-mc]').forEach(b => b.classList.toggle('on', b.dataset.mc === color)); m.querySelectorAll('[data-pick]').forEach(b => b.classList.toggle('on', b === pk)); } });
  const ok = () => { const v = inp.value.trim(); if (!v) { inp.focus(); inp.classList.add('err'); return; } const team = m.querySelector('[data-me="team"]').checked; UI.closeModal(); KP.setMe(v, color); if (team && !KP.myPerson() && !(KP.collab.room && !KP.collab.synced)) KP.change(() => { KP.P.people.push({ id: KP.uid('p'), name: v, color }); }, { noSchedule: true }); else KP.render(); UI.toast('🙂 ' + t('Cześć', 'Hi') + ', ' + v + '!'); cb && cb(); };
  m.querySelector('[data-ok]').onclick = ok; inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') ok(); });
};
UI.toggleMine = () => { const mp = KP.myPerson(); if (!mp) { if (!KP.me().name) return UI.meDlg(() => UI.toggleMine()); UI.toast('ℹ️ ' + t('Nie ma Cię w zespole tego projektu – dodaj się w oknie 🙂.', 'You’re not in this project’s team – add yourself in the 🙂 window.')); return UI.meDlg(); } V().filter.who = V().filter.who === mp.id ? '' : mp.id; KP.render(); };

/* ---------- wspólna praca ---------- */
UI.collabDlg = () => {
  const CO = KP.collab; if (!KP.me().name) return UI.meDlg(() => UI.collabDlg());
  const draw = m => {
    const st = CO.status();
    m.querySelector('.mb').innerHTML = !CO.room ? `<div class="co-hero">👥</div><p>${t('Pracujcie nad tym projektem razem i na żywo. Każda zmiana od razu pojawia się u wszystkich – na wykresie, w Kanbanie i w kalendarzu.', 'Work on this project together, live. Every change appears for everyone at once – on the chart, in Kanban and in the calendar.')}</p>
<ul class="co-list"><li>🔒 ${t('<b>Nic nie jest przechowywane na serwerze.</b> Dane idą bezpośrednio między waszymi przeglądarkami, zaszyfrowane kluczem z linku.', '<b>Nothing is stored on a server.</b> Data goes straight between your browsers, encrypted with a key from the link.')}</li><li>📡 ${t('Do zestawienia połączenia (albo gdy szkolna sieć blokuje połączenie bezpośrednie) służy publiczny przekaźnik. Widzi tylko zaszyfrowane wiadomości i ich nie zapisuje.', 'A public relay is used to set up the connection (or when a school network blocks direct connections). It sees only encrypted messages and does not save them.')}</li><li>💾 ${t('Projekt zostaje na urządzeniach uczestników. Zapisz go też do pliku 💾.', 'The project stays on the participants’ devices. Save it to a file 💾 as well.')}</li></ul>
<div class="row2"><button class="btn pri" data-co="create">🔗 ${t('Utwórz pokój dla tego projektu', 'Create a room for this project')}</button></div>
<div class="fld"><span>${t('…albo dołącz: wpisz kod lub wklej link', '…or join: type a code or paste a link')}</span><div class="row2"><input data-co="link" placeholder="K7MX-4QTR"><button class="btn" data-co="join">${t('Dołącz', 'Join')}</button></div></div>
<p class="hint">${t('Dołączenie zastąpi otwarty projekt wspólnym. Obecny trafi na listę ostatnich projektów.', 'Joining replaces the open project with the shared one. The current one goes to recent projects.')}</p>`
      : `<p>${t('Wyślij ten link osobom, z którymi pracujesz (np. w Teams lub e-dzienniku). <b>Kto ma link, może edytować projekt.</b>', 'Send this link to the people you work with (e.g. in Teams or a class chat). <b>Anyone with the link can edit the project.</b>')}</p>
<div class="row2 co-link"><input readonly value="${esc(CO.link())}"><button class="btn pri" data-co="copy">📋 ${t('Kopiuj', 'Copy')}</button></div>
${CO.code.html()}
<div class="ins-h">${t('W pokoju', 'In the room')}</div><div class="co-peers"><div class="co-p"><span class="av" style="background:${col(KP.me().color, '#475569')}">${esc(KP.initials(KP.me().name))}</span><b>${esc(KP.me().name)}</b><small>${t('ty', 'you')}</small></div>${[...CO.peers.values()].map(p => `<div class="co-p"><span class="av" style="background:${col(p.color, '#94a3b8')}">${esc(KP.initials(p.name))}</span><b>${esc(p.name)}</b><small>${p.via === 'p2p' ? '🔒 ' + t('bezpośrednio', 'direct') : '🔒 ' + t('przez przekaźnik', 'via relay')}</small></div>`).join('') || `<p class="hint">${t('Czekam, aż ktoś dołączy…', 'Waiting for someone to join…')}</p>`}</div>
<p class="hint">📡 ${t('Przekaźniki', 'Relays')}: ${st.brokers}/${CO.room.mq.length} ${st.brokers ? '✔' : t('– łączenie… (wspólna praca w kartach tej przeglądarki działa i bez nich)', '– connecting… (tabs in this browser work without them)')}</p>
<div class="row2"><button class="btn danger" data-co="leave">🚪 ${t('Opuść pokój', 'Leave the room')}</button></div>`;
  };
  const m = UI.modal(`<div class="mh">👥 ${t('Wspólna praca', 'Work together')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb co"></div>`, '');
  draw(m); const iv = setInterval(() => { if (!document.body.contains(m)) return clearInterval(iv); if (!m.querySelector('[data-co="link"]:focus')) draw(m); }, 1500);
  m.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-co]'); if (!b || b.tagName === 'INPUT') return; const k = b.dataset.co;
    if (k === 'create') { await CO.create(); draw(m); UI.copy(CO.link()); }
    if (/^(big|code-)/.test(k)) KP.collab.code.click(k, m, draw);
    if (k === 'copy') UI.copy(CO.link());
    if (k === 'leave') { CO.leave(); draw(m); }
    if (k === 'join') { const v = m.querySelector('[data-co="link"]').value; if (!/kp=/.test(v) && KP.collab.code.looksLike(v)) { UI.closeModal(); KP.collab.code.join(v); return; } if (!/kp=/.test(v)) { UI.toast('⛔ ' + t('To nie jest kod ani link do pokoju CappyPlanner.', 'This is not a CappyPlanner room code or link.'), 'err'); return; } UI.closeModal(); UI.joinFlow(v.slice(v.indexOf('#'))); }
  });
};
UI.joinFlow = (hash) => {
  const go = async () => { await KP.collab.join(hash); UI.toast('🔗 ' + t('Łączę ze wspólnym projektem…', 'Connecting to the shared project…')); setTimeout(() => { if (KP.collab.room && !KP.collab.peers.size) UI.toast('⏳ ' + t('Nikogo jeszcze nie ma w pokoju – projekt pojawi się, gdy ktoś z linkiem będzie online.', 'Nobody is in the room yet – the project appears when someone with the link is online.')); }, 9000); };
  UI.closeModal(); if (!KP.me().name) UI.meDlg(go, true); else go();
};

/* ---------- klawiatura ---------- */
function keys(ev) {
  if ($('.modal-wrap') || document.querySelector('.inl-ed')) return; const tag = (ev.target.tagName || '').toLowerCase(); const typing = /input|textarea|select/.test(tag) || ev.target.isContentEditable;
  const k = ev.key; const ctrl = ev.ctrlKey || ev.metaKey; const tk = sel(); const tab = KP.P.view.tab;
  if (ctrl) {
    const K = k.toLowerCase();
    if (K === 's') { ev.preventDefault(); KP.app.save(ev.shiftKey); return; } if (K === 'o') { ev.preventDefault(); KP.app.open(); return; } if (K === 'p') { ev.preventDefault(); UI.printDlg(); return; } if (K === 'e') { ev.preventDefault(); UI.exportDlg(); return; } if (K === 'f') { ev.preventDefault(); $('#fQ').focus(); return; }
    if (typing) return;
    if (K === 'z') { ev.preventDefault(); ev.shiftKey ? UI.redo() : UI.undo(); return; } if (K === 'y') { ev.preventDefault(); UI.redo(); return; } if (K === 'd') { ev.preventDefault(); UI.dupTask(); return; }
    return;
  }
  if (typing) return;
  if (k === 'F1') { ev.preventDefault(); UI.help(); return; }
  if (k === '1' || k === '2' || k === '3') { UI.setTab(['gantt', 'kanban', 'cal'][+k - 1]); return; }
  if (k === 't' || k === 'T') { UI.toToday(); return; }
  if (k === 'Enter') { ev.preventDefault(); UI.addTask(); return; }
  if (k === 'm' || k === 'M') { UI.addTask({ ms: true }); return; }
  if (k === 'Escape') { V().sel = null; V().selDep = null; KP.render(); return; }
  if ((k === 'Delete' || k === 'Backspace') && V().selDep) { ev.preventDefault(); const [x, y] = V().selDep.split('>'); const B = KP.task(y); V().selDep = null; KP.change(() => { B.deps = B.deps.filter(z => z !== x); }); return; }
  if (!tk) { if (k === 'ArrowDown' || k === 'ArrowUp') { const r = KP.rows(); if (r.length) V().select(r[k === 'ArrowDown' ? 0 : r.length - 1].tk.id); ev.preventDefault(); } return; }
  if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); UI.delTask(); return; }
  if (k === 'F2') { ev.preventDefault(); const el = $(`.g-row[data-id="${CSS.escape(tk.id)}"] .gname, .kb-card[data-id="${CSS.escape(tk.id)}"] .kb-t`); if (el) UI.renameInline(tk.id, el); else UI.focusName(true); return; }
  if (k === 'Tab') { ev.preventDefault(); ev.shiftKey ? UI.outdent() : UI.indent(); return; }
  if (ev.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) { ev.preventDefault(); UI.moveTask(k === 'ArrowUp' ? -1 : 1); return; }
  if (k === 'ArrowUp' || k === 'ArrowDown') { ev.preventDefault(); const r = tab === 'gantt' ? KP.rows() : KP.P.tasks.filter(x => !KP.isGroup(x)).map(x => ({ tk: x })); const i = r.findIndex(x => x.tk.id === tk.id); const n = r[i + (k === 'ArrowDown' ? 1 : -1)]; if (n) V().select(n.tk.id); return; }
  if ((k === 'ArrowLeft' || k === 'ArrowRight') && tab !== 'kanban') { ev.preventDefault(); const d = (k === 'ArrowRight' ? 1 : -1) * (ev.shiftKey ? 5 : 1); const C = KP.calc(); if (KP.isGroup(tk)) { const L = []; const rec = p => KP.children(p).forEach(c => (KP.isGroup(c) ? rec(c.id) : L.push(c))); rec(tk.id); KP.change(() => L.forEach(l => { l.start = KP.n2d(shiftWork(C.get(l.id).s, d)); }), { merge: 'nudge' }); } else KP.change(() => { tk.start = KP.n2d(shiftWork(C.get(tk.id).s, d)); }, { merge: 'nudge' }); return; }
  if ((k === '+' || k === '=' || k === '-') && !KP.isGroup(tk) && !tk.ms) { KP.change(() => { tk.dur = Math.max(1, tk.dur + (k === '-' ? -1 : 1)); }, { merge: 'dur' }); return; }
}
const shiftWork = (n, d) => { let k = Math.abs(d); const s = Math.sign(d); while (k > 0) { n += s; if (KP.isWork(n)) k--; } return n; };

/* ---------- start interfejsu ---------- */
UI.init = () => {
  $('#newBtn').onclick = () => UI.start(); $('#openBtn').onclick = () => KP.app.open(); $('#saveBtn').onclick = () => KP.app.save(); $('#printBtn').onclick = () => UI.printDlg();
  $('#undoBtn').onclick = UI.undo; $('#redoBtn').onclick = UI.redo; $('#addBtn').onclick = () => UI.addTask(KP.P.view.tab === 'kanban' ? { col: KP.P.columns[0].id } : {}); $('#msBtn').onclick = () => UI.addTask({ ms: true });
  $('#expBtn').onclick = () => UI.exportDlg(); $('#langBtn').onclick = () => KP.app.setLang(KP.lang === 'pl' ? 'en' : 'pl'); $('#themeBtn').onclick = () => KP.app.theme(); $('#helpBtn').onclick = UI.help;
  $$('.vt').forEach(b => { b.onclick = () => UI.setTab(b.dataset.tab); }); $$('#zoomSeg button').forEach(b => { b.onclick = () => UI.setZoom(b.dataset.zoom); }); $('#critBtn').onclick = toggleCrit; $('#todayBtn').onclick = UI.toToday;
  $('#fQ').addEventListener('input', e => { V().filter.q = e.target.value; KP.render(); }); $('#fQ').addEventListener('keydown', e => { if (e.key === 'Escape') { e.target.value = ''; V().filter.q = ''; KP.render(); e.target.blur(); } e.stopPropagation(); });
  $('#fWho').addEventListener('change', e => { V().filter.who = e.target.value; KP.render(); });
  $('#meBtn').onclick = () => UI.meDlg(); $('#collabBtn').onclick = () => UI.collabDlg(); $('#mineBtn').onclick = UI.toggleMine; $('#peers').onclick = () => UI.collabDlg();
  $('#title').addEventListener('change', e => KP.change(() => { KP.P.title = e.target.value.trim() || 'CappyPlanner'; }, { noSchedule: true })); $('#title').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); e.stopPropagation(); });
  $$('.tb-menu').forEach(b => b.addEventListener('click', () => { const open = b.classList.contains('open'); UI.closeMenus(); if (open) return; const r = b.getBoundingClientRect(); UI.menuAt(r.left, r.bottom + 4, MENUS[b.dataset.menu]()); b.classList.add('open'); }));
  $('#main').addEventListener('contextmenu', ev => { const h = ev.target.closest('[data-id], [data-bar]'); const id = h && (h.dataset.id || h.dataset.bar); if (!id) return; ev.preventDefault(); if (V().sel !== id) V().select(id, true); MENUS.edit && UI.menuAt(ev.clientX, ev.clientY, MENUS.edit().slice(3)); });
  sideEvents(); KP.views.init(); document.addEventListener('keydown', keys);
  window.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', e => { if (!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); KP.io.openFile(e.dataTransfer.files[0]); });
};
})();
