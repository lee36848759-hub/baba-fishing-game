'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
const js=['model','crystal/combat','harbor/duel','nasr/combat'].map(f=>read('rpg/'+f+'.js')).join('\n');
const {RPG,CrystalCombat,HarborDuel,NasrCombat}=vm.runInNewContext(js+';({RPG,CrystalCombat,HarborDuel,NasrCombat})');
const boss={loc:'crystalCastle',boss:true};
const draws=(...values)=>()=>{assert.ok(values.length,'unexpected extra draw');return values.shift()};
function equip(rodGuard=15,museGuard=15){
 const s=RPG.fresh();RPG.command(s,'create','nami');
 const c=RPG.current(s);c.xp=RPG.xpForLevel(200);
 const ids=['queenMirror_13_27','crystalTiara','raulRing','museNecklace_'+museGuard,'crystalRod_2700_80_180_60_60_'+rodGuard];
 ids.forEach((id,i)=>{c.bag[id]=1;RPG.command(s,'equip',id,i%4)});
 const restored=JSON.parse(JSON.stringify(s));RPG.poolInventory(restored);
 return RPG.current(restored);
}

test('saved 100% and 115% totals cap at 90% and a pair still rolls only one counter',()=>{
 const c=equip();
 assert.equal(RPG.crystalStats(c).reflectGuard,.90);
 for(const f of [boss,{loc:'crystalGate'},{loc:'crystalGate',doubleHit:true,secondFish:{boss:true}},
   ...['glacierRoad','witchIsland','tradeHarbor','knightCanal','nasrSea','homecoming'].map(loc=>({loc,boss:true}))]){
  assert.equal(CrystalCombat.counter(f,c,draws(0,.899999)),'guard');
  assert.equal(CrystalCombat.counter(f,c,draws(0,.90)),'reflect');
  assert.equal(CrystalCombat.counter(f,c,draws(.5)),null,'no counter means the original effect stands');
 }
 assert.equal(RPG.counterSummary('crystalCastle',true,c),'카운터 확률 50% · 내 카운터 무효 확률 90% · 실제 반사 확률 5%');
 c.reel='forge7_lab_crystalReel_290_85_50_60_60_15';
 assert.equal(RPG.crystalStats(c).reflectGuard,.90);
 assert.equal(CrystalCombat.counter(boss,c,draws(.49999,.90)),'reflect');
});

test('89%, 90% and 91% totals use the same capped chance for combat and display',()=>{
 for(const [c,guard,normal,bossRate] of [[equip(5,14),.89,3.3,5.5],[equip(5),.90,3,5],[equip(6),.90,3,5]]){
  assert.equal(RPG.crystalStats(c).reflectGuard,guard);
  assert.equal(CrystalCombat.counter(boss,c,draws(.49,guard-.000001)),'guard');
  assert.equal(CrystalCombat.counter(boss,c,draws(.49,guard)),'reflect');
  for(const [isBoss,base,actual] of [[false,30,normal],[true,50,bossRate]]){
   assert.equal(RPG.counterSummary('crystalGate',isBoss,c),
    '카운터 확률 '+base+'% · 내 카운터 무효 확률 '+guard*100+'% · 실제 반사 확률 '+actual+'%');
  }
 }
});

test('special attacks share the 90% boundary and only an unblocked death consumes grace',()=>{
 const c=equip();
 const ctx={RPG,castAngler:c,time:10,fightAge:4,Math:Object.create(Math),tone(){},vibrate(){},playerHealth:50,playerMaxHealth:100};
 vm.runInNewContext(html.slice(html.indexOf('function nasrGrace('),html.indexOf('function counterSkill(')),ctx);
 for(const [roll,blocked] of [[.899999,true],[.90,false]]){
  const foe={harborStage:4};
  for(const [rush,attack,name] of [[0,.02,'데스'],[1,.08,'스턴']]){
   const skill=HarborDuel.skill(foe,rush,c,draws(attack,roll));
   assert.equal(skill.name,name);assert.equal(skill.blocked,blocked);
   assert.equal(HarborDuel.skill(foe,rush,c,draws()),null);
  }
  const octopus={zahhak:true,diveUntil:0};
  assert.equal(NasrCombat.attack(octopus,0,9,30,c,draws(.45,roll)),blocked?'guard':'sink');
  assert.equal(NasrCombat.attack(octopus,1,10,30,c,draws(.25)),'bind');
  const serpent={healthKit:{nasrGrace:true}};
  ctx.playerHealth=50;ctx.Math.random=draws(.01,roll);
  assert.equal(ctx.serpentAttack(serpent,0),false);
  assert.equal(serpent.guardedEffect,blocked?'serpentDeath':undefined);
  assert.equal(serpent.healthKit.nasrGrace,blocked);
  assert.equal(ctx.playerHealth,blocked?50:80);
 }
});

test('guarded stun and death cancel both directions, using the angler who started the fight',()=>{
 const ctx={RPG,castAngler:equip(),BABA:{hero:()=>({slots:[]})},time:3,assignedCatch:{...boss},Math:Object.assign(Object.create(Math),{random:draws(0,.899999,0,.899999)})};
 vm.runInNewContext(read('rpg/crystal/combat.js')+'\n'+html.slice(html.indexOf('function counterSkill('),html.indexOf('function stunFish(')),ctx);
 for(const effect of ['stun','death']){
  assert.equal(ctx.counterSkill(effect,3),true);
  assert.equal(ctx.assignedCatch.guardedEffect,effect);
  assert.equal(ctx.assignedCatch.chaosUntil,undefined);
 }
 ctx.Math.random=draws(.5);
 assert.equal(ctx.counterSkill('stun',3),false);
 Object.assign(ctx,{fightAge:4,assignedCatch:{...boss},missSignal:{},stopReelSounds(){},vibrate(){},
  shedStatus:()=>false,nasrGrace:()=>false,finish(win){ctx.won=win}});
 ctx.Math.random=draws(.49,.90,.49,.90);
 assert.equal(ctx.counterSkill('stun',3),true);
 assert.equal(ctx.assignedCatch.chaosUntil,7);
 assert.equal(ctx.counterSkill('death'),true);
 assert.equal(ctx.won,false);
 assert.equal(ctx.resultReason,CrystalCombat.failure);
});

test('names and calculation stay consistent in the client, game server and Cup',()=>{
 for(const file of ['supabase/functions/baba-game-rpg/index.ts','supabase/functions/baba-contest/rules.generated.ts'])
  assert.ok(read(file).includes(read('rpg/model.js').trim()),file);
 assert.equal(RPG.counterSummary('glacierRoad',true,{bag:{}}),'카운터 확률 50%');
 const log=read('rpg/gate/logbook.js');
 const guide=vm.runInNewContext(log.match(/book\.innerHTML=(`[\s\S]*?`);/)[1],{RPG});
 assert.match(guide,/합계는 125%지만 상한인 90%만 적용됩니다/);
 assert.match(guide,/카운터 무효 확률이 90%라면 실제 반사 확률은 5%/);
 assert.match(log,/실제 반사 확률 = 상대의 카운터 확률 × \(100% − 내 카운터 무효 확률\)/);
 assert.doesNotMatch(log,/장비마다 독립적으로|55\.63%|77\.81%|chaos!/);
 const c=equip();
 for(const id of [...c.slots,c.rod,'witchHat','nasrNecklace','serpentBelt_20_15_15_10_2']){
  const item=RPG.goods[id];
  assert.ok(item.effect.includes('카운터 무효 확률 '+Math.round(100*item.reflectGuard)+'%'),id);
 }
});
