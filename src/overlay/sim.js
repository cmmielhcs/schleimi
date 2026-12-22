// Softbody des Schleims: Ring aus Masse-Punkten mit Shape-Matching, Innendruck und Oberflächenspannung.
export const N = 36;
const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function restShape(kind, R) {
  // Fein abtasten und dann gleichmäßig nach Bogenlänge verteilen, damit die Oberfläche nicht knittert
  const M = 720, fx = [], fy = [], len = [0], P = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= M; i++) {
    const a = (i / M) * TAU - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), d = Math.min(i, M - i) / M; let x, y;
    if (kind === 'ball') { x = c * R; y = s > 0 ? P(s, 0.8) * R * 0.86 : s * R; }
    else if (kind === 'cube') { x = P(c, 0.5) * R * 0.97; y = P(s, 0.5) * R * (s > 0 ? 0.74 : 0.94); }
    else { x = (s > 0 ? P(c, 0.62) : c) * R * 1.12; y = s > 0 ? P(s, 0.72) * R * 0.52 : s * R * 1.14; }
    if (kind === 'drop') { y -= Math.exp(-((d / 0.05) ** 2)) * R * 0.5; x *= 1 - Math.exp(-((d / 0.11) ** 2)) * 0.22; }
    fx.push(x); fy.push(y); if (i) len.push(len[i - 1] + Math.hypot(x - fx[i - 1], y - fy[i - 1]));
  }
  const px = [], py = []; let j = 0;
  for (let i = 0; i < N; i++) { const t = (i / N) * len[M]; while (len[j + 1] < t) j++; const f = (t - len[j]) / (len[j + 1] - len[j] || 1); px.push(lerp(fx[j], fx[j + 1], f)); py.push(lerp(fy[j], fy[j + 1], f)); }
  const mx = px.reduce((a, b) => a + b) / N, my = py.reduce((a, b) => a + b) / N;
  return { qx: px.map((v) => v - mx), qy: py.map((v) => v - my) };
}

export class SoftBody {
  constructor(x, y, R, kind = 'dome') {
    this.x = new Float64Array(N); this.y = new Float64Array(N);
    this.vx = new Float64Array(N); this.vy = new Float64Array(N);
    this.hit = new Uint8Array(N);
    this.p = { gravity: 2400, wobble: 0.5, bounce: 0.25, friction: 14 };
    this.sx = 1; this.sy = 1; this.svx = 0; this.svy = 0; this.tx = 1; this.ty = 1; // gewünschte Verformung, federnd
    this.th = 0; this.om = 0; this.upright = 1; this.gscale = 1;
    this.grab = null; this.acc = 0; this.groundId = null; this.ground = 0; this.wall = 0;
    this.setShape(R, kind); this.place(x, y);
  }
  setShape(R, kind) {
    const c = this.cx !== undefined ? [this.cx, this.cy] : null, old = this.R;
    this.R = R; this.kind = kind; Object.assign(this, restShape(kind, R));
    let a = 0, l = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      a += this.qx[i] * this.qy[j] - this.qx[j] * this.qy[i];
      l += Math.hypot(this.qx[j] - this.qx[i], this.qy[j] - this.qy[i]);
    }
    this.A0 = a / 2; this.L0 = l / N;
    if (c && old) { const f = R / old; for (let i = 0; i < N; i++) { this.x[i] = c[0] + (this.x[i] - c[0]) * f; this.y[i] = c[1] + (this.y[i] - c[1]) * f; } }
  }
  place(x, y) {
    for (let i = 0; i < N; i++) { this.x[i] = x + this.qx[i]; this.y[i] = y + this.qy[i]; this.vx[i] = this.vy[i] = 0; }
    this.cx = x; this.cy = y; this.cvx = this.cvy = 0; this.th = 0; this.om = 0;
  }
  shift(dx, dy) { for (let i = 0; i < N; i++) { this.x[i] += dx; this.y[i] += dy; } this.cx += dx; this.cy += dy; }
  impulse(vx, vy, set) { for (let i = 0; i < N; i++) { this.vx[i] = set ? vx : this.vx[i] + vx; this.vy[i] = set ? vy : this.vy[i] + vy; } }
  spin(w) { for (let i = 0; i < N; i++) { this.vx[i] -= (this.y[i] - this.cy) * w; this.vy[i] += (this.x[i] - this.cx) * w; } }
  // Stupser auf die Oberfläche bei (x,y)
  poke(x, y, s) {
    for (let i = 0; i < N; i++) {
      const dx = this.x[i] - x, dy = this.y[i] - y, d = Math.hypot(dx, dy) + 1, w = Math.exp(-((d / (this.R * 0.7)) ** 2));
      this.vx[i] += ((this.cx - x) / this.R) * s * w; this.vy[i] += ((this.cy - y) / this.R) * s * w;
    }
  }
  bottom() { let m = -1e9; for (let i = 0; i < N; i++) if (this.y[i] > m) m = this.y[i]; return m; }
  top() { let m = 1e9; for (let i = 0; i < N; i++) if (this.y[i] < m) m = this.y[i]; return m; }
  contains(px, py, pad = 0) {
    let c = false;
    const g = 1 + pad / this.R;
    for (let i = 0, j = N - 1; i < N; j = i++) {
      const xi = this.cx + (this.x[i] - this.cx) * g, yi = this.cy + (this.y[i] - this.cy) * g;
      const xj = this.cx + (this.x[j] - this.cx) * g, yj = this.cy + (this.y[j] - this.cy) * g;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }

  update(dt, world) {
    this.acc = Math.min(this.acc + dt, 0.05);
    const h = 1 / 300; let impact = 0;
    while (this.acc >= h) { impact = Math.max(impact, this.step(h, world)); this.acc -= h; }
    return impact;
  }

  step(h, world) {
    const { x, y, vx, vy, qx, qy } = this, p = this.p, R = this.R;
    // Verformungsziel federt weich nach
    this.svx += ((this.tx - this.sx) * 260 - this.svx * 20) * h; this.sx += this.svx * h;
    this.svy += ((this.ty - this.sy) * 260 - this.svy * 20) * h; this.sy += this.svy * h;
    const sx = this.sx, sy = this.sy;

    let cx = 0, cy = 0, mvx = 0, mvy = 0, A = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N; cx += x[i]; cy += y[i]; mvx += vx[i]; mvy += vy[i];
      A += x[i] * y[j] - x[j] * y[i];
    }
    cx /= N; cy /= N; mvx /= N; mvy /= N; A /= 2;
    let dot = 0, crs = 0, L = 0, I = 0;
    for (let i = 0; i < N; i++) {
      const rx = x[i] - cx, ry = y[i] - cy, gx = qx[i] * sx, gy = qy[i] * sy;
      dot += gx * rx + gy * ry; crs += gx * ry - gy * rx;
      L += rx * (vy[i] - mvy) - ry * (vx[i] - mvx); I += rx * rx + ry * ry;
    }
    const th = Math.atan2(crs, dot), om = L / (I || 1), c = Math.cos(th), s = Math.sin(th);
    this.cx = cx; this.cy = cy; this.cvx = mvx; this.cvy = mvy; this.th = th; this.om = om;

    const k = lerp(900, 170, p.wobble), damp = lerp(11, 3.2, p.wobble), ke = 2600, scale = Math.sqrt(Math.max(0.2, sx * sy));
    const press = clamp((this.A0 * sx * sy) / Math.max(A, this.A0 * 0.15) - 1, -0.8, 2.5) * 5200;
    const g = p.gravity * this.gscale, l0 = this.L0 * scale;
    const torque = this.upright * (-Math.sin(th) * 95 - om * 11);
    const G = this.grab;
    let hits = 0, impact = 0, gid = null, wall = 0;

    for (let i = 0; i < N; i++) {
      const a = (i + N - 1) % N, b = (i + 1) % N, rx = x[i] - cx, ry = y[i] - cy;
      const gx = qx[i] * sx, gy = qy[i] * sy;
      let fx = (cx + c * gx - s * gy - x[i]) * k, fy = (cy + s * gx + c * gy - y[i]) * k + g;
      fx -= (vx[i] - (mvx - om * ry)) * damp; fy -= (vy[i] - (mvy + om * rx)) * damp;
      for (const j of [a, b]) { // Oberflächenspannung
        const dx = x[j] - x[i], dy = y[j] - y[i], d = Math.hypot(dx, dy) || 1e-3, f = (d - l0) * ke / d;
        fx += dx * f; fy += dy * f;
        fx += (vx[j] - vx[i]) * 9; fy += (vy[j] - vy[i]) * 9;
      }
      const nx = y[b] - y[a], ny = -(x[b] - x[a]), nl = Math.hypot(nx, ny) || 1;
      fx += (nx / nl) * press; fy += (ny / nl) * press;
      fx -= ry * torque; fy += rx * torque;
      if (G) {
        const w = G.w[i];
        fx += ((G.x + G.ox[i] - x[i]) * 900 - vx[i] * 34) * w; fy += ((G.y + G.oy[i] - y[i]) * 900 - vy[i] * 34) * w - g * w;
        fx -= vx[i] * 1.6; fy -= vy[i] * 1.6;
      }
      vx[i] += clamp(fx, -9e4, 9e4) * h; vy[i] += clamp(fy, -9e4, 9e4) * h;
    }
    for (let i = 0; i < N; i++) {
      const sp = Math.hypot(vx[i], vy[i]); if (sp > 5200) { vx[i] *= 5200 / sp; vy[i] *= 5200 / sp; }
      const ox = x[i], oy = y[i]; let nx = ox + vx[i] * h, ny = oy + vy[i] * h; this.hit[i] = 0;
      if (world) {
        const r = world.collide(ox, oy, nx, ny, vy[i], this);
        nx = r.x; ny = r.y;
        if (r.floor) {
          hits++; this.hit[i] = 1; if (r.id !== undefined) gid = r.id;
          if (vy[i] > impact) impact = vy[i];
          vy[i] = vy[i] > 60 ? -vy[i] * p.bounce : 0;
          vx[i] -= (vx[i] - (r.vx || 0)) * Math.min(1, p.friction * h * 3);
        }
        if (r.ceil) { if (-vy[i] > impact) impact = -vy[i]; vy[i] = Math.abs(vy[i]) * p.bounce; }
        if (r.wall) { wall = r.wall; if (Math.abs(vx[i]) > impact) impact = Math.abs(vx[i]); vx[i] = -vx[i] * p.bounce; vy[i] *= 1 - Math.min(1, 6 * h); }
      }
      x[i] = nx; y[i] = ny;
      if (!(x[i] === x[i]) || !(y[i] === y[i])) { this.place(this.lastX || 300, this.lastY || 300); return 0; }
    }
    this.lastX = cx; this.lastY = cy;
    this.ground = hits; if (hits) this.groundId = gid; else this.groundId = null; this.wall = wall;
    return impact;
  }

  startGrab(px, py) {
    const w = [], ox = [], oy = []; let best = 1e9;
    for (let i = 0; i < N; i++) best = Math.min(best, Math.hypot(this.x[i] - px, this.y[i] - py));
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(this.x[i] - px, this.y[i] - py) - best;
      w.push(Math.exp(-((d / (this.R * 0.55)) ** 2)) * 1.25); ox.push((this.x[i] - px) * 0.55); oy.push((this.y[i] - py) * 0.55);
    }
    this.grab = { x: px, y: py, w, ox, oy };
  }
}

// Welt: alle Bildschirme zusammen plus Fensteroberkanten als Einweg-Plattformen.
export class World {
  constructor() { this.displays = []; this.platforms = []; this.dropId = null; this.dropUntil = 0; this.now = 0; }
  setDisplays(list) {
    this.displays = list.map((d) => ({ ...d, r: d.x + d.w, b: d.y + d.h, floor: d.wy + d.wh }));
    for (const d of this.displays) d.below = this.displays.some((e) => e !== d && Math.abs(e.y - d.b) < 4 && e.x < d.r && e.r > d.x);
  }
  // Fenster von vorn nach hinten: sichtbare Teile der Oberkanten berechnen.
  setWindows(list) {
    const out = [];
    list.forEach((w, zi) => {
      if (w.max || w.full || w.min) return;
      const d = this.at(w.x + w.w / 2, w.y + 5) || this.at(w.x + 20, w.y + 5); if (!d) return;
      if (w.y < d.y + 70 || w.y > d.floor - 40) return;
      let seg = [[w.x + 6, w.x + w.w - 6]];
      for (let k = 0; k < zi; k++) {
        const o = list[k]; if (o.min || o.y > w.y + 2 || o.y + o.hh < w.y + 2) continue;
        seg = seg.flatMap(([a, b]) => (o.x >= b || o.x + o.w <= a ? [[a, b]] : [[a, o.x], [o.x + o.w, b]].filter(([p, q]) => q - p > 50)));
      }
      for (const [a, b] of seg) if (b - a > 50) out.push({ id: w.h, y: w.y, a, b, wx: w.x, vx: 0 });
    });
    const old = new Map(this.platforms.map((p) => [p.id, p]));
    this.platforms = out; return old;
  }
  at(x, y) { return this.displays.find((d) => x >= d.x && x < d.r && y >= d.y && y < d.b); }
  nearest(x, y) {
    let b = null, bd = 1e18;
    for (const d of this.displays) { const dx = Math.max(d.x - x, 0, x - d.r), dy = Math.max(d.y - y, 0, y - d.b), q = dx * dx + dy * dy; if (q < bd) { bd = q; b = d; } }
    return b;
  }
  collide(ox, oy, nx, ny, vy, body) {
    const r = { x: nx, y: ny };
    if (this.free) return r; // z. B. beim Abtauchen hinter die Taskleiste
    let d = this.at(nx, ny);
    if (!d) {
      if (this.at(ox, ny)) { r.x = ox; r.wall = nx > ox ? 1 : -1; d = this.at(ox, ny); }
      else if (this.at(nx, oy)) { r.y = oy; ny > oy ? (r.floor = true) : (r.ceil = true); d = this.at(nx, oy); }
      else {
        d = this.nearest(nx, ny); if (!d) return r;
        r.x = clamp(nx, d.x + 0.5, d.r - 0.5); r.y = clamp(ny, d.y + 0.5, d.b - 0.5);
        if (nx < d.x || nx > d.r) r.wall = nx > d.r ? 1 : -1; if (ny > d.b) r.floor = true; else if (ny < d.y) r.ceil = true;
      }
    }
    if (r.y > d.floor && (!d.below || (oy <= d.floor + 0.6 && vy >= 0 && this.dropId !== 'floor'))) {
      r.y = oy > d.floor ? Math.max(d.floor, oy - 3) : d.floor; r.floor = true; r.id = 'floor'; return r;
    }
    if (vy >= 0 && !body.grab) for (const p of this.platforms) {
      if (p.id === this.dropId || r.x < p.a || r.x > p.b) continue;
      if (oy <= p.y + 1.2 && r.y >= p.y) { r.y = p.y; r.floor = true; r.id = p.id; break; }
    }
    return r;
  }
  // Boden direkt unter einem Punkt (für Schatten und Zielwahl)
  floorBelow(x, y) {
    const d = this.at(x, y) || this.nearest(x, y); if (!d) return y;
    let best = d.floor;
    for (const p of this.platforms) if (x >= p.a && x <= p.b && p.y >= y - 4 && p.y < best) best = p.y;
    return best;
  }
}
