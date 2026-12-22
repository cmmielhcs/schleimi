// Unsichtbares Fenster: Mikrofon, Sprach-Erkennung per Silero, Stimme und Geräusche.
import * as ort from './ort/ort.wasm.min.mjs'; import { Sounds } from './sounds.js';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('./ort/', import.meta.url).href;
let cfg = null, ctx = null, stream = null, node = null, src = null, key = '', meter = false, session = null, state = null, tail = new Float32Array(64), muted = 0, ptt = false, asking = false, pttBuf = [], gen = 0;
const pre = []; let speech = null, quiet = 0, loud = 0, chain = Promise.resolve(), lastLvl = 0; const sfx = new Sounds(); const SR = 16000, sr = new ort.Tensor('int64', BigInt64Array.from([16000n]), []);
async function vad() { if (!session) session = await ort.InferenceSession.create(new URL('./silero_vad_v5.onnx', import.meta.url).href, { executionProviders: ['wasm'] }); state = new ort.Tensor('float32', new Float32Array(256), [2, 1, 128]); }
async function prob(f) { const x = new Float32Array(576); x.set(tail); x.set(f, 64); tail = f.slice(-64); const r = await session.run({ input: new ort.Tensor('float32', x, [1, 576]), state, sr }); state = r.stateN; return r.output.data[0]; }
const join = (l) => { const o = new Float32Array(l.reduce((a, b) => a + b.length, 0)); let i = 0; for (const b of l) { o.set(b, i); i += b.length; } return o; };
async function devices() { const d = await navigator.mediaDevices.enumerateDevices(); api.send('devices', { mics: d.filter((x) => x.kind === 'audioinput').map((x) => ({ id: x.deviceId, label: x.label })), outs: d.filter((x) => x.kind === 'audiooutput').map((x) => ({ id: x.deviceId, label: x.label })), voices: speechSynthesis.getVoices().map((v) => ({ name: v.name, lang: v.lang })) }); return d; }
async function mic() {
  const want = cfg.micMode !== 'off' || meter, k = want ? `${cfg.micId}|${cfg.noiseSuppression}` : ''; if (k === key) return; key = k; const my = ++gen; stream?.getTracks().forEach((t) => t.stop()); src?.disconnect(); stream = src = null; speech = null; pre.length = 0; if (!want) return api.send('level', 0);
  try {
    const base = { echoCancellation: true, noiseSuppression: cfg.noiseSuppression, autoGainControl: true, channelCount: 1 }; let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: { ...base, ...(cfg.micId !== 'default' ? { deviceId: { exact: cfg.micId } } : {}) } }); } catch (e) { if (cfg.micId === 'default') throw e; api.send('micerr', 'Gewähltes Mikrofon nicht gefunden, nutze Standard.'); s = await navigator.mediaDevices.getUserMedia({ audio: base }); }
    if (my !== gen) return s.getTracks().forEach((t) => t.stop()); stream = s; if (!ctx) { ctx = new AudioContext({ sampleRate: SR }); await ctx.audioWorklet.addModule(new URL('./worklet.js', import.meta.url).href); node = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0 }); node.port.onmessage = (e) => { chain = chain.then(() => frame(e.data)).catch((x) => api.send('micerr', x.message)); }; } await ctx.resume(); await vad(); if (my !== gen) return; src = ctx.createMediaStreamSource(s); src.connect(node);
    s.getAudioTracks()[0].onended = () => { key = ''; setTimeout(mic, 1500); }; api.send('micerr', ''); devices();
  } catch (e) { key = ''; api.send('micerr', e.name === 'NotAllowedError' ? 'Windows erlaubt den Mikrofonzugriff nicht (Einstellungen > Datenschutz > Mikrofon).' : e.message); setTimeout(() => { if (!key) mic(); }, 8000); }
}
async function frame(f) {
  let e = 0; for (const v of f) e += v * v; const lvl = Math.min(1, Math.sqrt(e / f.length) * 9), now = performance.now(); if (now - lastLvl > 45 && (meter || ptt || speech)) { lastLvl = now; api.send('level', lvl); }
  if (cfg.micMode === 'ptt') { if (ptt) { pttBuf.push(f); if (pttBuf.length > 900) stopPtt(); } else if (!asking) { pre.push(f); if (pre.length > 11) pre.shift(); } if (ptt || !asking) return; } else if (cfg.micMode !== 'always') return;
  const over = now < muted; if (over && !asking) { speech = null; pre.length = 0; return; } // bei Fragen darf man auch dazwischenreden
  const p = await prob(f), on = 0.85 - 0.6 * cfg.vad, off = Math.max(0.12, on - 0.2); if (!speech) { pre.push(f); if (pre.length > 15) pre.shift(); loud = p > on ? loud + 1 : 0; if (loud >= 3) { speech = pre.splice(0); quiet = 0; loud = 0; } return; }
  speech.push(f); quiet = p < off ? quiet + 1 : 0; const end = quiet * 32 >= (asking ? Math.min(420, cfg.silenceMs) : cfg.silenceMs); if (end || speech.length > 470) { const s = speech; speech = null; api.send('level', 0); if (s.length - quiet > 11 + 5) api.send('audio', join(s.slice(0, Math.max(1, s.length - Math.max(0, quiet - 8)))), asking ? (over ? 'barge' : 'ask') : 'always'); state = new ort.Tensor('float32', new Float32Array(256), [2, 1, 128]); }
}
function stopPtt() { if (!ptt) return; ptt = false; const b = pttBuf; pttBuf = []; api.send('level', 0); if (b.length < 14 + 8) return api.send('audio', new Float32Array(SR), 'ptt'); api.send('audio', join(b), 'ptt'); }

// ---- Stimme ----
let cur = 0; function speak(t) {
  hush(); t = t.replace(/[„“”"]/g, '').replace(/ – /g, ', ').replace(/\p{Extended_Pictographic}/gu, ''); const id = ++cur; const start = () => { muted = 1e15; api.send('speaking', true); }, end = () => { if (id !== cur) return; muted = performance.now() + 280; api.send('speaking', false); };
  if (cfg.replyMode === 'babble') { start(); return sfx.babble(t, cfg.voiceVolume, cfg.voicePitch, end); }
  const V = speechSynthesis.getVoices().filter((x) => (cfg.language === 'en' ? /^en/i : /^de/i).test(x.lang)), v = V.find((x) => x.name === cfg.voice) || V.find((x) => /katja|hedda|natural|zira|jenny|aria|hazel/i.test(x.name)) || V[0]; if (!v) { start(); return sfx.babble(t, cfg.voiceVolume, cfg.voicePitch, end); }
  const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = cfg.voiceRate; u.pitch = cfg.voicePitch; u.volume = cfg.voiceVolume; u.onstart = start; u.onend = u.onerror = end; speechSynthesis.speak(u); setTimeout(() => { if (id === cur && muted > 1e14 && !speechSynthesis.speaking) end(); }, 1500);
}
function hush() { if (muted > 1e14) { muted = performance.now() + 150; api.send('speaking', false); } cur++; speechSynthesis.cancel(); sfx.stopBabble(); }
api.on('cfg', (c) => { cfg = c; sfx.vol = c.sfxVolume; sfx.out(c.outId); mic(); }); api.on('meter', (v) => { meter = v; if (cfg) mic(); }); api.on('ptt', (v) => { if (v) { pttBuf = pre.splice(0); ptt = true; sfx.play('on', 0.6); } else { setTimeout(stopPtt, 220); sfx.play('off', 0.5); } }); api.on('ask', (v) => { asking = v; if (!v && cfg?.micMode === 'ptt') speech = null; }); api.on('speak', speak); api.on('hush', hush); api.on('sfx', (n, v) => sfx.play(n, v));
navigator.mediaDevices.ondevicechange = async () => { await devices(); if (cfg?.micId !== 'default') { key = ''; mic(); } }; speechSynthesis.onvoiceschanged = devices; devices(); api.send('ready');
