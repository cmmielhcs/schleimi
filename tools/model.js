// Lädt das Whisper-Modell (574 MB) nach models/ und prüft die Prüfsumme.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { Readable } = require('stream'), { pipeline } = require('stream/promises');
const F = 'ggml-large-v3-turbo-q5_0.bin', URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/' + F, SHA = '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2', dir = path.join(__dirname, '../models'), f = path.join(dir, F);
const sum = async (p) => { const h = crypto.createHash('sha256'); await pipeline(fs.createReadStream(p), h); return h.digest('hex'); };
(async () => {
  if (fs.existsSync(f) && (await sum(f)) === SHA) return console.log('Modell ist schon da.');
  fs.mkdirSync(dir, { recursive: true }); console.log('Lade Whisper-Modell (574 MB) …'); const r = await fetch(URL); if (!r.ok) throw new Error('HTTP ' + r.status);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(f + '.part')); if ((await sum(f + '.part')) !== SHA) { fs.rmSync(f + '.part'); throw new Error('Prüfsumme stimmt nicht'); } fs.renameSync(f + '.part', f); console.log('Fertig.');
})().catch((e) => { console.error(e.message); process.exit(1); });
