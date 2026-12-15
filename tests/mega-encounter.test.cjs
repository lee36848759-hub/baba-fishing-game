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

test('every non-scripted point uses one unboosted 0.5 percent mega decision after its ordinary catch', () => {
  assert.equal(locations.length, 13);
  assert.equal(RPG.megaChance, 0.005);
  for (const location of locations) {
    for (const [draw, expected] of [[0, true], [0.005 - 1e-12, true], [0.005, false], [0.005 + 1e-12, false], [0.999999, false]]) {
      const result = encounter(location, { megaDraw: draw });
      assert.equal(result.fish.mega === true, expected, `${location}: ${draw}`);
      if (!expected) assert.equal(result.megaCalls, 1, 'a failed encounter roll has no extra size or rush rolls');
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

test('the default RNG rolls mega after legacy loot and before independent forge stones', () => {
  for (const location of locations) {
    const seed = 137, beforeState = account(seed), beforeRandom = seeded(seed);
    let ordinaryCalls = 0;
    const ordinary = RPG.roll(beforeState, location, waters, profiles, () => { ordinaryCalls++; return beforeRandom(); }, false, NEVER_MEGA);
    // Measure the forced mega sequence, then splice those draws before the
    // trailing stone rolls without shifting either fish's seeded rewards.
    const megaAt = ordinaryCalls - RPG.landedFish(ordinary).length;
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

// Hashes captured from deployed pre-mega model cfa3d618. Each includes 64 seeded
// full catches, complete mutated account states and consumed ordinary RNG counts.
// Scylla and Lighthouse include the corrected double-hit rod peak. Across these
// fixtures only seed 16 in those two regions changed its overload/drag flags.
const originalResults = {
  fishing: 'b4630a1d77e9e75cfb6313e7c750bc89f061b2a2571b90cb3de2bdd272907d66',
  rocks: 'c36021a52f3f2b69b752a19e4f527103cd8dbbb4f49a362b296dc625ca565730',
  deep: '7cee9ac8410d348131b4bc68f7b6646271c220f9b99972333cf7bc5332e5b0ba',
  mystery: '47b7958855de7eeb714be070914054d81db91d43090a75a5ac5407f1c86444e6',
  windmill: '61ae17afdba293eab1ed07cfa92017a0cb3e23e84fe72fcee0e09b2d9beffeb8',
  scylla: '4631535ba832dbb872cc53eff95a1fbfa7b82548099b5d37d32e81eb3636c108',
  egghead: '16c977dcfc928fad160914889ccfbb501d4ad2822fad5a31b1c3d5279ba0bfac',
  // Each kingdom boss now rolls its crown separately from the necklace.
  kingdom: '992a7147c62c2978ec2544416f7ec81376924954e6d50b32ce6d0b41f8d06a67',
  lighthouse: 'a3ebc7646415f5c7af81c75b85a2d031144be13a0dfd2a1cc3e461c7dc4f312e',
  sunkenGate: 'aa04bb200fd59e6a5e3f49d0784aa136df2fb8c409a0c13c0eb743bbd6ca0382',
  dreamIsland: '4c3513c97604bc73d7f2c04176a18d543ff40eb38f12e9cff082cc453eb56986',
};

test('ordinary catches exactly match the expected outcomes across 704 seeded scenarios', () => {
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
      // Project out only the appended stone and its one extra roll per fish.
      // Earlier points had no kingdomDrops array before stones were introduced.
      for (const caught of RPG.landedFish(fish)) {
        calls--;
        if (caught.kingdomDrops?.at(-1) !== 'forgeStone') continue;
        caught.kingdomDrops.pop();
        if (!caught.kingdomDrops.length && ['fishing','rocks','deep','mystery','windmill','scylla'].includes(location))
          delete caught.kingdomDrops;
      }
      rows.push({ state, fish, calls });
    }
    const hash = crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex');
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
