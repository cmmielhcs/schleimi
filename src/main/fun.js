'use strict';
// Level und Belohnungen, Jahreszeiten, Minispiele, Zocker-Modus, Twitch-Wecker.
const crypto = require('crypto'); const { shell } = require('electron'); const { store } = require('./settings'), QUIZ = require('./quiz'), sites = require('./actions/sites'), { norm } = require('./fuzzy');
const { HATS, HAT_LV, SKINS } = require('../overlay/draw.js'), { LOCK, IDLE_NAMES } = require('../overlay/acts.js');
const need = (n) => Math.round(40 * Math.pow(Math.max(0, n - 1), 1.5)), levelOf = (xp) => { let n = 1; while (need(n + 1) <= xp) n++; return n; };
const REWARDS = [...Object.entries(HAT_LV).map(([id, lv]) => ({ k: 'hat', id, lv, name: HATS[id] })), ...Object.entries(SKINS).filter(([, s]) => s.lv).map(([id, s]) => ({ k: 'skin', id, lv: s.lv, name: s.name })), ...Object.entries(LOCK).map(([id, lv]) => ({ k: 'act', id, lv, name: IDLE_NAMES[id] }))].sort((a, b) => a.lv - b.lv);
const season = (d = new Date()) => { const m = d.getMonth() + 1, t = d.getDate(); return m === 12 && t >= 18 && t <= 26 ? 'xmas' : m === 10 && t >= 25 ? 'halloween' : (m === 12 && t === 31) || (m === 1 && t === 1) ? 'newyear' : ''; };
const seasonHat = (d = new Date()) => { const m = d.getMonth() + 1, t = d.getDate(); return m === 12 && t <= 26 ? 'santa' : m === 10 && t >= 25 ? 'pumpkin' : (m === 12 && t === 31) || (m === 1 && t === 1) ? 'party' : ''; };
const BEATS = { 0: 1, 1: 2, 2: 0 }; // Schere schlägt Papier, Papier schlägt Stein, Stein schlägt Schere
const RPS = ['Schere', 'Papier', 'Stein'], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), pick = (a) => a[(Math.random() * a.length) | 0], sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const outcome = (a, b) => (a === b ? 0 : BEATS[a] === b ? 1 : -1);

module.exports = (M) => {
  const C = () => M.settings.data, S = store('level', { xp: 0, day: '', gifts: [] }), en = () => C().language === 'en'; let found = null, busy = false; const duels = new Map(), say = (t, o) => M.say(t, o);
  const level = () => levelOf(S.get().xp || 0), today = () => new Date().toLocaleDateString('sv-SE');
  function gain(n) { const o = S.get(), was = levelOf(o.xp || 0); S.set({ ...o, xp: (o.xp || 0) + n }); const now = level(); if (now > was) { M.applySettings(); const neu = REWARDS.filter((r) => r.lv > was && r.lv <= now).map((r) => M.T(r.name)); setTimeout(() => { if (!M.gaming) M.slime('play', 'cheer'); say(neu.length ? `Level ${now}! Neu freigeschaltet: ${neu.join(', ')}.` : `Juhu, ich bin jetzt Level ${now}!`, { quiet: M.gaming, ms: 9000 }); }, 1800); } M.toSettings('xp', info()); }
  const info = () => { const xp = S.get().xp || 0, l = levelOf(xp); return { xp, level: l, from: need(l), to: need(l + 1), rewards: REWARDS }; };

  // ---- Jahreszeiten ----
  const cfg = (o) => { const s = C().seasons ? season() : '', h = C().seasons ? seasonHat() : ''; return { ...o, level: level(), season: s, hat: h && ['none', 'sprout'].includes(o.hat) ? h : o.hat }; };
  let snowAt = 0, party = 0, lastDay = '', lastSeason = null; const sky = (k, ms) => { if (M.isShown()) M.toOverlays('sky', k, ms); };
  function clock() {
    const d = new Date(), s = C().seasons ? season(d) : '', day = today(); if (s !== lastSeason) { if (lastSeason !== null) M.applySettings(); lastSeason = s; }
    if (day !== lastDay) { lastDay = day; if (S.get().day !== day) { S.set({ ...S.get(), day }); setTimeout(() => gain(15), 20000); } }
    if (!C().seasons || M.gaming || !M.isShown() || M.hiding || C().firstRun) return; const up = process.uptime(), g = S.get().gifts || [], y = d.getFullYear();
    if (s === 'xmas' && up > 25 && Date.now() - snowAt > 2 * 3600e3) { snowAt = Date.now(); sky('snow', 28000); }
    if (s === 'xmas' && d.getDate() >= 24 && up > 40 && !g.includes(day) && !busy && !M.answer && !M.picker) { S.set({ ...S.get(), gifts: [...g, day].slice(-12) }); M.slime('wake'); M.slime('play', 'present'); say('Frohe Weihnachten! Ich hab ein Geschenk für dich: 30 Extrapunkte!', { ms: 8000 }); setTimeout(() => gain(30), 6000); }
    const next = new Date(y + 1, 0, 1).getTime() - Date.now(); if (d.getMonth() === 11 && next < 16000 && party !== y + 1) { party = y + 1; for (let n = 10; n > 0; n--) if (next - n * 1000 > 0) setTimeout(() => say(`${n}!`, { ms: 950, quiet: true }), next - n * 1000); setTimeout(() => { sky('firework', 60000); M.slime('play', 'cheer'); say('Frohes neues Jahr!', { ms: 12000 }); }, Math.max(0, next)); }
  }
  setInterval(clock, 5000);

  // ---- Zocker-Modus ----
  function gaming(on, auto) { if (!!M.gaming === !!on) { if (!auto) say(on ? 'Der Zocker-Modus ist schon an.' : 'Der Zocker-Modus ist schon aus.'); return; } M.gaming = on ? (auto ? 'auto' : 'an') : false; if (on) M.slime('corner'); M.applySettings(); if (on) { if (!auto) say('Zocker-Modus an. Ich mach mich klein und bin leise. Viel Glück!', { ms: 3500 }); } else { M.slime('free'); if (!auto) say('Zocker-Modus aus. Da bin ich wieder in voller Größe!'); } }
  const game = (name) => { if (C().gameAuto && name && !M.gaming && M.noAuto !== name) gaming(true, true); else if (!name && M.gaming === 'auto') gaming(false, true); if (!name) M.noAuto = ''; };
  function cheer(win) { M.slime('play', win ? 'cheer' : 'sad', win ? {} : { dur: 1.8 }); if (win) { say(pick(['Jaaa! Gewonnen!', 'Du bist der Beste!', 'Was für ein Sieg!'])); gain(5); } else { setTimeout(() => M.slime('play', 'love'), 2000); say(pick(['Nächste Runde wird deine!', 'Kopf hoch, das war knapp!', 'Macht nichts, ich glaub an dich!'])); } }

  // ---- Twitch-Wecker ----
  const live = new Map(); async function twitch() { for (const c of C().twWatch) { let v; try { v = await sites.twLive(c.id); } catch { continue; } const o = live.get(c.id); if (v && !o?.v && Date.now() - (o?.told || 0) > 3 * 3600e3) { live.set(c.id, { v, told: Date.now() }); M.slime('wake'); if (M.gaming || M.answer || M.picker || busy) say(`${c.name} ist jetzt live!`, { quiet: true, ms: 9000 }); else { M.slime('play', 'wave'); if (await M.confirm(`${c.name} ist jetzt live! Soll ich den Stream öffnen?`)) shell.openExternal('https://www.twitch.tv/' + c.id); } } else live.set(c.id, { v, told: o?.told || 0 }); } }
  setTimeout(twitch, 45000); setInterval(twitch, 90000);

  // ---- Minispiele ----
  const choose = (q, o) => M.choose(q, o);
  async function rps() {
    let a = 0, b = 0; for (let k = 0; k < 9 && a < 2 && b < 2; k++) { const i = await choose(k ? `Es steht ${a} zu ${b}. Schere, Stein oder Papier?` : 'Wer zuerst zwei Punkte hat, gewinnt. Schere, Stein oder Papier?', RPS); if (i === null) return say('Okay, dann ein andermal.'); const j = (Math.random() * 3) | 0, r = outcome(i, j); r > 0 ? a++ : r < 0 && b++; M.slime('play', r > 0 ? 'surprise' : r < 0 ? 'giggle' : 'jelly'); say(r ? (r > 0 ? `Ich hatte ${RPS[j]}. Punkt für dich!` : `Ich hatte ${RPS[j]}. Punkt für mich!`) : `Ich hatte auch ${RPS[j]}. Unentschieden!`); await sleep(3300); }
    if (a > b) { M.slime('play', 'sad', { dur: 1.8 }); say(`${a} zu ${b}. Du hast gewonnen!`); gain(15); } else { M.slime('play', 'joy'); say(`${b} zu ${a} für mich! Revanche?`); gain(5); }
  }
  async function quiz(ids) {
    const L = en() ? QUIZ.en : QUIZ.de; ids ||= shuffle([...L.keys()]).slice(0, 5); let n = 0;
    for (const [k, i] of ids.entries()) { const [q, right, ...w] = L[i], o = shuffle([right, ...w]), a = await choose(`Frage ${k + 1}: ${q}`, o); if (a === null) return null; const ok = o[a] === right; if (ok) n++; M.slime('play', ok ? 'joy' : 'tilt', { dur: 2 }); say(ok ? pick(['Richtig!', 'Stimmt genau!', 'Perfekt!']) : `Leider falsch. Richtig ist ${right}.`); await sleep(ok ? 2200 : 3400); } return n;
  }
  const shuffle = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  async function hide() { let sum = 0; say('Such mich dreimal und klick mich an! Ich verstecke mich am unteren Rand.', { ms: 3500 }); await sleep(3300); for (let k = 0; k < 3; k++) { M.slime('seek'); const t = await new Promise((r) => { const tm = setTimeout(() => r(null), 60000); found = (s) => { clearTimeout(tm); r(s); }; }); found = null; if (t === null) { M.slime('show'); say('Zu gut versteckt! Ich komme wieder raus.'); return null; } sum += t; say(k < 2 ? `Gefunden nach ${sec(t)} Sekunden! Noch ${2 - k} Mal.` : `Gefunden nach ${sec(t)} Sekunden!`, { ms: 2300 }); await sleep(2400); } return Math.round(sum * 10) / 10; }
  const sec = (s) => s.toLocaleString(en() ? 'en-US' : 'de-DE', { maximumFractionDigits: 1 });
  async function solo(k) {
    if (k === 'rps') return rps(); if (k === 'quiz') { const n = await quiz(); if (n === null) return say('Okay, dann ein andermal.'); gain(n * 4); M.slime('play', n > 3 ? 'cheer' : 'joy'); return say(n === 5 ? 'Alle 5 richtig! Du bist ein Genie!' : `${n} von 5 richtig!`); }
    const t = await hide(); if (t === null) return; const best = S.get().hide; gain(12); if (!best || t < best) { S.set({ ...S.get(), hide: t }); return say(best ? `Neuer Rekord: ${sec(t)} Sekunden!` : `Du hast ${sec(t)} Sekunden gebraucht. Das ist dein erster Rekord!`); } return say(`Du hast ${sec(t)} Sekunden gebraucht. Dein Rekord ist ${sec(best)}.`);
  }
  const NAME = { rps: 'Schere, Stein, Papier', quiz: 'ein Quiz', hide: 'Verstecken' };
  // Gegen Freunde: bei Schere-Stein-Papier legt sich jeder erst verdeckt fest, damit niemand schummeln kann
  async function fight(f, d) {
    d.on = true; busy = true; try {
      if (d.k === 'rps') { const i = await choose(`Gegen ${f.n}: Schere, Stein oder Papier?`, RPS); d.pick = i === null ? (Math.random() * 3) | 0 : i; d.salt = crypto.randomBytes(12).toString('hex'); M.party.mini(f, { k: 'rps', s: 'hash', h: sha(d.pick + d.salt) }); d.sent = true; if (!d.hash) say(`Ich warte auf ${f.n}.`, { quiet: true }); reveal(f, d); }
      else { const r = d.k === 'quiz' ? await quiz(d.ids) : await hide(); d.mine = r === null ? -1e6 : d.k === 'quiz' ? r : -r; M.party.mini(f, { k: d.k, s: 'score', v: d.mine }); if (d.theirs === undefined) say(`Ich warte auf das Ergebnis von ${f.n}.`, { quiet: true }); compare(f, d); }
    } finally { busy = false; }
  }
  function reveal(f, d) { if (d.sent && d.hash && !d.open) { d.open = true; M.party.mini(f, { k: 'rps', s: 'open', v: d.pick, salt: d.salt }); } if (!d.open || d.other === undefined) return; duels.delete(f.id); const r = outcome(d.pick, d.other); end(f, r, r ? `Du: ${M.T(RPS[d.pick])}. ${f.n}: ${M.T(RPS[d.other])}.` : `Beide ${M.T(RPS[d.pick])}.`); }
  function compare(f, d) { if (d.mine === undefined || d.theirs === undefined) return; duels.delete(f.id); const show = (v) => (v <= -1e5 ? '–' : d.k === 'quiz' ? String(v) : `${sec(-v)} s`); end(f, Math.sign(d.mine - d.theirs), `Du: ${show(d.mine)}. ${f.n}: ${show(d.theirs)}.`); }
  function end(f, r, t) { M.slime('play', r > 0 ? 'cheer' : r < 0 ? 'sad' : 'jelly'); M.toLeader('fact', f.id, r > 0 ? 'sad' : r < 0 ? 'cheer' : 'jelly'); say(`${t} ${M.T(r > 0 ? 'Du hast gewonnen!' : r < 0 ? 'Diesmal verloren!' : 'Unentschieden!')}`, { ms: 8000 }); gain(r > 0 ? 20 : 8); }
  async function message(f, m) {
    if (!Object.hasOwn(NAME, m.k)) return; let d = duels.get(f.id);
    if (m.s === 'ask') { const ids = m.k === 'quiz' ? (Array.isArray(m.ids) ? m.ids.slice(0, 5).filter((x) => Number.isInteger(x) && x >= 0 && x < QUIZ.de.length) : []) : null; if ((ids && ids.length !== 5) || busy || M.gaming || M.answer || M.picker || !C().partyPlay || !(await M.confirm(`${f.n} fordert dich heraus: ${M.T(NAME[m.k])}. Machst du mit?`))) return M.party.mini(f, { k: m.k, s: 'no' }); d = { k: m.k, ids }; duels.set(f.id, d); M.party.mini(f, { k: m.k, s: 'ok' }); return fight(f, d); }
    if (!d || d.k !== m.k) return; if (m.s === 'no') { duels.delete(f.id); return say(`${f.n} kann gerade nicht.`); } if (m.s === 'ok' && !d.on) return fight(f, d);
    if (m.s === 'hash' && !d.hash && /^[0-9a-f]{64}$/.test(m.h)) { d.hash = m.h; return reveal(f, d); } if (m.s === 'open' && d.hash && d.sent && [0, 1, 2].includes(m.v)) { if (sha(m.v + String(m.salt)) !== d.hash) { duels.delete(f.id); return say(`Da stimmt was nicht, die Runde mit ${f.n} zählt nicht.`); } d.other = m.v; return reveal(f, d); }
    if (m.s === 'score' && typeof m.v === 'number' && Number.isFinite(m.v)) { d.theirs = Math.max(-1e6, Math.min(5, m.v)); return compare(f, d); }
  }
  async function mini(k, who) {
    if (busy) return say('Wir spielen doch gerade schon!'); if (who === undefined) { busy = true; try { await solo(k); } finally { busy = false; } return; }
    const f = M.party.find(who); if (!f) return say(who ? `${who} ist gerade nicht in der Party.` : 'Gerade ist niemand aus deiner Party online.'); const d = { k, ids: k === 'quiz' ? shuffle([...QUIZ.de.keys()]).slice(0, 5) : null }; duels.set(f.id, d); M.party.mini(f, { k, s: 'ask', ids: d.ids || undefined }); say(`Ich frage ${f.n}.`); setTimeout(() => { if (duels.get(f.id) === d && !d.on) { duels.delete(f.id); say(`${f.n} antwortet gerade nicht.`); } }, 32000);
  }
  return { level, info, gain, cfg, gaming, game, cheer, mini, message, sky, found: (s) => found?.(s), busy: () => busy, twitch, season };
};
Object.assign(module.exports, { need, levelOf, REWARDS, season, seasonHat, outcome, norm });
