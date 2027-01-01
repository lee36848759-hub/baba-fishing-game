'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine'];
// These fixtures assert ordinary sale prices outside the daily event window.
class Midnight extends Date{static now(){return Date.parse('2026-12-20T00:00:00+09:00')}}
const {RPG:R,DarkTrial:T,waters,profiles}=runInNewContext(files.map(path=>
 readFileSync(join(__dirname,'../rpg',path+'.js'),'utf8')).join('\n')+'\n;({RPG,DarkTrial,waters,profiles})',{Date:Midnight});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);
const knight='knightv2_46_18_195_37_29';
function start(gear={},name='nami',master=false,draw=.155){
 const state=R.fresh();
 R.command(state,'create',name);
 const c=R.current(state);
 Object.assign(c,{xp:R.xpForLevel(100),stats:[40,45,0,10]},gear);
 const ticket=state.trips.play=R.roll(state,'darkSea',waters,profiles,()=>draw,master);
 // These payout fixtures use pre-upgrade tickets with fixed catch sequences.
 return {state,c,config:ticket.dark};
}
function finish({state,config},limit,draw=()=>.99){
 config.rules=21;
 const g=T.create(config),trace=[];
 while(g.t<T.ticks){
  let buttons=0;
  if(g.caught.length<limit){
   buttons=['warning','rush'].includes(T.stage(g))?2:1;
   if(!g.wait&&g.charge>=(config.cooldown??T.cooldown))buttons|=4;
  }
  if(buttons!==g.mode)trace.push([g.t,buttons]);
  T.step(g,buttons);
 }
 assert.equal(g.caught.length,limit);
 return T.settle(state,'play',trace,false,draw);
}

test('a +37% reel improves all five private treasure draws, not the number of scales or the stone chance',()=>{
 for(const reel of [null,knight]){
  const run=start({reel,wing:'harmony'});
  near(run.config.find,reel?1.37:1);
  near(run.config.cursedFind,run.config.find);
  run.c.reel=null;
  const stone=R.forgeStoneChance('darkSea');
  const draws=[.0102,.0102,.0051,.0018,.0006,stone-1e-7,stone,stone,stone,stone,stone];
  const result=finish(run,6,()=>{assert.ok(draws.length);return draws.shift()});
  assert.equal(draws.length,0);
  assert.deepEqual([...result.darkDrops],reel?['eclipseRing','predatorNecklace','fullMoonJig','cursedRing','christopherRing']:[]);
  assert.equal(result.moonScales,1);
  assert.equal(result.forgeStones,1);
 }
});

test('meal, character gear, jig, wing and accessory rates stack once, with the ordinary cap',()=>{
 const gear={meal:{id:'herring',left:1},slots:['a2','metalNecklace','ancientBook','cursedRing'],jig:'fullMoonJig'};
 const run=start(gear,'robin');
 assert.equal(run.c.meal,undefined);
 near(run.config.find,1.2*1.2*1.5*1.5*1.3*1.5);
 near(run.config.cursedFind,run.config.find);
 const withoutOwner=start({...gear,meal:{id:'herring',left:1}},'nami');
 near(withoutOwner.config.find,run.config.find/1.5);
 const boosted=start({...gear,meal:{id:'herring',left:1},wing:'wisdom',reel:knight,rod:'cursedRod'},'robin');
 near(boosted.config.find,run.config.find*1.5*1.37*1.1);
 near(boosted.config.cursedFind,boosted.config.find);
 const capped=start({...gear,meal:{id:'herring',left:1},wing:'wisdom',reel:knight,rod:'cursedRod',boots:'captainBoots'},'robin');
 assert.equal(capped.config.find,R.economyLimits.treasureMultiplier);
 assert.equal(capped.config.cursedFind,capped.config.find);
});

test('unrecorded species weighting, map, eye and jig apply to the initial journal snapshot',()=>{
 const seen=Object.fromEntries(waters.darkSea.slice(0,40).map(name=>['darkSea/'+name,true]));
 const {config}=start({seen,jig:'fullMoonJig',slots:['a3','worldMap','whaleEye',null]});
 assert.equal(config.unseen.length,10);
 near(config.unseenWeight,1.5);
 near(config.discovery,1.2*1.5*1.5);
 let unknown=0;
 for(let i=0;i<2000;i++)if(T.create({...config,seed:(i*3010403)>>>0}).index>=40)unknown++;
 // 10 unseen weighted by 1.5, plus 40 known; then apply the three direct bonuses.
 assert.ok(Math.abs(unknown/2000-15/55*config.discovery)<.02);
});

test('large fish use the ordinary master, bread, food, map, jig and accessory rates',()=>{
 const {config,c}=start({slots:['a0','worldMap',null,null],jig:'jLarge',buffs:{luck:1},
  meal:{id:'flatfish',left:1}},'nami',true);
 assert.equal(c.meal,undefined);
 assert.equal(R.buffTrips(c,'luck'),0);
 near(config.largeChance,.12*(1+.5+.5+.2+.15)*1.2*1.5);
 let large=0,ordinary=0;
 for(let i=0;i<2000;i++){
  const {fish}=T.create({...config,seed:i*3010403>>>0});
  if(!fish.ultra&&!fish.mega&&!fish.champion){ordinary++;if(fish.large)large++}
 }
 assert.ok(Math.abs(large/ordinary-config.largeChance)<.02);
});

test('sale price, direct coins and brown shorts are fixed at entry; a failed run restores nothing',()=>{
 for(const pants of ['brownShorts','blackShorts'])for(const n of [5,6]){
  const run=start({pants,condition:{rod:50,reel:98},slots:['a4','a6','metalNecklace','chefKnife']},'sanji');
  const {c}=run,coins=c.coins,xp=c.xp;
  c.book=4;
  c.pants=null;c.slots.fill(null);
  const result=finish(run,n);
  assert.equal(result.completed,n===6);
  assert.equal(result.bookXp,n===6?1:0);
  assert.equal(result.xp,n===6?Math.max(...result.catches.map(R.catchXp))+1:0);
  assert.equal(c.xp,xp+result.xp);
  assert.equal(c.book,n===6?5:4);
  const restored=pants==='brownShorts'&&n===6;
  const extraWear=n===6?2:3;
  assert.equal(result.championWear,extraWear);
  assert.equal(c.condition.rod,49-extraWear+(restored?n:0));
  assert.equal(c.condition.reel,Math.min(100,97-extraWear+(restored?n:0)));
  let bonus=0;
  for(const f of result.catches){
   assert.equal(f.price,R.fishPrice(f,1.15*1.15));
   bonus+=Math.floor(f.price*.05)+(pants==='blackShorts'?Math.floor(f.price/10):0);
  }
  assert.equal(c.coins,coins+bonus);
 }
});

test('an opening lure pair stays out of the ordinary second_fish column and both fish land in the timed batch',()=>{
 const run=start({rod:'rodS9High',reel:'reelS9High',jig:'lureJig',slots:['a6',null,null,null],pants:'brownShorts',condition:{rod:65,reel:80}},'nami',false,.044);
 const first=T.create(run.config).fish;
 assert.ok(first.doubleHit&&first.secondFish);
 assert.ok(!('secondFish' in run.state.trips.play));
 const result=finish(run,6);
 assert.equal(result.count,6);
 assert.equal(result.xp,Math.max(...result.catches.map(R.catchXp)));
 assert.equal(result.bookXp,0);
 assert.equal(run.c.book,1);
 assert.equal(result.championWear,2);
 assert.equal(run.c.condition.rod,68);
 assert.equal(run.c.condition.reel,83);
 assert.deepEqual(Array.from(run.c.fish.slice(0,2),f=>f.name),[first.name,first.secondFish.name]);
 assert.ok(result.catches.every(f=>!f.doubleHit&&!f.secondFish));
});

test('one roll per attacker and per lure partner yields mutually exclusive champion, Mega and Ultra catches',()=>{
 const {config}=start({jig:'lureJig',slots:['a4',null,null,null]});
 assert.equal(config.rules,T.rules);
 assert.equal(T.championChance,.30);
 assert.equal(T.megaChance,.15);
 assert.equal(T.ultraChance,.0375);
 let champions=0,megas=0,ultras=0,total=0,pairs=0,mixed=0;
 for(let i=0;i<4000;i++){
  const {fish}=T.create({...config,seed:(Math.imul(i,0x9e3779b1)+123456789)>>>0});
  if(fish.doubleHit){
   pairs++;
   if(R.catchXp(fish)!==R.catchXp(fish.secondFish))mixed++;
  }
  for(const f of R.landedFish(fish)){
   total++;
   if(f.champion)champions++;
   if(f.mega)megas++;
   if(f.ultra)ultras++;
   assert.ok([f.champion,f.mega,f.ultra].filter(Boolean).length<=1);
   if(f.champion||f.mega||f.ultra)assert.ok(f.large);
   if(f.ultra)assert.ok(f.cm>=profiles[f.name][1]*5);
   if(f.mega)assert.ok(f.cm>=profiles[f.name][1]*3);
   assert.equal(f.price,R.fishPrice(f,1.15));
   assert.equal(f.score,Math.round(f.kg*100)+f.cm*10);
  }
 }
 assert.ok(pairs>300&&mixed>100);
 assert.ok(Math.abs(champions/total-.30)<.02);
 assert.ok(Math.abs(megas/total-.15)<.01);
 assert.ok(Math.abs(ultras/total-.0375)<.01);
});

test('rush power affects both line payout and tension while a pending v2 ticket keeps its old pacing',()=>{
 const {config}=start({rod:'deepSeaRod',reel:'rainbowReel'});
 const old={...config}; delete old.rules;
 const prior=T.create(old),g=T.create(config);
 assert.equal(g.index,prior.index);
 near(g.power,prior.power*1.5);
 assert.equal(T.rushMultiplier,1.5);
 assert.ok(g.rush<prior.rush);
 for(const [run,ticks] of [[g,8],[prior,14]]){
  run.t=run.rush-ticks-1;assert.equal(T.stage(run),'reel');
  run.t++;assert.equal(T.stage(run),'warning');
  run.t=run.rush;assert.equal(T.stage(run),'rush');
 }
 function movement(run,control){
  const trial=structuredClone(run);
  T.step(trial,control);
  return [trial.distance-run.distance,trial.tension-run.tension];
 }
 for(const input of [0,2])near(movement(g,input)[0],1.5*movement(prior,input)[0]);
 near(movement(g,0)[1],1.5*movement(prior,0)[1]);
 near(movement(g,2)[1],movement(prior,2)[1]);
});

test('one best catch sets XP, including ties and a higher grade on the second hook',()=>{
 const gear={rod:'deepSeaRod',reel:'rainbowReel',wing:'harmony',jig:'lureJig'};
 for(const [seed,expected] of [[.017,1],[.002,2],[.328,5],[.187,10]]){
  const run=start(gear,'nami',false,seed),before=run.c.xp;
  const first=T.create(run.config).fish;
  const result=finish(run,6);
  assert.equal(result.catches.length,6);
  assert.equal(result.bookXp,0);
  assert.equal(result.xp,expected);
  assert.equal(run.c.xp-before,expected);
  if(seed===.002)assert.equal(R.catchXp(result.catches[0]),1); // Top score, lower XP.
  if(seed===.328)assert.equal(result.catches.filter(f=>f.mega).length,2);
  if(seed===.187){
   assert.ok(first.doubleHit&&first.secondFish.ultra);
   assert.equal(result.catches.filter(f=>f.ultra).length,1);
  }
 }
});

test('a successful run adds book XP once to the best catch without changing grade-specific prices',()=>{
 const gear={rod:'deepSeaRod',reel:'rainbowReel',wing:'harmony',slots:['a6','a4',null,null]};
 const run=start({...gear,book:4});
 const before=run.c.xp;
 const result=finish(run,6);
 assert.equal(result.xp,Math.max(...result.catches.map(R.catchXp))+1);
 assert.equal(result.bookXp,1);
 assert.equal(run.c.book,5);
 assert.equal(run.c.xp,before+result.xp);
 assert.equal(run.c.fish.length,6);
 for(const item of run.c.fish)assert.equal(item.price,R.fishPrice(item,1.15));
 assert.throws(()=>T.settle(run.state,'play',[],false),/INVALID_OR_EXPIRED/);
 assert.equal(run.c.xp,before+result.xp);
});

test('book progress carries from a timed haul back to regular fishing',()=>{
 const {state,c,config}=start({wing:'harmony',slots:['a6',null,null,null]});
 const receipt=finish({state,config},6);
 assert.equal(receipt.xp,Math.max(...receipt.catches.map(R.catchXp)));
 assert.equal(receipt.bookXp,0);
 assert.equal(c.book,1);
 const before=c.xp;
 for(let i=0;i<4;i++)R.land(state,R.roll(state,'fishing',waters,profiles,()=>.8));
 assert.equal(c.book,5);
 assert.equal(c.xp,before+4+1);
});

test('five successful trips with four books pay one milestone while banking all catches',()=>{
 const run=start({rod:'rodS9High',reel:'rainbowReel',wing:'harmony',jig:'lureJig',
  slots:['a6','a6','a6','a6'],stats:[95,104,0,0],xp:R.xpForLevel(200)},'nami',false,.002);
 assert.match(R.accessoryEffect('a6'),/출조 성공 시 암흑의 공포는 1마리, 대양을 가르는 빛은 2마리만 누적/);
 for(let i=1;i<=5;i++){
  if(i>1){
   const ticket=run.state.trips.play=R.roll(run.state,'darkSea',waters,profiles,()=>.002);
   run.config=ticket.dark;
  }
  const receipt=finish(run,10);
  assert.equal(run.c.book,i);
  assert.equal(receipt.bookXp,i===5?4:0);
  assert.equal(receipt.xp,Math.max(...receipt.catches.map(R.catchXp))+receipt.bookXp);
  assert.equal(run.c.fish.length,10*i);
  assert.equal(receipt.moonScales,2);
 }
});

test('one book milestone uses the original equipment and keeps forge and lab fractions',()=>{
 for(const [slots,bonus] of [[[null,null,null,null],0],[['a6',null,null,null],1],[['forge1_a6','lab_a6',null,null],3]]){
  const run=start({rod:'rodS9High',reel:'rainbowReel',wing:'harmony',jig:'lureJig',slots,
   book:4,bookFifths:4,stats:[95,104,0,0],xp:R.xpForLevel(200)},'nami',false,.002);
  run.c.slots=['a6',null,null,null];
  const before=run.c.xp;
  const receipt=finish(run,10);
  assert.equal(receipt.bookXp,bonus);
  assert.equal(receipt.xp,Math.max(...receipt.catches.map(R.catchXp))+bonus);
  assert.equal(run.c.xp,before+receipt.xp);
  assert.equal(run.c.book,bonus?5:4);
  near(run.c.bookFifths,bonus===3?0.1:4);
 }
});
