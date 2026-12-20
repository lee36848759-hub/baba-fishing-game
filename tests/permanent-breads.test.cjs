'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const source = file => readFileSync(join(__dirname, '..', 'rpg', file), 'utf8');
const { RPG, waters, profiles, blackRoadBosses } = runInNewContext(
  source('model.js') + '\n' + source('fish.js') + '\n;({RPG,waters,profiles,blackRoadBosses})'
);
const recipes = Object.entries(RPG.events);
const ordinary = recipes.filter(([, row]) => row[5] === 'normal');
const bosses = recipes.filter(([, row]) => row[5] === 'boss');
const roundTrip = state => JSON.parse(JSON.stringify(state));
const bossSlots = { blackRoad:blackRoadBosses.length, descendantsSea:0, scylla:2 };

function account() {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'nami');
  RPG.current(state).xp = RPG.xpForLevel(100);
  return state;
}

test('the original 20 deposit balances still buy the same breads alongside ten normal and ten boss recipes', () => {
  const original = {
    braid:['우럭',3], bean:['참돔',4], walnut:['방어',3], salt:['광어',4],
    croissant:['농어',4], chocolate:['참치',2], cheese:['감성돔',4], roll:['대구',4],
    baguette:['민어',3], cream:['한치',5], swordFougasse:['황새치',3], eelTwist:['유럽붕장어',3],
    rayPita:['매가오리',3], gearBun:['기계 고등어',3], lanternChoux:['기계 초롱아귀',3],
    coralLoaf:['산호광어',3], knightScone:['기사방어',3], beaconBrioche:['등불우럭',3],
    mistBagel:['해무붕장어',3], moonPie:['낫날환도상어',3]
  };
  const state = account(), hero = RPG.current(state);
  hero.deposits = {};
  for (const [id, [species, need]] of Object.entries(original)) {
    assert.equal(RPG.events[id][1], species);
    hero.deposits[id] = need;
    RPG.command(state, 'claimBread', id);
    assert.equal(hero.deposits[id], 0, id);
    assert.equal(RPG.breadStock(hero, id), 1, id);
  }
  assert.equal(recipes.length, 40);
  assert.equal(new Set(recipes.map(([, row]) => row[1])).size, 40);
  assert.equal(ordinary.length, 10);
  assert.equal(bosses.length, 10);
  for (const [id, [title, species, need, effect, area, kind]] of [...ordinary, ...bosses]) {
    assert.ok(!Object.hasOwn(original, id) && title && species && effect && area, id);
    assert.ok(Number.isInteger(need) && need > 0, id);
    if (kind === 'boss') assert.equal(need, 5, id);
  }
});

// Exercise a real roll at the native point, including the island's zero boss offset.
// The crossing reuses other pools. Strait bosses pay coins and never enter storage.
function catchIngredient(state, name, boss) {
  const [loc, pool] = Object.entries(waters).find(([loc, pool]) =>
    loc !== 'blackRoad' && pool.includes(name)) || [];
  assert.ok(loc, name);
  const school = pool.slice(bossSlots[loc] ?? 1);
  const ticket = (school.indexOf(name) + .5) / school.length;
  const draws = [boss ? 0 : .9, boss ? .5 : ticket];
  const fish = RPG.roll(state, loc, waters, profiles, () => draws.shift() ?? .7, false, () => .9);
  assert.equal(fish.name, name);
  assert.equal(fish.boss, boss, name);
  assert.ok(!fish.coinBag, name);
  RPG.land(state, fish);
  const caught = RPG.current(state).fish.at(-1);
  assert.equal(caught.name, name);
  if (boss) assert.equal(caught.boss, true, name);
}

test('each new ingredient can be caught and deposited, each full set yields just one permanent use', () => {
  for (const [id, [, name, need,,, kind]] of [...ordinary, ...bosses]) {
    let state = account();
    for (let i = 0; i < need; i++) {
      catchIngredient(state, name, kind === 'boss');
      RPG.command(state, 'deposit', name, 0);
      assert.equal(RPG.current(state).fish.length, 0);
      assert.equal(RPG.current(state).deposits[id], i + 1, name);
      assert.throws(() => RPG.command(state, 'deposit', name, 0));
      if (i + 1 < need) {
        assert.throws(() => RPG.command(state, 'claimBread', id));
        assert.equal(RPG.breadStock(RPG.current(state), id), 0);
      }
      state = roundTrip(state);
    }
    const hero = RPG.current(state);
    catchIngredient(state, name, kind === 'boss');
    assert.throws(() => RPG.command(state, 'deposit', name, 0));
    assert.equal(hero.fish.length, 1);
    RPG.command(state, 'claimBread', id);
    assert.equal(hero.deposits[id], 0);
    assert.equal(RPG.breadStock(hero, id), 1);
    assert.equal(RPG.benefit(hero, id), 0);
    assert.throws(() => RPG.command(state, 'claimBread', id));
    RPG.command(state, 'eatBread', id);
    assert.equal(RPG.breadStock(hero, id), 0);
    assert.throws(() => RPG.command(state, 'eatBread', id));
    assert.equal(RPG.benefit(RPG.current(roundTrip(state)), id), 1);
  }
});

test('boss deposits cannot be pooled across species or forged with a non-boss, while old catches remain usable', () => {
  for (const [id, [, name]] of bosses) {
    const [otherId, [, other]] = bosses.find(([key]) => key !== id);
    const state = account(), hero = RPG.current(state);
    hero.coins = 1_000_000;
    assert.throws(() => RPG.command(state, 'buyBread', id, 1));
    assert.equal(RPG.breadStock(hero, id), 0);
    assert.equal(hero.coins, 1_000_000);
    hero.fish.push({name, boss:false}, {name:other, boss:true});
    assert.throws(() => RPG.command(state, 'deposit', name, 0));
    assert.throws(() => RPG.command(state, 'deposit', name, 1));
    assert.equal(hero.fish.length, 2);
    RPG.command(state, 'deposit', other, 1);
    // Non-champion catches stored before this update omitted the boss field.
    // Falling back to the species is only safe if it never rolls as ordinary.
    for (const [loc, pool] of Object.entries(waters)) {
      assert.ok(!pool.slice(bossSlots[loc] ?? 1).includes(name), loc + ' · ' + name);
    }
    for (let i = 0; i < 4; i++) {
      hero.fish.push({name, kg:12, cm:100, price:200});
      RPG.command(state, 'deposit', name, 1);
    }
    assert.throws(() => RPG.command(state, 'claimBread', id));
    assert.equal(hero.deposits[id], 4);
    assert.equal(hero.deposits[otherId], 1);
    assert.equal(hero.fish.length, 1);
  }
});

test('bulk deposit fills each outstanding recipe once, keeps the most valuable fish and waits for claim', () => {
  const state = account(), hero = RPG.current(state);
  hero.coins = 99;
  hero.deposits = {braid:1, bean:4};
  hero.fish = [
    {name:'우럭', price:900}, {name:'참돔', price:20}, {name:'우럭', price:120},
    {name:'검은 해마', price:300, boss:true}, {name:'비재료', price:1},
    {name:'우럭', price:70}, {name:'광어', price:10}
  ];
  const before = roundTrip(state);
  const plan = RPG.breadDepositPlan(state, 'all');
  assert.deepEqual(roundTrip(state), before);
  assert.deepEqual({...plan.counts}, {braid:2, abyssChoux:1, salt:1});
  assert.equal(plan.total, 4);
  assert.equal(plan.ready, 1);
  assert.equal(plan.price, 500);
  RPG.command(state, 'depositAll', 'all', plan.token);
  assert.deepEqual(roundTrip(hero.fish), before.crew.nami.fish.filter((_, i) => [0,1,4].includes(i)));
  assert.deepEqual({...hero.deposits}, {braid:3, bean:4, abyssChoux:1, salt:1});
  assert.equal(hero.coins, 99);
  assert.equal(RPG.breadStock(hero, 'braid'), 0);
  assert.equal(RPG.breadDepositPlan(state, 'all').total, 0);
  RPG.command(state, 'claimBread', 'braid');
  assert.equal(RPG.breadStock(hero, 'braid'), 1);
  assert.equal(RPG.breadDepositPlan(state, 'all').total, 1);
});

test('bulk deposit respects the active tab, legacy bosses and the shared craft cap', () => {
  const state = account();
  RPG.current(state).breadEffects = {braid:4};
  RPG.command(state, 'create', 'robin');
  const hero = RPG.current(state);
  hero.bread = {braid:1};
  hero.fish = [{name:'우럭'}, {name:'광어'}, {name:'참돔', boss:true},
    {name:'검은 해마', boss:false}, {name:'검은 해마'}, {name:'검은 해마', boss:true}];
  for (const [group, counts] of [['normal', {salt:1}], ['boss', {abyssChoux:2}]]) {
    const plan = RPG.breadDepositPlan(state, group);
    assert.deepEqual({...plan.counts}, counts);
    RPG.command(state, 'depositAll', group, plan.token);
  }
  assert.deepEqual({...hero.deposits}, {salt:1, abyssChoux:2});
  assert.deepEqual(roundTrip(hero.fish), [{name:'우럭'}, {name:'참돔', boss:true}, {name:'검은 해마', boss:false}]);
});

test('empty, changed and replayed bulk previews cannot consume stock', () => {
  const state = account(), hero = RPG.current(state);
  const preview = () => RPG.breadDepositPlan(state, 'all').token;
  const reject = token => {
    const before = roundTrip(state);
    assert.throws(() => RPG.command(state, 'depositAll', 'all', token));
    assert.deepEqual(roundTrip(state), before);
  };
  reject(preview());
  hero.fish.push({name:'참돔', price:300});
  const stale = preview();
  hero.fish.push({name:'우럭', price:50});
  reject(stale);
  const oldPrice = preview();
  hero.fish[0].price++;
  reject(oldPrice);
  reject('invalid');
  const current = preview();
  RPG.command(state, 'depositAll', 'all', current);
  reject(current);
});

test('bulk claim after deposit stores every finished loaf in the selected tab without eating it', () => {
  for (const [group, expected] of [
    ['all', {braid:1, bean:1, abyssChoux:1}], ['normal', {braid:1, bean:1}], ['boss', {abyssChoux:1}]
  ]) {
    const state = account(), hero = RPG.current(state);
    hero.deposits = {braid:2, bean:4, abyssChoux:4, salt:2};
    hero.bread = {plain:3};
    hero.fish = [{name:'우럭'}, {name:'검은 해마', boss:true}, {name:'비재료'}];
    RPG.command(state, 'depositAll', 'all', RPG.breadDepositPlan(state, 'all').token);
    const before = roundTrip(state), plan = RPG.breadClaimPlan(state, group);
    assert.deepEqual(roundTrip(state), before);
    assert.deepEqual({...plan.counts}, expected);
    assert.equal(plan.total, Object.keys(expected).length);
    RPG.command(state, 'claimBreadAll', group, plan.token);
    assert.deepEqual({...hero.bread}, {plain:3, ...expected});
    assert.deepEqual({...hero.deposits}, {
      braid:expected.braid ? 0 : 3, bean:expected.bean ? 0 : 4, abyssChoux:expected.abyssChoux ? 0 : 5, salt:2
    });
    assert.equal(RPG.breadClaimPlan(state, group).total, 0);
    assert.deepEqual(roundTrip(hero.fish), [{name:'비재료'}]);
    assert.equal(hero.coins, before.crew.nami.coins);
    for (const id of Object.keys(expected)) assert.equal(RPG.benefit(hero, id), 0);
  }
});

test('surplus batches use only the room left after counting owned and eaten bread across the crew', () => {
  const state = account(), first = RPG.current(state);
  first.breadEffects = {braid:2, abyssChoux:4};
  RPG.command(state, 'create', 'robin');
  const hero = RPG.current(state);
  hero.bread = {braid:1, abyssChoux:1};
  hero.deposits = {braid:10, bean:9, abyssChoux:5};
  const plan = RPG.breadClaimPlan(state, 'all');
  assert.deepEqual({...plan.counts}, {braid:2, bean:2});
  assert.equal(plan.total, 4);
  RPG.command(state, 'claimBreadAll', 'all', plan.token);
  assert.deepEqual({...hero.deposits}, {braid:4, bean:1, abyssChoux:5});
  assert.deepEqual({...hero.bread}, {braid:3, bean:2, abyssChoux:1});
  assert.deepEqual({...first.breadEffects}, {braid:2, abyssChoux:4});
  assert.equal(RPG.fishBreadMade(state, 'braid'), RPG.fishBreadLimit);
  assert.equal(RPG.breadClaimPlan(state, 'all').total, 0);
});

test('empty, stale, wrong-tab, switched-character and replayed claims never partly update balances', () => {
  const state = account(), hero = RPG.current(state);
  const preview = () => RPG.breadClaimPlan(state, 'all').token;
  const reject = (token, group='all') => {
    const before = roundTrip(state);
    assert.throws(() => RPG.command(state, 'claimBreadAll', group, token));
    assert.deepEqual(roundTrip(state), before);
  };
  reject(preview());
  hero.deposits = {braid:3, bean:4};
  const initial = preview();
  reject(initial, 'unknown');
  reject(initial, 'normal');
  reject('invalid');
  RPG.command(state, 'claimBread', 'bean');
  reject(initial);
  const previousHero = preview();
  RPG.command(state, 'create', 'robin');
  reject(previousHero);
  const current = preview();
  RPG.command(state, 'claimBreadAll', 'all', current);
  reject(current);
  assert.deepEqual({...RPG.current(state).bread}, {bean:1, braid:1});
});

test('five crafts per recipe are shared across the crew, while eaten effects stay with the eater', () => {
  const [id, [, name, need]] = bosses[0];
  const state = account();
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < need; j++) {
      catchIngredient(state, name, true);
      RPG.command(state, 'deposit', name, 0);
    }
    RPG.command(state, 'claimBread', id);
    if (i < 4) RPG.command(state, 'eatBread', id);
  }
  RPG.command(state, 'create', 'robin');
  const next = RPG.current(state);
  assert.equal(RPG.breadStock(next, id), 1);
  assert.equal(RPG.benefit(next, id), 0);
  next.fish.push({name, boss:true});
  assert.throws(() => RPG.command(state, 'deposit', name, 0));
  RPG.command(state, 'eatBread', id);
  assert.equal(RPG.benefit(next, id), 1);
  assert.equal(RPG.benefit(state.crew.nami, id), 4);
  assert.equal(RPG.fishBreadMade(state, id), 5);
  assert.throws(() => RPG.command(state, 'deposit', name, 0));
  assert.equal(next.fish.length, 1);
  next.deposits[id] = need;
  assert.throws(() => RPG.command(state, 'claimBread', id));
  assert.equal(next.deposits[id], need);
});

test('one and five servings apply every advertised permanent bonus in the live fight formulas', () => {
  const statsByRecipe = {
    inkBun:['drag',1], coralTart:['hookMin',1], grouperRoll:['holdTension',-1],
    flyingBun:['reel',1.5], pistonPretzel:['dragDistance',-1.5], silverLoaf:['limit',2],
    moonRibbon:['rush',-2], scarletMuffin:['maxHealth',2], peachDanish:['wind',2.5],
    spiralPie:['hookMax',2.5], kingEelTwist:['biteWindow',3], titanBun:['maxHealth',3],
    galeCroissant:['hookMin hookMax',3], krakenBraid:['drag',3], armorRye:['holdTension',-3.5],
    crownBrioche:['limit',3.5], morayRoll:['tension',-4], ivoryHorn:['dragDistance',-4],
    dreamChiffon:['wind',4], abyssChoux:['rush',-5]
  };
  const measure = hero => ({...RPG.fightStats(hero), ...RPG.stats(hero), limit:RPG.rodLimit(hero)});
  for (const [id, [title,,, label]] of [...ordinary,...bosses]) {
    const [keys, percent] = statsByRecipe[id];
    assert.ok(label.endsWith((percent < 0 ? '−' : '+') + Math.abs(percent) + '%'), title);
    const state = account(), hero = RPG.current(state);
    // Test the rounded HP value separately from floating point multipliers.
    const start = measure(hero);
    hero.bread = {[id]:5};
    for (let count=1;count<=5;count++) {
      RPG.command(state,'eatBread',id);
      const after = measure(hero);
      for (const key of keys.split(' ')) {
        const value = start[key] * (1 + count*percent/100);
        const expected = key==='maxHealth' ? Math.round(value) : value;
        assert.ok(Math.abs(after[key]-expected)<1e-8, title+' '+count+' '+key);
      }
    }
  }
});

test('fully stacked ordinary and boss benefits keep legacy effects and leave positive tension and distance', () => {
  const state=account(), hero=RPG.current(state);
  hero.breadEffects=Object.fromEntries(recipes.slice(0,20).map(([id])=>[id,5]));
  const original=RPG.fightStats(hero), limit=RPG.rodLimit(hero);
  for(const [id] of [...ordinary,...bosses])hero.breadEffects[id]=5;
  const full=RPG.fightStats(hero);
  assert.ok(Math.abs(full.rush-original.rush*.65)<1e-9);
  assert.ok(Math.abs(full.dragDistance-original.dragDistance*.725)<1e-9);
  assert.ok(Math.abs(RPG.rodLimit(hero)-limit*1.275)<1e-9);
  assert.ok(full.hookMax>full.hookMin && full.hookMin>0);
  for(const field of ['tension','rush','dragDistance','holdTension','line']){
    assert.ok(full[field]>0 && full[field]<original[field],field);
  }
});
