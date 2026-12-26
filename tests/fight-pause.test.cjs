const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

function section(start, end) {
  const from = html.indexOf(start), to = html.indexOf(end, from);
  assert.ok(from >= 0 && to > from, start);
  return html.slice(from, to);
}
const pauseCode = section('// Fishing pause freezes simulation time;', '// End fishing pause.');
const frameCode = section('function frame(t){', 'const rankSpecies=Object.keys(speciesData)');
const escapeCode = section('function escapeReason(', 'function fishContact(');
const eventsCode = section("addEventListener('blur',()=>{vibrationFocused=false;", "$('exitGame').addEventListener('click',()=>vibrate(0));");
const keyCode = section("addEventListener('keydown',e=>{\n if(fishingPaused", "addEventListener('keyup',e=>{");
const castCode = section('async function cast(){', 'function bite(){');
const powerCode = section('function usePower(){', 'function sizeLabel(');

function harness(phase = 'fight') {
  const nodes = {}, events = {}, clock = { now: 1000 }, counts = { updates: 0, draws: 0, raf: 0, vibrate: [], soundStops: 0 };
  function node(id) {
    return nodes[id] ||= {
      open: false, hidden: true, dataset: {}, textContent: '', disabled: false,
      classList: { contains: name => name === 'hidden', toggle() {}, remove() {} },
      listeners: {}, addEventListener(name, fn) { this.listeners[name] = fn; },
      showModal() { this.open = true; }, close() { this.open = false; },
    };
  }
  node('exitOverlay').classList.contains = () => false;
  const addEventListener = (name, fn) => (events[name] ||= []).push(fn);
  const live = vm.createContext({
    criticalReel: null, fightInput: {clear(){},step(dt){live.update(dt)}},
    $: node, phase, quotaBusy: false, fishingPaused: false, resumeFramePending: false,
    holdingReel: true, holdingDrag: true, vibrationFocused: true, soundOn: true,
    last: 1000, time: 17, fightAge: 10, dist: 130, tension: 65, charge: 4,
    stunEnd: 13, maxHookUntil: 17.85, zeroLanding: 8000, zeroTension: 8000,
    performance: { now: () => clock.now },
    document: { hidden: false, body: { dataset: {} }, addEventListener }, addEventListener,
    audio: { state: 'running', suspend() { this.state = 'suspended'; return Promise.resolve(); }, resume() { this.state = 'running'; return Promise.resolve(); } },
    stopLineSounds() { counts.soundStops++; }, syncFightButtons() {}, syncBungman() {}, vibrate(value) { counts.vibrate.push(value); },
    draw() { counts.draws++; }, requestAnimationFrame() { counts.raf++; }, frameBudget() {},
    bindings: { cast: 'Enter', reel: 'Space', drag: 'KeyD', power: 'KeyF' },
    update(dt) {
      counts.updates++;
      live.time += dt; live.fightAge += dt; live.dist += dt;
      live.tension += dt; live.charge += dt;
    },
  });
  vm.runInContext(pauseCode + '\n' + frameCode + '\n' + escapeCode + '\n' + eventsCode + '\n' + keyCode, live);
  const fire = (name, event = {}) => { for (const listener of events[name] || []) listener(event); };
  return { live, nodes, clock, counts, fire, run: code => vm.runInContext(code, live) };
}

function battleState(live) {
  return Object.fromEntries(['time', 'fightAge', 'dist', 'tension', 'charge', 'stunEnd', 'maxHookUntil', 'zeroLanding', 'zeroTension'].map(key => [key, live[key]]));
}

test('manual pause freezes the fight through a long phone call and resumes without time catch-up', () => {
  const h = harness(), before = battleState(h.live);
  let exitClosed = false;
  h.nodes.exitOverlay.classList.remove = name => { exitClosed = name === 'open'; };
  h.nodes.pauseGame.listeners.click();
  assert.equal(exitClosed, true, 'a pending exit prompt cannot remain behind the pause overlay');
  assert.equal(h.live.fishingPaused, true);
  assert.equal(h.live.holdingReel, false);
  assert.equal(h.live.holdingDrag, false);
  assert.equal(h.nodes.fightPause.open, true);
  assert.equal(h.live.audio.state, 'suspended');
  assert.equal(h.counts.soundStops, 1, 'ringing and scheduled line sounds stop on pause');
  h.clock.now = 601000;
  h.run('frame(601000)');
  assert.deepEqual(battleState(h.live), before);
  assert.equal(h.counts.updates, 0);
  h.nodes.resumeFishing.listeners.click();
  assert.equal(h.live.fishingPaused, false);
  assert.equal(h.nodes.fightPause.open, false);
  h.run('frame(601020)');
  assert.deepEqual(battleState(h.live), before, 'first resumed frame consumes no interrupted wall time');
  h.run('frame(601070)');
  assert.ok(Math.abs(h.live.fightAge - before.fightAge - 0.05) < 1e-9);
  assert.equal(h.live.holdingReel, false, 'a held reel never restarts by itself');
});

test('the ready-screen button and Escape pause and resume before a cast', () => {
  for (const source of ['button', 'keyboard']) {
    const h = harness('ready');
    if (source === 'button') h.nodes.pauseGame.listeners.click();
    else h.fire('keydown', { code: 'Escape', preventDefault() {} });
    assert.equal(h.live.fishingPaused, true);
    assert.equal(h.nodes.fightPause.open, true);
    h.nodes.resumeFishing.listeners.click();
    assert.equal(h.nodes.fightPause.open, false);
    assert.equal(h.live.phase, 'ready');
  }
});

test('blur, pagehide, and hidden-page events pause waiting, bite, and fight, without auto-resuming', () => {
  for (const phase of ['waiting', 'bite', 'fight']) for (const event of ['blur', 'pagehide', 'visibilitychange']) {
    const h = harness(phase);
    if (event === 'visibilitychange') h.live.document.hidden = true;
    h.fire(event);
    assert.equal(h.live.fishingPaused, true, phase + ': ' + event);
    h.live.document.hidden = false;
    h.fire('visibilitychange'); h.fire('focus');
    assert.equal(h.live.fishingPaused, true);
    assert.match(h.nodes.pauseReason.textContent, /자동으로/);
  }
  for (const phase of ['menu', 'ready', 'outcome']) {
    const h = harness(phase); h.fire('blur');
    assert.equal(h.live.fishingPaused, false, phase);
  }
});

test('a hidden frame also pauses if the lifecycle event was missed, and hidden pages cannot resume', () => {
  const h = harness();
  h.live.document.hidden = true;
  h.run('frame(1001)');
  assert.equal(h.live.fishingPaused, true);
  h.run('resumeFishing()');
  assert.equal(h.live.fishingPaused, true);
  let prevented = false;
  h.nodes.fightPause.listeners.cancel({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true, 'Escape cannot dismiss the overlay while the simulation remains paused');
});

test('0% landing and tension countdowns count only active fight time after a phone call', () => {
  assert.ok(html.includes('escapeReason(fightAge*1000,'));
  assert.ok(!html.includes('escapeReason(performance.now(),'));
  for (const [landing, tension] of [[0, 40], [40, 0]]) {
    const h = harness();
    h.run('pauseFishing()'); h.clock.now = 601000; h.run('frame(601000)');
    h.run('resumeFishing()'); h.run('frame(601020)');
    assert.equal(h.run(`escapeReason(fightAge*1000,${landing},${tension},130,false)`), '');
    h.live.fightAge = 17.999;
    assert.equal(h.run(`escapeReason(fightAge*1000,${landing},${tension},130,false)`), '');
    h.live.fightAge = 18;
    assert.match(h.run(`escapeReason(fightAge*1000,${landing},${tension},130,false)`), /10초/);
  }
});

test('Escape pauses and combat keys cannot act until explicit resume', () => {
  const h = harness();
  let prevented = false;
  h.fire('keydown', { code: 'Escape', preventDefault() { prevented = true; } });
  assert.equal(prevented, true); assert.equal(h.live.fishingPaused, true);
  h.fire('keydown', { code: 'Space', preventDefault() {} });
  assert.equal(h.live.holdingReel, false);
  vm.runInContext(powerCode + '\n' + castCode, h.live);
  assert.doesNotThrow(() => h.run('usePower()'), 'paused power-hook returns before changing fight values');
  assert.equal(h.live.charge, 4);
});

test('a cast response arriving after the app was hidden enters a paused waiting phase', async () => {
  const h = harness('ready');
  let complete;
  Object.assign(h.live, {
    browsingPoint:false, MasterUI:{choice:()=>null,clear(){}},
    RPG: { pointLevelLock(){},crystalGateLock(){},fishingLock(){},tackleReady: () => true, breadStock: () => 0 }, BABA: { hero: () => ({}),shopState:()=>({}) },
    quotaBusy: false, quotaRevision: 0, pendingCast: null, activePlayId: null, assignedCatch: null,
    currentLocation: 'fishing', crypto: { randomUUID: () => 'new-play' }, needsLogin: false,
    gameApi: () => new Promise(resolve => { complete = resolve; }),
    displayQuota() {}, getCatchImage() {}, notice() {}, tone() {}, castAge: 0,
  });
  vm.runInContext(castCode, h.live);
  const pending = h.run('cast()');
  assert.equal(h.nodes.pauseGame.disabled, true);
  h.fire('keydown', { code: 'Escape', preventDefault() {} });
  assert.equal(h.live.fishingPaused, false);
  h.live.document.hidden = true; h.fire('blur');
  complete({ playId: 'new-play', remaining: 19, stamina: 4, catch: { name: '우럭' } });
  await pending;
  assert.equal(h.live.phase, 'waiting');
  assert.equal(h.live.fishingPaused, true);
  assert.equal(h.live.activePlayId, 'new-play', 'the same server-issued trip remains in progress');
  assert.equal(h.live.quotaBusy, false);
  assert.equal(h.nodes.pauseGame.disabled, false);
});
