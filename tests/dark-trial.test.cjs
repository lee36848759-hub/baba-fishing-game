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
    xpCurveVersion:RPG.xpCurveVersion,...extra},random);
  return {state:()=>state,hero:()=>RPG.current(state),call,writes};
}

// The browser sends changes of input only. Let the remaining time elapse after N fish.
function play(config,limit=Infinity){
  const g=T.create(config),trace=[];
  while(g.t<T.ticks){
    let bits=0;
    if(g.caught.length<limit){
      bits=['warning','rush'].includes(T.stage(g))?2:1;
      if(!g.wait&&g.charge>=T.cooldown)bits|=4;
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

test('level 97 spends once, keeps fishing beyond five and replays 120 seconds identically on the server',async()=>{
  const {call,writes,state,hero}=fixture();
  assert.equal(new Set(waters.darkSea).size,50);
  for(const name of waters.darkSea)assert.ok(profiles[name]);
  assert.equal(T.ticks,120*T.rate);
  assert.equal(T.target,5);
  const first=await call('start');
  assert.equal((await call('start')).catch.dark.seed,first.catch.dark.seed);
  assert.equal(state().stamina,0);
  assert.equal(first.catch.loc,'darkSea');
  assert.equal(first.catch.boss,false);
  assert.equal((await call('saveCatch')).error,'INVALID_OR_EXPIRED_PLAY');
  const {trace,g}=play(first.catch.dark);
  assert.ok(g.caught.length>5);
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

for(const [limit,abandoned] of [[4,false],[5,true],[5,false]]){
  test(`darkSea ${limit} fish, ${abandoned?'abandon':'timeout'} — all-or-nothing settlement and safe retry`,async()=>{
    const {call,state,hero,writes}=fixture(97,{pants:'blackShorts'});
    const first=await call('start');
    const before=structuredClone(hero());
    const {g,trace}=play(first.catch.dark,limit);
    assert.equal(g.caught.length,limit);
    const result=await call('darkFinish',{abandoned,trace,count:99,xp:999,catches:[{name:'fake'}]});
    const success=limit===5&&!abandoned;
    assert.equal(result.completed,success);
    assert.equal(result.xp,success?5:0);
    assert.deepEqual(state().trips,{});
    if(success){
      assert.equal(hero().xp,before.xp+5);
      assert.equal(hero().count,before.count+5);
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
  g.tension=100;
  T.step(g,1);
  assert.equal(g.tension,0);
  assert.equal(g.missed,1);
});

test('dark rewards use actual landed count and independent private rolls, once per successful play',async()=>{
  for(const [limit,scales] of [[4,0],[5,1],[7,1],[8,2],[11,2],[12,3]]){
    const {call,hero,state}=fixture(97,{rod:'royalrod_2200_55_100_30_6',reel:'rainbowReel',stats:[40,45,10,1],
      slots:['predatorNecklace',null,null,null]});
    const first=await call('start');
    assert.ok(!('darkDrops' in first.catch));
    const {trace,g}=play(first.catch.dark,limit);
    assert.equal(g.caught.length,limit);
    let rolls=0;
    const args={trace,abandoned:false,count:90,moonScales:1000,darkDrops:['cheat']};
    const res=await call('darkFinish',args,()=>{rolls++;return 0});
    assert.equal(res.moonScales,scales);
    assert.equal(rolls,scales?4+limit:0);
    assert.equal(res.forgeStones,scales?limit:0);
    assert.equal(hero().bag.forgeStone||0,res.forgeStones);
    assert.deepEqual([...res.darkDrops],scales?['eclipseRing','predatorNecklace','fullMoonJig','cursedRod']:[]);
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
    const {call}=fixture(97,{jig});
    const first=await call('start'),{trace}=play(first.catch.dark,5);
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
  for(const rush of [true,false])near(turn(gear,2,rush,1)[0],turn(base,2,rush,1)[0]*.7);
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
  const g=T.create({...config,maxChance:1});g.t=g.rush;g.charge=T.cooldown;
  const start=g.t;
  T.step(g,4);assert.equal(g.flash.key,'moonMax');
  while(g.t<start+100){assert.notEqual(T.stage(g),'rush');T.step(g)}
  assert.equal(T.stage(g),'rush');
});

test('an abandoned run cannot claim scales or trigger a draw even after reaching 5',async()=>{
  const {call,hero}=fixture();
  const {trace}=play((await call('start')).catch.dark,5);
  const res=await call('darkFinish',{trace,abandoned:true},()=>{throw Error('abandoned roll')});
  assert.deepEqual([...res.darkDrops],[]);
  assert.equal(res.moonScales,0);
  assert.equal(hero().bag.moonScale,undefined);
});
