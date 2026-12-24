// Schnee und Feuerwerk, nur klein rund um den Schleim. Die Zeichenfläche gibt es nur, solange der Effekt läuft, und sie wandert mit ihm mit.
// Alle Maße gelten in Schleimgrößen (u = Radius), Orte in Pixeln der Seite.
const rnd = (a, b) => a + Math.random() * (b - a), COL = [350, 25, 48, 140, 190, 215, 275, 320], W = 9, H = 8.5, CLOUD = [[-1.05, 0.1, 0.42], [-0.45, -0.18, 0.58], [0.3, -0.24, 0.64], [0.95, 0.06, 0.46], [0, 0.16, 0.5]];
let cv = null, g, kind = '', until = 0, items = [], rockets = [], last = 0, next = 0, snd = null, at = null, cx = 0, cy = 0, fade = 0, css = '';
export function sky(k, ms, sound) {
  if (!k) { until = 0; return; } snd = sound; until = performance.now() + ms; if (cv && kind === k) return; kind = k; items = []; rockets = []; fade = 0; next = 0;
  if (!cv) { cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none'; document.body.prepend(cv); g = cv.getContext('2d'); css = ''; last = performance.now(); if (at) { cx = at.x; cy = at.y; } requestAnimationFrame(loop); }
}
// Wo der Schleim gerade ist (null = nicht auf diesem Bildschirm oder versteckt)
export function skyAt(p) { if (p && !at) { cx = p.x; cy = p.y; } at = p; }
// Platz der Wolke, damit die Sprechblase darüber statt davor steht
export const cloudBox = () => (cv && kind === 'snow' && at && fade > 0.3 ? { x: cx - at.u * 1.5, y: cy - at.u * 3.7, w: at.u * 3, h: at.u * 1.3 } : null);
function boom(x, y, u) { const c = COL[(Math.random() * COL.length) | 0], c2 = Math.random() < 0.4 ? COL[(Math.random() * COL.length) | 0] : c, n = 20 + ((Math.random() * 10) | 0), v = u * rnd(2.2, 3.2), ring = Math.random() < 0.3; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rnd(-0.08, 0.08), s = ring ? v : v * Math.sqrt(rnd(0.1, 1)); items.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: 0, l: rnd(0.6, 1), c: i % 3 ? c : c2 }); } snd?.('pop', rnd(0.15, 0.35)); }
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const on = now < until, snow = kind === 'snow';
  fade = Math.max(0, Math.min(1, fade + (on && at ? dt * 2 : -dt * 0.9)));
  if (!on && ((!items.length && !rockets.length && !fade) || !at)) { cv.remove(); cv = null; items = []; rockets = []; return; } requestAnimationFrame(loop);
  cv.style.display = at ? 'block' : 'none'; if (!at) { items = []; rockets = []; return; }
  const u = at.u, k = 1 - Math.exp(-dt * 7); cx += (at.x - cx) * k; cy += (at.y - cy) * k;
  const w = Math.ceil(u * W), h = Math.ceil(u * H), d = devicePixelRatio, ox = Math.round(cx - w / 2), oy = Math.round(cy - u * (H - 1.5)), q0 = `${w},${h},${d}`;
  if (q0 !== css) { css = q0; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  cv.style.transform = `translate3d(${ox}px,${oy}px,0)`; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.translate(-ox, -oy);
  if (snow) {
    const y0 = cy - u * 2.9 + Math.sin(now / 900) * u * 0.05;
    if (on && fade > 0.6 && now > next) { next = now + rnd(70, 150); items.push({ x: cx + rnd(-1.2, 1.2) * u, y: y0 + u * 0.35, r: u * rnd(0.035, 0.085), s: rnd(0, 6), a: rnd(0.7, 1) }); }
    g.fillStyle = '#fff'; g.strokeStyle = 'rgba(120,150,200,.45)'; g.lineWidth = 0.8;
    items = items.filter((q) => { q.s += dt; q.y += (u * 0.6 + q.r * 9) * dt; q.x += Math.sin(q.s * 1.6 + q.r) * u * 0.3 * dt; g.globalAlpha = Math.max(0, q.a * Math.min(1, (at.floor - q.y) / (u * 0.4))); g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.283); g.fill(); g.stroke(); return q.y < at.floor; });
    const puff = (e, c) => { g.fillStyle = c; g.beginPath(); for (const [x, y, r] of CLOUD) { g.moveTo(cx + (x + r) * u, y0 + y * u); g.arc(cx + x * u, y0 + y * u, r * u + e, 0, 6.283); } g.fill(); };
    g.globalAlpha = fade; puff(1.5, '#8fa6cc'); puff(0, '#eef4ff'); g.globalAlpha = 1; return;
  }
  if (on && now > next) { next = now + rnd(500, 1100); const s = Math.random() < 0.5 ? -1 : 1, t = rnd(0.55, 0.75), up = u * rnd(3.2, 4.6); rockets.push({ x: cx + s * u * rnd(1.2, 1.7), y: at.floor, vx: s * u * rnd(0, 1.2), vy: -up / t * 1.3, ay: up / t / t * 0.6, t }); snd?.('whoosh', 0.12); }
  g.lineCap = 'round'; const tail = (q, s, r, c) => { g.strokeStyle = c; g.lineWidth = r; g.beginPath(); g.moveTo(q.x - q.vx * s, q.y - q.vy * s); g.lineTo(q.x, q.y); g.stroke(); };
  rockets = rockets.filter((r) => { r.t -= dt; r.x += r.vx * dt; r.y += r.vy * dt; r.vy += r.ay * dt; tail(r, 0.05, u * 0.07, '#ffd98a'); if (r.t <= 0) boom(r.x, r.y, u); return r.t > 0; });
  items = items.filter((q) => { q.a += dt; q.vx *= 1 - 2 * dt; q.vy = q.vy * (1 - 2 * dt) + u * 1.6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const f = q.a / q.l; if (f < 1) tail(q, 0.06, u * 0.075 * (1 - f * 0.5), `hsla(${q.c},100%,${70 - f * 15}%,${1 - f * f})`); return f < 1; });
}
