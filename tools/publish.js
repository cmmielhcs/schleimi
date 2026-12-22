// Lädt das Paket aus release/ (oder dem angegebenen Ordner) als GitHub-Release hoch. Erst als Entwurf, damit nie ein halbes Update sichtbar ist.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), REPO = 'cmmielhcs/schleimi-updates', dir = process.argv[2] || path.join(__dirname, '../release');
const i = JSON.parse(JSON.parse(fs.readFileSync(path.join(dir, 'latest.json'), 'utf8')).data), tag = 'v' + i.version, gh = (...a) => execFileSync('gh', a, { stdio: 'inherit' });
gh('release', 'create', tag, path.join(dir, i.file), path.join(dir, 'latest.json'), '--repo', REPO, '--title', 'Schleimi ' + i.version, '--notes', i.notes.de.map((n) => '- ' + n).join('\n'), '--draft');
gh('release', 'edit', tag, '--repo', REPO, '--draft=false', '--latest'); console.log('Veröffentlicht: ' + tag);
