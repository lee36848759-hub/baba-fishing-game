const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function section(start, end) {
  const from = page.indexOf(start), to = page.indexOf(end, from);
  assert.ok(from >= 0 && to > from, start);
  return page.slice(from, to);
}

const game = [
  section('const afterglowRecharge=', 'let reelNext='),
  section('async function cast(){', 'function bite(){'),
  section('function usePower(){', 'function sizeLabel('),
].join('\n');

function stage() {
  const hero = { hero: 'nami', rod: 'afterglowRod', slots: [] };
  const notices = [], misses = [], nodes = {};
  function node(id) {
    return nodes[id] ||= {
      hidden: true, open: false, style: { setProperty() {} },
      classList: { contains: () => false },
    };
  }
  const math = Object.create(Math);
  math.random = () => 0.4;
  const ctx = vm.createContext({
    energy: 100, fishEndurance: 1, playerHealth: 100, playerMaxHealth: 100,
    phase: 'ready', currentLocation: 'kingdom', fishingPaused: false, vibrationFocused: true,
    time: 9, castAge: 0, fightAge: 9, powerKick: 0, charge: 7, powerPressUntil: 0,
    maxHookUntil: 0, doubleMaxUntil: 0, stunEnd: 0, hookedDistance: 100, dist: 100,
    assignedCatch: { boss: false }, document: { hidden: false, body: { dataset: {} } }, $: node, Math: math,
    BABA: { hero: () => hero }, RPG: {
      healthEquipment: () => ({heal10:0,heal15:0,next10:10,next15:15,elapsed:0}),
      stats: () => ({ hook: 0, maxHealth: 100 }), hitStrengthMultiplier: () => 1,
      fightStats: () => ({ hookMiss: .15, hookMin: .1, hookMax: .2 }),
      goods: {}, hookTier: () => 0,
    },
    animateTackle() {}, animateCamera() {}, powerCooldown: () => 7,
    notice: message => notices.push(message), showMiss: what => misses.push(what),
    fishContact: () => ({x: 0, y: 0}), vibrate() {}, tone() {}, splash() {},
    resultAge: 0, resultWon: true, openResult() {},
  });
  vm.runInContext(game, ctx);
  return {
    ctx, hero, notices, misses, node,
    charge: () => vm.runInContext('afterglowCharge', ctx),
    tick: (duration, phase = ctx.phase) => { ctx.phase = phase; ctx.cameraUpdate(duration); },
    attempt() { const before = ctx.dist; ctx.usePower(); return before - ctx.dist; },
  };
}

test('12 seconds accumulate across waiting and the initial hook; full charge persists until a power-hook attempt', async () => {
  const s = stage();
  s.tick(3, 'menu'); s.tick(3, 'ready'); s.tick(4, 'waiting'); s.tick(1.99, 'bite');
  assert.ok(Math.abs(s.charge() - 11.99) < 1e-8);
  await s.ctx.cast();
  assert.equal(s.ctx.phase, 'fight');
  assert.ok(Math.abs(s.charge() - 11.99) < 1e-8, 'initial hook keeps existing charge');
  s.tick(.02); s.tick(30);
  assert.equal(s.charge(), 12, 'no expiry or stored extra charge');
  s.ctx.charge = 7; s.ctx.dist = s.ctx.hookedDistance = 100;
  assert.equal(s.attempt(), 13);
  assert.equal(s.charge(), 0);
  s.ctx.fightAge = 9;
  s.tick(7);
  assert.equal(s.attempt(), 10, 'ordinary cooldown can finish before the next afterglow charge');
  assert.equal(s.charge(), 7);
  s.tick(5);
  assert.equal(s.charge(), 12);
});

test('ineligible presses keep full charge; an actual missed power hook uses it and starts the 12-second recharge', () => {
  const s = stage();
  s.tick(12, 'waiting');
  assert.equal(s.attempt(), 0);
  s.ctx.phase = 'fight'; s.ctx.charge = 0;
  assert.equal(s.attempt(), 0);
  s.ctx.charge = 7; s.ctx.fishingPaused = true;
  assert.equal(s.attempt(), 0);
  s.ctx.fishingPaused = false; s.node('exitOverlay').classList.contains = () => true;
  assert.equal(s.attempt(), 0);
  assert.equal(s.charge(), 12);
  s.node('exitOverlay').classList.contains = () => false;
  s.ctx.Math.random = () => .01;
  assert.equal(s.attempt(), 0);
  assert.deepEqual(s.misses, ['파워후킹']);
  assert.match(s.notices.at(-1), /잔광/);
  assert.equal(s.charge(), 0);
  s.tick(11); assert.equal(s.charge(), 11);
  s.tick(1); assert.equal(s.charge(), 12);
});

test('an afterglow double MAX recovers 1.95 times a normal MAX; a single MAX recovers 1.3 times', () => {
  for (const [random, expected] of [[.4, 39], [.8, 26]]) {
    const s = stage();
    s.ctx.RPG.hookTier = () => 15;
    s.ctx.Math.random = () => random;
    s.tick(12, 'fight');
    assert.equal(s.attempt(), expected, 'base MAX recovery is 20 m');
    assert.match(s.notices.at(-1), /잔광/);
    assert.equal(s.charge(), 0);
  }
});

test('inactive time never builds charge and swapping character or rod clears it', () => {
  const s = stage();
  s.tick(6, 'ready');
  s.ctx.document.hidden = true; s.tick(30);
  s.ctx.document.hidden = false; s.ctx.fishingPaused = true; s.tick(30);
  s.ctx.fishingPaused = false; s.ctx.vibrationFocused = false; s.tick(30);
  s.ctx.vibrationFocused = true; s.node('rpgPanel').hidden = false; s.tick(30, 'menu');
  s.node('rpgPanel').hidden = true; s.ctx.document.body.dataset.result = 'yes'; s.tick(30, 'menu');
  s.ctx.document.body.dataset.result = ''; s.tick(.5, 'outcome');
  assert.equal(s.charge(), 6);
  s.tick(6, 'menu'); assert.equal(s.charge(), 12);
  s.hero.hero = 'luffy'; s.tick(0);
  assert.equal(s.charge(), 0);
  s.tick(12); assert.equal(s.charge(), 12);
  s.hero.rod = 'starterRod'; s.tick(0);
  assert.equal(s.charge(), 0);
  s.tick(20, 'fight');
  assert.equal(s.charge(), 0);
  assert.equal(s.attempt(), 10);
});
