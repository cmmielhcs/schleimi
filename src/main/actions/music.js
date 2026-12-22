'use strict';
const { shell } = require('electron'); const helper = require('../helper'); const { sim, norm, best } = require('../fuzzy'), { store } = require('../settings');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const J = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const bare = (s) => s.replace(/\s*[([].*?[)\]]/g, '').replace(/\s+-\s+(?:remaster|live|single|radio).*$/i, '').trim();
// Sucht den Song, der am ehesten gemeint war: Titel und Künstler getrennt und nach Klang verglichen.
async function resolve(title, artist) {
  const qs = artist ? [`${title} ${artist}`, title, `artist:"${artist}" track:"${title}"`] : [title];
  const res = await Promise.allSettled(qs.map((q) => J('https://api.deezer.com/search?limit=50&q=' + encodeURIComponent(q)))); const seen = new Set(); let b = null, online = false;
  res.forEach((r) => { if (r.status !== 'fulfilled') return; online = true; (r.value.data || []).forEach((t, i) => {
    if (seen.has(t.id)) return; seen.add(t.id); const ts = Math.max(sim(title, bare(t.title)), sim(title, t.title)), pop = Math.min(1, (t.rank || 0) / 9e5); let s;
    if (artist) s = ts * 0.55 + sim(artist, t.artist.name) * 0.41 + pop * 0.04; else { const both = sim(title, `${bare(t.title)} ${t.artist.name}`); s = Math.max(ts, both) * 0.86 + pop * 0.1 + Math.max(0, 4 - i) * 0.01; }
    if (!b || s > b.score) b = { title: bare(t.title), artist: t.artist.name, score: s, ts };
  }); });
  if (b && b.score > 0.58) return b; return { title, artist, score: 0, online };
}
const win = async () => (await helper.call('windows')).find((w) => w.p === 'Spotify');
async function results(want, tries = 14) { // Trefferliste in Spotify auslesen
  for (let k = 0; k < tries; k++) {
    await sleep(k ? 450 : 900); const w = await win(); if (!w) continue; if (w.min) { await helper.call('show', { h: w.h, how: 9 }); continue; }
    const ui = await helper.call('ui', { h: w.h }).catch(() => []); const from = ui.findIndex((e) => e.c === 'DataItem' && /\b(?:Song|Titel|Track)\b.*•|•.*\b(?:Song|Titel)\b/i.test(e.n)); if (from < 0) continue;
    const rows = []; ui.forEach((e, i) => { const m = e.c === 'DataItem' && e.n.match(/(?:^|\s)(?:Song|Titel|Track)\s*•\s*(.+)$/i); if (!m) return; let j = i - 1; while (j > 0 && ui[j].c !== 'Hyperlink' && i - j < 8) j--; if (ui[j].c !== 'Hyperlink') return; let p = null; for (let x = j - 1; x > j - 8 && x > 0; x--) if (ui[x].c === 'Button' && /wiedergeben|abspielen|^play/i.test(ui[x].n) && Math.abs(ui[x].y - ui[j].y) < 60) { p = ui[x]; break; } if (!p) for (let x = i + 1; x < i + 8 && x < ui.length; x++) if (ui[x].c === 'Button' && /^(?:play|wiedergeben|abspielen|pause)/i.test(ui[x].n) && Math.abs(ui[x].y - e.y) < 60) { p = ui[x]; break; } if (p) rows.push({ title: ui[j].n, artist: m[1], i: p.i, n: p.n }); });
    if (!rows.length) continue; let b = null; for (const r of rows) { const s = (want.title ? sim(want.title, bare(r.title)) * 0.6 : 0.6) + (want.artist ? sim(want.artist, r.artist.split(',')[0]) * 0.4 : 0.4); if (!b || s > b.s + 0.01) b = { ...r, s }; } if (b.s > 0.62 || k > 7) return { w, b };
  }
  return null;
}
async function spotify(want) {
  const q = [want.title, want.artist].filter(Boolean).join(' '); const before = (await win())?.t; await shell.openExternal('spotify:search:' + encodeURIComponent(q));
  const r = await results(want); if (!r) return { ok: false }; await helper.call('uiinvoke', { i: r.b.i });
  for (let k = 0; k < 14; k++) { await sleep(350); const w = await win(); if (w && / - /.test(w.t) && (w.t !== before || k > 3)) { const [a, ...t] = w.t.split(' - '); const hit = sim(r.b.title, bare(t.join(' - '))) > 0.6; if (hit || k > 9) return { ok: hit, now: { artist: a, title: t.join(' - ') } }; } }
  return { ok: false, row: r.b, ad: /werbung|advert/i.test((await win())?.t || '') };
}
// ---- Spotify-Fenster bedienen: Deutsch und Englisch, danach wieder so hinstellen wie vorher ----
const G = /wiedergeben$|abspielen$/i, lists = store('playlists', []);
async function open() {
  let w = await win(), min = false; if (!w) { await shell.openExternal('spotify:'); for (let k = 0; k < 40 && !w; k++) { await sleep(500); w = await win(); } if (!w) throw new Error('Spotify wurde nicht gefunden'); await sleep(2500); }
  if (w.min) { min = true; await helper.call('show', { h: w.h, how: 9 }); await sleep(700); }
  return { w, ui: async (ok, tries = 14, ms = 350) => { let u = []; for (let k = 0; k < tries; k++) { u = await helper.call('ui', { h: w.h }).catch(() => []); const r = ok(u); if (r) return r; await sleep(ms); } return null; }, back: () => (min ? helper.call('show', { h: w.h, how: 6 }).catch(() => {}) : null) };
}
const bar = (re) => (u) => u.filter((e) => (e.c === 'Button' || e.c === 'CheckBox') && !e.off && re.test(e.n)).sort((a, b) => b.y - a.y)[0]; // Leiste ganz unten
const shuffleState = (n) => (/deaktiv|disable|turn off/i.test(n) || /smart/i.test(n) ? 'on' : 'off'), repeatState = (n) => (/deaktiv|disable|turn off/i.test(n) ? 'one' : /^1\b|\bein(?:en|es|mal)?\b|\bone\b|titel|track|song/i.test(n) ? 'all' : 'off');
async function toggle(re, state, want) {
  const s = await open(); try { let now = null; for (let k = 0; k < 4; k++) { const e = await s.ui(bar(re)); if (!e) return null; now = state(e.n); if (want === null) want = now === 'off' ? (state === shuffleState ? 'on' : 'all') : 'off'; if (now === want) return now; if (k === 3) break; await helper.call('uiinvoke', { i: e.i }); await sleep(650); } return null; } finally { await s.back(); }
}
const shuffle = (on) => toggle(/shuffle|zufallswiedergabe/i, shuffleState, on === null ? null : on ? 'on' : 'off');
const repeat = (mode) => toggle(/^(?:(?:1|einen?) )?wiederhol|^(?:enable repeat|disable repeat|repeat|turn (?:on|off) repeat)|wiederholung/i, repeatState, mode);
// Legt den passendsten Song in die Warteschlange
async function queue(want) {
  const s = await open(), q = [want.title, want.artist].filter(Boolean).join(' '); try {
    await shell.openExternal('spotify:search:' + encodeURIComponent(q)); await sleep(1500);
    const chip = await s.ui((u) => u.find((e) => e.c === 'CheckBox' && /^(?:songs|titel|tracks)$/i.test(e.n))); if (chip) { await helper.call('uiinvoke', { i: chip.i }).catch(() => {}); await sleep(900); }
    let b = null; for (let k = 0; k < 14; k++) {
      const u = await helper.call('ui', { h: s.w.h }).catch(() => []); b = null;
      for (const e of u) { const m = e.c === 'Button' && !e.off && e.n.match(/^(?:Mehr Optionen für|More options for) (.+) (?:von|by) (.+?)$/i); if (!m) continue; const sc = sim(want.title, bare(m[1])) * 0.6 + (want.artist ? sim(want.artist, m[2].split(',')[0]) * 0.4 : 0.4); if (!b || sc > b.s + 0.01) b = { s: sc, i: e.i, title: m[1], artist: m[2].split(',')[0] }; }
      if (b && b.s > 0.66) break; b = null; await sleep(400);
    } if (!b) return null;
    await helper.call('uiinvoke', { i: b.i }); const it = await s.ui((u) => u.find((e) => e.c === 'MenuItem' && /warteschlange|queue/i.test(e.n) && !/entfern|remove/i.test(e.n)), 10, 250); if (!it) { if (await helper.call('focus', { h: s.w.h })) await helper.call('combo', { vks: [27] }); return null; }
    await helper.call('uiinvoke', { i: it.i }); await sleep(300); return b;
  } finally { await s.back(); }
}
async function showQueue() { const s = await open(), e = await s.ui(bar(/^(?:warteschlange|queue)$/i)); if (!e) return false; await helper.call('uiinvoke', { i: e.i }); await helper.call('focus', { h: s.w.h }); return true; }
// Eigene Playlists aus der Bibliothek links
const TYPE = /^(.+?)\s+(?:(?:Angeheftet|Pinned)\s+)?Playlist(?:\s+•.*)?$/i;
function library(u) { const o = []; u.forEach((e) => { const m = e.c === 'Button' && e.n.match(TYPE); if (!m || G.test(e.n)) return; const p = u.find((x) => x.c === 'Button' && Math.abs(x.y - e.y) < 30 && x.x < e.x + 60 && x.x >= e.x && x.i !== e.i && (x.n === `${m[1]} wiedergeben` || x.n === `${m[1]} abspielen` || x.n === `Play ${m[1]}` || /pausieren$|^Pause /i.test(x.n))); if (p) o.push({ name: m[1], i: p.i, playing: /pausieren$|^Pause /i.test(p.n) }); }); return o; }
const learn = (l) => { const o = lists.get(), n = [...new Set([...l.map((x) => x.name), ...o])].slice(0, 200); if (n.length !== o.length) lists.set(n); };
async function playlist(name, shuf) {
  const s = await open(); try {
    let l = (await s.ui((u) => { const x = library(u); return x.length ? x : null; }, 16)) || []; learn(l); const key = (x) => [x.name, x.name.replace(/[^\p{L}\p{N}\s]/gu, ' ')];
    let b = name ? best(name, l, key) : { item: l[(Math.random() * l.length) | 0], score: 1 }; if (name && /^(?:lieblingssongs|liked songs)$/i.test(name)) { const f = l.find((x) => /^(?:lieblingssongs|liked songs)$/i.test(x.name)); if (f) b = { item: f, score: 1 }; }
    if (name && (!b || b.score < 0.86)) { // nicht sichtbar: Suche in der Bibliothek benutzen
      const btn = await s.ui((u) => u.find((e) => e.c === 'Button' && /bibliothek durchsuchen|search in your library/i.test(e.n)), 3);
      if (btn) { const known = best(name, lists.get()), q = known && known.score > 0.8 ? known.item : name; await helper.call('uiinvoke', { i: btn.i }); await sleep(500); const f = await s.ui((u) => u.find((e) => e.c === 'Edit' && /bibliothek|library/i.test(e.n) && !e.off), 6, 250);
        if (f && (await helper.call('focus', { h: s.w.h })) && (await helper.call('uifocus', { i: f.i }))) { await helper.call('type', { text: q.split(/\s+/).slice(0, 3).join(' ') }); await sleep(900); l = (await s.ui((u) => { const x = library(u); return x.length ? x : null; }, 5)) || []; const c = best(name, l, key); if (c && (!b || c.score > b.score)) b = c; else if (b) { await helper.call('combo', { vks: [27] }); await sleep(500); l = (await s.ui((u) => { const x = library(u); return x.length ? x : null; }, 6)) || []; b = best(name, l, key); } } } }
    if (!b?.item || b.score < 0.68) return null; if (!b.item.playing) await helper.call('uiinvoke', { i: b.item.i });
    if (shuf !== undefined && shuf !== null) { await sleep(900); await shuffle(shuf); } return { name: b.item.name };
  } finally { await s.back(); }
}
async function playlists() { const s = await open(); try { const l = (await s.ui((u) => { const x = library(u); return x.length ? x : null; }, 12)) || []; learn(l); return l.map((x) => x.name); } finally { await s.back(); } }
async function youtube(want) {
  const q = [want.title, want.artist].filter(Boolean).join(' '), url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  try { const r = await fetch(url + '&hl=de', { headers: { cookie: 'SOCS=CAI', 'accept-language': 'de' }, signal: AbortSignal.timeout(7000) }), id = (await r.text()).match(/"videoRenderer":\{"videoId":"([\w-]{11})"/); if (id) { await shell.openExternal('https://www.youtube.com/watch?v=' + id[1]); return true; } } catch { /* dann eben die Suche */ }
  await shell.openExternal(url); return false;
}
async function now() { const w = await win(); if (w && / - /.test(w.t)) { const [a, ...t] = w.t.split(' - '); return { artist: a, title: t.join(' - ') }; } return null; }
module.exports = { shuffle, repeat, shuffleState, repeatState, queue, showQueue, library, playlists, known: () => lists.get(), resolve, spotify, playlist, youtube, now, norm, sleep };
