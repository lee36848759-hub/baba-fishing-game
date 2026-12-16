'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine'];
const {RPG:R,DarkTrial:T,waters,profiles}=runInNewContext(files.map(path=>
 readFileSync(join(__dirname,'../rpg',path+'.js'),'utf8')).join('\n')+'\n;({RPG,DarkTrial,waters,profiles})');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);
const knight='knightv2_46_18_195_37_29';
function start(gear={},name='nami',master=false,draw=.375){
 const state=R.fresh();
 R.command(state,'create',name);
 const c=R.current(state);
 Object.assign(c,{xp:R.xpForLevel(100),stats:[40,45,0,10]},gear);
 const ticket=state.trips.play=R.roll(state,'darkSea',waters,profiles,()=>draw,master);
 return {state,c,config:ticket.dark};
}
function finish({state,config},limit,draw=()=>.99){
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

test('a +37% reel improves all four private treasure draws, not the number of scales or the stone chance',()=>{
 for(const reel of [null,knight]){
  const run=start({reel});
  near(run.config.find,reel?1.37:1);
  near(run.config.cursedFind,run.config.find);
  run.c.reel=null;
  const stone=R.forgeStoneChance('darkSea');
  const draws=[.0068,.0068,.0034,.0012,stone-1e-7,stone,stone,stone,stone,stone];
  const result=finish(run,6,()=>{assert.ok(draws.length);return draws.shift()});
  assert.equal(draws.length,0);
  assert.deepEqual([...result.darkDrops],reel?['eclipseRing','predatorNecklace','fullMoonJig','cursedRing']:[]);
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
 const capped=start({...gear,meal:{id:'herring',left:1},wing:'wisdom',reel:knight,rod:'cursedRod'},'robin');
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
 let large=0;
 for(let i=0;i<2000;i++){
  const {fish}=T.create({...config,seed:i*3010403>>>0});
  if(fish.large)large++;
 }
 assert.ok(Math.abs(large/2000-config.largeChance)<.02);
});

test('sale price, direct coins, book progress and brown shorts are fixed at entry; a failed run restores nothing',()=>{
 for(const pants of ['brownShorts','blackShorts'])for(const n of [5,6]){
  const run=start({pants,condition:{rod:50,reel:98},slots:['a4','a6','metalNecklace','chefKnife']},'sanji');
  const {c}=run,coins=c.coins;
  c.pants=null;c.slots.fill(null);
  const result=finish(run,n);
  assert.equal(result.completed,n===6);
  assert.equal(result.xp,n===6?7:0);
  const restored=pants==='brownShorts'&&n===6;
  assert.equal(c.condition.rod,restored?55:49);
  assert.equal(c.condition.reel,restored?100:97);
  let bonus=0;
  for(const f of result.catches){
   assert.equal(f.price,R.fishPrice(f,1.15*1.15));
   bonus+=Math.floor(f.price*.05)+(pants==='blackShorts'?Math.floor(f.price/10):0);
  }
  assert.equal(c.coins,coins+bonus);
 }
});

test('an opening lure pair stays out of the ordinary second_fish column and both fish land in the timed batch',()=>{
 const run=start({jig:'lureJig',pants:'brownShorts',condition:{rod:65,reel:80}},'nami',false,.05);
 const first=T.create(run.config).fish;
 assert.ok(first.doubleHit&&first.secondFish);
 assert.ok(!('secondFish' in run.state.trips.play));
 const result=finish(run,6);
 assert.equal(result.count,6);
 assert.equal(result.xp,6);
 assert.equal(run.c.condition.rod,70);
 assert.equal(run.c.condition.reel,85);
 assert.deepEqual(Array.from(run.c.fish.slice(0,2),f=>f.name),[first.name,first.secondFish.name]);
 assert.ok(result.catches.every(f=>!f.doubleHit&&!f.secondFish));
});
