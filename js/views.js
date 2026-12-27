/* CappyPlanner · widoki: Gantt (interaktywny), Kanban (przeciąganie kart), Kalendarz; zaznaczanie, klawiatura */
'use strict';
(function () {
const { t, esc, $, $$, F, color } = KP;
const V = KP.views = { sel: null, selDep: null, filter: { q: '', who: '' } };
const G = KP.gantt;
const view = () => KP.P.view;

/* ---------- wspólne ---------- */
KP.render = () => {
  if (V.sel && !KP.task(V.sel)) V.sel = null;
  const tab = view().tab || 'gantt'; $$('.vt').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#main').dataset.tab = tab;
  if (tab === 'kanban') renderKanban(); else if (tab === 'cal') renderCal(); else { slowami(''); renderGantt(); }
  KP.ui && KP.ui.afterRender();
};
V.select = (id, keepScroll) => { V.sel = id; V.selDep = null; KP.render(); if (id && !keepScroll) V.reveal(id); };
V.reveal = id => { if (view().tab !== 'gantt') { const el = $(`.kb-card[data-id="${CSS.escape(id)}"]`); el && el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return; } const sc = $('#gScroll'); if (!sc) return; const rows = KP.rows(); const i = rows.findIndex(r => r.tk.id === id); if (i < 0) return; const y = G.HH + i * G.RH; if (y < sc.scrollTop + G.HH || y + G.RH > sc.scrollTop + sc.clientHeight) sc.scrollTop = y - sc.clientHeight / 2; const C = KP.calc(); const g = G.geo(C); const c = C.get(id); const x = g.x(c.s) + LW(); if (x < sc.scrollLeft + LW() || x > sc.scrollLeft + sc.clientWidth - 80) sc.scrollLeft = x - LW() - 60; };
const match = tk => { const f = V.filter; if (f.who && !(tk.who || []).includes(f.who)) return false; if (f.q) { const q = f.q.toLowerCase(); if (!(tk.name.toLowerCase().includes(q) || (tk.notes || '').toLowerCase().includes(q) || (tk.tags || []).some(x => x.toLowerCase().includes(q)))) return false; } return true; };
V.match = match;
const avatars = (tk, max = 3) => { const L = (tk.who || []).map(KP.person).filter(Boolean); return L.slice(0, max).map(p => `<span class="av" style="background:${color(p.color, '#475569')}" title="${esc(p.name)}">${esc(initials(p.name))}</span>`).join('') + (L.length > max ? `<span class="av more">+${L.length - max}</span>` : ''); };
const initials = n => String(n || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
KP.initials = initials; V.avatars = avatars;

/* ======================= GANTT ======================= */
const COLS = () => (view().narrow ? [['name', t('Zadanie', 'Task'), 230]] : [['name', t('Zadanie', 'Task'), 220], ['s', t('Start', 'Start'), 82], ['e', t('Koniec', 'End'), 82], ['dur', t('Dni', 'Days'), 44], ['p', '%', 62], ['who', t('Osoby', 'People'), 78]]);
const LW = () => 30 + COLS().reduce((a, c) => a + c[2], 0);
let GC = null, GG = null, GR = null;
function renderGantt() {
  const el = $('#viewGantt'); const C = KP.calc(); const g = G.geo(C); const rows = KP.rows(); GC = C; GG = g; GR = rows;
  const crit = view().crit ? KP.critical() : new Set(); const cols = COLS(); const lw = LW(); const H = rows.length * G.RH;
  const sc = $('#gScroll'); const keep = sc ? [sc.scrollLeft, sc.scrollTop] : null;
  const head = `<div class="g-corner" style="width:${lw}px"><span class="gc-n">#</span>${cols.map(([k, l, w]) => `<span style="width:${w}px" class="gc-${k}">${esc(l)}</span>`).join('')}</div>`;
  const rowsH = rows.map((r, i) => { const tk = r.tk, c = C.get(tk.id); const grp = c.group; const late = !grp && c.e < KP.todayN() && c.progress < 100 && !KP.col(tk.col).done;
    const cells = { name: `<span class="gn" style="padding-left:${r.d * 16}px">${grp ? `<button class="caret" data-caret="${esc(tk.id)}">${tk.collapsed ? '▸' : '▾'}</button>` : c.dur === 0 ? '<span class="ms">◆</span>' : `<span class="dot" style="background:${KP.colorOf(tk)}"></span>`}<span class="gname${grp ? ' b' : ''}" title="${esc(tk.name)}">${esc(tk.name)}</span>${crit.has(tk.id) ? '<span class="crit" title="' + t('ścieżka krytyczna', 'critical path') + '">!</span>' : ''}</span>`, s: KP.fmtD(c.s), e: `<span class="${late ? 'late' : ''}">${KP.fmtD(c.e)}</span>`, dur: c.dur, p: `<span class="pbar"><i style="width:${c.progress}%"></i></span>${c.progress}`, who: avatars(tk, 2) };
    return `<div class="g-row${V.sel === tk.id ? ' sel' : ''}${grp ? ' grp' : ''}${match(tk) ? '' : ' dim'}" data-id="${esc(tk.id)}" style="height:${G.RH}px"><span class="gc-n">${i + 1}</span>${cols.map(([k, , w]) => `<span style="width:${w}px" class="gc-${k}">${cells[k]}</span>`).join('')}</div>`; }).join('');
  const empty = rows.length ? '' : `<div class="g-empty">${t('Brak zadań. Kliknij „＋ Zadanie” albo naciśnij Enter.', 'No tasks yet. Click “＋ Task” or press Enter.')}</div>`;
  el.innerHTML = `<div class="g-scroll" id="gScroll"><div class="g-grid" style="grid-template-columns:${lw}px ${g.W}px">${head}<svg class="g-head" width="${g.W}" height="${G.HH}" font-family="${esc(KP.FONT)}">${G.head(g)}</svg><div class="g-rows" style="width:${lw}px">${rowsH}<div class="g-add" data-add="1">＋ ${t('Dodaj zadanie', 'Add task')}</div></div><svg class="g-svg" id="gSvg" width="${g.W}" height="${Math.max(H, 40) + 40}" font-family="${esc(KP.FONT)}">${G.body(rows, C, g, { crit, sel: V.sel, selDep: V.selDep })}</svg></div>${empty}</div>`;
  const ns = $('#gScroll'); if (keep) { ns.scrollLeft = keep[0]; ns.scrollTop = keep[1]; } else if (!V._scrolled) { V._scrolled = true; const tx = g.x(KP.todayN()); ns.scrollLeft = Math.max(0, Math.min(tx - 200, g.x(Math.min(...[...C.values()].map(c => c.s), KP.todayN())) - 40)); }
}
function redrawBody() { const crit = view().crit ? KP.critical() : new Set(); GC = KP.calc(); const svg = $('#gSvg'); if (svg) svg.innerHTML = G.body(GR, GC, GG, { crit, sel: V.sel, selDep: V.selDep }); }

/* --- mysz na wykresie --- */
let D = null;
function ganttDown(ev) {
  if (ev.button !== 0) return; const svg = ev.target.closest('#gSvg'); if (!svg) return;
  const r = svg.getBoundingClientRect(); const x = ev.clientX - r.left, y = ev.clientY - r.top;
  const dep = ev.target.closest('[data-dep]'); if (dep) { V.selDep = dep.dataset.dep; V.sel = null; KP.render(); return; }
  const bar = ev.target.closest('[data-bar]'); const h = ev.target.closest('[data-h]');
  if (bar) { const id = bar.dataset.bar; const tk = KP.task(id); const c = GC.get(id); if (V.sel !== id) { V.sel = id; V.selDep = null; redrawBody(); KP.ui.renderSide(); markRow(); }
    const kind = h ? h.dataset.h : 'move';
    D = { kind, id, x0: x, y0: y, s0: KP.d2n(tk.start), dur0: tk.dur, e0: c.e, cs: c.s, w: GG.x(c.e + 1) - GG.x(c.s), started: false, group: c.group, leaves: c.group ? descLeaves(id).map(l => [l, KP.d2n(l.start)]) : null, svg };
    svg.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
  const i = Math.floor(y / G.RH); if (GR[i]) V.select(GR[i].tk.id, true); else { V.sel = null; KP.render(); }
}
const descLeaves = id => { const out = []; const rec = p => KP.children(p).forEach(c => { if (KP.isGroup(c)) rec(c.id); else out.push(c); }); rec(id); return out; };
function ganttMove(ev) {
  if (!D) return; const r = D.svg.getBoundingClientRect(); const x = ev.clientX - r.left, y = ev.clientY - r.top; const dx = x - D.x0;
  if (!D.started) { if (Math.abs(dx) < 4 && Math.abs(y - D.y0) < 4) return; D.started = true; KP.pushHist(); document.body.classList.add('g-dragging'); }
  const tk = KP.task(D.id); const days = Math.round(dx / GG.px);
  if (D.kind === 'move') { if (D.group) D.leaves.forEach(([l, s]) => { l.start = KP.n2d(KP.nextWork(s + days)); }); else tk.start = KP.n2d(KP.nextWork(D.s0 + days)); }
  else if (D.kind === 'rs' && !D.group) { const e = Math.max(D.cs, D.e0 + days); tk.dur = Math.max(1, KP.workBetween(D.cs, e)); if (tk.ms) { tk.ms = false; } }
  else if (D.kind === 'pg' && !D.group) { KP.setProgress(tk, ((x - GG.x(D.cs)) / D.w) * 100); }
  else if (D.kind === 'dep') { const i = Math.floor(y / G.RH); D.to = GR[i] && GR[i].tk.id !== D.id ? GR[i].tk.id : null; D.pt = [x, y]; }
  KP.schedule(); redrawBody();
  if (D.kind === 'dep' && D.pt) { const c = GC.get(D.id); const i0 = GR.findIndex(rr => rr.tk.id === D.id); $('#gSvg').insertAdjacentHTML('beforeend', `<path d="M${F(GG.x(c.e + 1) + 12)} ${i0 * G.RH + G.RH / 2}L${F(D.pt[0])} ${F(D.pt[1])}" stroke="#ea580c" stroke-width="2" stroke-dasharray="5 4" fill="none"/>${D.to ? `<rect x="0" y="${GR.findIndex(rr => rr.tk.id === D.to) * G.RH}" width="${GG.W}" height="${G.RH}" fill="#ea580c" opacity="0.12"/>` : ''}`); }
  const tip = $('#gTip'); const c = GC.get(D.id); tip.style.display = 'block'; tip.style.left = ev.clientX + 14 + 'px'; tip.style.top = ev.clientY + 14 + 'px';
  tip.textContent = D.kind === 'pg' ? `${tk.progress}%` : D.kind === 'dep' ? (D.to ? '→ ' + KP.task(D.to).name : t('Upuść na zadaniu, które ma czekać', 'Drop on the task that must wait')) : `${KP.fmtD(c.s)} – ${KP.fmtD(c.e)} · ${c.dur} ${t('dni rob.', 'workdays')}`;
}
function ganttUp() {
  if (!D) return; const d = D; D = null; $('#gTip').style.display = 'none'; document.body.classList.remove('g-dragging');
  if (d.kind === 'dep' && d.started) { if (d.to) { const to = KP.task(d.to); if (KP.isGroup(to) || KP.isGroup(KP.task(d.id))) KP.ui.toast('ℹ️ ' + t('Zależności łączą zwykłe zadania (nie grupy).', 'Dependencies link regular tasks (not groups).')); else if (KP.wouldCycle(d.to, d.id) || (to.deps || []).includes(d.id)) KP.ui.toast('⛔ ' + t('Takie powiązanie już jest albo tworzyłoby pętlę.', 'This link exists or would create a loop.'), 'err'); else { to.deps = (to.deps || []).concat(d.id); KP.schedule(); KP.ui.toast('🔗 ' + t('„' + to.name + '” zacznie się po „' + KP.task(d.id).name + '”', '“' + to.name + '” starts after “' + KP.task(d.id).name + '”')); } } else KP.hist.undo.pop(); }
  if (d.started) { KP.dirty(); KP.render(); }
}
const markRow = () => $$('.g-row').forEach(r => r.classList.toggle('sel', r.dataset.id === V.sel));

/* ======================= KANBAN ======================= */
/* cały widok słowami dla czytnika ekranu: poza polem planu, więc można go czytać wiersz po wierszu */
function slowami(html) { let e = $('#widokSlowami'); if (!html) { if (e) e.remove(); return; } if (!e) { e = document.createElement('section'); e.id = 'widokSlowami'; e.className = 'sr-only'; $('#main').after(e); } e.setAttribute('aria-label', t('Widok słowami', 'The view in words')); if (e._h !== html) { e._h = html; e.innerHTML = html; } }
const opisZad = (x, c, today, done) => `${esc(x.name)}: ${x.ms || c.s === c.e ? KP.fmtD(c.s) : KP.fmtD(c.s) + ' – ' + KP.fmtD(c.e)}, ${Math.round(c.progress || 0)}%${(x.who || []).map(KP.person).filter(Boolean).map(p => ', ' + esc(p.name)).join('')}${!done && c.e < today && c.progress < 100 ? ', ' + t('po terminie', 'overdue') : ''}`;
function renderKanban() {
  const el = $('#viewKanban'); const C = KP.calc(); const today = KP.todayN();
  const leaves = KP.P.tasks.filter(x => !KP.isGroup(x) && match(x));
  el.innerHTML = `<div class="kb">${KP.P.columns.map(col => {
    const cards = leaves.filter(x => x.col === col.id).sort((a, b) => (a.ord ?? 1e9) - (b.ord ?? 1e9) || C.get(a.id).s - C.get(b.id).s);
    const over = col.wip && cards.length > col.wip;
    return `<div class="kb-col${over ? ' over' : ''}" data-col="${esc(col.id)}" style="--cc:${color(col.color, '#64748b')}"><div class="kb-h"><span class="kb-dot"></span><b class="kb-name" title="${t('Kliknij dwukrotnie, aby zmienić nazwę', 'Double-click to rename')}">${esc(col.name)}</b><span class="kb-cnt">${cards.length}${col.wip ? ' / ' + (+col.wip || 0) : ''}</span>${col.done ? '<span class="kb-done" title="' + t('Zadania tutaj mają 100%', 'Tasks here are 100%') + '">✔</span>' : ''}<button class="ib sm" data-colmenu="${esc(col.id)}">⋯</button></div>
<div class="kb-list" data-list="${esc(col.id)}">${cards.map(tk => card(tk, C.get(tk.id), today, col)).join('')}</div><button class="kb-add" data-addto="${esc(col.id)}">＋ ${t('Dodaj kartę', 'Add card')}</button></div>`; }).join('')}<button class="kb-newcol" data-newcol="1">＋ ${t('Kolumna', 'Column')}</button></div>`;
  slowami(`<h2>${t('Tablica Kanban', 'Kanban board')}</h2>` + KP.P.columns.map(col => { const cs = leaves.filter(x => x.col === col.id); return `<h3>${esc(col.name)} (${cs.length}${col.wip ? ' / ' + (+col.wip || 0) : ''})</h3>${cs.length ? `<ul>${cs.map(x => `<li>${opisZad(x, C.get(x.id), today, col.done)}</li>`).join('')}</ul>` : `<p>${t('Brak zadań.', 'No tasks.')}</p>`}`; }).join(''));
}
function card(tk, c, today, col) {
  const late = c.e < today && !col.done && c.progress < 100; const soon = !late && !col.done && c.e - today <= 2;
  const ck = tk.check || []; const ckd = ck.filter(x => x.done).length; const par = tk.parent && KP.task(tk.parent);
  return `<div class="kb-card${V.sel === tk.id ? ' sel' : ''}" data-id="${esc(tk.id)}" style="--tc:${KP.colorOf(tk)}">${par ? `<div class="kb-par">${esc(par.name)}</div>` : ''}<div class="kb-t">${tk.ms ? '◆ ' : ''}${esc(tk.name)}</div>${(tk.tags || []).length ? `<div class="kb-tags">${tk.tags.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}${c.progress > 0 && c.progress < 100 ? `<div class="kb-prog"><i style="width:${c.progress}%"></i></div>` : ''}<div class="kb-meta"><span class="kb-date${late ? ' late' : soon ? ' soon' : ''}" title="${t('Termin', 'Due')}">📅 ${KP.fmtShort(c.e)}</span>${ck.length ? `<span class="${ckd === ck.length ? 'ok' : ''}">☑ ${ckd}/${ck.length}</span>` : ''}${(tk.deps || []).length ? `<span title="${t('Czeka na', 'Waits for')}: ${esc(tk.deps.map(d => (KP.task(d) || {}).name).join(', '))}">🔗 ${tk.deps.length}</span>` : ''}${tk.notes ? '<span>📝</span>' : ''}${tk.prio === 'high' ? `<span class="prio" title="${t('Wysoki priorytet', 'High priority')}">🔥</span>` : tk.prio === 'low' ? '<span class="prio low">⬇</span>' : ''}<span class="kb-av">${avatars(tk)}</span></div></div>`;
}
/* --- przeciąganie kart --- */
let K = null;
function kbDown(ev) {
  const c = ev.target.closest('.kb-card'); if (!c || ev.button !== 0) return; if (ev.target.closest('button')) return;
  K = { id: c.dataset.id, el: c, sx: ev.clientX, sy: ev.clientY, started: false };
}
function kbMove(ev) {
  if (!K) return; if (!K.started) { if (Math.hypot(ev.clientX - K.sx, ev.clientY - K.sy) < 6) return; K.started = true; const r = K.el.getBoundingClientRect(); K.dx = K.sx - r.left; K.dy = K.sy - r.top; K.ghost = K.el.cloneNode(true); K.ghost.classList.add('kb-ghost'); K.ghost.style.width = r.width + 'px'; document.body.appendChild(K.ghost); K.ph = document.createElement('div'); K.ph.className = 'kb-ph'; K.ph.style.height = r.height + 'px'; K.el.after(K.ph); K.el.style.display = 'none'; document.body.classList.add('kb-dragging'); }
  K.ghost.style.left = ev.clientX - K.dx + 'px'; K.ghost.style.top = ev.clientY - K.dy + 'px';
  const under = document.elementFromPoint(ev.clientX, ev.clientY); const list = under && (under.closest('.kb-list') || (under.closest('.kb-col') && under.closest('.kb-col').querySelector('.kb-list'))); if (!list) return;
  const cards = [...list.querySelectorAll('.kb-card')].filter(x => x !== K.el); let before = null; for (const x of cards) { const r = x.getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { before = x; break; } }
  if (before) list.insertBefore(K.ph, before); else list.appendChild(K.ph);
  // automatyczne przewijanie tablicy
  const box = $('#viewKanban'); const br = box.getBoundingClientRect(); if (ev.clientX > br.right - 50) box.scrollLeft += 14; if (ev.clientX < br.left + 50) box.scrollLeft -= 14;
}
function kbUp() {
  if (!K) return; const k = K; K = null;
  if (!k.started) { if (V.sel !== k.id) V.select(k.id, true); return; }
  document.body.classList.remove('kb-dragging'); k.ghost.remove(); const list = k.ph.parentElement; const colId = list.dataset.list; const order = [...list.children].map(x => (x === k.ph ? k.id : x.dataset.id)).filter(Boolean);
  KP.change(() => { const tk = KP.task(k.id); const from = tk.col; if (from !== colId) KP.setCol(tk, colId); order.forEach((id, i) => { const x = KP.task(id); if (x) x.ord = i * 10; }); const c = KP.col(colId); if (c.wip && order.length > c.wip) KP.ui.toast('⚠️ ' + t(`Kolumna „${c.name}” ma limit ${c.wip} kart (WIP).`, `Column “${c.name}” has a limit of ${c.wip} cards (WIP).`)); }, { noSchedule: true });
}

/* ======================= KALENDARZ ======================= */
function renderCal() {
  const el = $('#viewCal'); const v = view(); if (!v.cal) { const [y, m] = KP.ymd(KP.todayN()); v.cal = [y, m]; } const [y, m] = v.cal.map(Number);
  const first = Math.round(Date.UTC(y, m, 1) / 864e5); const start = first - KP.dow(first); const C = KP.calc(); const today = KP.todayN();
  const leaves = KP.P.tasks.filter(x => !KP.isGroup(x) && match(x)).sort((a, b) => C.get(a.id).s - C.get(b.id).s);
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = start + i; const [, mm, dd] = KP.ymd(d); const out = mm !== m; const we = !KP.isWork(d); const hol = KP.holidayName(d);
    const list = leaves.filter(x => { const c = C.get(x.id); return c.s <= d && c.e >= d && (KP.isWork(d) || c.dur === 0); });
    cells += `<div class="cal-d${out ? ' out' : ''}${we ? ' we' : ''}${d === today ? ' today' : ''}"><div class="cal-n">${dd}${hol ? `<span class="cal-hol" title="${esc(hol)}">${esc(hol)}</span>` : ''}</div>${list.slice(0, 4).map(x => { const c = C.get(x.id); const st = c.s === d || KP.dow(d) === 0; return `<div class="cal-t${V.sel === x.id ? ' sel' : ''}${c.e === d ? ' end' : ''}${st ? ' st' : ''}" data-id="${esc(x.id)}" style="--tc:${KP.colorOf(x)}" title="${esc(x.name)} · ${KP.fmtD(c.s)}–${KP.fmtD(c.e)}">${st ? (x.ms ? '◆ ' : '') + esc(x.name) : '&nbsp;'}</div>`; }).join('')}${list.length > 4 ? `<div class="cal-more">+${list.length - 4}</div>` : ''}</div>`;
  }
  el.innerHTML = `<div class="cal"><div class="cal-top"><button class="btn sm" data-cal="-1">◀</button><b>${KP.MONF()[m]} ${y}</b><button class="btn sm" data-cal="1">▶</button><button class="btn sm" data-cal="0">${t('Dziś', 'Today')}</button></div><div class="cal-g">${KP.DOWS().map(x => `<div class="cal-h">${x}</div>`).join('')}${cells}</div></div>`;
  const dni = []; for (let d = first; KP.ymd(d)[1] === m; d++) { const hol = KP.holidayName(d), zad = leaves.filter(x => { const c = C.get(x.id); return c.s === d || (c.s < d && c.e >= d && d === first); }); if (hol || zad.length) dni.push(`<h3>${KP.fmtD(d)}${hol ? ', ' + esc(hol) : ''}</h3>${zad.length ? `<ul>${zad.map(x => `<li>${opisZad(x, C.get(x.id), today, false)}</li>`).join('')}</ul>` : ''}`); }
  slowami(`<h2>${t('Kalendarz', 'Calendar')}: ${KP.MONF()[m]} ${y}</h2>${dni.join('') || `<p>${t('W tym miesiącu nic się nie zaczyna.', 'Nothing starts this month.')}</p>`}`);
}

/* ======================= zdarzenia ======================= */
V.init = () => {
  const main = $('#main');
  main.addEventListener('pointerdown', ev => { if (view().tab === 'gantt') ganttDown(ev); else if (view().tab === 'kanban') kbDown(ev); });
  window.addEventListener('pointermove', ev => { if (D) ganttMove(ev); if (K) kbMove(ev); });
  window.addEventListener('pointerup', () => { if (D) ganttUp(); if (K) kbUp(); });
  main.addEventListener('click', ev => {
    const caret = ev.target.closest('[data-caret]'); if (caret) { const tk = KP.task(caret.dataset.caret); KP.change(() => { tk.collapsed = !tk.collapsed; }, { noSchedule: true }); return; }
    const row = ev.target.closest('.g-row'); if (row) { if (V.sel !== row.dataset.id || V.selDep) V.select(row.dataset.id, true); return; }
    if (ev.target.closest('[data-add]')) { KP.ui.addTask(); return; }
    const ad = ev.target.closest('[data-addto]'); if (ad) { KP.ui.addTask({ col: ad.dataset.addto }); return; }
    const cm = ev.target.closest('[data-colmenu]'); if (cm) { const r = cm.getBoundingClientRect(); KP.ui.colMenu(cm.dataset.colmenu, r.left, r.bottom + 4); return; }
    if (ev.target.closest('[data-newcol]')) { KP.ui.ask(t('Nazwa nowej kolumny', 'New column name'), t('Nowa kolumna', 'New column'), v => { if (!v.trim()) return; KP.change(() => { const d = KP.P.columns.findIndex(c => c.done); const c = { id: KP.uid('c'), name: v.trim(), color: KP.COLORS[KP.P.columns.length % KP.COLORS.length] }; if (d >= 0) KP.P.columns.splice(d, 0, c); else KP.P.columns.push(c); }, { noSchedule: true }); }); return; }
    const ct = ev.target.closest('.cal-t'); if (ct) { if (V.sel !== ct.dataset.id) V.select(ct.dataset.id, true); return; }
    const cb = ev.target.closest('[data-cal]'); if (cb) { const v = view(); const k = +cb.dataset.cal; if (!k) { const [y, m] = KP.ymd(KP.todayN()); v.cal = [y, m]; } else { let [y, m] = v.cal; m += k; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } v.cal = [y, m]; } KP.render(); KP.app.saveView(); return; }
  });
  main.addEventListener('dblclick', ev => {
    const nm = ev.target.closest('.g-row .gname, .kb-t'); const host = ev.target.closest('[data-id]');
    if (nm && host) { KP.ui.renameInline(host.dataset.id, nm); return; }
    const cn = ev.target.closest('.kb-name'); if (cn) { const id = cn.closest('[data-col]').dataset.col; const c = KP.col(id); KP.ui.ask(t('Nazwa kolumny', 'Column name'), c.name, v => v.trim() && KP.change(() => { c.name = v.trim(); }, { noSchedule: true })); return; }
    const card = ev.target.closest('.kb-card'); if (card) { KP.ui.focusName(); }
  });
};
})();
