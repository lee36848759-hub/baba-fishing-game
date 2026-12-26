'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const src=['model','fish','dark/species','dark/engine','raid/contest-engine'].map(id=>read('rpg/'+id+'.js')).join('\n');
const {RPG,DarkTrial:T,ContestEngine:E,darkSpecies}=vm.runInNewContext(src+';({RPG,DarkTrial,ContestEngine,darkSpecies})');
const clone=value=>JSON.parse(JSON.stringify(value));
function controls(g){
 let bits=['warning','rush'].includes(E.stage(g))?2:1;
 if(!g.wait&&g.charge>=g.config.cooldown)bits|=4;
 if(E.soulReady(g))bits|=8;
 return bits;
}
function play(config,checkpoint=false){
 let g=E.create(config);
 for(let tick=0;tick<config.ticks;tick++){
  if(checkpoint&&tick%73===0)g=clone(g);
  E.step(g,controls(g));
  assert.equal(g.t,tick+1);
 }
 return g;
}
test('both Cup modes triple the rare grade intervals for new seats and keep old grades on replay',()=>{
 // Bingo draws from a shuffled pool, so it consumes one fewer random number before the grade.
 for(const [mode,megaSeed,ultraSeed] of [['count',2,60],['bingo',1,1148]]){
  for(const [seed,grade] of [[megaSeed,'mega'],[ultraSeed,'ultra']]){
   const cfg=E.make(mode,seed,0);
   const fresh=E.create(cfg).fish,old=E.create({...cfg,rules:19,cupRules:6}).fish;
   assert.equal(fresh.name,old.name);
   assert.equal(fresh[grade],true);
   assert.ok(!old.mega&&!old.ultra);
   assert.equal(!!old.champion,grade==='mega');
  }
 }
});
test('the four seats share exactly 25 possible species, with separate shuffled boards and independent progress',()=>{
 for(const seed of [0,7,0xffffffff]){
  const configs=[0,1,2,3].map(seat=>E.make('bingo',seed,seat));
  assert.equal(new Set(configs.map(c=>c.board.join(','))).size,4);
  for(const c of configs){
   assert.equal(c.rate,20);assert.equal(c.ticks,12000);
   assert.equal(c.board.length,25);assert.equal(new Set(c.board).size,25);
   assert.deepEqual(c.pool,configs[0].pool);
   assert.deepEqual(new Set(c.board),new Set(c.pool.map(i=>darkSpecies[i].name)));
   assert.equal(E.create(c).fish.name,darkSpecies[c.pool[0]].name);
  }
  const other=E.create(configs[1]),first=play(configs[0]);
  assert.equal(E.score(other).marked.length,0);
  assert.ok(E.score(first).lines>=3);
  assert.equal(E.score(first).marked.length,first.caught.length);
  assert.ok(first.caught.every(f=>first.config.board.includes(f.name)));
 }
});
test('all 12 possible lines count once, both diagonals require a real centre catch',()=>{
 const board=E.make('bingo',91,1).board;
 const both=[0,6,12,18,24,4,8,16,20].map(i=>board[i]);
 assert.equal(E.lineCells(board,both.filter(name=>name!==board[12])).length,0);
 assert.deepEqual(clone(E.lineCells(board,both)),[[0,6,12,18,24],[4,8,12,16,20]]);
 const plusRow=both.concat(board.slice(0,5),both);
 assert.equal(E.lineCells(board,plusRow).length,3);
 assert.equal(E.lineCells(board,board).length,12);
 assert.equal(E.lineCells([],[]).length,0);
});
test('the third line freezes the first winning tick, even beyond the 2-minute solo deadline',()=>{
 const config=E.make('bingo',119,2),g=E.create(config);
 while(g.t<T.ticks)E.step(g,0);
 assert.equal(E.score(g).count,0);
 assert.notEqual(E.stage(g),'end');
 while(!g.completedAt&&g.t<config.ticks){
  const previous=E.score(g);
  E.step(g,controls(g));
  assert.ok(previous.lines<3);
 }
 assert.ok(g.completedAt>T.ticks&&g.completedAt<config.ticks);
 const score=E.score(g);
 assert.equal(score.completedAt,g.t);assert.equal(score.lastCatch,g.t);
 assert.ok(score.lines>=3);assert.equal(E.stage(g),'end');
 while(g.t<config.ticks)E.step(g,1);
 assert.deepEqual(E.score(g),score);
 const idle=E.create(config);
 for(let t=0;t<config.ticks;t++)E.step(idle,0);
 assert.equal(E.score(idle).completedAt,null);assert.equal(E.score(idle).count,0);
});
test('count uses the 2-minute clock and the same opening fish but a closer cast, with no six-fish stop',()=>{
 const config=E.make('count',0,3),other=E.make('count',0,0);
 assert.deepEqual(config,other);
 assert.equal(config.ticks,120*20);
 assert.equal(config.board.length,0);
 const g=E.create(config),solo=T.create(T.entry(config.angler,()=>0).dark);
 assert.equal(g.fish.name,solo.fish.name);assert.equal(g.initial,Math.round(solo.initial*.40));
 assert.equal(T.ticks,2400);assert.ok(solo.initial>=65);
 while(g.t<config.ticks)E.step(g,controls(g));
 assert.deepEqual(clone(g),clone(play(other,true)));
 assert.equal(E.score(g).lines,0);assert.equal(E.score(g).completedAt,null);
 assert.equal(E.score(g).count,g.caught.length);assert.equal(E.stage(g),'end');
 const end=clone(g);E.step(g,1);assert.deepEqual(clone(g),end);
 assert.ok([0,1,2,3,4,5].some(seed=>play(E.make('count',seed,0)).caught.length>6));
});
test('the final seed and seat replace the queue draw without changing the personal gear snapshot',()=>{
 const s=RPG.fresh();RPG.command(s,'create','sanji');
 const c=RPG.current(s);
 Object.assign(c,{slots:['chefKnife','a4','a4','metalNecklace'],pants:'blackShorts'});
 for(const mode of ['bingo','count']){
  const snapshot=E.make(mode,0,0,c),before=clone(snapshot);
  const config=E.reseed(snapshot,987654,3);
  assert.deepEqual(config,E.make(mode,987654,3,c));
  assert.deepEqual(clone(snapshot),before);
  assert.equal(config.price,1.30*1.15);
  const g=E.create(config);
  assert.equal(E.coins(g),0);
  // Includes both catches as stored by DarkTrial. No direct coin bonuses or drops.
  g.caught=[{kg:1},{kg:1,champion:true},{kg:1,mega:true},{kg:1,ultra:true}]
   .map(f=>({...f,coinBonus:50000,drop:'metalNecklace'}));
  const expected=[1,1.5,2,3].reduce((n,factor)=>n+Math.round(150*factor*config.price),0);
  assert.equal(E.coins(g),expected);
  const run=play(config);
  assert.equal(E.coins(run),run.caught.reduce((sum,f)=>sum+f.price,0));
 }
});
test('starter, mid-level, timed-point and winged tackle all land fish without normalizing player stats',()=>{
 const counts=[];
 for(const [level,gear] of [
  [1,{}],
  [40,{stats:[15,17,0,7],rod:'rodS8',reel:'reelS8'}],
  [97,{stats:[34,40,0,22],rod:'rodS9High',reel:'reelS9High'}],
  [100,{stats:[41,50,0,8],rod:'rainbowRod',reel:'rainbowReel',jig:'lureJig',wing:'harmony'}]
 ]){
  const s=RPG.fresh();RPG.command(s,'create','nami');
  const c=Object.assign(RPG.current(s),{xp:RPG.xpForLevel(level)},gear);
  const snapshot=E.make('count',7,0,c);
  assert.equal(snapshot.angler.hero,'nami');assert.equal(snapshot.angler.rod,c.rod);
  assert.deepEqual(clone(snapshot.angler.stats),clone(c.stats));
  const run=play(snapshot);counts.push(run.caught.length);
  assert.ok(run.caught.length>0);
  const b=play(E.make('bingo',7,0,c));
  assert.ok(b.completedAt>0&&b.completedAt<b.config.ticks);
 }
 assert.ok(counts[0]<counts[2]&&counts[0]<counts[3]);
});
test('server can restore serialized state between control packets without spending or revealing inventory',()=>{
 const state=RPG.fresh();RPG.command(state,'create','nami');
 const c=RPG.current(state);
 Object.assign(c,{xp:RPG.xpForLevel(100),rod:'rodS9High',reel:'reelS9High',stats:[34,43,0,22],
  jig:'lureJig',slots:['soulNecklace','christopherRing',null,null],condition:{rod:97,reel:81},
  pets:{owned:{tan:4},active:'tan',food:1},seen:{sample:true},coins:1234});
 const initial=clone(state);
 for(const mode of ['count','bingo']){
  const config=E.make(mode,513,0,c);
  for(const key of ['coins','bag','seen','fish','pets'])assert.ok(!(key in config.angler));
  assert.ok(E.create(config).soul);
  const predicted=play(config),restored=play(clone(config),true);
  assert.deepEqual(clone(restored),clone(predicted));
  assert.deepEqual(clone(E.score(restored)),clone(E.score(predicted)));
 }
 assert.deepEqual(clone(state),initial);
});
test('illegal modes and impossible button masks cannot advance a race',()=>{
 assert.throws(()=>E.make('other',99,0),/INVALID_CONTEST/);
 const g=E.create(E.make('count',42,1));
 for(const mask of [-1,1.1,3,7,8,16,'1'])assert.throws(()=>E.step(g,mask),/INVALID_CONTEST_INPUT/);
 assert.equal(g.t,0);
});

function fastAngler(){
 const s=RPG.fresh();RPG.command(s,'create','sanji');
 return Object.assign(RPG.current(s),{xp:RPG.xpForLevel(125),stats:[34,78,0,12],
  rod:RPG.rollEpic('fusionRod',()=>.8),reel:RPG.rollEpic('fusionReel',()=>.8),
  wing:'harmony',hat:'captainHat',shirt:'captainJacket',boots:'captainBoots',jig:'scholarJig',
  slots:['predatorNecklace','eclipseRing','ancientRoyalCrown','knightBelt5']});
}
test('a fast Cup reel has time to respond to a warning, but cannot skip all rushes',()=>{
 for(const mode of ['bingo','count']){
  // Stay fast enough to trigger the rush adjustment even with rules 16's wind curve.
  const angler=fastAngler();
  angler.reel='forge7_'+angler.reel;
  const config=E.make(mode,7,0,angler);
  assert.equal(config.cupRules,7);
  const old=clone(config);delete old.cupRules;
  const current=E.create(config),prior=E.create(old);
  assert.equal(current.speed,prior.speed);
  assert.ok(current.rush>=17&&current.rush<prior.rush);
  assert.equal(current.until-current.rush,prior.until-prior.rush);
  for(let i=0;i<1200;i++){E.step(current,1);E.step(prior,1)}
  assert.ok(prior.caught.length>=10);
  assert.equal(current.caught.length,0);
  assert.ok(current.missed>0);
  const active=play(config);
  if(mode==='count')assert.ok(active.caught.length>=15);
  else assert.ok(active.completedAt>0);
 }
});
test('Cup pressure rises only on late winding during a rush, with the electric reset intact',()=>{
 const g=E.create(E.make('count',18,0,fastAngler()));
 g.t=g.rush+10;g.tension=15;g.fight.reelMiss=0;
 const old=clone(g),drag=clone(g),electric=clone(g);
 delete old.config.cupRules;
 E.step(g,1);E.step(old,1);E.step(drag,2);
 assert.ok(Math.abs((g.tension-15)/(old.tension-15)-1.25)<1e-9);
 assert.ok(g.distance>old.distance&&drag.tension<15);
 electric.config.electric=true;electric.tension=99.9;E.step(electric,1);
 assert.equal(electric.reset,true);assert.equal(electric.tension,0);
 electric.tension=99.9;E.step(electric,1);assert.equal(electric.missed,1);
});
test('MAX kills recover in 1–10 ticks and pay one catch even at the Cup deadline',()=>{
 for(const mode of ['count','bingo']){
  const config=E.make(mode,23,0,fastAngler());
  function kill(config,remaining,last=false){
   const g=E.create(config);
   if(last)g.t=config.ticks-1;
   g.kit.maxReady=true;g.charge=config.cooldown;g.fight.instantLandChance=1;
   g.distance=remaining+1;g.config.hook=remaining===2?100:1;
   const at=g.t;
   E.step(g,4);
   const time=g.t-at+(g.critical?g.critical.total-1:0);
   while(g.critical&&g.t<config.ticks)E.step(g,1);
   assert.equal(g.t-at,time);assert.equal(g.caught.length,1);
   assert.equal(g.distance,0);assert.equal(g.missed,0);
   assert.equal(g.lastCatch,g.t);
   assert.equal(E.coins(g),g.fish.price);
   return time;
  }
  assert.equal(kill(clone(config),2),1);
  assert.equal(kill(clone(config),80),10);
  assert.equal(kill(clone(config),80,true),1);
  const old=clone(config);delete old.cupRules;
  assert.ok(kill(old,2)>=40);
 }
});
