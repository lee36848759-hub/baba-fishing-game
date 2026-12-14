// Loopback only. No production URLs, credentials, member profiles or RPCs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

// Tiny server peer for Node's built-in WebSocket clients. The traffic in this
// test is just short, masked, unfragmented text messages and control frames.
function serverPeer(socket, onClose) {
  let buffer = Buffer.alloc(0);
  const write = (opcode, body) => {
    const data = Buffer.from(body);
    const header = Buffer.from(data.length < 126 ? [128 | opcode, data.length] :
      [128 | opcode, 126, data.length >> 8, data.length & 255]);
    assert.ok(data.length < 65536);
    if (peer.readyState === 1) socket.write(Buffer.concat([header, data]));
  };
  const peer = {
    readyState: 1, get bufferedAmount() { return socket.writableLength; },
    send(text) { write(1, text); },
    close(code = 1000, reason = '') {
      if (peer.readyState !== 1) return;
      write(8, Buffer.concat([Buffer.from([code >> 8, code & 255]), Buffer.from(reason)]));
      peer.readyState = 2;
      socket.end();
    }
  };
  socket.on('error', e => peer.onerror?.(e));
  socket.on('close', () => { peer.readyState = 3; onClose(); peer.onclose?.({}); });
  socket.on('data', chunk => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2 && peer.readyState === 1) {
      const opcode = buffer[0] & 15, size = buffer[1] & 127;
      if (!(buffer[0] & 128) || !(buffer[1] & 128) || size === 127) return peer.close(1002);
      if (size === 126 && buffer.length < 4) return;
      const start = size === 126 ? 4 : 2;
      const n = size === 126 ? buffer.readUInt16BE(2) : size;
      if (buffer.length < start + 4 + n) return;
      const mask = buffer.subarray(start, start + 4);
      const data = buffer.subarray(start + 4, start + 4 + n);
      buffer = buffer.subarray(start + 4 + n);
      for (let i = 0; i < n; i++) data[i] ^= mask[i % 4];
      if (opcode === 8) return peer.close();
      if (opcode === 9) write(10, data);
      else if (opcode === 1) peer.onmessage?.({ data: data.toString() });
      else return peer.close(1002);
    }
  });
  return peer;
}

export async function listen(onPeer) {
  const sockets = new Set();
  let peak = 0;
  // Same event loop as the coordinators. Does not model a DB-backed API.
  const server = createServer((req, res) => {
    if (req.url !== '/probe') return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', stamina: 20, locations: ['pier', 'sea'] }));
  });
  server.on('upgrade', (req, socket, head) => {
    const key = req.headers['sec-websocket-key'];
    if (!key || !/^\/\d+\/[012]$/.test(req.url)) return socket.destroy();
    const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.setNoDelay(true);
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n');
    sockets.add(socket);
    peak = Math.max(peak, sockets.size);
    const peer = serverPeer(socket, () => sockets.delete(socket));
    const [, room, seat] = req.url.split('/');
    onPeer(peer, Number(room), Number(seat)).catch(err => { console.error(err); peer.close(1011); });
    if (head.length) socket.unshift(head);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    host: '127.0.0.1:' + server.address().port, get peak() { return peak; },
    close() { for (const s of sockets) s.destroy(); server.close(); }
  };
}

export function fixture(id, tick) {
  return {
    id, owner: null, until: 0, epoch: 0, seq: 0, awards: [0, 0],
    game: {
      party: Array.from({ length: 3 }, (_, i) => ({
        m: id + '-' + i, n: 'bot-' + i, hero: 'test', lv: 100, rev: 1, attempt: 1,
        ready: true, seen: tick, power: 6, vital: 150, hp: 150, act: 'hold', ten: 18,
        guard: 0, damage: 0, help: 0, score: 0, down: 0, mark: -1, cycle: -1, items: []
      })),
      t: tick, go: tick + 16, end: tick + 1216, phase: 'fight', stage: 1,
      fish: 'test-fish', boss: 'test-boss', hp: 1900, max: 1900,
      next: tick + 56, wave: 0, target: -1, rush: 0, stun: 0
    }
  };
}

// Isolated doubles. Count calls at the boundary where a real RPC would occur.
// The production SQL must be independently checked for atomic settlement.
export function backend(clock, rooms, lostAck) {
  const calls = { claims: 0, saves: 0, duplicates: 0, broadcasts: 0 };
  const channels = new Map();
  const grant = (r, status) => ({
    status, game: structuredClone(r.game), seq: r.seq, epoch: r.epoch, leaseMs: r.until - clock()
  });
  const store = {
    async claim(id, memberId, worker) {
      calls.claims++;
      const r = rooms.get(id);
      if (!r?.game.party.some(p => p.m === memberId)) return { status: 'invalid' };
      if (r.game.phase !== 'fight') return grant(r, 'ended');
      if (!r.owner || clock() >= r.until) {
        r.owner = worker; r.epoch++; r.seq = 0; r.until = clock() + 8000;
      }
      return grant(r, r.owner === worker ? 'owner' : 'follower');
    },
    async save(id, worker, epoch, seq, game) {
      calls.saves++;
      const r = rooms.get(id);
      if (worker !== r.owner || epoch !== r.epoch || seq < r.seq) return { status: 'lost' };
      if (seq === r.seq) { calls.duplicates++; return grant(r, 'ok'); }
      if (clock() >= r.until || r.game.phase !== 'fight' || seq !== r.seq + 1) return { status: 'lost' };
      assert.ok(game.t >= r.game.t && game.end === r.game.end);
      const next = structuredClone(game);
      const transition = r.game.stage === 1 && next.stage === 2;
      if (transition) {
        r.awards[0]++;
        for (const p of next.party) if (!p.down) p.items.push('stage1');
      }
      if (next.phase === 'win') {
        r.awards[1]++;
        for (const p of next.party) if (!p.down) p.items.push('stage2');
      }
      r.seq = seq; r.game = next; r.until = clock() + 8000;
      // Simulate successful transaction commit with a lost response, once per reward.
      if (lostAck && (transition || next.phase === 'win')) throw Error('TEST_ACK_DROPPED');
      return grant(r, 'ok');
    }
  };
  async function channel(id, receive) {
    if (!channels.has(id)) channels.set(id, new Set());
    const group = channels.get(id);
    group.add(receive);
    return {
      send(packet) {
        calls.broadcasts++;
        const data = JSON.stringify(packet);
        for (const other of group) if (other !== receive) {
          setImmediate(() => { if (group.has(other)) other(JSON.parse(data)); });
        }
      },
      close() { group.delete(receive); }
    };
  }
  return { store, channel, calls };
}
