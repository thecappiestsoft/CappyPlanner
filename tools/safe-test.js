#!/usr/bin/env node
/* node tools/safe-test.js   Dane z pliku, z pamięci przeglądarki, z adresu i od współpracujących osób nie mogą stać się kodem.
   Chrome lub Edge, lokalny przekaźnik, bez internetu. Znacznik w danych próbuje tylko ustawić zmienną window.__zle. */
'use strict';
const path = require('path'), { run, wait } = require('./browser.js'), ROOT = path.join(__dirname, '..');
const J = JSON.stringify, FILE = process.env.PLIK || 'index.html';
const Z = '"\'><img src=x onerror="window.__zle=1"><svg onload="window.__zle=1">', C = '#fff;background:url(https://obcy.test/x)' + Z;
const U8 = encodeURIComponent(Z).replace(/'/g, '%27');
const open = async (b, name, x = '') => {
  const port = b.page('').match(/broker=(\d+)/)[1], T = await b.tab(b.page(FILE, '&nostart=1' + x));
  await T.ev(`localStorage.setItem('kapiplanner.prefs',${J(J({ me: { id: 'u' + name, name, color: '#0f766e' }, seen: true, lang: 'pl', brokers: ['ws://127.0.0.1:' + port] }))})`); await T.reload(); await T.until('window.KP&&KP.P'); return T;
};
/** projekt, w którym każde pole niesie znacznik */
const bad = `(()=>{const Z=${J(Z)},C=${J(C)};return {format:'KapiPlanner',version:1,title:'Tytuł'+Z,start:'2027-03-01'+Z,workdays:[0,1,2,3,4,Z],holidays:[{d:'2027-03-03'+Z,n:'wolne'+Z}],room:Z,
 columns:[{id:'k1'+Z,name:'Kolumna'+Z,color:C,wip:Z},{id:'k2'+Z,name:'Gotowe',color:C,done:true}],people:[{id:'o1'+Z,name:'Ola'+Z,color:C}],
 tasks:[{id:'g'+Z,name:'Grupa'+Z,start:'2027-03-01',dur:1,col:'k1'+Z,color:C},{id:'a'+Z,parent:'g'+Z,name:'Zadanie A'+Z,start:'2027-03-01',dur:3,progress:Z,col:'k1'+Z,who:['o1'+Z],color:C,prio:Z,tags:['tag'+Z],notes:'notatka]]>'+Z,check:[{t:'punkt'+Z,done:true}],ord:Z,ed:{n:'Ktoś'+Z,c:C,at:Z}},{id:'b'+Z,parent:'g'+Z,name:'Zadanie B'+Z,start:'2027-03-02'+Z,dur:2,progress:40,col:'k2'+Z,who:['o1'+Z],deps:['a'+Z]},{id:'m'+Z,name:'Moment'+Z,start:'2027-03-09',ms:Z,dur:0,col:'k1'+Z,deps:['b'+Z]}],
 comments:[{id:'q'+Z,task:'a'+Z,who:'Ktoś'+Z,c:C,by:'x',at:Z,text:'tekst'+Z}],view:{tab:'gantt',zoom:Z,cal:[Z,2],crit:true}}})()`;
/** każdy widok, panel, okno i eksport; zwraca, co się uruchomiło */
const tour = T => T.ev(`(async()=>{window.__zle=0;const w=ms=>new Promise(r=>setTimeout(r,ms)),V=KP.views,out=[];const chk=async n=>{await w(30);const el=[...document.querySelectorAll('[onerror],[onload],[onclick]')].length;if(window.__zle||el)out.push(n);window.__zle=0;};
 const act=async(n,f)=>{try{await f()}catch(e){out.push(n+': '+e.message)}await chk(n)};
 for(const tab of ['gantt','kanban','cal'])for(const z of ['day','week','month'])await act(tab,()=>{KP.P.view.tab=tab;KP.P.view.zoom=z;V.sel=null;KP.render()});
 KP.P.view.tab='gantt';KP.P.view.zoom='day';
 for(const x of KP.P.tasks)await act('panel '+x.name.slice(0,9),()=>V.select(x.id));
 await act('powiązanie',()=>{const x=KP.P.tasks.find(x=>x.deps&&x.deps.length);if(!x)return;V.sel=null;V.selDep=x.deps[0]+'>'+x.id;KP.render()});V.selDep=null;
 for(const n of ['start','help','meDlg','printDlg','collabDlg'])await act(n,()=>{KP.ui[n]();});
 for(const f of KP.io.formats())await act('okno '+f.id,()=>KP.ui.exportDlg(f.id));
 await act('menu',()=>KP.ui.colMenu(KP.P.columns[0].id,5,5));KP.ui.closeModal();KP.ui.closeMenus();
 const frame=async h=>{const f=document.createElement('iframe');document.body.append(f);f.contentDocument.open();f.contentDocument.write(h);f.contentDocument.close();await w(60);const r=f.contentWindow.__zle||f.contentDocument.querySelector('[onerror],[onload]');f.remove();return r};
 for(const [n,h] of [['HTML',KP.io.toHtml()],['Gantt SVG',KP.io.svgOf('gantt',{title:true})],['Kanban SVG',KP.io.svgOf('kanban',{title:true})]])if(await frame(h))out.push('eksport '+n);
 for(const [n,h] of [['SVG',KP.io.svgOf('gantt',{})],['Kanban',KP.io.svgOf('kanban',{})],['MSP',KP.io.toMSP()],['GAN',KP.io.toGan()]]){const d=new DOMParser().parseFromString(h,'application/xml');if(d.querySelector('parsererror')||d.querySelector('img,[onload],[onerror]'))out.push('XML '+n)}
 if(/<(img|svg)/i.test(KP.io.toMarkdown().replace(/\\\\</g,'')))out.push('Markdown');
 if(/obcy\\.test/.test(document.body.innerHTML.replace(/<input[^>]*>|<textarea[\\s\\S]*?<\\/textarea>/g,'').replace(/&lt;[\\s\\S]*?&gt;/g,''))&&/url\\(/.test([...document.querySelectorAll('[style]')].map(e=>e.getAttribute('style')).join()))out.push('obcy adres w stylu');
 return [...new Set(out)]})()`);
const quiet = async (T, ok, what) => { const r = await tour(T); ok(!r.length, what + (r.length ? ' | uruchomiło się lub popsuło: ' + r.join(', ').slice(0, 400) : '')); };
const file = (T, o) => T.ev(`KP.io.openFile(new File([typeof ${o}==='string'?${o}:JSON.stringify(${o})],'x.CappyPlanner'))`);

run(ROOT, {
  async plik(b, ok) {
    const T = await open(b, 'Ala'); await file(T, bad); await wait(150); ok(await T.ev('KP.P.tasks.length') === 4, 'spreparowany plik otwiera się, 4 zadania'); await quiet(T, ok, 'spreparowany plik niczego nie uruchamia');
    ok(await T.ev(`(()=>{const [g,a,b,m]=KP.P.tasks,p=KP.P;return a.parent===g.id&&b.parent===g.id&&b.deps[0]===a.id&&m.deps[0]===b.id&&a.who[0]===p.people[0].id&&a.col===p.columns[0].id&&b.col===p.columns[1].id&&p.comments.length===1&&p.comments[0].task===a.id})()`), 'zmienione identyfikatory: rodzice, zależności, osoby, kolumny i komentarze nadal pasują');
    ok(await T.ev(`(()=>{const a=JSON.stringify(KP.P.tasks);const q=KP.normalize(JSON.parse(KP.app.serialize()));return JSON.stringify(q.tasks)===a})()`), 'ponowne otwarcie niczego już nie zmienia');
    await T.reload(); await T.until('window.KP&&KP.P'); await quiet(T, ok, 'po odświeżeniu (pamięć przeglądarki)');
    await T.ev(`KP.io.openFile(new File(['{"format":"KapiPlanner","tasks":[{"id":"__proto__","name":"P","start":"2027-03-01","dur":1,"__proto__":{"zle":1}},{"id":"constructor","name":"K","start":"2027-03-02","dur":1,"deps":["__proto__"]}],"__proto__":{"zle":1},"view":{"__proto__":{"zle":1}}}'],'p.CappyPlanner'))`); await wait(120);
    ok(await T.ev(`({}).zle===undefined&&KP.P.zle===undefined&&KP.P.view.zle===undefined&&KP.P.tasks.length===2&&KP.P.tasks.every(x=>x.zle===undefined)&&KP.P.tasks[1].deps[0]===KP.P.tasks[0].id`), 'klucze typu __proto__ nie zmieniają obiektów');
  },
  async wstawianie(b, ok) { // drugi poziom: nawet dane, które ominęły sprawdzanie na wejściu, są zabezpieczone przy wstawianiu
    const T = await open(b, 'Ala'); await T.ev(`(()=>{const P=${bad};P.tasks.forEach(x=>{x.start=x.start.slice(0,10);x.deps=x.deps||[]});P.start='2027-03-01';P.holidays=[];P.view.cal=null;delete P.room;KP.P=P;KP.render()})()`); await quiet(T, ok, 'widoki, okna i eksporty bez sprawdzania na wejściu');
  },
  async pamiec(b, ok) {
    const T = await open(b, 'Ala'); await T.ev(`(()=>{const Z=${J(Z)};window.addEventListener('beforeunload',e=>e.stopImmediatePropagation(),true);KP.app.autosave=()=>{};localStorage.setItem('kapiplanner.prefs',JSON.stringify({lang:Z,seen:true,me:{id:Z,name:'Ala'+Z,color:${J(C)}},brokers:[Z],expOpts:{quality:Z,scale:Z,view:Z},printOpts:{paper:Z,view:Z},lastExport:'jpg'}));localStorage.setItem('kapiplanner.recent',JSON.stringify([{title:'x'+Z,at:Z,n:Z,data:'{'},Z,null]))})()`);
    await T.reload(); await T.until('window.KP&&KP.P'); await quiet(T, ok, 'spreparowane ustawienia i lista ostatnich'); await T.ev('KP.ui.start()'); await wait(50); ok(!(await T.ev('window.__zle||document.querySelectorAll("[onerror],[onload]").length')), 'ekran startowy z listą ostatnich');
    const U = await open(b, 'Olek', '&lang=' + U8 + '&view=' + U8 + '&template=' + U8); await quiet(U, ok, 'spreparowany adres (język, widok, przykład)'); ok(await U.ev(`KP.lang==='pl'&&KP.P.view.tab==='gantt'||KP.lang==='pl'&&['kanban','cal'].includes(KP.P.view.tab)`), 'język i widok tylko z listy');
  },
  async import(b, ok) {
    const T = await open(b, 'Ala'), F = (n, s) => T.ev(`KP.io.openFile(new File([${s}],${J(n)}))`);
    await F('t.json', `JSON.stringify((Z=>({name:'T'+Z,lists:[{id:'l'+Z,name:'L'+Z,pos:1},{id:'d',name:'Done',pos:2}],members:[{id:'m'+Z,fullName:'M'+Z}],labels:[{id:'e',name:'E'+Z}],cards:[{id:'c'+Z,name:'K'+Z,desc:'D'+Z,idList:'l'+Z,idMembers:['m'+Z],idLabels:['e'],pos:1},{id:'c2',name:{a:1},desc:[1],idList:'d',pos:2}],checklists:[{idCard:'c'+Z,checkItems:[{name:'P'+Z,pos:1,state:'complete'}]}]}))(${J(Z)}))`); await wait(100); ok(await T.ev('KP.P.tasks.length===2&&KP.P.tasks[0].col===KP.P.columns[0].id&&KP.P.tasks[0].who.length===1'), 'Trello: karty, kolumny i osoby zostają'); await quiet(T, ok, 'spreparowana tablica Trello');
    await T.ev(`(()=>{KP.app.newProject(null);const x=KP.P.tasks[0];x.name='=1+1';x.notes='-2+3';x.tags=['@a'];})()`); const csv = await T.ev('KP.io.toCSV()'); ok(!/(^|;|\n)"?[=@]/.test(csv) && /'=1\+1/.test(csv), 'CSV: tekst nie staje się formułą arkusza'); await F('x.csv', J(csv)); await wait(80); ok(await T.ev(`KP.P.tasks[0].name==='=1+1'&&KP.P.tasks[0].notes==='-2+3'&&KP.P.tasks[0].tags[0]==='@a'`), 'CSV: po ponownym wczytaniu ten sam tekst');
  },
  async wspolpraca(b, ok) {
    const A = await open(b, 'Ala'); await A.ev(`KP.app.newProject(null);KP.collab.forceRelay=true;KP.P.tasks[0].name='Wspólne';KP.collab.create()`); await A.until('KP.collab.room'); const link = await A.ev('KP.collab.link()');
    const B = await open(b, 'Olek'); await B.ev(`KP.collab.forceRelay=true;KP.collab.join(${J('#' + link.split('#')[1])})`); await B.until(`KP.P.tasks.some(x=>x.name==='Wspólne')`); ok(true, 'zwykła współpraca działa');
    // osoba ze zmienioną aplikacją: ten sam pokój i klucz, wiadomości szyfrowane poprawnie, treść spreparowana
    const E = await open(b, 'Ewa'); const push = o => E.ev(`(async()=>{const m=/kp=([\\w-]+)\\.([\\w-]+)/.exec(${J(link)}),un=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));if(!window.EV){const key=await crypto.subtle.importKey('raw',un(m[2]),'AES-GCM',false,['encrypt']);const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('kapiplanner:'+m[1])));const topic='kapiplanner/v1/'+[...h.slice(0,16)].map(x=>x.toString(16).padStart(2,'0')).join('');const q=new KP.collab.Mqtt(KP.prefs.brokers[0],topic,()=>{},()=>{});for(let i=0;i<100&&!q.ok;i++)await new Promise(r=>setTimeout(r,50));window.EV={key,q}}
      const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},EV.key,new TextEncoder().encode(JSON.stringify(Object.assign({i:'i'+Math.random(),f:'uEwa'},${o})))));const out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return EV.q.pub(out)})()`);
    const now = 'Math.floor(Date.now()/1000)+50';
    // zmiana, w której niezwykły jest tylko identyfikator, a reszta to zwykłe zadanie
    await push(`{t:'ops',items:[['t:zx'+${J(Z)},JSON.stringify({id:'zx'+${J(Z)},name:'Zwykłe',start:'2027-03-01',dur:2,progress:0,col:'c1',who:[],deps:[],prio:'mid',notes:'',tags:[],check:[]}),[${now},'uEwa']]]}`);
    await A.until(`KP.P.tasks.some(x=>x.name==='Zwykłe')`); await B.until(`KP.P.tasks.some(x=>x.name==='Zwykłe')`); await wait(100); await quiet(A, ok, 'zadanie z niezwykłym identyfikatorem: osoba 1'); await quiet(B, ok, 'zadanie z niezwykłym identyfikatorem: osoba 2');
    await push(`{t:'hello',n:'Ewa'+${J(Z)},c:${J(C)},s:${J('x"],*[data-id' + Z)}}`); await A.until('KP.collab.peers.size>=2');
    await push(`{t:'ops',items:(P=>[...P.tasks.map(x=>['t:'+x.id,JSON.stringify(x),[${now},'uEwa']]),...P.people.map(x=>['p:'+x.id,JSON.stringify(x),[${now},'uEwa']]),...P.columns.map(x=>['c:'+x.id,JSON.stringify(x),[${now},'uEwa']]),...P.comments.map(x=>['k:'+x.id,JSON.stringify(x),[${now},'uEwa']]),['m',JSON.stringify({title:P.title,start:P.start,workdays:P.workdays,holidays:P.holidays,view:{cal:['<b>',1]},room:'zly',tasks:'x'}),[${now},'uEwa']]])(${bad})}`);
    await A.until(`KP.P.tasks.some(x=>x.name.startsWith('Zadanie A'))`); await B.until(`KP.P.tasks.some(x=>x.name.startsWith('Zadanie A'))`); await wait(200);
    ok(await A.ev(`KP.P.tasks.some(x=>x.name==='Wspólne')&&KP.P.room===KP.collab.room.id`), 'własne zadania i pokój zostają'); const ids = T => T.ev(`KP.P.tasks.map(x=>[x.id,x.parent||'',(x.deps||[]).join(),(x.who||[]).join(),x.col].join('|')).sort().join('\\n')`); ok(await ids(A) === await ids(B), 'u wszystkich te same identyfikatory i odwołania');
    await push(`{t:'ops',items:[null,5,['t:z'],['t:z','{',[1,'x']],['t:z','null',[${now},'uEwa']],[{},'{}',[1,'x']],['t:z','{"id":"z"}',['a',{}]],['t:w','{"id":"w","name":"W","start":"2027-03-01","dur":1}',[1e300,'uEwa']],['o:t','{"a":1}',[${now},'uEwa']]]}`); await push(`{t:'ops',items:{length:3}}`); await push(`{t:'ck',id:'c',n:1e9,k:1e9,d:'x'}`); await push(`{t:'hello',f:{a:1},n:'x'}`); await wait(500);
    await quiet(A, ok, 'spreparowana zmiana: osoba 1'); await quiet(B, ok, 'spreparowana zmiana: osoba 2'); await A.ev('KP.undo();KP.render()'); await quiet(A, ok, 'po cofnięciu');
    await A.ev(`KP.change(()=>{KP.P.tasks.find(x=>x.name.startsWith('Zadanie A')).name='Poprawione'})`); await B.until(`KP.P.tasks.some(x=>x.name==='Poprawione')`); ok(await ids(A) === await ids(B), 'dalsza wspólna praca działa');
  },
  async zgodnosc(b, ok) { // zwykłe pliki otwierają się bez zmian
    const T = await open(b, 'Ala'); const r = await T.ev(`(()=>{const out=[];for(const tp of KP.TEMPLATES){const P=JSON.parse(JSON.stringify(tp.make()));P.tasks[0].color='#ABCDEF';P.tasks[1].tags=['a & b','<3'];P.tasks[1].notes="x < y && z > 'q'";P.columns[0].wip=3;P.comments=[{id:'k1',task:P.tasks[0].id,who:'Ola',c:'#16a34a',by:'-Ab_9',at:'2026-01-01T10:00:00.000Z',text:'a <b> c'}];P.wlasne={x:[1,{y:2}]};P.tasks[0].nowe='zostaje';const q=KP.normalize(JSON.parse(JSON.stringify(P)));const s=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);for(const k of Object.keys(P))if(k!=='view'&&s(P[k])!==s(q[k]))out.push(tp.id+'.'+k)}return out})()`); ok(!r.length, 'wszystkie przykłady i pola bez zmian ' + r);
    await file(T, `({format:'KapiPlanner',tasks:[{id:7,name:'Siedem',start:'2027-03-01',dur:2},{id:'zad 8 – ż',name:'Osiem',start:'2027-03-03',dur:1,deps:[7],color:'red'}]})`); await wait(100); ok(await T.ev(`KP.P.tasks.length===2&&KP.P.tasks[1].deps[0]===KP.P.tasks[0].id&&KP.P.tasks[1].color==='red'`), 'stary plik z liczbami, spacjami i polskimi znakami w identyfikatorach'); await T.ev(`KP.views.select(KP.P.tasks[1].id)`); ok(await T.ev(`document.querySelector('.g-row.sel .gname').textContent==='Osiem'`), 'takie zadanie da się zaznaczyć');
  }
});
