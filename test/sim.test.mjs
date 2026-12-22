import test from 'node:test'; import assert from 'node:assert';
import { SoftBody, World, N } from '../src/overlay/sim.js';
const two = () => { const w = new World(); w.setDisplays([{ id: 1, x: 0, y: 0, w: 1920, h: 1080, wy: 0, wh: 1032 }, { id: 2, x: 1920, y: 461, w: 1920, h: 1080, wy: 461, wh: 1032 }]); return w; };
const run = (b, w, s, f) => { for (let t = 0; t < s; t += 1 / 60) { b.update(1 / 60, w); f && f(t); } };
test('liegt ruhig und rund auf dem Boden', () => {
  const w = two(), b = new SoftBody(500, 500, 52); run(b, w, 4);
  const wd = Math.max(...b.x) - Math.min(...b.x), h = b.bottom() - b.top();
  console.log('Ruheform', wd.toFixed(0), 'x', h.toFixed(0), 'Boden', b.bottom().toFixed(1), 'Restv', Math.hypot(b.cvx, b.cvy).toFixed(2));
  assert(Math.abs(b.bottom() - 1032) < 1.5); assert(h > 60 && h < 105); assert(wd < 150); assert(Math.abs(b.cvy) < 4); assert(Math.abs(b.th) < 0.1);
});
test('harter Wurf bleibt stabil und in den Bildschirmen', () => {
  for (const [vx, vy] of [[4000, -3000], [-5000, 200], [300, 5000], [5000, 5000], [-3000, -5000]]) {
    const w = two(), b = new SoftBody(1000, 500, 52); b.impulse(vx, vy); run(b, w, 6, () => { for (let i = 0; i < N; i++) assert(w.at(b.x[i], b.y[i]), `draußen ${b.x[i]},${b.y[i]}`); });
    let A = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; A += b.x[i] * b.y[j] - b.x[j] * b.y[i]; }
    assert(A / 2 > b.A0 * 0.6 && A / 2 < b.A0 * 1.4, 'Fläche ' + A / 2 / b.A0); assert(Math.abs(b.th) < 0.15);
  }
});
test('fällt vom linken auf den tieferen rechten Bildschirm', () => {
  const w = two(), b = new SoftBody(1800, 980, 52); run(b, w, 1); b.impulse(700, -500); run(b, w, 4);
  assert(b.cx > 1920); assert(Math.abs(b.bottom() - 1493) < 2);
});
test('steht auf Fenstern, verdeckte Teile zählen nicht', () => {
  const w = two(); w.setWindows([{ h: 9, x: 700, y: 300, w: 300, hh: 500 }, { h: 7, x: 400, y: 600, w: 800, hh: 300 }]);
  assert.deepEqual(w.platforms.filter((p) => p.id === 7).map((p) => [p.a, p.b]), [[406, 700], [1000, 1194]]);
  const b = new SoftBody(560, 300, 52); run(b, w, 3); assert.equal(b.groundId, 7); assert(Math.abs(b.bottom() - 600) < 1.5);
});
