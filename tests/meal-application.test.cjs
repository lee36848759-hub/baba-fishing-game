const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const { RPG, waters, profiles } = vm.runInNewContext(
  read('rpg/model.js') + '\n' + read('rpg/fish.js') + '\n;({ RPG, waters, profiles })'
);

function setup() {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'luffy');
  const hero = RPG.current(state);
  hero.coins = 10000;
  const trade = (op, id, qty = 1) => RPG.portTrade(state, op, id, qty, '2026-12-11', () => 0.5);
  function trip(draws = []) {
    let i = 0;
    return RPG.roll(state, 'fishing', waters, profiles, () => draws[i++] ?? 0.25, false, () => 0.99);
  }
  return { state, hero, trade, trip };
}

const saved = value => JSON.parse(JSON.stringify(value));

test('purchased meals remain available until applied; pausing and resuming preserve portions and coins', () => {
  const { state, hero, trade, trip } = setup();
  trade('meal', 'sashimi', 2);
  assert.equal(hero.coins, 9800);
  assert.equal(RPG.mealCount(state), 2);
  assert.equal(trip().meal, null);
  trade('chooseMeal', 'sashimi');
  assert.equal(hero.meal.left, 20);
  const boosted = trip();
  assert.equal(boosted.meal, 'sashimi');
  assert.equal(hero.meal.left, 19);
  trade('pauseMeal', 'sashimi');
  const stock = saved(hero.mealQueue);
  trade('pauseMeal', 'sashimi');
  const plain = trip();
  assert.equal(plain.meal, null);
  assert.deepEqual(saved(hero.mealQueue), stock);
  assert.equal(RPG.mealCount(state), 2);
  // Starting a later trip must not change the stats captured for a previous fight.
  assert.ok(RPG.stats(hero, boosted).hook > RPG.stats(hero, plain).hook);
  assert.equal(RPG.stats(hero).hook, RPG.stats(hero, plain).hook);
  assert.equal(RPG.fightStats(hero).hookMax, RPG.fightStats(hero, plain).hookMax);
  assert.ok(RPG.fightStats(hero, boosted).hookMax > RPG.fightStats(hero, plain).hookMax);
  trade('chooseMeal', 'sashimi');
  trade('chooseMeal', 'sashimi');
  assert.equal(hero.meal.left, 19);
  assert.equal(RPG.stats(hero).hook, RPG.stats(hero, boosted).hook);
  assert.equal(hero.coins, 9800);
  assert.equal(RPG.mealCount(state), 2);
});

test('a legacy active serving stays enabled; paused remainders and queued servings keep their own trip counts', () => {
  const { state, hero, trade, trip } = setup();
  hero.meal = { id: 'flatfish', left: 2 };
  hero.mealQueue = [{ id: 'herring', qty: 1, left: 7 }, { id: 'herring', qty: 2 }];
  assert.equal(trip().meal, 'flatfish');
  trade('pauseMeal', 'flatfish');
  trade('meal', 'sashimi');
  assert.equal(trip().meal, null);
  trade('chooseMeal', 'herring');
  assert.equal(hero.meal.left, 7);
  assert.throws(() => trade('pauseMeal', 'flatfish'));
  assert.equal(trip().meal, 'herring');
  trade('chooseMeal', 'flatfish');
  assert.equal(hero.meal.left, 1);
  assert.equal(trip().meal, 'flatfish');
  assert.equal(hero.meal.id, 'herring');
  assert.equal(hero.meal.left, 6);
  for (let i = 0; i < 6; i++) assert.equal(trip().meal, 'herring');
  assert.equal(hero.meal.id, 'herring');
  assert.equal(hero.meal.left, 20);
  assert.equal(RPG.mealCount(state), 3);
});

test('only applied flatfish and herring affect the catch size and treasure rolls', () => {
  const { trade, trip } = setup();
  // Level one, ordinary fish; 13% falls between the plain and flatfish size thresholds.
  const sizeDraws = [0.9, 0.5, 0.13];
  trade('meal', 'flatfish');
  trade('chooseMeal', 'flatfish');
  assert.equal(trip(sizeDraws).large, true);
  trade('pauseMeal', 'flatfish');
  assert.equal(trip(sizeDraws).large, false);
  // Same treasure draw falls on opposite sides of the first accessory cutoff.
  const lootDraws = [0.9, 0.5, 0.9, 0.5, 0.0022];
  trade('meal', 'herring');
  trade('chooseMeal', 'herring');
  assert.equal(trip(lootDraws).drop, 'a0');
  trade('pauseMeal', 'herring');
  assert.equal(trip(lootDraws).drop, 'a1');
});

test('other characters can buy beyond 100 meals but cannot apply another character’s serving', () => {
  const { state, hero, trade, trip } = setup();
  trade('meal', 'herring', 100);
  trade('chooseMeal', 'herring');
  trip();
  trade('pauseMeal', 'herring');
  RPG.command(state, 'create', 'nami');
  const other = RPG.current(state);
  other.coins = 15000;
  assert.throws(() => trade('chooseMeal', 'herring'));
  trade('meal', 'herring', 125);
  trade('chooseMeal', 'herring');
  trade('meal', 'herring', 25);
  assert.equal(other.meal.left, 20);
  assert.equal(other.mealQueue[0].qty, 149);
  assert.equal(other.coins, 0);
  assert.throws(() => trade('meal', 'herring'), /코인/);
  assert.equal(RPG.mealCount(state), 250);
  assert.equal(hero.mealQueue[0].left, 19);
});

test('restaurant purchase controls use available coins even above 100 meals', () => {
  const {state, hero, trade} = setup();
  hero.coins = 27500;
  trade('meal', 'flatfish', 125);
  trade('chooseMeal', 'flatfish');
  const rows = [];
  const make = (tag,textContent) => ({tag,textContent,options:[],append(node){this.child=node;}});
  const controls = {append(...children){rows.push(...children);}};
  const script = read('rpg/port/shops.js');
  const quantity = script.slice(script.indexOf(' function quantityInput('),script.indexOf(' function scratch('));
  const start = script.indexOf("  if(view==='restaurant'){");
  const restaurant = script.slice(start,script.indexOf("  if(view==='dice'){",start));
  vm.runInNewContext(quantity + restaurant, {
    view:'restaurant', RPG, make, controls, hero:()=>hero, mealCount:()=>RPG.mealCount(state),
    button:(textContent,onclick)=>({tag:'button',textContent,onclick}), trade
  });
  const input=rows.find(row=>row.child?.tag==='input').child;
  const buy=rows.find(row=>row.tag==='button' && row.textContent.includes('모듬회'));
  assert.equal(input.max,'150');
  input.value='151';
  input.oninput();
  assert.equal(buy.disabled,true);
  input.value='150';
  input.oninput();
  assert.equal(buy.disabled,false);
  buy.onclick();
  assert.equal(hero.coins,0);
  assert.equal(hero.meal.id,'flatfish');
  assert.equal(RPG.mealCount(state),275);
});
