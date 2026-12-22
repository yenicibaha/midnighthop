// Minimal WebSocket server side (RFC 6455): small text messages only, no extensions, no fragmentation.
import { createHash } from 'node:crypto';
const MAX = 512;
export function accept(req, socket, head, onOpen) {
  const key = req.headers['sec-websocket-key']; let origin; try { origin = new URL(req.headers.origin).host; } catch {}
  // The Origin check stops other sites from opening a socket with this visitor's cookie.
  if (!/^[+/0-9A-Za-z]{22}==$/.test(key ?? '') || req.headers['sec-websocket-version'] !== '13' || origin !== req.headers.host) { socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); return; }
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
  socket.setNoDelay(true); socket.setTimeout(45000);
  let buf = Buffer.alloc(0), open = true;
  const frame = (op, data) => { const n = data.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })(); return Buffer.concat([h, data]); };
  const end = () => { if (!open) return; open = false; clearInterval(ping); socket.destroy(); ws.onclose?.(); };
  const ws = {
    send(o) { if (open) socket.write(frame(1, Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)))); },
    // Snapshots are disposable: skip them for a client that is not keeping up.
    get behind() { return socket.writableLength > 48000; },
    close() { if (open) { socket.write(frame(8, Buffer.alloc(0))); end(); } },
  };
  const ping = setInterval(() => socket.write(frame(9, Buffer.alloc(0))), 15000);
  const read = d => {
    buf = Buffer.concat([buf, d]);
    while (open && buf.length >= 6) {
      const op = buf[0] & 15; let n = buf[1] & 127, o = 2; if (!(buf[0] & 0x80) || !(buf[1] & 0x80) || n === 127) return end();
      if (n === 126) { n = buf.readUInt16BE(2); o = 4; } if (n > MAX) return end(); if (buf.length < o + 4 + n) return;
      const mask = buf.subarray(o, o + 4), body = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) body[i] ^= mask[i & 3]; buf = buf.subarray(o + 4 + n);
      if (op === 8) return ws.close(); if (op === 9) socket.write(frame(10, body)); if (op === 1) { let m; try { m = JSON.parse(body); } catch { return end(); } if (m && typeof m === 'object') ws.onmessage?.(m); }
    }
  };
  socket.on('data', read); socket.on('error', end); socket.on('close', end); socket.on('timeout', end); onOpen(ws); if (head.length) read(head);
}
