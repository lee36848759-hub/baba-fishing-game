const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const read = file => readFileSync(join(__dirname, '..', file), 'utf8');
const html = read('index.html');
const {RPG,waters,profiles} = runInNewContext(read('rpg/model.js')+'\n'+read('rpg/fish.js')+'\n;({RPG,waters,profiles})');
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-10,a+' != '+b);
function account(id='usopp'){
 const state=RPG.fresh();
 RPG.command(state,'create',id);
 const hero=RPG.current(state);
 hero.xp=RPG.xpForLevel(95);
 return {state,hero};
}

test('each researched accessory has its own description and value without editing other copies',()=>{
 const keys=Object.keys(RPG.goods).filter(id=>RPG.goods[id].type==='acc');
 assert.ok(keys.length>=83);
 for(const id of keys){
  const original=RPG.goods[id],before=JSON.stringify(original);
  const enhanced=RPG.goods['lab_'+id];
  if(original.fixedOptions){assert.equal(enhanced,undefined);continue}
  assert.equal(enhanced.type,'acc');
  assert.equal(enhanced.baseId,id);
  assert.equal(enhanced.level,original.level);
  assert.equal(enhanced.price,original.price);
  assert.equal(enhanced.effect,RPG.accessoryEffect('lab_'+id));
  assert.notEqual(enhanced.effect,original.effect,id);
  assert.doesNotMatch(enhanced.effect,/undefined|NaN/);
  for(const k of ['maxBoost','find'])if(original[k])near(enhanced[k],1.2*original[k]);
  assert.equal(enhanced.stunSeconds,original.stunSeconds);
  assert.equal(JSON.stringify(original),before);
 }
 assert.match(RPG.goods.lab_ambrosia44.effect,/52\.8%/);
 assert.match(RPG.goods.lab_guardianRing47.effect,/56\.4%/);
 assert.match(RPG.goods.lab_knightBelt9.effect,/60% 확률로 9초/);
});

test('a strengthened and a plain singleton cannot be worn at the same time in either order',()=>{
 for(const id of ['ancientRoyalCrown','guardianRing47','knightBelt7','whaleEye','blackKnightSpearTip','keeperFang','keeperScale','ambrosia39','hebeBlessing','heraclesRing']){
  const {state,hero}=account();
  const lab='lab_'+id;
  hero.bag[id]=1; hero.bag[lab]=1;
  RPG.command(state,'equip',id,0);
  assert.throws(()=>RPG.command(state,'equip',lab,1),/캐릭터당 1개/);
  RPG.command(state,'equip',lab,0);
  assert.throws(()=>RPG.command(state,'equip',id,1),/캐릭터당 1개/);
  hero.slots[1]=id;
  RPG.poolInventory(state);
  assert.deepEqual([...hero.slots],[lab,null,null,null]);
  assert.equal(hero.bag[id],1); assert.equal(hero.bag[lab],1);
 }
});

test('stackable bonuses, identity-bound items and rolled seahorse relics modify the actual combat math',()=>{
 const {hero}=account();
 const base=RPG.stats(hero),boss=RPG.bossChance(hero,'scylla'),limit=RPG.rodLimit(hero);
 hero.slots=['a5','lab_a5','lab_a1','lab_whaleEye'];
 near(RPG.stats(hero).hook,base.hook*1.22);
 near(RPG.bossChance(hero,'scylla'),boss*1.36*1.6);
 hero.slots=['lab_strawHat'];
 near(RPG.stats(hero).hook,base.hook);
 near(RPG.bossChance(hero,'scylla'),boss);
 hero.slots=['lab_crewDiary'];
 near(RPG.stats(hero).hook,base.hook*1.06);
 near(RPG.bossChance(hero,'scylla'),boss*1.6);
 hero.slots=['lab_guardianRing47','lab_knightBelt9'];
 assert.equal(RPG.stats(hero).maxHealth,112);
 near(RPG.stats(hero).wind,base.wind*1.24);
 near(RPG.rodLimit(hero),limit*1.24);
 near(RPG.powerHookMax(hero).bonus,56.4+120);
 near(RPG.fightStats(hero).instantLandChance,.12);
 near(RPG.fightStats(hero).beltStunSeconds,9);
 hero.slots=['lab_blackKnightSpearTip','lab_keeperFang'];
 near(RPG.fightStats(hero).instantLandChance,.24);
 near(RPG.fightStats(hero).spearStunChance,.12);
 hero.hero='luffy'; near(RPG.fightStats(hero).instantLandChance,.30);
 near(RPG.fightStats(hero).spearStunChance,.18);
 hero.hero='zoro'; hero.slots=['lab_threeBelt','threeBelt'];
 near(RPG.fightStats(hero).holdStunChance,.44);
 near(RPG.fightStats(hero).holdStunSeconds,5);
 near(RPG.rodLimit(hero),limit*1.22);
});

test('healing improves without changing trigger thresholds, cooldowns or the one-shot rule',()=>{
 const {hero}=account();
 hero.slots=['lab_heraclesRing','lab_ambrosia46','lab_hebeBlessing','lab_biscuitPouch'];
 const gear=RPG.healthEquipment(hero);
 assert.equal(gear.heal10,18);
 assert.equal(gear.heal15,42);
 assert.equal(gear.next10,10);assert.equal(gear.next15,15);
 assert.equal(RPG.stats(hero).maxHealth,124);
 hero.slots=['lab_hebeBlessing','lab_nectar'];
 const kit=RPG.healthEquipment(hero);
 const live={playerMaxHealth:100,playerHealth:88.5,assignedCatch:{healthKit:kit},
   Math:Object.assign(Object.create(Math),{random:()=>.599}),notice(){}};
 const src=html.slice(html.indexOf('const anglerHealthLossMultiplier='),html.indexOf('function tickHealthGear('));
 runInNewContext(src+';spendFightHealth(25)',live);
 assert.equal(live.playerHealth,86);
 assert.equal(kit.nectar,false);
 runInNewContext('spendFightHealth(25)',live);
 assert.equal(live.playerHealth,47.5);
 runInNewContext('spendFightHealth(15)',live);
 near(live.playerHealth,84.4);
 assert.equal(kit.maxReady,true);
});

test('royal crown gates equip at 65 and changes rod limit, reeling, health ticks and the live hook timer',()=>{
 const {state,hero}=account();
 const timer=runInNewContext(html.slice(html.indexOf('function powerCooldown('),html.indexOf('const afterglowRecharge'))+';powerCooldown',{BABA:{hero:()=>hero},RPG});
 const id='ancientRoyalCrown'; hero.bag[id]=1;hero.xp=RPG.xpForLevel(64);
 assert.throws(()=>RPG.command(state,'equip',id,0),/레벨/);
 hero.xp=RPG.xpForLevel(65);hero.slots=[];
 const wind=RPG.stats(hero).wind,limit=RPG.rodLimit(hero);
 assert.equal(timer(),8);
 RPG.command(state,'equip',id,0);
 for(const [crown,nectar,rate] of [[id,'nectar',1],['lab_'+id,'lab_nectar',1.2]]){
   hero.slots=[crown,nectar];hero.shirt=null;
   near(RPG.rodLimit(hero),limit*(1+.1*rate));
   near(RPG.stats(hero).wind,wind*(1+.2*rate));
   assert.equal(timer(),6);hero.shirt='whiteTee';assert.equal(timer(),5);
   const kit=RPG.healthEquipment(hero);
   const fight={playerHealth:20,playerMaxHealth:100,assignedCatch:{healthKit:kit}};
   const tick=runInNewContext(html.slice(html.indexOf('function tickHealthGear('),html.indexOf('function anglerStrength('))+';tickHealthGear',fight);
   tick(9);assert.equal(fight.playerHealth,20);
   tick(1);assert.equal(fight.playerHealth,20+5*rate);
   tick(5);assert.equal(fight.playerHealth,20+15*rate);
   assert.equal(kit.nectar,true);
 }
});

test('book and medicine retain one fifth per trigger and credit whole points on the fifth cycle',()=>{
 const {hero,state}=account('chopper');
 hero.slots=['lab_a6','lab_medicineCase'];
 const xp=hero.xp;
 let restored=0;
 for(let n=0;n<25;n++){
  state.staminaDay='today';state.stamina=10;
  RPG.spendStamina(state,0,'today');
  restored+=state.stamina-9;
  assert.equal(Number.isInteger(state.stamina),true);
  const fish=RPG.roll(state,'fishing',waters,profiles,()=>.8);
  assert.equal(fish.book,1.2);
  RPG.land(state,fish);
  assert.equal(Number.isInteger(hero.xp),true);
 }
 assert.equal(restored,6);
 assert.equal(hero.xp,xp+25+6);
});

test('the actual hook applies upgraded stun chances for the original durations',()=>{
 function hook(slots,draws){
  const {hero}=account('luffy');
  hero.slots=slots;
  const live={
   RPG:{...RPG,hookTier:()=>15},BABA:{hero:()=>hero},Math:Object.assign(Object.create(Math),{random:()=>draws.shift()??.99}),
   document:{body:{setAttribute(){},removeAttribute(){}}},activePlayId:'test',queueCatch(){},missSignal:{},calmMotion:{matches:true},stopKingdomBell(){}, phase:'fight',fishingPaused:false,charge:10,powerCooldown:()=>8,$:()=>({classList:{contains:()=>false}}),
   assignedCatch:{loc:'blackSea',large:true},time:1,fightAge:10,dist:200,hookedDistance:200,energy:100,fishEndurance:1.2,
   playerHealth:100,playerMaxHealth:100,stunEnd:0,fishContact:()=>({x:0,y:0}),splash(){},tone(){},vibrate(){},showMiss(){},notice(){},
   finish:won=>{live.won=won}
  };
  const block=(from,to)=>html.slice(html.indexOf('function '+from+'('),html.indexOf('function '+to+'('));
  runInNewContext(block('stunFish','drawCriticalStamp')+'\n'+html.slice(html.indexOf('let criticalReel=null;'),html.indexOf('function sizeLabel('))+'\nusePower(); if(criticalReel)advanceCriticalReel(5.01);',live);
  return live;
 }
 near(hook(['lab_knightBelt8'],[.99,.599999]).stunEnd,18);
 near(hook(['lab_knightBelt8'],[.99,.60]).stunEnd,0);
 assert.match(RPG.goods.lab_knightBelt8.effect,/60% 확률로 8초/);
 near(hook(['lab_blackKnightSpearTip','knightBelt5'],[.99,.99,.17]).stunEnd,15);
 near(hook(['lab_bladeNecklace'],[.99,.11]).stunEnd,13);
 near(hook(['lab_strawHat'],[.99,.23]).stunEnd,13);
 near(hook(['lab_strawHat'],[.99,.33]).stunEnd,13);
 assert.equal(hook(['lab_guardianRing60'],[.99,.119]).won,true);
 assert.equal(hook(['lab_guardianRing60'],[.99,.12]).won,undefined);
 const spike=hook(['lab_blackKnightSpearTip'],[.99,.17]);
 assert.equal(spike.won,true);assert.match(spike.assignedCatch.instantLandSource,/흑기사/);
});
