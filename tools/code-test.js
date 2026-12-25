#!/usr/bin/env node
/* node tools/code-test.js   Krótki kod i QR do wspólnej pracy: Chrome lub Edge, lokalny przekaźnik, bez internetu. */
'use strict';
const path = require('path'), { run, wait } = require('./browser.js'), ROOT = path.join(__dirname, '..');
const NS = 'KP', KEY = 'kp', PREFS = 'kapiplanner.prefs', CODE = NS + '.collab.code', ROOM = NS + '.collab.room';
const open = async (b, name, file = 'index.html') => {
  const port = b.page('').match(/broker=(\d+)/)[1], url = file === 'index.html' ? b.page(file) : b.file(file), T = await b.tab(url);
  await T.ev(`localStorage.setItem(${JSON.stringify(PREFS)},JSON.stringify({me:{id:'u${name}',name:'${name}',color:'#0f766e'},seen:true,lang:'pl',brokers:['ws://127.0.0.1:${port}']}))`); await T.reload(); await T.until(`window.${NS}&&${NS}.P&&${CODE}`); return T;
};
const dialog = T => T.ev(NS + '.ui.collabDlg()');
const type = (T, v) => T.ev(`(()=>{document.querySelector('[data-co="link"]').value=${JSON.stringify(v)};document.querySelector('[data-co="join"]').click()})()`);
const title = NS + '.P.title', together = (T, n = 1) => T.until(`${NS}.collab.peers.size>=${n}`);
run(ROOT, {
  async kod(b, ok) {
    const A = await open(b, 'Ala'); await A.ev(`${title}='Wspólne ognisko';0`); await dialog(A); await A.click('🔗'); await A.until(ROOM); await A.until('document.querySelector(".co-qr svg")'); const link = await A.ev(NS + '.collab.link()'); ok(new RegExp('#' + KEY + '=[\\w-]+\\.[\\w-]+$').test(link) && await A.ev(`${CODE}.link()===${JSON.stringify(link)}`), 'QR niesie zwykły link do pokoju'); await A.shot('CappyPlanner-qr', 1280, 800);
    await A.click('🔢'); await A.until('document.querySelector(".co-num")'); const code = await A.ev('document.querySelector(".co-num").textContent'); ok(/^[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(code), 'krótki kod ' + code); await A.shot('CappyPlanner-kod', 1280, 800); ok(!(await A.wide()), 'okno z kodem: 320, 375, 768 px'); await A.shot('CappyPlanner-kod-tel', 375, 740, true); await A.size(1280, 800);
    const B = await open(b, 'Olek'); await dialog(B); await type(B, code.toLowerCase().replace('-', ' ')); await B.until(`${title}==='Wspólne ognisko'`); await together(A); ok(true, 'dołączenie krótkim kodem, wpisanym małymi literami i ze spacją');
    ok(await B.ev(`${NS}.collab.link().split('#')[1]`) === link.split('#')[1], 'po kodzie ten sam pokój i ten sam klucz'); await B.ev(`${NS}.change(()=>{${title}='Zmiana Olka'})`); await A.until(`${title}==='Zmiana Olka'`); ok(true, 'zmiana wraca do autora kodu');
    const C = await open(b, 'Ewa'); await C.go(link.replace('#', '&x=1#')); await C.until(`${title}==='Zmiana Olka'`); ok(true, 'dotychczasowy link działa jak dawniej');
    await A.reload(); await A.until(`window.${NS}&&${CODE}.room`, 15000); ok(await A.ev(`${CODE}.room.displayCode`) === code, 'po odświeżeniu ten sam kod');
    const E = await open(b, 'Iza'); await E.go(b.page('index.html', '&y=1') + '#kr=' + code.replace('-', '')); await E.until(`${title}==='Zmiana Olka'`); ok(true, 'wejście ze strony „dołącz” (#kr=)');
    await A.ev(NS + '.collab.leave()'); ok(await A.ev(`!${CODE}.room&&!${ROOM}`), 'wyjście z pokoju kończy kod'); await wait(500); const F = await open(b, 'Jan'); await dialog(F); await type(F, code); await F.until('/Nie znaleziono|nie ma|Nie ma/i.test(document.querySelector("#toasts").innerText)', 20000); ok(await F.ev('!' + ROOM), 'nieaktualny kod: komunikat, projekt bez zmian'); await dialog(F); await type(F, 'to nie kod'); ok(await F.ev('/nie jest kod/i.test(document.querySelector("#toasts").innerText)'), 'zły wpis: komunikat');
  },
  async plik(b, ok) {
    const A = await open(b, 'Ala', 'dist/CappyPlanner.html'); await dialog(A); await A.click('🔗'); await A.until('document.querySelector(".co-qr svg")'); const l = await A.ev(CODE + '.link()'); ok(l.startsWith('https://app.cappysoft.pl/CappyPlanner/#' + KEY + '='), 'z pliku na dysku QR prowadzi do publicznej strony'); await A.click('🔢'); await A.until('document.querySelector(".co-num")'); const code = await A.ev('document.querySelector(".co-num").textContent'); const B = await open(b, 'Olek'); await dialog(B); await type(B, code); await together(A); ok(true, 'kod z pliku na dysku łączy ze stroną');
  }
});
