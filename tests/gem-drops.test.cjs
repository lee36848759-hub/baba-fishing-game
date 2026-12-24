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
const chances = { kingdom: 0.528, lighthouse: 0.528, sunkenGate: 0.64416, blackSea: 0.64416, dreamIsland: 1 };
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

test('gem discovery doubles after point bonuses and caps at one pair per fish', () => {
  for (const [location, chance] of Object.entries(chances)) {
    // Test either side of the boundary without depending on multiplication's final binary ulp.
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

test('a successful discovery selects exactly two independent gems from the existing regional pool', () => {
  for (const location of eligible) {
    const pool = ['sunkenGate', 'blackSea', 'dreamIsland'].includes(location) ? allGems : ordinaryGems;
    for (let first = 0; first < pool.length; first++) {
      for (let second = 0; second < pool.length; second++) {
        const random = sequence([0, (first + 0.5) / pool.length, (second + 0.5) / pool.length]);
        assert.deepEqual([...RPG.rollGemDrops(location, random.draw)], [pool[first], pool[second]], `${location}: pair ${first}/${second}`);
        assert.equal(random.consumed, 3);
      }
    }
  }
});

test('all discovery outcomes contain zero or two gems, including Dream Island', () => {
  const draws = [0, 0.1, 0.52799, 0.528, 0.64415, 0.64416, 0.999999, 1 - 2 ** -32, MAX_RANDOM];
  for (const location of eligible) {
    for (const draw of draws) {
      const result = [...RPG.rollGemDrops(location, () => draw)];
      assert.ok(result.length === 0 || result.length === 2, `${location}: ${draw}`);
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
        chances[location] * (boss ? 3 : 1) >= 1 ? 2 : 0,
        `${location}: maximum valid random value on ${boss ? 'boss' : 'ordinary'} catch`,
      );
    }
  }
  for (const location of lowerPoints) {
    assert.equal(gemsOf(rolled(location, { boss: true }).fish).length, 0, `${location}: lower-point boss`);
  }
});

test('summoned bosses gain 50% on their own gem pair rate without changing the source pool',()=>{
  const state=makeState();
  RPG.current(state).xp=RPG.xpForLevel(150);
  for(const [source,rate] of Object.entries({
    kingdom:.792,lighthouse:.792,sunkenGate:.96624,blackSea:.96624,dreamIsland:1,
  })){
    const name=waters[source][0];
    for(const draw of [rate-1e-10,Math.min(MAX_RANDOM,rate+1e-10)]){
      const fish=RPG.roll(state,'witchIsland',waters,profiles,()=>draw,false,()=>.99,name);
      assert.equal(fish.witchSource,source);
      assert.equal(fish.boss,true);
      const gems=gemsOf(fish);
      assert.equal(gems.length,draw<rate?2:0,source);
      if(source==='kingdom'||source==='lighthouse')assert.ok(gems.every(id=>ordinaryGems.includes(id)));
    }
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
  assert.match(mixed,/비밀조합 문서\(로드\) 1장/);
  const horn = formatContext.format({ kingdomDrops: ['whiteHorn','whiteHorn','rodScroll','whaleEye','secretScroll'] });
  assert.match(horn,/조합 재료 획득 · 성문지기의 백각 2개/);
  assert.match(horn,/비밀조합 문서\(로드\) 1장/);
  assert.doesNotMatch(horn,/보물|백각고래의 눈|문서\(릴\)/);
});
