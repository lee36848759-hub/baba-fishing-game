// Node 24+, no external services. Run with node tests/raid-load.mjs
// --fast scales the simulation and client timers. --failover kills one worker.
// --lost-ack drops the first acknowledgement of each stage settlement.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { createCoordinator } from '../supabase/functions/baba-raid/coordinator.mjs';
import { fixture, listen, backend } from './raid-load-lib.mjs';

const speed = process.argv.includes('--fast') ? 8 : 1;
const failover = process.argv.includes('--failover');
const lostAck = process.argv.includes('--lost-ack');
const count = 10, seats = 3, clients = count * seats;
const origin = Date.now(), clock = () => origin + (Date.now() - origin) * speed;
const code = readFileSync(new URL('../rpg/raid/raid.js', import.meta.url), 'utf8');
const createLink = runInNewContext(code + '\ncreateRaidLink', {
  WebSocket, crypto, performance: { now: clock }, clearTimeout,
  setTimeout: (fn, ms) => setTimeout(fn, ms / speed)
});
const rooms = new Map(), links = [], live = new Set(), connected = new Map();
const { store, channel, calls } = backend(clock, rooms, lostAck);
const makeWorker = () => createCoordinator({ store, channel, clock, speed });
const workers = Array.from({ length: seats }, makeWorker);
let reconnects = 0, maxPlayers = 0, frames = 0, inputs = 0, winners = 0, hooks = 0, forced = false;
const finished = Promise.withResolvers();
const ids = Array.from({ length: count }, () => crypto.randomUUID());

const server = await listen(async (peer, roomNo, seat) => {
  // Only the test gateway uses synthetic identities. Every socket runs the
  // production UI transport and coordinator against isolated room doubles.
  const id = ids[roomNo], memberId = id + '-' + seat;
  const worker = workers[seat];
  connected.set(memberId, peer);
  peer.onmessage = async event => {
    peer.onmessage = null;
    try {
      const msg = JSON.parse(event.data);
      assert.equal(msg.op, 'join');
      assert.equal(msg.id, id);
      assert.equal(msg.sessionToken, memberId);
      await worker.attach(peer, { id, memberId, expires: Math.floor(clock() / 1000) + 600 });
      const handle = peer.onmessage;
      if (handle) peer.onmessage = e => { inputs++; handle.call(peer, e); };
    } catch (e) { finished.reject(e); }
  };
});

const probe = async () => {
  const start = performance.now();
  const res = await fetch('http://' + server.host + '/probe', { signal: AbortSignal.timeout(3000) });
  assert.equal((await res.json()).status, 'ok');
  return performance.now() - start;
};
function latency(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  return { n: sorted.length, p95ms: +sorted[Math.ceil(sorted.length * .95) - 1].toFixed(2),
    maxMs: +sorted.at(-1).toFixed(2) };
}
function startClient(roomNo, seat) {
  const id = ids[roomNo], memberId = id + '-' + seat;
  let stage1 = false, stage2 = false, done = false;
  const link = createLink({
    endpoint: 'http://' + server.host + '/' + roomNo + '/' + seat,
    session: async () => memberId,
    onLost() { live.delete(memberId); reconnects++; },
    onEnded() { finished.reject(Error('Missing terminal snapshot for ' + memberId)); },
    onStop(reason) { finished.reject(Error(reason)); },
    onState(g) {
      try {
        frames++;
        assert.equal(g.id, id);
        assert.equal(g.me, seat);
        assert.equal(g.party.length, seats);
        for (const [i, p] of g.party.entries()) {
          assert.ok(!('m' in p || 'rev' in p || 'attempt' in p));
          if (i !== seat) assert.equal(p.items?.length ?? 0, 0);
        }
        if (g.stage === 1) stage1 = true;
        if (g.stage === 2) stage2 = true;
        const me = g.party[seat];
        if (g.phase !== 'fight') {
          assert.equal(g.phase, 'win');
          assert.ok(stage1 && stage2 && !done && !me.down);
          assert.deepEqual([...me.items], ['stage1', 'stage2']);
          done = true; live.delete(memberId); link.stop();
          if (++winners === clients) finished.resolve();
          return;
        }
        live.add(memberId);
        maxPlayers = Math.max(maxPlayers, live.size);
        const rush = g.rush > g.t && (g.target === -1 || g.target === seat);
        const act = g.t < g.go ? 'hold' : rush || me.ten >= 54 ? 'drag' : 'reel';
        link.action(act);
        if ((g.t - g.go) % 60 >= 45 && link.hook()) hooks++;
      } catch (e) { finished.reject(e); }
    }
  });
  links.push(link); link.start(id);
}

const base = [], load = [];
let timer, cut, deadline, sampling = false;
try {
  // Warm up before measuring baseline. Probes are real local HTTP calls,
  // not claims about external network or production game latency.
  for (let i = 0; i < 5; i++) await probe();
  for (let i = 0; i < 100; i++) { base.push(await probe()); await sleep(20); }
  const start = clock(), tick = Math.floor(start / 250);
  for (const id of ids) rooms.set(id, fixture(id, tick));
  deadline = setTimeout(() => finished.reject(Error('Timeout, winners=' + winners)), 322000 / speed);
  timer = setInterval(async () => {
    if (sampling) return;
    sampling = true;
    try { load.push(await probe()); } catch (e) { finished.reject(e); }
    finally { sampling = false; }
  }, 20);
  for (let i = 0; i < count; i++) for (let seat = 0; seat < seats; seat++) startClient(i, seat);
  cut = setTimeout(() => {
    try {
      forced = true;
      if (failover) {
        const old = workers[0];
        workers[0] = makeWorker();
        old.shutdown();
        for (const id of ids) connected.get(id + '-0').close(1012);
      } else connected.get(ids[0] + '-2').close(1012);
    } catch (e) { finished.reject(e); }
  }, 8000 / speed);
  await finished.promise;
  const seconds = (clock() - start) / 1000;
  clearInterval(timer);
  while (sampling) await sleep(5);
  assert.equal(maxPlayers, clients);
  assert.ok(forced && reconnects > 0);
  assert.ok(hooks > 0 && inputs > 0);
  assert.ok(base.length && load.length);
  const rpcPerRoomSec = (calls.claims + calls.saves) / count / seconds;
  for (const r of rooms.values()) {
    assert.equal(r.game.phase, 'win');
    assert.deepEqual(r.awards, [1, 1]);
  }
  const turnovers = [...rooms.values()].filter(r => r.epoch > 1).length;
  console.log(JSON.stringify({
    scope: 'Node loopback WebSockets, synthetic seats, simulated storage and broadcast',
    speed, failover, lostAck, workers: seats, rooms: count, peakSockets: server.peak,
    simultaneousPlayers: maxPlayers, winningPlayers: winners, frames, inputs, hooks, reconnects,
    ownerTurnovers: turnovers, modeledAwardsPerStage: winners,
    simulationSeconds: +seconds.toFixed(2), ...calls,
    modeledDbCallsPerRoomSecond: +rpcPerRoomSec.toFixed(3),
    localHttpProbe: { before: latency(base), during: latency(load) }
  }, null, 2));
  if (failover) assert.ok(turnovers > 0);
  if (lostAck) assert.equal(calls.duplicates, 2 * count);
  assert.ok(rpcPerRoomSec <= .5, 'Exceeded half an RPC per party per second');
} finally {
  clearTimeout(cut); clearTimeout(deadline); clearInterval(timer);
  for (const link of links) link.stop();
  for (const w of workers) w.shutdown();
  server.close();
}
