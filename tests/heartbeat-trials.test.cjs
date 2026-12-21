'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','raid/contest-engine'];
const {RPG,DarkTrial,OceanTrial,ContestEngine}=runInNewContext(
 files.map(id=>readFileSync(join(__dirname,'../rpg',id+'.js'),'utf8')).join('\n')+
 ';({RPG,DarkTrial,OceanTrial,ContestEngine})');
const reel=RPG.rollEpic('mobidonReel',()=>.55);
function angler(id){
 const s=RPG.fresh();RPG.command(s,'create','nami');
 return Object.assign(RPG.current(s),{xp:RPG.xpForLevel(180),rod:'rodS15High',reel:id});
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);

for(const [mode,T,prefix] of [['dark',DarkTrial,''],['ocean',OceanTrial,'lab_'],
 ['bingo',ContestEngine,'forge3_'],['count',ContestEngine,'forge7_lab_']]){
 test(mode+' arms on the final rush tick and replays the same three charged turns',()=>{
  const c=angler(prefix+reel);
  const cfg=T===ContestEngine?T.make(mode,18,0,c):T.entry(c,()=>.375).dark;
  c.reel='rainbowReel'; // The issued ticket owns its equipment snapshot.
  const g=T.create(JSON.parse(JSON.stringify(cfg))),until=g.until;
  while(g.t<until-1)T.step(g,2);
  assert.equal(g.kit.heartbeat.turns,0);
  T.step(g,2);
  assert.equal(g.kit.heartbeat.armedAt,until);
  assert.equal(g.kit.heartbeat.turns,3);
  while(g.kit.heartbeat.turns&&g.t<until+32)T.step(g,1);
  assert.equal(g.wave,1);
  assert.equal(g.kit.heartbeat.turns,0);
  const copy=JSON.parse(JSON.stringify(cfg));
  let replay;
  if(T===ContestEngine){
   replay=T.create(copy);
   while(replay.t<g.t)T.step(replay,replay.t<until?2:1);
  }else replay=T.replay(copy,[[0,2],[until,1]],g.t);
  assert.deepEqual(structuredClone(replay),structuredClone(g));
 });
}

test('drag accrues only during actual rush ticks, across rushes and once per fish',()=>{
 const T=DarkTrial,g=T.create(T.entry(angler(reel),()=>.375).dark),beat=g.kit.heartbeat;
 const step=(n,bits)=>{for(let i=0;i<n;i++)T.step(g,bits)};
 step(g.rush,2);assert.equal(beat.dragTicks,0);
 step(19,2);g.hitUntil=g.until;
 step(g.until-g.t,2);assert.equal(beat.dragTicks,19);assert.equal(beat.turns,0);
 step(1,0);step(g.rush-g.t+1,2);
 assert.equal(beat.dragTicks,20);assert.equal(beat.turns,0);
 step(g.until-g.t,2);assert.equal(beat.turns,3);
 g.afterMiss=0;step(1,1);assert.equal(beat.turns,2);
 step(g.until-g.t,2);assert.equal(beat.turns,2);
 g.distance=.01;step(1,1);assert.ok(g.wait);
 step(g.wait,0);
 assert.equal(g.kit.heartbeat.dragTicks,0);
 assert.equal(g.kit.heartbeat.turns,0);
 assert.equal(g.kit.heartbeat.armedAt,null);
});

test('misses cost no charges, each full turn multiplies only winding recovery and winding tension',()=>{
 const T=DarkTrial,g=T.create(T.entry(angler(reel),()=>.375).dark);
 const ordinary=T.create(T.entry(angler('rainbowReel'),()=>.375).dark);
 assert.equal(ordinary.kit.heartbeat,undefined);
 while(g.t<g.until)T.step(g,2);
 const base=structuredClone(g);
 delete base.kit.heartbeat;
 for(const x of [g,base]){x.afterMiss=1;x.fight.reelMiss=0}
 function turn(factor,tension,charges){
  const d=g.distance,b=base.distance,t=g.tension,u=base.tension;
  do{T.step(g,1);T.step(base,1)}while(g.t<g.nextTurn);
  assert.equal(g.kit.heartbeat.turns,charges);
  near(d-g.distance,factor*(b-base.distance));
  near(g.tension-t,tension*(base.tension-u));
  assert.equal(g.seed,base.seed);
 }
 turn(1,1,3);assert.ok(g.reelMiss);
 g.afterMiss=base.afterMiss=0;
 for(const left of [2,1,0])turn(1.2,.7,left);
 turn(1,1,0);
});
