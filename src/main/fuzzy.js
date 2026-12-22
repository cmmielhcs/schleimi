'use strict';
// Unscharfer Vergleich: Tippabstand + Kölner Phonetik, damit „Violent“ auch „Weiland“ findet.
const norm = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' und ').replace(/[^a-z0-9]+/g, ' ').trim();

function koelner(word) {
  const s = norm(word).replace(/[^a-z]/g, ''); let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i], p = s[i - 1], n = s[i + 1]; let d = '';
    if ('aeijouy'.includes(c)) d = '0'; else if (c === 'b') d = '1'; else if (c === 'p') d = n === 'h' ? '3' : '1';
    else if (c === 'd' || c === 't') d = n && 'csz'.includes(n) ? '8' : '2'; else if ('fvw'.includes(c)) d = '3'; else if ('gkq'.includes(c)) d = '4';
    else if (c === 'c') d = i === 0 ? (n && 'ahkloqrux'.includes(n) ? '4' : '8') : p && 'sz'.includes(p) ? '8' : n && !'ahkoquxs'.includes(n) ? '8' : '4';
    else if (c === 'x') d = p && 'ckq'.includes(p) ? '8' : '48'; else if (c === 'l') d = '5'; else if (c === 'm' || c === 'n') d = '6'; else if (c === 'r') d = '7'; else if (c === 's' || c === 'z') d = '8';
    out += d;
  }
  out = out.replace(/(.)\1+/g, '$1'); return out[0] + out.slice(1).replace(/0/g, '');
}
function lev(a, b) {
  if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
  let p = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[n];
}
const ratio = (a, b) => (a.length || b.length ? 1 - lev(a, b) / Math.max(a.length, b.length) : 0);
function wordSim(a, b) {
  if (a === b) return 1; const l = ratio(a, b), ka = koelner(a) || a, kb = koelner(b) || b;
  if (/\d/.test(a + b)) return l;
  const k = ratio(ka, kb), len = Math.min(ka.length, kb.length), w = len >= 4 ? 0.93 : len === 3 ? 0.86 : len === 2 ? 0.72 : 0.5;
  return Math.max(l, k * w * (0.75 + 0.25 * Math.min(1, l * 2)));
}
// Ähnlichkeit 0..1 zwischen Gesprochenem und einem Namen
function sim(q, name) {
  const a = norm(q), b = norm(name); if (!a || !b) return 0; if (a === b) return 1;
  const ca = a.replace(/ /g, ''), cb = b.replace(/ /g, ''); if (ca === cb) return 0.99;
  const A = a.split(' '), B = b.split(' ');
  let s = 0, sl = 0; for (const x of A) { let m = 0; for (const y of B) m = Math.max(m, wordSim(x, y)); s += m * x.length; sl += x.length; } const fwd = s / sl;
  s = 0; sl = 0; for (const y of B) { let m = 0; for (const x of A) m = Math.max(m, wordSim(x, y)); s += m * y.length; sl += y.length; } const back = s / sl;
  const tok = fwd * 0.72 + back * 0.28 - (A.length > 1 && B.length === 1 ? 0.05 : 0);
  return Math.max(tok * 0.98, wordSim(ca, cb) * 0.97, cb.startsWith(ca) && ca.length >= 3 ? 0.8 + 0.15 * (ca.length / cb.length) : 0);
}
function best(q, list, key = (x) => x) {
  let r = null; for (const it of list) { const ks = [].concat(key(it)); let s = 0; for (const k of ks) s = Math.max(s, sim(q, k)); if (!r || s > r.score + 1e-9) r = { item: it, score: s }; } return r;
}
module.exports = { norm, koelner, lev, ratio, wordSim, sim, best };
