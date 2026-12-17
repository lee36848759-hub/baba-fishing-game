const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'rpg/model.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(root, 'rpg/fish.js'), 'utf8') +
  '\n;globalThis.subject = { RPG, waters, profiles };', context);
const { RPG, waters, profiles } = context.subject;
const normalHighPoints = ['kingdom', 'lighthouse', 'sunkenGate'];
const highPoints = [...normalHighPoints, 'dreamIsland'];
const lowPoints = ['fishing', 'rocks', 'deep', 'windmill', 'mystery', 'scylla', 'egghead'];
const EPSILON = 1e-12;

function roll(location, { boss = false, rewardDraws = [], fallback = 0, randomAt, configure } = {}) {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'nami');
  const hero = RPG.current(state);
  hero.xp = RPG.xpForLevel(100);
  configure?.(hero);
  // Select a plain ordinary fish or boss, with no large/champion side branches
  // except Dream Island's guaranteed champion. Both consume five opening draws.
  const opening = [boss ? 0 : 0.999999, 0.5, 0.5, 0.5, 0.5, ...rewardDraws];
  let calls = 0;
  const fish = RPG.roll(state, location, waters, profiles, () => {
    const i = calls++;
    return randomAt ? randomAt(i, opening) : opening[i] ?? fallback;
  }, false, () => 0.999999); // Keep the independent mega encounter out of item-odds fixtures.
  return { state, fish, calls };
}

function treasures(fish) {
  return [fish.drop, fish.extraDrop, ...RPG.landedFish(fish).flatMap(f => f.kingdomDrops || [])]
    .filter(id => id && RPG.newsItem(id));
}

function retained(location, options, probabilityDraw) {
  // First select a known catch with every final acceptance draw passing. Reuse
  // that same candidate selection, varying only the final acceptance draws.
  const candidate = roll(location, options);
  // The horn and rod document kept their original random draws, even though neither is news.
  const count = treasures(candidate.fish).length + RPG.landedFish(candidate.fish)
    .flatMap(f => f.kingdomDrops || []).filter(id => ['whiteHorn','rodScroll'].includes(id)).length;
  assert.ok(count > 0, 'the fixture must contain a treasure candidate');
  // Each fish gets a separate stone draw after the final treasure acceptance.
  const endAcceptance = candidate.calls - RPG.landedFish(candidate.fish).length;
  const firstAcceptance = endAcceptance - count;
  return roll(location, {
    ...options,
    randomAt: (i, opening) => i >= firstAcceptance && i < endAcceptance ? probabilityDraw : opening[i] ?? 0,
  }).fish;
}

test('Lv.80+ waters restore sub-50 equipment and keep scrap unchanged while reducing higher-level items', () => {
  const candidates = [
    ['a0', [0.001, 0.99]],
    ['worldMap', [0.0048, 0.99]],
    ['ancientrod0', [0.99, 0.0006, 0]],
    ['ancientreel0', [0.99, 0.0006, .8]],
    ['nectar', [.008, .99]],
    ['hebeBlessing', [.0088, .99]],
    ['rustRod', [0.99, 0.03, 0]],
    ['rustReel', [0.99, 0.03, .8]],
    ['devilJig', [0.99, 0.99, 0.001, 0]],
    ['lureJig', [0.99, 0.99, 0.001, .5]],
    ['poseidonShard', [0.99, 0.99, 0.001, .9]],
  ];
  for (const location of [...normalHighPoints,'blackSea','descendantsSea']) for (const [id, rewardDraws] of candidates) {
    const reduced=['sunkenGate','blackSea','descendantsSea'].includes(location);
    const cutoff=reduced&&id==='hebeBlessing'?.275:.55;
    const options = { rewardDraws };
    assert.equal(roll(location, options).fish.drop, id, `${location}: candidate ${id}`);
    assert.equal(retained(location, options, cutoff - EPSILON).drop, id, `${location}: ${id} accepted`);
    assert.equal(retained(location, options, cutoff + EPSILON).drop, null, `${location}: ${id} rejected`);
  }
});

test('the exception ends at equip level 50, even with the same hero and treasure candidate', () => {
  const rod=RPG.goods.blackKnightRod;
  assert.equal(rod.level,50);
  try {
    for(const [level,cutoff] of [[49,.55],[50,.275]]){
      rod.level=level;
      for(const draw of [cutoff-EPSILON,cutoff]){
        const fish=retained('sunkenGate',{},draw);
        assert.equal(fish.kingdomDrops.includes('blackKnightRod'),draw<cutoff);
        assert.equal(fish.kingdomDrops.includes('blackKnightReel'),draw<.275);
      }
    }
  } finally {rod.level=50}
});

test('points below level 60 retain their original treasure acceptance rate', () => {
  for (const location of lowPoints) {
    const options = { rewardDraws: [0.001, 0.99] };
    assert.equal(retained(location, options, 0.50 - EPSILON).drop, 'a0', location);
    assert.equal(retained(location, options, 0.50 + EPSILON).drop, null, location);
  }
});

test('rare gear and boss treasures retain full odds at Lv.65 and 73 and half odds at Lv.80', () => {
  const expected = {
    kingdom: ['blackKnightRod', 'blackKnightReel', 'blackKnightSpearTip', 'secretScroll', 'bladeNecklace', 'ancientRoyalCrown'],
    lighthouse: ['blackKnightRod', 'blackKnightReel', 'blackKnightSpearTip', 'afterglowRod'],
    sunkenGate: ['blackKnightRod', 'blackKnightReel', 'blackKnightSpearTip', 'whaleEye'],
  };
  for (const [location, ids] of Object.entries(expected)) {
    const options = { boss: true };
    const cutoff=location==='sunkenGate'?.275:.55;
    const accepted = treasures(retained(location, options, cutoff - EPSILON));
    const rejected = treasures(retained(location, options, cutoff + EPSILON));
    for (const id of ids) {
      assert.ok(accepted.includes(id), `${location}: ${id} accepts the new interval`);
      assert.ok(!rejected.includes(id), `${location}: ${id} respects the upper boundary`);
    }
  }
});

test('the rod scroll keeps its drop threshold and both materials can be used to forge a rod without treasure news', () => {
  for(const id of ['whiteHorn','rodScroll']){
    assert.equal(RPG.goods[id].type,'part');
    assert.ok(!RPG.goods[id].treasure);
    assert.equal(RPG.newsItem(id),false);
  }
  assert.ok(RPG.newsItem('secretScroll') && RPG.newsItem('whaleEye'));
  const pass=retained('sunkenGate',{boss:true},.55-EPSILON);
  const fail=retained('sunkenGate',{boss:true},.55+EPSILON);
  assert.ok(pass.kingdomDrops.includes('rodScroll'));
  assert.ok(!fail.kingdomDrops.includes('rodScroll'));
  assert.ok(pass.kingdomDrops.includes('whiteHorn') && fail.kingdomDrops.includes('whiteHorn'));
  const {state,fish}=roll('sunkenGate',{boss:true});
  RPG.land(state,fish);
  const c=RPG.current(state);
  assert.equal(c.bag.whiteHorn,1);
  assert.equal(c.bag.rodScroll,1);
  Object.assign(c.bag,{rustRod:1});
  for(const id of Object.keys(RPG.gemNames))c.bag[id]=10;
  c.coins=20000;
  const rod=RPG.command(state,'forgeRoyalRod');
  assert.equal(c.bag[rod],1);
  assert.equal(c.bag.whiteHorn,0);
  assert.equal(c.bag.rodScroll,0);
});

test('kingdom boss crown and necklace can drop separately or together and land in the inventory', () => {
  const options={boss:true},initial=roll('kingdom',options),ids=['bladeNecklace','ancientRoyalCrown'];
  const both=initial.fish.kingdomDrops;
  assert.ok(ids.every(id=>both.includes(id)));
  RPG.land(initial.state,initial.fish);
  for(const id of ids)assert.equal(RPG.current(initial.state).bag[id],1);
  // Locate the two independent candidate rolls before the shared final retention step.
  const lastCandidate=initial.calls-RPG.landedFish(initial.fish).length-treasures(initial.fish).length;
  const outcomes=new Set();
  for(let index=5;index<lastCandidate;index++){
    const candidate=roll('kingdom',{boss:true,randomAt:(i,opening)=>i===index?.05:opening[i]??0}).fish;
    outcomes.add(ids.filter(id=>candidate.kingdomDrops.includes(id)).join(','));
  }
  for(const id of ids)assert.ok(outcomes.has(id),id);
  assert.ok(!roll('kingdom').fish.kingdomDrops.includes('ancientRoyalCrown'));
  assert.ok(!roll('sunkenGate',options).fish.kingdomDrops.includes('ancientRoyalCrown'));
});

test('a landed gate boss always grants exactly one horn regardless of other treasure rolls', () => {
  for (const draw of [0, 0.55 - EPSILON, 0.55 + EPSILON, 0.999999]) {
    const {state, fish} = roll('sunkenGate', {boss: true, fallback: draw});
    assert.equal(fish.kingdomDrops.filter(id => id === 'whiteHorn').length, 1);
    assert.equal(RPG.current(state).bag.whiteHorn, undefined);
    RPG.land(state, fish);
    assert.equal(RPG.current(state).bag.whiteHorn, 1);
    assert.equal(fish.kingdomDrops.filter(id => id === 'whiteHorn').length, 1);
  }
  for (const [point, boss] of [['sunkenGate', false], ['kingdom', true], ['dreamIsland', true]]) {
    const {state, fish} = roll(point, {boss, fallback: 0.999999});
    RPG.land(state, fish);
    assert.equal(RPG.current(state).bag.whiteHorn, undefined);
  }
});

test('landing older double catches reconciles each boss separately in the bag and reward receipt', () => {
  for (const [firstBoss, secondBoss] of [[false, true], [true, false], [true, true]]) {
    const {state, fish} = roll('sunkenGate', {boss: firstBoss, fallback: 0.999999});
    const second = roll('sunkenGate', {boss: secondBoss, fallback: 0.999999}).fish;
    delete second.kingdomDrops;
    fish.kingdomDrops = firstBoss ? ['whiteHorn', 'whaleEye'] : [];
    fish.doubleHit = true;
    fish.secondFish = second;
    RPG.land(state, fish);
    const expected = Number(firstBoss) + Number(secondBoss);
    assert.equal(RPG.current(state).bag.whiteHorn, expected);
    assert.equal(RPG.landedFish(fish).flatMap(item => item.kingdomDrops || []).filter(id => id === 'whiteHorn').length, expected);
    assert.equal(RPG.current(state).bag.whaleEye, firstBoss ? 1 : undefined);
  }
});

test('the new necklace matches black-knight candidate odds and Dream Island increases rare candidates once', () => {
  const groups = [
    ...normalHighPoints.map(location => [location, 0.0003, ['blackKnightRod', 'blackKnightReel', 'blackKnightSpearTip']]),
    ['dreamIsland', 0.00033, ['deepSeaRod', 'rainbowReel', 'blackKnightSpearTip']],
  ];
  for (const [location, chance, ids] of groups) for (const [draw, expected] of [[chance - EPSILON, true], [chance + EPSILON, false]]) {
    const { fish } = roll(location, { fallback: draw });
    for (const id of ids) assert.equal((fish.kingdomDrops || []).includes(id), expected, `${location}: ${id}`);
  }
});

test('Dream Island guardian relics share a 6.6 percent candidate roll and a 50 percent final roll', () => {
  for(const draw of [.5-EPSILON,.5]) {
    const ids=treasures(retained('dreamIsland',{boss:true},draw));
    for(const id of ['keeperFang','deepSeaRod','rainbowReel','blackKnightSpearTip'])assert.equal(ids.includes(id),draw<.5,id);
  }
  for (const [draw, expectedCount] of [[0.066 - EPSILON, 1], [0.066 + EPSILON, 0]]) {
    const { fish } = roll('dreamIsland', { boss: true, fallback: draw });
    assert.equal(fish.kingdomDrops.filter(id => ['keeperFang', 'keeperScale'].includes(id)).length, expectedCount);
  }
});

test('Fishing Papa pass odds become 13.2 percent or 26.4 percent only at the four high-level points', () => {
  for (const location of [...lowPoints, ...highPoints]) {
    const chance = location === 'dreamIsland' ? 0.264 : highPoints.includes(location) ? 0.132 : 0.12;
    for (const [draw, expected] of [[chance - EPSILON, true], [chance + EPSILON, false]]) {
      assert.equal(roll(location, { fallback: draw }).fish.papaPass, expected, location);
    }
  }
});

function rewardIntervals(pick) {
  // Measure the actual categorical output's intervals instead of reading its
  // internal probability table or duplicating the nested selection algorithm.
  const result = new Map();
  const samples = 32768;
  let previousX = 0, start = 0, previousItem = pick(0);
  for (let i = 1; i <= samples; i++) {
    const x = i === samples ? 1 - Number.EPSILON : i / samples;
    const item = pick(x);
    if (item !== previousItem) {
      let low = previousX, high = x;
      for (let n = 0; n < 40; n++) {
        const middle = (low + high) / 2;
        if (pick(middle) === previousItem) low = middle;
        else high = middle;
      }
      const boundary = (low + high) / 2;
      assert.ok(!result.has(previousItem), 'each award occupies one weighted interval');
      result.set(previousItem, { chance: boundary - start, middle: (start + boundary) / 2 });
      start = boundary;
      previousItem = item;
    }
    previousX = x;
  }
  result.set(previousItem, { chance: 1 - start, middle: (start + 1) / 2 });
  return result;
}

test('Dream Island retains all candidate weights and restores sub-50 gear after the probability cap', () => {
  // These independently calculated acceptance values include the old 0.74%
  // primary table, 0.12% ancient / 6% scrap cutoff, and four 0.1% fallback jigs.
  const expected = new Map([
    ['a0', 0.0022], ['a1', 0.00055], ['a2', 0.00055],
    ['a3', 0.00044], ['a4', 0.00044], ['a5', 0.00044], ['a6', 0.00044],
    ...['worldMap', 'threeBelt', 'medicineCase', 'ancientBook', 'crewDiary', 'chefKnife', 'strawHat'].map(id => [id, 0.00044]),
    ['ancientrod0', 0.000655116], ['ancientreel0', 0.000655116],
    ['rustRod', 0.032100684], ['rustReel', 0.032100684],
    ...['devilJig', 'lureJig', 'poseidonShard', 'rainbowJig'].map(id => [id, 0.0010263484]),
    ...['biscuitPouch','nectar','ambrosia','hebeBlessing','heraclesRing'].map(id=>[id,0.00044]),
    [null, 0.9200430064],
  ]);
  const actual = rewardIntervals(draw => RPG.rollDreamReward(1, 1, 1, () => draw));
  assert.equal(actual.size, expected.size);
  for (const [id, chance] of expected) {
    assert.ok(actual.has(id), String(id));
    const interval = actual.get(id);
    assert.ok(Math.abs(interval.chance - chance) < 1e-10, `${id}: ${interval.chance} expected ${chance}`);
    // The production catch must consume the same rule, not merely expose a helper.
    const options={rewardDraws:[interval.middle]};
    const item=id==='ambrosia'?'ambrosia30':id;
    assert.equal(retained('dreamIsland', options, .5-EPSILON).drop,item);
    const reduced=['ambrosia','hebeBlessing','heraclesRing','rainbowJig'].includes(id);
    assert.equal(retained('dreamIsland', options, .5).drop,reduced?null:item);
    assert.equal(retained('dreamIsland',options,1-EPSILON).drop,reduced?null:item);
  }
});

test('Dream Island caps combined discovery at fifteenfold including its point bonus', () => {
  const rollAt = draw => RPG.rollDreamReward(1000, 1000, 1.5, () => draw);
  assert.equal(rollAt(.03 - EPSILON), 'a0');
  assert.notEqual(rollAt(.03 + EPSILON), 'a0');
  assert.equal(rollAt(1 - Number.EPSILON), null);
});

test('high discovery caps the guardian relic roll at 85 percent and preserves the guaranteed horn', () => {
  function configure(hero) {
    hero.wing = 'wisdom';
    hero.rod = 'forge7_fusionRod_2400_70_150_60_60';
    hero.reel = 'forge7_fusionReel_250_70_50_60_60';
    hero.jig = 'rainbowJig';
    hero.slots = ['forge7_keeperScale', 'forge7_ambrosia50', 'forge7_metalNecklace', 'forge7_a2'];
  }
  // In an empty catch the last eight draws are relic, rod, reel, spear, gems, cursed gear, ring and stone.
  const relicIndex=roll('dreamIsland',{boss:true,configure,fallback:.99}).calls-8;
  for (const [draw, expected] of [[.85 - EPSILON, 1], [.85 + EPSILON, 0]]) {
    const {fish}=roll('dreamIsland',{boss:true,configure,randomAt:(i,opening)=>
      i===relicIndex?draw:i>relicIndex?0:opening[i]??.99});
    assert.equal(fish.kingdomDrops.filter(id => ['keeperFang', 'keeperScale'].includes(id)).length, expected);
  }
  const {fish} = roll('sunkenGate', {boss: true, fallback: .99, configure});
  assert.ok(fish.kingdomDrops.includes('whiteHorn'));
});

test('health treasures follow point gates and retain the rolled ambrosia option at landing and trade', () => {
  const ids=['biscuitPouch','nectar','ambrosia30','hebeBlessing','heraclesRing'];
  for(const [point,eligible] of Object.entries({fishing:1,scylla:1,egghead:2,kingdom:4,lighthouse:4,sunkenGate:5})){
    ids.forEach((id,i)=>{
      const {fish}=roll(point,{rewardDraws:[.0076+.0004*i,.99]});
      if(i<eligible)assert.equal(fish.drop,id,point);
      else assert.ok(!ids.includes(fish.drop),point);
    });
  }
  const {state,fish}=roll('kingdom',{rewardDraws:[.0084,.99]});
  RPG.land(state,fish);const hero=RPG.current(state);
  assert.equal(hero.bag.ambrosia30,1);RPG.command(state,'equip','ambrosia30',0);
  assert.equal(RPG.goods[hero.slots[0]].find,30);
  assert.equal(RPG.requestKey('ambrosia50'),'ambrosia50');
  assert.equal(RPG.goods.ambrosia50.find,50);
});

test('a ring sells for 120,000 coins per spare copy and an equipped copy stays in stock', () => {
  const {state} = roll('kingdom');
  const hero = RPG.current(state);
  hero.coins = 123;
  hero.bag.heraclesRing = 3;
  RPG.command(state, 'equip', 'heraclesRing', 0);
  assert.equal(RPG.salePrice(RPG.goods.heraclesRing), 120000);
  RPG.command(state, 'papaSell', 'heraclesRing', 2);
  assert.equal(hero.coins, 240123);
  assert.equal(hero.bag.heraclesRing, 1);
  assert.throws(() => RPG.command(state, 'papaSell', 'heraclesRing', 1));
});

test('each health relic can share a character with the other two but not with its own kind', () => {
  const {state} = roll('kingdom');
  const hero = RPG.current(state);
  const equipped = ['heraclesRing', 'hebeBlessing', 'ambrosia30'];
  Object.assign(hero.bag, {heraclesRing: 2, hebeBlessing: 2, ambrosia30: 2, ambrosia50: 1});
  equipped.forEach((id, slot) => RPG.command(state, 'equip', id, slot));
  for (const id of [...equipped, 'ambrosia50']) {
    assert.throws(() => RPG.command(state, 'equip', id, 3), /캐릭터당 1개/);
  }
  RPG.command(state, 'equip', 'ambrosia50', 2);
  assert.deepEqual(Array.from(hero.slots), ['heraclesRing', 'hebeBlessing', 'ambrosia50', null]);

  RPG.command(state, 'create', 'robin');
  const robin = RPG.current(state);
  robin.xp = RPG.xpForLevel(100);
  equipped.forEach((id, slot) => RPG.command(state, 'equip', id, slot));
  assert.throws(() => RPG.command(state, 'transfer', 'ambrosia50', {from: 'nami', slot: 3}), /캐릭터당 1개/);
  assert.equal(hero.slots[2], 'ambrosia50');
  RPG.command(state, 'transfer', 'ambrosia50', {from: 'nami', slot: 2});
  assert.equal(robin.slots[2], 'ambrosia50');
  assert.equal(hero.slots[2], null);
});

test('an old loadout keeps the strongest equipped ambrosia, preserves all stock and other stackable relics', () => {
  const {state} = roll('kingdom');
  const hero = RPG.current(state);
  Object.assign(hero.bag, {ambrosia30: 1, ambrosia49: 2, heraclesRing: 2, hebeBlessing: 2, biscuitPouch: 2});
  RPG.command(state, 'create', 'robin');
  const robin = RPG.current(state);
  const before = JSON.stringify(robin.bag);
  hero.slots = ['ambrosia30', 'ambrosia49', 'heraclesRing', 'heraclesRing'];
  robin.slots = ['hebeBlessing', 'hebeBlessing', 'biscuitPouch', 'biscuitPouch'];
  for (let i = 0; i < 2; i++) RPG.poolInventory(state);
  assert.deepEqual(Array.from(hero.slots), [null, 'ambrosia49', 'heraclesRing', null]);
  assert.deepEqual(Array.from(robin.slots), ['hebeBlessing', null, 'biscuitPouch', 'biscuitPouch']);
  assert.equal(JSON.stringify(robin.bag), before);
  assert.equal(RPG.requestStock(state, 'ambrosia30')[0].qty, 1);
  assert.equal(RPG.healthEquipment(robin).heal15, 20);
});

test('all 21 ambrosia options are individually rolled and retained on landing, equip and market selection', () => {
  let seed = 32917;
  const seen = new Set();
  function next() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 1000 && seen.size < 21; i++) {
    const {state, fish} = roll('kingdom', {
      rewardDraws: [.0084, .99], randomAt: (i, opening) => opening[i] ?? next(),
    });
    if (!fish.drop) continue;
    const id = fish.drop;
    const option = RPG.goods[id].find;
    assert.ok(Number.isInteger(option) && option >= 30 && option <= 50);
    if (seen.has(option)) continue;
    seen.add(option);
    RPG.land(state, fish);
    RPG.command(state, 'equip', id, 0);
    assert.equal(RPG.current(state).slots[0], id);
    RPG.command(state, 'clear', null, 0);
    assert.equal(RPG.requestStock(state, RPG.requestKey(id))[0].id, 'ambrosia' + option);
  }
  assert.equal(seen.size, 21);
});

test('the harbor shop sells a biscuit pouch for 25,000 coins from level one', () => {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'nami');
  const hero = RPG.current(state);
  const item = RPG.goods.biscuitPouch;
  assert.equal(RPG.soldInShop(item), true);
  assert.equal(item.price, 25000);
  assert.equal(item.treasure, true);
  hero.coins = 50000;
  assert.throws(() => RPG.command(state, 'buy', 'nectar'), /구매할 수 없/);
  RPG.command(state, 'buy', 'biscuitPouch');
  assert.equal(hero.coins, 25000);
  assert.equal(hero.bag.biscuitPouch, 1);
  RPG.command(state, 'equip', 'biscuitPouch', 0);
  assert.equal(RPG.healthEquipment(hero).heal10, 5);
  RPG.command(state, 'buy', 'biscuitPouch');
  assert.equal(hero.coins, 0);
  assert.equal(hero.bag.biscuitPouch, 2);
  hero.coins = 24999;
  assert.throws(() => RPG.command(state, 'buy', 'biscuitPouch'), /잔액/);
  assert.equal(hero.coins, 24999);
  assert.equal(hero.bag.biscuitPouch, 2);
  RPG.command(state, 'papaSell', 'biscuitPouch', 1);
  assert.equal(hero.coins, 34999);
  assert.equal(hero.bag.biscuitPouch, 1);
});

test('the gate applies the same treasure threshold to both fish on a double hit',()=>{
  const options={configure:hero=>{hero.jig='lureJig'}};
  for(const draw of [.275-EPSILON,.275]){
    const fish=retained('sunkenGate',options,draw);
    assert.ok(fish.doubleHit);
    for(const item of RPG.landedFish(fish)){
      assert.equal(item.kingdomDrops.includes('blackKnightRod'),draw<.275);
    }
  }
});
