'use strict';
// Verschlüsselter Gruppenraum über öffentliche MQTT-Vermittler. Die Vermittler sehen nur Zufallsnamen und verschlüsselte
// Pakete; lesen kann sie nur, wer den Einladungscode hat. Es wird nichts gespeichert und keine Adresse an Freunde verraten.
const crypto = require('crypto'); const { EventEmitter } = require('events');
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne I, O, 0, 1: 32 Zeichen = 5 Bit, 20 Zeichen = 100 Bit
const newCode = () => [...crypto.randomBytes(20)].map((b) => ABC[b & 31]).join('').replace(/(.{5})(?!$)/g, '$1-');
const findCode = (s) => { const m = String(s || '').toUpperCase().match(/(?<![A-Z0-9])([A-HJ-NP-Z2-9]{5}(?:-[A-HJ-NP-Z2-9]{5}){3})(?![A-Z0-9])/); return m ? m[1] : null; };
const keys = (code) => { const f = (info, n) => Buffer.from(crypto.hkdfSync('sha256', code.replace(/-/g, ''), 'schleimi-party-1', info, n)); return { topic: 'schleimi/1/' + f('raum', 16).toString('hex'), key: f('inhalt', 32) }; };
function seal(key, o) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), a = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), a]); }
function open(key, b) { if (b.length < 29 || b.length > 6000) return null; try { const d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); } catch { return null; } }

// ---- Kleinster nötiger Teil von MQTT 3.1.1 (QoS 0) ----
const len = (n) => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return Buffer.from(o); };
const str = (s) => { const b = Buffer.from(s); return Buffer.concat([Buffer.from([b.length >> 8, b.length & 255]), b]); };
const pkt = (h, ...p) => { const b = Buffer.concat(p); return Buffer.concat([Buffer.from([h]), len(b.length), b]); };
class Link extends EventEmitter {
  constructor(url, topic) { super(); this.url = url; this.topic = topic; this.wait = 1500; this.on_ = false; this.go(); }
  go() {
    if (this.dead) return; let ws; this.buf = Buffer.alloc(0); try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return this.again(); } ws.binaryType = 'arraybuffer'; const t = setTimeout(() => ws.close(), 12000);
    ws.onopen = () => ws.send(pkt(0x10, str('MQTT'), Buffer.from([4, 2, 0, 45]), str('s' + crypto.randomBytes(9).toString('hex'))));
    ws.onmessage = (e) => { this.seen = Date.now(); this.buf = Buffer.concat([this.buf, Buffer.from(e.data)]); if (this.buf.length > 65536) return ws.close(); this.read(() => { clearTimeout(t); }); };
    ws.onerror = () => {}; ws.onclose = () => { clearTimeout(t); clearInterval(this.ping); if (this.ws !== ws) return; if (this.on_) { this.on_ = false; this.emit('state', false); } this.again(); };
  }
  read(ok) {
    for (;;) {
      const b = this.buf; if (b.length < 2) return; let n = 0, m = 1, i = 1, x; do { if (i >= b.length) return; if (i > 4) return this.ws.close(); x = b[i++]; n += (x & 127) * m; m *= 128; } while (x & 128); if (b.length < i + n) return; const p = b.subarray(i, i + n), t = b[0] >> 4; this.buf = b.subarray(i + n);
      if (t === 2) { if (p[1] !== 0) return this.ws.close(); this.ws.send(pkt(0x82, Buffer.from([0, 1]), str(this.topic), Buffer.from([0]))); }
      else if (t === 9) { ok(); this.wait = 1500; this.on_ = true; this.emit('state', true); this.seen = Date.now(); clearInterval(this.ping); this.ping = setInterval(() => { if (Date.now() - this.seen > 70000) return this.ws.close(); try { this.ws.send(Buffer.from([0xc0, 0])); } catch { /* wird neu verbunden */ } }, 20000); }
      else if (t === 3) { const l = p.readUInt16BE(0); this.emit('data', p.subarray(2 + l + (b[0] & 6 ? 2 : 0))); }
    }
  }
  again() { if (!this.dead) this.tm = setTimeout(() => this.go(), (this.wait = Math.min(60000, this.wait * 1.7)) * (0.8 + Math.random() * 0.4)); }
  send(b) { if (this.on_ && this.ws.readyState === 1 && this.ws.bufferedAmount < 40000) this.ws.send(pkt(0x30, str(this.topic), b)); }
  close() { this.dead = true; clearTimeout(this.tm); clearInterval(this.ping); try { if (this.on_) this.ws.send(Buffer.from([0xe0, 0])); this.ws.close(); } catch { /* schon zu */ } }
}
// Raum: sendet an alle Vermittler, liefert jedes Paket genau einmal und nur in richtiger Reihenfolge je Absender
class Room extends EventEmitter {
  constructor(code, id, brokers = BROKERS) {
    super(); const k = keys(code); this.id = id; this.key = k.key; this.n = 0; this.last = new Map();
    this.links = brokers.map((u) => { const l = new Link(u, k.topic); l.on('data', (b) => this.got(b)); l.on('state', () => this.emit('state', this.online())); return l; });
  }
  online() { return this.links.some((l) => l.on_); }
  got(b) { const o = open(this.key, Buffer.from(b)); if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.f !== 'string' || !/^[0-9a-f]{16}$/.test(o.f) || o.f === this.id || !Number.isSafeInteger(o.n)) return; const p = this.last.get(o.f); if (p !== undefined && o.n <= p) return; if (Math.abs(o.n / 64 - Date.now()) > 26 * 3600e3) return; if (p === undefined && this.last.size > 60) return; this.last.set(o.f, o.n); this.emit('msg', o); }
  send(o) { this.n = Math.max(this.n + 1, Date.now() * 64); const b = seal(this.key, { ...o, f: this.id, n: this.n }); for (const l of this.links) l.send(b); }
  close() { for (const l of this.links) l.close(); this.removeAllListeners(); }
}
module.exports = { Room, newCode, findCode, seal, open, keys, BROKERS };
