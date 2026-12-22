// Nur mit SCHLEIMI_TEST: Befehle zeilenweise über eine lokale Datei-Warteschlange für automatische Tests.
const fs = require('fs'), path = require('path');
module.exports = (M, R) => { const dir = process.env.SCHLEIMI_TEST; const L = () => R.leader().webContents; const wav = (f) => { const b = fs.readFileSync(f), n = (b.length - 44) >> 1, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = b.readInt16LE(44 + i * 2) / 32768; return a; };
  const shot = async (w, f) => fs.writeFileSync(path.join(dir, f), (await w.webContents.capturePage()).toPNG());
  setInterval(async () => { for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.cmd')).sort()) { const p = path.join(dir, f), t = fs.readFileSync(p, 'utf8'); fs.unlinkSync(p); try { const r = await new Function('M', 'R', 'L', 'wav', 'shot', 'require', `return (async()=>{${t}})()`)(M, R, L, wav, shot, require); console.log('ERG', f, JSON.stringify(r)); } catch (e) { console.log('ERG', f, 'FEHLER', e.stack); } } }, 150); };
