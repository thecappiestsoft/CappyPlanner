/* CappyPlanner · aplikacja: start, zapis i odczyt .CappyPlanner, autozapis, ostatnie projekty, język, motyw */
'use strict';
(function () {
const { t, $ } = KP;
const APP = KP.app = {};
const Q = new URLSearchParams(location.search);
const AUTO = 'kapiplanner.autosave', RECENT = 'kapiplanner.recent';
KP.LOGO = (s = 32) => { const id = "lg" + s + Math.random().toString(36).slice(2, 6); return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a3412"/><stop offset=".55" stop-color="#ea580c"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="24" fill="url(#${id})"/><rect x="12" y="12" width="76" height="11" rx="4" fill="#fff" opacity=".22"/><path d="M28 12v66M46 12v66M64 12v66" stroke="#fff" stroke-opacity=".18" stroke-width="1.2"/><rect x="14" y="28" width="30" height="9" rx="4.5" fill="#fff"/><rect x="14" y="28" width="20" height="9" rx="4.5" fill="#fde68a"/><rect x="34" y="42" width="34" height="9" rx="4.5" fill="#fff" opacity=".95"/><path d="M44 32.5h4v9.5" stroke="#fff" stroke-width="2" fill="none"/><path d="M74 54l5 5-5 5-5-5z" fill="#fef3c7"/><rect x="14" y="56" width="22" height="9" rx="4.5" fill="#fff" opacity=".8"/><ellipse cx="60" cy="88" rx="26" ry="4" fill="#000" opacity=".15"/><g transform="translate(42 52) scale(1.15)"><ellipse cx="18" cy="19" rx="16" ry="10" fill="#b98258"/><rect x="6" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="11.5" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><rect x="21" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="26" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><ellipse cx="14" cy="15" rx="10" ry="4" fill="#c8946a" opacity=".55"/><ellipse cx="27" cy="13" rx="9" ry="8" fill="#b98258"/><rect x="28" y="8" width="13" height="13" rx="6" fill="#a3714b"/><ellipse cx="23" cy="6" rx="3.2" ry="2.8" fill="#7a4f31"/><ellipse cx="23" cy="6.4" rx="1.7" ry="1.5" fill="#5d3a22"/><circle cx="29" cy="11.5" r="1.9" fill="#2b1a10"/><circle cx="29.6" cy="10.9" r=".6" fill="#fff"/><ellipse cx="38.6" cy="12.6" rx=".9" ry="1.5" fill="#3b2414"/><circle cx="31.5" cy="16.5" r="2" fill="#ff8fa3" opacity=".5"/><path d="M35 17.5 q2 1.8 4 0" stroke="#5a3a24" stroke-width=".8" fill="none"/></g></svg>`; };

APP.setLang = l => { KP.lang = l; KP.prefs.lang = l; KP.savePrefs(); document.documentElement.lang = l; KP.render(); };
APP.theme = () => { const d = !document.body.classList.contains('dark'); document.body.classList.toggle('dark', d); KP.prefs.dark = d; KP.savePrefs(); };

APP.newProject = (tpl, device) => {
  if (KP.collab.room) KP.collab.leave();
  let P; if (tpl) P = tpl.make(); else { P = KP.newProject(); KP.P = P; P.people = [{ id: 'p1', name: t('Ja', 'Me'), color: '#ea580c' }]; P.tasks.push(KP.newTask(t('Pierwsze zadanie', 'First task'), KP.d2n(P.start), 3, { who: ['p1'] })); }
  KP.P = KP.normalize(P); APP.handle = null; KP.clearHist(); KP.views.sel = null; KP.views.selDep = null; KP.views._scrolled = false; KP.views.filter = { q: '', who: '' }; $('#fQ').value = '';
  KP.collab.reset(); KP.render(); APP.autosave(); if (!tpl) { const Q = KP.P, id = Q.tasks[0].id; setTimeout(() => { if (KP.P === Q && KP.task(id)) KP.views.select(id); }, 30); } // w tym czasie mógł się otworzyć inny projekt
};
APP.loadProject = (obj, name) => {
  try { obj = KP.normalize(obj); } catch (e) { KP.ui.toast('⛔ ' + e.message, 'err'); return; }
  if (KP.collab.room) KP.collab.leave(); KP.P = obj; KP.schedule(); KP.collab.reset(); KP.clearHist(); APP.handle = APP.handle || null; KP.views.sel = null; KP.views.selDep = null; KP.views._scrolled = false; KP.views.filter = { q: '', who: '' }; $('#fQ').value = ''; KP.render();
  APP.autosave(); APP.addRecent(); if (name) KP.ui.toast('📂 ' + t('Otwarto', 'Opened') + ': ' + name);
};
const serialize = () => JSON.stringify(Object.assign({}, KP.P, { format: KP.FORMAT, version: KP.VERSION, app: 'CappyPlanner 1.0 – CappySoft.pl', modified: new Date().toISOString() }));
APP.serialize = serialize;
APP.save = async (asNew) => {
  const data = serialize(); const name = KP.safeName(KP.P.title) + KP.EXT;
  if (window.showSaveFilePicker) { try { if (!APP.handle || asNew) APP.handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'CappyPlanner', accept: { 'application/json': [KP.EXT] } }] }); const w = await APP.handle.createWritable(); await w.write(data); await w.close(); KP.ui.toast('💾 ' + t('Zapisano', 'Saved') + ': ' + APP.handle.name); APP.addRecent(); return; } catch (e) { if (e && e.name === 'AbortError') return; APP.handle = null; } }
  KP.download(name, data, 'application/json'); APP.addRecent(); KP.ui.toast('💾 ' + t('Pobrano plik', 'Downloaded') + ': ' + name);
};
APP.open = async () => {
  if (window.showOpenFilePicker) { try { const [h] = await showOpenFilePicker({ types: [{ description: 'CappyPlanner', accept: { 'application/octet-stream': KP.io.accept.split(',') } }] }); const f = await h.getFile(); if (/\.(?:cappy|kapi)planner$/i.test(f.name)) APP.handle = h; await KP.io.openFile(f); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const i = document.createElement('input'); i.type = 'file'; i.accept = KP.io.accept; i.onchange = () => { if (i.files[0]) KP.io.openFile(i.files[0]); }; i.click();
};
let saveT = 0;
APP.autosave = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(AUTO, serialize()); APP.autoAt = new Date(); } catch (e) { APP.autoAt = null; } KP.ui.status(); }, 700); };
APP.saveView = () => APP.autosave();
APP.hasAutosave = () => { try { return !!localStorage.getItem(AUTO); } catch (e) { return false; } };
APP.savedLabel = () => (APP.autoAt ? `✓ ${t('autozapis', 'autosaved')} ${APP.autoAt.toLocaleTimeString(KP.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: '2-digit', minute: '2-digit' })}` : '');
APP.recent = () => { try { const L = JSON.parse(localStorage.getItem(RECENT)); return Array.isArray(L) ? L.filter(r => KP.isObj(r) && typeof r.data === 'string').map(r => ({ title: KP.text(r.title), at: +r.at || 0, n: +r.n || 0, data: r.data })) : []; } catch (e) { return []; } };
APP.addRecent = () => { try { const data = serialize(); if (data.length > 2500000) return; const L = APP.recent().filter(r => r.title !== KP.P.title); L.unshift({ title: KP.P.title, at: Date.now(), n: KP.P.tasks.length, data }); localStorage.setItem(RECENT, JSON.stringify(L.slice(0, 5))); } catch (e) { } };
APP.openRecent = i => { const r = APP.recent()[i]; if (!r) return; let o = null; try { o = JSON.parse(r.data); } catch (e) { } APP.loadProject(o); };

APP.init = () => {
  const L = [Q.get('lang'), KP.prefs.lang].find(l => l === 'pl' || l === 'en'); KP.lang = L || ((navigator.language || 'pl').startsWith('pl') ? 'pl' : 'en'); document.documentElement.lang = KP.lang;
  if (Q.get('dark') === '1' || (Q.get('dark') !== '0' && KP.prefs.dark)) document.body.classList.add('dark');
  $('#logo').innerHTML = KP.LOGO(30);
  let P = null; try { P = JSON.parse(localStorage.getItem(AUTO)); if (P) P = KP.normalize(P); } catch (e) { P = null; }
  const tp = Q.get('template') && KP.template(Q.get('template')); if (tp) P = KP.normalize(tp.make());
  if (!P) P = KP.normalize(KP.TEMPLATES[0].make());
  KP.P = P; KP.schedule(); P.view.tab = KP.oneOf(Q.get('view'), ['gantt', 'kanban', 'cal'], P.view.tab);
  KP.collab.reset(); KP.ui.init(); KP.render();
  KP.collab.code.boot();
  if (/kp=/.test(location.hash)) KP.ui.joinFlow();
  else if (!Q.get('nostart') && !tp && !KP.prefs.seen) KP.ui.start(true);
  KP.prefs.seen = true; KP.savePrefs();
  window.addEventListener('beforeunload', () => { try { localStorage.setItem(AUTO, serialize()); } catch (e) { } });
};
document.addEventListener('DOMContentLoaded', APP.init);
})();
