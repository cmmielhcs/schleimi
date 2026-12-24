// Schleime von Freunden und gemeinsames Spielen. Jeder Freundes-Schleim läuft mit derselben Physik wie der eigene.
import { Slime } from './slime.js'; import { ACTS } from './acts.js'; import { SKINS, HATS } from './draw.js'; import { clamp } from './sim.js';
const has = Object.hasOwn, SHAPES = ['dome', 'drop', 'ball', 'cube'];
const cfgOf = (l, base) => ({ ...base, skin: has(SKINS, l.skin) ? l.skin : 'mint', color: l.color, size: Math.round(l.size * (base.shrink || 1)), shape: SHAPES.includes(l.shape) ? l.shape : 'dome', hat: has(HATS, l.hat) ? l.hat : 'none', opacity: l.opacity, glow: l.glow, shadow: true, goo: true, gravity: 1, wobble: 0.5, bounce: 0.25, friction: 0.7, jump: 1, autoMove: false, windowWalk: true, nudgeWindows: false, chaseCursor: false, lookCursor: true, danceMusic: false, sleepAfter: 0, multiMonitor: true, activity: 0.4 });
export class Buddy {
  constructor(f, slot, out, host, cfg) {
    this.id = f.id; this.slot = slot; this.out = out; const s = (this.s = new Slime(cfgOf(f.look, cfg), { sfx: (n, v = 1) => out.sfx(n, v * 0.4) })); s.remote = true; s.placed = true; this.look = '';
    s.world.setDisplays(host.world.displays); const d = host.display(), x = this.spot(host, d); s.body.place(clamp(x, d.x + 90, d.r - 90), d.y + d.h * 0.12); this.born = 0; this.update(f, cfg); this.k = f.p.k;
  }
  update(f, cfg) { this.f = f; this.lv = f.lv; const q = JSON.stringify([f.look, cfg.shrink]); if (q !== this.look) { this.look = q; this.s.apply(cfgOf(f.look, cfg)); } const st = f.st?.g || f.st?.m || ''; if (st !== this.st) { this.st = st; this.info = this.s.t + 7; } this.pos(f.p); }
  // Was der Schleim beim Freund gerade tut
  pos(p) {
    const s = this.s; this.p = p; if (p.k !== this.k) { this.k = p.k; if (!this.duo && has(ACTS, p.a) && p.a !== 'alarm') { if (s.sleeping) s.wake(true); s.play(p.a, { dur: p.d || undefined, food: ['candy', 'cookie', 'cake'].includes(p.f) ? p.f : undefined }); } }
    if (p.z !== s.sleeping && !this.duo) { p.z ? s.sleep() : s.wake(); } if (p.h && !s.hiding && !this.duo) s.hide(); else if (!p.h && s.hiding) s.show();
  }
  gap(host) { return host.body.R + this.s.body.R + 34; }
  spot(host, d) { const g = this.gap(host), m = this.s.body.R * 1.3, c = host.body.cx; const l = []; for (let k = 1; k < 9; k++) for (const q of [1, -1]) { const x = c + q * g * k; if (x > d.x + m && x < d.r - m) l.push(x); } return l[this.slot] ?? clamp(c + g, d.x + m, d.r - m); }
  tick(host, dt, place) {
    const s = this.s, b = s.body, h = host.body; this.born += dt; s.world.displays = host.world.displays; if (!host.world.dropId) s.world.platforms = host.world.platforms;
    if (!this.duo && !b.grab && !s.hiding && !s.sleeping && b.ground && !s.jump && !(s.act && !s.act.def.move) && this.born > 1) {
      let x, y, id; const d = host.display();
      if (place === 'mirror') { const q = host.allowed()[0]; x = q.x + 60 + this.p.x * (q.w - 120); y = q.floor; if (host.world.at(x, y - 4) === d && Math.abs(x - h.cx) < this.gap(host)) x = h.cx + (x < h.cx ? -1 : 1) * this.gap(host); x = clamp(x, q.x + 60, q.r - 60); }
      else if (!host.hiding) { x = this.spot(host, d); y = d.floor; const pl = h.ground && h.groundId !== 'floor' && host.world.platforms.find((q) => q.id === h.groundId && x > q.a + 20 && x < q.b - 20); if (pl) { y = pl.y; id = pl.id; } }
      if (x !== undefined) { const far = Math.abs(x - b.cx), dy = Math.abs(b.bottom() - y); if (!s.goal && (far > 230 || dy > 60 || (far > 46 && !host.goal && !host.jump && (this.wait = (this.wait || 0) + dt) > 1.4))) { this.wait = 0; s.goTo(x, y, { id, fast: far > 700 }); } else if (s.goal && (host.goal || place === 'mirror') && s.t - s.goal.t > 1.5) s.goTo(x, y, { id, fast: far > 700 }); if (far < 46) this.wait = 0; }
    }
    // Berühren sich die Schleime, drücken sie sich weich auseinander
    const dx = b.cx - h.cx, min = (b.R + h.R) * 1.02; if (!host.gone() && !s.gone() && Math.abs(dx) < min && Math.abs(b.cy - h.cy) < min * 0.8 && !b.grab && !h.grab) { const k = (1 - Math.abs(dx) / min) * (this.duo?.k === 'cuddle' ? 320 : 1500) * dt, n = Math.sign(dx) || 1; b.impulse(n * k, 0); h.impulse(-n * k, 0); if (s.t > (this.sq || 0)) { this.sq = s.t + 0.5; b.poke(b.cx - n * b.R, b.cy, 120); h.poke(h.cx + n * h.R, h.cy, 120); } }
  }
  label() { const s = this.s; if (s.gone()) return null; const hov = s.hit(host_cursor.x, host_cursor.y); return { n: this.f.n, lv: this.lv, st: hov || s.t < (this.info || 0) ? (this.f.st?.g ? '🎮 ' + this.f.st.g : this.f.st?.m ? '🎵 ' + this.f.st.m : '') : '' }; }
}
export const host_cursor = { x: 0, y: 0 };

// Zufall, der auf beiden PCs gleich abläuft
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LEN = { tag: 24, ball: 20, dance: 13, cuddle: 8, five: 5 };
// Gemeinsames Spiel zweier Schleime. first: Wer hat angefangen? (A = Starter, auf beiden PCs derselbe)
export class Duo {
  constructor(o, host, bud) {
    this.k = o.k; this.bud = bud; this.host = host; this.r = rng(o.seed); this.t = 0; this.a = o.first ? host : bud.s; this.b = o.first ? bud.s : host; this.dur = LEN[o.k]; this.m = {}; bud.duo = host.duo = this; this.d = host.display();
    for (const s of [host, bud.s]) { if (s.hiding) s.show(); if (s.sleeping) s.wake(true); if (s.act) s.endAct(); s.queue = []; s.goal = null; s.nextIdle = 1e9; }
  }
  near(want, tol = 26) { // nebeneinander stellen; true, sobald beide stehen
    const { a, b, d } = this, mid = clamp((a.body.cx + b.body.cx) / 2, d.x + want / 2 + 90, d.r - want / 2 - 90), L = a.body.cx <= b.body.cx ? a : b, R = L === a ? b : a; let ok = true;
    for (const [s, x] of [[L, mid - want / 2], [R, mid + want / 2]]) { if (Math.abs(s.body.cx - x) > tol || Math.abs(s.body.bottom() - d.floor) > 40) { ok = false; if (!s.goal && s.body.ground) s.goTo(x, d.floor, { fast: true }); } else s.goal = null; } return ok;
  }
  face(s, o) { const n = Math.sign(o.body.cx - s.body.cx); s.gaze = [n * 0.9, clamp((o.body.cy - s.body.cy) / 200, -1, 1)]; }
  update(dt) {
    this.t += dt; const { a, b, m, d, r } = this; for (const s of [a, b]) if (s.body.grab || s.voice) return this.t > 1 ? this.end() : undefined; this.face(a, b); this.face(b, a); if (this.t > this.dur + 8) return this.end();
    const gap = a.body.R + b.body.R, both = (f) => { f(a); f(b); };
    if (this.k === 'tag') {
      m.c ??= a; const c = m.c, e = c === a ? b : a; if (this.t > this.dur) { both((s) => { s.goal = null; s.play('joy'); }); return this.end(true); } const dx = e.body.cx - c.body.cx;
      if (this.t > (m.safe || 1) && Math.hypot(dx, e.body.cy - c.body.cy) < gap * 1.12) { m.c = e; m.safe = this.t + 1.6; c.sfx('giggle'); e.emit('text', 0, -1.5, { s: '!', r: 0.26, col: '#ff5c6e', vy: -50, life: 0.9 }); c.burst('star', 6); e.body.poke(c.body.cx, c.body.cy, 300); c.goal = e.goal = null; return; }
      if (this.t < (m.safe || 0) - 0.8) return; if (this.t > (m.cn || 0)) { m.cn = this.t + 0.5; c.goTo(clamp(e.body.cx + dx * 0.15, d.x + 70, d.r - 70), d.floor, { fast: true }); }
      if (this.t > (m.en || 0) || !e.goal) { m.en = this.t + 1.1 + r(); let n = -Math.sign(-dx) || 1; if ((n > 0 && e.body.cx > d.r - 260) || (n < 0 && e.body.cx < d.x + 260)) n = -n; e.goTo(clamp(e.body.cx + n * (240 + r() * 320), d.x + 70, d.r - 70), d.floor, { fast: r() < 0.7 }); }
    } else if (this.k === 'ball') {
      if (!m.go) { if (!this.near(gap + 210) && this.t < 6) return; m.go = true; m.f = a; m.o = b; m.s = this.t; m.T = 0.95; m.n = 0; both((s) => { s.goal = null; }); }
      let f = (this.t - m.s) / m.T; if (f >= 1) { m.n++; m.o.body.poke(m.o.body.cx, m.o.body.top(), 260); m.o.sfx('pop', 0.6); if (r() < 0.35) m.o.hop(0, 420, { c: 0.05 }); [m.f, m.o] = [m.o, m.f]; m.s = this.t; m.T = 0.8 + r() * 0.5; m.h = 0.8 + r() * 1.2; f = 0; if (this.t > this.dur) { both((s) => s.play('joy')); return this.end(true); } }
      const p = m.f.body, q = m.o.body, x = p.cx + (q.cx - p.cx) * f, y = p.top() - 14 + (q.top() - p.top()) * f - Math.sin(f * Math.PI) * p.R * (1.6 + (m.h || 1)), o = f < 0.5 ? m.f : m.o; o.extra = [{ k: 'ball', x, y, col: '#ff6f8f', s: 1.7, rot: this.t * 6 }]; (o === a ? b : a).extra = null; both((s) => { s.gaze = [clamp((x - s.body.cx) / 90, -1, 1), clamp((y - s.body.cy) / 90, -1, 1)]; });
    } else if (this.k === 'dance') { if (!m.go) { if (!this.near(gap + 40) && this.t < 6) return; m.go = this.t; both((s) => { s.goal = null; s.play('dance', { dur: this.dur }); }); } if (this.t - m.go > this.dur) { both((s) => s.play('love')); this.end(true); } }
    else if (this.k === 'cuddle') { if (!m.go) { if (!this.near(gap * 0.93, 16) && this.t < 6) return; m.go = this.t; both((s) => { s.goal = null; s.play('cuddle', { dur: this.dur }); s.sfx('purr'); }); } const n = Math.sign(b.body.cx - a.body.cx) || 1; a.body.impulse(n * 220 * dt, 0); b.body.impulse(-n * 220 * dt, 0); if (this.t - m.go > this.dur) { both((s) => s.play('love')); this.end(true); } }
    else if (this.k === 'five') { if (!m.go) { if (!this.near(gap + 16) && this.t < 6) return; m.go = this.t; both((s) => { s.goal = null; s.play('five'); }); } if (!m.x && this.t - m.go > 0.62) { m.x = 1; const x = (a.body.cx + b.body.cx) / 2, y = Math.min(a.body.top(), b.body.top()); a.sfx('pop'); a.sfx('ok', 0.6); for (let i = 0; i < 14; i++) { const q = r() * 6.3, v = 120 + r() * 260; a.emit('star', 0, 0, { x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, g: 400, r: 0.1 + r() * 0.07, life: 0.9, vr: 4 }); } } if (this.t - m.go > 2.2) this.end(true); }
  }
  end(ok) { for (const s of [this.host, this.bud.s]) { s.duo = null; s.extra = null; s.gaze = null; s.nextIdle = s.t + 3; if (!ok && s.act) s.endAct(); } this.bud.duo = null; this.done = true; }
}
// Etwas fliegt von einem Schleim zum anderen und wird dort ausgepackt
export class Toss {
  constructor(from, to, item) { this.f = from; this.o = to; this.i = item; this.t = 0; this.p0 = [from.body.cx, from.body.top()]; from.sfx('whoosh'); if (!from.act?.def.keep) from.play('wave'); }
  update(dt) {
    this.t += dt; const T = 0.95, f = Math.min(1, this.t / T), b = this.o.body, x = this.p0[0] + (b.cx - this.p0[0]) * f, y = this.p0[1] + (b.top() - this.p0[1]) * f - Math.sin(f * Math.PI) * Math.max(90, b.R * 2.4), k = this.i.startsWith('hat:') ? 'gift' : this.i, s = f < 0.5 ? this.f : this.o; (s === this.f ? this.o : this.f).toss = null; s.toss = { k, x, y, rot: this.t * 5, s: 1.1 };
    if (f < 1) return; s.toss = null; this.done = true; const o = this.o; if (o.sleeping) o.wake(true); if (['cookie', 'cake', 'candy'].includes(k)) return o.play('eat', { food: k }); if (k === 'snowball') { o.sfx('splat'); o.body.poke(b.cx, b.top(), 520); for (let i = 0; i < 16; i++) o.emit('flake', 0, -0.9, { vx: (Math.random() - 0.5) * 520, vy: -Math.random() * 380, g: 900, r: 0.09, life: 1 }); return o.play('surprise'); } if (k === 'gift') return o.play('present', { hat: this.i.startsWith('hat:') }); o.play('love');
  }
}
