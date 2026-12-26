'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
const js=['model','crystal/combat','harbor/duel','nasr/combat'].map(f=>read('rpg/'+f+'.js')).join('\n');
const {RPG,CrystalCombat,HarborDuel,NasrCombat}=vm.runInNewContext(js+';({RPG,CrystalCombat,HarborDuel,NasrCombat})');
const boss={loc:'crystalCastle',boss:true};
const once=value=>{let used=false;return ()=>{assert.ok(!used,'unexpected extra draw');used=true;return value}};
function equip(rodGuard=15){
 const s=RPG.fresh();RPG.command(s,'create','nami');
 const c=RPG.current(s);c.xp=RPG.xpForLevel(200);
 const ids=['queenMirror_13_27','crystalTiara','raulRing','museNecklace_15','crystalRod_2700_80_180_60_60_'+rodGuard];
 ids.forEach((id,i)=>{c.bag[id]=1;RPG.command(s,'equip',id,i%4)});
 const restored=JSON.parse(JSON.stringify(s));RPG.poolInventory(restored);
 return RPG.current(restored);
}

test('50+10+10+15+15 on a saved character prevents every reflected effect, including a pair',()=>{
 const c=equip();
 assert.equal(RPG.crystalStats(c).reflectGuard,1);
 for(const f of [boss,{loc:'crystalGate'},{loc:'crystalGate',doubleHit:true,secondFish:{boss:true}},
   ...['glacierRoad','witchIsland','tradeHarbor','knightCanal','nasrSea','homecoming'].map(loc=>({loc,boss:true}))]){
  assert.equal(CrystalCombat.counter(f,c,once(0)),'guard');
  assert.equal(CrystalCombat.counter(f,c,once(.5)),null,'no counter means the original effect stands');
 }
 assert.equal(RPG.counterSummary('crystalCastle',true,c),'카운터 확률 50% · 내 카운터 무효 확률 100% · 실제 반사 확률 0%');
 c.reel='forge7_lab_crystalReel_290_85_50_60_60_15';
 assert.equal(RPG.crystalStats(c).reflectGuard,1,'extra equipment does not take guard above 100%');
 assert.equal(CrystalCombat.counter(boss,c,once(.49999)),'guard');
});

test('99% is distinct from 100% and bypasses the former 90% limit',()=>{
 const c=equip(14);
 assert.equal(RPG.crystalStats(c).reflectGuard,.99);
 for(const [p,expected] of [[.989999,'guard'],[.99,'reflect'],[.999999,'reflect']]){
  const rolls=[.49,p];
  assert.equal(CrystalCombat.counter(boss,c,()=>rolls.shift()),expected);
  assert.equal(rolls.length,0);
 }
 assert.match(RPG.counterSummary('crystalGate',false,c),/무효 확률 99% · 실제 반사 확률 0\.3%$/);
 assert.match(RPG.counterSummary('crystalGate',true,c),/무효 확률 99% · 실제 반사 확률 0\.5%$/);
});

test('full guard blocks the three special threats without consuming a second roll or the one-use blessing',()=>{
 const c=equip();
 const foe={harborStage:4};
 for(const [rush,roll,name] of [[0,.02,'데스'],[1,.08,'스턴']]){
  const skill=HarborDuel.skill(foe,rush,c,once(roll));
  assert.equal(skill.name,name);assert.equal(skill.blocked,true);
 }
 const octopus={zahhak:true,diveUntil:0};
 assert.equal(NasrCombat.attack(octopus,0,9,30,c,once(.45)),'guard');
 assert.equal(NasrCombat.attack(octopus,1,10,30,c,once(.25)),'bind');
 const serpent={healthKit:{nasrGrace:true}};
 const ctx={RPG,castAngler:c,time:10,Math:{random:once(.01)},tone(){},nasrGrace(){assert.fail('grace consumed')}};
 vm.runInNewContext(html.slice(html.indexOf('function serpentAttack('),html.indexOf('function counterSkill(')),ctx);
 assert.equal(ctx.serpentAttack(serpent,0),false);
 assert.equal(serpent.guardedEffect,'serpentDeath');
 assert.equal(serpent.healthKit.nasrGrace,true);
});

test('guarded stun and death cancel both directions, using the angler who started the fight',()=>{
 const ctx={RPG,castAngler:equip(),BABA:{hero:()=>({slots:[]})},time:3,assignedCatch:{...boss},Math:Object.assign(Object.create(Math),{random:()=>0})};
 vm.runInNewContext(read('rpg/crystal/combat.js')+'\n'+html.slice(html.indexOf('function counterSkill('),html.indexOf('function stunFish(')),ctx);
 for(const effect of ['stun','death']){
  assert.equal(ctx.counterSkill(effect,3),true);
  assert.equal(ctx.assignedCatch.guardedEffect,effect);
  assert.equal(ctx.assignedCatch.chaosUntil,undefined);
 }
 ctx.Math.random=()=>.5;
 assert.equal(ctx.counterSkill('stun',3),false);
});

test('names and calculation stay consistent in the client, game server and Cup',()=>{
 for(const file of ['supabase/functions/baba-game-rpg/index.ts','supabase/functions/baba-contest/rules.generated.ts'])
  assert.ok(read(file).includes(read('rpg/model.js').trim()),file);
 assert.equal(RPG.counterSummary('glacierRoad',true,{bag:{}}),'카운터 확률 50%');
 const log=read('rpg/gate/logbook.js');
 assert.match(log,/실제 반사 확률 = 상대의 카운터 확률 × \(100% − 내 카운터 무효 확률\)/);
 assert.doesNotMatch(log,/장비마다 독립적으로|55\.63%|77\.81%|chaos!/);
 const c=equip();
 for(const id of [...c.slots,c.rod,'witchHat','nasrNecklace','serpentBelt_20_15_15_10_2']){
  const item=RPG.goods[id];
  assert.ok(item.effect.includes('카운터 무효 확률 '+Math.round(100*item.reflectGuard)+'%'),id);
 }
});
