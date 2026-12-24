import { Slime } from './slime.js'; import { draw } from './draw.js'; import { Buddy, Duo, Toss, host_cursor } from './buddy.js'; import { sky, skyAt, cloudBox } from './sky.js';
let me = null, leader = false, slime = null, cfg = null, visible = true, last = 0, drawn = 0, bid = 0, lastRect = '', sent = false, st = '', party = false, friends = [], duo = null, netT = 0, act = null, actK = 0; const buds = new Map(), bubbles = new Map(), views = new Map(); let tosses = [];
const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; p?.append(e); return e; };

// Eine Ansicht je Schleim: zeichnet nur einen kleinen Ausschnitt rund um ihn, nicht den ganzen Bildschirm.
class View {
  constructor(id) { this.id = id; this.own = id === ''; this.cv = el('canvas', 'c', document.body); this.g = this.cv.getContext('2d'); this.on = false; this.shown = 0; if (!this.own) { this.tag = el('div', 'tag', document.body); this.tagN = el('b', '', this.tag); this.tagS = el('span', '', this.tag); } const b = (this.bub = el('div', 'bubble', document.body)); this.txt = el('span', '', b); this.btns = el('div', 'btns', b); el('i', 'tail', b); if (!this.own) document.body.prepend(this.cv); }
  remove() { this.cv.remove(); this.bub.remove(); this.tag?.remove(); }
  render(S, B, L) {
    const size = Math.ceil(Math.max(560, S.R * 11)), dpr = devicePixelRatio, px = Math.round(size * dpr), ox = Math.round(S.cx - size / 2), oy = Math.round(S.cy - size * 0.58), { cv, g, bub } = this;
    const vis = ox < me.x + me.w && ox + size > me.x && oy < me.y + me.h && oy + size > me.y;
    if (!vis) { if (this.on) { this.on = false; cv.style.display = 'none'; } } else {
      if (!this.on) { this.on = true; cv.style.display = 'block'; } if (cv.width !== px) { cv.width = cv.height = px; cv.style.width = cv.style.height = size + 'px'; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size); g.translate(-ox, -oy); draw(g, S); cv.style.transform = `translate3d(${ox - me.x}px,${oy - me.y}px,0)`;
    }
    const here = S.cx >= me.x && S.cx < me.x + me.w && S.cy >= me.y - 300 && S.cy < me.y + me.h, mine = B && here;
    if (this.tag) { const v = here && L && !S.hidden; if (v) { const q = L.n + L.lv + L.st; if (q !== this.q) { this.q = q; this.tagN.textContent = L.n; this.tagN.dataset.lv = L.lv; this.tagS.textContent = L.st; } const y = (S.floor ?? S.cy + S.R) - me.y; this.tag.style.transform = `translate(-50%,0) translate(${(S.cx - me.x).toFixed(1)}px,${Math.min(me.h - 24, y + 5).toFixed(1)}px)`; } this.tag.classList.toggle('on', !!v); }
    if (mine) {
      if (this.shown !== B.id) { this.shown = B.id; this.txt.textContent = B.text; this.btns.replaceChildren(...(B.buttons || []).map((t, i) => { const e = el('button'); e.textContent = t; e.onclick = (ev) => { ev.stopPropagation(); api.send('answer', i); }; return e; })); this.btns.className = 'btns' + (B.buttons ? ' on' : '') + (B.buttons?.length > 2 ? ' many' : ''); bub.className = 'bubble'; void bub.offsetWidth; bub.className = 'bubble on' + (B.heard ? ' heard' : ''); }
      const w = bub.offsetWidth, h = bub.offsetHeight, hat = S.look.hat, top = Math.min(...S.p.filter((_, i) => i % 2)) - S.R * (hat && hat !== 'none' ? 0.72 : 0.3) - (B.lift || 0), x = Math.max(8, Math.min(me.w - w - 8, S.cx - me.x - w * 0.5)); let y = Math.max(8, top - me.y - h - 14);
      for (const q of boxes) if (x < q.x + q.w + 6 && x + w + 6 > q.x && y < q.y + q.h + 6 && y + h + 6 > q.y) y = Math.max(8, q.y - h - 16); boxes.push({ x, y, w, h });
      bub.style.setProperty('--tx', Math.max(24, Math.min(w - 24, S.cx - me.x - x)) + 'px'); bub.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`; if (this.own) rect(B.buttons ? { x: x + me.x, y: y + me.y, w, h } : null);
    } else if (this.shown) { this.shown = 0; bub.className = 'bubble off'; if (this.own) rect(null); setTimeout(() => { if (!this.shown) bub.className = 'bubble'; }, 170); }
  }
}
let boxes = [];
const rect = (r) => { const k = r ? `${r.x | 0},${r.y | 0},${r.w}` : ''; if (k !== lastRect) { lastRect = k; api.send('rect', r); } };
const view = (id) => views.get(id) || (views.set(id, new View(id)), views.get(id));
// list: [{id, S, bubble, label}], der eigene Schleim hat die leere Kennung
function render(list) {
  const o = list.find((q) => q.id === '')?.S, on = o && !o.hidden && o.cx >= me.x && o.cx < me.x + me.w && o.cy >= me.y - 300 && o.cy < me.y + me.h; skyAt(on ? { x: o.cx - me.x, y: o.cy - me.y, u: o.R, floor: (o.floor ?? o.cy + o.R) - me.y } : null);
  const c = cloudBox(); boxes = c ? [c] : []; for (const q of list) view(q.id).render(q.S, q.bubble, q.label); for (const [id, v] of views) if (!list.some((q) => q.id === id)) { if (id === '') continue; v.remove(); views.delete(id); } }
const setBubble = (id, b) => { b ? bubbles.set(id, { ...b, id: ++bid, until: performance.now() + (b.ms || 4000) }) : bubbles.delete(id); };

const out = { sfx: (n, v) => api.send('sfx', n, v), nudge: (h, a) => api.send('nudge', h, a), found: (s) => api.send('found', s) };
const all = () => [slime, ...[...buds.values()].map((b) => b.s)];
function syncBuds() {
  for (const [id, b] of buds) if (!friends.some((f) => f.id === id)) { if (b.duo) duo?.end(); b.s.burst('puff', 8); buds.delete(id); bubbles.delete(id); }
  for (const f of friends) { const b = buds.get(f.id); if (b) b.update(f, cfg); else if (slime?.world.displays.length) { const used = [...buds.values()].map((x) => x.slot); let k = 0; while (used.includes(k)) k++; buds.set(f.id, new Buddy(f, k, out, slime, cfg)); } }
}
// Eigene Lage und Aktion für die Freunde, höchstens viermal je Sekunde
function tell(now) {
  if (!party || now - netT < 250) return; netT = now; const s = slime, b = s.body, d = s.display(), q = s.allowed()[0]; if (s.act !== act) { act = s.act; if (act && act.def !== undefined && !s.duo) actK++; } if (!d) return; const a = s.act;
  api.send('me', { x: +Math.max(0, Math.min(1, (b.cx - d.x) / d.w)).toFixed(3), y: +Math.max(0, Math.min(1, (d.floor - b.bottom()) / d.h)).toFixed(2), a: a && !s.duo ? a.name : '', k: actK, d: a ? +a.dur.toFixed(1) : 0, f: a?.o.food || '', z: s.sleeping, h: !!s.hiding, g: !!b.grab }); void q;
}
function loop(now) {
  requestAnimationFrame(loop); if (!leader || !slime || !visible) { last = now; return; }
  const L = all(), fps = L.every((s) => s.calm()) && !tosses.length ? Math.min(30, cfg.fps) : L.every((s) => s.sleeping) ? 30 : cfg.fps; if (now - drawn < 1000 / fps - 1.5) return; drawn = now;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (duo) { duo.update(dt); if (duo?.done) duo = null; } tosses = tosses.filter((t) => (t.update(dt), !t.done)); for (const b of buds.values()) b.tick(slime, dt, cfg.partyPlace); for (const s of L) s.update(dt); tell(now);
  for (const [id, b] of bubbles) if (now > b.until) bubbles.delete(id);
  const S = slime.snapshot(), B = bubbles.get(''); if (B) B.lift = slime.voice === 'listen' && !B.heard ? S.R * 0.75 : 0; const list = [{ id: '', S, bubble: B }]; for (const b of buds.values()) list.push({ id: b.id, S: b.s.snapshot(), bubble: bubbles.get(b.id), label: b.label() }); render(list);
  const over = list.some(({ S }) => { const m = Math.max(560, S.R * 11) / 2; return S.cx - m < me.x || S.cx + m > me.x + me.w || S.cy - m < me.y || S.cy + m > me.y + me.h; }); if (over || sent) api.send('frame', list); sent = over;
  const c = slime.cursor, h = L.some((s) => s.hit(c.x, c.y) || s.body.grab); if (h !== slime._h) api.send('hover', (slime._h = h)); const q = `${slime.sleeping}${slime.stay}${slime.hiding}`; if (q !== st) { st = q; api.send('state', { sleeping: slime.sleeping, stay: slime.stay, hiding: !!slime.hiding }); }
}
requestAnimationFrame(loop);

api.on('init', (o) => {
  me = o.displays.find((d) => d.id === o.me); if (!me) return; cfg = o.cfg; leader = o.leader; view('');
  if (leader) { if (!slime) slime = new Slime(cfg, out); slime.setDisplays(o.displays); for (const b of buds.values()) b.s.world.displays = slime.world.displays; syncBuds(); }
});
api.on('cfg', (c) => { cfg = c; slime?.apply(c); for (const b of buds.values()) b.update(b.f, c); });
api.on('frame', (f) => { if (!leader && me) render(f); });
api.on('cursor', (x, y) => { host_cursor.x = x; host_cursor.y = y; if (slime) for (const s of all()) s.setCursor(x, y); }); api.on('windows', (l) => slime?.setWindows(l)); api.on('visible', (v) => { visible = v; });
api.on('bubble', (b) => setBubble('', b)); api.on('fbubble', (id, b) => { setBubble(id, b); const s = buds.get(id)?.s; if (s) { s.talk = Math.min(6, 1 + b.text.length * 0.06); if (!s.act && !s.sleeping) s.play('wave'); } }); api.on('heard', (t) => { if (cfg.bubbles) setBubble('', { text: '„' + t + '“', ms: 2600, heard: true }); });
// Freunde
api.on('party', (v) => { party = v; }); api.on('friends', (l) => { friends = l; if (leader && slime) syncBuds(); }); api.on('friend', (id, p) => buds.get(id)?.pos(p)); api.on('fact', (id, a) => { const s = buds.get(id)?.s; if (s && !s.duo) s.play(a); });
api.on('duo', (o) => { const b = buds.get(o.id); if (!b || !slime) return; duo?.end(); duo = new Duo(o, slime, b); });
api.on('gift', (o) => { const b = buds.get(o.from || o.to); if (b && slime) tosses.push(o.from ? new Toss(b.s, slime, o.item) : new Toss(slime, b.s, o.item)); });
api.on('sky', (k, ms) => sky(k, ms, leader ? (n, v) => api.send('sfx', n, v) : null));
let held = null; api.on('pointer', (k) => { if (!slime) return; const c = slime.cursor; if (k === 'down') { held = all().find((s) => s.hit(c.x, c.y)) || slime; held.down(); } else if (k === 'up') { const h = held || slime, t = h.t - (h.downAt?.[0] ?? 0); if (h !== slime && t < 0.3) { const b = [...buds.values()].find((x) => x.s === h); if (b) api.send('fpoke', b.id); } h.up(); held = null; } else { for (const s of all()) if (s.body.grab) s.body.grab = null; held = null; } });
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
    case 'corner': { s.stay = true; s.follow = false; if (s.act) s.endAct(); if (s.sleeping) s.wake(true); const d = s.allowed()[0]; return s.goTo(d.r - 70, d.floor, { fast: true }); } case 'seek': return s.seek(); case 'hide': return s.hide(); case 'show': return s.show() || s.play('wave');
  }
});
// Maus
let dt = 0; const grab = (v) => document.body.classList.toggle('grab', v); document.body.addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('.bubble')) { document.body.setPointerCapture(e.pointerId); grab(true); api.send('pointer', 'down'); } });
addEventListener('pointerup', (e) => { const was = document.body.classList.contains('grab'); grab(false); if (e.button === 0 && !was) return; if (e.button === 0) { const n = performance.now(); api.send('pointer', 'up'); if (n - dt < 330) { api.send('pointer', 'dbl'); dt = 0; } else dt = n; } else if (e.button === 2) api.send('pointer', 'menu'); });
addEventListener('pointercancel', () => { grab(false); api.send('pointer', 'up'); }); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }); addEventListener('drop', (e) => { e.preventDefault(); api.send('files', [...e.dataTransfer.files].map((f) => api.pathOf(f)).filter(Boolean)); });
window.__slime = () => slime; window.__buds = () => buds; window.__duo = () => duo; api.send('ready');
