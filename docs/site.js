// Auf dieser Seite lebt der echte Schleim aus der App: gleiche Physik, gleicher Zeichencode (slime/, kopiert von tools/site.js).
import { Slime } from './slime/slime.js'; import { draw, SKINS, HATS, skinColor } from './slime/draw.js';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion:reduce)').matches, rnd = (a, b) => a + Math.random() * (b - a), any = (a) => a[(Math.random() * a.length) | 0];
let en = false; const t = (d, e) => (en ? e : d);

// ---- Sprache ----
$$('[data-en]').forEach((e) => (e.dataset.de = e.textContent)); $$('[data-en-ph]').forEach((e) => (e.dataset.dePh = e.placeholder));
const HAT_EN = { none: 'Nothing', sprout: 'Sprout', crown: 'Crown', tophat: 'Top hat', party: 'Party hat', santa: 'Santa hat', cat: 'Cat ears', bunny: 'Bunny ears', bow: 'Bow', wizard: 'Wizard hat', halo: 'Halo', phones: 'Headphones', flower: 'Flower', cap: 'Cap', pirate: 'Pirate hat', chef: "Chef's hat", viking: 'Viking helmet', antlers: 'Antlers', pumpkin: 'Pumpkin', astro: 'Astronaut helmet' }, SKIN_EN = { mint: 'Mint', blue: 'Blueberry', pink: 'Strawberry', purple: 'Grape', lemon: 'Lemon', green: 'Apple', orange: 'Peach', milk: 'Milk', shadow: 'Shadow', galaxy: 'Galaxy', gold: 'Gold', rainbow: 'Rainbow', neon: 'Neon', ice: 'Ice', lava: 'Lava', candy: 'Candy cane' }, SHAPES = { dome: ['Klassisch', 'Classic'], drop: ['Tropfen', 'Drop'], ball: ['Kugel', 'Ball'], cube: ['Würfel', 'Cube'] };
const CHIPS = [['Mach einen Salto', 'Do a flip'], ['Versteck dich', 'Hide'], ['Tanz', 'Dance'], ['Werde blau', 'Turn blue'], ['Setz die Krone auf', 'Put on the crown'], ['Teil dich', 'Split yourself'], ['Erzähl einen Witz', 'Tell me a joke'], ['Hier ist ein Keks', 'Have a cookie'], ['Werde größer', 'Get bigger'], ['Schlaf gut', 'Good night']];
function setLang(l, save) {
  en = l === 'en'; document.documentElement.lang = l; $$('[data-en]').forEach((e) => (e.textContent = en ? e.dataset.en : e.dataset.de)); $$('[data-en-ph]').forEach((e) => (e.placeholder = en ? e.dataset.enPh : e.dataset.dePh)); $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === l));
  document.title = t('Schleimi, der Schleim für deinen Desktop', 'Schleimi, the slime for your desktop'); $('#skins').ariaLabel = t('Farbe', 'Colour'); $('#shapes').ariaLabel = t('Form', 'Shape'); $('#hats').ariaLabel = t('Accessoire', 'Accessory');
  $('#chips').replaceChildren(...CHIPS.map(([d, e]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t(d, e); b.onclick = () => hear(t(d, e)); return b; }));
  $$('#hats button span').forEach((s) => (s.textContent = t(HATS[s.dataset.k], HAT_EN[s.dataset.k]))); $$('#shapes button').forEach((b) => (b.textContent = SHAPES[b.dataset.k][+en])); $$('#skins button').forEach((b) => { b.ariaLabel = b.title = t(SKINS[b.dataset.k].name, SKIN_EN[b.dataset.k]); });
  if (save) try { localStorage.lang = l; } catch {}
}

// ---- Schleimtropfen zwischen den Abschnitten ----
function drips() {
  $$('.drip').forEach((e) => e.remove()); const S = $$('main>section,footer'), W = innerWidth, H = Math.min(128, Math.max(64, W * 0.08));
  S.forEach((s, k) => { if (!k) return; let r = k * 7919 + 13; const q = () => (r = (r * 16807) % 2147483647) / 2147483647; let x = 0, d = `M0 0V${H * 0.3}`; const lo = H * 0.16;
    while (x < W) { const w = 26 + q() * 40, gap = 34 + q() * 110, c = w / 2, h = Math.max(H * (0.35 + q() * 0.62), lo + 14 + c); d += `C${x + gap * 0.3} ${lo} ${x + gap * 0.7} ${lo} ${x + gap} ${lo + 8}V${h - c}a${c} ${c} 0 0 0 ${w} 0V${lo + 8}`; x += gap + w; } d += `C${x + 10} ${lo} ${x + 30} ${lo} ${x + 40} ${lo}V0Z`;
    s.insertAdjacentHTML('afterbegin', `<svg class="drip" aria-hidden="true" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="${getComputedStyle(S[k - 1]).backgroundColor}"/></svg>`); });
}

// ---- Der Schleim ----
const cv = $('#slime'), g = cv.getContext('2d'), bub = $('#bubble'), size = () => (innerWidth < 700 ? 36 : 54);
const cfg = { size: size(), shape: 'dome', gravity: 1, wobble: 0.55, bounce: 0.28, friction: 0.7, jump: 1, windowWalk: true, nudgeWindows: true, activity: calm ? 0 : 0.7, autoMove: !calm, multiMonitor: false, chaseCursor: true, lookCursor: true, danceMusic: false, sleepAfter: 0, skin: 'mint', hat: 'sprout', opacity: 1, shadow: true, goo: true, glow: false, idleOff: ['mitosis', 'peek'], level: 99 };
let chosen = false, big = 1, ledges = [], say = null, wander = 6, hideUntil = 0, y0 = scrollY, pull = 0, last = 0, downOn = false, seen = null;
const s = new Slime(cfg, { nudge: (id, a) => { const e = ledges[id]; if (e && !calm) e.animate([{ transform: 'none' }, { transform: `scale(${1 + a * 0.006},${1 - a * 0.016})`, offset: 0.25 }, { transform: `scale(${1 - a * 0.003},${1 + a * 0.008})`, offset: 0.6 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); } }); window.__slime = s;
const apply = (o) => { Object.assign(cfg, o); s.apply({ ...cfg }); mark(); };
const talk = (x, ms = 3600) => { say = { x, until: performance.now() + ms }; bub.textContent = x; s.talk = Math.min(2, x.length * 0.05); if (!calm) bub.animate([{ scale: 0.6, opacity: 0 }, { scale: 1.05, opacity: 1, offset: 0.6 }, { scale: 1, opacity: 1 }], { duration: 260, easing: 'ease-out' }); };
const measure = document.createElement('canvas').getContext('2d');
// Oberkanten aller Kästen und der Buchstaben im Titel, auf denen er stehen kann
function platforms() {
  return ledges.flatMap((e, i) => { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return []; let y = r.top; if (e._asc) y = r.top + r.height * 0.5 + e._asc; return [{ h: i, x: r.left - (e._asc ? 5 : 0), y, w: r.width + (e._asc ? 10 : 0), hh: 0 }]; });
}
function letters() { const f = getComputedStyle($('h1')); measure.font = `${f.fontSize} Fredoka`; $$('h1 span').forEach((e) => { const m = measure.measureText(e.textContent), fa = m.fontBoundingBoxAscent, fd = m.fontBoundingBoxDescent; e._asc = (fa - fd) / 2 - m.actualBoundingBoxAscent; }); }
function room() { s.setDisplays([{ id: 1, key: 1, x: 0, y: -400, w: document.documentElement.clientWidth, h: innerHeight + 400, wy: -400, wh: innerHeight + 398, primary: true }]); }
function render(S) {
  const z = Math.ceil(Math.max(420, S.R * 9)), dpr = Math.min(2, devicePixelRatio), px = Math.round(z * dpr), ox = Math.round(S.cx - z / 2), oy = Math.round(S.cy - z * 0.58); if (cv.width !== px) { cv.width = cv.height = px; cv.style.width = cv.style.height = z + 'px'; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, z, z); g.translate(-ox, -oy); if (!S.hidden) draw(g, S); cv.style.transform = `translate3d(${ox}px,${oy}px,0)`;
  const on = say && performance.now() < say.until; bub.classList.toggle('on', !!on); if (!on) return; const w = bub.offsetWidth, h = bub.offsetHeight, top = Math.min(...S.p.filter((_, i) => i % 2)) - S.R * (cfg.hat === 'none' ? 0.3 : 0.75), W = document.documentElement.clientWidth, x = Math.max(8, Math.min(W - w - 8, S.cx - w / 2)), y = Math.max(8, Math.min(innerHeight - h - 16, top - h - 14));
  bub.style.setProperty('--tx', Math.max(24, Math.min(w - 24, S.cx - x)) + 'px'); bub.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
}
function band() { const m = innerHeight * 0.6, e = scrollY + innerHeight > document.documentElement.scrollHeight - 30 ? $('footer') : $$('[data-skin]').find((x) => { const r = x.getBoundingClientRect(); return r.top <= m && r.bottom > m; }); if (!e || e === seen) return; seen = e; if (!chosen) { apply({ skin: e.dataset.skin }); if (e.matches('.dress')) thumbs(); } if (e.matches('footer') && !s.hiding) setTimeout(() => seen === e && s.sleep(), 2500); else if (s.sleeping) s.wake(); }
function roam() { // regelmäßig auf einen sichtbaren Kasten hüpfen, damit er nicht nur unten sitzt
  if (calm || s.t < wander || s.act || s.goal || s.jump || s.sleeping || s.hiding || s.body.grab || !s.body.ground) return; wander = s.t + rnd(5, 10); const l = s.world.platforms.filter((p) => p.id !== s.body.groundId && p.b - p.a > s.body.R * 1.1 && p.y > 110); if (!l.length) return; const p = any(l), m = Math.min(s.body.R * 1.2, (p.b - p.a) / 2.1); s.goTo(rnd(p.a + m, p.b - m), p.y, { id: p.id, fast: true });
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; const v = (scrollY - y0) / dt; y0 = scrollY; pull += (Math.min(0.55, Math.abs(v) / 5000) - pull) * Math.min(1, dt * 7); document.documentElement.style.setProperty('--pull', calm ? 0 : pull.toFixed(3));
  s.setWindows(platforms()); band(); roam(); if (hideUntil && now > hideUntil) { hideUntil = 0; if (s.hiding) { s.show(); talk(t('Kuckuck!', 'Peekaboo!')); } } s.update(dt); render(s.snapshot());
  if (!downOn) document.body.classList.toggle('grab', s.hit(s.cursor.x, s.cursor.y));
}

// ---- Maus und Finger: greifen, werfen, streicheln, anstupsen ----
const at = (e) => s.setCursor(e.clientX, e.clientY);
addEventListener('pointermove', at, { passive: true });
addEventListener('pointerdown', (e) => { if (e.button) return; s.cursor.x = e.clientX; s.cursor.y = e.clientY; if (!s.hit(e.clientX, e.clientY)) return; downOn = true; document.body.classList.add('grabbing'); s.down(); }, true);
const up = () => { if (!downOn) return; s.up(); document.body.classList.remove('grabbing'); setTimeout(() => (downOn = false), 0); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up);
addEventListener('mousedown', (e) => downOn && e.preventDefault(), true); addEventListener('click', (e) => { if (downOn) { e.preventDefault(); e.stopPropagation(); } }, true);
addEventListener('touchstart', (e) => { const f = e.touches[0]; if (s.hit(f.clientX, f.clientY)) e.preventDefault(); }, { passive: false }); addEventListener('dragstart', (e) => downOn && e.preventDefault());

// ---- Verstehen ----
const JOKES = [['Was macht ein Schleim im Fitnessstudio? Wackeln.', 'What does a slime do at the gym? Wobble.'], ['Warum ging der Computer zum Arzt? Er hatte einen Virus.', 'Why did the computer see a doctor? It had a virus.'], ['Ich hab heute schon drei Workouts gemacht. Hüpfen zählt.', 'I already did three workouts today. Hopping counts.']];
const COLORS = [['mint', /minz|türkis|mint|teal/], ['blue', /blau|blue/], ['pink', /pink|rosa|rot\b|red\b/], ['purple', /lila|violett|purple/], ['lemon', /gelb|yellow/], ['green', /grün|green/], ['orange', /orange/], ['milk', /weiß|white/], ['shadow', /schwarz|dunkel|black/], ['galaxy', /galax/], ['gold', /gold/], ['rainbow', /regenbogen|bunt|rainbow/]];
const HATW = [['crown', /krone|crown/], ['tophat', /zylinder|top ?hat/], ['santa', /weihnacht|nikolaus|santa/], ['party', /party ?h/], ['cat', /katzenohr|cat ear/], ['bunny', /hasenohr|bunny/], ['bow', /schleife|\bbow\b/], ['wizard', /zauber|wizard/], ['halo', /heiligen|halo/], ['phones', /kopfhörer|headphone/], ['flower', /blume|flower/], ['cap', /käppi|kappe|\bcap\b/], ['sprout', /blätt|blatt|sprout/], ['none', /hut ab|hat off/]];
const act = (n, x, o) => { s.play(n, o); if (x) talk(x); };
function hear(raw) {
  const q = raw.toLowerCase().trim(); if (!q) return; const m = (r) => r.test(q);
  if (s.hiding) { if (m(/raus|zeig|come|show|wo bist|where/)) { hideUntil = 0; s.show(); return talk(t('Da bin ich wieder!', 'Here I am again!')); } hideUntil = 0; s.show(); }
  if (m(/versteck|\bhide\b/)) { talk(t('Du findest mich nie!', 'You\'ll never find me!'), 1500); hideUntil = performance.now() + 11000; return s.hide(); }
  if (m(/spiel|\bplay\b|musik|music|warteschlange|queue|shuffle/)) return act('music', t('Auf deinem PC geht jetzt die Musik an!', 'On your PC the music starts now!'));
  if (m(/\bruf|anruf|\bcall\b/)) return act('call', t('Soll ich wirklich anrufen? Ja oder nein?', 'Should I really call? Yes or no?')); if (m(/schreib|\btell lena|message/)) return act('mail', t('Ich lese dir die Nachricht vor dem Senden vor.', 'I read the message to you before sending.'));
  if (m(/timer|wecker|erinner|remind|alarm/)) return act('alarm', t('Ich sag dir Bescheid, wenn die Zeit um ist!', 'I\'ll tell you when time\'s up!'), { dur: 2.4 }); if (m(/such|search|klick|click|google/)) return act('search', t('Das mach ich in deinem Browser.', 'I\'ll do that in your browser.'));
  if (m(/start|öffne|open/)) return act('launch', t('Und los geht\'s!', 'Here we go!')); if (m(/screenshot|foto|photo/)) return act('photo', t('Klick!', 'Click!')); if (m(/laut|leise|volume|loud|quiet/)) return act('work', t('Schon eingestellt.', 'All set.'));
  if (m(/salto|flip/)) return act('flip', t('Hepp!', 'Hup!')); if (m(/tanz|dance/)) return act('dance', t('Dafür bin ich gemacht!', 'I was made for this!')); if (m(/teil|split/)) return act('mitosis', t('Wir sind viele!', 'We are many!')); if (m(/keks|cookie|futter|essen|food|pizza/)) return act('eat', t('Mampf! Lecker.', 'Munch! Yummy.'));
  if (m(/witz|joke/)) { const j = any(JOKES); return act('giggle', j[+en]) || talk(j[+en], 6500); } if (m(/schlaf|gute nacht|sleep|night/)) { talk(t('Gute Nacht!', 'Good night!'), 1600); return s.sleep(); } if (m(/wach|wake/)) { s.wake(); return talk(t('Guten Morgen!', 'Good morning!')); }
  if (m(/größer|bigger|riesig/)) { big = Math.min(2, big * 1.35); apply({ size: size() * big }); return act('joy', t('Ich bin ein Riese!', 'I\'m a giant!')); } if (m(/kleiner|smaller|winzig/)) { big = Math.max(0.6, big / 1.35); apply({ size: size() * big }); return act('joy', t('Winzig und süß!', 'Tiny and cute!')); }
  const h = HATW.find((x) => x[1].test(q)); if (h) { apply({ hat: h[0] }); return act('joy', t('Steht mir, oder?', 'Suits me, right?')); } const c = COLORS.find((x) => x[1].test(q)); if (c) { chosen = true; apply({ skin: c[0] }); return act('joy', t('Neue Farbe, neues Ich!', 'New colour, new me!')); }
  if (m(/lieb|love|süß|cute|knuddel/)) return act('love', t('Ich hab dich auch lieb!', 'I love you too!')); if (m(/hallo|\bhi\b|hey|hello|moin|servus/)) return act('wave', t('Hallöchen!', 'Hello there!')); if (m(/wer bist|who are|name/)) return act('wave', t('Ich bin Schleimi!', 'I\'m Schleimi!')); if (m(/komm|come/)) { s.goTo(s.cursor.x, s.world.displays[0].floor, { fast: true }); return talk(t('Bin schon unterwegs!', 'On my way!')); }
  act('tilt', t('Das kann ich hier nicht. Auf deinem PC versteh ich viel mehr!', 'I can\'t do that here. On your PC I understand much more!'));
}
$('#say').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#q'); hear(q.value); q.value = ''; });
$$('.win li button').forEach((b) => (b.onclick = () => hear(b.textContent)));
$$('[data-dl]').forEach((a) => a.addEventListener('click', () => { if (!downOn) act('joy', t('Juhu! Ich zieh bei dir ein!', 'Yay! I\'m moving in!')); }));
$$('[data-lang]').forEach((b) => (b.onclick = () => { setLang(b.dataset.lang, true); act('wave', t('Hallöchen!', 'Hello there!')); letters(); }));

// ---- Anziehen ----
function thumbs() { $$('#hats canvas').forEach((c) => { const d = 2, x = c.getContext('2d'), z = new Slime({ ...cfg, size: 27, shape: cfg.shape, hat: c.dataset.k, shadow: false }); z.setDisplays([{ id: 1, x: 0, y: 0, w: 400, h: 200, wy: 0, wh: 200, primary: true }]); z.body.place(200, 168); z.nextIdle = z.nextBlink = 1e9; z.cursor.moved = -99; for (let i = 0; i < 40; i++) z.update(1 / 60); c.width = 100 * d; c.height = 88 * d; x.scale(d, d); x.translate(-150, -118); draw(x, z.snapshot()); }); }
function mark() { for (const [id, k] of [['skins', 'skin'], ['hats', 'hat'], ['shapes', 'shape']]) $$(`#${id} button`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === cfg[k])); }
function choices() {
  const mk = (box, k, f, cb) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; f(b); b.onclick = () => { cb(k); s.play('joy'); }; $(box).append(b); };
  for (const k of Object.keys(SKINS)) if (k !== 'custom') mk('#skins', k, (b) => { const q = SKINS[k]; b.style.background = k === 'rainbow' ? 'conic-gradient(#ff8fa3,#ffcb45,#7de6bd,#8fb8ff,#cfa8ff,#ff8fa3)' : `hsl(${q.h} ${q.s}% ${q.l}%)`; }, (v) => { chosen = true; apply({ skin: v }); thumbs(); });
  for (const k in SHAPES) mk('#shapes', k, () => {}, (v) => { apply({ shape: v }); thumbs(); });
  for (const k in HATS) mk('#hats', k, (b) => { const c = document.createElement('canvas'), n = document.createElement('span'); c.dataset.k = n.dataset.k = k; b.append(c, n); }, (v) => apply({ hat: v }));
}

let lang = null; try { lang = localStorage.lang; } catch {} choices(); $$('h1 span').forEach((e, i) => e.style.setProperty('--i', i)); setLang(lang || (/^de/i.test(navigator.language) ? 'de' : 'en')); mark(); ledges = [...$$('h1 span'), ...$$('[data-ledge]')]; drips(); room();
let W = innerWidth; addEventListener('resize', () => { room(); letters(); if (innerWidth !== W) { W = innerWidth; drips(); apply({ size: size() * big }); } });
document.fonts.load('80px Fredoka').finally(() => { letters(); thumbs(); s.body.place(innerWidth * 0.62, -120); setTimeout(() => { last = performance.now(); requestAnimationFrame(frame); setTimeout(() => talk(t('Hallo! Zieh mal an mir.', 'Hi! Try pulling me.'), 4500), 2600); }, calm ? 0 : 900); });

// ---- Einladung in eine Party: der Code steht nur hinter # und wird nicht an den Server geschickt ----
function invite() { const c = decodeURIComponent(location.hash).match(/party=([A-Z0-9]{5}(?:-[A-Z0-9]{5}){3})$/i)?.[1]; $('#join').hidden = !c; if (c) $('#joingo').href = 'schleimi://join/' + c.toUpperCase(); }
invite(); addEventListener('hashchange', invite);

// ---- Drei Freunde nebeneinander ----
{ const c = $('#pals'), x = c.getContext('2d'), L = [['candy', 'bunny', 'drop', 1], ['mint', 'pirate', 'dome', 0.8], ['lava', 'viking', 'dome', 1.12]].map(([skin, hat, shape, z], i) => { const o = new Slime({ ...cfg, skin, hat, shape, size: 50 * z, activity: 0, autoMove: false, windowWalk: false, idleOff: [] }, {}); o.stay = true; o.k = i; o.z = z; return o; }); let W = 0, H = 0, n0 = 0, next = 1.5, on = false;
  const fit = () => { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); if (!r.width) return; W = r.width; H = r.height; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); const q = Math.min(1.5, W / 520); L.forEach((o) => { o.apply({ ...o.cfg, size: 50 * o.z * q }); o.setDisplays([{ id: 1, key: 1, x: 0, y: 0, w: W, h: H, wy: 0, wh: H - 26, primary: true }]); o.body.place(W * (0.5 + (o.k - 1) * Math.min(0.29, 210 * q / W)), H - 40 - 50 * o.z * q); }); };
  const step = (n) => { if (!on) return; requestAnimationFrame(step); const dt = Math.min(0.04, (n - n0) / 1000 || 0.016); n0 = n; next -= dt; if (next < 0 && !calm) { next = 5.5; const a = any(['dance', 'five', 'cheer', 'wave', 'joy']); L.forEach((o, i) => setTimeout(() => o.play(a), i * 90)); } x.clearRect(0, 0, W, H); for (const o of L) { o.update(dt); const b = o.body, tx = W * 0.5 + (o.k - 1) * Math.min(0.29 * W, 210 * Math.min(1.5, W / 520)); if (!b.grab) b.impulse((tx - b.cx) * 0.12, 0); draw(x, o.snapshot()); } };
  fit(); addEventListener('resize', fit); new IntersectionObserver(([e]) => { const v = e.isIntersecting; if (v && !on) { on = true; n0 = performance.now(); requestAnimationFrame(step); } else if (!v) on = false; }).observe(c); }
