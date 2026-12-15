const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function section(start, end) {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  assert.ok(i >= 0 && j > i, start);
  return html.slice(i, j);
}

// Run the actual frame and lightning routines without a game account or network.
function crossing(rolls) {
  const attrs = new Set(), math = Object.create(Math);
  math.random = () => {
    assert.ok(rolls.length, 'unexpected lightning roll');
    return rolls.shift();
  };
  const noop = () => {};
  const body = {
    dataset: {phase:'fight'},
    toggleAttribute(name, value) { if (value) attrs.add(name); else attrs.delete(name); }
  };
  let strokes = 0;
  const ctx = new Proxy({
    createRadialGradient: () => ({addColorStop:noop}),
    stroke: () => strokes++
  }, {get: (target, key) => target[key] ?? noop});
  const game = vm.createContext({
    Math:math, document:{body}, currentLocation:'blackRoad', phase:'fight',
    fish:{name:'황다랑어'}, assignedCatch:{boss:false}, fishingPaused:false, templeRun:null,
    time:0, fightAge:0, h:844, w:390, horizonY:300, ctx, calmMotion:{matches:true},
    syncFightButtons:noop, updateFishingSignal:noop, syncReelSounds:noop,
    captureCameraCut:noop, drawCameraCut:noop, scenery:noop, drawFight:noop,
    drawStunStamp:noop, drawKeeperLight:noop, drawStage:noop, drawBungman:noop,
    maxHookUntil:0, landedCatch:null
  });
  vm.runInContext(section('const seahorseBoltSeconds=', 'let lastReelRecovery=') +
    section('function draw(){', '// Fishing pause freezes'), game);
  function frame(age) {
    game.time = game.fightAge = age;
    body.dataset.phase = game.phase;
    strokes = 0;
    game.draw();
    return attrs.has('data-road-whiteout') ? 'white' : strokes ? 'bolt' : 'clear';
  }
  return {game, frame, attrs};
}

test('champion and boss fights each get a new storm, with three seconds of white for a near strike', () => {
  const {game, frame} = crossing([0,.29,.5,.5,0, .5,.1,0,0]);
  assert.equal(frame(2.9),'clear');
  assert.equal(frame(4.99),'clear');
  assert.equal(frame(5),'bolt');
  assert.equal(frame(5.2),'bolt');
  assert.equal(frame(5.3),'white');
  game.fishingPaused = true;
  assert.equal(frame(5.3),'white', 'pausing must not reveal the hidden gauges');
  game.fishingPaused = false;
  assert.equal(frame(6),'white');
  assert.equal(frame(8.299),'white');
  assert.equal(frame(8.3),'clear');
  game.phase = 'waiting';
  assert.equal(frame(20),'clear');
  game.phase = 'fight';
  game.fish = {name:'글라우코스'};
  game.assignedCatch = {boss:true};
  assert.equal(frame(6.49),'clear');
  assert.equal(frame(6.5),'bolt');
  assert.equal(frame(6.8),'white');
  game.phase = 'outcome';
  assert.equal(frame(6.9),'clear');
});

test('distant lightning fades without blocking the view, then waits a random interval', () => {
  const {frame} = crossing([.25,.3,.5,0,.4, .1,.5,0]);
  assert.equal(frame(5.74),'clear');
  assert.equal(frame(5.75),'bolt');
  assert.equal(frame(6.2),'bolt');
  assert.equal(frame(6.3),'clear');
  assert.equal(frame(15.29),'clear');
  assert.equal(frame(15.3),'bolt');
  assert.equal(frame(15.6),'white');
});

test('the crossing cannot affect other waters or alter the black seahorse 1.5s whiteout', () => {
  const {game,frame,attrs} = crossing([.1,0]);
  game.currentLocation = 'fishing';
  assert.equal(frame(30),'clear');
  game.currentLocation = 'blackSea';
  game.scheduleSeahorseLightning(0);
  game.time = 31;
  game.scheduleSeahorseLightning(0);
  assert.equal(frame(31),'bolt');
  frame(31.13);
  assert.ok(attrs.has('data-seahorse-whiteout'));
  assert.ok(!attrs.has('data-road-whiteout'));
  frame(32.63);
  assert.ok(!attrs.has('data-seahorse-whiteout'));
});

test('whiteout obscures readouts while leaving combat and pause controls reachable', () => {
  assert.match(html, /body\[data-road-whiteout\]::after\{[^}]*background:white/);
  assert.match(html, /body\[data-road-whiteout\]::after\{pointer-events:none/);
  assert.match(html, /body\[data-road-whiteout\] #hud\{[^}]*visibility:hidden/);
  assert.match(html, /body\[data-road-whiteout\] #controls \.actions>button\{visibility:visible/);
  assert.match(html, /\[data-road-whiteout\] #gameTools\{z-index:101/);
});
