/* CappyPlanner · krótki kod i QR do wspólnej pracy (dodatek do collab.js, który działa bez zmian).
   QR niesie zwykły link do pokoju. Krótkiego kodu nie da się zamienić na klucz, więc karta, która go pokazuje, otwiera
   osobny, zaszyfrowany pokój CappyRoom i podaje w nim ten sam link osobom, które wpiszą kod. Kod działa, dopóki ta karta jest otwarta. */
'use strict';
(function () {
const A = window.KP, { t } = A, CO = A.collab, KR = window.CappyRoom;
const KEY = 'kp', HOME = 'https://app.cappysoft.pl/CappyPlanner/', LINK = /#kp=[\w-]{6,40}\.[\w-]{16,64}$/;
const CODE = CO.code = { room: null, busy: false };
const cfg = () => { const own = (A.prefs.brokers || []).filter(Boolean); return Object.assign({ app: 'kapiplanner', joinUrl: HOME, lang: A.lang, nicks: 'generated', rtc: false }, /^https?:$/.test(location.protocol) ? { joinUrl: location.href.split(/[?#]/)[0] } : {}, own.length ? { brokers: own } : {}); };
const hash = () => { const m = LINK.exec(CO.link()); return m ? m[0] : ''; };

/** link do QR: z pliku na dysku prowadzi do publicznej strony, bo telefon nie otworzy cudzego dysku */
CODE.link = () => (/^https?:$/.test(location.protocol) ? CO.link() : HOME + hash());
let last = '', svg = '';
CODE.qr = () => { const l = CODE.link(); if (l !== last) { last = l; svg = KR.qrSvg(l, { title: t('Kod QR z linkiem do pokoju', 'QR code with the room link') }); } return svg; };
CODE.looksLike = s => !!KR.parseJoin(s);

function use(room) { CODE.room = room; room.setState({ link: hash() }); room.on('end', () => { if (CODE.room === room) CODE.room = null; }); }
CODE.start = async () => { if (CODE.room || CODE.busy || !CO.room) return; CODE.busy = true; try { const r = await KR.create(cfg()); if (CO.room) use(r); else r.end(); } catch (e) { A.ui.toast('⛔ ' + KR.errorText(e, A.lang), 'err'); } CODE.busy = false; };
CODE.stop = () => { const r = CODE.room; CODE.room = null; if (r) r.end(); };
/** wpisany kod → link → zwykłe dołączenie */
CODE.join = async text => {
  A.ui.toast('🔎 ' + t('Szukam pokoju…', 'Looking for the room…'));
  try {
    const r = await KR.join(text, cfg()); const link = String((r.state || {}).link || ''); try { r.leave(); } catch (e) { }
    if (!LINK.test(link)) throw new KR.RoomError('not-found'); A.ui.joinFlow(link); return true;
  } catch (e) { A.ui.toast('⛔ ' + KR.errorText(e, A.lang), 'err'); return false; }
};

/* wyjście z pokoju kończy też kod; po odświeżeniu strony ten sam kod działa dalej */
const leave = CO.leave; CO.leave = quiet => { CODE.stop(); leave(quiet); };
CODE.boot = async () => {
  if (KR.support()) return; if (KR.parseJoin(location.hash)) { const h = location.hash; history.replaceState(null, '', location.href.split('#')[0]); return CODE.join(h); }
  try { const r = await KR.resumeHost(cfg()); if (!r) return; if ((r.state || {}).link && r.state.link === (/#kp=/.test(location.hash) ? location.hash : '')) { for (let i = 0; i < 100 && !CO.room; i++) await new Promise(f => setTimeout(f, 100)); if (CO.room && hash() === r.state.link) return use(r); } r.end(); } catch (e) { }
};
window.addEventListener('hashchange', () => { if (/^#kr=/.test(location.hash)) CODE.boot(); });

CODE.html = () => {
  const r = CODE.room, no = KR.support();
  return `<div class="co-code"><button type="button" class="co-qr" data-co="big" title="${t('Powiększ kod QR', 'Enlarge the QR code')}" aria-label="${t('Powiększ kod QR', 'Enlarge the QR code')}">${CODE.qr()}</button><div>${r
    ? `<span>${t('Kod pokoju', 'Room code')}</span><strong class="co-num">${r.displayCode}</strong><p class="hint">${t('Wpisuje się go w 👥 Razem. Działa, dopóki ta karta jest otwarta.', 'Type it in 👥 Together. It works while this tab stays open.')}</p><button class="btn" data-co="code-off">${t('Wyłącz kod', 'Turn the code off')}</button>`
    : `<p>${t('Zeskanuj telefonem albo pokaż krótki kod do wpisania na komputerze.', 'Scan with a phone, or show a short code to type on a computer.')}</p><button class="btn" data-co="code-on"${CODE.busy || no ? ' disabled' : ''}>🔢 ${CODE.busy ? t('Przygotowuję kod…', 'Preparing the code…') : t('Pokaż krótki kod', 'Show a short code')}</button>`}</div></div>`;
};
CODE.click = async (k, m, draw) => { if (k === 'big') m.classList.toggle('co-big'); if (k === 'code-on') { const p = CODE.start(); draw(m); await p; if (document.body.contains(m)) draw(m); } if (k === 'code-off') { CODE.stop(); draw(m); } };
})();
