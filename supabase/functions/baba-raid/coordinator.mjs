// One lease holder simulates the room. Other isolates only relay authenticated
// inputs and fan out snapshots. No database work in the per-input path.
import { advance, publicState } from './engine.mjs';

const TICK = 250, SAVE = 5000;
const ended = g => g.phase === 'win' || g.phase === 'loss';
const validMode = a => a === 'hold' || a === 'reel' || a === 'drag';
function drop(peer, code) { try { peer.close(code, 'raid'); } catch {} }
function write(peer, msg) {
  if (peer.readyState !== 1) return;
  if (peer.bufferedAmount > 65536) return drop(peer, 4010);
  try { peer.send(JSON.stringify(msg)); } catch { drop(peer, 4010); }
}
export function createCoordinator({ store, channel, clock = Date.now, speed = 1 }) {
  const rooms = new Map();
  function retire(r, code = 4010) {
    if (r.dead) return;
    r.dead = true; r.closeCode = code;
    clearInterval(r.timer);
    if (rooms.get(r.id) === r) rooms.delete(r.id);
    r.bus?.close();
    for (const c of r.clients) drop(c.peer, code);
    r.clients.clear();
  }
  function relay(r, data) {
    if (r.dead || !r.bus) return;
    try {
      Promise.resolve(r.bus.send({ ...data, sender:r.worker, epoch:r.epoch }))
        .catch(() => retire(r));
    } catch { retire(r); }
  }
  function deliver(r, game, acks) {
    for (const c of r.clients) {
      if (c.expires * 1000 <= clock()) { drop(c.peer,4001); continue; }
      write(c.peer, { ...publicState(game,c.seat,r.id), epoch:r.epoch, ack:acks[c.seat] || null });
    }
  }
  function publish(r) {
    if (r.dead) return;
    const { game, acks } = r;
    deliver(r,game,acks);
    // Server-only channel. No IDs, build revisions, attempt counters or unrolled loot.
    const frame = publicState(game,0,r.id);
    frame.party.forEach((p,i) => { p.items = game.party[i].items ?? []; });
    relay(r,{ kind:'frame', game:frame, acks:acks.slice(), order:++r.order });
    if (ended(game)) r.finished = clock();
  }
  function setClaim(r, reply, started) {
    if (reply.status === 'invalid') return retire(r,4003);
    if (reply.status === 'ended') {
      r.game=reply.game; r.epoch=reply.epoch; r.members=reply.game?.party.map(p=>p.m);
      if (reply.game && ended(reply.game)) deliver(r,reply.game,[]);
      else for (const {peer} of r.clients) write(peer,{type:'ended'});
      r.finished = clock();
      return;
    }
    if (!['owner','follower'].includes(reply.status)) throw Error('CLAIM_FAILED');
    r.owner = reply.status === 'owner';
    r.epoch = reply.epoch;
    r.seq = reply.seq;
    r.game = reply.game;
    r.members = r.game.party.map(p=>p.m);
    r.lastFrame = clock();
    r.leaseEnd = started + reply.leaseMs;
    r.nextSave = started + SAVE;
    r.acks = [];
    r.order = 0;
    r.commands.clear();
    r.pending = null;
  }
  async function checkLease(r) {
    if (r.dead || r.checking || !r.clients.size) return;
    r.checking=true;
    const start=clock();
    try {
      const c=r.clients.values().next().value;
      const reply=await store.claim(r.id,c.memberId,r.worker);
      if (!r.dead && !r.finished && reply.epoch >= r.epoch && (reply.status!=='follower' || r.lastFrame<start)) setClaim(r,reply,start);
      else if (reply.status==='invalid') retire(r,4003);
    } catch { retire(r); }
    finally { r.checking=false; }
  }
  // Retries use the exact same sequence and immutable snapshot. Never display
  // a new stage or rewards before that transaction has committed.
  async function persist(r) {
    if (r.saving || r.dead) return;
    const p=r.pending, started=clock();
    r.saving=true;
    try {
      const saved=await store.save(r.id,r.worker,r.epoch,p.seq,p.game);
      if (r.dead) return;
      if (saved.status!=='ok' || saved.seq!==p.seq) return retire(r);
      r.seq=p.seq;
      r.leaseEnd=started+saved.leaseMs;
      r.nextSave=p.first+SAVE;
      r.pending=null;
      if (p.critical) {
        r.game=saved.game;
        publish(r);
      }
    } catch {
      if (++p.retries>=3 || clock()>=r.leaseEnd) return retire(r);
      p.retryAt=clock()+150*p.retries;
    } finally { r.saving=false; }
  }
  function input(r, packet) {
    const { seat, act, hook, stage, cycle, at }=packet;
    if (!r.owner || r.finished || !Number.isInteger(seat) || seat<0 || seat>2 ||
      !validMode(act) || Math.abs(clock()-at)>1800 || r.game.party[seat].down) return;
    const prev=r.commands.get(seat);
    if (prev && prev.at>at) return;
    const next={seat,act,at};
    if (typeof hook==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(hook) &&
        Number.isInteger(cycle) && stage===r.game.stage && hook!==r.acks[seat])
      Object.assign(next,{hook,stage,cycle});
    else if (prev?.hook) Object.assign(next,{hook:prev.hook,stage:prev.stage,cycle:prev.cycle});
    r.commands.set(seat,next);
  }
  function receive(r,packet) {
    if (!packet || r.dead || r.finished || packet.sender===r.worker || packet.epoch<r.epoch) return;
    if (packet.kind==='input') {
      if (packet.epoch===r.epoch) input(r,packet);
      return;
    }
    if (packet.kind!=='frame' || !packet.game || !Number.isSafeInteger(packet.epoch)) return;
    if (packet.epoch>r.epoch) {
      if (r.owner) return retire(r);
      r.epoch=packet.epoch; r.order=0;
    }
    if (r.owner || packet.order<=r.order) return;
    r.order=packet.order;
    r.lastFrame=clock();
    r.game=packet.game;
    r.acks=packet.acks;
    deliver(r,r.game,r.acks);
    if (ended(r.game)) r.finished=clock();
  }
  function pulse(r) {
    const now=clock();
    if (r.finished) {
      if (now-r.finished>=600) retire(r,1000);
      return;
    }
    if (!r.owner) {
      if (!r.clients.size) return retire(r);
      if (now-r.lastFrame>1750 && now>r.leaseEnd+100) void checkLease(r);
      return;
    }
    if (now>=r.leaseEnd) return retire(r);
    if (r.pending) {
      if (!r.saving && now>=r.pending.retryAt) void persist(r);
      if (r.pending.critical || r.boundary) return;
    }
    if (r.boundary) {
      r.game=r.boundary; r.boundary=null;
      r.pending={seq:r.seq+1, game:r.game, first:now, critical:true, retries:0, retryAt:0};
      void persist(r);
      return;
    }
    const tick=Math.floor(now/TICK), original=r.game;
    if (tick<=original.t) return;
    let game=original;
    // Commands received during a tick apply at its boundary, before the next tick.
    for (const [seat, cmd] of r.commands) {
      r.commands.delete(seat);
      if (now-cmd.at>2000) continue;
      const at=Math.max(game.t,Math.min(tick,Math.floor(cmd.at/TICK)));
      const hook=!!cmd.hook && cmd.stage===game.stage && cmd.cycle===Math.floor((at-game.go)/60);
      if (cmd.hook) r.acks[seat]=cmd.hook;
      game=advance(game,at,seat,cmd.act,hook);
      if (game.stage!==original.stage || ended(game)) break;
    }
    if (game.stage===original.stage && !ended(game)) game=advance(game,tick);
    const critical=game.stage!==original.stage || ended(game);
    // If a regular checkpoint is still in flight, hold a boundary until it is acknowledged.
    if (critical && r.pending) {
      r.boundary=game;
      return;
    }
    r.game=game;
    const commit=critical;
    if (!r.pending && (commit || now>=r.nextSave)) {
      r.pending={seq:r.seq+1,game,first:now,critical:commit,retries:0,retryAt:0};
      void persist(r);
    }
    if (!commit) publish(r);
  }
  async function open(r,memberId) {
    const started=clock();
    const reply=await store.claim(r.id,memberId,r.worker);
    if (r.dead) return;
    setClaim(r,reply,started);
    if (r.dead) return;
    if (r.finished) return;
    const bus=await channel(r.id,packet=>receive(r,packet),()=>retire(r));
    if (r.dead) {bus.close();return;}
    r.bus=bus;
    r.timer=setInterval(()=>{try { pulse(r); } catch { retire(r); }},Math.max(1,Math.round(50/speed)));
  }
  async function attach(peer,{memberId,id,expires}) {
    if (expires*1000<=clock()) return drop(peer,4001);
    let r=rooms.get(id);
    if (!r) {
      r={id,worker:crypto.randomUUID(),clients:new Set(),commands:new Map(),acks:[],dead:false};
      rooms.set(id,r);
      r.ready=open(r,memberId).catch(()=>retire(r));
    }
    write(peer,{type:'wait'});
    await r.ready;
    if (r.dead) return drop(peer,r.closeCode || 4010);
    const seat=r.members?.indexOf(memberId)??-1;
    if (seat<0) return drop(peer,4003);
    if (r.finished) {
      if (r.game && ended(r.game)) write(peer,publicState(r.game,seat,id));
      else write(peer,{type:'ended'});
      if (!r.timer) retire(r);
      return drop(peer,1000);
    }
    if (peer.readyState!==1) return;
    for (const old of r.clients) if (old.seat===seat) {r.clients.delete(old);drop(old.peer,4003);}
    const c={peer,memberId,seat,expires};
    r.clients.add(c);
    peer.onclose=()=>r.clients.delete(c);
    peer.onerror=()=>drop(peer,4010);
    let window=clock(),count=0;
    peer.onmessage=e=>{
      if (r.dead || r.finished || !r.clients.has(c)) return;
      const at=clock();
      if (at>=expires*1000) return drop(peer,4001);
      if (at-window>=1000) {window=at; count=0;}
      if (++count>20 || typeof e.data!=='string' || e.data.length>400) return drop(peer,4002);
      let msg;
      try { msg=JSON.parse(e.data); } catch {return drop(peer,4002);}
      if (msg?.op!=='input' || !validMode(msg.act) || r.game.party[seat].down) return;
      const data={kind:'input',at,seat,act:msg.act,hook:msg.hook,stage:msg.stage,cycle:msg.cycle};
      if (r.owner) input(r,data); else relay(r,data);
    };
    if (!r.pending?.critical && (r.owner || r.order)) write(peer,{...publicState(r.game,seat,id),epoch:r.epoch,ack:r.acks[seat]||null});
  }
  return { attach,shutdown(){for (const r of rooms.values()) retire(r);} };
}
