// Verhalten des Schleims: Gefühle, Bewegungen, Leerlauf-Animationen, Reaktionen.
import { SoftBody, World, N, clamp, lerp } from './sim.js';
import { ACTS, IDLE, LOCK, SEASON } from './acts.js';
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];

export class Slime {
  constructor(cfg, out = {}) {
    this.cfg = cfg; this.out = out; this.world = new World(); this.t = 0;
    this.body = new SoftBody(300, 300, cfg.size, cfg.shape); this.fx = []; this.minis = []; this.props = [];
    this.face = { open: 1, eye: 'normal', mouth: 'smile', mOpen: 0, lx: 0, ly: 0, blush: 0.5, brow: 0, tear: false };
    this.arms = [{ a: 0, e: 0 }, { a: 0, e: 0 }]; this.bub = Array.from({ length: 5 }, (_, i) => ({ x: Math.sin(i * 2.3) * 0.6, y: rnd(-0.2, 0.7), vx: 0, vy: 0, r: 0.035 + (i % 3) * 0.022, s: rnd(0.7, 1.4) }));
    this.cursor = { x: 0, y: 0, vx: 0, vy: 0, moved: -9 }; this.nextBlink = 2; this.blink = 0; this.nextIdle = 3; this.act = null; this.queue = []; this.goal = null; this.recent = [];
    this.voice = null; this.talk = 0; this.level = 0; this.music = false; this.beat = 0; this.sleeping = false; this.stay = false; this.follow = false; this.userIdle = 0;
    this.jump = null; this.air = 0; this.dizzy = 0; this.pet = 0; this.annoy = 0; this.sink = 0; this.hatTilt = 0; this.hatV = 0; this.joy = 0; this.shake = 0; this.landT = 9; this.stick = 0;
    this.apply(cfg);
  }
  apply(cfg) {
    const o = this.cfg; this.cfg = cfg; const b = this.body;
    if (b.R !== cfg.size || b.kind !== cfg.shape) b.setShape(cfg.size, cfg.shape);
    b.p.gravity = 2400 * cfg.gravity; b.p.wobble = cfg.wobble; b.p.bounce = cfg.bounce; b.p.friction = lerp(3, 18, cfg.friction);
    if (!cfg.windowWalk) this.world.platforms = []; void o;
  }
  // Verstecken: an eine zufällige Stelle hüpfen und ganz im Boden versinken, bis man ihn ruft
  hide() { if (this.hiding) return; if (this.act) this.endAct(); this.sleeping = false; this.stay = this.follow = false; this.hiding = 'go'; this.hideAt = this.t; const d = pick(this.cfg.multiMonitor ? this.allowed() : [this.display()]), m = this.body.R * 2; this.goTo(rnd(d.x + m, d.r - m), d.floor, { fast: true }); }
  // Suchspiel: irgendwo so weit versinken, dass nur noch der Kopf herausschaut
  seek() { if (this.act) this.endAct(); this.sleeping = this.stay = this.follow = false; this.goal = this.jump = null; const b = this.body, l = this.allowed(), d = pick(l); let x = b.cx; for (let k = 0; k < 9 && Math.abs(x - b.cx) < 380; k++) x = rnd(d.x + b.R * 1.6, d.r - b.R * 1.6); b.place(x, d.floor - b.R * 0.9); this.hiding = 'seek'; this.sink = 1.8; this.deep = 0.62; this.seekAt = this.t; this.hint = this.t + 6; }
  show() { if (!this.hiding) return false; this.hiding = null; this.goal = null; this.act = null; this.nextIdle = this.t + 6; this.outT = 0.3; this.sfx('pop', 0.9); return true; }
  sfx(n, v = 1) { this.out.sfx?.(n, v); }
  setDisplays(list) {
    this.world.setDisplays(list); const b = this.body;
    if (!this.placed && list.length) { this.placed = true; const d = this.homeDisplay(); b.place(d.x + d.w * 0.72, d.y + d.h * 0.2); }
    else if (!this.world.at(b.cx, b.cy)) { const d = this.world.nearest(b.cx, b.cy); if (d) b.place(clamp(b.cx, d.x + 100, d.r - 100), d.floor - b.R * 2); }
  }
  allowed() { const a = this.world.displays.filter((d) => !(this.cfg.blockedDisplays || []).includes(d.key)); return a.length ? a : this.world.displays; }
  homeDisplay() { const a = this.allowed(); return a.find((d) => d.primary) || a[0]; }
  display() { return this.world.at(this.body.cx, this.body.cy) || this.world.nearest(this.body.cx, this.body.cy); }
  setWindows(list) {
    if (!this.cfg.windowWalk) { this.world.platforms = []; return; }
    const id = this.body.groundId, old = this.world.setWindows(list).get(id);
    if (old && !this.body.grab) { // mit dem Fenster mitfahren
      const now = this.world.platforms.filter((p) => p.id === id).sort((a, b) => Math.abs((a.a + a.b) / 2 - this.body.cx) - Math.abs((b.a + b.b) / 2 - this.body.cx))[0];
      if (now) { const dx = now.wx - old.wx, dy = now.y - old.y; if ((dx || dy) && Math.abs(dx) < 900 && Math.abs(dy) < 900 && this.world.at(this.body.cx + dx, this.body.cy + dy)) { this.body.shift(dx, dy); this.body.impulse(clamp(-dx * 5, -260, 260), 0); this.body.poke(this.body.cx, this.body.top(), 40); this.ride = this.t; } }
    }
  }
  setCursor(x, y) {
    const c = this.cursor, dt = Math.max(0.004, this.t - (c.t || 0)); if (x !== c.x || y !== c.y) c.moved = this.t;
    c.vx = lerp(c.vx, (x - c.x) / dt, 0.4); c.vy = lerp(c.vy, (y - c.y) / dt, 0.4); const px = c.x; c.x = x; c.y = y; c.t = this.t;
    if (this.body.grab) { this.body.grab.x = x; this.body.grab.y = y; const s = Math.sign(x - px); if (s && s !== this.lastS) { this.lastS = s; if (Math.abs(c.vx) > 900) this.shake += 1; } }
    else if (this.body.contains(x, y)) { const sp = Math.hypot(c.vx, c.vy); if (sp > 40 && sp < 2600) { this.pet += dt * 1.1; this.body.poke(x, y, clamp(sp * 0.012, 0, 16)); } }
  }

  // ---- Maus ----
  down() {
    if (this.hiding === 'seek') { const s = this.t - this.seekAt; this.show(); return this.out.found?.(s); }
    if (this.hiding) { this.hiding = null; this.sink = 0; }
    this.body.startGrab(this.cursor.x, this.cursor.y); this.downAt = [this.t, this.cursor.x, this.cursor.y]; this.goal = null; this.jump = null; this.sink = 0; this.shake = 0;
    if (this.act && !this.act.def.keep) this.endAct(); if (this.sleeping) this.wake(true);
  }
  up() {
    const b = this.body; if (!b.grab) return; b.grab = null; const [t, x, y] = this.downAt, c = this.cursor;
    if (this.t - t < 0.3 && Math.hypot(c.x - x, c.y - y) < 8) return this.poked();
    if (this.shake > 7) { this.dizzy = 3.2; this.sfx('dizzy'); }
    const sp = Math.hypot(b.cvx, b.cvy); if (sp > 900) { b.spin(clamp(b.cvx / 260, -9, 9)); this.sfx('whee', clamp(sp / 3000, 0.3, 1)); this.thrown = this.t; }
  }
  poked() {
    const b = this.body, c = this.cursor; b.poke(c.x, c.y, 620); this.annoy += 1; this.sfx('squeak');
    if (this.annoy > 7) { this.play('angry'); this.annoy = 2; }
    else if (this.act?.def.keep) return;
    else this.play(pick(['giggle', 'giggle', 'hop', 'surprise']));
  }

  // ---- Aktionen ----
  play(name, opt = {}) {
    if (name === 'random') name = pick(IDLE.map((i) => i[0]));
    const def = ACTS[name]; if (!def) return; if (this.hiding) { if (name !== 'alarm') return; this.show(); } if (this.act) this.endAct();
    this.sink = 0; this.act = { name, def, t: 0, dur: opt.dur || def.dur, o: opt, m: {} }; if (!def.move) this.goal = null; if (this.sleeping && name !== 'sleep') this.wake(); def.start?.(this, this.act.m, opt);
  }
  endAct() { const a = this.act; this.act = null; a.def.end?.(this, a.m); this.body.tx = this.body.ty = 1; this.sink = 0; this.nextIdle = this.t + this.pause(); }
  pause() { return rnd(3, 9) / clamp(this.cfg.activity * 2, 0.15, 2); }
  sleep() { if (this.sleeping || this.hiding) return; if (this.act) this.endAct(); this.sleeping = true; this.goal = null; this.sfx('yawn'); }
  wake(startled) { if (!this.sleeping) return; this.sleeping = false; this.userIdle = 0; if (startled) this.emit('text', 0, -1.5, { s: '!', r: 0.24, col: '#ff5c6e', vy: -40 }); this.nextIdle = this.t + 2; if (!startled) this.play('stretch'); }
  setVoice(v) { if (v === this.voice) return; this.voice = v; if (v) { if (this.sleeping) this.wake(true); if (this.act && !this.act.def.keep) this.endAct(); this.goal = null; if (v === 'listen') { this.body.poke(this.body.cx, this.body.bottom(), 160); } } }

  hop(vx, vy, o = {}) { if (this.jump || (!this.body.ground && !o.force)) return; this.jump = { t: 0, vx, vy, spin: o.spin || 0, c: o.c ?? clamp(vy / 9000 + 0.09, 0.1, 0.34), big: vy > 1300 }; }
  goTo(x, y, o = {}) { this.goal = { x, y, id: o.id, then: o.then, fast: o.fast, tries: 0, t: this.t, loop: o.loop }; }
  goDisplay(dir) {
    const l = this.allowed(), d = this.display(); if (l.length < 2) return false;
    const s = [...l].sort((a, b) => a.x - b.x || a.y - b.y); let i = s.indexOf(d); i = typeof dir === 'number' && dir ? clamp(i + dir, 0, s.length - 1) : (i + 1) % s.length;
    const n = s[i]; if (n === d) return false; this.goTo(rnd(n.x + n.w * 0.25, n.x + n.w * 0.75), n.floor); return true;
  }
  goWindow() {
    const b = this.body, ok = this.allowed().map((d) => d.id), L = this.world.platforms.filter((p) => p.b - p.a > b.R * 3 && ok.includes(this.world.at((p.a + p.b) / 2, p.y)?.id) && !(p.id === b.groundId));
    if (!L.length) return false; const p = pick(L), m = b.R * 1.3; this.goTo(rnd(p.a + m, p.b - m), p.y, { id: p.id }); return true;
  }
  path() {
    const g = this.goal, b = this.body, G = b.p.gravity, w = this.world, foot = b.bottom(); if (!b.ground || this.jump || this.t < (this.hopWait || 0)) return;
    if (g.id !== undefined) { const p = w.platforms.find((q) => q.id === g.id && g.x > q.a - 60 && g.x < q.b + 60); if (!p) { this.goal = null; return; } g.y = p.y; }
    const dx = g.x - b.cx, dy = foot - g.y; // dy>0: Ziel liegt höher
    if (Math.abs(dx) < Math.max(30, b.R * 0.6) && Math.abs(dy) < 34) { const th = g.then; if (!g.loop) { this.goal = null; this.nextIdle = this.t + rnd(0.6, 2.5); } th?.(); return; }
    if (this.t - g.t > 40 || g.tries++ > 34) { this.goal = null; return; }
    let tx = g.x, ty = g.y; const d = this.display(), e = w.at(g.x, g.y - 4) || w.nearest(g.x, g.y);
    if (e && d && e !== d) {
      const side = e.x >= d.r - 4 ? 1 : e.r <= d.x + 4 ? -1 : 0;
      if (side) {
        const edge = side > 0 ? d.r : d.x, up = foot - Math.min(e.floor, e.b);
        if (up > 20) { const A = edge - side * (b.R * 2.1 + 40); if (Math.abs(b.cx - A) > 45) { tx = A; ty = foot; } else { tx = edge + side * (b.R * 2 + 60); ty = e.floor; } }
        else { tx = Math.abs(edge - b.cx) > 260 ? edge : edge + side * 200; ty = foot; }
      } else if (e.y >= d.b - 4) { if (b.groundId === 'floor') { w.dropId = 'floor'; w.dropUntil = this.t + 0.7; } else { w.dropId = b.groundId; w.dropUntil = this.t + 0.5; } this.hopWait = this.t + 0.8; return; }
      else ty = e.floor;
    } else if (dy < -40 && b.groundId && b.groundId !== 'floor' && Math.abs(dx) < 90) { w.dropId = b.groundId; w.dropUntil = this.t + 0.45; this.hopWait = this.t + 0.7; return; }
    let ddx = tx - b.cx, up = Math.max(0, foot - ty); const maxStep = (up > 60 ? 380 : 210) * (g.fast ? 1.5 : 1);
    if (Math.abs(ddx) > maxStep) { if (up > 60) { up = 0; ty = foot; } ddx = Math.sign(ddx) * Math.min(Math.abs(ddx), (g.fast ? 300 : 190) + rnd(-20, 20)); }
    const H = up + 34 + Math.min(70, Math.abs(ddx) * 0.24) * this.cfg.jump + (up > 60 ? b.R * 0.9 : 0), vy = Math.sqrt(2 * G * H), T = vy / G + Math.sqrt((2 * Math.max(1, H - (foot - ty))) / G);
    this.hop(ddx / T, vy, { spin: up > 200 && Math.random() < 0.5 ? Math.sign(ddx) : 0 }); this.hopWait = this.t + (g.fast ? 0.12 : rnd(0.16, 0.42)) + (up > 60 ? 0.4 : 0) + T;
  }

  emit(k, u, v, o = {}) {
    if (this.fx.length > 90) return; const b = this.body, R = b.R, s = Math.max(0.6, R / 52);
    this.fx.push({ k, x: o.x ?? b.cx + u * R, y: o.y ?? b.cy + v * R, vx: (o.vx || 0) * s, vy: (o.vy || 0) * s, g: o.g || 0, drag: o.drag || 0, sway: o.sway || 0, r: o.r ?? 0.12, life: o.life || 1.4, age: 0, col: o.col, s: o.s, rot: o.rot ?? rnd(-0.5, 0.5), vr: o.vr || 0, back: o.back, flat: o.flat, floor: o.floor });
  }
  burst(k, n, o = {}) { for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0), v = rnd(120, 340) * (o.v || 1); this.emit(k, rnd(-0.4, 0.4), rnd(-0.8, -0.2), { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? 500, r: rnd(0.07, 0.15) * (o.r || 1), life: rnd(0.8, 1.6), vr: rnd(-5, 5), col: o.cols ? pick(o.cols) : o.col, rot: rnd(0, 6) }); } }
  prop(k, u, v, o = {}) { this.props.push({ k, u, v, ...o }); }

  idle() {
    if (this.remote || this.duo) { this.nextIdle = this.t + 2; return; } const c = this.cfg, b = this.body; this.nextIdle = this.t + this.pause();
    if (!b.ground) return; if (this.follow) return;
    if (c.sleepAfter && this.userIdle > c.sleepAfter * 60 && !this.music) return this.sleep();
    const move = c.autoMove && !this.stay, r = Math.random(), p = move ? c.activity : 0;
    if (this.music && c.danceMusic && r < 0.5) return this.play('dance', { dur: rnd(7, 14) });
    if (r < 0.22 + 0.2 * p && move) {
      const q = Math.random(); if (q < 0.2 && c.multiMonitor && this.goDisplay()) return; if (q < 0.55 && c.windowWalk && this.goWindow()) return;
      if (q < 0.65 && c.chaseCursor && this.t - this.cursor.moved < 6 && this.world.at(this.cursor.x, this.cursor.y) === this.display()) return this.play('chase');
      const d = this.display(), pl = this.world.platforms.find((q) => q.id === b.groundId && b.cx > q.a && b.cx < q.b);
      if (pl && Math.random() < 0.7) return this.goTo(rnd(pl.a + b.R, Math.max(pl.a + b.R + 1, pl.b - b.R)), pl.y, { id: pl.id });
      return this.goTo(clamp(b.cx + rnd(-700, 700), d.x + b.R * 1.6, d.r - b.R * 1.6), d.floor);
    }
    const L = IDLE.filter(([n]) => !this.recent.includes(n) && !(c.idleOff || []).includes(n) && (move || !ACTS[n].move) && (LOCK[n] || 0) <= (c.level || 1) && (!SEASON[n] || SEASON[n] === c.season)); if (!L.length) return;
    let s = L.reduce((a, x) => a + x[1], 0) * Math.random(); const n = (L.find((x) => (s -= x[1]) <= 0) || L[0])[0];
    this.recent.push(n); if (this.recent.length > 7) this.recent.shift(); this.play(n);
  }

  update(dt) {
    dt = Math.min(dt, 0.05); this.t += dt; const t = this.t, b = this.body, c = this.cfg, w = this.world; if (!w.displays.length) return;
    const F = this.F = { open: 1, eye: 'normal', mouth: 'smile', mOpen: 0, lx: 0, ly: 0, blush: 0.45, brow: 0, tear: false }; this.props = []; this.armT = [{ a: 0.5, e: 0 }, { a: 0.5, e: 0 }];
    if (w.dropId && t > w.dropUntil) w.dropId = null;
    b.upright = b.grab ? 0.15 : this.jump?.go && this.jump.spin ? 0 : b.ground ? 1 : 0.3;
    // Blick: Maus, sonst umherschweifen
    const dx = this.cursor.x - b.cx, dy = this.cursor.y - b.cy, dist = Math.hypot(dx, dy);
    if (t - this.cursor.moved < 3 && dist < 900 && c.lookCursor) { F.lx = clamp(dx / 260, -1, 1); F.ly = clamp(dy / 260, -1, 1); }
    else { F.lx = Math.sin(t * 0.43) * Math.sin(t * 0.17 + 2) * 0.7; F.ly = Math.sin(t * 0.31) * 0.25; }
    if (this.gaze) [F.lx, F.ly] = this.gaze;
    b.tx = 1 + Math.sin(t * 2.1) * 0.014; b.ty = 1 - Math.sin(t * 2.1) * 0.022; // Atmen

    if (this.extra) this.props.push(...this.extra); if (this.toss) this.props.push(this.toss);
    if (c.season && !this.remote && !this.sleeping && this.act?.name !== 'present' && t % 190 < 24 && t > (this.sea || 0)) { this.sea = t + (c.season === 'xmas' ? 0.55 : 3.2); if (c.season === 'xmas') this.emit('flake', rnd(-2.6, 2.6), -3.4, { vy: rnd(34, 60), r: rnd(0.045, 0.1), life: 4.6, sway: 26, back: Math.random() < 0.5 }); else if (c.season === 'halloween' && Math.random() < 0.4) this.emit('text', rnd(-1.6, 1.6), rnd(-1.8, -0.6), { s: pick(['👻', '🦇', '🎃']), r: 0.15, vy: -26, vx: rnd(-20, 20), life: 2.6, sway: 24, rot: 0 }); }
    if (this.userIdle < 5 && this.sleeping && c.sleepAfter && !this.forced) { this.wake(); }
    if (b.grab) {
      const sp = Math.hypot(this.cursor.vx, this.cursor.vy); F.eye = this.shake > 6 ? 'dizzy' : sp > 1100 ? 'squint' : 'wide'; F.mouth = 'o'; F.mOpen = sp > 700 ? 0.8 : 0.4; F.lx = F.ly = 0; this.armT = [{ a: -0.9 + Math.sin(t * 14) * 0.4, e: 1 }, { a: -0.9 - Math.sin(t * 14) * 0.4, e: 1 }]; this.shake = Math.max(0, this.shake - dt * 1.5);
    } else if (this.hiding) {
      if (this.hiding === 'go') { if (this.goal && t - this.hideAt < 12) { this.path(); F.eye = 'squint'; F.mouth = 'cat'; } else if (b.ground) { this.goal = null; this.hiding = 'sink'; this.sfx('squeak', 0.4); } }
      else if (this.hiding === 'seek') { F.eye = 'wide'; F.lx = clamp(dx / 260, -1, 1); F.ly = -0.6; this.sink = lerp(this.sink, this.deep, 1 - Math.exp(-dt * 5)); if (t > this.hint) { this.hint = t + 6; this.sfx('giggle', 0.6); this.deep = Math.max(0.36, this.deep - 0.05); b.poke(b.cx, b.top(), 200); } }
      else if (this.hiding === 'sink') { F.eye = 'happy'; this.sink = Math.min(1.8, this.sink + dt * 1.9); if (this.sink >= 1.8) this.hiding = 'in'; }
    } else if (this.outT !== undefined) { this.outT -= dt; this.sink = Math.max(0, this.outT / 0.3) * 1.8; F.eye = 'happy'; F.mOpen = 0.7; if (this.outT <= 0) { this.sink = 0; this.outT = undefined; this.hop(0, 900, { force: true, c: 0.02 }); this.queue = []; this.burst('star', 7); this.play('joy'); } }
    else if (this.voice) this.voiceAnim(F, t);
    else if (this.sleeping) {
      F.open = 0; F.eye = 'closed'; F.mouth = 'o'; const q = Math.sin(t * 1.25); F.mOpen = 0.12 + 0.1 * q; F.lx = 0; F.ly = 0.5; b.tx = 1.09 + q * 0.025; b.ty = 0.86 - q * 0.045; this.prop('nightcap', 0, 0, { x: b.x[0], y: b.y[0] + b.R * 0.06, rot: b.th, u: undefined });
      if (t > (this.zz || 0)) { this.zz = t + 1.7; this.emit('text', 0.5, -0.8, { s: 'z', r: rnd(0.12, 0.22), vx: 22, vy: -42, life: 2.6, sway: 24 }); if (Math.random() < 0.25) this.sfx('snore', 0.4); }
    } else if (this.act) {
      const a = this.act; a.t += dt; const f = a.t / a.dur; a.def.run(this, a.t, f, F, a.m, dt); if (this.act === a && a.t >= a.dur) { this.endAct(); if (this.queue.length) this.play(...this.queue.shift()); }
    } else if (this.goal) { this.path(); if (this.goal) { F.lx = clamp((this.goal.x - b.cx) / 80, -1, 1); F.ly = this.goal.y < b.bottom() - 80 ? -0.8 : 0; } }
    else if (this.follow) { const d = w.at(this.cursor.x, this.cursor.y); if (d && Math.abs(dx) > 130 && b.ground) this.goTo(this.cursor.x - Math.sign(dx) * 90, w.floorBelow(this.cursor.x, Math.min(this.cursor.y, d.floor)), { fast: true }); }
    else if (t > this.nextIdle) this.idle();

    // Sprung: ausholen, abspringen, strecken, landen
    if (this.jump) {
      const j = this.jump; j.t += dt;
      if (!j.go) { const q = clamp(j.t / j.c, 0, 1); b.tx = 1 + 0.26 * q; b.ty = 1 - 0.36 * q; F.ly = 0.4; if (j.t >= j.c) { j.go = true; j.t = 0; b.impulse(j.vx, -j.vy, true); if (j.spin) b.spin((j.spin * Math.PI * 2) / ((2 * j.vy) / b.p.gravity)); this.sfx('hop', j.big ? 1 : 0.55); if (j.big) for (let i = 0; i < 4; i++) this.emit('puff', rnd(-0.8, 0.8), 0.7, { vx: rnd(-90, 90), vy: -20, r: 0.16, life: 0.5, back: true }); } }
      else { if (b.cvy < -80) { b.tx = 0.87; b.ty = 1.17; } else { b.tx = 1.04; b.ty = 0.97; } if (!F.eyeSet && this.voice === null && !this.act) { F.mouth = 'smile'; F.mOpen = j.big ? 0.6 : 0.25; } if ((b.ground > 2 && j.t > 0.12) || j.t > 3.5) this.jump = null; }
    }
    if (this.thrown && !b.grab && !b.ground && !this.voice) { F.eye = 'wide'; F.mouth = 'o'; F.mOpen = 0.9; this.armT = [{ a: -1 + Math.sin(t * 20) * 0.5, e: 1 }, { a: -1 - Math.sin(t * 20) * 0.5, e: 1 }]; }
    if (this.dizzy > 0) { this.dizzy -= dt; F.eye = 'dizzy'; F.mouth = 'wavy'; F.mOpen = 0; b.tx += Math.sin(t * 5) * 0.05; if (t > (this.dz || 0)) { this.dz = t + 0.35; this.emit('star', Math.sin(t * 4) * 0.8, -1.05, { r: 0.1, life: 0.7, vy: -15 }); } }

    // Streicheln
    this.pet = Math.max(0, this.pet - dt * 0.45); this.annoy = Math.max(0, this.annoy - dt * 0.35);
    if (this.pet > 0.7 && !b.grab && !this.voice) { this.pet = Math.min(this.pet, 1.8); F.eye = 'happy'; F.blush = 1; F.mouth = 'cat'; F.mOpen = 0; if (this.sleeping) F.eye = 'closed'; if (t > (this.ht || 0)) { this.ht = t + 0.45; this.emit('heart', rnd(-0.7, 0.7), -0.9, { vy: -70, r: rnd(0.1, 0.17), life: 1.3, sway: 30 }); this.sfx('purr', 0.5); } }
    if (this.talk > 0) { this.talk -= dt; F.mOpen = 0.2 + 0.55 * Math.abs(Math.sin(t * 13) * Math.sin(t * 7.3 + 1)); if (F.mouth === 'cat' || F.mouth === 'flat') F.mouth = 'smile'; b.ty += Math.sin(t * 13) * 0.018; }

    // Blinzeln
    if (t > this.nextBlink) { this.blink = 0.15; this.nextBlink = t + (Math.random() < 0.15 ? 0.3 : rnd(1.8, 5.5)); }
    if (this.blink > 0) { this.blink -= dt; F.open *= 0.02; }

    const imp = b.update(dt, w); this.impact(imp, F);
    b.gscale = this.stick > 0 ? 0.08 : ACTS[this.act?.name]?.glide && b.cvy > 0 ? 0.12 : 1; if (this.stick > 0) { this.stick -= dt; if (t > (this.gt || 0)) { this.gt = t + 0.2; this.emit('goo', b.wall * 0.9 || 0, 0.5, { g: 300, r: 0.05, life: 0.8 }); } }

    const f = this.face, k = 1 - Math.exp(-dt * 14); for (const q of ['lx', 'ly', 'blush', 'brow', 'mOpen']) f[q] = lerp(f[q], F[q], q === 'mOpen' ? 1 - Math.exp(-dt * 26) : k); f.open = lerp(f.open, F.open, 1 - Math.exp(-dt * 38)); f.eye = F.eye; f.mouth = F.mouth; f.tear = F.tear;
    for (const s of [0, 1]) { this.arms[s].a = lerp(this.arms[s].a, this.armT[s].a, 1 - Math.exp(-dt * 20)); this.arms[s].e = lerp(this.arms[s].e, this.armT[s].e, 1 - Math.exp(-dt * 13)); }
    this.hatV += (-this.hatTilt * 190 - this.hatV * 9 - (b.cvx - (this.pvx || 0)) * 0.012 / Math.max(dt, 0.004) * 0.18) * dt; this.pvx = b.cvx; this.hatTilt = clamp(this.hatTilt + this.hatV * dt, -0.6, 0.6);
    const ax = clamp((b.cvx - (this.bvx || 0)) * 0.006, -1.2, 1.2), ay = clamp((b.cvy - (this.bvy || 0)) * 0.006, -1.2, 1.2); this.bvx = b.cvx; this.bvy = b.cvy;
    for (const q of this.bub) { q.vx += -ax * 1.6 - q.vx * dt * 2 + Math.sin(t * q.s + q.r * 99) * dt * 0.12; q.vy += -ay * 1.6 - q.vy * dt * 2 - 0.09 * q.s * dt; q.x += q.vx * dt; q.y += q.vy * dt; const m = Math.hypot(q.x, q.y); if (m > 0.86) { q.x *= 0.86 / m; q.y *= 0.86 / m; q.vx *= -0.4; q.vy *= -0.4; if (q.y < -0.62 && Math.random() < dt * 0.35) { q.y = 0.78; q.x = rnd(-0.35, 0.35); q.vy = 0; } } }
    for (const q of this.fx) { q.age += dt; q.vy += q.g * dt; if (q.drag) { q.vx *= 1 - q.drag * dt; q.vy *= 1 - q.drag * dt; } q.x += q.vx * dt + Math.sin(q.age * 4 + q.rot * 9) * q.sway * dt; q.y += q.vy * dt; q.rot += q.vr * dt; if (q.floor && q.y > q.floor && q.vy > 0) { q.y = q.floor; q.vy = q.vx = q.g = 0; q.flat = true; } }
    this.fx = this.fx.filter((q) => q.age < q.life);
  }
  impact(v, F) {
    const b = this.body, t = this.t; if (b.ground) { if (this.air > 0.12 && v > 180) {
      const s = clamp(v / 2600, 0, 1); this.sfx(s > 0.45 ? 'splat' : 'land', 0.25 + s * 0.8); if (this.thrown) { if (v > 2300) this.dizzy = 2.4; this.thrown = 0; }
      const n = Math.round(s * 11), fl = b.bottom(); if (this.cfg.goo) for (let i = 0; i < n; i++) { const d = Math.random() < 0.5 ? -1 : 1; this.emit('goo', d * rnd(0.6, 1.1), 0.5, { vx: d * rnd(60, 330) * (0.4 + s), vy: -rnd(120, 420) * (0.4 + s), g: 1300, r: rnd(0.03, 0.09), life: rnd(0.7, 1.4), floor: fl }); }
      if (s > 0.3) this.emit('ringfx', 0, 0, { x: b.cx, y: fl, r: 1.2, life: 0.4, flat: true, back: true }); if (this.cfg.nudgeWindows && b.groundId && b.groundId !== 'floor' && v > 500) this.out.nudge?.(b.groundId, Math.round(clamp(s * 13, 3, 12)));
    } this.air = 0; } else { this.air += 1 / 60; if (v > 1100 && b.wall && !b.grab) { this.stick = 0.9; b.impulse(-b.cvx * 0.9, 0); this.sfx('splat', 0.7); this.dizzy = Math.max(this.dizzy, 1); } }
    if (v > 900 && b.ground) F.eye = 'squint'; void t;
  }
  voiceAnim(F, t) {
    const b = this.body, v = this.voice; F.lx = F.ly = 0;
    if (v === 'listen') { F.eye = 'wide'; F.mouth = this.level > 0.12 ? 'o' : 'cat'; F.mOpen = 0; F.ly = -0.25; b.ty = 1.07 + this.level * 0.12; b.tx = 0.97 - this.level * 0.04; this.prop('waves', 0, 0); this.prop('mic', 0, -1.75, { rot: Math.sin(t * 2) * 0.1 }); this.armT[1] = { a: -1.05, e: 0.9 }; }
    else { F.lx = Math.sin(t * 1.4) * 0.8; F.ly = -0.9; F.mouth = 'flat'; this.armT[1] = { a: -0.7, e: 0.7 }; this.prop('dots', 0, -1.6); }
  }

  gone() { return this.hiding === 'in'; }
  hit(x, y) { if (this.hiding === 'seek') { const f = this.world.floorBelow(this.body.cx, this.body.cy); return y < f + 2 && this.body.contains(x, y - this.sink * this.body.R * 1.9, 14); } return !this.gone() && this.body.contains(x, y, 5); }
  snapshot() {
    const b = this.body, p = new Array(N * 2), off = this.sink * b.R * 1.9; const sm = (v, i) => (v[(i + N - 1) % N] + v[i] * 4 + v[(i + 1) % N]) / 6; for (let i = 0; i < N; i++) { p[i * 2] = +sm(b.x, i).toFixed(2); p[i * 2 + 1] = +(sm(b.y, i) + off).toFixed(2); }
    const c = this.cfg, floor = this.world.floorBelow(b.cx, b.bottom() - 6);
    return { p, cx: b.cx, cy: b.cy + off, th: b.th, R: b.R, t: this.t, face: { ...this.face }, arms: this.arms.map((a) => ({ ...a })), hidden: this.gone(), props: this.gone() ? [] : this.props.map((q) => (q.y !== undefined && off ? { ...q, y: q.y + off } : q)), fx: this.gone() ? [] : this.fx, minis: this.minis, bub: this.bub.map((q) => [q.x, q.y, q.r]), hatTilt: this.hatTilt, floor, clipY: this.sink > 0.01 ? floor : 0,
      look: { skin: c.skin, color: c.color, hat: this.sleeping ? 'none' : this.act?.def.hat || c.hat, opacity: c.opacity, glow: c.glow && !this.gone(), shape: c.shape, shadow: c.shadow } };
  }
  // Spart Strom, wenn sich kaum etwas bewegt
  calm() { return !this.act && !this.extra && !this.toss && !this.goal && !this.jump && !this.body.grab && !this.voice && !this.fx.length && this.body.ground > 2 && Math.hypot(this.body.cvx, this.body.cvy) < 5 && this.talk <= 0 && this.t - this.cursor.moved > 1; }
}
