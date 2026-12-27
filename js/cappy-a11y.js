/* cappy-a11y v1 – fragmenty ze wzorca WCAG dla aplikacji CappySoft (kopia lokalna), ten sam plik w CappyMindMap i CappyPlanner.
   Działa na gotowej stronie po każdym rysowaniu. Ładowany jako ostatni. */

// cappy-a11y v1 – announce (dostosowane: gdy otwarte jest okno, komunikat trafia do środka, bo reszta strony jest wtedy wyłączona)
const A11Y_LIVE = {};
function announce(text, urgent = false) {
  const id = urgent ? 'a11y-alert' : 'a11y-polite';
  const el = A11Y_LIVE[id] = A11Y_LIVE[id] || document.getElementById(id);
  if (!el || !text) return;
  clearTimeout(el._t);
  el._t = setTimeout(() => {
    const host = document.querySelector('.modal-wrap .modal') || document.body;
    if (el.parentNode !== host) host.append(el);
    el.textContent = '';
    // krótka przerwa, żeby czytnik ogłosił ten sam tekst ponownie
    el._t = setTimeout(() => { el.textContent = text; }, 50);
  }, 0);
}

(function () {
'use strict';
const NS = window.MM || window.KP, map = !!window.MM, T = (pl, en) => (NS.lang === 'en' ? en : pl), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const set = (e, k, v) => { if (v === null) { if (e.hasAttribute(k)) e.removeAttribute(k); } else if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); };
const clean = s => String(s).replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
const FOC = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]', seen = e => e.getClientRects().length > 0;
const pole = () => document.getElementById(map ? 'stage' : 'main');

/* ---------- opisy i role ---------- */
let scT = 0;
function scrolls() { $$('.modal div, .modal pre, .side, .insp, .views div').forEach(e => { if (e.closest('button')) return; const y = getComputedStyle(e), sc = e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(y.overflowX) || e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(y.overflowY); if (sc && !e.querySelector(FOC) && !e.hasAttribute('tabindex')) { e.tabIndex = 0; e.dataset.a11yS = '1'; e.setAttribute('role', 'group'); e.setAttribute('aria-label', T('Fragment przewijany', 'Scrollable area')); } else if (e.dataset.a11yS && !sc) { e.removeAttribute('tabindex'); delete e.dataset.a11yS; } }); }
function name(e) {
  if (e.labels && e.labels.length) return; if (e.hasAttribute('aria-label') && !e.dataset.a11yL) return;
  let n = e.placeholder || e.title || ''; if (!n) { const s = e.closest('.fld, .row, .row2, .ins-sec, .modal'), h = s && s.querySelector('.ins-h, .mh'); let p = e.previousElementSibling; n = p && p.textContent.trim().length > 1 ? p.textContent : h ? h.textContent : e.id; }
  if (e.dataset.pname !== undefined) n = T('Imię osoby: ', 'Person’s name: ') + e.value; if (e.id === 'fWho') n = T('Pokaż zadania osoby', 'Show tasks of'); if (e.id === 'olTa') n = T('Konspekt mapy', 'Map outline');
  if (!n) n = e.type === 'date' ? T('Data', 'Date') : T('Wartość', 'Value'); if (e.dataset.pf === 'hnew') n = T('Nowy dzień wolny', 'New day off'); n = clean(n).slice(0, 100); if (n) { set(e, 'aria-label', n); e.dataset.a11yL = '1'; }
}
function fix() {
  const p = pole(); if (!p) return;
  set(p.parentElement, 'role', 'main'); set(p.parentElement, 'id', p.parentElement.id || 'tresc'); if (!p.parentElement.hasAttribute('tabindex')) p.parentElement.tabIndex = -1;
  set(p, 'role', 'application'); set(p, 'aria-label', (map ? T('Mapa myśli. ', 'Mind map. ') : T('Plan zadań. ', 'Task plan. ')) + stan()); set(p, 'aria-describedby', 'a11y-pole');
  let h = document.getElementById('a11y-pole'); if (!h) { h = document.createElement('p'); h.id = 'a11y-pole'; h.className = 'a11y-pole'; p.append(h); }
  const ht = map ? T('Strzałki: tematy · Tab: nowy podrzędny · Enter: nowy obok · F2: tekst · Esc, potem Tab: wyjście z mapy', 'Arrows: topics · Tab: new subtopic · Enter: new sibling · F2: text · Esc, then Tab: leave the map') : T('Strzałki: zadania i daty · Enter: nowe zadanie · F2: nazwa · Tab: wcięcie · Esc, potem Tab: wyjście z planu', 'Arrows: tasks and dates · Enter: new task · F2: name · Tab: indent · Esc, then Tab: leave the plan'); if (h.textContent !== ht) h.textContent = ht;
  $$('aside').forEach(e => { set(e, 'role', 'region'); set(e, 'aria-label', T('Właściwości', 'Properties')); }); $$('.brand .bn').forEach(e => { set(e, 'role', 'heading'); set(e, 'aria-level', 1); });
  $$('.bar').forEach(e => { set(e, 'role', 'region'); set(e, 'aria-label', T('Widok i filtry', 'View and filters')); }); $$('.pages').forEach(e => { set(e, 'role', 'region'); set(e, 'aria-label', T('Arkusze', 'Sheets')); }); $$('.toasts').forEach(e => { set(e, 'role', 'region'); set(e, 'aria-label', T('Powiadomienia', 'Notifications')); });
  $$('.tb-menus').forEach(e => set(e, 'aria-label', T('Menu', 'Menu'))); $$('.tb-menu').forEach(e => { set(e, 'aria-haspopup', 'menu'); set(e, 'aria-expanded', e.classList.contains('open')); });
  $$('.vtabs').forEach(e => { set(e, 'role', 'group'); set(e, 'aria-label', T('Widok', 'View')); }); $$('.vt').forEach(e => set(e, 'role', null));
  $$('.seg button, .side-tabs button, .icons button, .sw, .th-card, .lay, .vt, .pg:not(.add), .tog, .exp-f, button[data-f]').forEach(e => set(e, 'aria-pressed', e.classList.contains('on')));
  $$('button').forEach(e => { if (e.hasAttribute('aria-label') && !e.dataset.a11yL) return; const has = /[\p{L}\p{N}]/u.test(e.textContent); if (has) { if (e.dataset.a11yL) { e.removeAttribute('aria-label'); delete e.dataset.a11yL; } return; } const n = e.title || (e.dataset.caret !== undefined ? T('Zwiń lub rozwiń grupę', 'Collapse or expand the group') : e.dataset.close !== undefined ? T('Zamknij', 'Close') : e.dataset.icon ? T('Ikona ', 'Icon ') + e.dataset.icon : e.dataset.color ? T('Kolor ', 'Colour ') + e.dataset.color : e.dataset.pcolor !== undefined ? T('Zmień kolor osoby', 'Change the person’s colour') : e.dataset.pdel !== undefined || e.dataset.ckdel !== undefined || e.dataset.deldep !== undefined || e.dataset.hdel !== undefined || e.dataset.cmdel !== undefined ? T('Usuń', 'Remove') : e.textContent.trim()); if (n) { set(e, 'aria-label', n); e.dataset.a11yL = '1'; } });
  $$('input:not([type=hidden]):not([type=file]), select, textarea').forEach(name);
  $$('.modal[role=dialog]').forEach(m => { const t = m.querySelector('.mh, h1, h2'); set(m, 'aria-label', t ? clean(t.textContent).replace(/✕/g, '').trim() || 'Cappy' : document.title); });
  clearTimeout(scT); scT = setTimeout(scrolls, 120);
}

/* ---------- co jest zaznaczone ---------- */
function stan() {
  try {
    if (map) { const n = NS.ed.sel1(); if (!n) return T('Nic nie jest zaznaczone.', 'Nothing is selected.'); const p = NS.parentOf(n.id), c = n.ch.length; return (n.text || T('pusty temat', 'empty topic')) + (p ? T(', pod: ', ', under: ') + p.text : T(', temat główny', ', central topic')) + (c ? T(', podrzędnych: ', ', subtopics: ') + c + (n.fold ? T(' (zwinięte)', ' (collapsed)') : '') : '') + (n.note ? T(', ma notatkę', ', has a note') : ''); }
    const k = NS.views.sel && NS.task(NS.views.sel); if (!k) return T('Nic nie jest zaznaczone.', 'Nothing is selected.'); const c = NS.calc().get(k.id), col = NS.col(k.col); return k.name + ', ' + NS.fmtD(c.s) + ' – ' + NS.fmtD(c.e) + ', ' + Math.round(c.progress || 0) + '%' + (col && !NS.isGroup(k) ? ', ' + col.name : '') + ((k.who || []).length ? ', ' + k.who.map(NS.person).filter(Boolean).map(x => x.name).join(', ') : '');
  } catch (e) { return ''; }
}
let was = '', kbd = false; const tell = () => { const s = stan(); if (s === was) return; was = s; if (kbd && wPolu(document.activeElement)) announce(s); };
const o1 = NS.render; NS.render = function () { const r = o1.apply(this, arguments); tell(); return r; };
const o2 = NS.ui.toast; NS.ui.toast = function (m) { announce(clean(m)); return o2.apply(this, arguments); };

/* ---------- fokus: okna, menu, panel po przerysowaniu ---------- */
const keyOf = e => e.id ? '#' + CSS.escape(e.id) : Object.keys(e.dataset).filter(k => !k.startsWith('a11y')).map(k => '[data-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + '="' + CSS.escape(e.dataset[k]) + '"]').join('');
let last = null, okno = null, opener = null, menu = null, menuOp = null, ost = '';
const mem = e => { if (!(e instanceof Element) || e === document.body) return; const k = keyOf(e); last = { el: e, key: k, n: k ? $$(k).indexOf(e) : -1, s: 'selectionStart' in e ? [e.selectionStart, e.selectionEnd] : null }; ost = e.id; };
const wroc = o => { const e = o && (o.el.isConnected && seen(o.el) ? o.el : o.key && ($$(o.key)[Math.max(0, o.n)] || $$(o.key)[0])); return e && !e.disabled && seen(e) ? e : null; };
addEventListener('keydown', () => { kbd = true; }, true); addEventListener('pointerdown', e => { kbd = false; const p = pole(); if (p && p.contains(e.target) && !e.target.closest('button, input, textarea, select, a')) { ost = p.id; setTimeout(() => { if (document.activeElement === document.body) p.focus({ preventScroll: true }); }); } }, true);
document.addEventListener('focusin', e => mem(e.target)); for (const n of ['keyup', 'input']) document.addEventListener(n, e => { if (last && e.target === last.el) mem(e.target); });
// wyjście z pola bez nowego celu (np. Enter zatwierdza nazwę): dalej działają klawisze mapy albo planu
let wyszedl = null; document.addEventListener('focusout', e => { const t = e.target; if (!e.relatedTarget && t.isConnected && t.matches('input, textarea, select') && !document.querySelector('.modal-wrap .modal')) { wyszedl = t; setTimeout(() => { if (wyszedl === t && lost()) { if (last && last.el === t) last = null; ost = pole().id; } }); } }); document.addEventListener('focusin', () => { wyszedl = null; });
const lost = () => document.activeElement === document.body || !document.activeElement;
function refocus() {
  const m = document.querySelector('.modal-wrap .modal'), mn = document.querySelector('.menu'), app = document.getElementById('app');
  if (app) app.inert = !!m;
  if (mn && mn !== menu) { if (!menu) menuOp = last; menu = mn; $$('.m-it', mn).forEach(b => { b.tabIndex = -1; }); if (kbd) { const f = mn.querySelector('.m-it:not([disabled])'); if (f) f.focus(); } } else if (!mn && menu) { menu = null; if (!m && lost()) { const e = wroc(menuOp) || pole(); if (e) e.focus({ preventScroll: true }); } if (m && !opener) opener = menuOp; }
  if (m && m !== okno) { if (!okno && !opener) opener = last; okno = m; if (!m.contains(document.activeElement)) { m.tabIndex = -1; m.focus({ preventScroll: true }); } return; }
  if (!m && okno) { okno = null; const o = opener; opener = null; if (lost()) { const e = wroc(o) || (kbd ? pole().parentElement : pole()); if (e) e.focus({ preventScroll: true }); } return; }
  if (wyszedl && last && last.el === wyszedl && lost()) { last = null; ost = pole().id; }
  if (kbd && last && !last.el.isConnected && lost()) { const e = wroc(last); if (e) { const s = last.s; e.focus({ preventScroll: true }); if (s && e.setSelectionRange) try { e.setSelectionRange(...s); } catch (x) { /* pole bez zaznaczenia */ } } else if (m) m.focus({ preventScroll: true }); else pole().focus({ preventScroll: true }); }
}
let q = 0; const mo = new MutationObserver(l => { if (q || l.every(m => m.target.nodeType === 1 && m.target.closest('#a11y-polite, #a11y-alert, #world, #over, #gTip'))) return; q = 1; queueMicrotask(() => { q = 0; try { fix(); refocus(); } catch (e) { console.warn('cappy-a11y', e); } mo.takeRecords(); }); });
const go = () => { mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'title', 'placeholder'] }); fix(); was = stan(); };
if (document.readyState !== 'loading') setTimeout(go); else document.addEventListener('DOMContentLoaded', () => setTimeout(go));

/* ---------- klawiatura ----------
   Skróty mapy i planu działają, gdy fokus jest na mapie albo planie. Na przyciskach Tab, Enter i spacja robią to, co zwykle (2.1.1, 2.1.2, 2.1.4). */
const wPolu = e => { const p = pole(); return e === p || e instanceof Element && p.contains(e) && !e.closest('button, a, input, select, textarea') || (e === document.body || !e) && (ost === p.id || ost === 'ted'); };
let esc = false;
addEventListener('keydown', e => {
  const t = e.target instanceof Element ? e.target : document.body;
  const mn = document.querySelector('.menu'), m = document.querySelector('.modal-wrap .modal');
  if (mn) {
    const l = $$('.m-it:not([disabled])', mn), i = l.indexOf(document.activeElement), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (/^(ArrowDown|ArrowUp|Home|End)$/.test(e.key)) { stop(); (e.key === 'Home' ? l[0] : e.key === 'End' ? l[l.length - 1] : l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]).focus(); return; }
    if (e.key === 'Escape' || e.key === 'Tab') { stop(); NS.ui.closeMenus(); return; }
    if (/^(ArrowLeft|ArrowRight)$/.test(e.key) && document.querySelector('.tb-menu.open')) { stop(); const b = $$('.tb-menu'), j = b.findIndex(x => x.classList.contains('open')); const n = b[(j + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length]; NS.ui.closeMenus(); n.focus(); mem(n); n.click(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && i >= 0) { stop(); l[i].click(); return; }
  }
  if (m) { if (e.key === 'Tab') { const f = $$(FOC, m).filter(seen); if (!f.length) { e.preventDefault(); return; } const a = f[0], b = f[f.length - 1]; if (e.shiftKey && (t === a || t === m)) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && t === b) { e.preventDefault(); a.focus(); } } return; }
  if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key) || t.closest('input, textarea, select')) return;
  if (wPolu(t)) { if (e.key === 'Escape') { esc = true; return; } if (e.key === 'Tab' && esc) { esc = false; e.stopImmediatePropagation(); if (t === document.body) { e.preventDefault(); pole().focus(); } return; } if (e.key !== 'Shift') esc = false; return; }
  if (/^(Delete|Backspace|Escape)$/.test(e.key) || NS.ui.presenting && /^(Arrow|Page|Home|End)/.test(e.key)) return; // usuwanie zaznaczenia i sterowanie prezentacją działają też z przycisku
  if (/^Arrow(Down|Up)$/.test(e.key) && t.matches('.tb-menu')) { e.preventDefault(); t.click(); }
  e.stopImmediatePropagation();
}, true);
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.skip-link')) { e.preventDefault(); pole().focus(); } }, true);
})();
