'use strict';
// Startet Schleimi. Lässt sich eine frisch eingespielte Version nicht laden, kommt die vorige zurück.
const fs = require('fs'), path = require('path');
const PARTS = ['src', 'native', 'assets', 'package.json'];
try { require('./src/main/main.js'); } catch (e) {
  const old = path.join(__dirname, '.alt'); if (!fs.existsSync(path.join(old, 'src'))) throw e;
  for (const p of PARTS) { if (!fs.existsSync(path.join(old, p))) continue; fs.rmSync(path.join(__dirname, p), { recursive: true, force: true }); fs.renameSync(path.join(old, p), path.join(__dirname, p)); }
  const { app } = require('electron'); app.relaunch(); app.exit(0);
}
