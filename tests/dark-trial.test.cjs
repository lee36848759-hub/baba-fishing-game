'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const read = path => readFileSync(join(__dirname,'..',path),'utf8');
const files = ['rpg/model.js','rpg/fish.js','rpg/dark/species.js','rpg/dark/engine.js'];
const {RPG,DarkTrial:T,waters,profiles} = runInNewContext(files.map(read).join('\n')+
  '\n;({RPG,DarkTrial,waters,profiles})');

// Exercise the deployed handler code with a transactional in-memory RPC boundary.
const edge = read('supabase/functions/baba-game-rpg/index.ts');
const rules = edge.slice(0,edge.indexOf('import { createClient }')) +
  edge.slice(edge.indexOf('const profiles ='),edge.indexOf('function randomFraction()'));
const handler = edge.slice(edge.indexOf("if(['status','port','market'"),edge.indexOf("if(action==='journal')"));
const day = '2026-12-14';
const {execute,replay} = runInNewContext(rules+`
  const member={id:'test',nickname:'test'}, response=data=>data, uuid=/^[0-9a-f-]{36}$/;
  async function execute(db,input,randomFraction){
    const {action}=input;
    ${handler}
  }
  ;({execute,replay:DarkTrial.replay})`, {day,crypto:globalThis.crypto});

const shop97={rod:'rodS9High',reel:'reelS9High',shirt:'whiteTee',stats:[34,40,0,22]};
function fixture(level=97,gear={}){
  let state=RPG.fresh(),revision=0;
  RPG.command(state,'create','nami');
  Object.assign(RPG.current(state),{xp:RPG.xpForLevel(level),meal:{id:'flatfish',left:3}},gear);
  state.staminaDay=day;
  state.stamina=1;
  const id=crypto.randomUUID(), receipts=new Map(), writes=[];
  const db={
    from(table){
      const where={};
      return {select(){return this},eq(k,v){where[k]=v;return this},maybeSingle(){
        const result=table==='baba_rpg_receipts'&&receipts.get(where.action+where.request_id);
        return {data:result?{result}:null};
      }};
    },
    rpc(name,args){
      if(name==='baba_rpg_read')return {data:{state:structuredClone(state),revision}};
      const action={baba_rpg_start_with_boss:'start',baba_dark_finish:'darkFinish'}[name];
      assert.ok(action,name);
      assert.equal(args.rev,revision++);
      state=structuredClone(args.body);
      const data=structuredClone(args.payload);
      receipts.set(action+args.id,data);
      writes.push(action);
      return {data};
    }
  };
  const call=(action,extra={},random=()=>.375)=>execute(db,{action,playId:id,location:'darkSea',expectedHero:'nami',
    xpCurveVersion:RPG.xpCurveVersion,darkRules:T.rules,...extra},random);
  return {state:()=>state,hero:()=>RPG.current(state),call,writes};
}

// The browser sends changes of input only. Let the remaining time elapse after N fish.
function play(config,limit=Infinity){
  const g=T.create(config),trace=[];
  while(g.t<T.ticks){
    let bits=0;
    if(g.caught.length<limit){
      bits=['warning','rush'].includes(T.stage(g))?2:1;
      if(!g.wait&&g.charge>=(config.cooldown??T.legacyCooldown))bits|=4;
    }
    if(bits!==g.mode)trace.push([g.t,bits]);
    T.step(g,bits);
  }
  return {trace,g};
}

test('level 96 cannot spend a trip, stamina or equipment durability at darkSea',async()=>{
  const {state,writes,call}=fixture(96);
  const before=JSON.stringify(state());
  assert.match((await call('start')).error,/Lv\.97/);
  assert.equal(JSON.stringify(state()),before);
  assert.deepEqual(writes,[]);
});

test('level 97 spends once, keeps fishing beyond six and replays 120 seconds identically on the server',async()=>{
  const {call,writes,state,hero}=fixture(97,shop97);
  assert.equal(new Set(waters.darkSea).size,50);
  for(const name of waters.darkSea)assert.ok(profiles[name]);
  assert.equal(T.ticks,120*T.rate);
  assert.equal(T.target,6);
  const first=await call('start');
  assert.equal((await call('start')).catch.dark.seed,first.catch.dark.seed);
  assert.equal(state().stamina,0);
  assert.equal(first.catch.loc,'darkSea');
  assert.equal(first.catch.boss,false);
  assert.equal((await call('saveCatch')).error,'INVALID_OR_EXPIRED_PLAY');
  const {trace,g}=play(first.catch.dark);
  assert.ok(g.caught.length>6);
  assert.equal(T.stage(g),'end');
  const final=structuredClone(g);
  T.step(g,1);
  assert.deepEqual(structuredClone(g),final);
  assert.deepEqual(structuredClone(replay(first.catch.dark,trace)),final);
  assert.equal(hero().fish.length,0);
  assert.deepEqual(writes,['start']);
  const result=await call('darkFinish',{trace,abandoned:false});
  assert.equal(result.count,g.caught.length);
  assert.equal(hero().fish.length,g.caught.length);
  assert.deepEqual(hero().condition,{rod:99,reel:99});
  assert.equal(hero().meal.left,2);
  assert.deepEqual(writes,['start','darkFinish']);
});

for(const [limit,abandoned] of [[4,false],[5,false],[6,true],[6,false]]){
  test(`darkSea ${limit} fish, ${abandoned?'abandon':'timeout'} — all-or-nothing settlement and safe retry`,async()=>{
    const {call,state,hero,writes}=fixture(97,{...shop97,pants:'blackShorts',
      pets:{active:'tan',owned:{tan:1,daol:20},food:0}});
    const first=await call('start');
    assert.equal(first.catch.dark.angler.tripPetLevel,1);
    assert.equal(RPG.readyPet(hero()),null);
    hero().pets.active='daol';
    const before=structuredClone(hero());
    const {g,trace}=play(first.catch.dark,limit);
    assert.equal(g.caught.length,limit);
    const result=await call('darkFinish',{abandoned,trace,count:99,xp:999,sixTicks:1,catches:[{name:'fake'}]});
    const success=limit===6&&!abandoned;
    assert.equal(result.completed,success);
    assert.equal(result.sixTicks,success?g.sixTicks:undefined);
    assert.notEqual(result.sixTicks,1);
    assert.equal(result.xp,success?3:0);
    assert.equal(RPG.petProgress(hero(),'tan').xp,success?3:0);
    assert.equal(RPG.petProgress(hero(),'daol').xp,0);
    assert.deepEqual(state().trips,{});
    if(success){
      assert.equal(hero().xp,before.xp+3);
      assert.equal(hero().count,before.count+6);
      assert.equal(hero().coins,before.coins+g.caught.reduce((sum,f)=>sum+f.coinBonus,0));
      assert.deepEqual(hero().fish.map(f=>f.name),Array.from(g.caught,f=>f.name));
      assert.deepEqual(hero().seen,Object.fromEntries(g.caught.map(f=>['darkSea/'+f.name,true])));
      assert.deepEqual(result.catches,structuredClone(g.caught).sort((a,b)=>b.score-a.score));
    }else{
      assert.deepEqual(result.catches,[]);
      assert.deepEqual(hero(),before);
    }
    const saved=structuredClone(state());
    assert.equal((await call('darkFinish',{trace,abandoned:false})).completed,success);
    assert.deepEqual(state(),saved);
    assert.deepEqual(writes,['start','darkFinish']);
  });
}

test('darkSea book XP uses the cast snapshot and successful replay exactly once for the hero and trip pet',async()=>{
  for(const [limit,abandoned] of [[5,false],[6,true],[6,false]]){
    const {call,state,hero,writes}=fixture(97,{...shop97,slots:['a6',null,null,null],
      pets:{active:'tan',owned:{tan:1,daol:20},food:0}});
    const first=await call('start');
    assert.equal(first.catch.book,1);
    assert.equal(hero().book,0);
    const before=hero().xp;
    hero().slots[0]=null;
    hero().pets.active='daol';
    const {g,trace}=play(first.catch.dark,limit);
    assert.equal(g.caught.length,limit);
    const input={trace,abandoned,endTick:abandoned?trace.at(-1)[0]+1:T.ticks,
      count:100,book:100,bookXp:100,xp:999};
    const result=await call('darkFinish',input);
    const success=limit===6&&!abandoned;
    assert.equal(result.completed,success);
    assert.equal(result.bookXp,success?1:0);
    assert.equal(result.xp,success?4:0);
    assert.equal(hero().book,success?6:0);
    assert.equal(hero().xp,before+result.xp);
    assert.equal(RPG.petProgress(hero(),'tan').xp,result.xp);
    assert.equal(RPG.petProgress(hero(),'daol').xp,0);
    const saved=structuredClone(state());
    const retry=await call('darkFinish',input);
    assert.equal(retry.xp,result.xp);
    assert.equal(retry.bookXp,result.bookXp);
    assert.deepEqual(state(),saved);
    assert.deepEqual(writes,['start','darkFinish']);
  }
});

test('malformed inputs leave the same trip open for a valid retry',async()=>{
  const {state,call,writes}=fixture();
  await call('start');
  const before=structuredClone(state());
  for(const trace of [null,{},[[1]],[[0,1,4]],[[0,1],[0,2]],[[2,0],[1,1]],[[.5,2]],
    [[-1,1]],[[T.ticks,2]],[[0,3]],[[0,7]],[[0,'1']],Array(T.ticks+1).fill([0,1])]){
    assert.equal((await call('darkFinish',{abandoned:false,trace})).error,'INVALID_DARK_INPUT');
  }
  assert.deepEqual(state(),before);
  assert.deepEqual(writes,['start']);
  const result=await call('darkFinish',{abandoned:false,trace:[[0,1]]});
  assert.equal(result.count,0);
  assert.equal(result.completed,false);
});

test('a warning leads to a powerful rush, then a new attacker within one second of a lost fish',async()=>{
  const {call}=fixture();
  const g=T.create((await call('start')).catch.dark);
  const first=g.fish.name;
  while(T.stage(g)==='reel'&&g.t<T.ticks)T.step(g,1);
  assert.equal(T.stage(g),'warning');
  while(T.stage(g)==='warning'&&g.t<T.ticks)T.step(g,1);
  assert.equal(T.stage(g),'rush');
  const start=g.t,dragged=structuredClone(g);
  while(!g.missed&&g.t<start+T.rate){
    T.step(g,1);
    T.step(dragged,2);
  }
  assert.equal(g.missed,1);
  assert.equal(dragged.missed,0);
  assert.ok(dragged.tension<g.tension);
  const lost=g.t;
  while(g.wave===1&&g.t<lost+T.rate)T.step(g,0);
  assert.equal(g.wave,2);
  assert.notEqual(g.fish.name,first);
});

test('electric reel saves strictly over 100% once per fish and rearms for the next attacker',async()=>{
  const {call}=fixture(97,{rod:'electricRod',reel:'electricReel'});
  const g=T.create((await call('start')).catch.dark);
  g.tension=100-5.3*g.config.tension/T.rate;
  T.step(g,1);
  assert.equal(g.tension,100);
  assert.equal(g.reset,false);
  T.step(g,1);
  assert.equal(g.tension,0);
  assert.equal(g.flash.key,'electric');
  g.tension=100;
  T.step(g,1);
  assert.equal(g.missed,1);
  assert.equal(T.stage(g),'next');
  while(g.wait&&g.t<T.ticks)T.step(g);
  assert.equal(g.wave,2);
  g.fight.reelMiss=0; // A miss adds no tension. Test the first successful turn.
  g.tension=100;
  T.step(g,1);
  assert.equal(g.tension,0);
  assert.equal(g.missed,1);
});

test('dark rewards use actual landed count and independent private rolls, once per successful play',async()=>{
  for(const [limit,scales] of [[4,0],[5,0],[6,1],[7,1],[8,2],[11,2],[12,3]]){
    const {call,hero,state}=fixture(140,{rod:'royalrod_2200_55_100_30_6',reel:'rainbowReel',hat:'captainHat',stats:[30,100,0,9],wing:'harmony',
      slots:['predatorNecklace',null,null,null]});
    const first=await call('start');
    assert.ok(!('darkDrops' in first.catch));
    const {trace,g}=play(first.catch.dark,limit);
    assert.equal(g.caught.length,limit);
    let rolls=0;
    const args={trace,abandoned:false,count:90,moonScales:1000,darkDrops:['cheat']};
    const res=await call('darkFinish',args,()=>{rolls++;return 0});
    assert.equal(res.moonScales,scales);
    assert.equal(res.xp,scales?3:0);
    assert.equal(hero().xp,RPG.xpForLevel(140)+(scales?3:0));
    assert.equal(rolls,scales?5+limit:0);
    assert.equal(res.forgeStones,scales?limit:0);
    assert.equal(hero().bag.forgeStone||0,res.forgeStones);
    assert.deepEqual([...res.darkDrops],scales?['eclipseRing','predatorNecklace','fullMoonJig','cursedRod','christopherRing']:[]);
    assert.equal(hero().bag.christopherRing||0,scales?1:0);
    assert.equal(hero().bag.moonScale||0,scales);
    for(const id of Object.keys(T.loot))assert.equal(hero().bag[id]||0,scales?1:0);
    assert.equal(hero().bag.cheat,undefined);
    const before=structuredClone(state());
    const retried=await call('darkFinish',args,()=>{throw Error('unexpected redraw')});
    assert.deepEqual([...retried.darkDrops],[...res.darkDrops]);
    assert.equal(retried.forgeStones,res.forgeStones);
    assert.deepEqual(state(),before);
  }
});

test('gear thresholds are applied independently, including the full moon bonus, never to scales',async()=>{
  const run=async(jig,rolls)=>{
    const {call}=fixture(97,{...shop97,jig});
    const first=await call('start'),{trace}=play(first.catch.dark,6);
    const res=await call('darkFinish',{trace,abandoned:false},()=>rolls.shift());
    assert.equal(rolls.length,0);assert.equal(res.moonScales,1);
    return [...res.darkDrops];
  };
  assert.deepEqual(await run('j0',[.005,.004999,.0025]),['predatorNecklace']);
  assert.deepEqual(await run('j0',[.004999,.005,.002499]),['eclipseRing','fullMoonJig']);
  assert.deepEqual(await run('fullMoonJig',[.007499,.0075,.003749]),['eclipseRing','fullMoonJig']);
  assert.deepEqual(await run('fullMoonJig',[.0075,.007499,.00375]),['predatorNecklace']);
});

test('ring and necklace affect dark fights only on the matching input and at the 30% boundary',async()=>{
  async function config(slots){
    const {call}=fixture(97,{slots});
    return (await call('start')).catch.dark;
  }
  const base=await config([null,null,null,null]),gear=await config(['predatorNecklace','eclipseRing',null,null]);
  const ring=await config(['eclipseRing',null,null,null]);
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);
  function turn(cfg,input,rush,remaining){
    const g=T.create(cfg);
    if(rush)g.t=g.rush;
    g.distance=g.initial*remaining;
    const before=g.distance,tension=g.tension;
    T.step(g,input);
    return [g.distance-before,g.tension-tension];
  }
  near(turn(gear,1,true,1)[1],turn(base,1,true,1)[1]*.7);
  for(const rush of [true,false])near(turn(ring,2,rush,1)[0],turn(base,2,rush,1)[0]*.7);
  near(turn(gear,1,false,.31)[0],turn(base,1,false,.31)[0]*1.2);
  near(turn(gear,1,false,.30)[0],turn(base,1,false,.30)[0]*1.2*1.3);
});

test('full moon MAX interrupts a rush for five seconds and biases first bites toward unseen species',async()=>{
  const {call}=fixture(97,{jig:'fullMoonJig',seen:Object.fromEntries(waters.darkSea.slice(0,40).map(n=>['darkSea/'+n,true]))});
  const config=(await call('start')).catch.dark;
  assert.ok(config.maxChance>1/16&&config.maxChance<=.35);
  assert.equal(config.blockTicks,100);
  assert.equal(config.unseen.length,10);
  let unknown=0;
  for(let i=0;i<2000;i++){
    const g=T.create({...config,seed:(i*3010403)>>>0});
    if(g.index>=40)unknown++;
  }
  assert.ok(unknown>560&&unknown<640,unknown+' of 2000');
  const g=T.create(config);g.t=g.rush;g.charge=T.cooldown;g.kit.maxReady=true;
  const start=g.t;
  T.step(g,4);assert.equal(g.flash.key,'moonMax');
  while(g.t<start+100){assert.notEqual(T.stage(g),'rush');T.step(g)}
  assert.equal(g.blockUntil,start+100);
  while(g.t<start+200&&T.stage(g)!=='rush')T.step(g);
  assert.equal(T.stage(g),'rush');
});

test('an abandoned run cannot claim scales or trigger a draw even after reaching 6',async()=>{
  const {call,hero}=fixture(97,shop97);
  const {trace}=play((await call('start')).catch.dark,6);
  const res=await call('darkFinish',{trace,abandoned:true},()=>{throw Error('abandoned roll')});
  assert.deepEqual([...res.darkDrops],[]);
  assert.equal(res.moonScales,0);
  assert.equal(hero().bag.moonScale,undefined);
});

test('a stale client cannot spend a trip on a new ruleset',async()=>{
  const {call,writes,state}=fixture(),before=structuredClone(state());
  assert.match((await call('start',{darkRules:2})).error,/새로고침/);
  assert.match((await call('start',{darkRules:3})).error,/새로고침/);
  assert.match((await call('start',{darkRules:5})).error,/새로고침/);
  assert.match((await call('start',{darkRules:6})).error,/새로고침/);
  assert.match((await call('start',{darkRules:7})).error,/새로고침/);
  assert.match((await call('start',{darkRules:8})).error,/새로고침/);
  assert.match((await call('start',{darkRules:undefined})).error,/새로고침/);
  assert.deepEqual(writes,[]);
  assert.deepEqual(structuredClone(state()),before);
});

test('new casts cap the companion bonus but issued rules 5 and 6 tickets retain their original roll',()=>{
  const {hero}=fixture(100,{rod:'deepSeaRod',reel:'rainbowReel',jig:'fullMoonJig',
    slots:Array(4).fill('bladeNecklace'),pets:{owned:{bbaggu:20},active:'bbaggu',food:0}});
  const current=T.entry(hero(),()=>.375).dark;
  assert.equal(current.maxChance,.35);
  // Seed 94 puts the first charged roll between the new 35% and the old 40%.
  for(const rules of [5,6,7,8,T.rules]){
    const cfg={...current,seed:94,rules,maxChance:rules<7?.40:.35};
    const first=T.create(cfg);
    first.charge=cfg.cooldown;
    T.step(first,4);
    assert.equal(first.flash.key,rules<7?'moonMax':'power');
    const {trace,g}=play(cfg);
    assert.deepEqual(structuredClone(replay(cfg,trace)),structuredClone(g));
  }
});

test('rule 9 freezes the companion level and replays rule 8 with the original fixed bonus',async()=>{
  assert.equal(T.rules,9);
  const {hero,call}=fixture(100,{pets:{active:'tan',owned:{tan:1},food:0,xp:{tan:RPG.xpForLevel(200)}}});
  const ticket=(await call('start')).catch;
  assert.equal(ticket.petLevel,200);
  assert.equal(ticket.dark.rules,9);
  assert.equal(ticket.dark.angler.tripPetLevel,200);
  assert.equal(ticket.dark.maxChance,.2625);
  assert.equal(RPG.readyPet(hero()),null);
  assert.equal(RPG.powerHookMax(hero()).chance,1/16);
  for(const rules of [8,9]){
    // Seed 14 puts the first charged draw between 16.25% and 26.25%.
    const cfg={...structuredClone(ticket.dark),seed:14,rules};
    if(rules===8){
      delete cfg.angler.tripPetLevel;
      cfg.maxChance=.1625;
    }
    assert.equal(RPG.powerHookMax(cfg.angler,{},rules).chance,cfg.maxChance);
    const first=T.create(cfg);
    first.charge=cfg.cooldown;
    T.step(first,4);
    assert.equal(first.flash.key,rules===8?'power':'max');
    const {trace,g}=play(cfg);
    assert.deepEqual(structuredClone(replay(cfg,trace)),structuredClone(g));
  }
});

test('rules 8 and newer halve wing bonuses and replay issued tickets with the original wing rates',()=>{
  assert.equal(T.megaChance,.05);
  const ticket=wing=>T.entry(fixture(100,{wing,rod:'deepSeaRod',reel:'rainbowReel'}).hero(),()=>.375).dark;
  const base=ticket(null),plain=T.create(base);
  assert.equal(ticket('strength').maxHealth,Math.round(base.maxHealth*1.25));
  assert.equal(ticket('wisdom').find,base.find*1.5);
  for(const wing of ['strike','harmony']){
    const current=ticket(wing);
    assert.equal(current.rules,T.rules);
    for(const rules of [5,6,7,8,T.rules]){
      const cfg={...current,rules};
      const start=T.create(cfg);
      if(wing==='strike'){
        assert.equal(start.fight.instantLandChance,rules<8?.9:.6);
      }else{
        const multiplier=rules<8?1.5:1.25;
        assert.ok(Math.abs(start.fight.line*multiplier-plain.fight.line)<1e-10);
        assert.ok(Math.abs((start.speed-4.35)-(plain.speed-4.35)*multiplier)<1e-10);
      }
      const {trace,g}=play(cfg);
      assert.deepEqual(structuredClone(replay(cfg,trace)),structuredClone(g));
    }
  }
});

test('old five-fish tickets still settle with the old cooldown and threshold',()=>{
  const config={v:1,seed:33,price:1,metal:0,speed:7,finish:1,hook:9,drag:1,tension:1,rush:1,
    dragDistance:1,rushTension:1};
  const state=RPG.fresh();
  RPG.command(state,'create','nami');
  state.trips.old={loc:'darkSea',hero:'nami',dark:config};
  const {trace,g}=play(config,5);
  assert.equal(g.caught.length,5);
  assert.deepEqual(structuredClone(replay(config,trace)),structuredClone(g));
  const res=T.settle(state,'old',trace,false,()=>.99);
  assert.ok(res.completed);
  assert.equal(res.target,5);
  assert.equal(res.moonScales,1);
});

test('finishing with a real strike build triggers Critical hit without the moon jig and replays the same landing',async()=>{
  const {call}=fixture(100,{rod:'deepSeaRod',reel:'rainbowReel',jig:'scholarJig',wing:'strike',
    slots:['keeperFang','bladeNecklace','ruby','guardianRing30']});
  const cfg=JSON.parse(JSON.stringify((await call('start')).catch.dark));
  assert.equal(cfg.blockTicks,0);
  const {trace,g}=play(cfg);
  const copy=T.create(cfg);
  let i=0,critical=0,landings=0;
  while(copy.t<T.ticks){
    const hit=!!copy.critical;
    if(trace[i]?.[0]===copy.t)T.step(copy,trace[i++][1]);else T.step(copy);
    if(!hit&&copy.critical){critical++;assert.equal(copy.flash.key,'critical');assert.equal(copy.energy,0)}
    if(hit&&!copy.critical){landings++;assert.equal(copy.flash.key,'caught');assert.equal(copy.distance,0)}
  }
  assert.ok(critical>0);
  assert.equal(landings,critical);
  assert.deepEqual(structuredClone(replay(cfg,trace)),structuredClone(g));
});

test('max health, strength, automatic recovery and guaranteed MAX use the snapshotted gear',async()=>{
  const gear={rod:'cursedRod',reel:'cursedReel',jig:'j0',pants:'poseidonPants',
    slots:['hebeBlessing','cursedRing','ancientRoyalCrown','poseidonManica']};
  const {call,hero}=fixture(99,gear);
  const cfg=(await call('start')).catch.dark;
  const g=T.create(cfg);
  assert.equal(g.maxHealth,Math.round(95*.7));
  assert.equal(g.health,g.maxHealth);
  assert.equal(g.limit,RPG.rodLimit(hero()));
  assert.equal(cfg.cooldown,5*T.rate);
  assert.equal(g.kit.heal10,15);
  assert.equal(g.kit.heal15,20);
  assert.equal(g.kit.hebeAttemptsLeft,2);
  g.health=g.maxHealth*.3+.01;g.seed=1;T.step(g,0);
  assert.equal(g.kit.maxReady,true);
  assert.equal(g.kit.hebeAttemptsLeft,1);
  assert.ok(g.health>g.maxHealth*.79);
  g.kit.elapsed=10*T.rate-1;g.health=31;T.step(g,0);
  assert.ok(g.health>45&&g.health<46);
  assert.equal(g.flash.key,'heal');
  g.charge=cfg.cooldown;T.step(g,4);
  assert.equal(g.flash.key,'max');
  assert.equal(g.kit.maxReady,false);
  const tired=T.create(cfg),healthy=T.create(cfg);
  tired.health=tired.maxHealth*.5;
  for(const game of [tired,healthy]){game.fight.reelMiss=0;T.step(game,1)}
  assert.ok(Math.abs(tired.initial-tired.distance-.75*(healthy.initial-healthy.distance))<1e-8);
});

test('hook and reel misses, stun, afterglow double MAX and rod overload are actual fight outcomes',async()=>{
  const {call}=fixture(100,{rod:'afterglowRod',reel:'rainbowReel',jig:'devilJig'});
  const cfg=(await call('start')).catch.dark;
  const hook=T.create(cfg);
  hook.charge=cfg.cooldown;hook.seed=1972;
  T.step(hook,4);
  assert.equal(hook.flash.key,'hookMiss');
  assert.equal(hook.distance,hook.initial);
  assert.equal(hook.charge,1);
  const reel=T.create(cfg);
  reel.seed=1972;T.step(reel,1);
  assert.equal(reel.flash.key,'reelMiss');
  assert.equal(reel.distance,reel.initial);
  const stun=T.create(cfg);
  stun.t=stun.rush;stun.seed=1972;T.step(stun,0);
  assert.equal(T.stage(stun),'stun');
  assert.equal(stun.hitUntil,stun.rush+5*T.rate);
  const glow=T.create(cfg);
  glow.charge=cfg.cooldown;glow.kit.maxReady=true;glow.glow=12*T.rate;glow.seed=1;
  T.step(glow,4);
  assert.equal(glow.flash.key,'doubleMax');
  assert.equal(glow.glow,0);
  const snap=T.create(cfg);
  snap.t=snap.rush;snap.overload=true;snap.seed=1;
  T.step(snap,2);
  assert.equal(snap.missed,1);
  assert.equal(snap.flash.key,'snap');
});

test('high-end gear keeps the benefit from reel upgrades and the timed point does not impose a second cap',async()=>{
 const speeds=[];
 for(const jig of ['j0','j2']){
  const {call}=fixture(140,{reel:'knightv2_46_18_195_37_29',stats:[0,80,0,0],wing:'harmony',jig});
  const {dark}= (await call('start')).catch;
  const g=T.create(dark);
  speeds.push(g.speed);
 }
 assert.ok(speeds[1]>speeds[0]&&speeds[0]>8.8);
});
