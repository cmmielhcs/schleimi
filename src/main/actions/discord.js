'use strict';
// Steuert die normale Discord-App über die Windows-Bedienhilfen. Kein Token, kein Selfbot.
const { shell } = require('electron'); const helper = require('../helper'); const { best, sim } = require('../fuzzy'); const { store } = require('../settings'); const apps = require('./apps');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), known = store('discord-kontakte', []);
const DM = /^(?:(?:\d+\s+\S+|unread|ungelesen)[^,]*,\s*)?(.+?) \((direct message|direktnachricht|group message|gruppennachricht|gruppenchat)\)/i;
const win = async () => (await helper.call('windows')).find((w) => /^Discord(?:PTB|Canary)?$/.test(w.p));
const ui = (w) => helper.call('ui', { h: w.h });
async function ready(tries = 50) {
  let w = await win(), started = false; for (let k = 0; k < tries; k++) {
    if (!w) { if (!started) { started = true; const a = apps.find('Discord'); a && a.score > 0.9 ? await apps.launch(a.item) : await shell.openExternal('discord://-/channels/@me'); } }
    else { if (w.min) { await helper.call('show', { h: w.h, how: 9 }); await sleep(500); } const u = await ui(w).catch(() => []); if (u.length > 40) return { w, u }; }
    await sleep(600); w = await win();
  } throw new Error('Discord antwortet nicht');
}
const parse = (u) => u.flatMap((e) => { const m = (e.c === 'Hyperlink' || e.c === 'ListItem') && e.n.match(DM); return m ? [{ name: m[1].trim(), group: /gr/i.test(m[2]), i: e.i }] : []; });
function remember(l) { const old = known.get(), names = [...new Set([...l.filter((x) => !x.group).map((x) => x.name), ...old])].slice(0, 300); if (names.length !== old.length || names[0] !== old[0]) known.set(names); }
async function sidebar() {
  let { w, u } = await ready(), l = parse(u); if (!l.length) { const h = u.find((e) => /^(?:direct messages|direktnachrichten)/i.test(e.n) && ['TreeItem', 'Button', 'Hyperlink', 'ListItem'].includes(e.c)); if (h) { await helper.call('uiinvoke', { i: h.i }); for (let k = 0; k < 8 && !l.length; k++) { await sleep(350); u = await ui(w); l = parse(u); } } }
  if (l.length) remember(l); return { w, l };
}
// Liest die Kontaktliste still mit, ohne Discord zu starten oder nach vorn zu holen
async function peek() { const w = await win(); if (!w || w.min) return; await ui(w).catch(() => []); await sleep(2500); remember(parse(await ui(w).catch(() => []))); }
const titleName = (t) => (t || '').replace(/^\(\d+\)\s*/, '').replace(/^Discord \| /, '').replace(/ - Discord$/, '').replace(/^•\s*/, '').trim();
// Öffnet den Chat. Gibt {w, name, score} zurück; prüft am Fenstertitel, dass wirklich der richtige offen ist.
async function open(who, aliases = []) {
  const al = best(who, aliases.filter((a) => a.name && a.user), (a) => a.name); const target = al && al.score > 0.8 ? al.item.user : who;
  const { w, l } = await sidebar(); const b = best(target, l, (x) => x.name); let name, score;
  if (b && b.score >= 0.7) { name = b.item.name; score = al && al.score > 0.8 ? al.score : b.score; await helper.call('uiinvoke', { i: b.item.i }); }
  else { // Schnellsuche von Discord: @ sucht nur Personen
    const k = best(target, known.get()); name = k && k.score > 0.78 ? k.item : target; if (!(await helper.call('focus', { h: w.h }))) throw new Error('Discord ließ sich nicht nach vorn holen');
    await helper.call('combo', { vks: [17, 75] }); await sleep(450); await helper.call('type', { text: '@' + name }); await sleep(1100); await helper.call('combo', { vks: [13] }); await sleep(500); score = null;
  }
  for (let k = 0; k < 16; k++) { await sleep(220); const t = titleName(await helper.call('title', { h: w.h })), s = Math.max(sim(target, t), sim(name, t)); if (/^@/.test(t) || b?.item.group ? s > 0.68 : false) return { w, name: t.replace(/^@/, ''), score: score ?? s }; }
  if (score === null) await helper.call('combo', { vks: [27] }).catch(() => {}); return null;
}
async function button(w, re, not, tries = 12) { for (let k = 0; k < tries; k++) { const e = (await ui(w)).find((x) => x.c === 'Button' && re.test(x.n) && !(not && not.test(x.n))); if (e) return e; await sleep(300); } return null; }
async function call(chat, video) {
  const b = await button(chat.w, video ? /start video call|videoanruf (?:starten|beginnen)/i : /start voice call|sprachanruf (?:starten|beginnen)|^anruf(?:en| starten)/i); if (!b) return false; await helper.call('uiinvoke', { i: b.i }); return true;
}
async function send(chat, text) {
  if (!(await helper.call('focus', { h: chat.w.h }))) throw new Error('Discord ließ sich nicht nach vorn holen');
  let box = null; for (let k = 0; k < 10 && !box; k++) { box = (await ui(chat.w)).find((e) => e.c === 'Edit' && /^(?:message|nachricht)/i.test(e.n) && !e.off); if (!box) await sleep(300); } if (!box) return false;
  if (!(await helper.call('uifocus', { i: box.i }))) return false;
  const ok = async () => { const f = await helper.call('foreground'); return f.h === chat.w.h && sim(chat.name, titleName(f.t)) > 0.9; }; if (!(await ok())) return false;
  await helper.call('type', { text }, 60000); await sleep(250); if (!(await ok())) return false; await helper.call('combo', { vks: [13] }); return true;
}
async function press(re) { const w = await win(); if (!w) return false; if (w.min) { await helper.call('show', { h: w.h, how: 9 }); await sleep(600); } const b = await button(w, re, null, 4); if (!b) return false; await helper.call('uiinvoke', { i: b.i }); return true; }
module.exports = { peek, open, call, send, sidebar, contacts: () => known.get(), hangup: () => press(/^(?:disconnect|verbindung trennen|trennen|auflegen|leave call|anruf verlassen)/i), mute: (deaf) => press(deaf ? /^(?:deafen|undeafen|ton aus|ton ein|taub|ein-?\/?ausgabe)/i : /^(?:mute|unmute|stummschalten|stummschaltung aufheben)$/i), parse, titleName };
