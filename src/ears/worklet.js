// Sammelt Mikrofon-Samples (Kontext läuft mit 16 kHz) zu Blöcken von 512.
class Tap extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(512); this.n = 0; } process(i) { const c = i[0][0]; if (c) for (let k = 0; k < c.length; k++) { this.b[this.n++] = c[k]; if (this.n === 512) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; } }
registerProcessor('tap', Tap);
