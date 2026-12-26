'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {RPG:R,waters,profiles,HarborDuel}=vm.runInNewContext(
 ['model','fish','harbor/species','harbor/duel','poseidon/species','poseidon/chain']
 .map(key=>fs.readFileSync(__dirname+'/../rpg/'+key+'.js','utf8')).join('\n')+';({RPG,waters,profiles,HarborDuel})');
const mirror='queenMirror_13_27',forged='forge7_lab_queenMirror_13_27';
function setup(item=mirror,equipment={}){
 const s=R.fresh();R.command(s,'create','luffy');
 const c=R.current(s);c.xp=R.xpForLevel(200);c.condition={rod:100,reel:100};
 for(const [slot,id] of Object.entries(equipment)){c.bag[id]=1;c[slot]=id}
 c.bag[mirror]=c.bag[forged]=1;
 if(item)R.command(s,'equip',item,0);
 const cast=(loc='fishing',draw=.5)=>s.trips.cast=R.roll(s,loc,waters,profiles,()=>draw,false,()=>.9);
 return {s,c,cast};
}
const near=(value,target)=>assert.ok(Math.abs(value-target)<1e-9,value+' vs '+target);
const hp=c=>[c.condition.rod,c.condition.reel];
test('a stored or unequipped mirror has no effect, equipped copies save three tenths per cast even after forging',()=>{
 for(const item of [null,mirror,forged]){
  const {s,c,cast}=setup(item);
  assert.equal(R.wearMultiplier(c),item ? .7 : 1);
  if(item)assert.equal(R.goods[item].mirrorWearReduction,.3);
  for(let n=0;n<16;n++){
   const f=cast();assert.equal(f.castReelCondition,f.castRodCondition);
   assert.equal(f.castReelCondition,Math.round((100-n*(item ? .7 : 1))*10)/10);
   R.land(s,f);
  }
  assert.deepEqual(hp(c),item?[88.8,88.8]:[84,84]);
 }
 // Exactly 11.2 points should not be rounded up to 11.200000000000003.
 assert.equal(R.repairCost('ancientrod0',88.8),147);
 assert.equal(R.repairCost('blackKnightRod',88.8),294);
});
test('cast fixes normal and champion wear including both hooks and a random rod hit, with one charge on retries',()=>{
 for(const item of [null,mirror,forged]){
  const {s,c,cast}=setup(item,{jig:'lureJig'});
  const f=cast('dreamIsland',.04);
  assert.ok(f.doubleHit&&f.secondFish.champion);
  const extra=R.championWear(f),scale=n=>item?n*7/10:n;
  assert.deepEqual([f.rodDamage,f.reelDamage],[scale(10+extra),scale(extra)]);
  c.slots[0]=item?null:mirror;
  const saved=JSON.parse(JSON.stringify(f));s.trips.cast=saved;
  R.command(s,'fightWear','cast');R.command(s,'fightWear','cast');
  R.land(s,saved);
  assert.deepEqual(hp(c),[11+extra,1+extra].map(n=>Math.round((100-scale(n))*10)/10));
 }
});
test('spare reels receive the saved discount and exhausted copies stop at zero before repair',()=>{
 const {s,c,cast}=setup(mirror,{reel:'rainbowReel'});
 c.condition={rod:.7,reel:1};const f=cast('dreamIsland');
 assert.deepEqual([f.castRodCondition,f.castReelCondition],[.7,1]);
 assert.deepEqual(hp(c),[0,.3]);
 R.command(s,'starter','reel');
 R.command(s,'fightWear','cast');
 assert.equal(c.wornStock.rainbowReel[0],0);assert.equal(c.condition.reel,100);
 R.command(s,'equip','rainbowReel');
 assert.deepEqual(hp(c),[0,0]);assert.throws(()=>cast(),/내구도/);
 c.coins=1e6;
 for(const row of R.repairRows(s))R.command(s,'repair',row.id,row.slot);
 assert.deepEqual(hp(c),[100,100]);assert.equal(R.reelPerformance(c),1);
});
test('the mirror preserves the full recovery on shorts and unlimited staff immunity',()=>{
 const {s,c,cast}=setup(mirror,{pants:'brownShorts'});
 c.condition={rod:45.3,reel:30.2};R.land(s,cast());
 assert.deepEqual(hp(c),[45.6,30.5]);
 const staff=setup(forged,{rod:'forge3_lab_staffUpper',reel:'forge3_staffLower'});
 staff.c.condition={rod:0,reel:0};
 assert.equal(R.reelPerformance(staff.c),1);
 const f=staff.cast('dreamIsland',.04);
 assert.deepEqual([f.rodDamage,f.reelDamage],[0,0]);
 R.land(staff.s,f);assert.deepEqual(hp(staff.c),[0,0]);
});
test('all stages retain the starting reel and the mirror applies once after the harbor cap',()=>{
 for(const point of ['tradeHarbor','poseidonSea']){
  const regular=setup(null),protectedTrip=setup(mirror);
  regular.c.condition.reel=protectedTrip.c.condition.reel=25.4;
  const ref=regular.cast(point),ticket=protectedTrip.cast(point);
  let count=0;
  for(let a=ref,b=ticket;a;a=a.nextFight,b=b.nextFight){
   assert.equal(b.castReelCondition,25.4);assert.equal(b.castRodCondition,100);
   assert.equal(b.reelDamage,a.reelDamage*7/10);assert.equal(b.rodDamage,a.rodDamage*7/10);
   count++;
  }
  assert.equal(count,point==='poseidonSea'?3:1);
  assert.equal(protectedTrip.c.condition.reel,24.7);
  if(point==='tradeHarbor')for(const i of [1,2,3,4])assert.equal(HarborDuel.round(ticket,i).castReelCondition,25.4);
 }
});
test('condition scales the reel contribution at every threshold without touching the rod, character or charms',()=>{
 for(const reel of [null,'rainbowReel','forge7_lab_rainbowReel','electricReel','cursedReel']){
  const {c}=setup(mirror,{rod:reel==='electricReel'?'electricRod':'deepSeaRod',...(reel?{reel}:{})});
  c.stats[1]=10;
  const full=R.fightStats(c),stats=R.stats(c),without={...c,reel:null};
  const baseWind=R.stats(without).wind,baseInstant=R.fightStats(without).instantLandChance;
  const max=R.powerHookMax(c).bonus,baseMax=R.powerHookMax(without).bonus;
  for(const [v,rate] of [[100,1],[50,1],[49.3,.993],[25,.75],[1,.51],[0,.5],[-1,.5]]){
   c.condition.reel=v;
   const f=R.fightStats(c);
   near(R.reelPerformance(c),rate);near(f.reel,full.reel*rate);
   near(R.stats(c).wind,baseWind+(stats.wind-baseWind)*rate);
   near(f.instantLandChance,baseInstant+(full.instantLandChance-baseInstant)*rate);
   near(R.powerHookMax(c).bonus,baseMax+(max-baseMax)*rate);
   assert.equal(R.stats(c).maxHealth,stats.maxHealth);
   assert.equal(R.stats(c).hook,stats.hook);assert.equal(R.rodPerformance(c),1);
  }
  delete c.condition;assert.equal(R.reelPerformance(c),1);
 }
});
test('crystal reel find, encounter and miss bonuses scale but the fixed counter roll remains',()=>{
 const reel='crystalReel_240_55_30_40_40_15';
 const {c}=setup(mirror,{reel});
 assert.ok(R.goods[reel]);
 c.condition.reel=25;
 near(R.treasureFactors(c).kingdomFind,1.27*1.3);
 near(R.bossChance(c,'fishing'),.013);
 assert.equal(R.crystalStats(c).reflectGuard,.65);
 c.xp=0;
 const fish={kg:800,cm:600};
 near(R.fightStats(c,fish).reelMiss-R.fightStats({...c,condition:{}},fish).reelMiss,.075);
});
