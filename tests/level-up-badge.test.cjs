const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('index.html');
const RPG = vm.runInNewContext(read('rpg/model.js') + '\nRPG');
const xp = RPG.xpForLevel;

function lobby(storage = new Map()) {
  const nodes = {bagLevelUp: {hidden: true}, rpgPanel: {hidden: true}, rpgMsg: {}};
  const context = vm.createContext({
    RPG, BABA: {}, $: id => nodes[id], local: false, lastRevision: -1,
    state: RPG.fresh(), section: 'crew', category: 'rod', refresh() {}, render() {},
    localStorage: {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)},
  });
  vm.runInContext(html.slice(html.indexOf('let bagLevelKey='), html.indexOf('function renderBreadQuota(')) +
    html.slice(html.indexOf('function open(v,origin='), html.indexOf('return {gearEffect,shopState:')), context);
  return {
    async sync(revision, xp, {active = 'nami', other = 0, memberId, action = 'status'} = {}) {
      const rpg = {active, crew: {nami: {xp}, robin: {xp: other}}};
      await context.request(action, {}, async () => ({revision, memberId, rpg}));
      return !nodes.bagLevelUp.hidden;
    },
    open(tab) { context.open(tab); return !nodes.bagLevelUp.hidden; },
  };
}

test('only a level gain marks the bag and the notice lasts until the bag is opened', async () => {
  assert.match(html, /<button id="rpgBag">보관함<span id="bagLevelUp"[^>]*hidden>.*레벨업!/);
  const storage = new Map(), first = lobby(storage);
  assert.equal(await first.sync(1, xp(90), {memberId: 'A'}), false);
  assert.equal(await first.sync(2, xp(91) - 1, {action: 'saveCatch'}), false);
  assert.equal(await first.sync(3, xp(91), {action: 'saveCatch'}), true);
  assert.equal(first.open('shop'), true);
  const reload = lobby(storage);
  assert.equal(await reload.sync(3, xp(91), {memberId: 'A'}), true);
  assert.equal(reload.open('bag'), false);
  const next = lobby(storage);
  assert.equal(await next.sync(4, xp(91), {memberId: 'A'}), false);
  assert.equal(await next.sync(3, xp(90)), false);
  assert.equal(await next.sync(5, xp(91)), false);
  assert.equal(await next.sync(6, xp(93)), true); // Post-raid status refresh
});

test('unseen levels are tracked separately by member and character', async () => {
  const game = lobby();
  assert.equal(await game.sync(1, xp(70), {memberId: 'A', other: xp(95)}), false);
  assert.equal(await game.sync(2, xp(71), {active: 'robin', other: xp(95)}), false);
  assert.equal(game.open('bag'), false);
  game.open('crew');
  assert.equal(await game.sync(3, xp(71), {other: xp(95)}), true);
  assert.equal(await game.sync(4, xp(120), {memberId: 'B'}), false);
  assert.equal(await game.sync(5, xp(71), {memberId: 'A', other: xp(95)}), true);
});

test('blocked storage still allows in-session alerts, level decreases reset the baseline', async () => {
  const game = lobby(null);
  assert.equal(await game.sync(1, xp(200), {memberId: 'A'}), false);
  assert.equal(await game.sync(2, xp(199)), false);
  assert.equal(await game.sync(3, xp(200)), true);
  assert.equal(game.open('bag'), false);
  assert.equal(await game.sync(4, xp(200) + 10), false);
});
