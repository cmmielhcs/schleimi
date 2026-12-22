// Kopiert Schleimis Physik und Zeichencode in die Webseite (docs/), damit dort derselbe Schleim lebt.
const fs = require('fs'), path = require('path'), r = path.join(__dirname, '..'); fs.mkdirSync(path.join(r, 'docs/slime'), { recursive: true });
for (const f of ['sim', 'slime', 'draw', 'acts']) fs.copyFileSync(path.join(r, 'src/overlay', f + '.js'), path.join(r, 'docs/slime', f + '.js')); fs.copyFileSync(path.join(r, 'assets/icon.png'), path.join(r, 'docs/icon.png')); fs.writeFileSync(path.join(r, 'docs/.nojekyll'), ''); console.log('Webseite aktualisiert');
