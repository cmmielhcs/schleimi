'use strict';
const helper = require('../helper'); const { sim, norm } = require('../fuzzy'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BROWSERS = new Set(['brave', 'chrome', 'msedge', 'firefox', 'opera', 'vivaldi', 'arc', 'chromium', 'zen', 'librewolf']);
if (process.env.SCHLEIMI_TEST) BROWSERS.add('electron'); const isBrowser = (w) => BROWSERS.has(w.p.toLowerCase());
const CLICK = new Set(['Button', 'Hyperlink', 'ListItem', 'TreeItem', 'MenuItem', 'TabItem', 'CheckBox', 'RadioButton', 'ComboBox', 'SplitButton', 'Edit']);
const DANGER = /kauf|bestell|bezahl|zahlen|buy|purchase|order now|checkout|kasse|pay\b|lösch|delete|entfern|remove|abonn|subscribe|spende|donate|senden|send\b|abschicken|submit|veröffentlich|publish|posten|post\b|kündig|abmelden|log ?out|sign ?out|überweis|transfer|akzeptier|zustimm|accept|agree/i;
const front = async () => (await helper.call('windows')).find((w) => !w.min);
const browser = async () => { const l = await helper.call('windows'); return l.find((w) => !w.min && BROWSERS.has(w.p.toLowerCase())) || l.find((w) => BROWSERS.has(w.p.toLowerCase())); };
const KEYS = { newtab: [17, 84], closetab: [17, 87], reopentab: [17, 16, 84], nexttab: [17, 9], prevtab: [17, 16, 9], back: [18, 37], forward: [18, 39], reload: [116], bottom: [17, 35], top: [17, 36], full: [122], zoomin: [17, 187], zoomout: [17, 189] };
async function keys(a, n = 1) {
  const w = await browser(); if (!w || !(await helper.call('focus', { h: w.h }))) return false;
  if (a === 'down' || a === 'up') { if (n < 1) for (let k = 0; k < 5; k++) { await helper.call('combo', { vks: [a === 'down' ? 40 : 38] }); await sleep(40); } else for (let k = 0; k < n; k++) { await helper.call('combo', { vks: [a === 'down' ? 34 : 33] }); await sleep(260); } return true; }
  await helper.call('combo', { vks: KEYS[a] }); return true;
}
async function list(w, text) { let u = []; for (let k = 0; k < 4; k++) { u = await helper.call('ui', { h: w.h, text: !!text }).catch(() => []); if (u.length > 12) break; await sleep(400); } return u; }
// Erst im vordersten Fenster suchen, dann im Browser dahinter
async function find(q, kind) { const f = await front(), h = f && (await findIn(f, q, kind)); if (h) return h; const w = await browser(); return w && !w.min && w.h !== f?.h ? findIn(w, q, kind) : null; }
async function findIn(w, q, kind) {
  const u = await list(w), n = norm(q); let b = null;
  for (const e of u) {
    if (!e.n || !e.en || (kind ? !kind.has(e.c) : !CLICK.has(e.c))) continue; const m = norm(e.n); let s = sim(q, e.n.slice(0, 90)); if (m.startsWith(n) && n.length > 2) s = Math.max(s, 0.9 + 0.08 * (n.length / m.length)); else if (` ${m} `.includes(` ${n} `) && n.length > 2) s = Math.max(s, 0.8 + 0.12 * (n.length / m.length)); if (e.off) s -= 0.12; if (e.c === 'Button' || e.c === 'Hyperlink') s += 0.01;
    if (!b || s > b.score) b = { e, score: s, w };
  } return b && b.score > 0.66 ? b : null;
}
async function nth(n) { const w = await browser(); if (!w) return null; const u = await list(w), d = u.findIndex((e) => e.c === 'Document'); const seen = new Set(), l = u.slice(Math.max(0, d)).filter((e) => e.c === 'Hyperlink' && !e.off && e.n.length > 14 && e.w > 140 && e.y > w.y + 170 && e.x > w.x + w.w * 0.07 && !seen.has(e.n) && seen.add(e.n)); return l[n] ? { e: l[n], w, score: 1 } : null; }
async function press(hit) { await helper.call('focus', { h: hit.w.h }); if (hit.e.c === 'Edit') return helper.call('uifocus', { i: hit.e.i }); return helper.call('uiinvoke', { i: hit.e.i }); }
async function fill(q, text) {
  const E = new Set(['Edit', 'ComboBox']); let h = await find(q.replace(/^(?:die|das|der|den)\s+/i, ''), E); const f = await front(), w = f && BROWSERS.has(f.p.toLowerCase()) ? f : (await browser()) || f; if (!w) return false;
  if (!h) { const u = (await list(w)).filter((e) => E.has(e.c) && !e.off && !e.pw); const e = (/such|search/i.test(q) && u.find((x) => /such|search/i.test(x.n) && x.y > w.y + 90)) || u.find((x) => x.foc) || u.find((x) => x.y > w.y + 90); if (e) h = { e, w }; } if (!h || h.e.pw) return false;
  if (!(await helper.call('focus', { h: h.w.h }))) return false; if (!(await helper.call('uifocus', { i: h.e.i })) || (await helper.call('foreground')).h !== h.w.h) return false; if (await helper.call('uivalue', { i: h.e.i }).catch(() => '')) await helper.call('combo', { vks: [17, 65] }); await helper.call('type', { text }, 60000); { const has = async () => (await helper.call('uivalue', { i: h.e.i }).catch(() => '')).includes(text.slice(0, 20)); for (let k = 0; k < 8 && !(await has()); k++) await sleep(80); if ((await helper.call('foreground')).h !== h.w.h) return false; } if (/such|search/i.test(q + h.e.n)) { await sleep(120); await helper.call('combo', { vks: [13] }); } return true;
}
async function read(max = 700) { const w = await browser(); if (!w) return null; const u = await list(w, true), d = u.findIndex((e) => e.c === 'Document'); const t = u.slice(Math.max(0, d)).filter((e) => e.c === 'Text' && e.n.trim().length > 2).map((e) => e.n.trim()); const long = t.filter((x) => x.length > 45); return { title: w.t, text: (long.length > 2 && max < 2000 ? long : t).join(' ').slice(0, max) }; }
module.exports = { keys, find, nth, press, fill, read, front, browser, list, DANGER, sleep, isBrowser };
