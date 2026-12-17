const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const model = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'rpg/model.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(root, 'rpg/fish.js'), 'utf8') +
  '\n;globalThis.subject = { RPG, kingdomFish };', model);
const { RPG, kingdomFish } = model.subject;
function section(from, until) {
  const a = html.indexOf(from), b = html.indexOf(until, a);
  assert.ok(a >= 0 && b > a, from);
  return html.slice(a, b);
}
const combat = section('function update(dt){', 'function poly(');
const castAndBite = section('async function cast(){', 'function update(dt){');
const bossSkills = fs.readFileSync(path.join(root, 'rpg/boss-skills.js'), 'utf8');
const whiteHorn = fs.readFileSync(path.join(root, 'rpg/gate/white-horn.js'), 'utf8');
const escape = section('function escapeReason(', 'function fishContact(');
const stun = section('function controlsLocked(){', 'function drawCriticalStamp(');
const power = section('function usePower(){', 'function sizeLabel(');

function battle({ pressure = 1, burst = 13, start = 190, mega = true, overload = false } = {}) {
  const account = RPG.fresh();
  RPG.command(account, 'create', 'luffy');
  const hero = RPG.current(account);
  Object.assign(hero, { xp: RPG.xpForLevel(100), stats: [35, 40, 24],
    rod: 'royalrod_2200_55_100_30_6', reel: 'rainbowReel', shirt: 'whiteTee' });
  const nodes = {}, results = [], messages = [];
  let random = () => 0.5;
  const math = Object.create(Math);
  math.random = () => random();
  let live;
  live = vm.createContext({
    criticalReel: null,
    RPG, kingdomFish, BABA: { hero: () => hero }, Math: math,
    $: id => nodes[id] ||= { style: { setProperty() {} }, classList: { contains: () => false }, textContent: '' },
    phase: 'fight', fishingPaused: false, time: 3, fightAge: 3,
    bitePulse: 0, splashes: [], wait: 0, hookWindow: 0,
    currentLocation: 'sunkenGate', fish: { name: '참치', power: 2, pattern: { frequency: 4.3 } },
    assignedCatch: { mega, megaPower: 6, megaPressure: pressure, burstDuration: burst,
      kg: 6000, cm: 1200, large: true, boss: false, doubleHit: false, overload, needsDrag: false },
    dist: start, hookedDistance: 220, energy: 100, fishEndurance: 1, playerHealth: 100, playerMaxHealth: 100, tension: 28,
    holdingReel: false, holdingDrag: false, runningFish: false,
    charge: 0, powerCooldown: () => 7, reelNext: 0, lastReelRecovery: 0,
    rushIndex: -1, holdStunRush: -1, stunEnd: 0, stunStampUntil: 0,
    zeroLanding: null, zeroTension: null, lighthouseSurgeEnd: null,
    peakCleared: false, afterglowUntil: 0, bellSignalUntil: 0,
    megaWarning: '', surgeStrength: 0, fishMotion: 0, msgTime: 0,
    powerPressUntil: 0, doubleMaxUntil: 0, maxHookUntil: 0, powerKick: 0,
    cameraUpdate(dt) { if (live.phase === 'fight' && live.fightAge >= 3) live.charge = Math.min(7, live.charge + dt); },
    notice(message, duration) { messages.push(message); live.msgTime = duration; },
    finish(won) { results.push({ won, age: live.fightAge, reason: live.resultReason, distance: live.dist, tension: live.tension }); live.phase = 'outcome'; },
    tone() {}, vibrate() {}, fightVibration() {}, showMiss() {}, splash() {},
    fishContact: () => ({ x: 0, y: 0 }),
  });
  vm.runInContext([bossSkills, whiteHorn, escape, stun, power, combat].join('\n'), live);
  return { live, results, messages, setRandom(fn) { random = fn; },
    step(dt = 0.05) { live.update(dt); },
    hook() { live.usePower(); },
  };
}

function play(b, control, seconds = 90) {
  for (let i = 0; i < seconds * 20 && b.live.phase === 'fight'; i++) {
    control(b);
    b.step();
  }
  return b.results[0];
}

test('reeling blindly during a mega rush breaks the line through actual tension', () => {
  const b = battle();
  const result = play(b, ({ live }) => { live.holdingReel = true; live.holdingDrag = false; });
  assert.equal(result.won, false);
  assert.match(result.reason, /줄이 끊어/);
  assert.ok(result.tension >= 100);
  assert.ok(result.age < 7);
});

test('holding drag throughout the long rush can lose the fish by distance, not a preset defeat', () => {
  const b = battle({ pressure: 1.35, burst: 16, start: 235 });
  const result = play(b, ({ live }) => { live.holdingReel = false; live.holdingDrag = true; });
  assert.equal(result.won, false);
  assert.match(result.reason, /300m|10초/);
  assert.ok(result.tension < 100);
  assert.ok(result.age > 5, 'the long rush actually unfolds before losing the fish');
});

test('a skilled sequence survives the rush and can land with power hooks and stun windows', () => {
  const b = battle();
  // Successful rolls exercise real recovery/stun mechanics without instant landing.
  const result = play(b, fight => {
    const f = fight.live, stunned = f.fightAge < f.stunEnd;
    const rush = RPG.megaRush(f.assignedCatch, f.fightAge).inRush;
    f.holdingDrag = !stunned && f.tension > (rush ? 42 : 65);
    f.holdingReel = !f.holdingDrag;
    if (f.charge >= 7) {
      const draws = [0.9, 0.999999, 0.9, 0]; // hook hit, MAX, no instant, rod stun
      fight.setRandom(() => draws.shift() ?? 0.5);
      fight.hook();
      fight.setRandom(() => 0.5);
    }
  });
  assert.equal(result?.won, true, JSON.stringify(result));
  assert.ok(result.age > 10);
  assert.ok(b.messages.some(message => message.includes('기절')));
  assert.equal(b.live.assignedCatch.instantLandSource, undefined);
});

test('pausing a real mega fight preserves its timers, tension, distance, and power charge', () => {
  const b = battle();
  b.live.holdingDrag = true;
  for (let i = 0; i < 45; i++) b.step();
  const fields = ['time', 'fightAge', 'dist', 'tension', 'charge', 'stunEnd', 'reelNext', 'zeroLanding', 'zeroTension', 'energy', 'playerHealth'];
  const snapshot = () => Object.fromEntries(fields.map(key => [key, b.live[key]]));
  const before = snapshot();
  b.live.fishingPaused = true;
  b.step(600);
  assert.deepEqual(snapshot(), before);
  assert.equal(b.results.length, 0);
  b.live.fishingPaused = false;
  b.step();
  assert.ok(Math.abs(b.live.fightAge - before.fightAge - 0.05) < 1e-9);
});

test('the existing ordinary rod overload rule remains in force', () => {
  const b = battle({ mega: false, overload: true, burst: 3 });
  const result = play(b, ({ live }) => { live.holdingDrag = true; });
  assert.equal(result.won, false);
  assert.match(result.reason, /낚시대가 버티지/);
  assert.ok(result.age < 4.2);
});

test('single and double lure-jig hits apply the proper strength from bite through an actual rush', async () => {
  async function startFight(mega, doubleHit) {
    const b = battle({ mega, burst: 5 });
    const { live } = b;
    live.BABA.hero().jig = 'lureJig';
    Object.assign(live.assignedCatch, { name: '참치', kg: 55, cm: 110, doubleHit,
      ...(doubleHit ? { secondFish: { name: '참치', kg: 55, cm: 110 } } : {}) });
    Object.assign(live, {
      speciesData: { '참치': { power: 1.4, max: 145 } }, lighthouseFish: {},
      getCatchImage() {}, fishStyle() {}, fishPattern: () => ({ frequency: 4.3 }), setTimeout() {},
    });
    vm.runInContext(castAndBite, live);
    live.bite();
    assert.equal(live.phase, 'bite');
    assert.equal(b.messages.at(-1).includes('150%'), doubleHit);
    await live.cast();
    assert.equal(live.phase, 'fight');
    assert.ok(!live.fish.eelShock);
    return b;
  }

  for (const mega of [false, true]) {
    const solo = await startFight(mega, false), pair = await startFight(mega, true);
    assert.equal(solo.live.energy, 100);
    assert.equal(pair.live.energy, 100);
    assert.equal(pair.live.fishEndurance, 1.5);
    assert.equal(solo.live.playerHealth, solo.live.playerMaxHealth);
    assert.equal(pair.live.playerHealth, pair.live.playerMaxHealth);
    const soloPower = 1.4 * (0.8 + 55 / 145 * 0.55);
    assert.equal(solo.live.fish.power, soloPower);
    assert.ok(Math.abs(pair.live.fish.power - 1.5 * soloPower) < 1e-10);
    const load = b => RPG.fightStats(b.live.BABA.hero(), b.live.assignedCatch).load;
    assert.ok(Math.abs(load(pair) - 1.5 * load(solo)) < 1e-10);

    function rushPressure(b) {
      const dt = 0.05, start = b.live.tension;
      b.live.fightAge = 4.1;
      b.step(dt);
      assert.equal(b.live.runningFish, true);
      // During a free rush the tension rate is 20 + 8 times the fight pressure.
      return ((b.live.tension - start) / dt - 20) / 8;
    }
    const soloPressure = rushPressure(solo);
    assert.ok(soloPressure > 0);
    assert.ok(Math.abs(rushPressure(pair) - 1.5 * soloPressure) < 1e-8);
  }
});

async function hookBoss(spot, name, { paired = false, mega = false } = {}) {
  const b = battle({ mega, burst: mega ? 13 : 4.8 });
  const f = b.live, boss = { name, boss: true, kg: 8, cm: 150 };
  f.BABA.hero().stats = [35, 40, 0, 19];
  if (paired) f.BABA.hero().jig = 'lureJig';
  f.currentLocation = mega ? 'blackRoad' : spot;
  Object.assign(f.assignedCatch, { loc: f.currentLocation, ...(mega ? { sourceLoc: spot } : {}) },
    paired ? { name: '우럭', kg: 1, cm: 40, doubleHit: true, secondFish: boss } : boss);
  Object.assign(f, {
    speciesData: { [name]: { power: 1.22, max: 15 }, '우럭': { power: .57, max: 3 } },
    lighthouseFish: {}, getCatchImage() {}, fishStyle() {}, fishPattern: () => ({ frequency: 2.2 }),
  });
  vm.runInContext(castAndBite, f);
  f.bite();
  await f.cast();
  assert.equal(f.phase, 'fight');
  f.holdingDrag = true;
  return b;
}

async function hookEel(options) {
  const b = await hookBoss('fishing', '대왕뱀장어', options);
  assert.ok(b.live.fish.eelShock);
  return b;
}

test('an eel on either hook takes exactly 20% of maximum HP over three active seconds in addition to normal effort', async () => {
  for (const paired of [false, true]) {
    const hit = await hookEel({ paired }), miss = await hookEel({ paired });
    hit.setRandom(() => .29);
    miss.setRandom(() => .31);
    const max = hit.live.playerMaxHealth;
    assert.notEqual(max, 100);
    for (const b of [hit, miss]) {
      b.live.fightAge = 3.95;
      b.step();
    }
    for (let tick = 1; tick <= 70; tick++) {
      if (tick === 24) {
        const f = hit.live, age = f.fish.eelShock.age, hp = f.playerHealth;
        f.fishingPaused = true;
        hit.step(600);
        assert.equal(f.playerHealth, hp);
        assert.equal(f.fish.eelShock.age, age);
        f.fishingPaused = false;
      }
      hit.step();
      miss.step();
      const damage = miss.live.playerHealth - hit.live.playerHealth;
      assert.ok(Math.abs(damage - max * .2 * Math.min(tick / 60, 1)) < 1e-8, 'tick ' + tick);
    }
    assert.equal(hit.live.phase, 'fight');
  }
});

test('a mega eel draws once per active charge and can shock on its second rush after a miss', async () => {
  const b = await hookEel({ mega: true }), f = b.live;
  const rolls = [.31, .29];
  b.setRandom(() => rolls.shift() ?? assert.fail('unexpected extra roll'));
  f.fightAge = 15.5;
  f.stunEnd = 15.65;
  b.step();
  assert.equal(rolls.length, 2);
  for (let i = 0; i < 12; i++) b.step();
  assert.equal(rolls.length, 1);
  assert.equal(f.fish.eelShock.age, null);
  f.fightAge = 17.4;
  b.step();
  assert.equal(f.runningFish, false);
  assert.equal(rolls.length, 1);
  for (let i = 0; i < 10; i++) b.step();
  assert.equal(rolls.length, 0);
  assert.ok(f.fish.eelShock.age > 0);
});

// Use exact sixteenths of a second at charge boundaries. Deduct the ordinary
// effort rates verified below, so a forced rush alone cannot satisfy the test.
function expectDamage(b, seconds, fraction) {
  const f = b.live, before = f.playerHealth;
  let effort = 0;
  for (let i = 0; i < seconds * 16; i++) {
    b.step(1 / 16);
    assert.equal(f.phase, 'fight');
    effort += ((f.runningFish ? 3.08 : .462) + .308) / 16;
  }
  const extra = (before - f.playerHealth - effort) / f.playerMaxHealth;
  assert.ok(Math.abs(extra - fraction) < 1e-8, 'at ' + f.fightAge + 's: ' + extra + ' != ' + fraction);
}

test('white horn previews and stuns do no splash damage, each actual charge costs 20% over three seconds', async () => {
  const b = await hookBoss('sunkenGate', '성문지기 백각일각고래'), f = b.live;
  f.fightAge = 3.5;
  expectDamage(b, .375, 0); // Horn rising.
  f.stunEnd = 4.25;
  expectDamage(b, .375, 0); // First splash delayed until stun wears off.
  assert.equal(f.runningFish, true);
  expectDamage(b, 1.5, .10);
  expectDamage(b, 1.5, .10);
  expectDamage(b, 2.25, 0); // Includes warning and start of second charge at 9.5s.
  assert.equal(f.runningFish, true);
  expectDamage(b, 3, .20);
  assert.equal(f.runningFish, false);
});

test('lighthouse blackout drains 20% once at 30m, pauses and cannot retrigger on another crossing', async () => {
  const b = await hookBoss('lighthouse', '등대지기 대왕곰치'), f = b.live;
  f.fightAge = 3.25;
  f.dist = 30.01;
  expectDamage(b, .5, 0);
  f.dist = 30;
  expectDamage(b, 1 / 16, 0);
  assert.equal(f.runningFish, true);
  expectDamage(b, 1.5, .10);
  const hp = f.playerHealth;
  f.fishingPaused = true;
  b.step(600);
  assert.equal(f.playerHealth, hp);
  f.fishingPaused = false;
  expectDamage(b, 1.5, .10);
  assert.ok(f.dist > 30);
  f.dist = 29;
  expectDamage(b, 3.25, 0);
});

test('a fish at zero health stays on the line with weaker runs and a tired status', () => {
  const fresh=battle({mega:false}), tired=battle({mega:false});
  for(const [b,hp] of [[fresh,100],[tired,0]]){
    b.live.energy=hp;
    b.live.fightAge=4.2;
    b.step();
    assert.equal(b.live.phase,'fight');
  }
  assert.equal(tired.live.$('state').textContent,'물고기 지침');
  assert.equal(tired.live.$('stamina').textContent,'0%');
  assert.ok(Math.abs((tired.live.tension-28)/(fresh.live.tension-28)-.6)<1e-8);
  assert.ok(Math.abs((tired.live.dist-190)/(fresh.live.dist-190)-.6)<1e-8);
  assert.ok(fresh.live.energy<100 && fresh.live.playerHealth<100);
});

test('at half health the angler can keep fighting with reduced reel and power-hook recovery', () => {
  const fresh=battle({mega:false}), tired=battle({mega:false});
  tired.live.playerHealth=50;
  for(const b of [fresh,tired]){
    b.live.holdingReel=true;
    b.step();
  }
  assert.ok(Math.abs(tired.live.lastReelRecovery / fresh.live.lastReelRecovery-.75)<1e-8);
  assert.match(tired.live.$('anglerHealth').textContent,/49% · 지침/);
  const amount=b=>{
    b.live.charge=7;
    b.setRandom(()=>.7);
    const start=b.live.dist;
    b.hook();
    return start-b.live.dist;
  };
  assert.ok(Math.abs(amount(tired)/amount(fresh)-.75)<1e-8);
  tired.live.playerHealth=0;
  tired.step();
  assert.equal(tired.live.phase,'fight');
  assert.equal(tired.live.playerHealth,0);
});

test('health starts untrained, can be bought separately and respects the total level budget', () => {
  const state=RPG.fresh();
  RPG.command(state,'create','robin');
  const hero=RPG.current(state);
  hero.xp=RPG.xpForLevel(4);
  hero.stats=[1,1,1];
  assert.equal(RPG.spentGrowth(hero),2);
  assert.equal(RPG.stats(hero).maxHealth,90);
  RPG.command(state,'stat',null,3);
  assert.deepEqual([...hero.stats],[1,1,1,1]);
  assert.equal(RPG.stats(hero).maxHealth,92);
  assert.equal(RPG.stats(hero,{meal:'sashimi'}).maxHealth,110);
  assert.throws(()=>RPG.command(state,'stat',null,3));
  RPG.command(state,'reset');
  assert.deepEqual([...hero.stats],[0,0,0,0]);
  assert.equal(RPG.stats(hero).maxHealth,90);
});

test('each hero uses its own base HP at the start of a fight and gains two HP per point', () => {
  const expected={luffy:105,zoro:105,sanji:110,robin:90,chopper:100,usopp:100,nami:95};
  for(const [id,hp] of Object.entries(expected)){
    const state=RPG.fresh();
    RPG.command(state,'create',id);
    const c=RPG.current(state);
    c.xp=RPG.xpForLevel(5);
    c.stats=[1,1,2]; // Existing character with no health slot yet.
    assert.equal(RPG.heroes[id][3],hp);
    assert.equal(RPG.stats(c,{}).maxHealth,hp);
    RPG.command(state,'stat',null,3);
    assert.equal(RPG.stats(c,{}).maxHealth,hp+2);
    assert.equal(RPG.stats(c,{meal:'sashimi'}).maxHealth,Math.round((hp+2)*1.2));
    const loaded=JSON.parse(JSON.stringify(c));
    loaded.stats[3]=8;
    assert.equal(RPG.stats(loaded,{}).maxHealth,hp+16);
    RPG.command(state,'reset');
    assert.equal(RPG.stats(c,{}).maxHealth,hp);
  }
});

test('rushing costs both sides more HP and a power hook costs slightly more than one reel attempt', () => {
  function sample(age,winding=false,dragging=false){
    const b=battle({mega:false});
    b.live.fightAge=age;b.live.holdingReel=winding;b.live.holdingDrag=dragging;b.setRandom(()=>.8);b.step(.05);
    return [100-b.live.playerHealth,100-b.live.energy];
  }
  const calm=sample(3.2),rush=sample(4.2),reeling=sample(3.2,true);
  assert.ok(rush.every((loss,i)=>loss>calm[i]*5));
  const b=battle({mega:false});b.live.charge=7;b.setRandom(()=>.8);b.hook();
  const costs=[100-b.live.playerHealth,100-b.live.energy];
  for(let i=0;i<2;i++)assert.ok(Math.abs(costs[i]/(reeling[i]-calm[i])-1.25)<1e-9);
  const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);
  close(calm[1],.126*.05);
  close(rush[1],1.008*.05);
  close(reeling[1]-calm[1],.84);
  close(costs[1],1.05);
  close(calm[0],.462*.05);
  close(rush[0],3.08*.05);
  close(sample(4.2,false,true)[0]-rush[0],.308*.05);
  close(reeling[0]-calm[0],1.54);
  close(costs[0],1.925);
  for(const endurance of [1,1.2,1.5,1.8]){
    const max=battle({mega:false});
    max.live.fishEndurance=endurance;
    max.live.charge=7;
    max.setRandom(()=>.99999);
    max.hook();
    close(100-max.live.energy,1.155/endurance);
  }
});

test('recovery gear ticks at ten and fifteen active seconds, stacks the outfit once and caps at max HP', () => {
  const b=battle({mega:false}),f=b.live,h=f.BABA.hero();
  Object.assign(h,{shirt:'blackHoodie',pants:'blackCargoPants',slots:['biscuitPouch','ambrosia44','hebeBlessing','heraclesRing']});
  const kit=f.assignedCatch.healthKit=RPG.healthEquipment(h);
  assert.equal(kit.heal10,30);assert.equal(kit.heal15,35);
  f.playerHealth=10;
  f.tickHealthGear(9.99);assert.equal(f.playerHealth,10);
  f.fishingPaused=true;b.step(20);assert.equal(kit.elapsed,9.99);
  f.fishingPaused=false;f.tickHealthGear(.01);assert.equal(f.playerHealth,40);
  f.tickHealthGear(5);assert.equal(f.playerHealth,75);
  f.tickHealthGear(15);assert.equal(f.playerHealth,100);
  assert.equal(RPG.stats(h).maxHealth,126);
  assert.equal(RPG.powerHookMax({...h,rod:null,reel:null}).bonus,20);
  const single={...h,slots:[],pants:null};assert.equal(RPG.healthEquipment(single).heal10,5);
});

test('nectar rolls once, Hebe rolls on a downward crossing and only its rescue readies the next guaranteed MAX', () => {
  const b=battle({mega:false}),f=b.live,h=f.BABA.hero();
  // A zero roll should exercise the rescue and the next hook, not end the fight on the rainbow reel.
  h.reel='reelS1';
  h.slots=['nectar','hebeBlessing'];const kit=f.assignedCatch.healthKit=RPG.healthEquipment(h);
  let calls=0;b.setRandom(()=>{calls++;return .49});
  f.playerHealth=88.5;f.spendFightHealth(25);assert.equal(f.playerHealth,80);
  f.playerHealth=87.5;f.spendFightHealth(25);assert.equal(f.playerHealth,49);assert.equal(calls,1);
  f.playerHealth=68.5;b.setRandom(()=>{calls++;return .5});
  f.spendFightHealth(25);f.spendFightHealth(10);assert.equal(calls,2);assert.equal(kit.maxReady,false);
  f.tickHealthGear(15);assert.ok(Math.abs(f.playerHealth-44.6)<1e-9);assert.equal(kit.maxReady,false);
  b.setRandom(()=>0);f.spendFightHealth(20);assert.ok(Math.abs(f.playerHealth-63.8)<1e-9);assert.equal(kit.maxReady,true);
  f.charge=7;b.hook();assert.ok(f.maxHookUntil>0);assert.equal(kit.maxReady,false);
  f.charge=7;const hp=f.energy;b.hook();assert.equal(f.energy,hp,'the next ordinary hook can miss');
});

test('Hebe spends two attempts per fight including failed rolls, independently of passive healing', () => {
  for(const id of ['hebeBlessing','lab_hebeBlessing']){
    for(const rolls of [[.9,.9],[.9,0],[0,0]]){
      const b=battle({mega:false}),f=b.live,h=f.BABA.hero();
      h.slots=[id];
      const kit=f.assignedCatch.healthKit=RPG.healthEquipment(h);
      const heal=id==='hebeBlessing'?50:60;
      assert.match(RPG.accessoryEffect(id),/파이팅당 최대 2회 시도, 실패해도 1회 차감/);
      let draws=0;b.setRandom(()=>rolls[draws++]??0);
      for(let i=0;i<3;i++){
        f.playerHealth=68.5;kit.maxReady=false;
        f.spendFightHealth(25);
        const healed=i<2&&rolls[i]===0;
        assert.equal(f.playerHealth,healed?30+heal:30);
        assert.equal(kit.maxReady,healed);
        assert.equal(kit.hebeAttemptsLeft,Math.max(0,1-i));
      }
      assert.equal(draws,2);
      f.tickHealthGear(15);assert.equal(f.playerHealth,30+kit.heal15);
      const next=f.assignedCatch.healthKit=RPG.healthEquipment(h);
      f.playerHealth=68.5;f.spendFightHealth(25);
      assert.equal(f.playerHealth,30+heal);assert.equal(next.hebeAttemptsLeft,1);
    }
  }
});

test('the same reeling stat increases retrieval and reduces payout only while dragging a rush', () => {
  function move(points, age, drag, reel, mega, catchMeal) {
    const b=battle({mega}),f=b.live,hero=f.BABA.hero();
    Object.assign(hero,{stats:[0,points,0,0],reel:null,rod:null});
    f.assignedCatch.meal=catchMeal;f.fightAge=age;f.holdingDrag=drag;f.holdingReel=reel;
    b.setRandom(()=>.99);
    const start=f.dist;b.step();
    return {distance:f.dist-start,tension:f.tension,hp:f.playerHealth};
  }
  for(const mega of [false,true]){
    for(const [age,drag,reel,ratio] of [[3.2,false,true,1.25],[5,true,false,.8],[5,false,false,1]]){
      const base=move(0,age,drag,reel,mega),trained=move(25,age,drag,reel,mega);
      assert.ok(Math.abs(trained.distance/base.distance-ratio)<1e-9);
      assert.equal(trained.tension,base.tension);
      assert.equal(trained.hp,base.hp);
    }
  }
  const plain=move(25,5,true,false,false),buffed=move(25,5,true,false,false,'sashimi');
  assert.ok(Math.abs(buffed.distance/plain.distance-1/1.2)<1e-9,'meal bonus applies once');
});

test('different heroes, reel options and the electric set use the displayed reeling total for rush payout',()=>{
  const state=RPG.fresh();RPG.command(state,'create','luffy');
  const base=RPG.current(state);
  for(const [heroId,gear] of [['luffy',{reel:'knightv2_30_10_160_10_10'}],['zoro',{}],['nami',{rod:'electricRod',reel:'electricReel'}]]){
    const hero={...base,hero:heroId,...gear},trained={...hero,stats:[0,25,0,0]};
    const wind=RPG.stats(hero).wind,trainedWind=RPG.stats(trained).wind;
    assert.ok(Math.abs(RPG.fightStats(trained).line/RPG.fightStats(hero).line-wind/trainedWind)<1e-12);
    assert.equal(RPG.rodLimit(hero),RPG.rodLimit(trained));
  }
});

test('electric reel saves one over-100 event per fight, including incoming tension from a reel turn',()=>{
  for(const [reel,mega] of [['electricReel',false],['lab_electricReel',true]]){
    const b=battle({mega}), f=b.live;
    Object.assign(f.BABA.hero(),{rod:'electricRod',reel});
    Object.assign(f.assignedCatch,{castReel:reel,doubleHit:true,boss:true});
    f.tension=100;
    b.step(0);
    assert.equal(f.phase,'fight');
    assert.equal(f.tension,100,'exact boundary does not consume the charge');
    f.tension=99.9;
    f.holdingReel=true;
    b.setRandom(()=>.9);
    b.step(.001);
    assert.equal(f.phase,'fight');
    assert.equal(f.tension,0);
    assert.match(b.messages.at(-1),/전동릴.*0%/);
    assert.match(RPG.goods[reel].effect,/장력 100% 초과.*0%.*1회/);
    f.fishingPaused=true;
    b.step();
    f.fishingPaused=false;
    f.holdingReel=false;
    f.fightAge=4.3;
    f.tension=99.99;
    b.step();
    assert.equal(b.results.length,1);
    assert.match(b.results[0].reason,/줄이 끊어/);
  }
});

test('electric protection follows the cast and is independent of stuns, distance and rod overload',()=>{
  const b=battle({mega:false}), f=b.live;
  f.assignedCatch.castReel='electricReel';
  f.fightAge=4.1;
  f.stunEnd=4.5;
  f.tension=97;
  b.step();
  assert.equal(f.tension,0);
  f.fightAge=4.6;
  f.tension=99.9;
  b.step();
  assert.equal(f.tension,0);
  assert.equal(f.phase,'fight');
  f.assignedCatch={...battle({mega:false}).live.assignedCatch,castReel:'electricReel'};
  f.tension=99.9;
  b.step();
  assert.equal(f.tension,0,'fresh fight re-arms the reel');
  f.dist=301;
  b.step();
  assert.match(b.results[0].reason,/300m/);
  const plain=battle({mega:false});
  plain.live.BABA.hero().reel='electricReel';
  plain.live.assignedCatch.castReel=null;
  plain.live.tension=100;
  plain.step(0);
  assert.match(plain.results[0].reason,/줄이 끊어/);
  const snapped=battle({mega:false,overload:true});
  snapped.live.assignedCatch.castReel='electricReel';
  snapped.live.fightAge=4.1;
  snapped.step();
  assert.match(snapped.results[0].reason,/버티지/);
});

test('eclipse ring reduces only incoming rush tension and drag payout in normal and mega combat',()=>{
  function sample(mega,ring,age,drag,reel){
    const b=battle({mega}), f=b.live;
    Object.assign(f,{fightAge:age,holdingReel:reel,holdingDrag:drag});
    f.BABA.hero().slots=ring?['eclipseRing']:[];
    const {tension,dist}=f;
    b.setRandom(()=>.99);b.step();
    return [f.tension-tension,f.dist-dist];
  }
  for(const mega of [false,true]){
    for(const [age,drag,reel,tension,line] of [
      [4.2,false,false,.7,1],[4.2,false,true,.7,1],[4.2,true,false,1,.7],
      [3.2,false,true,1,1],[3.2,true,false,1,1]
    ]){
      const base=sample(mega,false,age,drag,reel),equipped=sample(mega,true,age,drag,reel);
      assert.ok(Math.abs(equipped[0]-base[0]*tension)<1e-9);
      assert.ok(Math.abs(equipped[1]-base[1]*line)<1e-9);
    }
  }
});

test('predator necklace reads enemy HP, boosts winding and holds more line at 30% or less',()=>{
  function run(necklace,energy,drag=false){
    const b=battle({mega:false}), f=b.live;
    Object.assign(f,{fightAge:drag?4.2:3.2,energy,holdingReel:!drag,holdingDrag:drag});
    f.BABA.hero().slots=necklace?['predatorNecklace']:[];
    b.setRandom(()=>.99);
    const start=f.dist;
    b.step(.01);
    return Math.abs(start-f.dist);
  }
  for(const energy of [100,30.1,30,5,0]){
    const multiplier=1.2*(energy<=30?1.3:1);
    assert.ok(Math.abs(run(true,energy)/run(false,energy)-multiplier)<1e-8);
    assert.ok(Math.abs(run(true,energy,true)/run(false,energy,true)-1/multiplier)<1e-8);
  }
});

test('full moon MAX interrupts a rush for five active seconds without forcing a stun or zero tension',()=>{
  for(const mega of [false,true]){
    const b=battle({mega,burst:13}), f=b.live;
    Object.assign(f.BABA.hero(),{rod:null,reel:null,jig:'fullMoonJig'});
    Object.assign(f,{charge:7,fightAge:4.2});
    b.step();
    assert.ok(f.runningFish);
    const {tension,fightAge}=f;
    b.setRandom(()=>.999);b.hook();
    assert.equal(f.assignedCatch.rushBlockedUntil,fightAge+5);
    assert.equal(f.runningFish,false);
    assert.equal(f.stunEnd,0);
    assert.equal(f.tension,tension);
    f.fishingPaused=true;b.step(30);f.fishingPaused=false;
    assert.equal(f.fightAge,fightAge);
    f.fightAge=fightAge+4.95;b.step(.01);
    assert.equal(f.runningFish,false);
    assert.ok(f.tension>0);
    f.fightAge=fightAge+5;b.step(0);
    assert.equal(f.runningFish,true);
    assert.equal(f.phase,'fight');
  }
});

test('full moon ordinary hook leaves the rush running, and a MAX can protect an upcoming first peak',()=>{
  const b=battle({mega:false}),f=b.live;
  Object.assign(f.BABA.hero(),{rod:null,reel:null,jig:'fullMoonJig'});
  f.charge=7;b.setRandom(()=>.5);b.hook();
  assert.equal(f.assignedCatch.rushBlockedUntil,undefined);
  f.charge=7;f.assignedCatch.needsDrag=true;b.setRandom(()=>.999);b.hook();
  f.fightAge=4.2;b.step();
  assert.equal(f.peakCleared,true);
  assert.equal(f.runningFish,false);
  f.fightAge=4.85;b.step();
  assert.equal(f.phase,'fight');
});

test('a predator necklace converts rolls in the last fifth of the base miss range into successful reel turns',()=>{
  const plain=battle({mega:false}),equipped=battle({mega:false});
  const miss=b=>RPG.fightStats(b.live.BABA.hero(),b.live.assignedCatch).reelMiss;
  equipped.live.BABA.hero().slots=['predatorNecklace'];
  const original=miss(plain);
  assert.ok(Math.abs(miss(equipped)/original-.8)<1e-10);
  for(const b of [plain,equipped]){
    b.setRandom(()=>original*.9);
    b.live.holdingReel=true;
    b.step();
  }
  assert.equal(plain.live.lastReelRecovery,0);
  assert.ok(equipped.live.lastReelRecovery>0);
});
