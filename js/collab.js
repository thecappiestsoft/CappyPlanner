/* CappyPlanner · „kim jestem” na tym urządzeniu i wspólna praca na żywo bez serwera z danymi.
   Tożsamość (imię, kolor) zostaje tylko w tej przeglądarce. Współpraca: dane idą bezpośrednio między przeglądarkami (WebRTC),
   szyfrowane kluczem z części linku po „#”, której nie dostaje żaden serwer. Do zestawienia połączenia (albo gdy sieć blokuje
   połączenie bezpośrednie) służą publiczne brokery MQTT – widzą tylko zaszyfrowane wiadomości i niczego nie zapisują. */
'use strict';
(function () {
const { t, esc, $, color } = KP;
const CO = KP.collab = { room: null, peers: new Map(), forceRelay: false, brokers: ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], bc: true };

/* ============ tożsamość na tym urządzeniu ============ */
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
const b64u = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
KP.me = () => { const p = KP.prefs; if (!p.me || !p.me.id) { p.me = Object.assign({ id: b64u(rnd(6)), name: '', color: KP.COLORS[Math.floor(Math.random() * KP.COLORS.length)] }, p.me || {}); KP.savePrefs(); } return p.me; };
KP.setMe = (name, color) => { const m = KP.me(); m.name = String(name || '').trim().slice(0, 40); if (color) m.color = color; KP.savePrefs(); CO.presence(); };
/** osoba z zespołu projektu, która jest „mną” (po imieniu) */
KP.myPerson = () => { const n = (KP.me().name || '').toLowerCase(); return n ? KP.P.people.find(p => p.name.trim().toLowerCase() === n) || null : null; };

/* ============ śledzenie zmian (podpisy autorów i synchronizacja) ============ */
// Projekt dzielimy na „encje”: zadania, osoby, kolumny, komentarze, ustawienia i kolejności list. Każda ma wersję [zegar, urządzenie];
// wygrywa nowsza (LWW). Dzięki temu zmiany różnych zadań u różnych osób łączą się bez konfliktów.
let ver = new Map(), base = new Map(), clock = 0, fresh = false;
const META = ['title', 'start', 'workdays', 'holidays'];
function extract(P) {
  const m = new Map();
  for (const x of P.tasks) m.set('t:' + x.id, JSON.stringify(x));
  for (const x of P.people) m.set('p:' + x.id, JSON.stringify(x));
  for (const x of P.columns) m.set('c:' + x.id, JSON.stringify(x));
  for (const x of P.comments || []) m.set('k:' + x.id, JSON.stringify(x));
  m.set('m', JSON.stringify(Object.fromEntries(META.map(k => [k, P[k]]))));
  m.set('o:t', JSON.stringify(P.tasks.map(x => x.id))); m.set('o:p', JSON.stringify(P.people.map(x => x.id))); m.set('o:c', JSON.stringify(P.columns.map(x => x.id)));
  return m;
}
function rebuild(P, m) {
  const get = (pre, ord) => { const L = []; const seen = new Set(); for (const id of JSON.parse(m.get(ord) || '[]')) { const v = m.get(pre + id); if (v && !seen.has(id)) { L.push(JSON.parse(v)); seen.add(id); } } for (const [k, v] of m) if (k.startsWith(pre) && !seen.has(k.slice(pre.length))) L.push(JSON.parse(v)); return L; };
  P.tasks = get('t:', 'o:t'); P.people = get('p:', 'o:p'); const cols = get('c:', 'o:c'); if (cols.length) P.columns = cols;
  P.comments = [...m].filter(([k]) => k.startsWith('k:')).map(([, v]) => JSON.parse(v)).sort((a, b) => (a.at < b.at ? -1 : 1));
  if (m.has('m')) Object.assign(P, KP.clean.m(JSON.parse(m.get('m'))));
  return P;
}
const tick = () => (clock = Math.max(clock + 1, Math.floor(Date.now() / 1000)));
const cmp = (a, b) => (a[0] - b[0]) || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
/** nowy lub wczytany projekt: wszystko jest „bazą” */
CO.reset = () => { base = extract(KP.P); ver = new Map([...base.keys()].map(k => [k, [0, '']])); fresh = false; };
/** po każdej lokalnej zmianie: podpis autora, nowe wersje, wysłanie zmian.
    Zaległe zmiany innych wczytujemy dopiero po wysłaniu własnych – inaczej własna, jeszcze niewysłana zmiana by przepadła. */
CO.scan = () => { if (CO.busy()) return; sendLocal(); flushQueue(); };
function sendLocal() {
  let cur = extract(KP.P); const items = []; const me = KP.me();
  if (fresh) { base = cur; return; } // czekamy na projekt od reszty pokoju – zastąpi tymczasowy
  for (const [k, v] of cur) if (base.get(k) !== v) {
    if (k.startsWith('t:') && me.name) { const tk = KP.task(k.slice(2)); if (tk) { tk.ed = { n: me.name, c: me.color, at: new Date().toISOString() }; cur.set(k, JSON.stringify(tk)); } }
    const vv = [tick(), me.id]; ver.set(k, vv); items.push([k, cur.get(k), vv]);
  }
  for (const k of base.keys()) if (!cur.has(k)) { const vv = [tick(), me.id]; ver.set(k, vv); items.push([k, null, vv]); }
  base = cur;
  if (items.length && CO.room) broadcast({ t: 'ops', items });
}
/** sprawdza pojedynczą zmianę od innych, zanim trafi do projektu i historii: znany rodzaj, bezpieczny identyfikator (ten z klucza), poprawna treść; null = pomiń */
function cleanItem(it) {
  if (!Array.isArray(it) || typeof it[0] !== 'string') return null; const vv = KP.cleanVersion(it[2]); if (!vv) return null; const k = it[0], v = it[1]; let o;
  if (v != null) { if (typeof v !== 'string') return null; try { o = JSON.parse(v); } catch (e) { return null; } }
  if (k === 'm') return KP.isObj(o) ? [k, JSON.stringify(KP.clean.m(o)), vv] : null;
  if (/^o:[tpc]$/.test(k)) return Array.isArray(o) ? [k, JSON.stringify(o.map(KP.safeId).filter(Boolean)), vv] : null;
  const id = /^[tpck]:/.test(k) && KP.safeId(k.slice(2)); if (!id) return null; const key = k.slice(0, 2) + id; if (v == null) return [key, null, vv];
  const x = KP.isObj(o) && KP.clean[k[0]](Object.assign(KP.plain(o), { id })); return x ? [key, JSON.stringify(x), vv] : null;
}
/** zmiany od innych */
function applyItems(items) {
  sendLocal(); // coś zmienione lokalnie, a jeszcze niewysłane (np. tuż po przeciąganiu) – najpierw to
  const acc = [];
  for (const [k, v, vv] of (Array.isArray(items) ? items : []).map(cleanItem).filter(Boolean)) { clock = Math.max(clock, vv[0]); if (cmp(vv, ver.get(k) || [-1, '']) > 0) { ver.set(k, vv); acc.push([k, v]); } }
  if (!acc.length && !fresh) return false;
  const patch = P => { const m = fresh ? new Map() : extract(P); for (const [k, v] of acc) { if (v == null) m.delete(k); else m.set(k, v); } return rebuild(Object.assign({}, P), m); };
  const view = KP.P.view; let P; try { P = KP.normalize(Object.assign(patch(KP.P), { view })); } catch (e) { console.warn(e); return false; } KP.P = P; P.view = view;
  if (fresh) { fresh = false; KP.clearHist(); KP.views._scrolled = false; }
  else for (const L of [KP.hist.undo, KP.hist.redo]) for (let i = 0; i < L.length; i++) { try { L[i] = JSON.stringify(patch(JSON.parse(L[i]))); } catch (e) { } }
  KP.schedule(); base = extract(KP.P); KP.render(); KP.app.autosave(); return true;
}
let queue = [];
CO.busy = () => document.body.classList.contains('g-dragging') || document.body.classList.contains('kb-dragging') || !!document.querySelector('.inl-ed');
function flushQueue() { if (!queue.length || CO.busy()) return; const q = queue; queue = []; applyItems(q.flat()); }
setInterval(flushQueue, 400);
const fullState = () => { const out = []; for (const [k, vv] of ver) out.push([k, base.get(k) ?? null, vv]); return out; };

/* ============ szyfrowanie (AES-GCM, klucz z linku) ============ */
const enc = new TextEncoder(), dec = new TextDecoder();
async function seal(obj, key) { const iv = rnd(12); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)))); const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out; }
async function open(bytes) { try { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, CO.room.key, bytes.slice(12)); return JSON.parse(dec.decode(pt)); } catch (e) { return null; } }

/* ============ minimalny klient MQTT 3.1.1 przez WebSocket (tylko QoS 0, bez zatrzymywania wiadomości) ============ */
const vlen = n => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return o; };
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const pkt = (h, body) => { const a = new Uint8Array(1 + vlen(body.length).length + body.length); const l = vlen(body.length); a[0] = h; a.set(l, 1); a.set(body, 1 + l.length); return a; };
class Mqtt {
  constructor(url, topic, onMsg, onState) {
    this.url = url; this.topic = topic; this.onMsg = onMsg; this.onState = onState; this.ok = false; this.buf = new Uint8Array(0); this.closed = false; this.tries = 0; this.connect();
  }
  connect() {
    if (this.closed) return; let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.retry(); }
    ws.binaryType = 'arraybuffer'; this.ws = ws;
    ws.onopen = () => { const id = 'kp' + b64u(rnd(8)); ws.send(pkt(0x10, Uint8Array.from([...str('MQTT'), 4, 2, 0, 60, ...str(id)]))); };
    ws.onmessage = e => this.data(new Uint8Array(e.data));
    ws.onclose = () => { this.ok = false; clearInterval(this.ping); this.onState(); this.retry(); };
    ws.onerror = () => { };
  }
  retry() { if (this.closed) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.connect(), Math.min(30000, 1500 * 2 ** this.tries++)); }
  data(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length); b.set(this.buf); b.set(chunk, this.buf.length); this.buf = b;
    for (;;) {
      const B = this.buf; if (B.length < 2) return; let n = 0, mul = 1, i = 1, c; do { if (i >= B.length) return; c = B[i++]; n += (c & 127) * mul; mul *= 128; } while (c & 128);
      if (B.length < i + n) return; const type = B[0] >> 4, body = B.slice(i, i + n); this.buf = B.slice(i + n);
      if (type === 2) { if (body[1] === 0) { this.ok = true; this.tries = 0; this.ws.send(pkt(0x82, Uint8Array.from([0, 1, ...str(this.topic), 0]))); this.ping = setInterval(() => { try { this.ws.send(Uint8Array.from([0xc0, 0])); } catch (e) { } }, 30000); this.onState(); } }
      else if (type === 3) { const tl = (body[0] << 8) | body[1]; let p = 2 + tl; if ((B[0] >> 1) & 3) p += 2; this.onMsg(body.slice(p)); }
    }
  }
  pub(bytes) { if (!this.ok) return false; try { this.ws.send(pkt(0x30, Uint8Array.from([...str(this.topic), ...bytes]))); return true; } catch (e) { return false; } }
  close() { this.closed = true; clearTimeout(this.rt); clearInterval(this.ping); try { this.ws.send(Uint8Array.from([0xe0, 0])); this.ws.close(); } catch (e) { } }
}
CO.Mqtt = Mqtt;

/* ============ kanał zestawiania połączeń (MQTT + karty tej samej przeglądarki) ============ */
const seen = new Set(); const chunks = new Map(); const MAXC = 12000;
async function relayOut(env) {
  const room = CO.room; if (!room) return;
  // duże wiadomości dzielimy na kawałki
  const s = JSON.stringify(env); const parts = s.length > MAXC ? Math.ceil(s.length / MAXC) : 1; const L = [];
  if (parts === 1) L.push(env); else { const id = b64u(rnd(6)); for (let k = 0; k < parts; k++) L.push({ i: b64u(rnd(6)), f: env.f, to: env.to, t: 'ck', id, n: parts, k, d: s.slice(k * MAXC, (k + 1) * MAXC) }); }
  for (const e of L) { const bytes = await seal(e, room.key); let sent = false; CO.stats.tx++; for (const m of room.mq) sent = m.pub(bytes) || sent; if (room.bc) { try { room.bc.postMessage(bytes); } catch (er) { } } if (!sent && room.mq.length && CO.room === room && room.pending.length < 300) room.pending.push(e); }
}
CO.stats = { tx: 0, rx: 0, bad: 0 };
async function relayIn(bytes) { if (!CO.room) return; CO.stats.rx++; const env = await open(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)); if (env) receive(env, 'relay'); else CO.stats.bad++; }
function receive(env, via) {
  if (!KP.isObj(env) || !KP.goodId(env.i) || !KP.goodId(env.f) || seen.has(env.i) || env.f === KP.me().id) return; seen.add(env.i); if (seen.size > 5000) seen.clear();
  if (env.to && env.to !== KP.me().id) return;
  if (env.t === 'ck') { if (!KP.goodId(env.id) || typeof env.d !== 'string' || !Number.isInteger(env.n) || env.n < 1 || env.n > 5000 || !Number.isInteger(env.k) || env.k < 0 || env.k >= env.n) return; if (chunks.size > 200) chunks.clear(); let c = chunks.get(env.id); if (!c) { c = []; chunks.set(env.id, c); } c[env.k] = env.d; if (c.filter(x => x != null).length === env.n) { chunks.delete(env.id); try { receive(JSON.parse(c.join('')), via); } catch (e) { } } return; }
  handle(env, via);
}

/* ============ uczestnicy i WebRTC ============ */
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const peerOf = (id, info) => { let p = CO.peers.get(id); if (!p) { p = { id, name: '?', color: '#94a3b8', sel: null, seen: Date.now(), via: 'relay' }; CO.peers.set(id, p); p.isNew = true; } if (info) Object.assign(p, info); p.seen = Date.now(); return p; };
function handle(env, via) {
  const me = KP.me(); if (env.t === 'hello' && env.j && CO.peers.has(env.f) && !CO.peers.get(env.f).isNew) { const o = CO.peers.get(env.f); try { o.pc && o.pc.close(); } catch (e) { } CO.peers.delete(env.f); } // ktoś wrócił po odświeżeniu
  const p = peerOf(env.f);
  if (env.n !== undefined) Object.assign(p, { name: String(env.n || '?').slice(0, 40), color: /^#[0-9a-f]{3,8}$/i.test(env.c) ? env.c : '#94a3b8', sel: KP.safeId(env.s) || null });
  if (p.isNew) { p.isNew = false; send(p, { t: 'hello', n: me.name, c: me.color, s: KP.views.sel }); send(p, { t: 'ops', items: fullState(), full: 1 }); if (!CO.forceRelay && me.id < p.id) startRtc(p, true); KP.ui.toast('👋 ' + t(`${p.name} dołącza do projektu`, `${p.name} joined the project`)); }
  if (env.t === 'ops') { const it = Array.isArray(env.items) ? env.items : []; if (CO.busy()) queue.push(it); else applyItems(it); if (env.full) CO.synced = true; }
  if (env.t === 'sdp') rtcSdp(p, env.d); if (env.t === 'ice') { if (p.pc) p.pc.addIceCandidate(env.c).catch(() => { }); }
  if (env.t === 'bye') { drop(p); }
  CO.renderPeers();
}
function startRtc(p, offerer) {
  if (p.pc || typeof RTCPeerConnection === 'undefined') return;
  const pc = p.pc = new RTCPeerConnection({ iceServers: ICE });
  pc.onicecandidate = e => { if (e.candidate) send(p, { t: 'ice', c: e.candidate.toJSON() }, true); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { try { pc.close(); } catch (e) { } p.pc = null; p.dc = null; p.via = 'relay'; CO.renderPeers(); } };
  const setup = dc => { p.dc = dc; dc.onopen = () => { p.via = 'p2p'; CO.renderPeers(); }; dc.onclose = () => { p.via = 'relay'; p.dc = null; CO.renderPeers(); }; dc.onmessage = e => { try { receive(JSON.parse(e.data), 'p2p'); } catch (er) { } }; };
  if (offerer) { setup(pc.createDataChannel('kp', { ordered: true })); pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => send(p, { t: 'sdp', d: pc.localDescription.toJSON() }, true)).catch(() => { }); }
  else pc.ondatachannel = e => setup(e.channel);
}
async function rtcSdp(p, d) {
  if (CO.forceRelay || !KP.isObj(d)) return;
  if (d.type === 'offer') { if (p.pc) { try { p.pc.close(); } catch (e) { } p.pc = null; } startRtc(p, false); await p.pc.setRemoteDescription(d); const a = await p.pc.createAnswer(); await p.pc.setLocalDescription(a); send(p, { t: 'sdp', d: p.pc.localDescription.toJSON() }, true); }
  else if (p.pc) await p.pc.setRemoteDescription(d).catch(() => { });
}
function drop(p) { try { p.pc && p.pc.close(); } catch (e) { } CO.peers.delete(p.id); KP.ui.toast('🚪 ' + t(`${p.name} wychodzi`, `${p.name} left`)); CO.renderPeers(); }
const envOf = (o, to) => Object.assign({ i: b64u(rnd(8)), f: KP.me().id }, to ? { to } : {}, o);
/** do jednej osoby: bezpośrednio, a gdy się nie da – przez przekaźnik */
function send(p, o, viaRelay) { const env = envOf(o, p.id); if (!viaRelay && p.dc && p.dc.readyState === 'open') { const s = JSON.stringify(env); if (s.length < 60000) { p.dc.send(s); return; } } relayOut(env); }
/** do wszystkich: bezpośrednio do połączonych, jedną wiadomością przez przekaźnik do reszty */
function broadcast(o) {
  if (!CO.room) return; const env = envOf(o); const s = JSON.stringify(env); let relay = !CO.peers.size;
  for (const p of CO.peers.values()) { if (p.dc && p.dc.readyState === 'open' && s.length < 60000) p.dc.send(s); else relay = true; }
  if (relay) relayOut(env);
}

/* ============ pokój: utworzenie, dołączenie, wyjście ============ */
const linkOf = r => location.href.split('#')[0] + '#kp=' + r.id + '.' + r.k;
CO.link = () => (CO.room ? linkOf(CO.room) : '');
async function enter(id, k) {
  const key = await crypto.subtle.importKey('raw', unb64u(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('kapiplanner:' + id))); const topic = 'kapiplanner/v1/' + [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('');
  const custom = (KP.prefs.brokers || []).filter(Boolean); if (custom.length) CO.brokers = custom;
  const room = CO.room = { id, k, key, topic, mq: [], bc: null, pending: [] }; KP.P.room = id; KP.app.autosave();
  room.mq = CO.brokers.map(u => new Mqtt(u, topic, relayIn, () => { flushPending(); CO.renderPeers(); }));
  if (CO.bc && typeof BroadcastChannel !== 'undefined') { room.bc = new BroadcastChannel('kp-' + topic); room.bc.onmessage = e => relayIn(new Uint8Array(e.data)); }
  history.replaceState(null, '', linkOf(room)); CO.presence(true, true);
  clearInterval(CO.hb); CO.hb = setInterval(() => { CO.presence(true); const now = Date.now(); for (const p of [...CO.peers.values()]) if (now - p.seen > 50000) drop(p); }, 15000);
  CO.renderPeers();
}
function flushPending() { if (!CO.room || !CO.room.pending.length) return; const L = CO.room.pending; CO.room.pending = []; L.forEach(relayOut); }
/** obecność: imię, kolor i zaznaczone zadanie */
let presT = 0;
CO.presence = (now, j) => { if (!CO.room) return; clearTimeout(presT); const go = () => { const me = KP.me(); broadcast(Object.assign({ t: 'hello', n: me.name, c: me.color, s: KP.views.sel }, j ? { j: 1 } : {})); }; if (now) go(); else presT = setTimeout(go, 150); };
CO.create = async () => { if (!KP.me().name) return false; CO.reset(); await enter(b64u(rnd(9)), b64u(rnd(16))); return true; };
CO.join = async (hash) => {
  const m = /kp=([\w-]+)\.([\w-]+)/.exec(hash || location.hash); if (!m) return false; if (CO.room && CO.room.id === m[1]) return true; if (CO.room) CO.leave(true);
  if (KP.P.room === m[1]) { CO.reset(); CO.synced = false; } // ten sam pokój po odświeżeniu strony – łączymy z resztą
  else { if (KP.P.tasks.length) KP.app.addRecent(); const P = KP.newProject(); P.title = t('Wspólny projekt…', 'Shared project…'); P.view = KP.P.view; KP.P = KP.normalize(P); KP.clearHist(); KP.views.sel = null; ver = new Map(); base = extract(KP.P); fresh = true; CO.synced = false; KP.render(); }
  await enter(m[1], m[2]); return true;
};
CO.leave = (quiet) => {
  if (!CO.room) return; broadcast({ t: 'bye' }); const r = CO.room; setTimeout(() => { r.mq.forEach(m => m.close()); r.bc && r.bc.close(); }, 300);
  for (const p of CO.peers.values()) { try { p.pc && p.pc.close(); } catch (e) { } } CO.peers.clear(); CO.room = null; delete KP.P.room; KP.app.autosave(); clearInterval(CO.hb); fresh = false;
  history.replaceState(null, '', location.href.split('#')[0]); CO.renderPeers(); if (!quiet) KP.ui.toast('🚪 ' + t('Opuszczono pokój. Projekt został na tym urządzeniu.', 'You left the room. The project stays on this device.'));
};
CO.status = () => { if (!CO.room) return 'off'; const brokers = CO.room.mq.filter(m => m.ok).length; return { brokers, peers: CO.peers.size, p2p: [...CO.peers.values()].filter(p => p.via === 'p2p').length }; };
window.addEventListener('hashchange', () => { if (/kp=/.test(location.hash) && (!CO.room || !location.hash.includes(CO.room.id))) KP.ui.joinFlow(); });
window.addEventListener('beforeunload', () => { if (CO.room) broadcast({ t: 'bye' }); });

/* ============ widok: uczestnicy w pasku i ich zaznaczenia ============ */
CO.renderPeers = () => {
  const box = $('#peers'); if (!box) return; const me = KP.me();
  if (!CO.room) { box.innerHTML = ''; box.style.display = 'none'; $('#collabBtn') && $('#collabBtn').classList.remove('live'); KP.ui.status && KP.ui.status(); return; }
  const st = CO.status(); box.style.display = '';
  box.innerHTML = `<span class="pe me" style="background:${color(me.color, '#475569')}" title="${esc(me.name)} (${t('ty', 'you')})">${esc(KP.initials(me.name))}</span>` + [...CO.peers.values()].map(p => `<span class="pe ${p.via}" style="background:${color(p.color, '#94a3b8')}" title="${esc(p.name)} · ${p.via === 'p2p' ? t('połączenie bezpośrednie 🔒', 'direct connection 🔒') : t('przez przekaźnik 🔒', 'via relay 🔒')}">${esc(KP.initials(p.name))}</span>`).join('') + `<span class="pe-st${st.brokers || CO.room.bc ? '' : ' bad'}" title="${t('Połączenie z przekaźnikiem', 'Relay connection')}: ${st.brokers}/${CO.room.mq.length}">${st.brokers ? '●' : '○'}</span>`;
  $('#collabBtn') && $('#collabBtn').classList.add('live'); CO.marks(); KP.ui.status && KP.ui.status();
};
/** obwódki zadań zaznaczonych przez innych */
CO.marks = () => {
  document.querySelectorAll('.peer-mark').forEach(el => { el.classList.remove('peer-mark'); el.style.removeProperty('--peer'); el.removeAttribute('data-peer'); });
  if (!CO.room) return;
  for (const p of CO.peers.values()) { if (!p.sel) continue; const id = CSS.escape(p.sel); document.querySelectorAll(`.g-row[data-id="${id}"], .kb-card[data-id="${id}"], .cal-t[data-id="${id}"]`).forEach(el => { el.classList.add('peer-mark'); el.style.setProperty('--peer', color(p.color, '#94a3b8')); el.dataset.peer = p.name; }); }
};
})();
