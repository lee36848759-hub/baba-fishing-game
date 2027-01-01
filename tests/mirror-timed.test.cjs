'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','raid/contest-engine'];
const {RPG,waters,profiles,DarkTrial,OceanTrial,ContestEngine}=runInNewContext(
 files.map(name=>readFileSync(join(__dirname,'../rpg',name+'.js'),'utf8')).join('\n')+
 '\n;({RPG,waters,profiles,DarkTrial,OceanTrial,ContestEngine})');
const mirror='queenMirror_10_30';
function profile(wearing=false){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=Object.assign(RPG.current(state),{xp:RPG.xpForLevel(140),stats:[52,58,0,29],
  condition:{rod:95.5,reel:84.5},rod:'deepSeaRod',reel:'rainbowReel',jig:'lureJig'});
 c.bag[mirror]=1;
 if(wearing)RPG.command(state,'equip',mirror,0);
 return {state,c};
}
function play(engine,cfg,ticks){
 const g=engine.create(cfg),trace=[];
 while(g.t<ticks){
  let bits=(g.config.rules>=22?engine.stage(g)==='rush':['warning','rush'].includes(engine.stage(g)))?2:1;
  if(!g.wait&&g.charge>=g.config.cooldown)bits|=4;
  if(bits!==g.mode)trace.push([g.t,bits]);
  engine.step(g,bits);
 }
 return {g,trace};
}

// Checkpoints from rules 16, before the reel condition became part of a ticket.
for(const [mode,engine,count,seed,distance] of [
 ['darkSea',DarkTrial,1,4104440128,65.75759391808536],
 ['oceanLight',OceanTrial,1,1294471284,19.181552279504924],
 ['count',ContestEngine,2,1045952340,22.375908333333342],
 ['bingo',ContestEngine,4,4242657444,.4451362333333427]
]){
 test(mode+' freezes worn reel performance at entry and replays old tickets at full speed',()=>{
  const {c}=profile();
  const issue=()=>engine.entry?engine.entry(c,()=>.5).dark:engine.make(mode,42,2,c);
  const fresh=issue();
  c.condition.reel=24.5;
  const issued=issue();
  c.condition.reel=100;
  assert.equal(issued.angler.condition.reel,24.5);
  assert.equal(RPG.reelPerformance(issued.angler),.745);
  const worn=engine.create(issued),full=engine.create(fresh);
  assert.equal(worn.seed,full.seed);
  assert.deepEqual(worn.fish,full.fish);
  assert.ok(worn.speed<full.speed);
  assert.equal(worn.speed,engine.create(structuredClone(issued)).speed);
  if(engine===ContestEngine){
   assert.equal(issued.championWear,false);
   assert.ok(!('wearMultiplier' in issued));
   assert.equal(play(engine,issued,400).g.championWear,undefined);
   assert.equal(engine.reseed(issued,10,1).angler.condition.reel,24.5);
  }
  const old=structuredClone(issued);
  old.rules=16;
  if(engine===ContestEngine)old.cupRules=3;
  delete old.wearMultiplier;
  delete old.angler.condition.reel;
  const {g}=play(engine,old,400);
  assert.equal(g.caught.length,count);
  assert.equal(g.seed,seed);
  assert.ok(Math.abs(g.distance-distance)<1e-9);
 });
}

for(const [loc,engine] of [['darkSea',DarkTrial],['oceanLight',OceanTrial]]){
 test(loc+' applies 70% wear on the cast and a completed run, even if the mirror is removed',()=>{
  const {state,c}=profile(true);
  const ticket=state.trips.cast=RPG.roll(state,loc,waters,profiles,()=>1/2**32);
  assert.equal(ticket.dark.wearMultiplier,.7);
  assert.deepEqual({...ticket.dark.angler.condition},{rod:95.5,reel:84.5});
  assert.deepEqual({...c.condition},{rod:94.8,reel:83.8});
  RPG.command(state,'clear',undefined,0);
  assert.equal(RPG.wearMultiplier(c),1);
  const {g,trace}=play(engine,ticket.dark,engine.ticks);
  assert.ok(g.championWear>0&&g.championWear%10!==0);
  assert.deepEqual(engine.replay(ticket.dark,trace),g);
  const result=engine.settle(state,'cast',trace,false,()=>.99);
  assert.ok(result.completed);
  const tenths=g.championWear*7;
  assert.equal(result.championWear,g.championWear);
  assert.equal(result.rodWear,tenths/10);
  assert.equal(result.reelWear,tenths/10);
  assert.deepEqual({...c.condition},{rod:(948-tenths)/10,reel:(838-tenths)/10});
  assert.throws(()=>engine.settle(state,'cast',trace,false),/INVALID_OR_EXPIRED_PLAY/);
 });
 test(loc+' caps each charge at remaining durability on forfeit and preserves old tickets',()=>{
  const noRewards=()=>assert.fail('a forfeit may not reroll rewards');
  for(const wearing of [true,false]){
   const {state,c}=profile(wearing);
   if(wearing)c.condition={rod:1.1,reel:1.3};
   const ticket=state.trips.cast=RPG.roll(state,loc,waters,profiles,()=>wearing?1/2**32:.5);
   if(!wearing){
    ticket.dark.rules=16;
    delete ticket.dark.wearMultiplier;
    delete ticket.dark.angler.condition.reel;
    RPG.command(state,'equip',mirror,0);
   }
   const result=engine.settle(state,'cast',[],true,noRewards,1);
   const base=loc==='darkSea'?1:4;
   assert.equal(result.championWear,base);
   assert.equal(result.rodWear,wearing?.4:base);
   assert.equal(result.reelWear,wearing?.6:base);
   assert.deepEqual({...c.condition},wearing?{rod:0,reel:0}:{rod:94.5-base,reel:83.5-base});
  }
 });
}
