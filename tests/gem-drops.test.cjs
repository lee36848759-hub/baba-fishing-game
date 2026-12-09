const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = vm.createContext({ console });
vm.runInContext(
  fs.readFileSync(path.join(root, 'rpg/model.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(root, 'rpg/fish.js'), 'utf8') +
  '\n;globalThis.subject = { RPG, waters, profiles };',
  context,
);
const { RPG, waters, profiles } = context.subject;

// Acceptance values are deliberately independent of the implementation's formula.
const chances = { kingdom: 0.6, lighthouse: 0.6, sunkenGate: 0.732, dreamIsland: 1 };
const MAX_RANDOM = 1 - Number.EPSILON / 2;
const ordinaryGems = ['diamondGem', 'emeraldGem', 'rubyGem', 'tungstenGem'];
const allGems = [...ordinaryGems, 'sapphireGem'];
const eligible = Object.keys(chances);
const lowerPoints = ['fishing', 'rocks', 'deep', 'windmill', 'mystery', 'scylla', 'egghead'];
const gemsOf = fish => [...(fish.kingdomDrops || [])].filter(id => allGems.includes(id));

function sequence(values) {
  let consumed = 0;
  return {
    draw() {
      assert.ok(consumed < values.length, 'no hidden extra gemstone roll');
      return values[consumed++];
    },
    get consumed() { return consumed; },
  };
}

function makeState(jig = 'j0') {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'luffy');
  const hero = RPG.current(state);
  hero.xp = RPG.xpForLevel(100);
  hero.jig = jig;
  return state;
}

function rolled(location, { boss = false, jig = 'j0', remainingDraw = 0 } = {}) {
  const state = makeState(jig);
  let first = true;
  const random = () => {
    if (first) { first = false; return boss ? 0 : 0.999999; }
    return remainingDraw;
  };
  const fish = RPG.roll(state, location, waters, profiles, random);
  return { state, fish };
}

test('each eligible point uses the approved fivefold discovery probability capped at 100 percent', () => {
  for (const [location, chance] of Object.entries(chances)) {
    const below = sequence([chance - Number.EPSILON, 0, 0.999999]);
    assert.equal(RPG.rollGemDrops(location, below.draw).length, 2, `${location}: just below threshold`);
    assert.equal(below.consumed, 3);

    if (chance === 1) {
      // 1 is not a valid Math.random or server PRNG output. Even their largest
      // valid values must still discover gems at the 100% ceiling.
      for (const draw of [0, 0.5, 1 - 2 ** -32, MAX_RANDOM]) {
        const certain = sequence([draw, 0, MAX_RANDOM]);
        assert.equal(RPG.rollGemDrops(location, certain.draw).length, 2, `${location}: guaranteed at ${draw}`);
        assert.equal(certain.consumed, 3);
      }
      continue;
    }
    for (const draw of [chance, chance + Number.EPSILON, MAX_RANDOM]) {
      const atOrAbove = sequence([draw]);
      assert.deepEqual([...RPG.rollGemDrops(location, atOrAbove.draw)], [], `${location}: ${draw}`);
      assert.equal(atOrAbove.consumed, 1);
    }
  }
});

test('points below level 65 remain ineligible and cannot award sapphire or other gems', () => {
  for (const location of [...lowerPoints, 'unknown']) {
    const random = sequence([]);
    assert.deepEqual([...RPG.rollGemDrops(location, random.draw)], [], location);
    assert.equal(random.consumed, 0);
  }
});

test('a successful discovery selects exactly two independent gems from the existing regional pool', () => {
  for (const location of eligible) {
    const pool = ['sunkenGate', 'dreamIsland'].includes(location) ? allGems : ordinaryGems;
    for (let first = 0; first < pool.length; first++) {
      for (let second = 0; second < pool.length; second++) {
        const random = sequence([0, (first + 0.5) / pool.length, (second + 0.5) / pool.length]);
        assert.deepEqual([...RPG.rollGemDrops(location, random.draw)], [pool[first], pool[second]], `${location}: pair ${first}/${second}`);
        assert.equal(random.consumed, 3);
      }
    }
  }
});

test('all discoveries contain zero or two gems, while Dream Island always contains two', () => {
  const draws = [0, 0.1, 0.5, 0.5999, 0.6, 0.7319, 0.732, 0.999999, 1 - 2 ** -32, MAX_RANDOM];
  for (const location of eligible) {
    for (const draw of draws) {
      const result = [...RPG.rollGemDrops(location, () => draw)];
      assert.ok(result.length === 0 || result.length === 2, `${location}: ${draw}`);
      if (location === 'dreamIsland') assert.equal(result.length, 2, `Dream Island must award a pair at ${draw}`);
      assert.ok(result.every(id => allGems.includes(id)));
      if (location === 'kingdom' || location === 'lighthouse') assert.ok(!result.includes('sapphireGem'));
    }
  }
});

test('actual ordinary and boss catches use the two-gem outcome without an extra sapphire roll', () => {
  for (const location of eligible) {
    for (const boss of [false, true]) {
      const { fish } = rolled(location, { boss });
      assert.equal(fish.boss, boss, `${location}: expected encounter class`);
      assert.equal(fish.doubleHit, false);
      assert.equal(gemsOf(fish).length, 2, `${location}: ${boss ? 'boss' : 'ordinary'} catch`);
    }
    for (const boss of [false, true]) {
      assert.equal(
        gemsOf(rolled(location, { boss, remainingDraw: MAX_RANDOM }).fish).length,
        location === 'dreamIsland' ? 2 : 0,
        `${location}: maximum valid random value on ${boss ? 'boss' : 'ordinary'} catch`,
      );
    }
  }
  for (const location of lowerPoints) {
    assert.equal(gemsOf(rolled(location, { boss: true }).fish).length, 0, `${location}: lower-point boss`);
  }
});

test('landing credits duplicate gems as two units and mixed gems as one unit each', () => {
  for (const selections of [[0, 0], [0, 0.999999]]) {
    const { state, fish } = rolled('sunkenGate');
    const random = sequence([0, ...selections]);
    const gems = [...RPG.rollGemDrops('sunkenGate', random.draw)];
    // Use the production-selected pair as the saved catch's reward, then exercise real landing.
    fish.kingdomDrops = gems;
    fish.drop = null;
    fish.extraDrop = null;
    RPG.land(state, fish);
    const bag = RPG.current(state).bag;
    for (const id of allGems) {
      assert.equal(bag[id] || 0, gems.filter(item => item === id).length, id);
    }
    assert.equal(allGems.reduce((sum, id) => sum + (bag[id] || 0), 0), 2);
  }
});

test('a lure-jig double catch awards at most two gems per fish and lands both pairs', () => {
  for (const location of eligible) {
    const { state, fish } = rolled(location, { boss: true, jig: 'lureJig' });
    assert.equal(fish.doubleHit, true, location);
    assert.ok(fish.secondFish);
    const pair = [...RPG.landedFish(fish)];
    assert.equal(pair.length, 2);
    for (const item of pair) assert.equal(gemsOf(item).length, 2, `${location}: each fish owns one pair`);
    const expected = pair.flatMap(gemsOf);
    RPG.land(state, fish);
    const bag = RPG.current(state).bag;
    for (const id of allGems) assert.equal(bag[id] || 0, expected.filter(item => item === id).length, `${location}: ${id}`);
    assert.equal(allGems.reduce((sum, id) => sum + (bag[id] || 0), 0), 4, `${location}: two fish total`);
  }
});

test('the actual result formatter groups a repeated gem without losing a mixed pair', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const start = html.indexOf('function gemResult(item){');
  const end = html.indexOf('function openResult()', start);
  assert.ok(start >= 0 && end > start, 'the result formatter exists');
  const formatContext = vm.createContext({ RPG });
  vm.runInContext(html.slice(start, end) + '\n;globalThis.format = gemResult;', formatContext);
  const duplicate = formatContext.format({ kingdomDrops: ['rubyGem', 'rubyGem'] });
  assert.match(duplicate, /루비 2개/);
  assert.equal((duplicate.match(/루비/g) || []).length, 1);
  const mixed = formatContext.format({ kingdomDrops: ['diamondGem', 'sapphireGem', 'rodScroll'] });
  assert.match(mixed, /다이아 1개/);
  assert.match(mixed, /사파이어 1개/);
  assert.equal(formatContext.format({ kingdomDrops: ['rodScroll'] }), '');
});
