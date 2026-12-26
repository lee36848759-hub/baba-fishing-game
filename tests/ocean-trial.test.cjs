'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial'];
const midnight=Date.parse('2026-12-20T00:00:00+09:00');
let now=midnight;
class Clock extends Date{static now(){return now}}
const {RPG,waters,profiles,DarkTrial,OceanTrial:T}=runInNewContext(
 files.map(file=>readFileSync(join(__dirname,'../rpg',file+'.js'),'utf8')).join('\n')+
 '\n;({RPG,waters,profiles,DarkTrial,OceanTrial})',{Date:Clock});

function cast(gear={},seed=.375,location='oceanLight'){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 Object.assign(c,{xp:RPG.xpForLevel(140),stats:[52,58,0,29],
  rod:'deepSeaRod',reel:'rainbowReel',jig:'scholarJig',...gear});
 const ticket=state.trips.test=RPG.roll(state,location,waters,profiles,()=>seed);
 return {state,c,ticket};
}
function play(ticket,stopAt=Infinity,forfeit=false){
 const engine=ticket.loc==='darkSea'?DarkTrial:T;
 const g=engine.create(ticket.dark),trace=[];
 while(g.t<engine.ticks&&(!forfeit||g.caught.length<stopAt)){
  let bits=0;
  if(g.caught.length<stopAt){
   bits=['warning','rush'].includes(engine.stage(g))?2:1;
   if(!g.wait&&g.charge>=g.config.cooldown)bits|=4;
  }
  if(bits!==g.mode)trace.push([g.t,bits]);
  engine.step(g,bits);
 }
 return {g,trace};
}

for(const [location,trial,seed] of [['oceanLight',T,.044],['darkSea',DarkTrial,.122]]){
 test(location+' locks the Bungman price on every fish without changing bonus coins, XP or rankings',()=>{
  const gear={jig:'lureJig',pants:'blackShorts',slots:['metalNecklace','a4',null,null]};
  const ordinary=cast(gear,seed,location);
  assert.equal(ordinary.ticket.bungman,false);
  // An outstanding pre-event ticket lacks the new replay flag.
  delete ordinary.ticket.dark.bungman;
  let event;
  try{
   for(let hour=0;hour<24*365;hour++){
    now=midnight+hour*3600000;
    if(RPG.bungmanLocation(now)===location)break;
   }
   assert.equal(RPG.bungmanLocation(now),location);
   event=cast(gear,seed,location);
  }finally{now=midnight}
  assert.equal(event.ticket.bungman,true);
  assert.equal(event.ticket.dark.bungman,true);
  assert.equal(event.ticket.price,2*ordinary.ticket.price);
  const {trace,g}=play(event.ticket);
  const finish=run=>trial.settle(run.state,'test',trace,false,()=>.99);
  const base=finish(ordinary),boosted=finish(event);
  assert.ok(base.completed&&base.count>=trial.target);
  assert.ok(trial.create(event.ticket.dark).fish.doubleHit);
  assert.ok(base.catches.some(f=>f.coinBonus>0));
  const normalized=structuredClone(boosted);
  for(const fish of normalized.catches)fish.price/=2;
  assert.deepEqual(normalized,structuredClone(base));
  assert.equal(event.c.coins,ordinary.c.coins);
  assert.deepEqual(event.c.fish.map(f=>f.price),ordinary.c.fish.map(f=>2*f.price));
  assert.deepEqual(event.c.fish.map(f=>f.price),g.caught.map(f=>f.price));
 });
}

test('all 40 Ocean species spawn at Champion, Mega or Ultra grade, with no normal fish or bosses',()=>{
 const {ticket}=cast(),names=new Set(),counts={champion:0,mega:0,ultra:0};
 assert.equal(ticket.loc,'oceanLight');
 assert.equal(ticket.boss,false);
 assert.equal(ticket.bungman,false);
 assert.equal(T.rushMultiplier,1.3);
 for(let seed=0;seed<4096;seed++){
  const f=T.create({...ticket.dark,seed}).fish;
  names.add(f.name);
  const grade=Object.keys(counts).filter(key=>f[key]);
  assert.equal(grade.length,1);
  counts[grade[0]]++;
  assert.ok(!f.boss&&f.cm>0&&f.kg>0&&f.score>0&&f.price>0);
 }
 assert.equal(names.size,40);
 assert.deepEqual(names,new Set(waters.oceanLight));
 for(const [grade,rate] of Object.entries({champion:.82,mega:.15,ultra:.03})){
  assert.equal(T[grade+'Chance'],rate);
  assert.ok(Math.abs(counts[grade]/4096-rate)<.005);
 }
});

test('Ocean keeps already issued tickets on the old grade intervals',()=>{
 const {ticket}=cast();
 for(const [seed,grade] of [[2,'mega'],[58,'ultra']]){
  const cfg={...ticket.dark,seed};
  const current=T.create(cfg).fish,previous=T.create({...cfg,rules:19}).fish;
  assert.equal(previous.name,current.name);
  assert.equal(previous.champion,true);
  assert.equal(current[grade],true);
 }
});

test('Lv140 shop equipment reaches five in a deterministic 90-second run, scored to 0.01 kg',()=>{
 const {state,c,ticket}=cast({rod:'rodS15High',reel:'reelS15High',jig:null});
 const {g,trace}=play(ticket,5);
 assert.equal(T.ticks,90*T.rate);
 assert.equal(T.stage(g),'end');
 assert.equal(g.caught.length,5);
 const before=structuredClone(g);
 T.step(g,4);
 assert.deepEqual(structuredClone(g),before);
 assert.deepEqual(structuredClone(T.replay(ticket.dark,trace)),before);
 const startXp=c.xp,receipt=T.settle(state,'test',trace,false,()=>.99,1);
 assert.ok(receipt.completed);
 assert.equal(receipt.target,5);
 assert.equal(receipt.count,5);
 assert.equal(receipt.totalWeight,Number(g.caught.reduce((a,f)=>a+f.kg,0).toFixed(2)));
 assert.equal(receipt.totalWeight,T.weight(receipt.catches));
 assert.ok(receipt.catches.every((f,i,a)=>!i||a[i-1].score>=f.score));
 assert.equal(receipt.xp,T.rewardXp(g.caught));
 assert.equal(c.xp-startXp,receipt.xp);
 assert.equal(c.fish.length,5);
 assert.equal(c.condition.rod,99-g.championWear);
 assert.throws(()=>T.settle(state,'test',trace),/INVALID_OR_EXPIRED_PLAY/);
});

test('a double credits both fish and both loot rolls, but only the highest two grades plus book XP',()=>{
 const {state,c,ticket}=cast({jig:'lureJig',book:3,slots:['a6','metalNecklace','kuwaTreasure'],
  pets:{active:'kkul',owned:{kkul:1},food:0}});
 assert.equal(T.create(ticket.dark).fish.doubleHit,true);
 assert.ok(!('secondFish' in ticket)&&!('doubleHit' in ticket));
 const {g,trace}=play(ticket),coins=c.coins,xp=c.xp;
 assert.ok(g.caught.length>5);
 assert.ok(g.caught.every(f=>!f.doubleHit&&!f.secondFish));
 const receipt=T.settle(state,'test',trace,false,()=>0);
 const {count,catches}=receipt;
 assert.equal(count,g.caught.length);
 assert.equal(T.rewardXp([{mega:true},{ultra:true},{champion:true},{ultra:true}]),20);
 const best=catches.map(RPG.catchXp).sort((a,b)=>b-a);
 assert.equal(receipt.bookXp,1);
 assert.equal(receipt.xp,best[0]+best[1]+receipt.bookXp);
 assert.equal(c.xp-xp,receipt.xp);
 assert.equal(c.pets.xp.kkul,receipt.xp);
 assert.equal(c.pets.owned.kkul,0);
 assert.equal(c.book,5);
 assert.equal(c.count,count);
 assert.equal(c.fish.length,count);
 assert.equal(c.coins-coins,catches.reduce((sum,f)=>sum+f.coinBonus,0));
 assert.ok(catches.every(f=>c.seen['oceanLight/'+f.name]));
 assert.equal(c.bag.oceanCompass,count);
 assert.equal(c.bag.forgeStone,count);
 assert.equal(receipt.forgeStones,count);
 assert.equal(receipt.darkDrops.filter(id=>id==='oceanCompass').length,count);
 assert.equal(receipt.moonScales,0);
});

test('Ocean adds two book credits per win and carries the remainder across five-catch milestones',()=>{
 for(const prior of [0,2,3,4,5,8,9]){
  const {state,c,ticket}=cast({slots:['a6','a6','a6','a6'],book:prior});
  const {g,trace}=play(ticket);
  assert.ok(g.caught.length>=5);
  c.slots.fill(null);
  const result=T.settle(state,'test',trace,false,()=>.99);
  assert.equal(c.book,prior+2);
  assert.equal(result.bookXp,prior%5>=3?4:0);
  assert.equal(result.xp,T.rewardXp(g.caught)+result.bookXp);
  assert.equal(result.totalWeight,T.weight(g.caught));
  assert.equal(c.fish.length,g.caught.length);
  assert.throws(()=>T.settle(state,'test',trace,false),/INVALID_OR_EXPIRED_PLAY/);
  assert.equal(c.book,prior+2);
 }
});

test('four fish or a forfeit after five earn nothing and cannot bank a weight record',()=>{
 for(const forfeit of [false,true]){
  const {state,c,ticket}=cast({slots:['a6'],book:4});
  const {g,trace}=play(ticket,forfeit?5:4,forfeit);
  const before=structuredClone(c);
  assert.equal(g.caught.length,forfeit?5:4);
  const result=T.settle(state,'test',trace,forfeit,()=>assert.fail('loot on failure'),g.t);
  assert.equal(result.completed,false);
  assert.equal(result.count,forfeit?0:4);
  assert.equal(result.totalWeight,0);
  assert.equal(result.catches.length,0);
  assert.equal(result.xp,0);
  assert.equal(result.bookXp,0);
  assert.equal(state.trips.test,undefined);
  before.condition.rod-=g.championWear;
  before.condition.reel-=g.championWear;
  assert.deepEqual(structuredClone(c),before);
 }
});

test('each fish rolls the compass at 0.075% with discovery frozen at launch',()=>{
 for(const [jig,threshold] of [['scholarJig',.00075],['rainbowJig',.00075*1.5]]){
  const {state,c,ticket}=cast({jig},.002);
  const {trace}=play(ticket,5);
  c.jig=null;
  for(const draw of [threshold-.000001,threshold]){
   const result=T.settle(structuredClone(state),'test',trace,false,()=>draw);
   assert.equal(result.darkDrops.filter(id=>id==='oceanCompass').length,draw<threshold?5:0);
  }
 }
});

test('light waves have exact boundaries and increase winding, recovery and rush pressure',()=>{
 const {ticket}=cast();
 for(const seconds of [30,60]){
  const start=seconds*T.rate,end=start+8*T.rate;
  assert.ok(!T.wave(start-1)&&T.wave(start)&&T.wave(end-1)&&!T.wave(end));
 }
 function tick(t,rush){
  const g=T.create(ticket.dark);
  g.arrived=g.t=t;
  g.rush=t+(rush?0:30);g.until=g.rush+30;
  g.fight.reelMiss=0;
  const tension=g.tension;
  T.step(g,rush?0:1);
  return {pressure:g.tension-tension,recovery:g.initial-g.distance,turn:g.nextTurn-t};
 }
 const regular=tick(0,false),wave=tick(30*T.rate,false);
 assert.ok(wave.turn<regular.turn);
 assert.ok(Math.abs(wave.recovery/regular.recovery-1.3**2)<1e-9);
 assert.ok(Math.abs(tick(60*T.rate,true).pressure/tick(0,true).pressure-1.2)<1e-9);
});

test('malformed traces and cross-point claims cannot spend a ticket or alter Dark Sea defaults',()=>{
 const {state,c,ticket}=cast();
 state.trips.other=DarkTrial.entry(c,()=>.5);
 const before=structuredClone(state);
 assert.equal(DarkTrial.duration,120);
 assert.equal(DarkTrial.target,6);
 assert.equal(DarkTrial.championChance,.30);
 assert.equal(DarkTrial.rushMultiplier,1.5);
 assert.throws(()=>DarkTrial.settle(state,'test',[],false),/INVALID_OR_EXPIRED_PLAY/);
 assert.throws(()=>T.settle(state,'other',[],false),/INVALID_OR_EXPIRED_PLAY/);
 assert.throws(()=>T.replay(state.trips.other.dark,[]),/INVALID_DARK_INPUT/);
 assert.throws(()=>DarkTrial.replay(ticket.dark,[]),/INVALID_DARK_INPUT/);
 for(const trace of [[[0,3]],[[100,1],[100,2]],[[T.ticks,1]],[[0,8]],[[0,1.5]]])
  assert.throws(()=>T.settle(state,'test',trace,false),/INVALID_DARK_INPUT/);
 assert.deepEqual(structuredClone(state),before);
});
