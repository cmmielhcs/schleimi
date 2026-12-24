// Findet Sätze, die der Schleim sagt, für die es aber keine englische Fassung gibt.
const fs = require('fs'), path = require('path'), { T, setLang, missed } = require('../src/i18n/i18n.js'); setLang('en'); let n = 0;
for (const f of ['exec', 'main', 'brain', 'updater', 'fun', 'party', 'teach', 'actions/discord', 'actions/music']) { const s = fs.readFileSync(path.join(__dirname, '../src/main', f + '.js'), 'utf8');
  for (const m of s.matchAll(/(['`])((?:\\.|(?!\1)[^\\\n])*?[A-ZÄÖÜa-zäöüß„][^\n]*?[.!?:])\1/g)) { if (m[2].length > 230 || /=>|;|\/\^|https?:|===|\bconst\b/.test(m[2])) continue; const t = m[2].replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, 'Xy').replace(/\\'/g, "'"); if (!/ /.test(t) || !/^[„A-ZÄÖÜX]/.test(t)) continue; n++; T(t); } }
console.log(n, 'geprüft, ohne Übersetzung:', JSON.stringify(missed(), null, 0).replace(/","/g, '\n'));
