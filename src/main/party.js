'use strict';
// Freunde-Party: Wer denselben Einladungscode hat, sieht die Schleime der anderen. Alles, was von Freunden kommt, wird
// geprüft und begrenzt; Freunde können nie Befehle auf diesem PC ausführen.
const crypto = require('crypto'); const { shell, clipboard } = require('electron'); const { EventEmitter } = require('events');
const { Room, newCode, findCode } = require('./net'), sites = require('./actions/sites'), apps = require('./actions/apps'), { best, norm } = require('./fuzzy');
const SITE = 'https://cmmielhcs.github.io/schleimi/', MAX = 7;
const ITEMS = { cookie: 'einen Keks', cake: 'ein Stück Kuchen', candy: 'ein Bonbon', flower: 'eine Blume', heart: 'ein Herz', snowball: 'einen Schneeball', gift: 'ein Geschenk', 'hat:crown': 'eine Krone', 'hat:tophat': 'einen Zylinder', 'hat:party': 'einen Partyhut', 'hat:santa': 'eine Weihnachtsmütze', 'hat:cat': 'Katzenohren', 'hat:bunny': 'Hasenohren', 'hat:bow': 'eine Schleife', 'hat:wizard': 'einen Zauberhut', 'hat:halo': 'einen Heiligenschein', 'hat:phones': 'Kopfhörer', 'hat:cap': 'ein Käppi', 'hat:pirate': 'einen Piratenhut', 'hat:viking': 'einen Wikingerhelm' };
const DUOS = { tag: 'Fangen', ball: 'Ball', dance: 'Tanzen', cuddle: 'Kuscheln', five: 'High Five' };

// ---------- Prüfen, was ankommt ----------
const text = (v, n) => (typeof v === 'string' ? v.replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
const num = (v, a, b, d = a) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), word = (v, d = '') => (typeof v === 'string' && /^[a-z]{2,12}$/i.test(v) ? v : d);
const { HATS, SKINS } = require('../overlay/draw.js'), { ACTS } = require('../overlay/acts.js'), one = (v, o, d) => (typeof v === 'string' && Object.hasOwn(o, v) ? v : d), SHAPES = { dome: 1, drop: 1, ball: 1, cube: 1 };
const cleanLook = (l) => ({ skin: one(l?.skin, SKINS, 'mint'), color: /^#[0-9a-f]{6}$/i.test(l?.color || '') ? l.color : '#5fe0b0', size: Math.round(num(l?.size, 28, 120, 52)), shape: one(l?.shape, SHAPES, 'dome'), hat: one(l?.hat, HATS, 'none'), opacity: num(l?.opacity, 0.4, 1, 1), glow: l?.glow === true });
const cleanPos = (p) => ({ x: num(p?.x, 0, 1, 0.5), y: num(p?.y, 0, 1), a: one(p?.a, ACTS, ''), k: Math.round(num(p?.k, 0, 1e9)), d: num(p?.d, 0, 20), f: word(p?.f), z: p?.z === true, h: p?.h === true, g: p?.g === true });
const cleanHi = (m) => ({ n: text(m.nm, 24) || 'Freund', s: text(m.s, 24) || 'Schleim', look: cleanLook(m.look), lv: Math.round(num(m.lv, 1, 999, 1)), st: { g: text(m.st?.g, 40), m: text(m.st?.m, 80) }, aw: m.aw === true });

module.exports = (M) => {
  const C = () => M.settings.data, P = new EventEmitter(), friends = new Map(), buckets = new Map(); let room = null, me = null, sent = '', sentAt = 0, hiAt = 0, hiLast = '', watch = null;
  const list = () => [...friends.values()], names = () => list().map((f) => f.n), pubf = (f) => ({ id: f.id, n: f.n, s: f.s, look: f.look, lv: f.lv, st: f.st, aw: f.aw, p: f.p });
  const push = () => { M.toLeader('friends', list().map(pubf)); M.toSettings('party', P.info()); };
  // Höchstens n Ereignisse in ms je Freund und Art
  const allow = (id, k, n, ms) => { const q = id + k, now = Date.now(), l = (buckets.get(q) || []).filter((t) => now - t < ms); if (l.length >= n) { buckets.set(q, l); return false; } l.push(now); buckets.set(q, l); return true; };
  const lookNow = () => { const c = M.overlayCfg(); return { skin: c.skin, color: c.color, size: C().size, shape: c.shape, hat: c.hat, opacity: C().opacity, glow: c.glow }; };
  const status = () => { if (!C().partyStatus) return {}; const g = apps.list().filter((a) => a.game), t = M.winTitles?.() || []; let hit = ''; for (const w of t) { const x = norm(w.t); const a = g.find((y) => y.names.some((n) => { n = norm(n); return n.length > 2 && (x === n || x.startsWith(n + ' ') || norm(w.p) === n.replace(/ /g, '')); })); if (a) { hit = a.name; if (w.fg) break; } } return { g: hit, m: M.song || '' }; };
  const hi = (force) => { if (!room) return; const o = { t: 'hi', nm: C().partyName || C().name, s: C().name, look: lookNow(), lv: M.fun?.level() || 1, st: status(), aw: !M.isShown() }, s = JSON.stringify(o); if (!force && s === hiLast && Date.now() - hiAt < 12000) return; hiLast = s; hiAt = Date.now(); room.send(o); };
  const pos = () => { if (!room || !me || !friends.size) return; const s = JSON.stringify(me); if (s === sent && Date.now() - sentAt < 3000) return; sent = s; sentAt = Date.now(); room.send({ t: 'p', p: me }); };
  setInterval(pos, 250); setInterval(() => { hi(false); const now = Date.now(); if (room?.online()) for (const f of list()) if (now - f.seen > 42000) gone(f); if (friends.size && now - (P.xpAt || 0) > 300000) { P.xpAt = now; M.gain(5); } }, 3000);
  const gone = (f) => { friends.delete(f.id); push(); if (!M.gaming) M.say(`${f.n} ist jetzt offline.`, { quiet: true, ms: 2600 }); };

  function connect() {
    room?.close(); room = null; friends.clear(); push(); const code = findCode(C().partyCode); if (!code) return; if (!/^[0-9a-f]{16}$/.test(C().partyId)) M.settings.set({ partyId: crypto.randomBytes(8).toString('hex') });
    room = new Room(code, C().partyId); room.on('state', (v) => { if (v) { for (const f of list()) f.seen = Date.now(); hi(true); } M.toSettings('party', P.info()); }); room.on('msg', got);
  }
  function got(m) {
    let f = friends.get(m.f);
    if (m.t === 'hi') { if (!allow(m.f, 'hi', 30, 30000)) return; const d = cleanHi(m), neu = !f; if (neu) { if (friends.size >= MAX) return; f = { id: m.f, p: cleanPos({}) }; friends.set(m.f, f); } Object.assign(f, d, { seen: Date.now() }); if (list().some((x) => x !== f && x.n.toLowerCase() === f.n.toLowerCase())) f.n = `${f.n} ${[...friends.keys()].indexOf(f.id) + 1}`; push(); if (neu) { hi(true); sent = ''; setTimeout(() => M.say(`${f.n} ist da!`, { quiet: M.gaming }), 1500); M.gain(5); P.emit('join', f); } return; }
    if (!f) { if (allow('neu', 'hi', 2, 8000)) hi(true); return; } f.seen = Date.now();
    if (m.t === 'p') { if (!allow(m.f, 'p', 40, 5000)) return; f.p = cleanPos(m.p); return M.toLeader('friend', f.id, f.p); }
    if (m.t === 'bye') return gone(f); if (m.to && m.to !== C().partyId) return;
    if (m.t === 'post') { const x = text(m.x, 220); if (!x || !C().partyPost || !allow(m.f, 'post', 6, 30000)) return; M.toLeader('fbubble', f.id, { text: x, ms: Math.max(6000, 2500 + x.length * 80) }); M.log({ text: `${f.n}: ${x}`, did: 'Party' }); if (C().partyVoice && !M.gaming) M.speak(`${f.n} ${C().language === 'en' ? 'says' : 'sagt'}: ${x}`); P.lastFrom = f.id; return; }
    if (m.t === 'poke') { if (allow(m.f, 'poke', 8, 10000) && C().partyPlay && !M.gaming) { M.slime('play', 'giggle'); M.toLeader('fact', f.id, 'photo'); } return; }
    if (m.t === 'gift') { if (!Object.hasOwn(ITEMS, m.item) || !C().partyPlay || !allow(m.f, 'gift', 5, 60000)) return; return gift(f, m.item); }
    if (m.t === 'duo') { if (!Object.hasOwn(DUOS, m.k) || !C().partyPlay || M.gaming || !M.isShown() || !allow(m.f, 'duo', 6, 60000)) return; M.toLeader('duo', { k: m.k, id: f.id, seed: Math.round(num(m.seed, 0, 1e9)), first: false }); return M.say({ tag: `${f.n} spielt Fangen mit dir!`, ball: `${f.n} will Ball spielen!`, dance: `${f.n} tanzt mit dir!`, cuddle: `${f.n} will kuscheln!`, five: `High Five mit ${f.n}!` }[m.k], { quiet: true, ms: 2600 }); }
    if (m.t === 'watch') { if (!allow(m.f, 'watch', 3, 60000)) return; return watchAsk(f, m); } if (m.t === 'wok' && watch?.to === f.id) return watchGo(watch.m, f.n); if (m.t === 'wno' && watch?.to === f.id) { watch = null; return M.say(`${f.n} kann gerade nicht mitschauen.`); }
    if (m.t === 'mini' && allow(m.f, 'mini', 30, 60000)) P.emit('mini', f, m);
  }
  async function gift(f, item) {
    M.toLeader('gift', { from: f.id, item }); M.gain(3); const what = ITEMS[item]; if (!item.startsWith('hat:')) return setTimeout(() => M.say(`${f.n} schenkt dir ${what}!`, { quiet: M.gaming }), 900);
    if (M.gaming || M.answer) return M.say(`${f.n} schenkt dir ${what}!`, { quiet: true }); await new Promise((r) => setTimeout(r, 1200)); if (await M.confirm(`${f.n} schenkt dir ${what}. Aufsetzen?`)) { M.settings.set({ hat: item.slice(4) }); M.applySettings(); M.slime('play', 'joy'); }
  }

  // ---------- Zusammen schauen ----------
  async function watchAsk(f, m) {
    const x = m.m && { s: m.m.s, id: String(m.m.id || '') }, url = sites.mediaUrl(x); if (!url || M.gaming || M.answer) return room?.send({ t: 'wno', to: f.id }); const title = x.s === 'yt' ? (await sites.videoTitle(x.id)) || 'ein YouTube-Video' : `den Stream von ${x.id}`;
    if (!(await M.confirm(`${f.n} möchte mit dir „${title.slice(0, 90)}“ schauen. Machst du mit?`))) return room?.send({ t: 'wno', to: f.id }); room?.send({ t: 'wok', to: f.id }); watchGo(x, f.n);
  }
  function watchGo(x, n) { watch = null; const url = sites.mediaUrl(x); if (!url) return; M.gain(10); M.slime('play', 'launch'); M.say('Es geht los in 3, 2, 1!', { ms: 3000 }); setTimeout(() => shell.openExternal(url), 3000); void n; }

  Object.assign(P, {
    connect, names, list, hi: () => hi(false), setMe(p) { me = cleanPos(p); }, resend: push, status, room: () => room, SITE,
    info: () => ({ code: findCode(C().partyCode) || '', online: !!room?.online(), friends: list().map((f) => ({ id: f.id, n: f.n, s: f.s, lv: f.lv, st: f.st, look: f.look })) }),
    find(who) { const l = list(); if (!who) return l.find((f) => f.id === P.lastFrom) || l[0] || null; const b = best(who, l, (f) => [f.n, f.s]); return b && b.score > 0.7 ? b.item : null; },
    link: (code) => `${SITE}#party=${code}`, ensure() { if (!findCode(C().partyCode)) { M.settings.set({ partyCode: newCode() }); connect(); } return findCode(C().partyCode); },
    fresh() { room?.send({ t: 'bye' }); M.settings.set({ partyCode: newCode() }); setTimeout(connect, 300); return findCode(C().partyCode); },
    invitation: () => `Komm in meine Schleimi-Party! Dann sitzen unsere Schleime auf beiden Bildschirmen nebeneinander. ${P.link(P.ensure())}`,
    copy() { clipboard.writeText(P.invitation()); },
    async join(code, asked) { code = findCode(code); if (!code) return M.say('Das ist kein gültiger Einladungscode.'); if (code === findCode(C().partyCode)) return M.say(names().length ? `Du bist schon mit ${names().join(' und ')} in der Party.` : 'In dieser Party bist du schon.'); if (!asked && !(await M.confirm(findCode(C().partyCode) && names().length ? 'Möchtest du deine jetzige Party verlassen und der neuen beitreten?' : 'Möchtest du dieser Schleimi-Party beitreten?'))) return M.say('Okay, dann nicht.'); room?.send({ t: 'bye' }); M.settings.set({ partyCode: code }); M.applySettings(); const go = () => { connect(); M.slime('play', 'joy'); M.say('Du bist in der Party! Sobald deine Freunde online sind, siehst du ihre Schleime.'); }; if (C().partyName) return go(); go(); return new Promise((r) => setTimeout(() => { M.askText('Wie heißt du? Dann wissen deine Freunde, wer du bist.', (t) => { P.name(t); r(); }); }, 4500)); },
    name(t) { t = text(String(t).replace(/^(?:ich (?:bin|heiße)|ich heisse|mein name ist|nenn mich|my name is|i am|i'm|call me)\s+(?:der |die )?/i, ''), 24); if (t) { M.settings.set({ partyName: t[0].toUpperCase() + t.slice(1) }); M.applySettings(); hi(true); } return t; },
    leave() { if (!C().partyCode) return false; room?.send({ t: 'bye' }); M.settings.set({ partyCode: '' }); M.applySettings(); setTimeout(connect, 250); return true; },
    post(f, x) { room?.send({ t: 'post', to: f?.id, x: text(x, 220) }); }, poke(id) { if (friends.has(id)) room?.send({ t: 'poke', to: id }); },
    gift(f, item) { for (const x of f ? [f] : list()) { room?.send({ t: 'gift', to: x.id, item }); M.toLeader('gift', { to: x.id, item }); } M.gain(3); }, what: (i) => ITEMS[i],
    duo(f, k) { const seed = (Math.random() * 1e9) | 0; room?.send({ t: 'duo', to: f.id, k, seed }); M.toLeader('duo', { k, id: f.id, seed, first: true }); M.gain(5); },
    watch(f, m) { watch = { to: f.id, m }; room?.send({ t: 'watch', to: f.id, m }); setTimeout(() => { if (watch?.m === m) { watch = null; M.say(`${f.n} antwortet gerade nicht.`); } }, 30000); },
    mini(f, o) { room?.send({ t: 'mini', to: f.id, ...o }); }, bye() { room?.send({ t: 'bye' }); },
  });
  return P;
};
Object.assign(module.exports, { cleanLook, cleanPos, cleanHi, text, ITEMS, DUOS, SITE });
