'use strict';
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, powerMonitor, session, safeStorage, shell } = require('electron');
const path = require('path'), fs = require('fs'); const { Settings, DIR, DEFAULTS } = require('./settings');
app.setPath('userData', path.join(DIR, 'profil')); app.setName('Schleimi'); app.setAppUserModelId('schleimi.desktopmate');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('disable-background-timer-throttling');
if (!app.requestSingleInstanceLock() || process.argv.includes('--quit')) { app.quit(); process.exit(0); }
const { utilityProcess } = require('electron'); const helper = require('./helper'), nlu = require('./nlu'), apps = require('./actions/apps'), discord = require('./actions/discord');
const { T, setLang, missed } = require('../i18n/i18n.js'); const SRC = path.join(__dirname, '..'), PRE = path.join(SRC, 'preload.js'), TEST = !!process.env.SCHLEIMI_TEST; process.on('uncaughtException', (e) => { if (!quitting) M.log({ text: String(e?.message || e), did: 'Fehler' }); }); process.on('unhandledRejection', (e) => M.log({ text: String(e?.message || e), did: 'Fehler' }));
const settings = new Settings(), C = () => settings.data; let overlays = new Map(), leader = null, ears = null, setWin = null, panel = null, tray = null, stt = null, sttState = 'laden', quitting = false; const history = [];
const web = (o = {}) => ({ preload: PRE, contextIsolation: true, sandbox: true, backgroundThrottling: false, ...o });
const send = (w, c, ...a) => { if (w && !w.isDestroyed()) w.webContents.send('s:' + c, ...a); };

const M = {
  settings, history,
  log(e) { history.unshift({ t: Date.now(), ...e }); history.length = Math.min(history.length, 80); send(setWin, 'history', history); if (TEST) console.log('LOG', JSON.stringify(e)); },
  slime: (cmd, ...a) => send(leader, 'cmd', cmd, ...a), setVoice: (v) => { M.voiceState = v; send(leader, 'cmd', 'voice', v); },
  say(text, o = {}) { text = T(text); if (M.sink) M.sink.push(text); if (TEST) console.log('SAGT', text); if (C().bubbles) send(leader, 'bubble', { text, ms: o.ms || Math.max(3200, 1500 + text.length * 70), buttons: o.buttons }); if (C().replyMode !== 'off' && !o.quiet) send(ears, 'speak', text); },
  capture() { const s = (M.sink = []); return () => { M.sink = null; return s.join(' '); }; },
  // Ja/Nein-Frage: per Stimme, Klick oder Zeitablauf (= Nein)
  confirm(text) { M.answer?.(false); return new Promise((res) => { let tm; const done = (v) => { clearTimeout(tm); M.answer = M.rearm = null; send(ears, 'ask', false); send(ears, 'hush'); M.setVoice(null); send(leader, 'bubble', null); res(v); }; M.rearm = () => { clearTimeout(tm); tm = setTimeout(() => done(false), 20000); }; M.rearm(); M.answer = done; M.reask = false; send(ears, 'ask', true); M.setVoice('listen'); M.say(text, { ms: 40000, buttons: [T('Ja'), T('Nein')] }); }); },
  askText(q, cb) { send(ears, 'ask', true); M.setVoice('listen'); M.say(q, { ms: 15000 }); M.next = { cb, until: Date.now() + 15000 }; setTimeout(() => { if (M.next && Date.now() >= M.next.until) { M.next = null; if (!M.answer) send(ears, 'ask', false); if (M.voiceState === 'listen') M.setVoice(null); } }, 15100); },
  cancel() { M.answer?.(false); M.next = null; send(ears, 'ask', false); M.brain.cancel(); M.setVoice(null); M.slime('stopact'); send(ears, 'hush'); },
  openSettings, applySettings, hideOverlays: (h) => overlays.forEach((w) => w.setOpacity(h ? 0 : 1)),
  aiKey() { try { return C().aiKey ? safeStorage.decryptString(Buffer.from(C().aiKey, 'base64')) : ''; } catch { return ''; } },
};
M.exec = require('./exec')(M); M.brain = require('./brain')(M);

// ---- Fenster ----
const dispKey = (d) => `${d.bounds.x},${d.bounds.y},${d.bounds.width}x${d.bounds.height}`;
const displays = () => { const p = screen.getPrimaryDisplay().id; return screen.getAllDisplays().map((d) => ({ id: d.id, key: dispKey(d), primary: d.id === p, label: d.label, x: d.bounds.x, y: d.bounds.y, w: d.bounds.width, h: d.bounds.height, wy: d.workArea.y, wh: d.workArea.height, wx: d.workArea.x, ww: d.workArea.width, hz: d.displayFrequency })); };
function buildOverlays() {
  const list = displays(), ids = new Set(list.map((d) => d.id)); for (const [id, w] of overlays) if (!ids.has(id)) { overlays.delete(id); w.destroy(); }
  for (const d of list) {
    const b = { x: d.x, y: d.y, width: d.w, height: d.h - 1 }; let w = overlays.get(d.id); if (w) { w.setBounds(b); continue; }
    w = new BrowserWindow({ ...b, transparent: true, frame: false, focusable: false, skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, hasShadow: false, show: false, alwaysOnTop: true, title: 'Schleimi', webPreferences: web() });
    w.setAlwaysOnTop(true, 'screen-saver'); w.setIgnoreMouseEvents(true); w.setBounds(b); overlays.set(d.id, w); w.displayId = d.id; w.once('closed', () => { if (overlays.get(d.id) !== w) return; overlays.delete(d.id); if (leader === w) leader = null; if (!quitting) setTimeout(buildOverlays, 500); }); w.loadFile(path.join(SRC, 'overlay/overlay.html')); w.once('ready-to-show', () => w.showInactive()); w.on('system-context-menu', (e) => e.preventDefault());
    w.webContents.on('render-process-gone', () => { overlays.delete(d.id); if (!w.isDestroyed()) w.destroy(); if (!quitting) setTimeout(buildOverlays, 500); });
  }
  const p = list.find((d) => d.primary) || list[0]; const nl = overlays.get(p.id); if (nl !== leader) leader = nl; for (const w of overlays.values()) sendInit(w);
}
const sendInit = (w) => send(w, 'init', { cfg: pub(), displays: displays(), me: w.displayId, leader: w === leader });
const pub = () => { const { aiKey, ...o } = C(); return { ...o, aiKeySet: !!aiKey }; };
function openSettings(tab) { if (setWin) { setWin.show(); setWin.focus(); return tab && send(setWin, 'tab', tab); } setWin = new BrowserWindow({ width: 1060, height: 740, minWidth: 860, minHeight: 600, show: false, title: T('Schleimi – Einstellungen'), backgroundColor: '#f3f0fa', titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#2b2440', height: 40 }, icon: icon(), webPreferences: web() }); setWin.loadFile(path.join(SRC, 'settings/settings.html'), { hash: tab || '' }); setWin.once('ready-to-show', () => setWin.show()); setWin.on('closed', () => { setWin = null; send(ears, 'meter', false); }); setWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; }); }
function openPanel(x, y) {
  const d = screen.getDisplayNearestPoint({ x, y }), W = 344, H = 372, a = d.workArea, px = Math.round(Math.max(a.x + 8, Math.min(x - W / 2, a.x + a.width - W - 8))), py = Math.round(Math.max(a.y + 8, Math.min(y - H - C().size * 1.7, a.y + a.height - H - 8)));
  if (!panel || panel.isDestroyed()) { panel = new BrowserWindow({ width: W, height: H, frame: false, transparent: true, resizable: false, skipTaskbar: true, show: false, alwaysOnTop: true, title: 'Schleimi – Menü', webPreferences: web() }); panel.setAlwaysOnTop(true, 'screen-saver'); panel.loadFile(path.join(SRC, 'panel/panel.html')); panel.on('blur', () => panel.hide()); panel.webContents.once('did-finish-load', show); } else show();
  function show() { panel.setBounds({ x: px, y: py, width: W, height: H }); send(panel, 'open', { cfg: pub(), stay: M.stay, sleeping: M.sleeping, hiding: M.hiding }); panel.show(); panel.focus(); }
}
function icon() { const f = path.join(SRC, '..', 'assets', 'icon.png'); return fs.existsSync(f) ? nativeImage.createFromPath(f) : nativeImage.createEmpty(); }
function buildTray() {
  tray = new Tray(icon().resize({ width: 32, height: 32 })); tray.setToolTip('Schleimi'); tray.on('click', () => openSettings()); const menu = () => Menu.buildFromTemplate([{ label: C().name, enabled: false }, { type: 'separator' }, { label: T('Einstellungen'), click: () => openSettings() }, { label: T(M.hiding ? 'Aus dem Versteck holen' : 'Verstecken spielen'), click: () => M.slime(M.hiding ? 'show' : 'hide') }, { label: T('Herholen'), click: () => M.slime('come') }, { label: T(M.hidden ? 'Einblenden' : 'Ausblenden'), click: () => { M.hidden = !M.hidden; visibility(); } }, { type: 'separator' }, ...[['always', 'Immer zuhören'], ['ptt', 'Push-to-Talk'], ['off', 'Mikrofon aus']].map(([m, label]) => ({ label: T(label), type: 'radio', checked: C().micMode === m, click: () => { settings.set({ micMode: m }); applySettings(); } })), { type: 'separator' }, { label: T('Beenden'), click: () => app.quit() }]); tray.on('right-click', () => tray.popUpContextMenu(menu()));
}
let shown = true; function visibility() { const v = !M.hidden && !(C().hideFullscreen && M.full); if (v === shown) return; shown = v; overlays.forEach((w) => (v ? w.showInactive() : w.hide())); send(leader, 'visible', v); }
function applySettings() {
  const c = C(); setLang(c.language); for (const w of overlays.values()) send(w, 'cfg', pub()); send(ears, 'cfg', pub()); send(setWin, 'cfg', pub()); helper.configure('keys', { vks: c.micMode === 'ptt' ? c.pttKeys : [] }); pttDown.clear(); if (ptt) { ptt = false; send(ears, 'ptt', false); M.setVoice(null); } helper.configure('meter', { on: c.danceMusic }); helper.configure('watch', { ms: c.windowWalk || c.hideFullscreen ? 45 : 0 }); M.brain.reset(); visibility();
}

// ---- Maus: Fenster sind durchklickbar, außer der Zeiger ist auf dem Schleim oder einem Knopf ----
let cur = { x: 0, y: 0 }, hover = false, grabbed = false, rect = null, solid = null;
function pointer() {
  if (!shown) return; const p = screen.getCursorScreenPoint(); if (p.x !== cur.x || p.y !== cur.y) { cur = p; send(leader, 'cursor', p.x, p.y); }
  const btn = rect && p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h; const want = grabbed ? solid : (hover && !C().clickThrough) || btn ? overlays.get(screen.getDisplayNearestPoint(p).id) : null;
  if (want !== solid) { if (solid && !solid.isDestroyed()) solid.setIgnoreMouseEvents(true); if (want && !want.isDestroyed()) want.setIgnoreMouseEvents(false); solid = want; }
}

// ---- Sprache ----
const JUNK = /^(?:\W*|.*(?:untertitel|amara\.org|zdf|swr|copyright|vielen dank fürs zuschauen|bis zum nächsten mal|danke fürs zuschauen|thanks for watching).*|\[.*\]|\(.*\)|\*.*\*)$/i; const jobs = new Map(); let jid = 0, ptt = false; const pttDown = new Set();
function modelPath() { for (const d of [process.resourcesPath, path.join(SRC, '..')]) { const f = path.join(d || '', 'models', 'ggml-large-v3-turbo-q5_0.bin'); if (fs.existsSync(f)) return f; } return null; }
function startStt() {
  const m = modelPath(); if (!m) { sttState = 'fehlt'; return; } sttState = 'laden'; stt = utilityProcess.fork(path.join(__dirname, 'stt-worker.js'), [], { stdio: 'ignore', serviceName: 'Schleimi Spracherkennung' }); stt.postMessage({ type: 'load', model: m });
  stt.on('message', (r) => { if (r.type === 'ready') { sttState = r.gpu ? 'gpu' : 'cpu'; send(setWin, 'stt', sttState); M.log({ text: 'Spracherkennung bereit', did: r.gpu ? 'Grafikkarte' : 'Prozessor' }); } else if (r.type === 'fail') { sttState = 'fehler'; send(setWin, 'stt', sttState); } else if (r.type === 'log') M.log({ text: r.text, did: 'Whisper' }); else if (r.type === 'result') { const j = jobs.get(r.id); jobs.delete(r.id); if (j) heard(r, j); } });
  stt.on('exit', () => { jobs.clear(); if (!quitting) { sttState = 'laden'; setTimeout(startStt, 3000); } });
}
function prompt() { if (M.answer) return C().language === 'en' ? 'Yes. No. Yes, please. No, thanks.' : 'Ja. Nein. Ja, bitte. Nein, lieber nicht.'; const c = C(), n = c.name, k = [...c.contacts.map((x) => x.name), ...discord.contacts().filter((x) => /^[\w äöüß.\-]+$/i.test(x)).slice(0, 12)].filter(Boolean).slice(0, 14); if (c.language === 'en') return `${n}, open Spotify and play a song. ${n}, call ${k[0] || 'Tom'}. ${n}, search the web. ${k.length ? 'Contacts: ' + k.join(', ') + '.' : ''}`; return `${n}, öffne Spotify und spiele einen Song ab. ${n}, rufe ${k[0] || 'Tom'} an. ${n}, suche im Browser. ${k.length ? 'Kontakte: ' + k.join(', ') + '.' : ''}`; }
function onAudio(audio, mode) { if (sttState !== 'gpu' && sttState !== 'cpu') { if (mode === 'ptt') { M.setVoice(null); M.say(sttState === 'laden' ? 'Moment, meine Ohren wachen noch auf.' : 'Meine Spracherkennung startet nicht.', { quiet: true }); } return; } const id = ++jid; jobs.set(id, { mode, t: Date.now() }); if (mode === 'ptt' || (waiting() && mode !== 'barge')) M.setVoice('think'); stt.postMessage({ type: 'job', id, audio, language: C().language, prompt: prompt() }); }
const waiting = () => !!M.answer || !!(M.next && Date.now() < M.next.until) || Date.now() < (M.openUntil || 0);
function heard(r, j) {
  let t = r.text.replace(/\s+/g, ' ').trim(); const s = t.match(/^(.{6,}?[.!?])(?:\s*\1)+/); if (s) t = s[1]; send(setWin, 'heard', { text: t, ms: r.ms, mode: j.mode }); if (TEST) console.log('GEHOERT', j.mode, r.ms + 'ms', t);
  const bad = !t || JUNK.test(t) || r.noSpeech > (waiting() ? 0.92 : 0.75) || r.logprob < (waiting() ? -1.8 : -1.15), w = bad ? null : nlu.wake(t, C().name, C().wakeSens, C().language), wt = waiting();
  if (M.answer && t) { const x = w ? w.rest : t; if (nlu.no(x)) return M.answer(false); if (nlu.yes(x)) return M.answer(true); }
  if (j.mode === 'barge' || (j.mode === 'ask' && !wt)) return; // Zwischenruf ohne Ja oder Nein
  if (bad) { if (j.mode === 'ptt') { M.setVoice(null); M.say('Ich hab nichts verstanden.', { quiet: true }); } else if (wt) M.setVoice('listen'); return; }
  if (j.mode === 'always' && !w && !wt) return; // nicht gemeint: sofort vergessen
  route(w ? w.rest : t, j.mode === 'ptt' || !!w);
}
function route(text, direct) {
  if (M.answer) { if (nlu.yes(text)) return M.answer(true); if (nlu.no(text)) return M.answer(false); if (!direct) { M.setVoice('listen'); if (!M.reask) { M.reask = true; if (C().replyMode !== 'off') send(ears, 'speak', T('Ja oder Nein?')); M.rearm(); } return; } M.answer(false); }
  if (M.next && Date.now() < M.next.until && text) { const cb = M.next.cb; M.next = null; send(ears, 'ask', false); M.setVoice(null); return cb(text.replace(/[.!?]+$/, '')); }
  M.openUntil = 0; if (!text.replace(/[^\p{L}\d]/gu, '')) { M.setVoice('listen'); M.say('Ja?', { ms: C().followUp * 1000 }); const u = (M.openUntil = Date.now() + C().followUp * 1000 + 800); setTimeout(() => { if (M.openUntil === u) { M.openUntil = 0; M.setVoice(null); } }, C().followUp * 1000 + 850); return; }
  if (C().showHeard) send(leader, 'heard', text); command(text);
}
async function command(text) { M.lastCmd = Date.now(); M.setVoice(null); send(ears, 'sfx', 'ok', 0.5); await M.exec.handle(text); }

helper.on('key', (m) => { m.down ? pttDown.add(m.vk) : pttDown.delete(m.vk); const on = C().pttKeys.length > 0 && C().pttKeys.every((k) => pttDown.has(k)); if (on === ptt || C().micMode !== 'ptt') return; ptt = on; send(ears, 'ptt', on); if (on) { send(ears, 'hush'); M.setVoice('listen'); } });
let winList = []; helper.on('windows', (m) => { const dip = (w) => { const r = screen.screenToDipRect(null, { x: w.x, y: w.y, width: w.w, height: w.hh }); return { ...w, x: r.x, y: r.y, w: r.width, hh: r.height }; }; winList = m.list.map(dip); const fg = m.list.find((w) => w.h === m.fg); M.full = !!fg?.full; const s = m.list.find((w) => w.p === 'Spotify'), mu = !!s && / - /.test(s.t); if (mu !== M.music) { M.music = mu; M.slime('music', mu); } visibility(); send(leader, 'windows', winList.map(({ t, ...w }) => w)); });
helper.on('peak', (m) => { if (M.music && shown) M.slime('peak', m.v); });

const on = (c, f) => ipcMain.on('s:' + c, f), handle = (c, f) => ipcMain.handle('s:' + c, f);
on('ready', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w?.displayId) { sendInit(w); if (w === leader) { send(leader, 'windows', winList.map(({ t, ...x }) => x)); if (C().firstRun) setTimeout(hello, 2500); } } else if (w === ears) send(ears, 'cfg', pub()); });
on('frame', (e, f) => { for (const w of overlays.values()) if (w !== leader) send(w, 'frame', f); });
on('hover', (_e, v) => { hover = v; }); on('rect', (_e, r) => { rect = r; }); on('state', (_e, s) => { M.sleeping = s.sleeping; M.stay = s.stay; M.hiding = s.hiding; });
on('pointer', (_e, k) => { if (k === 'down') grabbed = true; if (k === 'up') grabbed = false; if (k === 'menu' || k === 'dbl') { grabbed = false; send(leader, 'pointer', 'cancel'); return openPanel(cur.x, cur.y); } send(leader, 'pointer', k); });
on('sfx', (_e, n, v) => send(ears, 'sfx', n, v)); on('nudge', (_e, h, amp) => helper.call('nudge', { h, amp }).catch(() => {})); on('answer', (_e, v) => M.answer?.(v));
on('audio', (_e, a, mode) => onAudio(a, mode)); on('level', (_e, l) => { M.slime('level', l); send(setWin, 'level', l); }); on('speaking', (_e, v) => { M.slime('talk', v); if (!v) M.rearm?.(); }); on('micerr', (_e, m) => { if (m) M.log({ text: 'Mikrofon: ' + m, did: 'Fehler' }); send(setWin, 'micerr', T(m)); }); on('devices', (_e, d) => { M.devices = d; send(setWin, 'devices', d); });
on('files', async (_e, l) => { if (!C().eatFiles || !l.length) return; l = l.slice(0, 20); const n = l.length === 1 ? `„${path.basename(l[0])}“` : `${l.length} Dateien`; if (!(await M.confirm(`Soll ich ${n} fressen? (Kommt in den Papierkorb)`))) return M.say('Okay, ich bin eh satt.'); let ok = 0; for (const f of l) try { await shell.trashItem(f); ok++; } catch { /* gesperrt */ } M.slime('play', 'eat', { food: 'cookie' }); M.say(ok === l.length ? 'Mampf! Lecker.' : 'Ein paar davon waren zu zäh.'); });
on('command', (_e, t) => { panel?.hide(); setTimeout(() => route(String(t).slice(0, 2000), true), 150); }); on('do', (_e, w, ...a) => { if (w === 'settings') { panel?.hide(); openSettings(a[0]); } else if (w === 'quit') app.quit(); else if (w === 'hide') panel?.hide(); else if (w === 'mic') { const m = { always: 'ptt', ptt: 'off', off: 'always' }[C().micMode]; settings.set({ micMode: m }); applySettings(); send(panel, 'open', { cfg: pub(), stay: M.stay, sleeping: M.sleeping, hiding: M.hiding, soft: true }); } else if (w === 'hush') M.cancel(); else M.slime(w, ...a); });
on('set', (e, o) => { if (typeof o.aiKeyPlain === 'string') { o.aiKey = o.aiKeyPlain ? safeStorage.encryptString(o.aiKeyPlain.trim()).toString('base64') : ''; delete o.aiKeyPlain; } else delete o.aiKey; settings.set(o); applySettings(); });
on('meter', (_e, v) => send(ears, 'meter', v)); on('testvoice', () => M.say(`Hallo! Ich bin ${C().name}. So klinge ich!`)); on('open', (_e, k) => { if (k === 'data') shell.openPath(DIR); if (k === 'voices') shell.openExternal('ms-settings:speech'); });
handle('get', () => ({ cfg: pub(), defaults: DEFAULTS, displays: displays(), devices: M.devices, stt: sttState, history, autostart: app.getLoginItemSettings(login()).openAtLogin, version: app.getVersion(), update: M.updater.status(), contacts: discord.contacts(), apps: apps.list().map((a) => ({ name: a.name, game: a.game })), notes: M.exec.notes.get(), packaged: app.isPackaged }));
handle('update', (_e, go) => (go ? M.updater.install() : M.updater.check(true))); handle('autostart', (_e, v) => { app.setLoginItemSettings({ ...login(), openAtLogin: v }); return app.getLoginItemSettings(login()).openAtLogin; }); handle('reset', () => { settings.reset(); applySettings(); return pub(); }); handle('scan', async () => { const { l } = await discord.sidebar(); return l.length ? discord.contacts() : []; }); handle('apps', async () => (await apps.refresh()).map((a) => ({ name: a.name, game: a.game }))); handle('delnote', (_e, t) => { M.exec.notes.set(M.exec.notes.get().filter((n) => n.t !== t)); return M.exec.notes.get(); });
handle('capturekeys', async () => { helper.configure('keys', { vks: [] }); const vks = [4, 5, 6, ...Array.from({ length: 247 }, (_, i) => i + 8)].filter((v) => ![16, 17, 18].includes(v)); const got = new Set(); await helper.call('keys', { vks }); return new Promise((res) => { const f = (m) => { if (m.down) got.add(m.vk); else if (got.size) end(); }; const end = () => { clearTimeout(tm); helper.off('key', f); const k = [...got].slice(0, 3); if (k.length && !(k.length === 1 && k[0] === 27)) settings.set({ pttKeys: k }); applySettings(); res(C().pttKeys); }; const tm = setTimeout(end, 8000); helper.on('key', f); }); });
const login = () => ({ path: process.execPath, args: app.isPackaged ? ['--autostart'] : [path.join(SRC, '..'), '--autostart'] });
M.updater = require('./updater')(M, { send: (s) => send(setWin, 'update', s), busy: () => !!(M.voiceState || M.answer || M.next || M.brain.active() || M.hiding || !shown || (setWin && setWin.isFocused()) || (panel && !panel.isDestroyed() && panel.isVisible())), stop: () => { quitting = true; settings.save(); helper.stop(); stt?.kill(); } });
function hello() { settings.set({ firstRun: false }); M.slime('play', 'wave'); const c = C(); M.say(`Hallo! Ich bin ${c.name}. Sag einfach „${c.name}“ und was ich tun soll. Mit Rechtsklick öffnest du mein Menü!`, { ms: 12000 }); }

app.on('second-instance', (_e, argv) => { if (argv.includes('--quit')) return app.quit(); /* Installer und Deinstallation */ M.hidden = false; visibility(); openSettings(); }); app.on('window-all-closed', () => {}); app.on('before-quit', () => { quitting = true; settings.save(); helper.stop(); stt?.kill(); });
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_w, p, cb) => cb(p === 'media')); session.defaultSession.setPermissionCheckHandler((_w, p) => ['media', 'speaker-selection'].includes(p)); Menu.setApplicationMenu(null); if (C().firstRun && !/^de/i.test(app.getLocale()) && !TEST) settings.set({ language: 'en' }); setLang(C().language);
  helper.start(); helper.on('log', (t) => M.log({ text: t, did: 'Helfer' })); buildOverlays(); ears = new BrowserWindow({ show: false, title: 'Schleimi – Ohren', webPreferences: web() }); ears.loadFile(path.join(SRC, 'ears/ears.html')); buildTray(); applySettings(); startStt(); apps.refresh();
  for (const e of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(e, () => { clearTimeout(buildOverlays.t); buildOverlays.t = setTimeout(buildOverlays, 400); });
  const peek = () => { if (!discord.contacts().length) discord.peek().catch(() => {}); }; setTimeout(peek, 15000); setInterval(peek, 600000);
  setInterval(() => quitting || pointer(), 14); setInterval(() => { if (quitting) return; M.slime('idle', powerMonitor.getSystemIdleTime()); overlays.forEach((w) => shown && w.moveTop()); }, 4000); powerMonitor.on('resume', () => setTimeout(() => { buildOverlays(); send(ears, 'cfg', pub()); }, 1500));
  if (app.isPackaged) try { const mine = app.getLoginItemSettings(login()).launchItems.filter((i) => i.path?.toLowerCase() === process.execPath.toLowerCase() && i.name !== 'schleimi.desktopmate'); for (const i of mine) { app.setLoginItemSettings({ ...login(), name: i.name, openAtLogin: false }); app.setLoginItemSettings({ ...login(), openAtLogin: true }); } } catch {} // Autostart-Eintrag älterer Versionen umbenennen
  M.updater.start();
  if (TEST) require('../../test/remote')(M, { missed, T, heard, route, overlays: () => overlays, leader: () => leader, openSettings, openPanel, setWin: () => setWin, panel: () => panel, ears: () => ears, onAudio });
});
