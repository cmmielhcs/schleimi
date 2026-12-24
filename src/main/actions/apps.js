'use strict';
const { execFile, spawn } = require('child_process'); const fs = require('fs'), path = require('path'); const { shell } = require('electron'); const { best } = require('../fuzzy');
const SKIP = /uninstall|deinstall|entfernen|readme|release notes|handbuch|manual|documentation|dokumentation|hilfe|website|faq|reference|license|on the web|im internet|besuchen|was ist neu|module docs|support center|bug report|report a problem/i;
const ALIAS = { editor: ['notizblock', 'notepad', 'texteditor'], rechner: ['taschenrechner', 'calculator'], explorer: ['datei explorer', 'dateien', 'windows explorer'], 'visual studio code': ['vs code', 'vscode', 'code'], 'minecraft launcher': ['minecraft', 'minecraft java'], 'minecraft for windows': ['minecraft bedrock'], 'riot client': ['valorant', 'league of legends', 'lol'], einstellungen: ['windows einstellungen', 'systemeinstellungen'], 'epic games launcher': ['epic games', 'epic', 'fortnite'], 'obs studio': ['obs'], 'microsoft store': ['store'], eingabeaufforderung: ['cmd'], 'windows powershell': ['powershell'], 'google chrome': ['chrome'], 'microsoft edge': ['edge'], 'snipping tool': ['ausschneiden'], uhr: ['wecker app'], 'roblox player': ['roblox'], 'holocure - save the fans!': ['holocure'], kamera: ['webcam'], 'task-manager': ['task manager', 'taskmanager'] };
const GAME = /minecraft|roblox(?! studio)|fivem|fortnite|valorant|league|brawl|geometry|genshin|osu|rockstar|gta|warframe|client/i;
let apps = [];
function epic() { const d = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic\\EpicGamesLauncher\\Data\\Manifests'); try { return fs.readdirSync(d).filter((f) => f.endsWith('.item')).flatMap((f) => { try { const j = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); return j.DisplayName && j.AppName ? [{ Name: j.DisplayName, AppID: `com.epicgames.launcher://apps/${encodeURIComponent(j.AppName)}?action=launch&silent=true` }] : []; } catch { return []; } }); } catch { return []; } }
function refresh() {
  return new Promise((res) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress'], { windowsHide: true, maxBuffer: 8e6, encoding: 'utf8' }, (e, out) => {
    let l = []; try { l = JSON.parse(out); } catch { /* bleibt leer */ }
    const seen = new Set();
    apps = [...[].concat(l), ...epic()].filter((a) => a.Name && a.AppID && !SKIP.test(a.Name) && !/^https?:/i.test(a.AppID) && !/\.(?:txt|chm|pdf|html?|url|ini)$/i.test(a.AppID) && !seen.has(a.Name.toLowerCase()) && seen.add(a.Name.toLowerCase())).map((a) => {
      const n = a.Name.replace(/[®™]/g, '').trim(), k = n.toLowerCase(), names = [n, ...(ALIAS[k] || [])]; const s = n.replace(/\s*(?:\(.*?\)|launcher|\d+\.\d[\d.]*|- .*)\s*/gi, ' ').trim(); if (s.length > 2 && s !== n) names.push(s);
      return { name: n, id: a.AppID, names, game: /^(?:steam|com\.epicgames)/i.test(a.AppID) || GAME.test(n) };
    });
    res(apps);
  }));
}
async function launch(a) {
  if (/^(?:steam|com\.epicgames\.launcher):\/\//i.test(a.id)) return shell.openExternal(a.id);
  spawn('explorer.exe', ['shell:AppsFolder\\' + a.id], { detached: true, stdio: 'ignore', windowsVerbatimArguments: false }).unref();
}
// Welches Spiel gehört zu diesem Fenster? (Name aus der App-Liste oder leer)
function gameOf(w) { if (!w) return ''; const { norm } = require('../fuzzy'), t = norm(w.t || ''), p = norm(w.p || ''); const g = apps.find((a) => a.game && a.names.some((n) => { n = norm(n); return n.length > 2 && (t === n || t.startsWith(n + ' ') || p.replace(/ /g, '') === n.replace(/ /g, '')); })); return g ? g.name : ''; }
module.exports = { gameOf, refresh, launch, list: () => apps, find: (q) => (apps.length ? best(q, apps, (a) => a.names) : null) };
