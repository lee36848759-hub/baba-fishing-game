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
const equipmentFactor = .75; // Applied once to the final pre-update gear odds.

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

// Crafting scrolls can appear in treasure news without consuming the one
// equipment slot. Conversely, even non-news scrap competes for that slot.
function equipment(fish) {
  return [fish.drop, fish.extraDrop, ...RPG.landedFish(fish).flatMap(f => f.kingdomDrops || [])]
    .filter(id => id && RPG.goods[id].type !== 'part');
}

// Select an ordinary first hook and a boss partner. The .5 draws keep
// durability and size branches stable, with both gem pairs awarded.
function mixedPair(shared = .99) {
  return {configure:hero=>{hero.jig='lureJig'},rewardDraws:[shared,.5,.5,.5,0,.5,0,0],fallback:.5};
}

// Exercise one threshold without triggering a competing, higher-priority
// reward. Count back from a clean cast to allow for varying rush draws.
function isolatedDraw(location, options, fromEnd, draw) {
  const index=roll(location,options).calls-fromEnd;
  return roll(location,{...options,randomAt:(i,opening)=>i===index?draw:opening[i]??options.fallback}).fish;
}

function firstDrop(loc,pick,configure) {
  return roll(loc,{rewardDraws:[pick],configure}).fish.drop;
}

test('each common slot retains 75% of its final weight, including fallback gear and jigs', () => {
  for (const loc of [...normalHighPoints,'blackSea','descendantsSea']) {
    const high=!['kingdom','lighthouse'].includes(loc);
    const items=[['a0',.002],['a1',.0005],['a2',.0005],
      ...['a3','a4','a5','a6','worldMap','threeBelt','medicineCase','ancientBook','crewDiary',
        'chefKnife','strawHat','biscuitPouch','nectar','ambrosia30','hebeBlessing',
        ...(high?['heraclesRing']:[])].map(id=>[id,.0004])];
    const empty=1-(high?.0094:.009);
    for(const id of ['ancientrod0','ancientreel0'])items.push([id,empty*.0006]);
    for(const id of ['rustRod','rustReel'])items.push([id,empty*.0294]);
    for(const id of ['devilJig','lureJig','poseidonShard'])items.push([id,empty*.94*.001]);
    let end=0;
    for(const [id,weight] of items){
      const half=high&&['ambrosia30','hebeBlessing','heraclesRing'].includes(id);
      const start=end;
      end+=weight*1.1*(half?.5:1)*equipmentFactor;
      for(const p of [start+EPSILON,end-EPSILON])assert.equal(firstDrop(loc,p),id,loc+' '+id);
    }
    assert.equal(firstDrop(loc,end+EPSILON),null);
  }
});

test('level 50 still starts the high-point reduction after gear rebalancing',()=>{
  const rod=RPG.goods.blackKnightRod;
  assert.equal(rod.level,50);
  try {
    for(const [level,cutoff] of [[49,.0002475],[50,.00012375]]){
      rod.level=level;
      for(const draw of [cutoff-EPSILON,cutoff+EPSILON]){
        const fish=roll('sunkenGate',{fallback:draw}).fish;
        assert.equal(fish.kingdomDrops.includes('blackKnightRod'),draw<cutoff);
        assert.equal(fish.kingdomDrops.includes('blackKnightReel'),draw<.00012375);
      }
    }
  } finally {rod.level=50}
});

test('low points award a 0.15% common first slot', () => {
  for(const loc of lowPoints){
    assert.equal(firstDrop(loc,.0015-EPSILON),'a0',loc);
    assert.equal(firstDrop(loc,.0015+EPSILON),'a1',loc);
  }
});

test('boss gear is reduced after native retention while scroll chances stay unchanged',()=>{
  // After the kingdom trio come cursed gear, ring and stone. At the gate,
  // the eye is followed by the rod scroll, gem pair and those three draws.
  for(const [location,id,threshold,fromEnd] of [
    ['kingdom','secretScroll',.22,6],['kingdom','bladeNecklace',.0825,5],
    ['kingdom','ancientRoyalCrown',.0825,4],['lighthouse','afterglowRod',.165],
    ['sunkenGate','whaleEye',.02475,8],
  ])for(const draw of [threshold-EPSILON,threshold+EPSILON]){
    const options={boss:true,fallback:.99};
    const fish=fromEnd?isolatedDraw(location,options,fromEnd,draw):
      roll(location,{...options,rewardDraws:[draw]}).fish;
    assert.equal(treasures(fish).includes(id),draw<threshold,id);
  }
});

test('a second-hook lighthouse boss keeps its rod odds and replaces only the successful shared equipment',()=>{
  // Each hook then rolls three weapons, a gem pair, cursed gear, a ring and a stone.
  for(const draw of [.165-EPSILON,.165+EPSILON]){
    const fish=isolatedDraw('lighthouse',mixedPair(.003*equipmentFactor),1+2*(3+3+3),draw);
    assert.ok(fish.doubleHit&&!fish.boss&&fish.secondFish.boss);
    assert.equal(fish.drop,draw<.165?null:'a2');
    assert.equal(fish.announce,draw>=.165);
    assert.equal(fish.extraDrop,draw<.165?'afterglowRod':null);
    assert.deepEqual(equipment(fish),[draw<.165?'afterglowRod':'a2']);
  }
});

test('robot boss necklace receives the gear reduction while parts keep their original roll',()=>{
  for(const draw of [.46875-EPSILON,.46875+EPSILON]){
    const {fish}=roll('egghead',{boss:true,rewardDraws:[draw,.024-EPSILON,0],fallback:.99});
    assert.equal(fish.drop,draw<.46875?'metalNecklace':'a0');
    assert.equal(fish.extraDrop,'rodPart1');
  }
  const {fish}=roll('egghead',{boss:true,rewardDraws:[0,.024+EPSILON]});
  assert.equal(fish.drop,'metalNecklace');
  assert.equal(fish.extraDrop,null);
});

test('a 50% common increase preserves the lighthouse rod even when the slot fills up',()=>{
  // Empty space, a slot newly saturated by the common bonus, and one
  // already saturated under Santa have different available capacities.
  for(const [apparel,find,configure] of [
    [1,1.25,()=>{}],
    [2,3.75,c=>{c.boots='captainBoots';c.slots[0]='keeperScale'}],
    [3,3.75,c=>{c.shirt='santaShirt';c.pants='santaPants'}]
  ]){
    const pick=draw=>roll('lighthouse',{boss:true,configure,rewardDraws:[draw],fallback:.99}).fish.drop;
    const replace=.1*apparel,retained=2.2;
    const common=retained*(1-replace)*(1-(1-.009*find)*(1-.06*find)*(1-.003*find));
    const originalRod=retained*replace/Math.max(1,retained*replace+common);
    const rod=originalRod*equipmentFactor;
    const room=Math.min(common*1.5,1-originalRod)*equipmentFactor;
    const scale=retained*(1-replace)*find*room/common;
    for(const [end,left,right] of [
      [rod,'afterglowRod','a0'],[rod+.002*scale,'a0','a1'],
      [rod+room-.001*(1-.009*find)*(1-.06*find)*scale,'lureJig','poseidonShard']
    ]){
      assert.equal(pick(end-EPSILON),left);
      assert.equal(pick(end+EPSILON),right);
    }
    assert.equal(pick(rod+room-EPSILON),'poseidonShard');
    assert.equal(pick(rod+room+EPSILON),null);
  }
});

test('the rod scroll has a 22% drop threshold and both materials can be used to forge a rod without treasure news', () => {
  for(const id of ['whiteHorn','rodScroll']){
    assert.equal(RPG.goods[id].type,'part');
    assert.ok(!RPG.goods[id].treasure);
    assert.equal(RPG.newsItem(id),false);
  }
  assert.ok(RPG.newsItem('secretScroll') && RPG.newsItem('whaleEye'));
  const pass=roll('sunkenGate',{boss:true,fallback:.22-EPSILON}).fish;
  const fail=roll('sunkenGate',{boss:true,fallback:.22+EPSILON}).fish;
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

test('a kingdom boss chooses one exclusive over common gear and still awards every material', () => {
  const options={boss:true},ids=['bladeNecklace','ancientRoyalCrown'];
  // All candidates succeed. The last draw breaks the tie between the two exclusives.
  const tie=roll('kingdom',options).calls-1;
  for(const [draw,winner] of [[.5-EPSILON,ids[0]],[.5+EPSILON,ids[1]]]){
    const {state,fish}=roll('kingdom',{boss:true,randomAt:(i,opening)=>i===tie?draw:opening[i]??0});
    assert.deepEqual(equipment(fish),[winner]);
    assert.deepEqual(treasures(fish),['secretScroll',winner]);
    RPG.land(state,fish);
    const bag=RPG.current(state).bag;
    for(const id of ids)assert.equal(bag[id],id===winner?1:undefined);
    assert.equal(bag.diamondGem,3);
    assert.equal(bag.forgeStone,1);
    assert.equal(bag.secretScroll,1);
  }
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

test('each weapon uses its point-specific final rate once', () => {
  const groups = [
    ...normalHighPoints.map(location => [location, location==='sunkenGate'?.00012375:.0002475, ['blackKnightRod', 'blackKnightReel', 'blackKnightSpearTip']]),
    ['dreamIsland', 0.0002475, ['deepSeaRod', 'rainbowReel', 'blackKnightSpearTip']],
  ];
  for (const [location, chance, ids] of groups) for (const [draw, expected] of [[chance - EPSILON, true], [chance + EPSILON, false]]) {
    const { fish } = roll(location, { fallback: draw });
    for (const id of ids) assert.equal((fish.kingdomDrops || []).includes(id), expected, `${location}: ${id}`);
  }
});

test('Dream Island guardian relics share a 9.9 percent final roll', () => {
  for (const [draw, expectedCount] of [[0.099 - EPSILON, 1], [0.099 + EPSILON, 0]]) {
    const { fish } = roll('dreamIsland', { boss: true, fallback: draw });
    assert.equal(fish.kingdomDrops.filter(id => ['keeperFang', 'keeperScale'].includes(id)).length, expectedCount);
  }
});

test('the shared spear tip gets the boss bonus while Dream-only weapons retain their rates',()=>{
  // Three weapons, three gem draws, then cursed gear, ring and stone.
  for(const [id,threshold,fromEnd] of [['deepSeaRod',.000495,9],['rainbowReel',.000495,8],['blackKnightSpearTip',.0007425,7]]){
    for(const draw of [.000495-EPSILON,.000495+EPSILON,.0007425-EPSILON,.0007425+EPSILON]){
      const fish=isolatedDraw('dreamIsland',{boss:true,fallback:.99},fromEnd,draw);
      assert.deepEqual(equipment(fish),draw<threshold?[id]:[],id);
    }
  }
});

test('Fishing Papa passes get the extra 50% only on a boss and cap at one', () => {
  for (const location of [...lowPoints, ...highPoints]) {
    const chance = location === 'dreamIsland' ? 0.528 : highPoints.includes(location) ? 0.264 : 0.24;
    for (const [draw, expected] of [[chance - EPSILON, true], [chance + EPSILON, false]]) {
      assert.equal(roll(location, { fallback: draw }).fish.papaPass, expected, location);
    }
    const threshold = Math.min(1, chance * 3);
    for (const draw of [threshold - EPSILON, Math.min(1 - EPSILON, threshold + EPSILON)]) {
      assert.equal(roll(location, { boss: true, fallback: draw }).fish.papaPass, draw < threshold, location);
    }
  }
});

function rewardIntervals(pick) {
  // Measure the actual categorical output's intervals instead of reading its
  // internal probability table or duplicating the nested selection algorithm.
  const result = new Map();
  const samples = 4096;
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

test('Dream Island scales each prior final weight, including fallback jigs and high-level gear', () => {
  // These independently calculated acceptance values include the old 0.74%
  // primary table, 0.12% ancient / 6% scrap cutoff, and four 0.1% fallback jigs.
  const expected = new Map([
    ['a0', 0.0022], ['a1', 0.00055], ['a2', 0.00055],
    ['a3', 0.00044], ['a4', 0.00044], ['a5', 0.00044], ['a6', 0.00044],
    ...['worldMap', 'threeBelt', 'medicineCase', 'ancientBook', 'crewDiary', 'chefKnife', 'strawHat'].map(id => [id, 0.00044]),
    ['ancientrod0', 0.000655116], ['ancientreel0', 0.000655116],
    ['rustRod', 0.032100684], ['rustReel', 0.032100684],
    ...['devilJig', 'lureJig', 'poseidonShard', 'rainbowJig'].map(id => [id, 0.0010263484]),
    ...['biscuitPouch','nectar','ambrosia30','hebeBlessing','heraclesRing'].map(id=>[id,0.00044]),
    [null, 0.9200430064],
  ]);
  let unclaimed=1;
  for(const [id,chance] of expected){
    if(!id)continue;
    const adjusted=chance*(['ambrosia30','hebeBlessing','heraclesRing','rainbowJig'].includes(id)?1:2)*equipmentFactor;
    unclaimed-=adjusted;
    expected.set(id,adjusted);
  }
  expected.set(null,unclaimed);
  const actual = rewardIntervals(draw=>firstDrop('dreamIsland',draw));
  assert.equal(actual.size,expected.size);
  for (const [id,chance] of expected) {
    assert.ok(actual.has(id),String(id));
    assert.ok(Math.abs(actual.get(id).chance-chance)<1e-10,String(id));
  }
});

test('a saturated treasure slot preserves relative weights while leaving 25% empty',()=>{
  const configure=c=>{
    c.wing='wisdom';
    c.slots=['keeperScale','ambrosia50','metalNecklace','a2'];
    c.boots='soulBoots';c.rod='forge7_fusionRod_2400_70_150_60_60';
    c.reel='forge7_fusionReel_250_70_50_60_60';
  };
  const intervals=rewardIntervals(draw=>firstDrop('dreamIsland',draw,configure));
  const chance=id=>intervals.get(id).chance;
  assert.ok(Math.abs(chance(null)-.25)<1e-10);
  assert.ok(Math.abs(chance('a0')/chance('a1')-4)<1e-8);
  assert.ok(Math.abs(chance('rustRod')-chance('rustReel'))<1e-8);
});

test('high discovery caps the guardian relic roll at 75% and preserves the guaranteed horn', () => {
  function configure(hero) {
    hero.wing = 'wisdom';
    hero.rod = 'forge7_fusionRod_2400_70_150_60_60';
    hero.reel = 'forge7_fusionReel_250_70_50_60_60';
    hero.jig = 'rainbowJig';
    hero.slots = ['forge7_keeperScale', 'forge7_ambrosia50', 'forge7_metalNecklace', 'forge7_a2'];
  }
  // After the relic roll come rod, reel, spear, the gem pair and three independent rolls.
  const options={boss:true,configure,fallback:.99};
  const relicIndex=roll('dreamIsland',options).calls-10;
  const miss=isolatedDraw('dreamIsland',options,10,.75+EPSILON);
  assert.ok(!miss.kingdomDrops.some(id=>['keeperFang','keeperScale'].includes(id)));
  for (const [draw, expected] of [[.5 - EPSILON, 'keeperFang'], [.5 + EPSILON, 'keeperScale']]) {
    const {fish}=roll('dreamIsland',{boss:true,configure,randomAt:(i,opening)=>
      i===relicIndex?.75-EPSILON:i===relicIndex+1?draw:opening[i]??1-EPSILON});
    assert.deepEqual([...fish.kingdomDrops].filter(id => ['keeperFang', 'keeperScale'].includes(id)), [expected]);
  }
  const {fish} = roll('sunkenGate', {boss: true, fallback: .99, configure});
  assert.ok(fish.kingdomDrops.includes('whiteHorn'));
});

test('health treasures follow point gates and retain the rolled ambrosia option at landing and trade', () => {
  const ids=['biscuitPouch','nectar','ambrosia30','hebeBlessing','heraclesRing'];
  for(const [point,eligible] of Object.entries({fishing:1,scylla:1,egghead:2,kingdom:4,lighthouse:4,sunkenGate:5})){
    ids.forEach((id,i)=>{
      const high=['kingdom','lighthouse','sunkenGate'].includes(point);
      const base=point==='sunkenGate'&&i>=2?.0082+(.5*(i-2)+.25)*.0004:.0076+.0004*i;
      const {fish}=roll(point,{rewardDraws:[base*(high?1.1:1)*equipmentFactor,0]});
      if(i<eligible)assert.equal(fish.drop,id,point);
      else assert.ok(!ids.includes(fish.drop),point);
    });
  }
  const {state,fish}=roll('kingdom',{rewardDraws:[.0084*1.1*equipmentFactor,0]});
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
      rewardDraws: [.0084*1.1*equipmentFactor], randomAt: (i, opening) => opening[i] ?? next(),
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

test('only the boss hook receives the extra 50% on shared weapons on a mixed double hit',()=>{
  // Both hooks roll weapons and gems, the boss adds eye and scroll, and
  // each hook then rolls cursed gear, a ring and a stone.
  const ids=['blackKnightRod','blackKnightReel','blackKnightSpearTip'];
  for(const [hook,threshold,start] of [[0,.00012375,20],[1,.00037125,14]]){
    for(const [offset,id] of ids.entries()){
      for(const draw of [.00012375-EPSILON,.00012375+EPSILON,.00037125-EPSILON,.00037125+EPSILON]){
        const fish=isolatedDraw('sunkenGate',mixedPair(),start-offset,draw);
        assert.ok(fish.doubleHit&&!fish.boss&&fish.secondFish.boss);
        assert.equal(RPG.landedFish(fish)[hook].kingdomDrops.includes(id),draw<threshold,id);
        assert.deepEqual(equipment(fish),draw<threshold?[id]:[],id);
      }
    }
  }
});

test('a mixed gate pair shares one equipment award across both hooks and keeps both material bundles',()=>{
  const {state,fish}=roll('sunkenGate',{configure:hero=>{hero.jig='lureJig'}});
  assert.ok(fish.doubleHit&&!fish.boss&&fish.secondFish.boss);
  assert.deepEqual(equipment(fish),['whaleEye']);
  assert.ok(fish.secondFish.kingdomDrops.includes('whaleEye'));
  RPG.land(state,fish);
  const bag=RPG.current(state).bag;
  assert.equal(bag.whaleEye,1);
  assert.equal(bag.diamondGem,6);
  assert.equal(bag.forgeStone,2);
  assert.equal(bag.whiteHorn,1);
  assert.equal(bag.rodScroll,1);
});
