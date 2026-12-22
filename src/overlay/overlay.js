import { Slime } from './slime.js'; import { draw } from './draw.js';
const $ = (i) => document.getElementById(i), cv = $('c'), g = cv.getContext('2d'), bub = $('bubble');
let me = null, leader = false, slime = null, cfg = null, visible = true, bubble = null, last = 0, drawn = 0, bid = 0, shownId = 0, lastRect = '', sent = false, onScreen = false, st = '';

// Zeichnet nur einen kleinen Ausschnitt rund um den Schleim, nicht den ganzen Bildschirm.
function render(S, B) {
  const size = Math.ceil(Math.max(560, S.R * 11)), dpr = devicePixelRatio, px = Math.round(size * dpr), ox = Math.round(S.cx - size / 2), oy = Math.round(S.cy - size * 0.58);
  const vis = ox < me.x + me.w && ox + size > me.x && oy < me.y + me.h && oy + size > me.y;
  if (!vis) { if (onScreen) { onScreen = false; cv.style.display = 'none'; } } else {
    if (!onScreen) { onScreen = true; cv.style.display = 'block'; } if (cv.width !== px) { cv.width = cv.height = px; cv.style.width = cv.style.height = size + 'px'; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size); g.translate(-ox, -oy); draw(g, S); cv.style.transform = `translate3d(${ox - me.x}px,${oy - me.y}px,0)`;
  }
  const mine = B && S.cx >= me.x && S.cx < me.x + me.w && S.cy >= me.y - 300 && S.cy < me.y + me.h;
  if (mine) {
    if (shownId !== B.id) { shownId = B.id; $('text').textContent = B.text; const b = $('btns'); b.replaceChildren(...(B.buttons || []).map((t, i) => { const e = document.createElement('button'); e.textContent = t; e.onclick = (ev) => { ev.stopPropagation(); api.send('answer', i === 0); }; return e; })); b.className = B.buttons ? 'on' : ''; bub.className = ''; void bub.offsetWidth; bub.className = 'on' + (B.heard ? ' heard' : ''); }
    const w = bub.offsetWidth, h = bub.offsetHeight, top = Math.min(...S.p.filter((_, i) => i % 2)) - S.R * (S.look.hat && S.look.hat !== 'none' ? 0.72 : 0.3) - (B.lift || 0), x = Math.max(8, Math.min(me.w - w - 8, S.cx - me.x - w * 0.5)), y = Math.max(8, top - me.y - h - 14);
    bub.style.setProperty('--tx', Math.max(24, Math.min(w - 24, S.cx - me.x - x)) + 'px'); bub.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`; rect(B.buttons ? { x: x + me.x, y: y + me.y, w, h } : null);
  } else if (shownId) { shownId = 0; bub.className = 'off'; rect(null); setTimeout(() => { if (!shownId) bub.className = ''; }, 170); }
}
function rect(r) { const k = r ? `${r.x | 0},${r.y | 0},${r.w}` : ''; if (k !== lastRect) { lastRect = k; api.send('rect', r); } }
function setBubble(b) { bubble = b ? { ...b, id: ++bid, until: performance.now() + (b.ms || 4000) } : null; }

function loop(now) {
  requestAnimationFrame(loop); if (!leader || !slime || !visible) { last = now; return; }
  const fps = slime.calm() ? Math.min(30, cfg.fps) : slime.sleeping ? 30 : cfg.fps; if (now - drawn < 1000 / fps - 1.5) return; drawn = now;
  slime.update((now - last) / 1000 || 0.016); last = now; if (bubble && now > bubble.until) bubble = null;
  const S = slime.snapshot(); if (bubble) bubble.lift = slime.voice === 'listen' && !bubble.heard ? S.R * 0.75 : 0; render(S, bubble);
  const m = Math.max(560, S.R * 11) / 2, out = S.cx - m < me.x || S.cx + m > me.x + me.w || S.cy - m < me.y || S.cy + m > me.y + me.h; if (out || sent) api.send('frame', { S, bubble }); sent = out;
  const c = slime.cursor, h = slime.hit(c.x, c.y) || !!slime.body.grab; if (h !== slime._h) api.send('hover', (slime._h = h)); const q = `${slime.sleeping}${slime.stay}${slime.hiding}`; if (q !== st) { st = q; api.send('state', { sleeping: slime.sleeping, stay: slime.stay, hiding: !!slime.hiding }); }
}
requestAnimationFrame(loop);

api.on('init', (o) => {
  me = o.displays.find((d) => d.id === o.me); if (!me) return; cfg = o.cfg; leader = o.leader;
  if (leader) { if (!slime) slime = new Slime(cfg, { sfx: (n, v) => api.send('sfx', n, v), nudge: (h, a) => api.send('nudge', h, a) }); slime.setDisplays(o.displays); }
});
api.on('cfg', (c) => { cfg = c; slime?.apply(c); });
api.on('frame', (f) => { if (!leader && me) render(f.S, f.bubble); });
api.on('cursor', (x, y) => slime?.setCursor(x, y)); api.on('windows', (l) => slime?.setWindows(l)); api.on('visible', (v) => { visible = v; });
api.on('bubble', setBubble); api.on('heard', (t) => { if (cfg.bubbles) setBubble({ text: '„' + t + '“', ms: 2600, heard: true }); });
api.on('pointer', (k) => { if (!slime) return; if (k === 'down') slime.down(); else if (k === 'up') slime.up(); else if (slime.body.grab) slime.body.grab = null; });
api.on('cmd', (c, ...a) => {
  const s = slime; if (!s) return; const b = s.body; if (s.hiding && ['wake', 'come', 'follow', 'free', 'display', 'window', 'stay'].includes(c)) { s.show(); if (c === 'wake' || c === 'stay' || c === 'free') return; delete s.outT; s.sink = 0; }
  switch (c) {
    case 'play': if (a[0] === 'random') return s.play('random'); if (s.act?.def.keep && ['work', 'think', 'tilt'].includes(a[0]) && s.act.name === 'alarm') return; return s.play(a[0], a[1]);
    case 'stopact': return s.act && s.endAct(); case 'voice': return s.setVoice(a[0]); case 'talk': s.talk = a[0] ? 60 : 0; return; case 'level': s.level = a[0]; return;
    case 'music': s.music = a[0]; if (a[0] && cfg.danceMusic && !s.voice && !s.sleeping && !s.act) s.play('dance', { dur: 6 }); return; case 'peak': if (a[0] > (s.pk || 0) * 1.25 && a[0] > 0.05) s.beat = 1; s.pk = (s.pk || 0) * 0.94 + a[0] * 0.06; return;
    case 'idle': s.userIdle = a[0]; return; case 'sleep': s.forced = true; return s.sleep(); case 'wake': s.forced = false; return s.wake();
    case 'come': { s.stay = false; if (s.act) s.endAct(); if (s.sleeping) s.wake(true); const d = s.world.at(s.cursor.x, s.cursor.y) || s.display(); return s.goTo(Math.max(d.x + 90, Math.min(d.r - 90, s.cursor.x)), d.floor, { fast: true }); }
    case 'follow': s.stay = false; s.follow = a[0] === 'toggle' ? !s.follow : true; return; case 'stay': s.stay = true; s.follow = false; s.goal = null; return; case 'free': s.stay = s.follow = false; s.forced = false; return s.play('joy');
    case 'display': s.stay = false; if (s.act) s.endAct(); return s.goDisplay(a[0]) || s.play('tilt'); case 'window': s.stay = false; if (s.act) s.endAct(); return s.goWindow() || s.play('tilt');
    case 'hide': return s.hide(); case 'show': return s.show() || s.play('wave');
  }
});
// Maus
let dt = 0; cv.addEventListener('pointerdown', (e) => { if (e.button === 0) { cv.setPointerCapture(e.pointerId); cv.className = 'grab'; api.send('pointer', 'down'); } });
addEventListener('pointerup', (e) => { cv.className = ''; if (e.button === 0) { const n = performance.now(); api.send('pointer', 'up'); if (n - dt < 330) { api.send('pointer', 'dbl'); dt = 0; } else dt = n; } else if (e.button === 2) api.send('pointer', 'menu'); });
addEventListener('pointercancel', () => { cv.className = ''; api.send('pointer', 'up'); }); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }); addEventListener('drop', (e) => { e.preventDefault(); api.send('files', [...e.dataTransfer.files].map((f) => api.pathOf(f)).filter(Boolean)); });
window.__slime = () => slime; api.send('ready');
