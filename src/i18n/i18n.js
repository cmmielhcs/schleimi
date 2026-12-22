// Übersetzung: Der deutsche Text ist der Schlüssel. {0} ist ein Platzhalter, {0!} wird selbst noch einmal übersetzt.
import EN from './en.js';
let lang = 'de', rules = null; const missing = new Set();
export const setLang = (l) => { lang = l === 'en' ? 'en' : 'de'; }; export const getLang = () => lang; export const missed = () => [...missing];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const build = () => Object.entries(EN).filter(([k]) => /\{\d!?\}/.test(k)).map(([k, v]) => { const ids = []; let src = '', last = 0; for (const m of k.matchAll(/\{(\d)(!?)\}/g)) { src += esc(k.slice(last, m.index)) + '([\\s\\S]+?)'; ids.push([m[1], !!m[2]]); last = m.index + m[0].length; } return { re: new RegExp('^' + src + esc(k.slice(last)) + '$'), ids, v, n: k.replace(/\{\d!?\}/g, '').length }; }).sort((a, b) => b.n - a.n);
export function T(s) {
  if (lang !== 'en' || typeof s !== 'string' || !s) return s; if (Object.hasOwn(EN, s)) return EN[s]; rules ||= build();
  for (const r of rules) { const m = s.match(r.re); if (m) { const o = {}; r.ids.forEach(([id, again], i) => { o[id] = again ? T(m[i + 1]) : m[i + 1]; }); return r.v.replace(/\{(\d)\}/g, (_, i) => o[i] ?? ''); } }
  if (/\p{L}{2}/u.test(s)) missing.add(s); return s;
}
