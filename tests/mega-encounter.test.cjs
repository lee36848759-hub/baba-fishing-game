const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const model = fs.readFileSync(path.join(root, 'rpg/model.js'), 'utf8');
class FixedDate extends Date {
  static now() { return Date.UTC(2026, 11, 9, 16, 0, 0); } // 01:00 KST, outside Bungman hours.
}
const context = vm.createContext({ Date: FixedDate });
vm.runInContext(model + '\n' + fs.readFileSync(path.join(root, 'rpg/fish.js'), 'utf8') +
  '\n;globalThis.subject = { RPG, waters, profiles };', context);
const { RPG, waters, profiles } = context.subject;
// The two scripted champions on the crossing are tested in black-sea-roll.
const locations = Object.keys(waters).filter(location => location !== 'blackRoad');
const plain = value => JSON.parse(JSON.stringify(value));
const NEVER_MEGA = () => 0.999999;

function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let n = Math.imul(t ^ (t >>> 15), t | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function account(seed = 1) {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'nami');
  const hero = RPG.current(state);
  hero.xp = RPG.xpForLevel(100);
  hero.jig = ['j0', 'lureJig', 'devilJig'][seed % 3];
  if (seed % 2) { hero.rod = 'deepSeaRod'; hero.reel = 'rainbowReel'; }
  if (seed % 5 === 0) hero.slots[0] = 'a2';
  return state;
}

function encounter(location, { boss = false, tail = 0.5, jig = 'j0', megaDraw = 0, factorDraw = 0.5, burstDraw = 0.5, rod = 'deepSeaRod', books = 0, bonuses = false, pools = waters } = {}) {
  const state = account();
  const hero = RPG.current(state);
  hero.jig = jig;
  hero.rod = rod;
  for (let i = 0; i < books; i++) hero.slots[i] = 'a6';
  if (bonuses) { hero.pants = 'blackShorts'; hero.slots[0] = 'metalNecklace'; }
  let ordinaryCalls = 0, megaCalls = 0;
  const fish = RPG.roll(state, location, pools, profiles,
    () => ordinaryCalls++ === 0 ? (boss ? 0 : 0.999999) : tail,
    false,
    () => {
      const i = megaCalls++;
      return i === 0 ? megaDraw : i === 1 ? factorDraw : i === 2 ? burstDraw : 0.5;
    });
  return { state, hero, fish, ordinaryCalls, megaCalls };
}

test('every non-scripted point uses one exclusive 6% Mega and 1.5% Ultra draw after its ordinary catch', () => {
  assert.equal(locations.length, 13);
  assert.equal(RPG.megaChance, 0.06);
  assert.equal(RPG.ultraChance, 0.015);
  for (const location of locations) {
    for (const [draw, grade] of [[0, 'mega'], [0.06 - 1e-12, 'mega'], [0.06, 'ultra'], [0.075 - 1e-12, 'ultra'], [0.075, 'normal'], [0.999999, 'normal']]) {
      const result = encounter(location, { megaDraw: draw });
      assert.deepEqual([!!result.fish.mega, !!result.fish.ultra], [grade === 'mega', grade === 'ultra'], `${location}: ${draw}`);
      if (grade === 'normal') assert.equal(result.megaCalls, 1, 'a failed encounter roll has no extra size or rush rolls');
    }
  }
});

test('mega catches exceed ordinary local caps, keep their species and class, and update value and score', () => {
  for (const location of locations) for (const boss of [false, true]) {
    const normal = encounter(location, { boss, megaDraw: 0.999999, bonuses: true });
    for (const factorDraw of [0, 0.999999]) {
      const mega = encounter(location, { boss, factorDraw, bonuses: true });
      const f = mega.fish, before = normal.fish;
      const scale = location === 'mystery' ? 2.09 : ['lighthouse', 'sunkenGate', 'dreamIsland', 'blackSea', 'descendantsSea'].includes(location) ? 2 : 1;
      assert.equal(f.name, before.name);
      assert.equal(f.boss, before.boss);
      assert.equal(f.champion, before.champion);
      assert.equal(f.trophy, before.trophy);
      assert.equal(f.large, true);
      assert.ok(f.cm >= Math.round(profiles[f.name][1] * scale * 3));
      assert.ok(f.cm >= Math.round(before.cm * 1.5));
      assert.ok(f.kg >= Math.round(before.kg * 1.5 ** 2.4 * 100) / 100);
      assert.equal(f.score, Math.round(f.kg * 100) + f.cm * 10);
      assert.ok(f.megaPower >= 5 && f.megaPower < 7);
      assert.ok(f.burstDuration >= 10 && f.burstDuration < 16);
      assert.equal(f.overload, false, 'mega catches never carry a predetermined landing failure');
      assert.equal(f.needsDrag, false);
      assert.equal(f.deferredOverload, false);
      if (f.coinBag) {
        assert.equal(f.price, 0);
        assert.equal(f.coinBonus, 150);
      } else {
        assert.ok(f.price > before.price);
        assert.equal(f.coinBonus, Math.floor(f.price * 0.05) + Math.floor(f.price / 10));
      }
      assert.deepEqual(plain(mega.state), plain(normal.state), 'the rare class adds no trip wear or inventory side effect');
    }
  }
});

test('the default RNG rolls mega after legacy loot and before cursed gear and forge stones', () => {
  for (const location of locations) {
    const seed = 137, beforeState = account(seed), beforeRandom = seeded(seed);
    let ordinaryCalls = 0;
    const ordinary = RPG.roll(beforeState, location, waters, profiles, () => { ordinaryCalls++; return beforeRandom(); }, false, NEVER_MEGA);
    // Measure the forced mega sequence, then splice those draws before the
    // trailing rewards. Every landed fish rolls a ring and a stone and eligible points
    // also roll one cursed treasure per fish.
    const trailingRolls = RPG.landedFish(ordinary).length * (2 + Number(RPG.cursedPoint(location)));
    const megaAt = ordinaryCalls - trailingRolls;
    let megaCalls = 0;
    RPG.roll(account(seed), location, waters, profiles, seeded(seed), false, () => megaCalls++ === 0 ? 0 : 0.5);
    const afterState = account(seed), afterRandom = seeded(seed);
    let calls = 0;
    const mega = RPG.roll(afterState, location, waters, profiles, () => {
      const i = calls++;
      if (i >= megaAt && i < megaAt + megaCalls) return i === megaAt ? 0 : 0.5;
      return afterRandom();
    });
    assert.equal(mega.mega, true, location);
    assert.equal(mega.name, ordinary.name);
    for (const field of ['drop', 'extraDrop', 'kingdomDrops', 'papaPass', 'rodDamage', 'secondFish'])
      assert.deepEqual(plain(mega[field] ?? null), plain(ordinary[field] ?? null), `${location}: ${field}`);
    assert.deepEqual(plain(afterState), plain(beforeState), location);
    assert.ok(calls > ordinaryCalls + 1);
    assert.equal(calls, ordinaryCalls + megaCalls);
  }
});

test('a lure-jig mega catch changes only the fish being fought and preserves both fishes rewards', () => {
  for (const location of locations) {
    const options = { tail: 0, jig: 'lureJig' };
    const ordinary = encounter(location, { ...options, megaDraw: 0.999999 });
    const mega = encounter(location, options);
    assert.equal(mega.fish.doubleHit, true, location);
    assert.equal(mega.fish.mega, true);
    assert.equal(mega.fish.secondFish.mega, undefined);
    assert.deepEqual(plain(mega.fish.secondFish), plain(ordinary.fish.secondFish));
    for (const field of ['drop', 'extraDrop', 'kingdomDrops', 'papaPass', 'rodDamage'])
      assert.deepEqual(plain(mega.fish[field] ?? null), plain(ordinary.fish[field] ?? null), `${location}: ${field}`);
    assert.deepEqual(plain(mega.state), plain(ordinary.state));
  }
});

test('rod limits raise mega pressure instead of forcing a loss, and the devil jig retains its first stun', () => {
  const ordinary = encounter('fishing', { megaDraw: 0.999999 });
  const mega = encounter('fishing');
  assert.equal(mega.fish.megaPressure, 1, 'a strong rod absorbs a small mega without extra pressure');
  assert.ok(mega.fish.kg > ordinary.fish.kg);
  const medium = encounter('fishing', { rod: 'rodS9' });
  assert.equal(medium.fish.megaPressure, 1.15, 'a peak just above the rod limit adds moderate pressure');
  const weak = encounter('fishing', { rod: null });
  assert.equal(weak.fish.megaPressure, 1.35, 'starter gear faces the greatest pressure');
  const large = encounter('dreamIsland');
  assert.equal(large.fish.megaPressure, 1.35, 'a massive mega pressures even high-end gear');
  const stunned = encounter('dreamIsland', { jig: 'devilJig', tail: 0 });
  assert.equal(stunned.fish.firstStun, true);
  assert.equal(stunned.fish.megaPressure, 1.35);
  for (const result of [mega, medium, weak, large, stunned]) {
    assert.equal(result.fish.overload, false);
    assert.equal(result.fish.needsDrag, false);
    assert.equal(result.fish.deferredOverload, false);
  }
});

test('landing retains the mega label, value and item rewards and gives five experience even to mega bosses', () => {
  for (const location of locations) for (const boss of [false, true]) {
    const mega = encounter(location, { boss, tail: 0 });
    const ordinary = encounter(location, { boss, tail: 0, megaDraw: 0.999999 });
    const xp = mega.hero.xp;
    RPG.land(mega.state, mega.fish);
    RPG.land(ordinary.state, ordinary.fish);
    assert.equal(mega.hero.xp - xp, 5);
    assert.equal(ordinary.hero.xp - xp, ordinary.fish.boss ? 3 : ordinary.fish.champion ? 2 : 1);
    assert.deepEqual(plain(mega.hero.bag), plain(ordinary.hero.bag));
    if (!mega.fish.coinBag) {
      const saved = mega.hero.fish.at(-1);
      assert.equal(saved.mega, true);
      assert.equal(saved.price, mega.fish.price);
      assert.equal(saved.kg, mega.fish.kg);
      assert.equal(saved.cm, mega.fish.cm);
      assert.equal(saved.name, mega.fish.name);
    }
  }
});

test('mega experience adds to a second catch and the existing fifth-fish book bonus', () => {
  const { state, hero, fish } = encounter('fishing', { jig: 'lureJig', tail: 0, books: 2 });
  assert.equal(fish.doubleHit, true);
  assert.equal(fish.book, 2);
  assert.equal(fish.secondFish.mega, undefined);
  hero.book = 4;
  const xp = hero.xp;
  const secondExperience = fish.secondFish.boss ? 3 : fish.secondFish.champion ? 2 : 1;
  RPG.land(state, fish);
  assert.equal(hero.xp - xp, 5 + secondExperience + 2);
  assert.equal(hero.book, 6);
});

test('lure jig double-hit chance remains 10%, with separate results for both fish', () => {
  for (const [draw, expected] of [[0.099999, true], [0.1, false]]) {
    const { state, hero, fish } = encounter('fishing', { jig: 'lureJig', tail: draw, megaDraw: 1 });
    assert.equal(fish.doubleHit, expected);
    assert.equal(Boolean(fish.secondFish), expected);
    const caught = expected ? [fish, fish.secondFish] : [fish];
    const xp = hero.xp, count = hero.count;
    RPG.land(state, fish);
    assert.equal(hero.count - count, caught.length);
    assert.equal(hero.xp - xp, caught.reduce((total, f) => total + (f.boss ? 3 : f.champion ? 2 : 1), 0));
    assert.deepEqual(plain(hero.fish.map(f => [f.name, f.kg, f.cm, f.price])),
      caught.map(f => [f.name, f.kg, f.cm, f.price]));
  }
});

test('every catalogue species at maximum mega size stays within database weight and score limits', () => {
  let count = 0;
  for (const location of locations) for (const name of waters[location]) {
    const bosses = waters[location].slice(0, location === 'descendantsSea' ? 0 : location === 'scylla' ? 2 : 1);
    const pools = { ...waters, [location]: [...bosses, name] };
    const { fish } = encounter(location, { pools, tail: 0.999999, factorDraw: 0.999999 });
    assert.equal(fish.name, name);
    assert.ok(Number.isFinite(fish.kg) && fish.kg > 0 && fish.kg <= 999999.99, `${location}/${name}: weight`);
    assert.ok(Number.isSafeInteger(fish.cm) && fish.cm > 0 && fish.cm < 2147483647, `${location}/${name}: length`);
    assert.ok(Number.isSafeInteger(fish.score) && fish.score > 0 && fish.score < 2147483647, `${location}/${name}: score`);
    assert.ok(Number.isSafeInteger(fish.price) && fish.price >= 0, `${location}/${name}: price`);
    count++;
  }
  assert.ok(count > 250, 'exercise the whole point catalogue');
});

test('mega rushes last ten to sixteen seconds and include a second two-and-a-half-second charge', () => {
  assert.equal(encounter('fishing', { burstDraw: 0 }).fish.burstDuration, 10);
  const longest = encounter('fishing', { burstDraw: 1 - Number.EPSILON }).fish.burstDuration;
  assert.ok(longest > 15.999 && longest <= 16);
  assert.equal(RPG.megaRush({}, 10), null);
  const f = { mega: true, burstDuration: 13 };
  const phases = [
    [3.0, false, false, 'first', 0],
    [3.999, false, false, 'first', 0],
    [4.001, true, false, '', 0],
    [16.999, true, false, '', 0],
    [17.001, false, true, 'second', 0],
    [17.699, false, true, 'second', 0],
    [17.701, true, false, '', 0],
    [20.199, true, false, '', 0],
    [20.201, false, true, '', 0],
    [22.999, false, true, '', 0],
    [23.001, false, false, 'first', 1],
  ];
  for (const [age, inRush, afterRush, warning, rushNumber] of phases) {
    const phase = RPG.megaRush(f, age);
    assert.deepEqual({ inRush: phase.inRush, afterRush: phase.afterRush, warning: phase.warning, rushNumber: phase.rushNumber },
      { inRush, afterRush, warning, rushNumber }, `fight age ${age}`);
  }
});

// Non-mega baseline from c235b2e3 before the 2% change. Each hash retains
// all 64 account states, fish stats, coin bonuses, drops and RNG counts.
// Check only the quoted price separately, including the second lure catch.
const originalResults = {
  fishing: '6e6bf644324e08638f2e01d96686b4050e20f97c9f55551f73771fc77444f827',
  rocks: 'bbe0bffc73caf19eb982978f0f86d1e75f1540bb7218378283c447ddc1f6dfd7',
  deep: 'e830f08b0fca8ec1ec66a0ed90c5d003787e9adc81586b0e43737fe939fa5733',
  mystery: 'f63a6a61414cb742117449af1e8e93c684b4f319114b6e55c1ee8f470496ae7d',
  windmill: '3e1b4cbeaa6afccd0b5f35c90894d8ae24713e7b5b895e48bc3c05f4ee29049d',
  scylla: 'f8b32d86e2d2f84969bb9c1310a1304532d5a2dd5aa125907f933c7f359572b7',
  egghead: '86e10fcd65e971ab9eabccff10d82af5187ff0479291c98e6e5550ac1b7dd8b8',
  kingdom: 'dbacbabfa5024069de1f761e2fd6c7599470bc2ada9687933644ad9eaf1fbbbe',
  lighthouse: '75f588c0a4c077ba08df7172e350e92f944705498334b556de9b404d76427b44',
  sunkenGate: '694cb8ec3b1c74d16c31337220ecfe870fa565d0a897419bfffe7e1e7d617130',
  dreamIsland: '96ec6fee6eae6c125a965c6f1d4f4859871863ee398b3078a30c043d21e6b2aa',
};

// Property order can change when attaching bonuses without changing the reward.
function orderedKeys(key, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]]));
}

// These seeded accounts have no sale modifiers and fish outside Bungman hours.
const anchors = [
  [1, 150], [10, 250], [50, 350], [100, 450], [500, 700],
  [1000, 1000], [5000, 2000], [10000, 3000], [50000, 8000], [100000, 12000],
];
function expectedPrice({kg, coinBag, boss, mega, champion}) {
  if (coinBag) return 0;
  let upper = 1;
  while (upper < anchors.length - 1 && kg > anchors[upper][0]) upper++;
  const [lo, lowPrice] = anchors[upper - 1], [hi, highPrice] = anchors[upper];
  const value = ((hi - kg) * lowPrice + (kg - lo) * highPrice) / (hi - lo);
  return Math.round(value * (boss ? 4 : mega ? 2 : champion ? 1.5 : 1));
}

test('704 seeded scenarios use weight pricing and preserve all other catch outcomes', () => {
  for (const location of Object.keys(originalResults)) {
    const rows = [];
    for (let seed = 1; seed <= 64; seed++) {
      const state = account(seed), random = seeded(seed);
      // These snapshots contain profiles saved before the separate health stat.
      RPG.current(state).stats = [0, 0, 0];
      let calls = 0;
      const fish = RPG.roll(state, location, waters, profiles, () => { calls++; return random(); }, false, NEVER_MEGA);
      // Compare the account in the XP representation used to capture these fixtures.
      assert.equal(RPG.current(state).xp, RPG.xpForLevel(100));
      assert.equal(state.xpCurveVersion, RPG.xpCurveVersion);
      RPG.current(state).xp = RPG.legacyDisplayXp(RPG.current(state).xp);
      delete state.xpCurveVersion;
      for (const caught of RPG.landedFish(fish)) {
        assert.equal(caught.price, expectedPrice(caught), `${location} seed ${seed}: ${caught.name} ${caught.kg}kg`);
        delete caught.price;
      }
      rows.push({ state, fish, calls });
    }
    const hash = crypto.createHash('sha256').update(JSON.stringify(rows, orderedKeys)).digest('hex');
    assert.equal(hash, originalResults[location], location);
  }
});

test('the live function source embeds exactly the same game model', () => {
  const edge = fs.readFileSync(path.join(root, 'supabase/functions/baba-game-rpg/index.ts'), 'utf8');
  const start = edge.indexOf('const RPG =');
  const end = edge.indexOf('\n})();', start) + '\n})();'.length;
  const modelStart = model.indexOf('const RPG =');
  assert.ok(start >= 0 && modelStart >= 0);
  assert.equal(edge.slice(start, end), model.slice(modelStart).trimEnd());
});
