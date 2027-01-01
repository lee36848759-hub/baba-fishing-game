'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine'];
const {RPG,DarkTrial:T}=runInNewContext(files.map(path=>readFileSync(join(__dirname,'../rpg',path+'.js'),'utf8'))
 .join('\n')+'\n;({RPG,DarkTrial})');
const shop={rod:'rodS9High',reel:'reelS9High'};
const lure={...shop,jig:'lureJig'};
const strike={rod:'deepSeaRod',reel:'rainbowReel',jig:'scholarJig',wing:'strike',
 slots:['keeperFang','bladeNecklace','ruby','guardianRing30']};
const captain={...shop,hat:'captainHat',shirt:'captainJacket',pants:'brownShorts',boots:'captainBoots',slots:['soulNecklace']};
const legacy={v:1,seed:33,price:1,metal:0,speed:7,finish:1,hook:9,drag:1,tension:1,rush:1,
 dragDistance:1,rushTension:1};

function run(gear,seed,limit=Infinity,abandon=false){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 if(gear!==legacy)Object.assign(c,{xp:RPG.xpForLevel(100),stats:[40,45,0,10]},gear);
 const ticket=state.trips.play=gear===legacy?{loc:'darkSea',hero:c.hero,dark:legacy}:T.entry(c,()=>seed);
 // Keep these exact pre-upgrade sixth-catch checkpoints for in-flight trips.
 if(gear!==legacy)ticket.dark.rules=21;
 const g=T.create(ticket.dark),trace=[];
 let crossing,drains=0;
 while(g.t<T.ticks&&(!abandon||g.caught.length<limit)){
  const before=g.caught.length,critical=!!g.critical;
  let bits=0;
  if(before<limit){
   bits=['warning','rush'].includes(T.stage(g))?2:1;
   if(!g.wait&&g.charge>=(ticket.dark.cooldown??T.legacyCooldown))bits|=4;
  }
  if(bits!==g.mode)trace.push([g.t,bits]);
  const attempts=g.soul?.attempts;
  T.step(g,bits);
  if(g.soul?.attempts<attempts)drains++;
  const after=g.caught.length;
  if(before<6&&after>=6)crossing={before,after,critical,ticks:g.t};
  assert.equal(g.sixTicks,gear===legacy?undefined:crossing?.ticks);
 }
 return {g,state,trace,crossing,drains};
}

for(const [label,gear,seed,from,to,critical] of [
 ['ordinary catch',{...shop,shirt:'whiteTee',stats:[34,40,0,22]},.36,5,6,false],
 ['paired landing to six',lure,.287,4,6,false],
 ['paired landing past six',lure,.4,5,7,false],
 ['critical auto-reel completion',strike,.006,5,6,true],
 ['captain set with soul drain',captain,.36,5,6,false]
]){
 test('first six-fish time is frozen and replayed at the actual landing — '+label,()=>{
  const {g,state,trace,crossing,drains}=run(gear,seed);
  assert.ok(crossing,'expected a sixth landing, got '+g.caught.length);
  assert.deepEqual([crossing.before,crossing.after,crossing.critical],[from,to,critical]);
  assert.ok(g.caught.length>to);
  assert.ok(crossing.ticks>0&&crossing.ticks<T.ticks);
  assert.equal(g.sixTicks,crossing.ticks);
  if(gear===captain){
   assert.ok(drains>0);
   assert.ok(trace.every(([,input])=>!(input&8)));
  }
  // Even stray client fields must never be the source of the elapsed time.
  trace.sixTicks=1;
  state.trips.play.sixTicks=1;
  state.trips.play.dark.sixTicks=1;
  const res=T.settle(state,'play',trace,false,()=>.99);
  assert.equal(res.sixTicks,crossing.ticks);
  assert.equal(res.count,g.caught.length);
  assert.equal(res.xp,Math.max(...g.caught.map(RPG.catchXp)));
  assert.equal(res.catches.length,g.caught.length);
 });
}

test('losing, abandoning after six, or completing a v1 run produces no leaderboard time',()=>{
 for(const [gear,limit,abandoned,completed] of [[shop,5,false,false],[shop,6,true,false],[legacy,7,false,true]]){
  const {g,state,trace}=run(gear,.36,limit,abandoned);
  assert.equal(g.caught.length,limit);
  if(abandoned)assert.ok(g.t===g.sixTicks&&g.t<T.ticks);
  const res=T.settle(state,'play',trace,abandoned,()=>.99,abandoned?g.t:undefined);
  assert.equal(res.completed,completed);
  assert.ok(!Object.hasOwn(res,'sixTicks'));
  if(!completed){
   assert.equal(res.xp,0);
   assert.equal(res.catches.length,0);
  }
 }
});

test('a critical landing at the last tick records exactly 120 seconds',()=>{
 const {g}=run(shop,.375,5);
 g.t=T.ticks-1;
 g.wait=0;
 g.critical={start:g.distance,at:g.t,total:1};
 T.step(g,0);
 assert.equal(g.caught.length,6);
 assert.equal(g.sixTicks,120*T.rate);
});
