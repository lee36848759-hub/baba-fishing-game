'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const model = readFileSync(join(__dirname, '../rpg/model.js'), 'utf8');
const RPG = vm.runInNewContext(model + '\n;RPG');

function account(coins) {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'luffy');
  RPG.current(state).coins = coins;
  return state;
}

const prices = { diamondGem: 3000, emeraldGem: 3000, rubyGem: 3000, tungstenGem: 3000, sapphireGem: 10000 };

for (const [id, price] of Object.entries(prices)) {
  test(`${id}: bulk purchase at the exact available balance and resale at 500 per gem`, () => {
    const state = account(2 * price);
    const hero = RPG.current(state);
    hero.bag[id] = 1;
    RPG.command(state, 'buyGem', id, 2);
    assert.equal(hero.coins, 0);
    assert.equal(hero.bag[id], 3);
    RPG.command(state, 'sellGem', id, 2);
    assert.equal(hero.coins, 1000);
    assert.equal(hero.bag[id], 1);
  });
}

test('invalid or unaffordable trades leave all inventory and coins unchanged', () => {
  const state = account(9999);
  const hero = RPG.current(state);
  hero.bag.rubyGem = 1;
  const attempt = (op, id, qty) => {
    const before = JSON.stringify(state);
    assert.throws(() => RPG.command(state, op, id, qty));
    assert.equal(JSON.stringify(state), before);
  };
  attempt('buyGem', 'sapphireGem', 1);
  attempt('sellGem', 'rubyGem', 2);
  attempt('sellGem', 'diamondGem', 1);
  for (const op of ['buyGem', 'sellGem']) {
    for (const qty of [0, -1, 1.5, '1', Infinity, Number.MAX_SAFE_INTEGER]) attempt(op, 'rubyGem', qty);
    for (const id of ['ruby', 'unknown', '__proto__']) attempt(op, id, 1);
  }
  hero.bag.rubyGem = Number.MAX_SAFE_INTEGER;
  attempt('buyGem', 'rubyGem', 1);
  hero.coins = Number.MAX_SAFE_INTEGER;
  attempt('sellGem', 'rubyGem', 1);
});
