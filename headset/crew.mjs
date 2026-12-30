// The crew's door. Runs on the computer that has the agent, serves the headset pages, and passes messages between the set
// and one agent, both ways, without reading them. The agent speaks ACP on its standard input and output; a phone can't start
// a program, so this does.
//
//   node headset/crew.mjs                          Claude, through its ACP adapter
//   node headset/crew.mjs -- some-agent --acp      any other agent that speaks ACP
//
// It listens on this computer only. To reach it from a phone on a USB cable: adb reverse tcp:8791 tcp:8791, then open the
// link it prints on the phone. The key in the link is new each time, and nobody without it can start an agent here.
import { createServer } from 'node:http'; import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'; import { spawn } from 'node:child_process'; import { readFile } from 'node:fs/promises'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url'; import { extname, join, normalize, sep } from 'node:path';
const cut = process.argv.indexOf('--'), agent = cut > 0 ? process.argv.slice(cut + 1) : ['npx', '-y', '@agentclientprotocol/claude-agent-acp'], port = +(process.env.PORT ?? 8791), key = randomBytes(18).toString('base64url'), root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }, open = ['headset/', 'greenstone/3d/js/dmml.js'];

const server = createServer(async (q, r) => {
  let path; try { path = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1); } catch { r.writeHead(400); return r.end(); }
  const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path)); const mine = file.slice(root.length).split(sep).join('/');
  if (q.method !== 'GET' || !file.startsWith(root) || !open.some(o => mine.startsWith(o)) || !types[extname(file)]) { r.writeHead(404); return r.end(); }
  try { const body = await readFile(file); r.writeHead(200, { 'content-type': types[extname(file)], 'cache-control': 'no-store' }); r.end(body); } catch { r.writeHead(404); r.end(); }
});

server.on('upgrade', (q, socket) => {
  if (!URL.canParse(q.url, 'http://x') || !URL.canParse(q.headers.origin ?? '')) return socket.destroy(); const u = new URL(q.url, 'http://x'), given = Buffer.from(u.searchParams.get('key') ?? ''), want = Buffer.from(key), no = () => socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); socket.on('error', () => {});
  if (u.pathname !== '/crew' || given.length !== want.length || !timingSafeEqual(given, want) || new URL(q.headers.origin).host !== q.headers.host) return no(); // the page this program served, and no other page in that browser
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`); socket.setNoDelay(true);
  const say = (text, op = 1) => { if (socket.destroyed) return; const b = Buffer.from(text), n = b.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x80 | op, 127]), (() => { const l = Buffer.alloc(8); l.writeBigUInt64BE(BigInt(n)); return l; })()]); socket.write(Buffer.concat([h, b])); };
  const cwd = mkdtempSync(join(tmpdir(), 'set-')), a = spawn(agent[0], agent.slice(1), { cwd, stdio: ['pipe', 'pipe', 'pipe'], shell: process.platform === 'win32' }); let line = '', log = ''; console.log('Someone’s on the set. Starting the agent.'); // an empty folder of its own
  a.on('error', e => { console.log(`The agent wouldn’t start: ${e.message}`); socket.end(); }); a.stdin.on('error', () => {}); a.stderr.on('data', d => { log = (log + d).slice(-4000); if (process.env.LOUD) process.stderr.write(d); }); a.on('exit', code => { console.log(`The agent’s gone${code ? ` (${code}). The last it said:\n${log}` : '.'}`); socket.end(); });
  a.stdout.setEncoding('utf8'); a.stdout.on('data', d => { line += d; let i; while ((i = line.indexOf('\n')) >= 0) { const m = line.slice(0, i).trim(); line = line.slice(i + 1); if (m) say(m); } });
  say(JSON.stringify({ jsonrpc: '2.0', method: '_crew/hello', params: { cwd, agent: agent.at(-1) } }));
  let buf = Buffer.alloc(0), parts = []; const beat = setInterval(() => say('', 9), 20000), bye = () => { clearInterval(beat); a.stdin.end(); setTimeout(() => a.kill(), 1500); }; // most agents leave when nobody's talking to them; the rest are shown out
  socket.on('close', bye); socket.on('end', () => socket.end());
  socket.on('data', d => {
    buf = Buffer.concat([buf, d]); if (buf.length > 16e6) return socket.destroy();
    for (;;) {
      if (buf.length < 2) return; const op = buf[0] & 15, fin = buf[0] & 128; let n = buf[1] & 127, at = 2; if (!(buf[1] & 128)) return socket.destroy(); if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); at = 10; } if (n > 16e6) return socket.destroy(); if (buf.length < at + 4 + n) return;
      const mask = buf.subarray(at, at + 4), body = Buffer.from(buf.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) body[i] ^= mask[i & 3]; buf = buf.subarray(at + 4 + n);
      if (op === 8) { say(body.subarray(0, 2), 8); return socket.end(); } if (op === 9) { say(body, 10); continue; } if (op === 10) continue; parts.push(body); if (fin) { a.stdin.write(`${Buffer.concat(parts).toString().replace(/\r?\n/g, ' ')}\n`); parts = []; }
    }
  });
});
server.listen(port, '127.0.0.1', () => { const l = `http://localhost:${server.address().port}/headset/set/?crew=${key}`; console.log(`The set, with a crew (${agent.join(' ')}):\n${l}`); });
