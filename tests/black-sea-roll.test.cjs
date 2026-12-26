const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const source = path => readFileSync(join(__dirname, '..', path), 'utf8');
const { RPG, waters, profiles, blackRoadSources } = runInNewContext(
  source('rpg/model.js') + '\n' + source('rpg/fish.js') +
  '\n;({ RPG, waters, profiles, blackRoadSources })'
);

function trip(level, setup = () => {}, unlocked = true) {
  const state = RPG.fresh();
  if (unlocked) state.blackRoadUnlocked = true;
  RPG.command(state, 'create', 'nami');
  const hero = RPG.current(state);
  hero.xp = RPG.xpForLevel(level);
  hero.rod = 'blackKnightRod';
  hero.reel = 'blackKnightReel';
  setup(hero);
  function roll(location, sequence = [], fallback = 0.9, megaRandom = () => .999999) {
    let calls = 0;
    const fish = RPG.roll(state, location, waters, profiles, () => sequence[calls++] ?? fallback,
      false, megaRandom);
    return { fish, calls };
  }
  return { state, hero, roll };
}

const bosses = waters.blackRoad.slice(0, -40);
const champions = waters.blackRoad.slice(-40);
const select = (i, n) => (i + 0.5) / n;

test('entry thresholds precede any trip wear or consumption', () => {
  for (const [point, level] of [['blackRoad', 85], ['blackSea', 90]]) {
    const low = trip(level - 1);
    const before = JSON.stringify(low.state);
    assert.throws(() => low.roll(point), new RegExp('Lv\\.' + level));
    assert.equal(JSON.stringify(low.state), before);
    assert.equal(trip(level).roll(point).fish.loc, point);
  }
});

test('only a landing of the Dream Island keeper in its native waters opens the crossing', () => {
  const { state, hero, roll } = trip(200, undefined, false);
  const checkLocked = () => {
    const before = JSON.stringify(state);
    assert.throws(() => roll('blackRoad'), /몽환섬지기/);
    assert.equal(JSON.stringify(state), before);
  };
  checkLocked();
  const boss = roll('dreamIsland', [0]).fish;
  assert.equal(boss.name, '몽환섬지기');
  assert.equal(boss.boss, true);
  checkLocked(); // Encountering and losing the fight must not count.
  const ordinary = roll('dreamIsland', [.99]).fish;
  assert.equal(ordinary.boss, false);
  RPG.land(state, ordinary);
  checkLocked();
  const index = bosses.indexOf(boss.name);
  const returning = trip(85).roll('blackRoad', [0, select(index, bosses.length)]).fish.nextFight;
  assert.equal(returning.sourceLoc, 'dreamIsland');
  assert.equal(returning.name, boss.name);
  RPG.land(state, returning);
  checkLocked();
  hero.seen['dreamIsland/몽환섬지기'] = true;
  checkLocked(); // Journal edits alone are not proof of a catch.
  RPG.land(state, boss);
  assert.equal(state.blackRoadUnlocked, true);
  RPG.command(state, 'settle');
  RPG.command(state, 'create', 'sanji');
  RPG.current(state).xp = RPG.xpForLevel(84);
  assert.throws(() => roll('blackRoad'), /85/);
  RPG.current(state).xp = RPG.xpForLevel(85);
  assert.equal(roll('blackRoad').fish.loc, 'blackRoad');
});

test('a keeper caught second on a double hit also unlocks the road', () => {
  const { state, roll } = trip(85, c => { c.jig = 'lureJig'; }, false);
  const pair = roll('dreamIsland', [.99], 0).fish;
  assert.ok(!pair.boss && pair.doubleHit && pair.secondFish.boss);
  assert.equal(pair.secondFish.name, '몽환섬지기');
  assert.throws(() => roll('blackRoad'), /몽환섬지기/);
  RPG.land(state, pair);
  assert.equal(state.blackRoadUnlocked, true);
  assert.equal(roll('blackRoad').fish.loc, 'blackRoad');
});

test('40 returning champions and all 12 original bosses can be landed in order', () => {
  const previous = Object.entries(waters).filter(([name]) => !['blackSea','blackRoad','descendantsSea'].includes(name));
  const originalBosses = previous.flatMap(([key, names]) => names.slice(0, key === 'scylla' ? 2 : 1));
  assert.equal(bosses.length, 12);
  assert.deepEqual(new Set(bosses), new Set(originalBosses));
  assert.equal(new Set(waters.blackRoad).size, 52);
  for (let i = 0; i < champions.length; i++) {
    const j = i % bosses.length;
    const { roll } = trip(85);
    const { fish } = roll('blackRoad', [select(i, 40), select(j, 12)], 0.15);
    assert.equal(fish.name, champions[i]);
    assert.equal(fish.boss, false);
    assert.equal(fish.nextFight.name, bosses[j]);
    assert.equal(fish.nextFight.boss, true);
    assert.equal(fish.nextFight.nextFight, undefined);
    for (const f of [fish, fish.nextFight]) {
      assert.equal(f.loc, 'blackRoad');
      assert.equal(f.sourceLoc, blackRoadSources[f.name]);
      assert.ok(waters[f.sourceLoc].includes(f.name));
      assert.ok(f.champion && f.large && !f.doubleHit && !f.mega);
      assert.equal(f.overload, false, f.name);
    }
  }
});

test('each road fight independently rolls mega at the common threshold and awards XP only on landing', () => {
  assert.equal(RPG.megaChance,.06);
  assert.equal(RPG.ultraChance,.015);
  for(const firstMega of [false,true])for(const bossMega of [false,true]){
    const {state,hero,roll}=trip(85);
    const xp=hero.xp;
    let draws=0;
    const megaRandom=()=>(draws++===0?firstMega:bossMega)?RPG.megaChance-1e-9:RPG.megaChance+RPG.ultraChance;
    const {fish}=roll('blackRoad',[0,select(8,12)],.3,megaRandom);
    const second=fish.nextFight;
    for(const [catchFish,isMega,isBoss] of [[fish,firstMega,false],[second,bossMega,true]]){
      assert.equal(catchFish.boss,isBoss);assert.equal(catchFish.champion,true);
      assert.equal(Boolean(catchFish.mega),isMega);
      assert.equal(Boolean(RPG.megaRush(catchFish,4)),isMega);
      assert.equal(catchFish.sourceLoc,blackRoadSources[catchFish.name]);
    }
    RPG.land(state,fish);
    assert.equal(hero.xp,xp+(firstMega?5:2));
    RPG.land(state,second);
    assert.equal(hero.xp,xp+(firstMega?5:2)+(bossMega?5:3));
  }
});

test('both fights share one paid cast and buffs but only landed fish are awarded', () => {
  const { state, hero, roll } = trip(85, c => {
    c.meal = { id: 'herring', left: 1 };
    c.mealQueue = [{ id: 'sashimi', qty: 1 }];
    c.jig = 'lureJig';
    c.condition = { rod: 1, reel: 1 };
    c.buffs = { power: 1 };
    c.selectedBread = 'power';
  });
  const xp = hero.xp;
  const { fish } = roll('blackRoad', [0, select(8, 12)], 0);
  const second = fish.nextFight;
  for (const f of [fish, second]) {
    assert.equal(f.doubleHit, false);
    assert.equal(f.secondFish, undefined);
    assert.equal(f.powerBread, true);
    assert.equal(f.meal, 'herring');
  }
  assert.equal(hero.buffs.power, undefined);
  assert.equal(hero.meal.id, 'sashimi');
  assert.equal(hero.meal.left, 20);
  assert.equal(hero.condition.rod, 0);
  assert.equal(hero.condition.reel, 0);
  assert.equal(second.rodDamage, RPG.championWear(second));
  RPG.land(state, fish);
  assert.equal(hero.xp, xp + 2);
  assert.equal(hero.seen['blackRoad/' + fish.name], true);
  assert.equal(hero.seen['blackRoad/' + second.name], undefined);
  assert.equal(hero.bag.bladeNecklace, undefined);
  RPG.land(state, second);
  assert.equal(hero.xp, xp + 5);
  assert.equal(hero.seen['blackRoad/' + second.name], true);
  assert.equal(hero.seen[second.sourceLoc + '/' + second.name], undefined);
  assert.equal(hero.bag.bladeNecklace, 1);
});

test('road bosses keep native loot tables but apply the level 85 reduction only once', () => {
  const loot = f => [f.drop, f.extraDrop, f.kingdomDrops, f.papaPass, f.coinBag, f.announce];
  for (const [index, name] of bosses.entries()) {
    const source = blackRoadSources[name];
    for (const draw of [0, .0003, .003, .016, .03, .04124, .04126, .049, .07, .08249, .08251, .099, .101, .2, .234374, .234376, .31, .49, .51, .55, .8]) {
      const { fish } = trip(85).roll('blackRoad', [0, select(index, bosses.length)], draw);
      const native = [0, 0.5];
      if (source === 'scylla') native.push(name === waters.scylla[1] ? 0 : 0.9);
      const expected = trip(85).roll(source, native, draw).fish;
      assert.equal(expected.name, name);
      // The crossing uses Lv.85 retention. Unlike the old second draw,
      // reducing a boss weight now reopens the common slot below it.
      if(source==='egghead'||source==='lighthouse'){
        const robot=source==='egghead',bossRate=robot?.3125:.1,point=robot?1:1.1;
        const bossItem=robot?'metalNecklace':'afterglowRod';
        const gearFactor=.75,ordinary=(1-bossRate)*point*3*gearFactor,find=1.25;
        const lowAccessories=.0082*find;
        const highAccessories=(robot?0:.0008)*find;
        const empty=1-lowAccessories-highAccessories;
        const bossEnd=bossRate*point*gearFactor;
        const start=bossEnd+ordinary*(lowAccessories+highAccessories/2+empty*.0012*find);
        const scrap=ordinary*empty*(.06-.0012)*find;
        const perJig=ordinary*empty*(1-.06*find)*.001*find;
        if(draw<bossEnd)expected.drop=bossItem;
        else if(draw<start){
          const common=[['a0',.002],['a1',.0005],['a2',.0005],
            ...['a3','a4','a5','a6','worldMap','threeBelt','medicineCase','ancientBook',
              'crewDiary','chefKnife','strawHat','biscuitPouch','nectar'].map(id=>[id,.0004]),
            ...(robot?[]:[['ambrosia'+(30+Math.floor(draw*21)),.0002],['hebeBlessing',.0002]]),
            ['ancientrod0',empty*.0006],['ancientreel0',empty*.0006]];
          let ticket=(draw-bossEnd)/(ordinary*find);
          expected.drop=common.find(([,weight])=>(ticket-=weight)<0)[0];
        }
        else if(draw>=start&&draw<start+scrap)expected.drop=draw<start+scrap/2?'rustRod':'rustReel';
        else if(draw>=start+scrap){
          const jig=Math.floor((draw-start-scrap)/perJig);
          expected.drop=['devilJig','lureJig','poseidonShard'][jig]??null;
        }
        if(robot&&draw>=.012)expected.extraDrop=null;
      }
      const limits={blackKnightRod:.00037125,blackKnightReel:.00037125,blackKnightSpearTip:.00037125,
        secretScroll:.11,ancientRoyalCrown:.04125,bladeNecklace:.04125};
      if(source==='egghead')for(const id of ['blackKnightRod','blackKnightReel'])limits[id]=.0003375;
      if(['egghead','kingdom','lighthouse'].includes(source)&&expected.kingdomDrops)
        expected.kingdomDrops=expected.kingdomDrops.filter(id=>draw<(limits[id]??1));
      // Native royal relics mask the ordinary slot up to .0825. On the road they
      // stop at .04125, so check the ordinary draw with the native relic rolls off.
      if(source==='kingdom'&&draw>=.04125&&draw<.0825)
        expected.drop=trip(85).roll(source,[0,.5,.5,.5,.5,draw]).fish.drop;
      // Independent treasures use the selected point even for fish from Lv.1.
      if(expected.kingdomDrops)expected.kingdomDrops=expected.kingdomDrops.filter(id=>!RPG.cursedGear.includes(id)&&id!=='christopherRing');
      const exclusive=['ruby','staffUpper','staffLower','metalNecklace','afterglowRod',
        'bladeNecklace','ancientRoyalCrown','whaleEye','keeperFang','keeperScale'];
      const hasExclusive=[expected.drop,...(expected.kingdomDrops||[])].some(id=>exclusive.includes(id));
      const cursedChance=3*RPG.cursedRate;
      // A boss exclusive beats shared gear. For these fixed draws a tie
      // between a curse and Christopher always selects the first candidate.
      const shared=draw<3*cursedChance?RPG.cursedGear[Math.floor(draw/cursedChance)]:
        draw<3*RPG.christopherRate?'christopherRing':null;
      if(!hasExclusive&&shared){
        expected.drop=null;
        const drops=expected.kingdomDrops??=[];
        drops.splice(drops.includes('forgeStone')?drops.indexOf('forgeStone'):drops.length,0,shared);
      }
      expected.announce=RPG.newsItem(expected.drop);
      assert.deepEqual(loot(fish.nextFight), loot(expected), name + ' at ' + draw);
    }
  }
});

test('45 armored fish start at large size and can upgrade to champion, plus a separate boss', () => {
  assert.equal(waters.blackSea[0], '검은 해마');
  assert.equal(new Set(waters.blackSea).size, 46);
  for (let i = 0; i < 45; i++) {
    for (const draw of [0.199, 0.2]) {
      const { fish } = trip(90).roll('blackSea', [0.99, select(i, 45)], draw);
      assert.equal(fish.name, waters.blackSea[i + 1]);
      assert.equal(fish.large, true);
      assert.equal(fish.boss, false);
      assert.equal(fish.champion, draw < 0.2);
      assert.equal(fish.nextFight, undefined);
      assert.ok(!fish.kingdomDrops.some(id => /^(guardianRing|knightBelt)/.test(id)));
    }
  }
});

test('black seahorse rolls each accessory at 7.5% but awards only one when both succeed', () => {
  function drops(choices, ring = false, tie = .9) {
    const setup = hero => { if (ring) hero.slots[0] = 'guardianRing30'; };
    const { calls } = trip(90, setup).roll('blackSea', [0]);
    // Vary the accessory rolls, miss cursed gear and the ring, then receive the guaranteed stone.
    const rolls = [0, ...Array(calls - 6).fill(.9), ...choices, .9, .9, .9, tie];
    const { state, hero, roll } = trip(90, setup);
    const { fish } = roll('blackSea', rolls);
    assert.equal(fish.name, '검은 해마');
    assert.equal(fish.boss, true);
    RPG.land(state, JSON.parse(JSON.stringify(fish)));
    for (const id of fish.kingdomDrops) {
      assert.equal(hero.bag[id], id === 'sapphireGem' ? 2 : 1);
      assert.ok(RPG.goods[id]);
    }
    assert.equal(Object.keys(hero.bag).filter(id=>/^(guardianRing|knightBelt)/.test(id)&&hero.bag[id]).length,
      fish.kingdomDrops.filter(id=>/^(guardianRing|knightBelt)/.test(id)).length);
    return [...fish.kingdomDrops];
  }
  const rewards=(...relics)=>['sapphireGem','sapphireGem',...relics,'forgeStone'];
  assert.deepEqual(drops([.075001, .075001]), rewards());
  assert.deepEqual(drops([.074999, 0, .075001]), rewards('guardianRing30'));
  assert.deepEqual(drops([.075001, .074999, 0]), rewards('knightBelt5'));
  assert.deepEqual(drops([.01, .999999, .01, .999999], false, .499999), rewards('guardianRing60'));
  assert.deepEqual(drops([.01, .999999, .01, .999999], false, .5), rewards('knightBelt10'));
  assert.deepEqual(drops([.097499, 0, .9], true), rewards('guardianRing30'));
  assert.deepEqual(drops([.9, .097499, 0], true), rewards('knightBelt5'));
  assert.deepEqual(drops([.097501, .097501], true), rewards());
});
