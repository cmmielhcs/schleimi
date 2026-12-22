'use strict';
// Eigener Prozess für Whisper, damit die Oberfläche nie ruckelt.
const { initWhisper } = require('@fugood/whisper.node');
let ctx = null, gpu = true; const queue = []; let busy = false;
const post = (m) => process.parentPort.postMessage(m);
async function load(model) {
  // Whisper öffnet keine Pfade mit Umlauten: in den Ordner wechseln und nur den Dateinamen übergeben
  try { process.chdir(require('path').dirname(model)); model = require('path').basename(model); } catch {}
  for (const [variant, useGpu] of [['vulkan', true], ['default', false]]) {
    try { const c = await initWhisper({ filePath: model, useGpu, useFlashAttn: useGpu }, variant); await c.transcribeData(new Float32Array(16000), { language: 'de' }).promise; ctx = c; gpu = useGpu; return post({ type: 'ready', gpu }); }
    catch (e) { post({ type: 'log', text: variant + ': ' + e.message }); }
  }
  post({ type: 'fail' });
}
async function pump() {
  if (busy || !ctx) return; const j = queue.shift(); if (!j) return; busy = true; const t = Date.now();
  try {
    let a = j.audio; if (a.length < 17600) { const b = new Float32Array(17600); b.set(a); a = b; } // Whisper braucht mindestens 1 s
    const sec = a.length / 16000;
    const r = await ctx.transcribeData(a, { language: j.language === 'en' ? 'en' : 'de', temperature: 0, prompt: j.prompt, suppressNst: true, maxTokens: Math.ceil(24 + sec * 11), maxThreads: 6, ...(gpu ? {} : { audioCtx: 768 }) }).promise;
    const s = r.segments || [], avg = (k) => (s.length ? s.reduce((n, x) => n + (x[k] || 0), 0) / s.length : 0);
    post({ type: 'result', id: j.id, text: r.result.trim(), noSpeech: avg('noSpeechProb'), logprob: avg('avgLogprob'), ms: Date.now() - t });
  } catch (e) { post({ type: 'result', id: j.id, text: '', err: e.message }); }
  busy = false; pump();
}
process.parentPort.on('message', ({ data: m }) => {
  if (m.type === 'load') load(m.model).then(pump);
  if (m.type === 'job') { while (queue.length > 2) { const d = queue.shift(); post({ type: 'result', id: d.id, text: '' }); } queue.push(m); pump(); }
});
