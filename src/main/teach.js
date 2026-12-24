'use strict';
// Eigene Webseiten-Befehle: einmal vormachen, danach auf Zuruf wiederholen.
const { shell } = require('electron'); const helper = require('./helper'), web = require('./actions/web'), sites = require('./actions/sites'); const { sleep } = web;
const MAX = 40, EDIT = new Set(['Edit', 'ComboBox']), GO = new Set(['Button', 'Hyperlink', 'ListItem', 'TreeItem', 'MenuItem', 'TabItem', 'CheckBox', 'RadioButton', 'SplitButton', 'DataItem']);
const isUrl = (s) => /^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#].*)?$/i.test(s.trim());
const toUrl = (s) => (isUrl(s) ? (/^https?:/i.test(s) ? s.trim() : 'https://' + s.trim()) : 'https://www.google.com/search?q=' + encodeURIComponent(s));
const addr = (e) => sites.isAddr({ c: 'Edit', n: e.n || '', a: e.a || '' });
// Rohe Ereignisse in Schritte umwandeln
function build(url, ev) {
  const s = [], st = { url: /^https?:/i.test(url || '') ? url : '', steps: s };
  for (const e of ev) {
    if (e.k === 'input') { if (addr(e)) { if (!e.enter) continue; if (!s.length) st.url = toUrl(e.v); else s.push({ k: 'url', v: toUrl(e.v) }); } else { const l = s[s.length - 1]; if (l?.k === 'input' && l.n === e.n && !l.enter) s.pop(); s.push({ k: 'input', n: e.n.slice(0, 120), v: e.v.slice(0, 500), enter: !!e.enter }); } }
    else if (e.k === 'click') { if (addr(e) || EDIT.has(e.c)) continue; if (/^(?:schließen|close|minimieren|minimize|maximieren|maximize|wiederherstellen|restore)$/i.test(e.n)) continue; s.push({ k: 'click', n: e.n.slice(0, 160), c: e.c }); }
  } s.length = Math.min(s.length, MAX); return st;
}
module.exports = (M) => {
  let rec = null, stop = false; const say = (t, o) => M.say(t, o);
  helper.on('rec', (e) => { if (!rec || !web.isBrowser({ p: e.p || '' })) return; if (e.k === 'pw') { rec.pw = true; return; } rec.ev.push(e); M.slime('play', 'wink'); });
  async function start() {
    if (rec) return; const w = await web.browser(); let url = ''; if (w && !w.min) { url = await sites.url(w).catch(() => ''); await helper.call('focus', { h: w.h }); } else await shell.openExternal('https://www.google.com');
    rec = { ev: [], url, pw: false }; M.teaching = true; await helper.call('record', { on: true }); M.slime('play', 'read', { dur: 5 }); say('Ich schau zu! Mach es einmal im Browser vor und sag dann „Fertig“.', { ms: 600000, buttons: ['Fertig', 'Abbrechen'] }); clearTimeout(start.t); start.t = setTimeout(() => finish(false), 600000);
  }
  async function finish(ok) {
    if (!rec) return; const r = rec; await helper.call('record', { on: false }).catch(() => {}); await sleep(260); rec = null; M.teaching = false; clearTimeout(start.t); M.bubble(null);
    if (!ok) return say('Okay, ich hab nichts gemerkt.'); const st = build(r.url, r.ev); if (!st.steps.length && !st.url) return say('Ich hab keine Schritte gesehen. Klick beim nächsten Mal etwas im Browser an.');
    M.askText(`${r.pw ? 'Passwörter merke ich mir nie. ' : ''}Das waren ${st.steps.length} Schritte. Bei welchem Satz soll ich das machen?`, (t) => { t = t.replace(/^(?:wenn ich sage|bei|if i say|when i say)\s+/i, '').replace(/[„“".!?]+/g, '').trim().slice(0, 80); if (!t) return; const l = M.settings.data.commands.filter((c) => c.phrase.toLowerCase() !== t.toLowerCase()); M.settings.set({ commands: [...l, { phrase: t, kind: 'steps', value: JSON.stringify(st) }] }); M.applySettings(); M.gain(10); M.slime('play', 'joy'); say(`Gemerkt! Sag einfach „${t}“.`); });
  }
  const fast = async (q, kind, ms) => { const end = Date.now() + ms; for (;;) { if (stop) return null; const h = await web.find(q, kind); if (h && h.score > 0.8) return h; if (Date.now() > end) return h; await sleep(350); } };
  async function play(value) {
    let st; try { st = JSON.parse(value); } catch { return say('Diesen Befehl kann ich nicht lesen.'); } stop = false; M.slime('play', 'work', { dur: 3 }); if (/^https?:/i.test(st.url || '')) { await shell.openExternal(st.url); await sleep(2200); }
    for (const [i, x] of (Array.isArray(st.steps) ? st.steps : []).slice(0, MAX).entries()) {
      if (stop) return; const n = String(x.n || '');
      if (x.k === 'url') { if (/^https?:/i.test(x.v)) await shell.openExternal(x.v); await sleep(2200); continue; }
      if (x.k === 'click') { const h = await fast(n, GO, 9000); if (!h) { M.slime('play', 'sad'); return say(`Bei Schritt ${i + 1} finde ich „${n.slice(0, 40)}“ nicht mehr.`); } if (web.DANGER.test(h.e.n) && !(await M.confirm(`Wirklich auf „${h.e.n.slice(0, 60)}“ klicken?`))) return say('Okay, ich lass es.'); await web.press(h); await sleep(900); continue; }
      if (x.k === 'input') { const h = await fast(n, EDIT, 9000); if (!h || h.e.pw || !(await helper.call('focus', { h: h.w.h })) || !(await helper.call('uifocus', { i: h.e.i }))) return say(`Bei Schritt ${i + 1} finde ich das Eingabefeld nicht mehr.`); if ((await helper.call('foreground')).h !== h.w.h) return; if (await helper.call('uivalue', { i: h.e.i }).catch(() => '')) await helper.call('combo', { vks: [17, 65] }); await helper.call('type', { text: String(x.v) }, 60000); if (x.enter) { await sleep(150); if ((await helper.call('foreground')).h !== h.w.h) return; await helper.call('combo', { vks: [13] }); } await sleep(1100); }
    } M.slime('play', 'joy'); return say('Erledigt!');
  }
  return { start, finish, play, cancel: () => { stop = true; if (rec) finish(false); }, active: () => !!rec };
};
module.exports.build = build; module.exports.toUrl = toUrl;
