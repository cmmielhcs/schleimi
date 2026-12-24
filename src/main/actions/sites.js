'use strict';
// Twitch und YouTube wirklich bedienen: Kanäle finden, neuestes Video, Chat, Live-Status, Spulen, Qualität.
const crypto = require('crypto'); const helper = require('../helper'), web = require('./web'), { sim, norm, best } = require('../fuzzy'), { store } = require('../settings'); const { sleep } = web;
const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', 'accept-language': 'de,en;q=0.7', cookie: 'SOCS=CAI' };
const get = async (u, o = {}) => fetch(u, { headers: H, signal: AbortSignal.timeout(9000), ...o });
const seen = store('kanaele', { yt: [], tw: [] }); // Kanäle, die schon einmal benutzt wurden: {name, id/login}
const remember = (k, c) => { const o = seen.get(), l = (o[k] || []).filter((x) => x.id !== c.id); seen.set({ ...o, [k]: [c, ...l].slice(0, 40) }); };
// Häufig genannte Streamer, damit Hörfehler richtig landen
const STREAMER = ['BastiGHG', 'Papaplatte', 'MontanaBlack88', 'Trymacs', 'EliasN97', 'Gronkh', 'Rewinside', 'HandOfBlood', 'Knossi', 'Rumathra', 'LetsHugo', 'HeyStan', 'ZarbeX', 'Reeze', 'Staiy', 'Shurjoka', 'NoWay4u_Sir', 'Sidneyeweka', 'Amar', 'Filow', 'Mckytv', 'Stegi', 'GermanLetsPlay', 'Castcrafter', 'xQc', 'KaiCenat', 'Jynxzi', 'Pokimane', 'Shroud', 'Caedrel', 'Ninja', 'Tfue', 'HasanAbi', 'Asmongold', 'Zackrawrr', 'Tarik', 'TenZ', 'Ludwig', 'Lirik', 'Summit1g', 'Dream', 'Tubbo', 'Ranboo', 'Ibai', 'AuronPlay', 'IShowSpeed', 'CaseOh_', 'Fanum', 'LofiGirl', 'Monstercat'];
const cut = (s) => String(s || '').replace(/\s+(?:kanal|channel|tv)$/i, '').trim();

// ---------- YouTube ----------
const init = (h) => { const m = h.match(/ytInitialData\s*=\s*(\{.+?\});<\/script>/s); try { return m ? JSON.parse(m[1]) : null; } catch { return null; } };
function* walk(o) { if (o && typeof o === 'object') { yield o; for (const k in o) yield* walk(o[k]); } }
const count = (s) => { const m = String(s || '').replace(/\./g, '').match(/([\d,]+)\s*(Mio|Mrd)?/i); return m ? parseFloat(m[1].replace(',', '.')) * (/mio/i.test(m[2] || '') ? 1e6 : /mrd/i.test(m[2] || '') ? 1e9 : 1) : 0; };
// Wählt aus den Kanaltreffern den gemeinten: Name zuerst, bei Gleichstand der bekannteste
function pickChannel(name, list) {
  const q = norm(name).replace(/ /g, ''); let b = null;
  for (const c of list) { const same = [c.name, c.handle].some((x) => norm(x || '').replace(/ /g, '') === q), s = (same ? 1.2 : Math.max(sim(name, c.name), sim(name, c.handle || ''))) + Math.min(0.16, Math.log10(1 + c.subs) * 0.022) - (c.at || 0) * 0.004; if (!b || s > b.s) b = { ...c, s }; }
  return b && b.s > 0.62 ? b : null;
}
async function ytChannel(name) {
  name = cut(name); const k = best(name, seen.get().yt || [], (c) => [c.name, c.handle || c.name]); if (k && k.score > 0.93) return k.item;
  const list = []; for (const o of walk(init(await (await get('https://www.youtube.com/results?hl=de&gl=DE&search_query=' + encodeURIComponent(name) + '&sp=EgIQAg%3D%3D')).text()))) { const c = o.channelRenderer; if (c?.channelId) list.push({ id: c.channelId, name: c.title?.simpleText || '', handle: (c.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl || '').replace(/^\/@?/, ''), subs: count(c.videoCountText?.simpleText || c.videoCountText?.accessibility?.accessibilityData?.label), at: list.length }); }
  const p = pickChannel(name, list); if (!p) return null; const c = { id: p.id, name: p.name, handle: p.handle }; remember('yt', c); return c;
}
// Neuestes richtiges Video (keine Shorts, keine angekündigten); Datum kommt aus dem Feed
async function ytLatest(name) {
  const c = await ytChannel(name); if (!c) return null; const [page, feed] = await Promise.allSettled([get(`https://www.youtube.com/channel/${c.id}/videos?hl=de&gl=DE`).then((r) => r.text()), get(`https://www.youtube.com/feeds/videos.xml?channel_id=${c.id}`).then((r) => (r.ok ? r.text() : ''))]);
  const rss = [...(feed.value || '').matchAll(/<yt:videoId>([\w-]{11})<\/yt:videoId>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]+)</g)].map((m) => ({ id: m[1], title: m[2].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>'), at: Date.parse(m[3]) }));
  let v = null; const data = page.value && init(page.value); if (data) for (const o of walk(data)) { const x = o.videoRenderer || o.gridVideoRenderer, y = o.lockupViewModel; if (x?.videoId && !x.upcomingEventData) { v = { id: x.videoId, title: x.title?.runs?.map((r) => r.text).join('') || x.title?.simpleText }; break; } if (y?.contentId && /^[\w-]{11}$/.test(y.contentId) && !/UPCOMING/.test(JSON.stringify(y.contentImage || {}))) { v = { id: y.contentId, title: y.metadata?.lockupMetadataViewModel?.title?.content }; break; } }
  if (!v) v = rss[0]; if (!v) return null; return { ...v, title: v.title || '', at: rss.find((r) => r.id === v.id)?.at || 0, channel: c.name, url: 'https://www.youtube.com/watch?v=' + v.id };
}
async function ytSearch(q) { const m = (await (await get('https://www.youtube.com/results?hl=de&search_query=' + encodeURIComponent(q))).text()).match(/"videoRenderer":\{"videoId":"([\w-]{11})"/); return m ? { id: m[1], url: 'https://www.youtube.com/watch?v=' + m[1] } : null; }
async function videoTitle(id) { try { return (await (await get('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id))).json()).title || ''; } catch { return ''; } }

// ---------- Twitch ----------
const login = (s) => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
async function twExists(l) { if (!/^\w{2,25}$/.test(l)) return null; const m = (await (await get('https://www.twitch.tv/' + l)).text()).match(/<meta property="og:title" content="([^"]*?) [-–] [^"]*Twitch"/); return m ? { id: l, name: m[1] } : null; }
async function twChannel(name) {
  name = cut(name); const known = [...(seen.get().tw || []), ...STREAMER.map((n) => ({ id: n.toLowerCase(), name: n }))], k = best(name, known, (c) => [c.name, c.id]); if (k && k.score > 0.9) return remember('tw', k.item), k.item;
  const l = login(name), tries = [...new Set([l.replace(/[^\w]/g, ''), l.replace(/\s+/g, '_').replace(/[^\w]/g, ''), l.replace(/[^\w]/g, '') + 'tv'])]; for (const t of tries) { const c = await twExists(t).catch(() => null); if (c) { remember('tw', c); return c; } }
  if (k && k.score > 0.72) return remember('tw', k.item), k.item; return null;
}
// Das Vorschaubild gibt es nur, solange der Kanal sendet
async function twLive(id) { const r = await fetch(`https://static-cdn.jtvnw.net/previews-ttv/live_user_${id}-80x45.jpg?t=${Date.now()}`, { redirect: 'manual', signal: AbortSignal.timeout(8000) }); return r.status === 200; }
const twKnown = () => seen.get().tw || [];

// ---------- Browserfenster ----------
const PAGE = { youtube: /youtube/i, twitch: /twitch/i };
async function win(re, ms = 0) { const end = Date.now() + ms; for (;;) { const l = (await helper.call('windows')).filter((w) => web.isBrowser(w)), w = l.find((x) => !x.min && re.test(x.t)) || l.find((x) => re.test(x.t)); if (w || Date.now() >= end) return w || null; await sleep(300); } }
const isAddr = (e) => e.c === 'Edit' && /adress|address|url|omnibox/i.test(e.n + e.a);
async function url(w) { const e = (await web.list(w)).find(isAddr); if (!e) return ''; const v = await helper.call('uivalue', { i: e.i }).catch(() => ''); return v && !/^https?:/i.test(v) ? 'https://' + v : v; }
// Tastenkürzel der Seite benutzen: vorher sicherstellen, dass kein Textfeld den Fokus hat
async function pageKeys(w, list) {
  if (!(await helper.call('focus', { h: w.h }))) return false; let u = await web.list(w); const typing = (l) => l.find((e) => e.foc && (e.c === 'Edit' || e.c === 'ComboBox'));
  if (typing(u)) { const d = u.find((e) => e.c === 'Document'); if (d) await helper.call('uifocus', { i: d.i }).catch(() => {}); await sleep(150); u = await web.list(w); if (typing(u)) { const b = u.find((e) => e.c === 'Button' && !e.off && e.en && /wiedergabe|pause|abspielen|play|stumm|mute/i.test(e.n) && e.y > w.y + 90); if (b) await helper.call('uifocus', { i: b.i }).catch(() => {}); if (typing(await web.list(w))) return false; } }
  if ((await helper.call('foreground')).h !== w.h) return false; for (const vks of list) { await helper.call('combo', { vks }); await sleep(28); } return true;
}
const K = (c) => [c.toUpperCase().charCodeAt(0)];
const video = async () => { const f = await web.front(); const w = f && web.isBrowser(f) && (PAGE.youtube.test(f.t) || PAGE.twitch.test(f.t)) ? f : (await win(PAGE.youtube)) || (await win(PAGE.twitch)); return w && { w, yt: PAGE.youtube.test(w.t) }; };
const steps = (sec) => { const n = Math.min(7200, Math.abs(Math.round(sec))), f = sec > 0; return [...Array(Math.floor(n / 10)).fill(K(f ? 'L' : 'J')), ...(n % 10 >= 3 ? [[f ? 39 : 37]] : [])]; };
async function seek(sec) { const v = await video(); if (!v) return null; if (!v.yt) return pageKeys(v.w, Array(Math.max(1, Math.round(Math.abs(sec) / 10))).fill([sec > 0 ? 39 : 37])); return pageKeys(v.w, steps(sec)); }
// Intro-Ende aus der offenen SponsorBlock-Sammlung; verschickt werden nur 4 Zeichen der Prüfsumme, nie die Video-Nummer
async function introEnd(id) { try { const h = crypto.createHash('sha256').update(id).digest('hex').slice(0, 4), l = await (await fetch(`https://sponsor.ajay.app/api/skipSegments/${h}?categories=["intro"]`, { signal: AbortSignal.timeout(5000) })).json(), s = l.find((x) => x.videoID === id)?.segments?.sort((a, b) => a.segment[0] - b.segment[0])[0]; return s && s.segment[1] > 2 ? s.segment[1] : 0; } catch { return 0; } }
async function skipIntro() { const v = await video(); if (!v) return null; if (!v.yt) return seek(30).then((ok) => ok && { sec: 30 }); const id = vid(await url(v.w)), e = id ? await introEnd(id) : 0; if (e) return (await pageKeys(v.w, [K('0'), ...steps(Math.ceil(e / 5) * 5)])) && { found: true }; return (await pageKeys(v.w, steps(30))) && { sec: 30 }; }
async function charKey(ch) { const r = await helper.call('charvk', { ch }), m = r >> 8; return [...(m & 2 ? [17] : []), ...(m & 4 ? [18] : []), ...(m & 1 ? [16] : []), r & 255]; }
async function speed(n) { const v = await video(); if (!v?.yt) return null; n = Math.max(0.25, Math.min(2, Math.round(n * 4) / 4)); const lo = await charKey('<'), hi = await charKey('>'); return (await pageKeys(v.w, [...Array(8).fill(lo), ...Array(Math.round((n - 0.25) / 0.25)).fill(hi)])) && n; }
const full = async () => { const v = await video(); return v ? pageKeys(v.w, [K('F')]) : null; }, captions = async () => { const v = await video(); return v ? pageKeys(v.w, [K('C')]) : null; };
async function quality(q) {
  const v = await video(); if (!v) return null; const w = v.w; if (!(await helper.call('focus', { h: w.h }))) return false;
  const find = async (re, kinds, n = 10) => { for (let k = 0; k < n; k++) { const u = await web.list(w), e = u.find((x) => kinds.includes(x.c) && x.en && re.test(x.n) && x.y > w.y + 90); if (e) return { e, u }; await sleep(250); } return null; }; const ANY = ['Button', 'MenuItem', 'RadioButton', 'ListItem', 'CheckBox'];
  const g = await find(/^(?:einstellungen|settings)\b/i, ['Button', 'MenuItem']); if (!g) return false; await helper.call('uiinvoke', { i: g.e.i }); await sleep(450); const m = await find(/^(?:qualität|quality|auflösung)/i, ANY); if (!m) return false; await helper.call('uiinvoke', { i: m.e.i }); await sleep(450);
  const r = await find(/\b\d{3,4}p|^auto/i, ANY); if (!r) return false; const l = r.u.filter((x) => ANY.includes(x.c) && /\b\d{3,4}p|^auto/i.test(x.n) && !/^(?:qualität|quality)/i.test(x.n)).map((x) => ({ i: x.i, n: x.n, p: +(x.n.match(/(\d{3,4})p/)?.[1] || 0) })), res = l.filter((x) => x.p && !/premium/i.test(x.n)).sort((a, b) => b.p - a.p); if (!l.length) return false;
  const want = /^auto/.test(q) ? l.find((x) => /^auto/i.test(x.n)) : /höch|best|max|high|quell|source/.test(q) ? res[0] : /niedr|schlecht|low/.test(q) ? res[res.length - 1] : res.reduce((a, x) => (!a || Math.abs(x.p - +q) < Math.abs(a.p - +q) ? x : a), null); if (!want) return false; await helper.call('uiinvoke', { i: want.i }); return want.n.match(/\d{3,4}p\d*/)?.[0] || 'Auto';
}

// ---------- Chat ----------
const CHAT = /nachricht (?:senden|schreiben)|sende\w* (?:eine )?nachricht|send a message|chat message|chatte|^chat\b|say something|sag etwas/i, LOGIN = /^(?:anmelden|einloggen|log ?in|sign in)$/i;
// Schreibt in das Chatfeld von Fenster w. Ergebnis: ok, login, regeln, nofield, fokus
async function chat(w, text, stopped = () => false) {
  text = String(text).replace(/\s+/g, ' ').trim().slice(0, 450).replace(/^[/.!]+/, (m) => (/^[/.]/.test(m) ? '' : m)); if (!text) return 'leer'; let f = null, u = [];
  for (let k = 0; k < 40 && !f; k++) { if (stopped()) return 'stop'; u = await web.list(w); f = u.find((e) => (e.c === 'Edit' || e.c === 'ComboBox') && e.en && !e.pw && !isAddr(e) && CHAT.test(e.n)); if (!f) await sleep(400); }
  if (u.some((e) => (e.c === 'Button' || e.c === 'Hyperlink') && !e.off && LOGIN.test(e.n.trim()))) return 'login'; if (!f) return 'nofield';
  if (stopped()) return 'stop'; if (!(await helper.call('focus', { h: w.h }))) return 'fokus'; if (!(await helper.call('uifocus', { i: f.i }))) return 'fokus'; await sleep(350);
  if ((await web.list(w)).some((e) => e.c === 'Button' && !e.off && /^(?:ok(?:ay)?, (?:verstanden|got it)!?|got it!?|verstanden!?|ich stimme zu|i agree)$/i.test(e.n.trim()))) return 'regeln';
  if ((await helper.call('foreground')).h !== w.h || stopped()) return 'fokus'; const v = async () => { const g = (await web.list(w)).find((e) => (e.c === 'Edit' || e.c === 'ComboBox') && e.foc && !isAddr(e)); return g ? { g, v: await helper.call('uivalue', { i: g.i }).catch(() => '') } : null; }; if (!(await v())) return 'fokus';
  await helper.call('type', { text }, 60000); await sleep(250); if (stopped() || (await helper.call('foreground')).h !== w.h || !(await v())) return 'fokus'; await helper.call('combo', { vks: [13] }); return 'ok';
}
// Aus einer Adresse nur Erlaubtes ableiten: YouTube-Video oder Twitch-Kanal
const vid = (u) => String(u).match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i)?.[1] || null;
const NOCH = /^(?:directory|videos|settings|subscriptions|downloads|jobs|search|p|popout|moderator|u|team|wallet|drops|inventory)$/i;
const media = (u) => { const v = vid(u); if (v) return { s: 'yt', id: v }; const c = String(u).match(/^https?:\/\/(?:www\.|m\.)?twitch\.tv\/(\w{2,25})\/?(?:[?#].*)?$/i)?.[1]; return c && !NOCH.test(c) ? { s: 'tw', id: c.toLowerCase() } : null; };
const mediaUrl = (m) => (m?.s === 'yt' && /^[\w-]{11}$/.test(m.id) ? 'https://www.youtube.com/watch?v=' + m.id : m?.s === 'tw' && /^\w{2,25}$/.test(m.id) ? 'https://www.twitch.tv/' + m.id : null);
const current = async () => { const v = await video(); return v ? media(await url(v.w)) : null; };
module.exports = { ytChannel, ytLatest, ytSearch, videoTitle, pickChannel, twChannel, twLive, twKnown, win, url, isAddr, seek, steps, skipIntro, introEnd, speed, full, captions, quality, chat, vid, media, mediaUrl, current, STREAMER, known: () => [...twKnown().map((c) => c.name), ...STREAMER], PAGE };
