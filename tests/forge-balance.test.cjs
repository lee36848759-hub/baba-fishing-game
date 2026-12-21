'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
class FixedDate extends Date {static now(){return Date.UTC(2026,11,15,8);}}
const {RPG,waters,profiles}=runInNewContext(
 read('rpg/model.js')+'\n'+read('rpg/fish.js')+'\n;({RPG,waters,profiles})',{Date:FixedDate});
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);
const stages=[0,1,2,3,4,5,6,7];
const options=(id,level=7,research=false)=>(level?'forge'+level+'_':'')+(research?'lab_':'')+id;
const fusionRod='fusionRod_2400_70_150_60_60';
const fusionReel='fusionReel_250_70_50_60_60';
const large={boss:true,kg:500,cm:340};
function crew(heroName){
 const state=RPG.fresh();
 RPG.command(state,'create',heroName);
 const hero=RPG.current(state);
 hero.xp=RPG.xpForLevel(100);
 return {state,hero};
}

test('stacked medicine, belts, and hats respect their battle caps at every forge level',()=>{
 for(const research of [false,true]){
  const {hero:chopper}=crew('chopper'),{hero:zoro}=crew('zoro'),{hero:luffy}=crew('luffy');
  let previous={miss:1,hold:0,hook:0};
  for(const stage of stages){
   chopper.slots=Array(4).fill(options('medicineCase',stage,research));
   zoro.slots=Array(4).fill(options('threeBelt',stage,research));
   luffy.slots=Array(4).fill(options('strawHat',stage,research));
   const medicine=RPG.fightStats(chopper,large),belt=RPG.fightStats(zoro,large),hat=RPG.fightStats(luffy,large);
   assert.ok(medicine.reelMiss>=.01&&medicine.reelMiss<=previous.miss);
   assert.ok(belt.holdStunChance<=.9&&belt.holdStunChance>=previous.hold);
   assert.ok(hat.powerHookStunChance<=.95&&hat.powerHookStunChance>=previous.hook);
   assert.equal(belt.holdStunSeconds,5);
   assert.equal(hat.powerStunSeconds,3);
   previous={miss:medicine.reelMiss,hold:belt.holdStunChance,hook:hat.powerHookStunChance};
  }
  assert.equal(previous.hold,.9);
  assert.equal(previous.hook,.95);
 }
 const {hero}=crew('chopper');
 hero.reel=options(fusionReel,7,true);
 hero.stats[1]=99;
 hero.slots=Array(4).fill(options('medicineCase'));
 assert.equal(RPG.fightStats(hero).reelMiss,.01);
});

test('only the active strike wing can turn stacked MAX landing effects into a certainty',()=>{
 const {hero}=crew('nami');
 hero.rod=options(fusionRod);
 hero.reel=options('rainbowReel');
 hero.jig='scholarJig';
 assert.equal(RPG.fightStats(hero).instantLandChance,.85);
 hero.wing='harmony';
 assert.equal(RPG.fightStats(hero).instantLandChance,.85);
 hero.wing='strike';
 assert.equal(RPG.fightStats(hero).instantLandChance,1);
 hero.xp=RPG.xpForLevel(99);
 assert.equal(RPG.fightStats(hero).instantLandChance,.85);
});

test('the strongest charged afterglow is capped only when both bonuses activate',()=>{
 for(const research of [false,true])for(const stage of stages){
  const rate=RPG.labRate(options('afterglowRod',stage,research));
  const {doubleChance,doubleRecovery,chargedRecovery,combinedRecovery}=RPG.afterglowBonuses(rate);
  near(doubleChance,.5*rate);
  near(doubleRecovery,1+.5*rate);
  near(chargedRecovery,1+.3*rate);
  near(combinedRecovery,Math.min(doubleRecovery*chargedRecovery,2.4));
 }
});

test('upgrades cap recovery, endurance and eclipse reduction relative to the equipped research build',()=>{
 const {hero}=crew('usopp');
 const gear=['knightBelt10','ancientRoyalCrown','eclipseRing','predatorNecklace'];
 const recovery=(c,energy,fish=large)=>RPG.stats(c,fish,energy).wind*RPG.fightStats(c,fish,false,energy).reel;
 const legacy={...large,legacyReeling:true};
 for(const research of [false,true]){
  const original={...hero,rod:options(fusionRod,0,research),reel:options(fusionReel,0,research),
    slots:gear.map(id=>options(id,0,research))};
  let previous=original;
  for(const stage of stages){
   const upgraded={...hero,rod:options(fusionRod,stage,research),reel:options(fusionReel,stage,research),
    slots:gear.map(id=>options(id,stage,research))};
   for(const energy of [100,30]){
    assert.ok(recovery(upgraded,energy)<=recovery(original,energy)*1.8+1e-9);
    if(stage>0)assert.ok(recovery(upgraded,energy)>recovery(previous,energy));
    // +7 reaches the original forge cap before the new reeling curve is applied.
    if(stage===7)near(recovery(upgraded,energy,legacy),recovery(original,energy,legacy)*1.8);
   }
   assert.ok(RPG.rodLimit(upgraded)<=RPG.rodLimit(original)*1.6+1e-9);
   if(stage===7)near(RPG.rodLimit(upgraded),RPG.rodLimit(original)*1.6);
   const eclipse=Math.min(.3*RPG.labRate(upgraded.slots[2]),.45);
   near(RPG.fightStats({...upgraded,pants:'poseidonPants'}).dragDistance,(1-eclipse)*.8);
   previous=upgraded;
  }
 }
});

test('forging preserves the research baseline and caps added periodic healing independently of emergency recovery',()=>{
 const {hero}=crew('sanji');
 const gear=['biscuitPouch','heraclesRing','ancientRoyalCrown','hebeBlessing'];
 const periodic=kit=>kit.heal10/10+kit.heal15/15;
 for(const shirt of [null,'blackHoodie'])for(const research of [false,true]){
  const stock={...hero,shirt,slots:gear.map(id=>options(id,0,research))};
  const forged={...stock,slots:gear.map(id=>options(id,7,research))};
  const original=RPG.healthEquipment(stock),upgraded=RPG.healthEquipment(forged);
  const cap=Math.max(4,periodic(original));
  near(periodic(upgraded),cap);
  near(upgraded.hebeChance,research?.7:.6);
  near(upgraded.hebeHeal,research?70:60);
  assert.equal(upgraded.hebeAttemptsLeft,2);
 }
});

test('medicine refunds at most four after five paid casts and specialty bread does not advance the counter',()=>{
 const {state,hero}=crew('chopper');
 hero.slots=Array(4).fill(options('medicineCase',7,true));
 state.staminaDay='test';state.stamina=10;
 for(let i=0;i<4;i++)RPG.spendStamina(state,0,'test');
 assert.equal(state.stamina,6);assert.equal(hero.medicineTrips,4);
 hero.selectedBread='power';hero.bread={power:1};
 RPG.spendStamina(state,0,'test');
 assert.equal(state.stamina,6);assert.equal(hero.medicineTrips,4);
 hero.selectedBread='plain';
 RPG.spendStamina(state,0,'test');
 assert.equal(state.stamina,9);assert.equal(hero.medicineTrips,0);
});

test('the random boss cap leaves forced routes and fixed encounters intact',()=>{
 const {hero}=crew('robin');
 hero.reel=options(fusionReel,7,true);
 hero.slots=['keeperFang','whaleEye','ancientBook','ancientBook'].map(id=>options(id,7,true));
 hero.jig='jBoss';
 assert.equal(RPG.bossChance(hero,'scylla'),.15);
 assert.equal(RPG.bossChance(hero,'blackRoad'),1);
 assert.equal(RPG.bossChance(hero,'descendantsSea'),0);
 assert.equal(RPG.bossChance(hero,'darkSea'),0);
 assert.equal(RPG.bossChance(hero,'poseidonSea'),0);
});

test('gear sale and immediate metal coin caps stack separately from level, clothing and daily rotations',()=>{
 const loc=RPG.bungmanLocation()==='fishing'?'rocks':'fishing';
 function landing(slots,pants){
  const {state,hero}=crew('sanji');
  hero.slots=slots;hero.pants=pants;
  return RPG.roll(state,loc,waters,profiles,()=>.8);
 }
 const base=landing([]);
 const sale=landing(['a4','a4','chefKnife','chefKnife'].map(id=>options(id,7,true)));
 assert.ok(Math.abs(sale.price-base.price*2)<=1);
 const metal=landing(Array(4).fill(options('metalNecklace',7,true)),'blackShorts');
 assert.equal(metal.price,base.price);
 assert.equal(metal.coinBonus,Math.floor(base.price*.25)+Math.floor(base.price*.1));
});
