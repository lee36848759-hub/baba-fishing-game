const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const model = fs.readFileSync(path.join(root, 'rpg/model.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const context = vm.createContext({});
vm.runInContext(model + '\n' + fs.readFileSync(path.join(root, 'rpg/fish.js'), 'utf8') +
  '\n;globalThis.subject = { RPG, waters, profiles };', context);
const { RPG, waters, profiles } = context.subject;
const itemId = 'blackKnightSpearTip';
const itemName = '흑기사의 부러진 창끝';
const eligiblePoints = ['kingdom', 'lighthouse', 'sunkenGate', 'dreamIsland'];
const lowerPoints = ['fishing', 'rocks', 'deep', 'windmill', 'mystery', 'scylla', 'egghead'];
const plain = value => JSON.parse(JSON.stringify(value));

function account(heroId = 'luffy', level = 100) {
  const state = RPG.fresh();
  RPG.command(state, 'create', heroId);
  const hero = RPG.current(state);
  hero.xp = RPG.xpForLevel(level);
  hero.bag[itemId] = 2;
  return { state, hero };
}

function equipped(heroId = 'luffy', level = 100) {
  const result = account(heroId, level);
  RPG.command(result.state, 'equip', itemId, 0);
  return result;
}

test('the necklace is a level-60 treasure and sells for exactly 90,000 coins', () => {
  const item = RPG.goods[itemId];
  assert.equal(item.name, itemName);
  assert.equal(item.type, 'acc');
  assert.equal(item.level, 60);
  assert.equal(item.treasure, true);
  assert.equal(RPG.newsItem(itemId), true);
  assert.equal(RPG.salePrice(item), 90000);
  const { state, hero } = account('nami');
  hero.coins = 127;
  RPG.command(state, 'papaSell', itemId, 1);
  assert.equal(hero.coins, 90127);
  assert.equal(hero.bag[itemId], 1);
  RPG.command(state, 'equip', itemId, 0);
  assert.throws(() => RPG.command(state, 'papaSell', itemId, 1));
  assert.equal(hero.coins, 90127);
});

test('level 59 cannot equip it; level 60 can, but a second slot cannot duplicate it', () => {
  const { state, hero } = account('zoro', 59);
  assert.throws(() => RPG.command(state, 'equip', itemId, 0));
  assert.deepEqual(plain(hero.slots), [null, null, null, null]);
  hero.xp = RPG.xpForLevel(60);
  RPG.command(state, 'equip', itemId, 0);
  assert.equal(hero.slots[0], itemId);
  assert.throws(() => RPG.command(state, 'equip', itemId, 1));
  assert.equal(hero.slots.filter(id => id === itemId).length, 1);
  assert.equal(hero.bag[itemId], 2);
});

test('two owned necklaces may equip two characters, and transfer cannot create a duplicate', () => {
  const { state, hero: luffy } = equipped('luffy');
  RPG.command(state, 'create', 'robin');
  const robin = RPG.current(state);
  robin.xp = RPG.xpForLevel(60);
  RPG.command(state, 'equip', itemId, 0);
  assert.equal(luffy.slots[0], itemId);
  assert.equal(robin.slots[0], itemId);
  assert.equal(RPG.wearers(state, itemId).length, 2);
  assert.throws(() => RPG.command(state, 'transfer', itemId, { from: 'luffy', slot: 1 }));
  assert.equal(luffy.slots[0], itemId);
  assert.equal(robin.slots.filter(id => id === itemId).length, 1);
  assert.equal(robin.bag[itemId], 2);
});

test('the two chances are 10% for six characters and 15% for Luffy, only while equipped', () => {
  for (const heroId of Object.keys(RPG.heroes)) {
    const { state, hero } = account(heroId);
    const before = RPG.fightStats(hero, {});
    const beforeBoss = RPG.bossChance(hero, 'scylla');
    assert.equal(before.spearStunChance, 0);
    RPG.command(state, 'equip', itemId, 0);
    const fight = RPG.fightStats(hero, {});
    const expected = heroId === 'luffy' ? 0.15 : 0.10;
    assert.equal(fight.spearStunChance, expected, heroId);
    assert.equal(fight.instantLandChance - before.instantLandChance, expected, heroId);
    assert.equal(RPG.bossChance(hero, 'scylla'), beforeBoss, 'no unrelated owner bonus');
    RPG.command(state, 'clear', undefined, 0);
    assert.equal(RPG.fightStats(hero, {}).spearStunChance, 0);
  }
});

test('existing instant-land equipment keeps its contribution and the necklace counts once', () => {
  for (const heroId of ['luffy', 'nami']) {
    const { hero } = equipped(heroId);
    hero.rod = 'deepSeaRod';
    hero.reel = 'rainbowReel';
    hero.slots[1] = 'keeperFang';
    const expected = heroId === 'luffy' ? 0.55 : 0.50;
    assert.equal(RPG.fightStats(hero, {}).instantLandChance, expected);
    // Even malformed historical state cannot multiply this unique item's effects.
    hero.slots[2] = itemId;
    assert.equal(RPG.fightStats(hero, {}).instantLandChance, expected);
  }
});

function cast(location, boss = false, secondBoss = null, tie = .999999) {
  const { state, hero } = account('nami');
  hero.bag[itemId] = 0;
  const double = secondBoss !== null, miss = .999999;
  hero.jig = double ? 'lureJig' : 'j0';
  const draws = [boss ? 0 : miss];
  if (eligiblePoints.includes(location)) {
    // Pick the largest fish so every location takes both rush draws. Miss
    // the ordinary item, pass, damage and burst rolls before the second hook.
    draws.push(...Array(8).fill(miss));
    if (double) draws.push(0);
    draws.push(miss, miss);
    if (double) {
      draws.push(secondBoss ? 0 : miss, ...Array(4).fill(miss));
      if (location === 'lighthouse' && secondBoss) draws.push(miss);
    }
    for (const isBoss of double ? [boss, secondBoss] : [boss]) {
      // Isolate the spear from rods, reels and exclusive boss rewards.
      if (isBoss && location === 'dreamIsland') draws.push(miss);
      draws.push(miss, miss, 0);
      if (isBoss && location === 'sunkenGate') draws.push(miss, miss);
      draws.push(miss); // gem chance
      if (isBoss || location === 'dreamIsland') draws.push(miss, miss);
      if (isBoss && location === 'kingdom') draws.push(miss, miss, miss);
    }
  }
  const fallback = eligiblePoints.includes(location) ? tie : 0;
  const fish = RPG.roll(state, location, waters, profiles, () => draws.shift() ?? fallback, false, () => miss);
  return { state, hero, fish };
}

test('ordinary fish and bosses can award it in all four eligible points, never below them', () => {
  for (const location of eligiblePoints) for (const boss of [false, true]) {
    const { fish } = cast(location, boss);
    assert.equal(fish.boss, boss);
    assert.ok(fish.kingdomDrops.includes(itemId), `${location}: ${boss ? 'boss' : 'ordinary'}`);
  }
  for (const location of lowerPoints) for (const boss of [false, true]) {
    const { fish } = cast(location, boss);
    assert.ok(!(fish.kingdomDrops || []).includes(itemId), location);
  }
});

test('two successful spear rolls pay twice only when both fish are ordinary', () => {
  for (const location of eligiblePoints) for (const first of [false, true]) for (const second of [false, true]) {
    const expected = first || second ? 1 : 2;
    const { state, hero, fish } = cast(location, first, second, .5);
    const label = [location, first, second].join(' ');
    assert.equal(fish.doubleHit, true, label);
    assert.deepEqual([...RPG.landedFish(fish)].map(f => f.boss), [first, second], label);
    // Either hook can keep the winning piece in a tie, including mixed landings.
    const winners = f => [...RPG.landedFish(f)].map(item => item.kingdomDrops.includes(itemId));
    assert.deepEqual(winners(fish), [expected === 2, true], label);
    if (expected === 1) assert.deepEqual(winners(cast(location, first, second, .499999).fish), [true, false], label);
    const loot = [fish.drop, fish.extraDrop, ...RPG.landedFish(fish).flatMap(f => f.kingdomDrops)];
    assert.deepEqual(loot.filter(id => id && RPG.goods[id].type !== 'part'), Array(expected).fill(itemId), label);
    RPG.land(state, fish);
    assert.equal(hero.bag[itemId], expected, label);
    if (location === 'sunkenGate') assert.equal(hero.bag.whiteHorn || 0, Number(first) + Number(second), label);
  }
});

function functionSlice(startLabel, endLabel) {
  const start = html.indexOf(startLabel);
  const end = html.indexOf(endLabel, start);
  assert.ok(start >= 0 && end > start, startLabel);
  return html.slice(start, end);
}
const powerSource = functionSlice('let criticalReel=null;', 'function sizeLabel(');
const stunSource = fs.readFileSync(path.join(root, 'rpg/crystal/combat.js'), 'utf8') + '\n' +
  functionSlice('function controlsLocked(){', 'function drawCriticalStamp(');

function fightHarness({ heroId = 'nami', tier = 15, draws = [], distance = 200, rod = null, stunEnd = 0 } = {}) {
  const { hero } = equipped(heroId);
  hero.rod = rod;
  const messages = [], finished = [], misses = [];
  let drawIndex = 0;
  const math = Object.create(Math);
  math.random = () => draws[drawIndex++] ?? 0.999999;
  const fields = { power: {}, exitOverlay: { classList: { contains: () => false } } };
  const live = vm.createContext({
    RPG: { ...RPG, hookTier: () => tier }, BABA: { hero: () => hero }, Math: math,
    document:{body:{setAttribute(){},removeAttribute(){}}},activePlayId:'test',queueCatch(){},missSignal:{},calmMotion:{matches:true},stopKingdomBell(){}, phase: 'fight', fishingPaused: false, charge: 8, powerCooldown: () => 8, $: id => fields[id],
    castAngler: hero, stopReelSounds() {}, afterglowHero: null, afterglowCharge: 0,
    time: 5, fightAge: 10, powerPressUntil: 0, hookedDistance: 200, dist: distance,
    afterglowUntil: 0, doubleMaxUntil: 0, maxHookUntil: 0, powerKick: 0, energy: 100, fishEndurance: 1, playerHealth: 100, playerMaxHealth: 100,
    assignedCatch: { boss: false, large: false },
    stunEnd, stunStampUntil: 0, runningFish: true, surgeStrength: 5, tension: 60, zeroTension: 2,
    fishContact: () => ({ x: 0, y: 0 }), splash() {}, tone() {}, vibrate() {},
    notice: (...args) => messages.push(args), showMiss: what => misses.push(what),
    finish: won => finished.push(won),
  });
  vm.runInContext(stunSource + '\n' + powerSource, live);
  return { live, messages, finished, misses, run: () => vm.runInContext('usePower()', live) };
}

test('MAX stun uses strict 10%/15% thresholds, lasts five seconds, and releases tension', () => {
  for (const [heroId, chance] of [['nami', 0.10], ['luffy', 0.15]]) {
    const success = fightHarness({ heroId, draws: [0.999999, 0.999999, chance - 1e-9] });
    success.run();
    assert.equal(success.live.stunEnd, 15, heroId);
    assert.equal(success.live.tension, 0);
    assert.equal(success.live.runningFish, false);
    assert.equal(success.live.zeroTension, null);
    assert.ok(success.messages.some(([message]) => message.includes(itemName)));
    const boundary = fightHarness({ heroId, draws: [0.999999, 0.999999, chance] });
    boundary.run();
    assert.equal(boundary.live.stunEnd, 0, heroId);
  }
});

test('MAX instant defeat uses the correct threshold and the normal successful-landing path', () => {
  for (const [heroId, chance] of [['nami', 0.10], ['luffy', 0.15]]) {
    const success = fightHarness({ heroId, draws: [0.999999, chance - 1e-9] });
    success.run();
    assert.deepEqual(success.finished, []);
    assert.ok(success.live.dist > 0);
    vm.runInContext('advanceCriticalReel(5.01)', success.live);
    assert.deepEqual(success.finished, [true]);
    assert.equal(success.live.energy, 0);
    assert.equal(success.live.dist, 0);
    assert.equal(success.live.assignedCatch.instantLandSource, itemName);
    const boundary = fightHarness({ heroId, draws: [0.999999, chance] });
    boundary.run();
    assert.deepEqual(boundary.finished, []);
  }
});

test('ordinary hooks, missed hooks, and zero-recovery MAX cannot trigger either necklace effect', () => {
  for (const settings of [
    { tier: 14, draws: [0.999999, 0, 0] },
    { tier: 15, draws: [0, 0, 0] },
    { tier: 15, distance: 2, draws: [0.999999, 0, 0] },
  ]) {
    const h = fightHarness(settings);
    h.run();
    assert.deepEqual(h.finished, []);
    assert.equal(h.live.stunEnd, 0);
  }
});

test('royal rod rolls cover the new ranges and legacy rods keep their grade and stock key', () => {
  const min = RPG.rollEpic('royalrod', () => 0);
  const max = RPG.rollEpic('royalrod', () => .999999);
  assert.equal(min, 'royalrodv2_1800_35_30_30_5');
  assert.equal(max, 'royalrodv2_2200_55_100_50_10');
  for (const [i, seconds] of [5, 7, 8, 10].entries()) {
    const key = 'royalrod_1800_55_100_30_' + (3+i);
    const g = RPG.goods[key];
    assert.equal(g.find, 50);
    assert.equal(g.stunSeconds, seconds);
    assert.equal(g.stunChance, .5);
    assert.equal(RPG.requestKey(key), i===3?'want_rod_S':'want_rod_A');
  }
  // Rounding this old five-second roll to eight seconds would drop its grade if rescored.
  assert.equal(RPG.goods.royalrod_1860_52_100_17_5.grade, 'A');
  assert.equal(RPG.goods.royalrod_2200_55_100_10_3.find, 30);
  assert.equal(RPG.goods.royalrodv2_2200_55_100_10_3, undefined);
  assert.equal(RPG.goods.royalrod_2200_55_100_50_10, undefined);
});

test('MAX rolls the royal rod stun at 50% and keeps the longer simultaneous stun', () => {
  for (const [key, seconds] of [
    ['royalrodv2_1800_35_30_30_5', 5], ['royalrodv2_2200_55_100_50_10', 10],
    ['royalrod_2200_55_100_30_6', 10],
  ]) {
    const success = fightHarness({ rod: key, draws: [.99, .99, .499999, 0] });
    success.run();
    assert.equal(success.live.stunEnd, 10 + seconds);
    const miss = fightHarness({ rod: key, draws: [.99, .99, .5] });
    miss.run();
    assert.equal(miss.live.stunEnd, 0);
    const normal = fightHarness({ rod: key, tier: 14, draws: [.99, 0] });
    normal.run();
    assert.equal(normal.live.stunEnd, 0);
  }
  const existing = fightHarness({ stunEnd: 20, draws: [0.999999, 0.999999, 0] });
  existing.run();
  assert.equal(existing.live.stunEnd, 20);
});

test('Fishing Papa orders the necklace between the level-55 and level-70 necklaces', () => {
  const sorter = functionSlice("  const types=['rod','reel','jig','acc'", '  const goods=Object.entries(RPG.goods)');
  const view = vm.createContext({ RPG });
  vm.runInContext(sorter + '\n;globalThis.sorted = inDisplayOrder(' +
    "['whaleEye','blackKnightSpearTip','bladeNecklace'].map(id=>[id,RPG.goods[id]]), RPG.salePrice).map(([id])=>id);", view);
  assert.deepEqual(plain(view.sorted), ['bladeNecklace', itemId, 'whaleEye']);
});

test('client/server rules agree and the transparent inventory image is connected', () => {
  const edge = fs.readFileSync(path.join(root, 'supabase/functions/baba-game-rpg/index.ts'), 'utf8');
  const serverModel = edge.slice(edge.indexOf('const RPG ='), edge.indexOf('\n})();') + 6);
  assert.equal(serverModel.trim(), model.slice(model.indexOf('const RPG =')).trim());
  const imagePath = 'rpg/gate/blackKnightSpearTip.png';
  assert.ok(html.includes("registerAsset('blackKnightSpearTip','" + imagePath));
  const image = fs.readFileSync(path.join(root, imagePath));
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(image[25], 6, 'the PNG keeps its RGBA transparency');
});
