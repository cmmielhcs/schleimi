// Zeichnet einen Schnappschuss des Schleims auf ein 2D-Canvas. Kennt keinen Zustand außer Caches.
import { N, clamp, lerp } from './sim.js';
const TAU = Math.PI * 2;

export const SKINS = {
  mint: { name: 'Minze', h: 158, s: 72, l: 62 }, blue: { name: 'Blaubeere', h: 207, s: 88, l: 65 }, pink: { name: 'Erdbeere', h: 340, s: 88, l: 74 },
  purple: { name: 'Traube', h: 268, s: 76, l: 72 }, lemon: { name: 'Zitrone', h: 48, s: 95, l: 62 }, green: { name: 'Apfel', h: 98, s: 66, l: 58 },
  orange: { name: 'Pfirsich', h: 22, s: 95, l: 69 }, milk: { name: 'Milch', h: 220, s: 40, l: 90 }, shadow: { name: 'Schatten', h: 255, s: 32, l: 36 },
  galaxy: { name: 'Galaxie', h: 262, s: 72, l: 42, stars: true }, gold: { name: 'Gold', h: 41, s: 96, l: 56, sparkle: true }, rainbow: { name: 'Regenbogen', h: 0, s: 84, l: 68, rainbow: true },
  neon: { name: 'Neon', h: 150, s: 100, l: 56, neon: true, lv: 4 }, ice: { name: 'Eis', h: 196, s: 78, l: 80, sparkle: true, ice: true, lv: 7 }, lava: { name: 'Lava', h: 12, s: 96, l: 50, lava: true, lv: 10 }, candy: { name: 'Zuckerstange', h: 348, s: 84, l: 72, stripes: true, lv: 13 },
  custom: { name: 'Eigene', h: 158, s: 72, l: 62 },
};
export const HATS = { none: 'Nichts', sprout: 'Blättchen', crown: 'Krone', tophat: 'Zylinder', party: 'Partyhut', santa: 'Weihnachtsmütze', cat: 'Katzenohren', bunny: 'Hasenohren', bow: 'Schleife', wizard: 'Zauberhut', halo: 'Heiligenschein', phones: 'Kopfhörer', flower: 'Blume', cap: 'Käppi', pirate: 'Piratenhut', chef: 'Kochmütze', viking: 'Wikingerhelm', antlers: 'Rentiergeweih', pumpkin: 'Kürbis', astro: 'Astronautenhelm' };
// Ab welchem Level es den Hut gibt
export const HAT_LV = { pirate: 3, chef: 5, viking: 6, antlers: 8, pumpkin: 9, astro: 12 };

export function skinColor(s, t = 0) {
  const k = SKINS[s.skin] || SKINS.mint; let { h, s: sa, l } = k;
  if (s.skin === 'custom') [h, sa, l] = hexHsl(s.color || '#5fe0b0');
  if (k.rainbow) h = (t * 40) % 360;
  return { h, s: sa, l, k };
}
function hexHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l * 100];
  const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, (d / (1 - Math.abs(2 * l - 1))) * 100, clamp(l * 100, 25, 90)];
}
const C = (c, dl = 0, a = 1, dh = 0, ds = 0) => `hsla(${c.h + dh},${clamp(c.s + ds, 0, 100)}%,${clamp(c.l + dl, 2, 98)}%,${a})`;

function ring(g, p, k = 1, cx = 0, cy = 0) {
  const X = (i) => cx + (p[((i + N) % N) * 2] - cx) * k, Y = (i) => cy + (p[((i + N) % N) * 2 + 1] - cy) * k;
  g.beginPath(); g.moveTo(X(0), Y(0));
  for (let i = 0; i < N; i++) {
    const x0 = X(i - 1), y0 = Y(i - 1), x1 = X(i), y1 = Y(i), x2 = X(i + 1), y2 = Y(i + 1), x3 = X(i + 2), y3 = Y(i + 2);
    g.bezierCurveTo(x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6, x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6, x2, y2);
  }
  g.closePath();
}
const ell = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.01, a), Math.max(0.01, b), r, 0, TAU); };
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

export function draw(g, S) {
  const { p, cx, cy, R, t } = S, c = skinColor(S.look, t);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < N; i++) { const x = p[i * 2], y = p[i * 2 + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const w = x1 - x0, h = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  g.save(); g.lineJoin = g.lineCap = 'round';
  if (S.clipY) { g.beginPath(); g.rect(-1e5, -1e5, 2e5, 1e5 + S.clipY); g.clip(); }

  // Schatten auf dem Untergrund
  if (S.look.shadow !== false && S.floor !== undefined && !S.clipY) {
    const d = clamp((S.floor - y1) / (R * 5), 0, 1), a = 0.34 * (1 - d);
    if (a > 0.01) {
      const sw = (w / 2) * lerp(1.04, 0.55, d); g.save(); g.translate(mx, S.floor); g.scale(1, 0.13);
      const sg = g.createRadialGradient(0, 0, sw * 0.25, 0, 0, sw); sg.addColorStop(0, `hsla(${c.h},45%,12%,${a})`); sg.addColorStop(1, `hsla(${c.h},45%,12%,0)`);
      g.fillStyle = sg; g.beginPath(); g.arc(0, 0, sw, 0, TAU); g.fill(); g.restore();
    }
  }
  for (const q of S.fx) if (q.back) particle(g, q, c, R);
  for (const m of S.minis) mini(g, m, c, t);
  g.globalAlpha = S.look.opacity ?? 1;
  if (S.look.glow || c.k.neon) { g.save(); g.shadowColor = C(c, 5, 0.9, 0, 10); g.shadowBlur = R * 0.75; ring(g, p); g.fillStyle = C(c); g.fill(); g.restore(); }
  if (S.arms) arms(g, S, c, x0, x1, my, R);
  hat(g, S, c, true);

  // Körper: durchscheinende Gallerte
  ring(g, p);
  const bg = g.createRadialGradient(mx - w * 0.12, y0 + h * 0.3, R * 0.1, mx, my, Math.max(w, h) * 0.62);
  bg.addColorStop(0, C(c, 15, 0.93)); bg.addColorStop(0.45, C(c, 2, 0.93)); bg.addColorStop(0.82, C(c, -9, 0.95, 5, 4)); bg.addColorStop(1, C(c, -17, 0.97, 9, 4));
  g.fillStyle = bg; g.fill();
  g.save(); g.clip();
  // Licht, das unten durch die Gallerte fällt
  let lg = g.createRadialGradient(mx + w * 0.1, y1 - h * 0.08, 0, mx + w * 0.1, y1 - h * 0.08, w * 0.46);
  lg.addColorStop(0, C(c, 24, 0.72, -14)); lg.addColorStop(1, C(c, 24, 0, -14)); g.fillStyle = lg; g.fillRect(x0, y0, w, h);
  if (c.k.stars) for (let i = 0; i < 16; i++) {
    const a = i * 2.4, q = Math.sqrt((i + 0.5) / 16) * 0.46, tw = 0.45 + 0.55 * Math.sin(t * 2.2 + i * 1.7);
    star(g, mx + Math.cos(a + t * 0.05) * w * q, my + Math.sin(a + t * 0.05) * h * q, R * (0.025 + 0.03 * tw), `hsla(${200 + i * 13},100%,88%,${tw})`);
  }
  if (c.k.lava) for (let i = 0; i < 6; i++) { const f = (t * (0.1 + i * 0.013) + i * 0.37) % 1, r = R * (0.13 + 0.06 * Math.sin(i * 5)) * Math.sin(f * Math.PI); ell(g, mx + Math.sin(i * 2.4 + t * 0.3) * w * 0.3, y1 - h * f, r, r * 1.2); g.fillStyle = 'hsla(44,100%,60%,.85)'; g.shadowColor = '#ffb02e'; g.shadowBlur = R * 0.25; g.fill(); g.shadowBlur = 0; }
  if (c.k.stripes) { g.save(); g.translate(mx, my); g.rotate(-0.6 + S.th); g.fillStyle = 'rgba(255,255,255,.62)'; for (let i = -5; i < 6; i++) g.fillRect(i * R * 0.42 - R * 0.1, -R * 3, R * 0.2, R * 6); g.restore(); }
  if (c.k.ice) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = R * 0.03; for (let i = 0; i < 4; i++) { const a = i * 1.9 + 0.4, X = mx + Math.cos(a) * w * 0.26, Y = my + Math.sin(a) * h * 0.26; g.beginPath(); for (let j = 0; j < 3; j++) { const b = j * 1.047 + i, q = R * 0.13; g.moveTo(X - Math.cos(b) * q, Y - Math.sin(b) * q); g.lineTo(X + Math.cos(b) * q, Y + Math.sin(b) * q); } g.stroke(); } }
  if (c.k.rainbow) { const q = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i <= 4; i++) q.addColorStop(i / 4, `hsla(${c.h + i * 60},90%,68%,.5)`); g.fillStyle = q; g.fillRect(x0, y0, w, h); }
  // Luftbläschen, die mit Verzögerung nachschwappen
  for (const b of S.bub) {
    const bx = cx + b[0] * w * 0.42, by = my + b[1] * h * 0.42, r = b[2] * R;
    ell(g, bx, by, r, r); g.fillStyle = C(c, 26, 0.32); g.fill(); g.lineWidth = Math.max(0.6, R * 0.014); g.strokeStyle = C(c, 32, 0.6); g.stroke();
    ell(g, bx - r * 0.35, by - r * 0.35, r * 0.25, r * 0.25); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill();
  }
  // Innerer Rand: unten dunkel, oben hell
  g.save(); ring(g, p); g.lineWidth = R * 0.2; g.strokeStyle = C(c, -20, 0.3, 10); g.filter = `blur(${(R * 0.06).toFixed(1)}px)`; g.stroke();
  g.translate(0, R * 0.05); ring(g, p, 0.95, mx, my); g.lineWidth = R * 0.055; g.strokeStyle = C(c, 28, 0.55); g.stroke(); g.restore();
  g.restore();
  ring(g, p); g.lineWidth = Math.max(1.4, R * 0.05); g.strokeStyle = C(c, -30, 0.92, 10, 2); g.stroke();

  // Glanzlichter folgen der Oberfläche
  const th = S.th, co = Math.cos(th), si = Math.sin(th), W = w / 2 / R, H = h / 2 / R;
  const at = (u, v) => [mx + (co * u * W - si * v * H) * R, my + (si * u * W + co * v * H) * R];
  const upx = Math.cos(th) > 0, drop = S.look.shape === 'drop', hu = drop ? 0.3 : 0.46, hv = drop ? 0.22 : 0.56;
  { const [hx, hy] = upx ? at(-hu, -hv) : at(hu, hv);
    g.save(); g.translate(hx, hy); g.rotate(-0.62 + (upx ? th : th + Math.PI)); const q = g.createLinearGradient(0, -R * 0.12, 0, R * 0.13); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,.35)');
    g.fillStyle = q; ell(g, 0, 0, R * 0.25 * Math.sqrt(W), R * 0.115 * Math.sqrt(H)); g.fill(); g.restore();
    const [a, b] = upx ? at(drop ? -0.56 : -0.75, drop ? 0.14 : -0.2) : at(0.75, 0.2); ell(g, a, b, R * 0.052, R * 0.066, 0.3); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); }
  if (c.k.sparkle) for (let i = 0; i < 4; i++) { const f = (t * 0.6 + i * 0.27) % 1, [a, b] = at(Math.sin(i * 7.1) * 0.7, Math.cos(i * 4.3) * 0.7); star(g, a, b, R * 0.13 * Math.sin(f * Math.PI), 'rgba(255,255,235,.95)'); }

  face(g, S, c, at, th, W, H);
  hat(g, S, c, false);
  g.globalAlpha = 1;
  for (const q of S.props) prop(g, q, c, S, at);
  for (const q of S.fx) if (!q.back) particle(g, q, c, R);
  g.restore();
}

function arms(g, S, c, x0, x1, my, R) {
  for (const s of [0, 1]) {
    const a = S.arms[s]; if (!a || a.e < 0.02) continue;
    const x = s ? x1 - R * 0.14 : x0 + R * 0.14, d = s ? 1 : -1;
    g.save(); g.translate(x, my + R * 0.08); g.rotate(d * a.a); const L = R * 0.46 * a.e;
    g.beginPath(); g.moveTo(-d * R * 0.05, -R * 0.13); g.quadraticCurveTo(d * L * 0.6, -R * 0.15, d * L, -R * 0.12); g.arc(d * L, 0, R * 0.125, d > 0 ? -1.57 : 4.71, d > 0 ? 1.57 : 1.57, d < 0); g.quadraticCurveTo(d * L * 0.5, R * 0.15, -d * R * 0.05, R * 0.15); g.closePath();
    g.fillStyle = C(c, 1, 0.96); g.fill(); g.lineWidth = Math.max(1.4, R * 0.05); g.strokeStyle = C(c, -30, 0.92, 10, 2); g.stroke(); g.restore();
  }
}

function face(g, S, c, at, th, W, H) {
  const f = S.face, R = S.R, dark = c.l < 50 && !c.k.sparkle, ink = dark ? '#140c24' : `hsl(${c.h + 20},48%,15%)`;
  const lx = f.lx * 0.13, ly = f.ly * 0.09, sq = clamp(H / 0.72, 0.55, 1.35), wd = clamp(W / 1.12, 0.75, 1.35);
  g.save();
  const [fx, fy] = at(lx * 1.1, 0.13 + ly); g.translate(fx, fy); g.rotate(th); g.scale(wd, Math.sqrt(sq));
  const ex = R * 0.36, ew = R * 0.135, eh = R * 0.19;
  // Bäckchen
  if (f.blush > 0.02) for (const s of [-1, 1]) {
    const q = g.createRadialGradient(s * R * 0.56, R * 0.17, 0, s * R * 0.56, R * 0.17, R * 0.17); q.addColorStop(0, `hsla(${dark ? 330 : 348},95%,${dark ? 65 : 68}%,${0.75 * f.blush})`); q.addColorStop(1, 'hsla(348,95%,68%,0)');
    g.fillStyle = q; g.save(); g.translate(0, R * 0.17 * 0.35); g.scale(1, 0.65); ell(g, s * R * 0.56, R * 0.17, R * 0.17, R * 0.17); g.fill(); g.restore();
  }
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * ex + f.lx * R * 0.03, -R * 0.02); let e = f.eye; if (e === 'wink') e = s > 0 ? 'happy' : 'normal';
    g.strokeStyle = g.fillStyle = ink; g.lineWidth = R * 0.062;
    const lid = f.open * (e === 'wide' ? 1.22 : 1);
    if (dark && !['happy', 'closed', 'squint'].includes(e) && lid > 0.15) { ell(g, 0, 0, ew * 1.35, eh * 1.25 * lid); g.fillStyle = 'rgba(255,255,255,.93)'; g.fill(); g.fillStyle = ink; }
    if (e === 'happy') { g.beginPath(); g.arc(0, R * 0.055, ew * 1.05, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
    else if (e === 'closed' || lid < 0.12) { g.beginPath(); g.arc(0, -R * 0.03, ew * 1.05, Math.PI * 0.12, Math.PI * 0.88); g.stroke(); }
    else if (e === 'squint') { g.beginPath(); g.moveTo(-s * -ew, -eh * 0.5); g.lineTo(-s * ew * 0.75, 0); g.lineTo(s * ew, eh * 0.5); g.stroke(); }
    else if (e === 'dizzy') { g.lineWidth = R * 0.036; g.beginPath(); for (let a = 0; a < 15; a += 0.3) { const q = (a / 15) * ew * 1.35, b = a + S.t * 7 * s; g.lineTo(Math.cos(b) * q, Math.sin(b) * q); } g.stroke(); }
    else if (e === 'heart') heart(g, 0, 0, ew * 1.35 * (1 + 0.1 * Math.sin(S.t * 9)), '#ff3f6e');
    else if (e === 'star') star(g, 0, 0, ew * 1.7, '#ffc928', S.t * 0.8 * s, true);
    else {
      const q = g.createLinearGradient(0, -eh, 0, eh); q.addColorStop(0, ink); q.addColorStop(0.55, ink); q.addColorStop(1, `hsl(${c.h + 15},60%,${dark ? 45 : 36}%)`);
      const px = dark ? f.lx * ew * 0.25 : 0, py = dark ? f.ly * eh * 0.2 : 0;
      ell(g, px, py, ew, eh * lid); g.fillStyle = q; g.fill();
      g.save(); g.clip(); g.fillStyle = '#fff'; ell(g, px - ew * 0.3 + f.lx * ew * 0.18, py - eh * 0.36 * lid, ew * 0.4, ew * 0.46); g.fill(); ell(g, px + ew * 0.36, py + eh * 0.36 * lid, ew * 0.2, ew * 0.2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); g.restore();
    }
    if (Math.abs(f.brow) > 0.08) { g.strokeStyle = ink; g.lineWidth = R * 0.045; g.beginPath(); g.moveTo(-ew, -eh * 1.42 + s * f.brow * -R * 0.07 * -1 * 1); g.lineTo(ew, -eh * 1.42 - s * f.brow * R * 0.07); g.stroke(); }
    if (f.tear) { ell(g, s * ew * 0.6, eh * (0.9 + 0.5 * Math.sin(S.t * 5) ** 2), R * 0.05, R * 0.075); g.fillStyle = 'rgba(140,215,255,.95)'; g.fill(); }
    g.restore();
  }
  // Mund
  g.translate(f.lx * R * 0.03, R * 0.17); g.strokeStyle = ink; g.lineWidth = R * 0.05; const o = f.mOpen, m = f.mouth;
  if (o > 0.07) {
    const mw = R * (m === 'o' ? 0.085 : 0.15) * (0.75 + o * 0.45), mh = R * 0.24 * o;
    g.beginPath(); if (m === 'o') g.ellipse(0, mh * 0.4, mw, Math.max(mh * 0.62, 1), 0, 0, TAU); else { g.moveTo(-mw, 0); g.quadraticCurveTo(0, R * 0.03, mw, 0); g.bezierCurveTo(mw, mh * 1.25, -mw, mh * 1.25, -mw, 0); g.closePath(); }
    g.lineWidth = R * 0.075; g.stroke(); g.fillStyle = '#6d1830'; g.fill(); g.save(); g.clip(); ell(g, 0, mh * 1.02, mw * 0.72, mh * 0.45); g.fillStyle = '#ff7f97'; g.fill(); g.restore();
  } else if (m === 'cat') { g.beginPath(); g.moveTo(-R * 0.13, 0); g.quadraticCurveTo(-R * 0.065, R * 0.095, 0, 0); g.quadraticCurveTo(R * 0.065, R * 0.095, R * 0.13, 0); g.stroke(); }
  else if (m === 'flat') { g.beginPath(); g.moveTo(-R * 0.075, R * 0.03); g.lineTo(R * 0.075, R * 0.03); g.stroke(); }
  else if (m === 'wavy') { g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(R * (-0.13 + i * 0.0217), R * 0.03 + Math.sin(i * 1.05 + S.t * 6) * R * 0.028); g.stroke(); }
  else { const b = (m === 'sad' ? -1 : 1) * R * 0.09; g.beginPath(); g.moveTo(-R * 0.1, b < 0 ? R * 0.06 : 0); g.quadraticCurveTo(0, (b < 0 ? R * 0.06 : 0) + b, R * 0.1, b < 0 ? R * 0.06 : 0); g.stroke(); }
  if (m === 'tongue') { ell(g, R * 0.03, R * 0.075, R * 0.05, R * 0.06); g.fillStyle = '#ff7f97'; g.fill(); g.lineWidth = R * 0.028; g.stroke(); }
  g.restore();
}

function hat(g, S, c, back) {
  const k = S.look.hat; if (!k || k === 'none') return;
  const { p, R, t } = S; let ti = 0; // höchster Punkt im Körperkoordinatensystem = Punkt 0
  const tx = p[ti * 2], ty = p[ti * 2 + 1], a = Math.atan2(p[3 * 2 + 1] - p[(N - 3) * 2 + 1], p[3 * 2] - p[(N - 3) * 2]);
  const line = (w = 0.04, col = 'rgba(40,20,50,.85)') => { g.lineWidth = Math.max(1.2, R * w); g.strokeStyle = col; g.stroke(); };
  g.save(); g.translate(tx, ty); g.rotate(a + S.hatTilt); const u = R; const drop = S.look.shape === 'drop' ? 0.2 : 0;
  g.translate(0, u * drop);
  if (back) {
    if (k === 'cat' || k === 'bunny') for (const s of [-1, 1]) {
      g.save(); g.translate(s * u * (k === 'cat' ? 0.52 : 0.3), u * (k === 'cat' ? 0.2 : 0.12)); g.rotate(s * (k === 'cat' ? 0.38 : 0.16) + S.hatTilt * (0.6 + s * 0.2) + (Math.sin(t * 1.3 + s) > 0.985 ? 0.15 : 0));
      if (k === 'cat') { for (const [q, col] of [[1, C(c, -4, 1)], [0.56, '#ffa9c0']]) { g.beginPath(); g.moveTo(-u * 0.27 * q, u * 0.1); g.quadraticCurveTo(-u * 0.12 * q, -u * 0.46 * q, 0, -u * 0.5 * q); g.quadraticCurveTo(u * 0.12 * q, -u * 0.46 * q, u * 0.27 * q, u * 0.1); g.closePath(); g.fillStyle = col; g.fill(); if (q === 1) line(0.05, C(c, -30, 0.92, 10)); } }
      else for (const [q, col] of [[1, C(c, 3, 1)], [0.6, '#ffb9cc']]) { ell(g, 0, -u * 0.42, u * 0.16 * q, u * 0.56 * q); g.fillStyle = col; g.fill(); if (q === 1) line(0.05, C(c, -30, 0.92, 10)); }
      g.restore();
    }
    if (k === 'antlers') for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * u * 0.26, u * 0.12); g.quadraticCurveTo(s * u * 0.34, -u * 0.35, s * u * 0.68, -u * 0.62); g.moveTo(s * u * 0.36, -u * 0.22); g.quadraticCurveTo(s * u * 0.62, -u * 0.2, s * u * 0.76, -u * 0.32); g.moveTo(s * u * 0.47, -u * 0.42); g.quadraticCurveTo(s * u * 0.4, -u * 0.58, s * u * 0.42, -u * 0.74); line(0.17, '#5b3318'); line(0.1, '#b27a45'); }
    if (k === 'halo') { ell(g, 0, -u * 0.3 + Math.sin(t * 2) * u * 0.04, u * 0.42, u * 0.12); g.lineWidth = u * 0.1; g.strokeStyle = '#ffe27a'; g.shadowColor = '#ffd84a'; g.shadowBlur = u * 0.3; g.stroke(); }
    g.restore(); return;
  }
  if (k === 'sprout') { for (const s of [-1, 1]) { g.save(); g.translate(0, -u * 0.24); g.rotate(s * 0.35 + Math.sin(t * 1.6) * 0.06); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * u * 0.1, -u * 0.28, s * u * 0.42, -u * 0.3, s * u * 0.46, -u * 0.12); g.bezierCurveTo(s * u * 0.4, u * 0.06, s * u * 0.14, u * 0.08, 0, 0); g.fillStyle = s < 0 ? '#5fc94f' : '#7ddc5c'; g.fill(); line(0.04, '#2c7a35'); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * u * 0.2, -u * 0.12, s * u * 0.34, -u * 0.11); line(0.022, '#2c7a35'); g.restore(); } g.beginPath(); g.moveTo(0, u * 0.03); g.quadraticCurveTo(u * 0.03, -u * 0.12, 0, -u * 0.24); line(0.075, '#2c7a35'); }
  if (k === 'crown') { g.beginPath(); g.moveTo(-u * 0.36, u * 0.06); g.lineTo(-u * 0.42, -u * 0.34); g.lineTo(-u * 0.18, -u * 0.14); g.lineTo(0, -u * 0.44); g.lineTo(u * 0.18, -u * 0.14); g.lineTo(u * 0.42, -u * 0.34); g.lineTo(u * 0.36, u * 0.06); g.quadraticCurveTo(0, u * 0.14, -u * 0.36, u * 0.06); const q = g.createLinearGradient(0, -u * 0.4, 0, u * 0.1); q.addColorStop(0, '#ffe98a'); q.addColorStop(1, '#f5a81f'); g.fillStyle = q; g.fill(); line(0.045, '#8a5208'); for (const [x, y, col] of [[-0.42, -0.35, '#ff5b7d'], [0, -0.45, '#57c8ff'], [0.42, -0.35, '#ff5b7d'], [0, -0.03, '#7cf0a0']]) { ell(g, x * u, y * u, u * 0.06, u * 0.06); g.fillStyle = col; g.fill(); line(0.025, '#8a5208'); } }
  if (k === 'tophat') { g.beginPath(); g.moveTo(-u * 0.28, 0); g.lineTo(-u * 0.32, -u * 0.55); g.quadraticCurveTo(0, -u * 0.64, u * 0.32, -u * 0.55); g.lineTo(u * 0.28, 0); g.fillStyle = '#33304a'; g.fill(); line(); g.fillStyle = '#e2476a'; g.fillRect(-u * 0.29, -u * 0.17, u * 0.58, u * 0.13); ell(g, 0, 0, u * 0.5, u * 0.1); g.fillStyle = '#3d3958'; g.fill(); line(); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-u * 0.21, -u * 0.5, u * 0.07, u * 0.31); }
  if (k === 'party') { g.beginPath(); g.moveTo(-u * 0.29, u * 0.05); g.lineTo(0, -u * 0.72); g.lineTo(u * 0.29, u * 0.05); g.quadraticCurveTo(0, u * 0.13, -u * 0.29, u * 0.05); g.fillStyle = '#ff6fa3'; g.fill(); line(0.08); g.save(); g.clip(); g.fillStyle = '#ff6fa3'; g.fill(); g.lineWidth = u * 0.09; g.strokeStyle = '#ffe066'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-u * 0.4, -u * 0.02 - i * u * 0.22); g.lineTo(u * 0.4, -u * 0.18 - i * u * 0.22); g.stroke(); } g.restore(); star(g, 0, -u * 0.74, u * 0.15, '#fff1a8', t, true); }
  if (k === 'santa') { g.beginPath(); g.moveTo(-u * 0.44, 0); g.bezierCurveTo(-u * 0.36, -u * 0.66, u * 0.25, -u * 0.78, u * 0.62, -u * 0.22 + Math.sin(t * 2) * u * 0.02); g.bezierCurveTo(u * 0.4, -u * 0.36, u * 0.4, -u * 0.2, u * 0.42, 0); g.closePath(); g.fillStyle = '#e8354a'; g.fill(); line(); ell(g, u * 0.63, -u * 0.18 + Math.sin(t * 2) * u * 0.02, u * 0.12, u * 0.12); g.fillStyle = '#fff'; g.fill(); line(0.03); rr(g, -u * 0.5, -u * 0.09, u, u * 0.2, u * 0.1); g.fillStyle = '#fff'; g.fill(); line(0.035); }
  if (k === 'bow') { g.translate(u * 0.32, u * 0.1); g.rotate(0.35); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * u * 0.12, -u * 0.26, s * u * 0.42, -u * 0.24, s * u * 0.36, 0); g.bezierCurveTo(s * u * 0.42, u * 0.24, s * u * 0.12, u * 0.22, 0, 0); g.fillStyle = '#ff5c8a'; g.fill(); line(0.04, '#8f1f45'); } ell(g, 0, 0, u * 0.09, u * 0.1); g.fillStyle = '#ff86a8'; g.fill(); line(0.035, '#8f1f45'); }
  if (k === 'wizard') { g.beginPath(); g.moveTo(-u * 0.33, 0); g.quadraticCurveTo(-u * 0.12, -u * 0.5, u * 0.16, -u * 0.92); g.quadraticCurveTo(u * 0.16, -u * 0.4, u * 0.33, 0); const q = g.createLinearGradient(0, -u, 0, 0); q.addColorStop(0, '#7a5cf0'); q.addColorStop(1, '#3f2f9c'); g.fillStyle = q; g.fill(); line(); star(g, -u * 0.05, -u * 0.25, u * 0.1, '#ffe27a', t, true); star(g, u * 0.11, -u * 0.52, u * 0.065, '#ffe27a', -t, true); ell(g, 0, 0, u * 0.56, u * 0.12); g.fillStyle = '#4c39b5'; g.fill(); line(); }
  if (k === 'phones') { g.beginPath(); g.moveTo(-u * 0.98, u * 0.86); g.bezierCurveTo(-u * 1.0, -u * 0.32, u * 1.0, -u * 0.32, u * 0.98, u * 0.86); line(0.15, '#2b2940'); g.beginPath(); g.moveTo(-u * 0.98, u * 0.8); g.bezierCurveTo(-u * 1.0, -u * 0.3, u * 1.0, -u * 0.3, u * 0.98, u * 0.8); line(0.07, '#5b567e'); for (const s of [-1, 1]) { rr(g, s * u * 0.98 - u * 0.13, u * 0.62, u * 0.26, u * 0.46, u * 0.12); g.fillStyle = '#ff6fa3'; g.fill(); line(); } }
  if (k === 'flower') { g.translate(-u * 0.34, u * 0.06); g.rotate(-0.2); for (let i = 0; i < 5; i++) { const b = i * TAU / 5 + Math.sin(t) * 0.05; ell(g, Math.cos(b) * u * 0.16, Math.sin(b) * u * 0.16, u * 0.13, u * 0.11, b); g.fillStyle = '#fff4fb'; g.fill(); line(0.028, '#d77fa9'); } ell(g, 0, 0, u * 0.1, u * 0.1); g.fillStyle = '#ffc83d'; g.fill(); line(0.028, '#b87710'); }
  if (k === 'cap') { g.beginPath(); g.moveTo(-u * 0.46, u * 0.08); g.bezierCurveTo(-u * 0.45, -u * 0.45, u * 0.45, -u * 0.45, u * 0.46, u * 0.08); g.closePath(); g.fillStyle = '#3aa0ff'; g.fill(); line(); g.beginPath(); g.moveTo(u * 0.1, u * 0.05); g.quadraticCurveTo(u * 0.6, -u * 0.06, u * 0.86, u * 0.14); g.quadraticCurveTo(u * 0.5, u * 0.18, u * 0.1, u * 0.12); g.closePath(); g.fillStyle = '#1f78d1'; g.fill(); line(); ell(g, 0, -u * 0.32, u * 0.05, u * 0.035); g.fillStyle = '#1f78d1'; g.fill(); }
  if (k === 'pirate') { g.beginPath(); g.moveTo(-u * 0.72, u * 0.04); g.quadraticCurveTo(-u * 0.42, -u * 0.2, -u * 0.3, -u * 0.42); g.quadraticCurveTo(0, -u * 0.72, u * 0.3, -u * 0.42); g.quadraticCurveTo(u * 0.42, -u * 0.2, u * 0.72, u * 0.04); g.quadraticCurveTo(0, -u * 0.16, -u * 0.72, u * 0.04); g.fillStyle = '#2f2b45'; g.fill(); line(); g.beginPath(); g.moveTo(-u * 0.66, u * 0.01); g.quadraticCurveTo(0, -u * 0.2, u * 0.66, u * 0.01); line(0.05, '#f2c14b'); ell(g, 0, -u * 0.36, u * 0.12, u * 0.105); g.fillStyle = '#fff'; g.fill(); g.fillRect(-u * 0.06, -u * 0.3, u * 0.12, u * 0.09); for (const s of [-1, 1]) { ell(g, s * u * 0.045, -u * 0.36, u * 0.03, u * 0.035); g.fillStyle = '#2f2b45'; g.fill(); } }
  if (k === 'chef') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-u * 0.32, 0); g.lineTo(-u * 0.34, -u * 0.26); g.bezierCurveTo(-u * 0.72, -u * 0.4, -u * 0.5, -u * 0.8, -u * 0.22, -u * 0.68); g.bezierCurveTo(-u * 0.1, -u * 0.94, u * 0.16, -u * 0.92, u * 0.22, -u * 0.68); g.bezierCurveTo(u * 0.52, -u * 0.8, u * 0.72, -u * 0.4, u * 0.34, -u * 0.26); g.lineTo(u * 0.32, 0); g.quadraticCurveTo(0, u * 0.09, -u * 0.32, 0); g.fill(); line(); g.beginPath(); g.moveTo(-u * 0.33, -u * 0.2); g.quadraticCurveTo(0, -u * 0.11, u * 0.33, -u * 0.2); line(0.035, 'rgba(90,90,130,.6)'); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * u * 0.12, -u * 0.32); g.lineTo(s * u * 0.14, -u * 0.52); line(0.03, 'rgba(90,90,130,.4)'); } }
  if (k === 'viking') { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * u * 0.36, -u * 0.12); g.bezierCurveTo(s * u * 0.75, -u * 0.12, s * u * 0.84, -u * 0.42, s * u * 0.7, -u * 0.72); g.bezierCurveTo(s * u * 0.66, -u * 0.46, s * u * 0.54, -u * 0.36, s * u * 0.32, -u * 0.36); g.closePath(); g.fillStyle = '#fff3d9'; g.fill(); line(); } g.beginPath(); g.moveTo(-u * 0.48, u * 0.08); g.bezierCurveTo(-u * 0.48, -u * 0.58, u * 0.48, -u * 0.58, u * 0.48, u * 0.08); g.quadraticCurveTo(0, u * 0.16, -u * 0.48, u * 0.08); const q = g.createLinearGradient(-u * 0.4, 0, u * 0.4, 0); q.addColorStop(0, '#d7dfec'); q.addColorStop(0.4, '#f6f9ff'); q.addColorStop(1, '#93a0b8'); g.fillStyle = q; g.fill(); line(); g.beginPath(); g.moveTo(-u * 0.48, u * 0.02); g.quadraticCurveTo(0, u * 0.1, u * 0.48, u * 0.02); line(0.12, '#a8702c'); for (const x of [-0.3, 0, 0.3]) { ell(g, x * u, u * 0.06, u * 0.03, u * 0.03); g.fillStyle = '#ffe08a'; g.fill(); } }
  if (k === 'antlers') { ell(g, 0, u * 0.02, u * 0.12, u * 0.07); g.fillStyle = C(c, 2, 0.01); g.fill(); }
  if (k === 'pumpkin') { g.translate(0, -u * 0.2); g.beginPath(); g.moveTo(0, -u * 0.3); g.quadraticCurveTo(-u * 0.02, -u * 0.5, u * 0.14, -u * 0.52); line(0.13, '#2f5a26'); line(0.07, '#6fae4a'); for (const [x, a] of [[-0.3, 0.24], [0.3, 0.24], [-0.15, 0.25], [0.15, 0.25], [0, 0.22]]) { ell(g, x * u, 0, a * u, u * 0.31); g.fillStyle = x ? '#f58a1f' : '#ffa53a'; g.fill(); line(0.035, '#9a4508'); } g.fillStyle = '#5a2404'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * u * 0.08, -u * 0.02); g.lineTo(s * u * 0.26, -u * 0.02); g.lineTo(s * u * 0.18, -u * 0.17); g.fill(); } g.beginPath(); g.moveTo(-u * 0.24, u * 0.08); g.quadraticCurveTo(0, u * 0.3, u * 0.24, u * 0.08); g.lineTo(u * 0.1, u * 0.13); g.lineTo(u * 0.05, u * 0.08); g.lineTo(-u * 0.05, u * 0.13); g.closePath(); g.fill(); }
  if (k === 'astro') { g.translate(0, u * 0.86); g.beginPath(); g.arc(0, 0, u * 1.16, Math.PI * 1.02, Math.PI * 1.98); g.bezierCurveTo(u * 1.3, u * 0.5, u * 0.9, u * 0.62, 0, u * 0.62); g.bezierCurveTo(-u * 0.9, u * 0.62, -u * 1.3, u * 0.5, -u * 1.16, 0); g.closePath(); g.fillStyle = 'rgba(190,225,255,.16)'; g.fill(); line(0.11, 'rgba(245,248,255,.95)'); line(0.03, 'rgba(70,80,120,.7)'); g.beginPath(); g.arc(-u * 0.1, 0, u * 0.98, Math.PI * 1.14, Math.PI * 1.36); line(0.08, 'rgba(255,255,255,.85)'); g.beginPath(); g.moveTo(u * 0.62, -u * 0.98); g.lineTo(u * 0.8, -u * 1.36); line(0.05, '#e8ecf8'); ell(g, u * 0.81, -u * 1.4, u * 0.07, u * 0.07); g.fillStyle = Math.sin(t * 5) > 0 ? '#ff5c6e' : '#a83344'; g.fill(); }
  g.restore();
}

export function star(g, x, y, r, col, rot = 0, five) {
  if (r <= 0.05) return; g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); const n = five ? 5 : 4;
  for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? r * (five ? 0.48 : 0.26) : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.fillStyle = col; g.fill(); if (five) { g.lineWidth = r * 0.16; g.strokeStyle = 'rgba(150,90,0,.75)'; g.stroke(); } g.restore();
}
export function heart(g, x, y, r, col) { g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.6, -r * 0.2, -r * 0.8, -r * 1.25, 0, -r * 0.45); g.bezierCurveTo(r * 0.8, -r * 1.25, r * 1.6, -r * 0.2, 0, r * 0.9); g.fillStyle = col; g.fill(); ell(g, -r * 0.42, -r * 0.4, r * 0.16, r * 0.13); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); g.restore(); }
const note = (g, x, y, r, col, rot) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = g.strokeStyle = col; g.lineWidth = r * 0.24; ell(g, -r * 0.3, r * 0.6, r * 0.38, r * 0.28, -0.3); g.fill(); g.beginPath(); g.moveTo(r * 0.03, r * 0.55); g.lineTo(r * 0.03, -r * 0.8); g.quadraticCurveTo(r * 0.2, -r * 0.35, r * 0.62, -r * 0.3); g.stroke(); g.restore(); };

function particle(g, q, c, R) {
  const f = q.age / q.life, a = clamp(f < 0.12 ? f / 0.12 : (1 - f) * 1.8, 0, 1), r = q.r * R; g.save(); g.globalAlpha = a;
  switch (q.k) {
    case 'goo': g.globalAlpha = Math.min(1, (1 - f) * 3); ell(g, q.x, q.y, r, r * (q.flat ? 0.35 : 1)); g.fillStyle = C(c, -2, 0.92); g.fill(); g.lineWidth = Math.max(1, r * 0.2); g.strokeStyle = C(c, -28, 0.8, 10); g.stroke(); ell(g, q.x - r * 0.3, q.y - r * 0.35, r * 0.25, r * 0.2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); break;
    case 'heart': heart(g, q.x, q.y, r, q.col || '#ff5c86'); break;
    case 'star': star(g, q.x, q.y, r, q.col || '#ffd34d', q.rot, true); break;
    case 'spark': star(g, q.x, q.y, r * (1 - f * 0.5), q.col || '#fff6c9', q.rot); break;
    case 'note': note(g, q.x, q.y, r, q.col || C(c, -22), q.rot); break;
    case 'puff': ell(g, q.x, q.y, r * (0.6 + f), r * (0.6 + f)); g.globalAlpha = a * 0.4; g.fillStyle = '#fff'; g.fill(); break;
    case 'conf': g.translate(q.x, q.y); g.rotate(q.rot); g.scale(1, Math.sin(q.age * 9 + q.r * 90)); g.fillStyle = q.col; g.fillRect(-r, -r * 0.6, r * 2, r * 1.2); break;
    case 'soap': ell(g, q.x, q.y, r, r); { const b = g.createRadialGradient(q.x - r * 0.3, q.y - r * 0.3, 0, q.x, q.y, r); b.addColorStop(0, 'rgba(255,255,255,.05)'); b.addColorStop(0.75, 'rgba(190,230,255,.16)'); b.addColorStop(1, 'rgba(255,190,245,.7)'); g.fillStyle = b; g.fill(); } ell(g, q.x - r * 0.4, q.y - r * 0.42, r * 0.2, r * 0.12, -0.7); g.fillStyle = 'rgba(255,255,255,.95)'; g.fill(); break;
    case 'text': g.font = `800 ${r * 2}px "Segoe UI",sans-serif`; g.textAlign = 'center'; g.lineWidth = r * 0.35; g.strokeStyle = 'rgba(255,255,255,.95)'; g.fillStyle = q.col || C(c, -30); g.translate(q.x, q.y); g.rotate(q.rot * 0.2); g.strokeText(q.s, 0, 0); g.fillText(q.s, 0, 0); break;
    case 'ringfx': ell(g, q.x, q.y, r * (0.4 + f * 1.6), r * (0.4 + f * 1.6) * (q.flat ? 0.22 : 1)); g.lineWidth = r * 0.12 * (1 - f); g.strokeStyle = q.col || C(c, 15, 0.8); g.stroke(); break;
    case 'flake': ell(g, q.x, q.y, r, r); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 0.8; g.strokeStyle = 'rgba(120,150,200,.45)'; g.stroke(); break;
    case 'crumb': ell(g, q.x, q.y, r, r); g.fillStyle = q.col || '#e8a04f'; g.fill(); break;
  }
  g.restore();
}

function mini(g, m, c, t) {
  const r = m.r; g.save(); g.translate(m.x, m.y); g.scale(m.sx, m.sy); const k = { ...c, h: c.h + (m.dh || 0) };
  g.beginPath(); g.moveTo(-r, 0); g.bezierCurveTo(-r * 1.15, -r * 1.35, r * 1.15, -r * 1.35, r, 0); g.quadraticCurveTo(0, r * 0.2, -r, 0); const q = g.createRadialGradient(-r * 0.2, -r * 0.7, 0, 0, -r * 0.5, r * 1.2); q.addColorStop(0, C(k, 14)); q.addColorStop(1, C(k, -10)); g.fillStyle = q; g.fill(); g.lineWidth = Math.max(1.2, r * 0.1); g.strokeStyle = C(k, -30, 0.92, 10); g.stroke();
  ell(g, -r * 0.42, -r * 0.72, r * 0.2, r * 0.1, -0.6); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
  for (const s of [-1, 1]) { ell(g, s * r * 0.32, -r * 0.42, r * 0.1, r * 0.15); g.fillStyle = `hsl(${k.h + 20},48%,15%)`; g.fill(); ell(g, s * r * 0.32 - r * 0.03, -r * 0.47, r * 0.04, r * 0.05); g.fillStyle = '#fff'; g.fill(); }
  g.beginPath(); g.arc(0, -r * 0.34, r * 0.09, 0.2, 2.94); g.lineWidth = r * 0.06; g.strokeStyle = `hsl(${k.h + 20},48%,15%)`; g.stroke(); g.restore();
}

// Requisiten. (u,v) sind Körperkoordinaten, sonst absolute x/y.
function prop(g, q, c, S, at) {
  const R = S.R, t = S.t; let x = q.x, y = q.y; if (q.u !== undefined) [x, y] = at(q.u, q.v);
  const ln = (w = 0.04, col = '#3a2a4a') => { g.lineWidth = Math.max(1.1, R * w); g.strokeStyle = col; g.stroke(); };
  g.save(); g.translate(x, y); g.rotate(q.rot || 0); const k = (q.s ?? 1) * R; g.scale(q.s ?? 1, q.s ?? 1); g.globalAlpha = q.a ?? 1; const u = R; void k;
  switch (q.k) {
    case 'book': for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, u * 0.02); g.quadraticCurveTo(s * u * 0.2, -u * 0.09, s * u * 0.44, -u * 0.01); g.lineTo(s * u * 0.44, u * 0.37); g.quadraticCurveTo(s * u * 0.2, u * 0.3, 0, u * 0.4); g.closePath(); g.fillStyle = s < 0 ? '#d9486b' : '#e85c7d'; g.fill(); ln(0.04, '#6b1b35'); } star(g, u * 0.22, u * 0.16, u * 0.09, '#ffe07a', 0, true); break;
    case 'boba': g.beginPath(); g.moveTo(u * 0.05, -u * 0.5); g.lineTo(u * 0.14, -u * 0.8); ln(0.075, '#ff6fa3'); g.beginPath(); g.moveTo(-u * 0.21, -u * 0.44); g.lineTo(-u * 0.15, u * 0.14); g.quadraticCurveTo(0, u * 0.2, u * 0.15, u * 0.14); g.lineTo(u * 0.21, -u * 0.44); g.closePath(); ln(0.07); g.fillStyle = '#fff8f0'; g.fill(); g.save(); g.clip(); g.fillStyle = '#e9b98a'; g.fillRect(-u, -u * 0.36 + (q.lvl || 0) * u * 0.42, u * 2, u); for (let i = 0; i < 7; i++) { ell(g, u * (-0.11 + (i % 4) * 0.075), u * (0.1 - ((i / 4) | 0) * 0.075), u * 0.036, u * 0.036); g.fillStyle = '#4a2a22'; g.fill(); } g.restore(); rr(g, -u * 0.24, -u * 0.5, u * 0.48, u * 0.08, u * 0.04); g.fillStyle = '#fff'; g.fill(); ln(0.03); break;
    case 'pad': rr(g, -u * 0.36, -u * 0.15, u * 0.72, u * 0.32, u * 0.13); g.fillStyle = '#4b4f7c'; g.fill(); ln(); rr(g, -u * 0.18, -u * 0.1, u * 0.36, u * 0.21, u * 0.03); g.fillStyle = ['#8ff0c8', '#ffd76b', '#ff9bb8', '#8fd0ff'][((t * 5) | 0) % 4]; g.fill(); ell(g, u * 0.27, -u * 0.02, u * 0.04, u * 0.04); g.fillStyle = '#ff6078'; g.fill(); ell(g, -u * 0.27, 0, u * 0.045, u * 0.045); g.fillStyle = '#20223c'; g.fill(); break;
    case 'lens': ell(g, 0, -u * 0.1, u * 0.25, u * 0.25); g.fillStyle = 'rgba(200,235,255,.45)'; g.fill(); ln(0.08, '#4a4468'); g.beginPath(); g.moveTo(u * 0.17, u * 0.09); g.lineTo(u * 0.36, u * 0.3); ln(0.12, '#c97a3c'); g.beginPath(); g.arc(-u * 0.04, -u * 0.13, u * 0.13, 3.4, 4.6); ln(0.035, '#fff'); break;
    case 'phone': g.rotate(Math.sin(t * 40) * 0.07 * (Math.sin(t * 5) > 0 ? 1 : 0)); rr(g, -u * 0.15, -u * 0.28, u * 0.3, u * 0.54, u * 0.07); g.fillStyle = '#34314e'; g.fill(); ln(); rr(g, -u * 0.11, -u * 0.22, u * 0.22, u * 0.4, u * 0.03); g.fillStyle = '#66e39b'; g.fill(); ell(g, 0, -u * 0.03, u * 0.06, u * 0.06); g.fillStyle = '#fff'; g.fill(); break;
    case 'mail': rr(g, -u * 0.3, -u * 0.2, u * 0.6, u * 0.4, u * 0.05); g.fillStyle = '#fffaf0'; g.fill(); ln(); g.beginPath(); g.moveTo(-u * 0.28, -u * 0.17); g.lineTo(0, u * 0.05); g.lineTo(u * 0.28, -u * 0.17); ln(0.035); heart(g, 0, u * 0.05, u * 0.075, '#ff5c86'); break;
    case 'candy': case 'cookie': case 'cake': if (q.k === 'cookie') { ell(g, 0, 0, u * 0.24, u * 0.24); g.fillStyle = '#e6a75c'; g.fill(); ln(0.04, '#8a4f1d'); for (const [a, b] of [[-0.09, -0.08], [0.08, -0.03], [-0.03, 0.09], [0.1, 0.11], [0, -0.15]]) { ell(g, a * u, b * u, u * 0.035, u * 0.035); g.fillStyle = '#5a2e17'; g.fill(); } } else if (q.k === 'cake') { rr(g, -u * 0.24, -u * 0.08, u * 0.48, u * 0.28, u * 0.05); g.fillStyle = '#ffe2b8'; g.fill(); ln(0.035, '#8a4f1d'); rr(g, -u * 0.27, -u * 0.18, u * 0.54, u * 0.17, u * 0.08); g.fillStyle = '#ff9dbb'; g.fill(); ln(0.035, '#a23a60'); ell(g, 0, -u * 0.23, u * 0.075, u * 0.075); g.fillStyle = '#ee2f4f'; g.fill(); } else { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * u * 0.12, 0); g.lineTo(s * u * 0.32, -u * 0.12); g.lineTo(s * u * 0.32, u * 0.12); g.closePath(); g.fillStyle = '#ff8fb4'; g.fill(); ln(0.03, '#a23a60'); } ell(g, 0, 0, u * 0.17, u * 0.15); g.fillStyle = '#ff5c8a'; g.fill(); ln(0.035, '#a23a60'); g.beginPath(); g.arc(-u * 0.02, 0, u * 0.08, 0.5, 4); ln(0.03, '#fff'); } break;
    case 'fly': { const f = Math.abs(Math.sin(t * 13)) * 0.85 + 0.15; for (const s of [-1, 1]) { g.save(); g.scale(s * f, 1); ell(g, u * 0.13, -u * 0.07, u * 0.13, u * 0.11, -0.5); g.fillStyle = '#7fc8ff'; g.fill(); ln(0.025, '#2d5b9a'); ell(g, u * 0.1, u * 0.07, u * 0.08, u * 0.08, 0.4); g.fillStyle = '#b5e2ff'; g.fill(); ln(0.025, '#2d5b9a'); g.restore(); } ell(g, 0, 0, u * 0.025, u * 0.11); g.fillStyle = '#3a2a4a'; g.fill(); break; }
    case 'ball': ell(g, 0, 0, u * 0.13, u * 0.13); g.fillStyle = q.col; g.fill(); ln(0.035); ell(g, -u * 0.04, -u * 0.05, u * 0.035, u * 0.025); g.fillStyle = '#fff'; g.fill(); break;
    case 'snowball': ell(g, 0, 0, u * 0.2, u * 0.2); g.fillStyle = '#fff'; g.fill(); ln(0.035, '#8fa6c9'); ell(g, u * 0.05, u * 0.06, u * 0.11, u * 0.09); g.fillStyle = 'rgba(170,195,230,.5)'; g.fill(); break;
    case 'heart': heart(g, 0, 0, u * 0.24, '#ff5c86'); break;
    case 'hatbox': rr(g, -u * 0.24, -u * 0.12, u * 0.48, u * 0.28, u * 0.05); g.fillStyle = '#c79bff'; g.fill(); ln(); star(g, 0, u * 0.02, u * 0.1, '#ffe27a', 0, true); break;
    case 'flower': g.beginPath(); g.moveTo(0, u * 0.05); g.quadraticCurveTo(u * 0.04, u * 0.25, 0, u * 0.42); ln(0.06, '#3f9a45'); for (let i = 0; i < 6; i++) { const b = (i * TAU) / 6; ell(g, Math.cos(b) * u * 0.14, Math.sin(b) * u * 0.14, u * 0.11, u * 0.085, b); g.fillStyle = '#ff8fb8'; g.fill(); ln(0.022, '#b8426f'); } ell(g, 0, 0, u * 0.085, u * 0.085); g.fillStyle = '#ffd34d'; g.fill(); ln(0.022, '#b87710'); break;
    case 'gift': rr(g, -u * 0.25, -u * 0.12, u * 0.5, u * 0.4, u * 0.04); g.fillStyle = '#ff5f7e'; g.fill(); ln(); g.fillStyle = '#ffe27a'; g.fillRect(-u * 0.05, -u * 0.12, u * 0.1, u * 0.4); if (!q.open) { rr(g, -u * 0.29, -u * 0.22, u * 0.58, u * 0.14, u * 0.04); g.fillStyle = '#ff7d97'; g.fill(); ln(); g.fillStyle = '#ffe27a'; g.fillRect(-u * 0.05, -u * 0.22, u * 0.1, u * 0.14); for (const s of [-1, 1]) { ell(g, s * u * 0.09, -u * 0.29, u * 0.1, u * 0.06, s * -0.5); g.fillStyle = '#ffe27a'; g.fill(); ln(0.03, '#a87410'); } } break;
    case 'disco': g.beginPath(); g.moveTo(0, -u * 3); g.lineTo(0, -u * 0.3); ln(0.025, 'rgba(60,60,90,.55)'); ell(g, 0, 0, u * 0.36, u * 0.36); g.fillStyle = '#aebbe0'; g.fill(); g.save(); g.clip(); for (let i = -4; i < 5; i++) for (let j = -4; j < 4; j++) { const o = ((i + t * 1.6) % 1) * 0.09, v = Math.sin(i * 3.1 + j * 5.7 + Math.floor(t * 6)) * 0.5 + 0.5; g.fillStyle = `hsla(${(i * 40 + j * 60 + t * 90) % 360},90%,${62 + v * 34}%,.9)`; g.fillRect((i * 0.09 + o) * u, j * 0.09 * u, u * 0.075, u * 0.075); } g.restore(); ell(g, 0, 0, u * 0.36, u * 0.36); ln(0.045); ell(g, -u * 0.13, -u * 0.15, u * 0.07, u * 0.05); g.fillStyle = '#fff'; g.fill(); break;
    case 'wand': g.beginPath(); g.moveTo(0, u * 0.32); g.lineTo(0, -u * 0.22); ln(0.1, '#2b2940'); ln(0.055, '#6b5a9e'); star(g, 0, -u * 0.32, u * 0.17, '#ffe27a', t, true); break;
    case 'gum': ell(g, 0, 0, u * q.r, u * q.r); { const b = g.createRadialGradient(-u * q.r * 0.3, -u * q.r * 0.3, 0, 0, 0, u * q.r); b.addColorStop(0, 'rgba(255,190,215,.85)'); b.addColorStop(1, 'rgba(255,95,150,.8)'); g.fillStyle = b; g.fill(); } ln(0.03, 'rgba(190,40,95,.8)'); ell(g, -u * q.r * 0.4, -u * q.r * 0.4, u * q.r * 0.22, u * q.r * 0.14, -0.7); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill(); break;
    case 'nightcap': g.beginPath(); g.moveTo(-u * 0.42, u * 0.06); g.bezierCurveTo(-u * 0.25, -u * 0.6, u * 0.45, -u * 0.6, u * 0.74, u * 0.12); g.bezierCurveTo(u * 0.5, -u * 0.2, u * 0.4, -u * 0.1, u * 0.42, u * 0.06); g.closePath(); g.fillStyle = '#6f7be0'; g.fill(); ln(0.04, '#2c2f6e'); ell(g, u * 0.75, u * 0.17, u * 0.1, u * 0.1); g.fillStyle = '#fff7d0'; g.fill(); ln(0.03, '#2c2f6e'); rr(g, -u * 0.47, 0, u * 0.94, u * 0.14, u * 0.07); g.fillStyle = '#fff'; g.fill(); ln(0.03, '#2c2f6e'); break;
    case 'umbrella': g.beginPath(); g.moveTo(0, u * 0.7); g.lineTo(0, -u * 0.2); ln(0.055, '#7a4a2c'); g.beginPath(); g.moveTo(-u * 0.85, -u * 0.12); g.bezierCurveTo(-u * 0.75, -u * 0.95, u * 0.75, -u * 0.95, u * 0.85, -u * 0.12); for (let i = 3; i >= 0; i--) g.quadraticCurveTo(u * (-0.85 + 0.425 * i + 0.2125), -u * 0.3, u * (-0.85 + 0.425 * i), -u * 0.12); g.fillStyle = '#ff7d9f'; g.fill(); ln(0.04, '#8f1f45'); break;
    case 'dots': for (let i = 0; i < 3; i++) { ell(g, (i - 1) * u * 0.24, -Math.max(0, Math.sin(t * 5 - i * 0.8)) * u * 0.13, u * 0.075, u * 0.075); g.fillStyle = '#fff'; g.fill(); ln(0.03, C(c, -30)); } break;
    case 'waves': for (let i = 0; i < 3; i++) { const f = (t * 0.9 + i / 3) % 1; g.globalAlpha = (1 - f) * 0.7; ell(g, 0, 0, u * (1.05 + f * 0.75), u * (0.9 + f * 0.7)); ln(0.05, C(c, 8, 1)); } break;
    case 'mic': rr(g, -u * 0.09, -u * 0.27, u * 0.18, u * 0.32, u * 0.09); g.fillStyle = '#ff6b81'; g.fill(); ln(0.035); g.beginPath(); g.arc(0, -u * 0.06, u * 0.16, 0.1, Math.PI - 0.1); ln(0.045); g.beginPath(); g.moveTo(0, u * 0.1); g.lineTo(0, u * 0.2); ln(0.045); break;
    case 'gear': g.rotate(t * 1.5); g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, z = ((i >> 1) & 1) ? 0.2 : 0.27; g.lineTo(Math.cos(a) * u * z, Math.sin(a) * u * z); } g.closePath(); g.fillStyle = '#c3cbe6'; g.fill(); ln(0.035); ell(g, 0, 0, u * 0.09, u * 0.09); g.fillStyle = '#fff'; g.fill(); ln(0.035); break;
  }
  g.restore();
}
