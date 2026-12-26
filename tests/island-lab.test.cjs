'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=name=>readFileSync(join(__dirname,'..',name),'utf8');
const {RPG,waters,profiles}=runInNewContext(read('rpg/model.js')+'\n'+read('rpg/fish.js')+'\n;({RPG,waters,profiles})');
const near=(a,b,what='')=>assert.ok(Math.abs(a-b)<1e-9,what+' '+a+' != '+b);
const rod='fusionRod_2400_70_150_60_60',reel='fusionReel_250_70_50_60_60';
function crew(level=95,coins=50000){
 const state=RPG.fresh();
 RPG.command(state,'create','usopp');
 const hero=RPG.current(state);
 hero.xp=RPG.xpForLevel(level);hero.coins=coins;
 return {state,hero};
}
function rejected(state,op,id,slot,why){
 const before=JSON.stringify(state);
 assert.throws(()=>RPG.command(state,op,id,slot),why);
 assert.equal(JSON.stringify(state),before);
}
function upgrade(state,id,slot){
 const key=RPG.command(state,'enhanceLab',id,slot);
 assert.equal(key,'lab_'+id);
 assert.equal(RPG.current(state).labUpgrade,key);
 return key;
}

test('Lv95 and 50,000 coins are both required, and a sale, reload or stat reset cannot renew the allowance',()=>{
 const {state,hero}=crew(94);
 assert.equal(RPG.labCost,50000);
 hero.bag.rodS0=2;
 rejected(state,'enhanceLab','rodS0','bag',/95/);
 hero.xp=RPG.xpForLevel(95);
 hero.coins=49999;
 rejected(state,'enhanceLab','rodS0','bag',/50,000/);
 hero.coins=50000;
 const key=upgrade(state,'rodS0','bag');
 assert.equal(hero.coins,0);
 assert.equal(hero.bag.rodS0,1);assert.equal(hero.bag[key],1);
 RPG.command(state,'sell',key,1);
 RPG.command(state,'reset');
 hero.coins=100000;
 const restored=JSON.parse(JSON.stringify(state));
 RPG.poolInventory(restored);
 assert.equal(RPG.current(restored).labUpgrade,key);
 rejected(restored,'enhanceLab','rodS0','bag',/평생 한 번/);
});

test('only actual rods, reels and accessories are eligible, and forged or already enhanced IDs cannot be used',()=>{
 const {state,hero}=crew(95,1000000);
 hero.papaPasses=3;
 for(const id of ['j0','scholarJig','tranium','rustRod','blackTee','blackShorts','starterRod','notAnItem','lab_rodS0']){
  hero.bag[id]=1;
  assert.equal(Object.hasOwn(RPG.goods,'lab_'+id),false,id);
  rejected(state,'enhanceLab',id,'bag',/장비/);
 }
 assert.equal(RPG.labTargets(state).length,0);
 for(const id of ['rodS1','reelS2','a2',rod,reel]){
  const key='lab_'+id;
  assert.equal(RPG.goods[key].lab,true);
  assert.equal(RPG.soldInShop(RPG.goods[key]),false);
  for(const op of ['buy','papaBuy'])rejected(state,op,key,undefined,/구매/);
  rejected(state,'enhanceLab',id,'bag',/장비/);
 }
});

test('one chosen accessory among duplicate equipped and spare copies is replaced in place and inherits the lock',()=>{
 const {state,hero}=crew();
 hero.bag.a5=3;
 for(const slot of [1,3])RPG.command(state,'equip','a5',slot);
 RPG.command(state,'setTradeLock','a5',true);
 assert.deepEqual(Array.from(RPG.labTargets(state),x=>x.slot),['acc1','acc3','bag']);
 rejected(state,'enhanceLab','a5','acc0',/장비/);
 const key=upgrade(state,'a5','acc3');
 assert.deepEqual([...hero.slots],[null,'a5',null,key]);
 assert.equal(hero.bag.a5,2);assert.equal(hero.bag[key],1);
 assert.equal(RPG.tradeLocked(state,'a5'),true);
 assert.equal(RPG.tradeLocked(state,key),true);
 near(RPG.stats(hero).hook,1.25*1.22);
});

test('a damaged spare can be targeted by condition without repairing it or another copy',()=>{
 const {state,hero}=crew(95,60000);
 hero.bag.reelS1=4;
 RPG.command(state,'equip','reelS1');
 hero.condition.reel=38;
 hero.wornStock.reelS1=[21,72];
 assert.deepEqual(Array.from(RPG.labTargets(state),x=>x.condition),[38,100,21,72]);
 rejected(state,'enhanceLab','reelS1','wear:1:21',/장비/);
 const key=upgrade(state,'reelS1','wear:1:72');
 assert.equal(hero.bag.reelS1,3);
 assert.equal(hero.reel,'reelS1');assert.equal(hero.condition.reel,38);
 assert.deepEqual([...hero.wornStock.reelS1],[21]);
 assert.deepEqual([...hero.wornStock[key]],[72]);
 assert.equal(RPG.requestStock(state,key).length,0);
 RPG.command(state,'equip',key);
 assert.equal(hero.condition.reel,72);
 const price=RPG.repairCost(key,72);
 assert.equal(price,Math.ceil(RPG.repairCost('reelS1',72)*120/100));
 RPG.command(state,'repair',key,hero.hero);
 assert.equal(hero.coins,10000-price);assert.equal(hero.condition.reel,100);
 assert.deepEqual([...hero.wornStock.reelS1],[38,21]);
});

test('shared gear retains its wear and level gate during transfer but lifetime research belongs to the original hero',()=>{
 const {state,hero}=crew(95,100000);
 hero.bag[rod]=1;hero.bag[reel]=1;
 RPG.command(state,'equip',rod);
 hero.condition.rod=43;
 RPG.command(state,'create','nami');
 const other=RPG.current(state);
 other.xp=RPG.xpForLevel(95);
 assert.ok(!RPG.labTargets(state).some(x=>x.id===rod));
 rejected(state,'enhanceLab',rod,'bag',/장비/);
 RPG.command(state,'select',hero.hero);
 const key=upgrade(state,rod,'rod');
 assert.equal(hero.rod,key);assert.equal(hero.condition.rod,43);
 RPG.command(state,'select',other.hero);
 other.xp=RPG.xpForLevel(89);
 rejected(state,'transfer',key,{from:hero.hero},/레벨/);
 other.xp=RPG.xpForLevel(95);
 RPG.command(state,'transfer',key,{from:hero.hero});
 assert.equal(hero.rod,null);assert.equal(other.rod,key);
 assert.equal(other.condition.rod,43);assert.equal(other.labUpgrade,undefined);
 rejected(state,'enhanceLab',key,'rod',/장비/);
 const second=upgrade(state,reel,'bag');
 assert.equal(other.coins,0);
 assert.equal(hero.labUpgrade,key);assert.equal(other.labUpgrade,second);
 assert.equal(other.bag[second],1);
});

test('all ordinary tackle improves its original bonuses without decreasing retrieval on low-rank reels',()=>{
 const {hero}=crew();
 const bare=RPG.stats(hero);
 const fish={kg:999,cm:650,boss:true};
 for(const [id,g] of Object.entries(RPG.goods).filter(([,g])=>g.ordinary)){
  const original={...hero,[g.type]:id},enhanced={...hero,[g.type]:'lab_'+id};
  const item=RPG.goods['lab_'+id];
  assert.equal(item.price,g.price);assert.equal(item.level,g.level);
  assert.equal(item.style,g.style);assert.equal(item.rank,g.rank);
  assert.doesNotMatch(item.effect,/NaN|undefined/);
  if(g.type==='rod'){
   near(RPG.rodLimit(enhanced),RPG.rodLimit(original)*1.2,id);
   near(RPG.stats(enhanced).hook-bare.hook,(RPG.stats(original).hook-bare.hook)*1.2,id);
  }else{
   near(item.value,g.value*1.2,id);
   near(RPG.stats(enhanced).wind-bare.wind,(RPG.stats(original).wind-bare.wind)*1.2,id);
   near(RPG.fightStats(enhanced,fish).reel,RPG.fightStats(original,fish).reel*1.2,id);
   assert.ok(RPG.fightStats(enhanced,fish).reelMiss<=RPG.fightStats(original,fish).reelMiss,id);
  }
 }
});

test('rolled options use the original rolls and grade, including stun seconds, MAX kills and boss odds',()=>{
 for(const id of [rod,reel,'royalrodv2_2034_37_56_43_8','knightv2_47_12_194_32_25','royalrod_2034_37_56_23_5','knight_47_12_194_16_14']){
  const {state,hero}=crew();
  hero.bag[id]=1;
  const original=RPG.goods[id];
  RPG.command(state,'equip',id);
  const enhanced=RPG.goods[upgrade(state,id,original.type)];
  assert.equal(enhanced.grade,original.grade);
  assert.equal(enhanced.art,original.art);
  for(const field of original.type==='rod'?['rushLimit','hookBonus','maxBoost','find','instantKill','stunChance']:['value','wind','miss','find','boss']){
   if(original[field]!==undefined)near(enhanced[field],original[field]*1.2,id+' '+field);
  }
  assert.equal(enhanced.stunSeconds,original.stunSeconds,id);
  if(id===rod){
   near(RPG.rodLimit(hero),2880);near(RPG.stats(hero).hook,2.09);
   near(enhanced.instantKill,72);near(RPG.fightStats(hero).instantLandChance,.70);
   near(RPG.powerHookMax(hero).bonus,180);
  }
  if(id===reel){
   near(RPG.stats(hero).wind,1.79);near(RPG.bossChance(hero,'scylla'),.0172);
   assert.equal(RPG.bossChance(hero,'descendantsSea'),0);
  }
 }
});

test('black knight bonuses remain conditional and apply only once with either enhanced half',()=>{
 for(const type of ['rod','reel']){
  const {state,hero}=crew();
  for(const id of ['blackKnightRod','blackKnightReel']){
   hero.bag[id]=1;RPG.command(state,'equip',id);
  }
  upgrade(state,hero[type],type);
  assert.equal(RPG.blackSeaSet(hero),true);
  assert.equal(RPG.powerHookMax(hero).bonus,100);
  const base=RPG.stats(hero,{loc:'descendantsSea'}),sea=RPG.stats(hero,{loc:'blackSea'});
  near(sea.hook,base.hook*1.3);near(sea.wind,base.wind*1.3);
  assert.equal(sea.maxHealth,130);assert.equal(base.maxHealth,100);
  RPG.command(state,'unequip',hero[type]);
  assert.equal(RPG.blackSeaSet(hero),false);assert.equal(RPG.powerHookMax(hero).bonus,0);
 }
});

test('staff gear can still be toggled and ignores cast and hook wear with either upgraded part',()=>{
 for(const type of ['rod','reel']){
  const {state,hero}=crew();
  Object.assign(hero.bag,{staffUpper:1,staffLower:1,rodS1:1});
  RPG.command(state,'equip','rodS1');
  RPG.command(state,'staffOn');
  const key=upgrade(state,hero[type],type);
  RPG.command(state,'staffOff');assert.equal(hero.rod,'rodS1');
  RPG.command(state,'staffOn');assert.equal(hero[type],key);
  const fish=RPG.roll(state,'fishing',waters,profiles,()=>.8);
  fish.rodDamage=25;
  RPG.land(state,fish);
  assert.equal(hero.condition.rod,100);assert.equal(hero.condition.reel,100);
 }
});

test('electric set upgrades the selected piece without multiplying the hook miss penalty',()=>{
 for(const type of ['rod','reel']){
  const {state,hero}=crew();
  Object.assign(hero.bag,{electricRod:1,electricReel:1});
  RPG.command(state,'electricOn');
  const before=RPG.fightStats(hero),key=upgrade(state,hero[type],type);
  assert.equal(RPG.isElectric(hero),true);
  near(RPG.rodLimit(hero),type==='rod'?1800:1500);
  near(RPG.stats(hero).hook,type==='rod'?1.61:1.55);
  near(RPG.stats(hero).wind,type==='reel'?1.55:1.45);
  near(RPG.fightStats(hero).hookMiss,before.hookMiss);
  RPG.command(state,'electricOff');assert.equal(hero.rod,null);assert.equal(hero.reel,null);
  RPG.command(state,'electricOn');assert.equal(hero[type],key);
 }
});

test('scholar jig adds 50 MAX, 10% reeling and 20% instant landing while respecting all probability caps',()=>{
 const {state,hero}=crew();
 Object.assign(hero.bag,{[rod]:1,scholarJig:1,rainbowReel:1});
 RPG.command(state,'equip',rod);
 upgrade(state,rod,'rod');
 const wind=RPG.stats(hero).wind,line=RPG.fightStats(hero).line;
 RPG.command(state,'equip','scholarJig');
 near(RPG.stats(hero).wind,wind*1.1);
 near(RPG.fightStats(hero).line,line/1.1);
 near(RPG.powerHookMax(hero).bonus,230);
 near(RPG.fightStats(hero).instantLandChance,.70);
 RPG.command(state,'equip','rainbowReel');
 assert.equal(RPG.fightStats(hero).instantLandChance,.70);
 hero.hero='luffy';
 hero.slots=['lab_knightBelt10','lab_guardianRing60','lab_bladeNecklace',null];
 hero.stats[0]=94;
 for(const [fish,limit] of [[{},.4],[{large:true},.4],[{boss:true},.35],[{boss:true,mega:true},.3],[{boss:true,ultra:true},.25]]){
  hero.slots[3]=fish.boss?'lab_strawHat':'lab_bladeNecklace';
  const max=RPG.powerHookMax(hero,fish);
  assert.equal(max.cap,limit);
  const total=max.base*(100+max.bonus)/100+max.growthBonus;
  if(fish.mega||fish.ultra)assert.ok(total<limit);else assert.ok(total>limit);
  assert.equal(max.chance,Math.min(limit,total));
  const helm=RPG.rollCanalItem('overlordHelm',()=>.999);
  const original=hero.xp;
  Object.assign(hero,{hat:helm,xp:RPG.xpForLevel(188)});
  const withHelm=RPG.powerHookMax(hero,fish);
  assert.equal(withHelm.cap,(limit*100+3)/100);
  assert.equal(withHelm.chance,Math.min(withHelm.cap,withHelm.base*(100+withHelm.bonus)/100+withHelm.growthBonus));
  hero.hat=null;hero.xp=original;
 }
});

test('ancient and special gear scale inherited bonuses without changing charge times or double-counting instant kills',()=>{
 const {hero}=crew();
 for(const id of ['ancientrod0','ancientreel0','deepSeaRod','rainbowReel','afterglowRod']){
  const type=RPG.goods[id].type;
  const bare=RPG.stats(hero);
  const regular={...hero,[type]:id},upgraded={...hero,[type]:'lab_'+id};
  const field=type==='rod'?'hook':'wind';
  near(RPG.stats(upgraded)[field]-bare[field],1.2*(RPG.stats(regular)[field]-bare[field]),id);
  near(RPG.powerHookMax(upgraded).bonus,RPG.powerHookMax(regular).bonus*1.2,id);
  near(RPG.fightStats(upgraded).instantLandChance,RPG.fightStats(regular).instantLandChance*1.2,id);
  if(type==='rod')near(RPG.rodLimit(upgraded),1.2*RPG.rodLimit(regular),id);
  else near(RPG.fightStats(upgraded).reel,1.2*RPG.fightStats(regular).reel,id);
 }
 assert.match(RPG.goods.lab_afterglowRod.effect,/12초/);
 near(RPG.fightStats({...hero,rod:'lab_deepSeaRod',reel:'lab_rainbowReel'}).instantLandChance,.36);
});
