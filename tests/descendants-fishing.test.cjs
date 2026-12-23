'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const source = file => readFileSync(join(__dirname, '..', file), 'utf8');
const { RPG, waters, profiles } = runInNewContext(
  source('rpg/model.js') + '\n' + source('rpg/fish.js') + '\n;({RPG,waters,profiles})'
);
const island = 'descendantsSea';
const gems = ['diamondGem','emeraldGem','rubyGem','tungstenGem','sapphireGem'];
const pool = [...gems, 'tranium','tranium','tranium'];

function angler(level = 95) {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'nami');
  const hero = RPG.current(state);
  hero.xp = RPG.xpForLevel(level);
  hero.rod = 'blackKnightRod';
  hero.reel = 'blackKnightReel';
  const roll = random => RPG.roll(state, island, waters, profiles, random, false, () => .9);
  return { state, hero, roll };
}

test('Descendants Island requires Lv.95, and the first entry is a regular species too', () => {
  const low = angler(94), before = JSON.stringify(low.state);
  assert.throws(() => low.roll(() => 0), /Lv\.95/);
  assert.equal(JSON.stringify(low.state), before);
  assert.equal(waters[island].length, 100);
  assert.equal(new Set(waters[island]).size, 100);
  for (const [index,name] of waters[island].entries()) {
    const { hero, roll } = angler();
    hero.slots = ['a1','keeperFang','ruby','whaleEye'];
    hero.jig = 'jBoss';
    assert.equal(RPG.bossChance(hero, island), 0);
    const draws = [0, (index + .5) / 100];
    const fish = roll(() => draws.shift() ?? .9);
    assert.equal(fish.name, name);
    assert.equal(fish.boss, false);
    assert.equal(fish.large, false);
    assert.equal(fish.champion, false);
    assert.equal(fish.nextFight, undefined);
    assert.ok(Number.isFinite(fish.kg) && fish.kg > 0);
  }
});

test('neither fish in a double hit can become a boss, even on zero draws', () => {
  const { hero, roll } = angler();
  hero.jig = 'lureJig';
  const pair = [...RPG.landedFish(roll(() => 0))];
  assert.equal(pair.length, 2);
  for (const fish of pair) {
    assert.equal(fish.boss, false);
    assert.equal(fish.champion, true);
    assert.equal(fish.name, waters[island][0]);
    assert.equal(fish.kingdomDrops.filter(id => gems.includes(id)).length, 2);
  }
});

test('tranium drops only on the island, at three times the weight of each existing gem', () => {
  // Doubling the former 51.5328% discovery guarantees a pair, including at the highest draw.
  const highest = 1 - Number.EPSILON;
  assert.deepEqual([...RPG.rollGemDrops(island, () => highest)], ['tranium', 'tranium']);
  // Enumerate both independent eight-way draws, including repeated gems.
  const counts = {};
  for (const [i,first] of pool.entries()) for (const [j,second] of pool.entries()) {
    const draws = [highest, (i + .5) / 8, (j + .5) / 8];
    const result = [...RPG.rollGemDrops(island, () => draws.shift())];
    assert.deepEqual(result,[first,second]);
    for (const id of result) counts[id] = (counts[id] || 0) + 1;
  }
  for (const id of gems) assert.equal(counts.tranium, 3 * counts[id]);
  for (const loc of Object.keys(waters)) if (loc !== island) {
    for (let i = 0; i < 40; i++) {
      const draws = [0, i / 40, 1 - Number.EPSILON];
      assert.ok(!RPG.rollGemDrops(loc, () => draws.shift()).includes('tranium'), loc);
    }
  }
});

test('ordinary catches persist a pair of tranium only on landing, with no treasure reroll', () => {
  const { state, hero, roll } = angler();
  let n = 0;
  const calibration = angler().roll(() => { n++; return .25; });
  assert.deepEqual([...calibration.kingdomDrops], ['rubyGem','rubyGem','forgeStone']);
  const sequence = Array(n).fill(.25);
  // Change only the two gem draws, keeping the series, ring and stone draws unchanged.
  sequence.splice(-5, 2, .7, .99);
  const fish = roll(() => sequence.shift() ?? .99);
  assert.equal(fish.boss, false);
  assert.deepEqual([...fish.kingdomDrops], ['tranium','tranium','forgeStone']);
  assert.equal(hero.bag.tranium, undefined);
  assert.equal(hero.bag.forgeStone, undefined);
  RPG.land(state, fish);
  assert.equal(hero.bag.tranium, 2);
  assert.equal(hero.bag.forgeStone, 1);
});

test('tranium is a player-tradable assembly part, unavailable to all NPC purchase and sale commands', () => {
  const {state, hero} = angler();
  const id = 'tranium', gem = RPG.goods[id];
  assert.equal(gem.name, '트라니륨');
  assert.equal(gem.type, 'part');
  assert.equal(RPG.soldInShop(gem), false);
  assert.equal(RPG.gemBuyPrice(id), 0);
  assert.equal(Object.hasOwn(RPG.gemNames, id), false);
  assert.equal(RPG.marketCategory(id), 'etc');
  assert.equal(RPG.requestKey(id), id);
  assert.ok(RPG.requestCatalog().some(item => item.id === id));
  hero.bag[id] = 20;
  hero.coins = 100000;
  hero.papaPasses = 1;
  const before = JSON.stringify(state);
  for(const op of ['buy','sell','papaBuy','papaSell','buyGem','sellGem','buyScroll']) {
    assert.throws(() => RPG.command(state, op, id, 1), /트라니륨/);
    assert.equal(JSON.stringify(state), before);
  }
});
