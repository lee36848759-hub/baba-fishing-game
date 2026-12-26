const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = vm.createContext({ console });
vm.runInContext(
  ['model','fish','ghost/species','crystal/species','castle/species','glacier/species','witch/species']
    .map(file=>fs.readFileSync(path.join(root,'rpg',file+'.js'),'utf8')).join('\n') +
  '\n;globalThis.subject = { RPG, waters, profiles };',
  context,
);
const { RPG, waters, profiles } = context.subject;

// Acceptance values are deliberately independent of the implementation's formula.
const chances = { kingdom: 0.792, lighthouse: 0.792, sunkenGate: 0.96624, blackSea: 0.96624, dreamIsland: 1 };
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
  const fish = RPG.roll(state, location, waters, profiles, random, false, () => 0.999999);
  return { state, fish };
}

test('gem discovery rises by 50% and half of successful rolls award a third item', () => {
  for (const [location, chance] of Object.entries(chances)) {
    // Test either side of the boundary without depending on multiplication's final binary ulp.
    for (const [draw, count] of [[chance / 2 - 1e-12, 3], [chance / 2 + 1e-12, 2]]) {
      const random = sequence([draw, 0, .25, .5]);
      assert.equal(RPG.rollGemDrops(location, random.draw).length, count, location);
      assert.equal(random.consumed, 1 + count, location);
    }
    const below = sequence([chance - 1e-12, 0, 0.999999]);
    assert.equal(RPG.rollGemDrops(location, below.draw).length, 2, `${location}: just below threshold`);
    assert.equal(below.consumed, 3);

    if (chance === 1) {
      const highest = sequence([MAX_RANDOM, 0, MAX_RANDOM]);
      assert.deepEqual([...RPG.rollGemDrops(location, highest.draw)], ['diamondGem', 'sapphireGem']);
      assert.equal(highest.consumed, 3);
      continue;
    }
    for (const draw of [chance + 1e-12, MAX_RANDOM]) {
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

test('each of the two or three independent draws uses the original regional pool', () => {
  for (const location of eligible) {
    const pool = ['sunkenGate', 'blackSea', 'dreamIsland'].includes(location) ? allGems : ordinaryGems;
    for (let first = 0; first < pool.length; first++) {
      for (let second = 0; second < pool.length; second++) {
        for (let third = -1; third < pool.length; third++) {
          const indices = third < 0 ? [first, second] : [first, second, third];
          const random = sequence([third < 0 ? .6 : 0, ...indices.map(i => (i + .5) / pool.length)]);
          assert.deepEqual([...RPG.rollGemDrops(location, random.draw)], indices.map(i => pool[i]), location);
          assert.equal(random.consumed, indices.length + 1);
        }
      }
    }
  }
});

test('regional discovery and quantity distributions match the capped rates', () => {
  // Every half-interval, including 0.48312, spans an integer number of steps.
  const steps = 25000;
  for (const [location, chance] of Object.entries(chances)) {
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < steps; i++) {
      const draw = (i + .5) / steps;
      counts[RPG.rollGemDrops(location, () => draw).length]++;
    }
    const success = Math.round(chance * steps);
    assert.deepEqual(counts, [steps - success, 0, success / 2, success / 2], location);
  }
});

test('actual ordinary and boss catches use the same gem table and retain the boss bonus', () => {
  for (const location of eligible) {
    for (const boss of [false, true]) {
      const { fish } = rolled(location, { boss });
      assert.equal(fish.boss, boss, `${location}: expected encounter class`);
      assert.equal(fish.doubleHit, false);
      assert.equal(gemsOf(fish).length, 3, `${location}: ${boss ? 'boss' : 'ordinary'} catch`);
    }
    for (const boss of [false, true]) {
      assert.equal(gemsOf(rolled(location, { boss, remainingDraw: .5 }).fish).length, 2, location);
      assert.equal(
        gemsOf(rolled(location, { boss, remainingDraw: MAX_RANDOM }).fish).length,
        chances[location] * (boss ? 3 : 1) >= 1 ? 2 : 0,
        `${location}: maximum valid random value on ${boss ? 'boss' : 'ordinary'} catch`,
      );
    }
  }
  for (const location of lowerPoints) {
    assert.equal(gemsOf(rolled(location, { boss: true }).fish).length, 0, `${location}: lower-point boss`);
  }
});

test('summoned bosses cap at guaranteed discovery but only half of catches grant three gems', () => {
  const state = makeState();
  RPG.current(state).xp = RPG.xpForLevel(150);
  for (const source of eligible) {
    const name = waters[source][0];
    for (const draw of [.5 - 1e-10, .5, MAX_RANDOM]) {
      const fish = RPG.roll(state, 'witchIsland', waters, profiles, () => draw, false, () => .99, name);
      assert.equal(fish.witchSource, source);
      assert.equal(fish.boss, true);
      const gems = gemsOf(fish);
      assert.equal(gems.length, draw < .5 ? 3 : 2, source);
      if (source === 'kingdom' || source === 'lighthouse') assert.ok(gems.every(id => ordinaryGems.includes(id)));
    }
  }
});

test('saved two- and three-gem rolls credit duplicate and distinct gems without rerolling', () => {
  for (const selections of [[0, 0], [0, MAX_RANDOM], [0, 0, 0], [0, .45, MAX_RANDOM]]) {
    const { state, fish } = rolled('sunkenGate');
    const random = sequence([selections.length === 3 ? 0 : .6, ...selections]);
    const gems = [...RPG.rollGemDrops('sunkenGate', random.draw)];
    assert.equal(gems.length, selections.length);
    fish.kingdomDrops = gems;
    fish.drop = null;
    fish.extraDrop = null;
    RPG.land(state, JSON.parse(JSON.stringify(fish)), sequence([]).draw);
    const bag = RPG.current(state).bag;
    for (const id of allGems) {
      assert.equal(bag[id] || 0, gems.filter(item => item === id).length, id);
    }
    assert.equal(allGems.reduce((sum, id) => sum + (bag[id] || 0), 0), selections.length);
  }
});

test('a lure-jig double boss catch credits all six gems and at most one equipment item', () => {
  for (const location of eligible) {
    const { state, fish } = rolled(location, { boss: true, jig: 'lureJig' });
    assert.equal(fish.doubleHit, true, location);
    const pair = [...RPG.landedFish(fish)];
    assert.equal(pair.length, 2);
    for (const item of pair) {
      assert.equal(item.boss, true);
      assert.equal(gemsOf(item).length, 3, location);
    }
    const loot = [fish.drop, fish.extraDrop, ...pair.flatMap(item => item.kingdomDrops || [])].filter(Boolean);
    assert.ok(loot.filter(id => RPG.goods[id].type !== 'part').length <= 1, location);
    const expected = pair.flatMap(gemsOf);
    RPG.land(state, structuredClone(fish));
    const bag = RPG.current(state).bag;
    for (const id of allGems) assert.equal(bag[id] || 0, expected.filter(item => item === id).length, `${location}: ${id}`);
    assert.equal(allGems.reduce((sum, id) => sum + (bag[id] || 0), 0), 6, location);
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
  assert.match(formatContext.format({ kingdomDrops: Array(3).fill('rubyGem') }), /루비 3개/);
  const mixed = formatContext.format({ kingdomDrops: ['diamondGem', 'sapphireGem', 'rodScroll'] });
  assert.match(mixed, /다이아 1개/);
  assert.match(mixed, /사파이어 1개/);
  assert.match(mixed,/비밀조합 문서\(로드\) 1장/);
  const horn = formatContext.format({ kingdomDrops: ['whiteHorn','whiteHorn','rodScroll','whaleEye','secretScroll'] });
  assert.match(horn,/조합 재료 획득 · 성문지기의 백각 2개/);
  assert.match(horn,/비밀조합 문서\(로드\) 1장/);
  assert.doesNotMatch(horn,/보물|백각고래의 눈|문서\(릴\)/);
});
