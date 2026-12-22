'use strict';
// Verbindung zum nativen Windows-Helfer (native/Helper.cs).
const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const path = require('path');
const readline = require('readline');

class Helper extends EventEmitter {
  constructor() { super(); this.pending = new Map(); this.id = 0; this.stopped = false; this.setup = new Map(); }

  start() {
    const exe = path.join(__dirname, '..', '..', 'native', 'SchleimiHelper.exe').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
    this.proc = spawn(exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    this.proc.on('error', (e) => this.emit('log', 'Helfer: ' + e.message));
    this.proc.stdin.on('error', () => {});
    readline.createInterface({ input: this.proc.stdout }).on('line', (l) => {
      let m; try { m = JSON.parse(l); } catch { return; }
      if (m.event) return this.emit(m.event, m);
      const p = this.pending.get(m.id); if (!p) return;
      this.pending.delete(m.id); clearTimeout(p.timer);
      m.ok ? p.resolve(m.r) : p.reject(new Error(m.err));
    });
    this.proc.on('exit', () => {
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error('Helfer beendet')); }
      this.pending.clear();
      if (!this.stopped) setTimeout(() => this.start(), 1000);
    });
    this.call('init', { pid: process.pid }).catch(() => {});
    for (const [cmd, args] of this.setup) this.call(cmd, args).catch(() => {});
  }

  call(cmd, args = {}, timeout = 15000) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Zeitüberschreitung: ' + cmd)); }, timeout);
      this.pending.set(id, { resolve, reject, timer });
      this.proc.stdin.write(JSON.stringify({ id, cmd, ...args }) + '\n');
    });
  }

  // Dauerzustände, die nach einem Neustart des Helfers erneut gesetzt werden.
  configure(cmd, args) { this.setup.set(cmd, args); return this.call(cmd, args).catch(() => {}); }

  stop() { this.stopped = true; try { this.proc.stdin.end(); } catch {} }
}
module.exports = new Helper();
