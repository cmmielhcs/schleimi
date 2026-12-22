'use strict';
// Updates: liest latest.json aus der Update-Quelle, prüft die Signatur und tauscht den App-Code aus.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), { app } = require('electron'); const { store } = require('./settings');
const ROOT = path.join(__dirname, '..', '..'), PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), KEY = require('./update-key.json').key, PARTS = ['src', 'native', 'assets', 'package.json'];
const deps = (p) => crypto.createHash('sha256').update(JSON.stringify(p.dependencies)).digest('hex').slice(0, 12), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const OK = /^(?:src|native|assets)\/[\w./ -]+$|^package\.json$/;
function verify(raw) { const { data, sig } = JSON.parse(raw); if (typeof data !== 'string' || !crypto.verify(null, Buffer.from(data), KEY, Buffer.from(sig, 'base64'))) throw new Error('Signatur stimmt nicht'); return JSON.parse(data); }
module.exports = (M, H) => {
  const C = () => M.settings.data, feeds = process.env.SCHLEIMI_FEED ? [process.env.SCHLEIMI_FEED] : PKG.updateFeeds || [], seen = store('version', {}); let st = { s: 'neu', version: PKG.version }, info = null, feed = null, running = false;
  const set = (o) => { st = { version: PKG.version, ...o }; H.send(st); return st; }, notes = (n) => (n?.[C().language] || n?.de || []);
  async function read(f, name) { if (/^https:\/\//.test(f)) { const r = await fetch(f.replace(/\/$/, '') + '/' + name, { signal: AbortSignal.timeout(60000), cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); } return fs.promises.readFile(path.resolve(ROOT, f, name)); }
  async function check() {
    if (running) return st; info = null; let err = null, reached = false;
    for (const f of feeds) try { const i = verify((await read(f, 'latest.json')).toString()); reached = true; if (newer(i.version, PKG.version) && (!info || newer(i.version, info.version))) { info = i; feed = f; } } catch (e) { err = e; }
    if (info) { const fits = info.electron === process.versions.electron && info.deps === deps(PKG); return set({ s: fits ? 'da' : 'gross', latest: info.version, notes: notes(info.notes) }); }
    if (err && !reached) M.log({ text: 'Update: ' + err.message, did: 'Fehler' }); return set({ s: reached ? 'aktuell' : 'offline' });
  }
  async function install() {
    if (running) return st; if (!info) await check(); if (!info || st.s !== 'da') return st; if (!app.isPackaged) return set({ s: 'dev' }); running = true; const i = info; set({ s: 'laden', latest: i.version });
    const neu = path.join(ROOT, '.neu'), alt = path.join(ROOT, '.alt'); try {
      if (!/^[\w.-]+$/.test(i.file)) throw new Error('Dateiname'); const buf = await read(feed, i.file); if (crypto.createHash('sha256').update(buf).digest('hex') !== i.sha256) throw new Error('Prüfsumme stimmt nicht');
      const files = JSON.parse(zlib.gunzipSync(buf)); if (!files['package.json'] || !files['src/main/main.js']) throw new Error('Paket unvollständig'); fs.rmSync(neu, { recursive: true, force: true });
      for (const [n, b] of Object.entries(files)) { if (!OK.test(n) || n.split('/').includes('..')) throw new Error('Unerlaubter Pfad'); const p = path.join(neu, n); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(b, 'base64')); }
      M.say('Ich installiere kurz mein Update und bin gleich wieder da!'); seen.set({ ...seen.get(), tried: i.version, triedAt: Date.now() }); await sleep(3200); H.stop(); await sleep(700); fs.rmSync(alt, { recursive: true, force: true }); fs.mkdirSync(alt); const done = [];
      try { for (const p of PARTS) { for (let k = 0; ; k++) try { fs.renameSync(path.join(ROOT, p), path.join(alt, p)); break; } catch (e) { if (k > 12) throw e; await sleep(250); } done.push(p); fs.renameSync(path.join(neu, p), path.join(ROOT, p)); } }
      catch (e) { for (const p of done.reverse()) { fs.rmSync(path.join(ROOT, p), { recursive: true, force: true }); fs.renameSync(path.join(alt, p), path.join(ROOT, p)); } M.log({ text: 'Update: ' + e.message, did: 'Fehler' }); }
      app.relaunch(); app.exit(0);
    } catch (e) { running = false; M.log({ text: 'Update: ' + e.message, did: 'Fehler' }); M.say('Das Update hat nicht geklappt. Ich versuche es später nochmal.'); return set({ s: 'fehler', latest: i.version }); }
  }
  // Per Sprache: „Such nach Updates“
  async function ask() { M.slime('play', 'search', { dur: 3 }); await check(); if (st.s === 'da') return install(); M.say({ gross: 'Es gibt eine große neue Version, die neu installiert werden muss.', offline: 'Ich erreiche die Update-Quelle gerade nicht.' }[st.s] || 'Ich bin schon auf dem neuesten Stand!'); }
  async function tick() {
    if (running) return; if (!info || Date.now() - (tick.t || 0) > 30 * 60e3) { tick.t = Date.now(); await check(); } if (!info || H.busy() || Date.now() - (M.lastCmd || 0) < 60e3) return;
    if (C().autoUpdate && st.s === 'da') { const v = seen.get(); if (v.tried === info.version && Date.now() - v.triedAt < 24 * 3600e3) return; /* ließ sich nicht starten: nicht dauernd neu versuchen */ if (Date.now() - (tick.f || 0) < 6 * 3600e3) return; tick.f = Date.now(); return install(); }
    const v = seen.get(); if (v.hint === info.version && Date.now() - (v.at || 0) < 24 * 3600e3) return; seen.set({ ...v, hint: info.version, at: Date.now() }); M.slime('play', 'joy'); const n = notes(info.notes).slice(0, 3).join(', ');
    if (st.s === 'gross') return M.say(`Es gibt ein neues Update: Version ${info.version}. Lade es herunter, um neue Funktionen zu bekommen!`, { ms: 12000 });
    if (await M.confirm(`Es gibt ein neues Update, Version ${info.version}! Neu: ${n}. Soll ich es herunterladen?`)) return install(); M.say('Okay. Du findest das Update jederzeit in den Einstellungen unter System.');
  }
  function start() {
    const v = seen.get(); if (v.v !== PKG.version) { seen.set({ ...v, v: PKG.version }); if (!C().firstRun) setTimeout(() => { M.slime('play', 'joy'); M.say(`Ich bin jetzt Version ${PKG.version}! Neu: ${notes(PKG.notes).slice(0, 4).join(', ')}.`, { ms: 12000 }); }, 5000); }
    if (app.isPackaged) setTimeout(() => { for (const d of ['.alt', '.neu']) fs.rm(path.join(ROOT, d), { recursive: true, force: true }, () => {}); }, 60000);
    if (process.env.SCHLEIMI_TEST) return; setTimeout(function f() { tick().catch(() => {}); setTimeout(f, 20000); }, 20000);
  }
  return { check, install, ask, start, tick, status: () => st };
};
module.exports.deps = deps;
