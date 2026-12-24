'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const DIR = process.env.SCHLEIMI_DATA || path.join(os.homedir(), '.schleimi');
const DEFAULTS = {
  firstRun: true, name: 'Max', autoUpdate: true,
  // Aussehen
  skin: 'mint', color: '#5fe0b0', size: 52, shape: 'dome', hat: 'sprout', opacity: 1, glow: false, shadow: true, goo: true, fps: 120,
  // Verhalten
  activity: 0.5, autoMove: true, multiMonitor: true, windowWalk: true, nudgeWindows: true, chaseCursor: true, lookCursor: true, danceMusic: true, sleepAfter: 10, hideFullscreen: true, clickThrough: false, eatFiles: true, blockedDisplays: [], idleOff: [],
  // Physik
  gravity: 1, wobble: 0.5, bounce: 0.25, friction: 0.7, jump: 1,
  // Spracherkennung
  micMode: 'always', micId: 'default', pttKeys: [163], silenceMs: 700, vad: 0.5, noiseSuppression: true, wakeSens: 0.5, language: 'de', followUp: 7, showHeard: true,
  // Stimme und Ton
  replyMode: 'voice', voice: '', voiceRate: 1.1, voicePitch: 1.5, voiceVolume: 0.8, sfxVolume: 0.3, outId: 'default', bubbles: true,
  // Dienste
  dcConfirmMsg: true, dcConfirmCall: false, contacts: [], musicApp: 'spotify', searchEngine: 'google', city: '', commands: [],
  // Freunde
  partyCode: '', partyId: '', partyName: '', partyStatus: true, partyPlace: 'near', partyPost: true, partyVoice: true, partyPlay: true,
  // Twitch, Jahreszeiten, Zocken
  chatConfirm: false, twWatch: [], seasons: true, gameAuto: true,
  // KI
  aiOn: false, aiKey: '',
};
class Settings {
  constructor() { fs.mkdirSync(DIR, { recursive: true }); this.file = path.join(DIR, 'settings.json'); this.data = { ...structuredClone(DEFAULTS) }; try { this.merge(JSON.parse(fs.readFileSync(this.file, 'utf8'))); if (this.data.language !== 'en') this.data.language = 'de'; } catch { /* erster Start */ } }
  merge(o) { for (const k in o) { const d = DEFAULTS[k]; if (d === undefined || o[k] === null || typeof o[k] !== typeof d || Array.isArray(o[k]) !== Array.isArray(d) || (typeof d === 'number' && !Number.isFinite(o[k]))) continue; this.data[k] = o[k]; } }
  set(o) { this.merge(o); clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), 250); }
  save() { clearTimeout(this.timer); const t = this.file + '.tmp'; fs.writeFileSync(t, JSON.stringify(this.data, null, 2)); fs.renameSync(t, this.file); }
  reset() { const keep = { aiKey: this.data.aiKey, contacts: this.data.contacts, commands: this.data.commands, partyCode: this.data.partyCode, partyId: this.data.partyId, partyName: this.data.partyName, twWatch: this.data.twWatch, language: this.data.language, firstRun: false }; this.data = { ...structuredClone(DEFAULTS), ...keep }; this.save(); }
}
const store = (name, def) => { const f = path.join(DIR, name + '.json'); let v = def; try { v = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* neu */ } return { get: () => v, set: (n) => { v = n; fs.writeFileSync(f, JSON.stringify(v, null, 1)); } }; };
module.exports = { Settings, DEFAULTS, DIR, store };
