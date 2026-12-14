// Match baba_raid.advance. All clocks are absolute server ticks (250 ms).
// Settle a change of stage or phase before publishing it or advancing again.
const HEARTBEAT_TICKS = 8;
const CYCLE = 60;
const MAX_START = 44;

function startRush(g) {
  const hp = g.hp * 10;
  const phase = hp <= g.max ? 4 : hp <= 4 * g.max ? 3 : hp <= 7 * g.max ? 2 : 1;
  g.wave++;
  const all = phase === 1 || phase === 4 || (phase === 3 && g.wave % 2 === 0);
  g.target = all ? -1 : (g.wave - 1) % 3;
  if (g.target >= 0 && g.party[g.target].down) g.target = -1;
  g.rush = g.t + (phase === 4 ? 24 : phase === 3 ? 17 : 14);
  g.next = g.rush + [0, 46, 36, 23, 16][phase];
}

function simulateTick(g) {
  if (g.t >= g.next && g.t >= g.stun) startRush(g);
  let alive = 0, counter = 0;
  for (let seat = 0; seat < g.party.length; seat++) {
    const p = g.party[seat];
    if (p.down) continue;
    const online = g.t - p.seen <= HEARTBEAT_TICKS;
    const act = online ? p.act : 'hold';
    const rushing = g.t < g.rush && g.t >= g.stun;
    if (rushing && (g.target === -1 || g.target === seat)) {
      if (act === 'drag') {
        p.ten -= 6;
        p.guard += 3;
        p.score += 3;
      } else {
        p.ten += act === 'reel' ? 10 : 6;
        p.hp -= 2;
      }
    } else if (act === 'reel') {
      const damage = Math.min(g.hp, p.power + (g.t < g.stun ? 2 : 0));
      g.hp -= damage;
      p.damage += damage;
      p.score += damage;
      if (g.t >= g.stun) p.ten += 2;
      if (p.ten > 82) p.hp--;
      if (g.t < g.rush && g.target >= 0) {
        counter++;
        p.help += 2;
        p.score += 2;
      }
    } else {
      p.ten -= act === 'drag' ? 7 : 2;
      if (online && g.t % 3 === 0) p.hp = Math.min(p.vital, p.hp + 1);
    }
    // Evaluate the raw tick before clamping. The server's equipped reel and
    // the last activation tick travel with this angler in every checkpoint.
    const protectedLine = p.electricResetAt == null && (p.reel === 'electricReel' || p.reel === 'lab_electricReel');
    if (protectedLine && p.ten > 100) {
      p.ten = 0;
      p.electricResetAt = g.t;
    }
    p.ten = Math.max(0, Math.min(p.ten, 100));
    const snapped = !protectedLine && p.ten >= 100;
    if (snapped || p.hp <= 0) {
      p.down = 1;
      p.hp = 0;
      p.cause = snapped ? 'line' : 'hp';
      p.act = 'hold';
      p.mark = -1;
    } else alive++;
  }
  if (counter === 2) g.rush = Math.max(g.t + 1, g.rush - 1);
  return alive;
}

function applyInput(g, seat, mode, hook, uptoTick) {
  const p = g.party[seat];
  p.seen = uptoTick;
  p.act = !p.down && (mode === 'reel' || mode === 'drag') ? mode : 'hold';
  if (!hook || p.down || g.t < g.go || g.t >= g.end || g.hp <= 0) return;
  const elapsed = g.t - g.go;
  const cycle = Math.floor(elapsed / CYCLE);
  if (p.cycle >= cycle) return;
  const max = elapsed % CYCLE >= MAX_START;
  const damage = Math.min(g.hp, max ? 92 : 29);
  p.cycle = cycle;
  p.mark = max ? g.t : -1;
  p.damage += damage;
  p.score += damage;
  g.hp -= damage;
  if (max && g.hp > 0 && g.party.every(member => member.mark >= g.t - 12)) {
    const bonus = Math.min(100, Math.floor(g.hp / 3));
    g.hp -= 3 * bonus;
    for (const member of g.party) {
      member.damage += bonus;
      member.score += bonus;
      member.mark = -1;
    }
    g.stun = g.t + 40;
    g.rush = g.t;
    g.next = g.stun + 16;
  }
}

// Call with seat=-1 to advance the clock without refreshing anyone's input.
// A control becomes effective *after* elapsed ticks, never retroactively.
export function advance(game, uptoTick, seat = -1, mode = 'hold', hook = false) {
  if (!Number.isSafeInteger(uptoTick)) throw new RangeError('RAID_TICK');
  if (game.phase !== 'fight') return { ...game };
  const g = { ...game, party: game.party.map(p => ({ ...p })) };
  if (uptoTick < g.t) return g;
  if (uptoTick >= g.end && uptoTick - g.t > 32) {
    return { ...g, phase: 'loss', reason: 'time', t: g.end };
  }
  g.t = Math.max(g.t, uptoTick - 40);
  while (g.t < Math.min(uptoTick, g.end)) {
    g.t++;
    if (g.t < g.go) continue;
    if (!simulateTick(g)) {
      // The SQL loss response preserves the last published wave metadata.
      return { ...game, party: g.party, hp: g.hp, t: g.t, phase: 'loss', reason: 'lines' };
    }
    if (g.hp <= 0) break;
  }
  if (Number.isInteger(seat) && seat >= 0 && seat < g.party.length) {
    applyInput(g, seat, mode, hook === true, uptoTick);
  }
  if (g.hp <= 0 && g.stage === 2) return { ...g, phase: 'win' };
  if (g.t >= g.end) return { ...g, phase: 'loss', reason: 'time' };
  if (g.hp <= 0) {
    for (const p of g.party) {
      if (p.down) continue;
      delete p.electricResetAt;
      Object.assign(p, { hp: p.vital, ten: 15, mark: -1, cycle: -1, act: 'hold' });
    }
    return { ...g, stage: 2, hp: 6400, max: 6400, go: g.t + 16, next: g.t + 52,
      stun: 0, rush: 0, wave: 0, target: -1 };
  }
  return g;
}

// Only allow fields required by combat and the results screen. Never spread
// internal state into a frame, including data restored from a checkpoint.
const gameKeys = ['phase','stage','fish','boss','hp','max','t','go','end','rush','next','target','wave','stun','reason'];
const memberKeys = ['n','hero','lv','rod','reel','vital','seen','act','hp','ten','guard','damage','help',
  'score','down','cause','mark','cycle','rank','coins','xp','electricResetAt'];
function pick(data, keys) {
  const view = {};
  for (const key of keys) {
    if (Object.hasOwn(data, key)) view[key] = data[key];
  }
  return view;
}

export function publicState(game, seat, roomId) {
  if (!['fight','win','loss'].includes(game.phase)) throw new Error('RAID_PHASE');
  if (!Number.isInteger(seat) || seat < 0 || seat >= game.party.length) throw new RangeError('RAID_SEAT');
  const party = game.party.map((p, i) => ({
    ...pick(p, memberKeys),
    items: i === seat ? [...(p.items ?? [])] : [],
  }));
  return { ...pick(game, gameKeys), id: roomId, now: game.t, me: seat, party };
}
