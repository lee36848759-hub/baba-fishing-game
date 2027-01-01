'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','raid/contest-engine'];
const {RPG,DarkTrial,OceanTrial,ContestEngine}=runInNewContext(
 files.map(name=>readFileSync(join(__dirname,'../rpg',name+'.js'),'utf8')).join('\n')+
 '\n;({RPG,DarkTrial,OceanTrial,ContestEngine})');

function ticket(mode,T,legacy=false){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=Object.assign(RPG.current(state),{xp:RPG.xpForLevel(140),rod:'deepSeaRod',jig:'lureJig',
  reel:legacy?'rainbowReel':null,stats:[52,58,0,legacy?29:0],slots:['soulNecklace',null,null,null]});
 const cfg=T.entry?T.entry(c,()=>.375).dark:T.make(mode,42,2,c);
 if(legacy){cfg.rules=17;if(cfg.cupRules)cfg.cupRules=4}
 return cfg;
}

// Checkpoints from the preceding manual version after 600 ticks.
for(const [mode,T,count,seed,distance,pulses] of [
 ['darkSea',DarkTrial,2,602006886,10.171914336951557,6],
 ['oceanLight',OceanTrial,0,912790145,43.29544151554394,4],
 ['count',ContestEngine,3,2592260880,18.772152380952434,8],
 ['bingo',ContestEngine,6,2472517265,3.9732301242865486,12]
]){
 test(mode+' retries failed absorption at 70% health after five ticks, once per fight',()=>{
  const cfg=ticket(mode,T),g=T.create(cfg);
  assert.equal(cfg.rules,cfg.cupRules?21:T===DarkTrial?23:22);
  assert.equal(T.soulReady(g),false);
  const cutoff=g.maxHealth*7/10;
  g.health=cutoff+.01;
  g.seed=1000;
  T.step(g,0);
  assert.equal(g.seed,1000);
  assert.equal(g.soul.attempts,2);
  g.health=cutoff;
  T.step(g,0);
  assert.deepEqual([...g.soul.results],[false]);
  g.seed=0;
  while(g.t<1+T.rate/4)T.step(g,0);
  assert.equal(g.seed,0);
  assert.equal(g.soul.attempts,1);
  g.energy=40;g.health=cutoff;
  T.step(g,0);
  assert.deepEqual([...g.soul.results],[false,true]);
  assert.equal(g.soul.attempts,0);
  assert.ok(Math.abs(g.health-(.9*g.maxHealth-.3*1.54/T.rate))<1e-8);
  assert.ok(Math.abs(g.energy-(20-.3*.42/(T.rate*g.strength)))<1e-8);
  g.health=1;
  while(g.t<=12)T.step(g,0);
  assert.deepEqual([...g.soul.results],[false,true]);
  g.wait=1;T.step(g,0);
  assert.equal(g.soul.attempts,2);
  assert.equal(g.soul.boost,false);
  assert.deepEqual([...g.soul.results],[]);
 });
 test(mode+' postpones the second attempt after healing, preserving MAX 50% through a miss',()=>{
  const cfg=ticket(mode,T),g=T.create(cfg);
  g.health=g.maxHealth*.5;g.seed=0;
  T.step(g,0);
  assert.equal(g.soul.boost,true);
  assert.equal(g.soul.attempts,1);
  while(g.t<=T.rate/4)T.step(g,0);
  assert.ok(g.health>g.maxHealth*.7);
  assert.equal(g.soul.attempts,1);
  g.health=g.maxHealth*.5;g.seed=1000;
  T.step(g,0);
  assert.deepEqual([...g.soul.results],[true,false]);
  assert.equal(g.soul.boost,true);
  assert.equal(RPG.powerHookMax(cfg.angler,{soulBoost:g.soul.boost},cfg.rules).chance,.5);
  for(const idle of [{wait:2},{critical:{at:0,start:20,total:10}},{energy:0}]){
   const probe=Object.assign(T.create(cfg),{health:1},idle);
   T.step(probe,0);
   assert.equal(probe.soul.attempts,2);
  }
 });
 test(mode+' rejects manual pulses for new runs and reproduces old and automatic replays',()=>{
  const cfg=ticket(mode,T),probe=T.create(cfg),before=structuredClone(probe);
  for(const bits of [8,9,10,12,13,14]){
   assert.throws(()=>T.step(probe,bits),/INVALID_(DARK|CONTEST)_INPUT/);
   if(T.replay)assert.throws(()=>T.replay(cfg,[[0,bits]],1),/INVALID_DARK_INPUT/);
  }
  assert.deepEqual(structuredClone(probe),before);
  for(const legacy of [false,true]){
   const issued=legacy?ticket(mode,T,true):cfg,g=T.create(issued),trace=[];
   let drains=0;
   while(g.t<600){
    let bits=['warning','rush'].includes(T.stage(g))?2:1;
    if(!g.wait&&g.charge>=issued.cooldown)bits|=4;
    if(T.soulReady(g))bits|=8;
    if(bits!==g.mode)trace.push([g.t,bits]);
    const left=g.soul.attempts;
    T.step(g,bits);
    if(g.soul.attempts<left)drains++;
   }
   assert.ok(drains>0);
   assert.equal(trace.filter(([,bits])=>bits&8).length,legacy?pulses:0);
   if(legacy){
    assert.equal(g.caught.length,count);
    assert.equal(g.seed,seed);
    assert.ok(Math.abs(g.distance-distance)<1e-9);
   }
   if(T.replay)assert.deepEqual(T.replay(issued,trace,g.t),g);
   else{
    let restored=T.create(structuredClone(issued)),next=0;
    while(restored.t<g.t){
     if(restored.t%37===0)restored=structuredClone(restored);
     T.step(restored,trace[next]?.[0]===restored.t?trace[next++][1]:restored.mode);
    }
    assert.deepEqual(structuredClone(restored),structuredClone(g));
   }
  }
 });
}

test('a staff cannot bypass soul input validation by forfeiting a Dark Sea ticket',()=>{
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=Object.assign(RPG.current(state),{xp:RPG.xpForLevel(140),rod:'staffUpper',reel:'staffLower'});
 c.slots[0]='soulNecklace';
 const f=state.trips.cast=DarkTrial.entry(c,()=>.5);
 assert.equal(f.dark.championWear,false);
 assert.throws(()=>DarkTrial.settle(state,'cast',[[0,8]],true,()=>.5,1),/INVALID_DARK_INPUT/);
 assert.equal(state.trips.cast,f);
});
