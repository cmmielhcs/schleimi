// Schnee und Feuerwerk über den ganzen Bildschirm. Die Zeichenfläche gibt es nur, solange der Effekt läuft.
const rnd = (a, b) => a + Math.random() * (b - a), COL = [350, 25, 48, 140, 190, 215, 275, 320]; let cv = null, g, kind = '', until = 0, items = [], rockets = [], last = 0, next = 0, w = 0, h = 0, snd = null;
export function sky(k, ms, sound) { if (!k) { until = 0; return; } snd = sound; until = performance.now() + ms; if (cv && kind === k) return; kind = k; items = []; rockets = []; if (!cv) { cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; document.body.prepend(cv); g = cv.getContext('2d'); last = performance.now(); requestAnimationFrame(loop); } w = innerWidth; h = innerHeight; cv.width = w; cv.height = h; }
export const skyOn = () => !!cv;
function boom(x, y) { const c = COL[(Math.random() * COL.length) | 0], c2 = Math.random() < 0.4 ? COL[(Math.random() * COL.length) | 0] : c, n = 60 + ((Math.random() * 50) | 0), v = rnd(170, 330), ring = Math.random() < 0.3; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rnd(-0.05, 0.05), s = ring ? v : v * Math.sqrt(Math.random()); items.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: 0, l: rnd(1.1, 1.9), c: i % 3 ? c : c2 }); } snd?.('pop', rnd(0.3, 0.7)); }
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const on = now < until; if (w !== innerWidth || h !== innerHeight) { cv.width = w = innerWidth; cv.height = h = innerHeight; }
  if (!on && !items.length && !rockets.length) { cv.remove(); cv = null; return; } requestAnimationFrame(loop);
  if (kind === 'snow') {
    if (on && items.length < w / 9) for (let i = 0; i < 1 + w / 1300; i++) items.push({ x: rnd(-40, w), y: rnd(-60, -8), r: rnd(1.6, 5), s: rnd(0, 6), a: rnd(0.55, 0.95) }); g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(120,150,200,.35)'; g.lineWidth = 0.8;
    items = items.filter((q) => { q.s += dt; q.y += (28 + q.r * 24) * dt; q.x += Math.sin(q.s * 0.9 + q.r) * 26 * dt + 8 * dt; g.globalAlpha = q.a * Math.min(1, (h - q.y) / 60); if (g.globalAlpha > 0) { g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.283); g.fill(); g.stroke(); } return q.y < h; }); g.globalAlpha = 1; return;
  }
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * 7)})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  if (on && now > next) { next = now + rnd(260, 900); rockets.push({ x: rnd(w * 0.12, w * 0.88), y: h, vy: -rnd(h * 0.75, h * 1.05), vx: rnd(-40, 40), t: rnd(0.75, 1.05) }); snd?.('whoosh', 0.25); }
  rockets = rockets.filter((r) => { r.t -= dt; r.x += r.vx * dt; r.y += r.vy * dt; r.vy += h * 0.55 * dt; g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(r.x, r.y, 2.4, 0, 6.283); g.fill(); if (r.t <= 0) boom(r.x, r.y); return r.t > 0; });
  items = items.filter((q) => { q.a += dt; q.vx *= 1 - 1.5 * dt; q.vy = q.vy * (1 - 1.5 * dt) + 120 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const f = q.a / q.l; g.fillStyle = `hsla(${q.c},100%,${72 - f * 18}%,${1 - f * f})`; g.beginPath(); g.arc(q.x, q.y, 2.3 * (1 - f * 0.5), 0, 6.283); g.fill(); return f < 1; });
  if (!on && !items.length && !rockets.length) g.clearRect(0, 0, w, h);
}
