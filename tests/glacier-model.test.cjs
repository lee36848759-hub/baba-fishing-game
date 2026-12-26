'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const {RPG,waters,profiles}=vm.runInNewContext(
 ['rpg/model.js','rpg/fish.js','rpg/glacier/species.js'].map(read).join('\n')+'\n;({RPG,waters,profiles})');
const loc='glacierRoad',pool=waters[loc];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);
const draws=(...values)=>()=>values.shift()??.5;
function setup(level=123){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 const cast=(rand=()=>.5,boss,grade=()=>.5)=>RPG.roll(state,loc,waters,profiles,rand,false,grade,boss);
 return {state,c,cast};
}
test('Lv.123 is sufficient without castle flags; Lv.122 cannot enter or force a boss',()=>{
 const early=setup(122);
 early.state.crystalGateUnlocked=early.state.crystalCastleUnlocked=true;
 for(const name of [undefined,...pool.slice(0,2)])assert.throws(()=>early.cast(undefined,name),/123/);
 const {state,cast}=setup();
 assert.equal(RPG.crystalGateLock(state,loc),'');
 assert.match(RPG.crystalGateLock(state,'crystalCastle'),/유리 고래/);
 assert.throws(()=>cast(undefined,pool[2]),/보스/);
 assert.equal(cast().loc,loc);
});
test('all 50 ordinary catches are guaranteed champions even on Mega or Ultra draws',()=>{
 assert.equal(pool.length,52);assert.equal(new Set(pool).size,52);
 for(const [i,name] of pool.slice(2).entries()){
  const {cast}=setup();
  const f=cast(draws(.01,(i+.5)/50),undefined,()=>i%2?.0601:0);
  assert.equal(f.name,name);assert.ok(f.cm>0&&f.kg>0&&f.glacierPeak>0);
  assert.ok(f.champion&&!f.boss&&!f.ultra&&!f.mega&&!f.overload&&!f.needsDrag);
  assert.equal(f.rushPower,1.4);assert.equal(RPG.catchXp(f),2);
 }
 const {cast,c}=setup();c.jig='lureJig';
 let n=0;
 const forcedDouble=cast(()=>++n===1?.8:0);
 assert.ok(forcedDouble.doubleHit&&forcedDouble.secondFish.champion&&!forcedDouble.secondFish.boss);
});
test('two equally likely Ultra bosses have distinct attacks and separate material and treasure rolls',()=>{
 const {cast}=setup();
 assert.equal(cast(draws(.009,.5,.4999)).name,'흰긴수염고래');
 assert.equal(cast(draws(.009,.5,.5)).name,'범고래');
 for(const [name,part,acc,power,seconds] of [
  ['범고래','whaleLeather','orcaTooth',1.6,10],
  ['흰긴수염고래','whaleBaleen','whaleWing',1.5,14]
 ]){
  for(const boost of [1,9,15,30]){
   const cutoff=.006*Math.min(15,boost);
   const roll=x=>[...RPG.rollGlacierDrops({boss:true,name},boost,()=>x)];
   assert.deepEqual(roll(cutoff),[part]);
   assert.deepEqual(roll(cutoff-1e-8),[part,acc]);
  }
  for(const r of [0,.99999]){
   const {state,c,cast}=setup();
   c.jig='lureJig';
   const f=cast(()=>r,name,()=>r);
   assert.ok(f.boss&&f.ultra&&!f.mega&&!f.doubleHit&&!f.overload&&!f.needsDrag);
   assert.equal(f.megaPressure,1);assert.equal(f.rushPower,power);
   assert.ok(f.glacierPeak>0);near(f.burstDuration,seconds+2*r);
   assert.equal(f.secondBurstDuration,3);
   assert.equal(RPG.catchXp(f),10);
   const xp=c.xp;
   RPG.land(state,f);
   assert.equal(c.xp-xp,10);assert.equal(c.bag[part],1);
   assert.equal(c.bag[acc]||0,r===0?1:0);assert.ok(c.seen[loc+'/'+name]);
  }
 }
});
test('artisan validates level, materials, item and safe quantities before spending',()=>{
 const {state,c}=setup(122);
 const craft=id=>RPG.command(state,'glacierCraft',id);
 Object.assign(c.bag,{whaleBaleen:1,whaleLeather:1});
 assert.throws(()=>craft('snowHat'),/123/);
 c.xp=RPG.xpForLevel(123);
 for(const bad of ['orcaTooth','captainHat','__proto__',null])assert.throws(()=>craft(bad));
 for(const key of RPG.glacierMaterials){
  assert.throws(()=>RPG.command(state,'sell',key));assert.throws(()=>RPG.command(state,'buy',key));
  c.bag[key]=0;
  const before=JSON.stringify(c.bag);
  assert.throws(()=>craft('snowHat'),/고래가죽/);
  assert.equal(JSON.stringify(c.bag),before);
  c.bag[key]=1;
 }
 c.bag.snowHat=Number.MAX_SAFE_INTEGER;
 assert.throws(()=>craft('snowHat'),/수량/);
 assert.equal(c.bag.whaleBaleen,1);assert.equal(c.bag.whaleLeather,1);
});
test('four crafted garments and set bonuses work on other fishing points too',()=>{
 const {state,c}=setup();
 Object.assign(c.bag,{whaleBaleen:4,whaleLeather:4});
 const base=RPG.stats(c),fight=RPG.fightStats(c),limit=RPG.rodLimit(c);
 for(const [i,key] of RPG.glacierRecipes.entries()){
  assert.equal(RPG.command(state,'glacierCraft',key),key);
  assert.equal(c.bag.whaleBaleen,3-i);assert.equal(c.bag.whaleLeather,3-i);
  assert.equal(RPG.goods[key].level,123);assert.equal(RPG.soldInShop(RPG.goods[key]),false);
  RPG.command(state,'equip',key);
  assert.equal(RPG.snowCount(c),i+1);
  assert.equal(!!RPG.healthEquipment(c).snowSaver,i>=1);
  assert.equal(RPG.powerHookMax(c).bonus,i>=2?50:0);
  assert.equal(RPG.powerHookCooldown(c),i===3?7:8);
 }
 assert.equal(RPG.healthEquipment(c).heal10,12);assert.ok(RPG.healthEquipment(c).snowRecovery);
 const equipped=RPG.stats(c),combat=RPG.fightStats(c);
 near(equipped.hook,base.hook+.15);near(equipped.wind,base.wind*1.15);
 assert.equal(equipped.maxHealth,Math.round(base.maxHealth*1.2));
 near(combat.reelMiss,fight.reelMiss*.8);near(combat.dragDistance,.75);near(RPG.rodLimit(c),limit*1.25);
 near(RPG.treasureFactors(c).bootFind,1.5);near(RPG.bossChance(c,'rocks'),.015);
 RPG.command(state,'unequip','snowPants');
 assert.equal(RPG.snowCount(c),3);assert.equal(RPG.powerHookCooldown(c),8);
 c.xp=RPG.xpForLevel(122);RPG.poolInventory(state);
 assert.equal(RPG.snowCount(c),0);assert.throws(()=>RPG.command(state,'equip','snowBoots'));
});
test('unique accessories stack with each other; frost scales the final capped MAX chance once',()=>{
 const {state,c}=setup();
 Object.assign(c.bag,{orcaTooth:2,whaleWing:1,forge7_whaleWing:1});
 RPG.command(state,'equip','orcaTooth',0);
 RPG.command(state,'equip','whaleWing',1);
 assert.throws(()=>RPG.command(state,'equip','orcaTooth',2));
 assert.throws(()=>RPG.command(state,'equip','forge7_whaleWing',2));
 const f=RPG.fightStats(c);
 near(f.keeperMaxRecovery,1.35);near(f.reel,1.2);near(f.rushTension,.8);
 near(RPG.powerHookMax(c,{ultra:true}).chance,.045);
 c.slots=['forge7_orcaTooth','forge7_whaleWing','soulNecklace',null];
 near(RPG.fightStats(c).keeperMaxRecovery,1.525);
 near(RPG.fightStats(c).reel,1.3);near(RPG.fightStats(c).rushTension,.7);
 c.rod=RPG.rollEpic('crystalRod',()=>.999);c.reel=RPG.rollEpic('crystalReel',()=>.999);
 c.slots[3]='forge7_knightBelt10';c.jig='scholarJig';
 const chance=RPG.powerHookMax(c,{boss:true,ultra:true,soulBoost:true},17).chance;
 for(const scale of [0,.2,1]){
  const tier=delta=>{
   const draws=[0,7/15+delta];
   return RPG.hookTier(c,true,()=>draws.shift(),true,false,true,null,undefined,undefined,true,scale);
  };
  assert.equal(tier(-1e-8),15);assert.notEqual(tier(1e-8),15);
 }
 assert.equal(chance,.25);
 const tier=(scale,roll)=>RPG.hookTier(c,true,()=>roll,true,false,true,null,17,undefined,true,scale);
 assert.equal(tier(1,.9999),15);
 assert.ok(tier(.2,1-chance*.2-.00001)<15);assert.equal(tier(.2,1-chance*.2+.00001),15);
 assert.ok(tier(0,.999999)<15);
});
test('a natural glacier boss always spawns alone, including with a lure and discovery gear',()=>{
 const {cast,c}=setup();
 c.jig='lureJig';c.slots[0]='whaleEye';
 c.seen[loc+'/범고래']=true;
 const counts={'범고래':0,'흰긴수염고래':0};
 // Sweep the entire conditional draw. All later RNG calls are zero,
 // guaranteeing a double if the solo exception regresses.
 for(let i=0;i<200;i++){
  const sequence=[0,.3,(i+.5)/200];
  c.condition={rod:100,reel:100};
  const f=cast(()=>sequence.shift()??0);
  assert.ok(f.boss&&f.ultra&&!f.doubleHit&&!f.secondFish&&!f.nextFight);
  assert.equal(RPG.landedFish(f).length,1);
  const isOrca=f.name==='범고래';
  assert.ok(f.kingdomDrops.includes(isOrca?'whaleLeather':'whaleBaleen'));
  assert.ok(!f.kingdomDrops.includes(isOrca?'whaleBaleen':'whaleLeather'));
  counts[f.name]++;
 }
 assert.deepEqual(counts,{'범고래':100,'흰긴수염고래':100});
});
