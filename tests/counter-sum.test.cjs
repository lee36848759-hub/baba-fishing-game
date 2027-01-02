'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
const model=read('rpg/model.js');
const js=['model','crystal/combat','harbor/duel','nasr/combat'].map(f=>read('rpg/'+f+'.js')).join('\n');
const {RPG,CrystalCombat,HarborDuel,NasrCombat}=vm.runInNewContext(js+';({RPG,CrystalCombat,HarborDuel,NasrCombat})');
const boss={loc:'crystalCastle',boss:true};
const draws=(...values)=>()=>{assert.ok(values.length,'unexpected extra draw');return values.shift()};
const last=1-Number.EPSILON;
// Five real items (three distinct accessories), accepted through the actual equip command
// and round tripped via the saved inventory loader. With rodGuard=10, total is exactly 100.
function equip(rodGuard=10,mirror=true){
 const s=RPG.fresh();RPG.command(s,'create','nami');
 const c=RPG.current(s);c.xp=RPG.xpForLevel(200);
 const ids=[...(mirror?['queenMirror_13_27']:[]),'raulRing_15','museNecklace_15',
  'crystalRod_2700_80_180_60_60_'+rodGuard,'crystalReel_290_85_50_60_60_10'];
 ids.forEach((id,i)=>{c.bag[id]=1;RPG.command(s,'equip',id,i%4)});
 const restored=JSON.parse(JSON.stringify(s));RPG.poolInventory(restored);
 const saved=RPG.current(restored);
 for(const id of ids)assert.ok([saved.rod,saved.reel,...saved.slots].includes(id),id);
 return saved;
}
test('100% and >100% legal saved equipment guard every triggered counter across points/pairs',()=>{
 for(const c of [equip(10),equip(11),equip(15)]){
  assert.equal(RPG.crystalStats(c).reflectGuard,1);
  for(const f of [boss,{loc:'crystalGate'},{loc:'crystalGate',doubleHit:true,secondFish:{boss:true}},
    {loc:'homecoming',boss:true,doubleHit:true,secondFish:{boss:true}},
    ...['glacierRoad','witchIsland','tradeHarbor','knightCanal','nasrSea','homecoming'].map(loc=>({loc,boss:true}))]){
   assert.equal(CrystalCombat.counter(f,c,draws(0,last)),'guard');
   assert.equal(CrystalCombat.counter(f,c,draws(.2)),null,'no counter means the original effect stands');
  }
  assert.equal(RPG.counterSummary('crystalCastle',true,c),'카운터 확률 20% · 내 카운터 무효 확률 100% · 실제 반사 확률 0%');
  assert.equal(RPG.counterSummary('crystalGate',false,c),'카운터 확률 10% · 내 카운터 무효 확률 100% · 실제 반사 확률 0%');
 }
 const c=equip();c.reel='forge7_lab_crystalReel_290_85_50_60_60_15';
 assert.equal(RPG.crystalStats(c).reflectGuard,1);
 assert.equal(CrystalCombat.counter(boss,c,draws(.19999,last)),'guard');
});
test('below 100%, no change to additive guard or random boundary; duplicate family counts only once',()=>{
 for(const [c,guard,normal,bossRate] of [[equip(9),.99,.1,.2],[equip(5),.95,.5,1],[equip(10,false),.50,5,10]]){
  assert.equal(RPG.crystalStats(c).reflectGuard,guard);
  assert.equal(CrystalCombat.counter(boss,c,draws(.19,guard-.000001)),'guard');
  assert.equal(CrystalCombat.counter(boss,c,draws(.19,guard)),'reflect');
  for(const [isBoss,base,actual] of [[false,10,normal],[true,20,bossRate]]){
   assert.equal(RPG.counterSummary('crystalGate',isBoss,c),
    '카운터 확률 '+base+'% · 내 카운터 무효 확률 '+Math.round(guard*100)+'% · 실제 반사 확률 '+actual+'%');
  }
 }
 assert.equal(RPG.crystalStats({slots:['raulRing_15','raulRing_15']}).reflectGuard,.15);
});
test('special attacks use the same guard boundary; a successful guard does not use grace, unrelated boss skills unchanged',()=>{
 for(const [c,roll,blocked] of [[equip(),last,true],[equip(9),.99,false]]){
  const ctx={RPG,castAngler:c,time:10,fightAge:4,Math:Object.create(Math),tone(){},vibrate(){},playerHealth:50,playerMaxHealth:100};
  vm.runInNewContext(html.slice(html.indexOf('function nasrGrace('),html.indexOf('function counterSkill(')),ctx);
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
 const ctx={RPG,castAngler:equip(),BABA:{hero:()=>({slots:[]})},time:3,assignedCatch:{...boss},Math:Object.assign(Object.create(Math),{random:draws(0,last,0,last)})};
 vm.runInNewContext(read('rpg/crystal/combat.js')+'\n'+html.slice(html.indexOf('function counterSkill('),html.indexOf('function stunFish(')),ctx);
 for(const effect of ['stun','death']){
  assert.equal(ctx.counterSkill(effect,3),true);
  assert.equal(ctx.assignedCatch.guardedEffect,effect);
  assert.equal(ctx.assignedCatch.chaosUntil,undefined);
 }
 ctx.Math.random=draws(.2);
 assert.equal(ctx.counterSkill('stun',3),false);
 Object.assign(ctx,{castAngler:equip(9),fightAge:4,assignedCatch:{...boss},missSignal:{},stopReelSounds(){},vibrate(){},
  shedStatus:()=>false,nasrGrace:()=>false,finish(win){ctx.won=win}});
 ctx.Math.random=draws(.19,.99,.19,.99);
 assert.equal(ctx.counterSkill('stun',3),true);
 assert.equal(ctx.assignedCatch.chaosUntil,7);
 assert.equal(ctx.counterSkill('death'),true);
 assert.equal(ctx.won,false);
 assert.equal(ctx.resultReason,CrystalCombat.failure);
});
test('ordinary gameplay client and solo server share model, dynamic logbook and gear descriptions',()=>{
 assert.ok(read('supabase/functions/baba-game-rpg/index.ts').includes(model.trim()));
 assert.equal(RPG.counterSummary('glacierRoad',true,{bag:{}}),'카운터 확률 20%');
 const log=read('rpg/gate/logbook.js'),guide=vm.runInNewContext(log.match(/book\.innerHTML=(`[\s\S]*?`);/)[1],{RPG});
 assert.match(guide,/합계는 125%지만 상한인 100%만 적용됩니다/);
 assert.match(guide,/카운터 무효 확률 100%라면 실제 반사 확률은 0%/);
 assert.match(log,/실제 반사 확률 = 상대의 카운터 확률 × \(100% − 내 카운터 무효 확률\)/);
 assert.doesNotMatch(log,/장비마다 독립적으로|55\.63%|77\.81%|chaos!/);
 const c=equip();
 for(const id of [...c.slots.filter(Boolean),c.rod,c.reel,'witchHat','nasrNecklace','serpentBelt_20_15_15_10_2']){
  const item=RPG.goods[id];assert.ok(item.effect.includes('카운터 무효 확률 '+Math.round(100*item.reflectGuard)+'%'),id);
 }
 // Timed contest workers don't use the ordinary counter model; leave their versioned rules in place.
 assert.doesNotMatch(read('rpg/raid/contest-engine.js'),/RPG\.(?:blocksCounter|crystalStats|counterChance)|reflectGuard/);
});
test('10,000 deterministic roll pairs, 100% guard yields zero actual reflection',()=>{
 const c=equip(); const c99=equip(9);
 let reflect=0,reflect99=0;
 for(let i=0;i<10000;i++){
  const x=(i%100)/100,y=(Math.floor(i/100))/100;
  if(CrystalCombat.counter(boss,c,draws(x,y))==='reflect')reflect++;
  if(CrystalCombat.counter(boss,c99,draws(x,y))==='reflect')reflect99++;
 }
 assert.equal(reflect,0);assert.equal(reflect99,20);
});
