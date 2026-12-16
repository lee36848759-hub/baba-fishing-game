const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const html=read('index.html');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' != '+b);

function account(level=90){
 const state=RPG.fresh();
 RPG.command(state,'create','usopp');
 const hero=RPG.current(state);
 hero.xp=RPG.xpForLevel(level);
 return {state,hero};
}

test('each seahorse relic roll is a distinct treasure, exact trade request, and sellable spare',()=>{
 const catalog=RPG.requestCatalog();
 const {state,hero}=account();
 for(const [kind,min,max] of [['guardianRing',30,60],['knightBelt',5,10]]){
  for(let n=min;n<=max;n++){
   const id=kind+n,item=RPG.goods[id];
   if(kind==='guardianRing')assert.equal(item.name,'흑기사의 수호반지 (MAX +'+n+'%)');
   assert.equal(item.type,'acc');assert.equal(item.level,80);
   assert.ok(RPG.newsItem(id));assert.ok(!RPG.soldInShop(item));
   assert.equal(RPG.marketCategory(id),'acc');
   assert.equal(RPG.requestKey(id),id);
   assert.equal(catalog.find(row=>row.id===id).description,item.effect);
   assert.ok(item.effect.includes(kind==='guardianRing'?'MAX 확률 +'+n+'%':'MAX 적중 시 50% 확률로 '+n+'초 스턴'));
   hero.bag[id]=2;
   RPG.command(state,'equip',id,0);
   assert.equal(RPG.requestStock(state,id)[0].qty,1);
   const coins=hero.coins;
   RPG.command(state,'papaSell',id,1);
   assert.equal(hero.coins,coins+RPG.salePrice(item));assert.equal(hero.slots[0],id);
   assert.throws(()=>RPG.command(state,'papaSell',id,1));
  }
  for(const invalid of [kind,kind+(min-1),kind+(max+1)])assert.equal(RPG.requestKey(invalid),null);
 }
});

test('level 80, one slot per type, different rolls replace in place, surplus stock survives reload',()=>{
 const {state,hero}=account(79);
 Object.assign(hero.bag,{guardianRing30:2,guardianRing60:1,knightBelt5:1,knightBelt10:1});
 const bag=JSON.stringify(hero.bag);
 for(const id of ['guardianRing30','knightBelt5'])assert.throws(()=>RPG.command(state,'equip',id,0),/레벨/);
 hero.xp=RPG.xpForLevel(80);
 RPG.command(state,'equip','guardianRing30',0);
 RPG.command(state,'equip','knightBelt5',1);
 for(const id of ['guardianRing30','guardianRing60','knightBelt10'])assert.throws(()=>RPG.command(state,'equip',id,2),/캐릭터당 1개/);
 RPG.command(state,'equip','guardianRing60',0);
 RPG.command(state,'equip','knightBelt10',1);
 assert.deepEqual(Array.from(hero.slots),['guardianRing60','knightBelt10',null,null]);
 hero.slots=['guardianRing30','knightBelt5','knightBelt10','guardianRing60'];
 RPG.poolInventory(state);
 assert.deepEqual(Array.from(hero.slots),[null,null,'knightBelt10','guardianRing60']);
 hero.xp=RPG.xpForLevel(79);
 RPG.poolInventory(state);
 assert.ok(hero.slots.every(id=>!id));assert.equal(JSON.stringify(hero.bag),bag);
});

test('the Black Knight set boosts hooking, reeling and HP only in the abyss, including actual fight math',()=>{
 const {hero}=account();
 const sea={loc:'blackSea'},road={loc:'blackRoad'};
 for(const gear of [{},{rod:'blackKnightRod'},{reel:'blackKnightReel'}]){
  const partial={...hero,...gear};
  assert.equal(RPG.blackSeaSet(partial),false);
  assert.deepEqual(RPG.stats(partial,sea),RPG.stats(partial,road));
 }
 Object.assign(hero,{rod:'blackKnightRod',reel:'blackKnightReel'});
 assert.equal(RPG.blackSeaSet(hero),true);
 const base=RPG.stats(hero),boosted=RPG.stats(hero,sea);
 assert.deepEqual(RPG.stats(hero,road),base);
 near(boosted.hook,base.hook*1.3);near(boosted.wind,base.wind*1.3);
 assert.equal(boosted.maxHealth,130);
 const a=RPG.fightStats(hero,road),b=RPG.fightStats(hero,sea);
 near(b.hookMin,a.hookMin*1.3);near(b.hookMax,a.hookMax*1.3);near(b.line,a.line/1.3);
 assert.equal(RPG.powerHookMax(hero,sea).bonus,100);
 assert.equal(RPG.stats(hero,{...sea,meal:'sashimi'}).maxHealth,156);
});

test('the ring and belt combine with the MAX pool and the belt changes the actual overload limit',()=>{
 const {hero}=account();
 hero.rod='blackKnightRod';
 const base=RPG.stats(hero),line=RPG.fightStats(hero).line;
 assert.equal(RPG.rushOutcome(hero,'검은 해마',2500,false,()=>.5).overload,true);
 hero.slots=['guardianRing50','knightBelt9',null,null];
 const both=RPG.stats(hero),fight=RPG.fightStats(hero);
 assert.equal(both.maxHealth,110);
 near(both.wind,base.wind*1.2);near(fight.line,line/1.2);
 assert.equal(RPG.rodLimit(hero),2376);
 assert.equal(RPG.rushOutcome(hero,'검은 해마',2500,false,()=>.5).overload,false);
 assert.equal(RPG.powerHookMax(hero).chance,250/1600);
 assert.equal(fight.guardianRing,true);assert.equal(fight.instantLandChance,.10);
 assert.equal(fight.beltStunSeconds,9);assert.equal(fight.beltStunChance,.5);
 assert.equal(RPG.fightStats(account().hero).beltStunChance,0);
 hero.slots[2]='keeperFang';hero.slots[3]='blackKnightSpearTip';
 assert.equal(RPG.fightStats(hero).instantLandChance,.30);
});

// Evaluate the same MAX action used by the game, with controlled rolls.
function power({tier=15,seconds=8,draws=[.99,.99],rod=null,distance=200}={}){
 const {hero}=account();hero.slots=['guardianRing45','knightBelt'+seconds];hero.rod=rod;
 const live={
  RPG:{...RPG,hookTier:()=>tier},BABA:{hero:()=>hero},Math:Object.assign(Object.create(Math),{random:()=>draws.shift()??.99}),
  document:{body:{setAttribute(){},removeAttribute(){}}},activePlayId:'test',queueCatch(){},missSignal:{},calmMotion:{matches:true},stopKingdomBell(){}, phase:'fight',fishingPaused:false,charge:10,powerCooldown:()=>8,$:()=>({classList:{contains:()=>false}}),
  assignedCatch:{loc:'blackSea',large:true},time:1,fightAge:10,dist:distance,hookedDistance:200,energy:100,fishEndurance:1.2,
  playerHealth:100,playerMaxHealth:100,stunEnd:0,fishContact:()=>({x:0,y:0}),splash(){},tone(){},vibrate(){},showMiss(){},notice(){},
  finish:won=>{live.won=won}
 };
 const block=(from,to)=>html.slice(html.indexOf('function '+from+'('),html.indexOf('function '+to+'('));
 vm.runInNewContext(block('stunFish','drawCriticalStamp')+'\n'+html.slice(html.indexOf('let criticalReel=null;'),html.indexOf('function sizeLabel('))+'\nusePower(); if(criticalReel)advanceCriticalReel(5.01);',live);
 return live;
}

test('only MAX hits trigger instant landing first, otherwise the longer stun wins',()=>{
 const success=power({draws:[.99,.09999]});
 assert.equal(success.won,true);assert.equal(success.stunEnd,0);
 assert.equal(success.assignedCatch.instantLandSource,'흑기사의 수호반지');
 for(let seconds=5;seconds<=10;seconds++){
  const hit=power({seconds,draws:[.99,.10,.499999]});
  assert.equal(hit.won,undefined);assert.equal(hit.stunEnd,10+seconds);
  assert.equal(power({seconds,draws:[.99,.10,.5,.99]}).stunEnd,0);
 }
 assert.equal(power({seconds:5,rod:'royalrodv2_2200_55_100_50_10',draws:[.99,.99,0]}).stunEnd,20);
 const shortRod='royalrodv2_1800_35_30_30_5';
 assert.equal(power({seconds:10,rod:shortRod,draws:[.99,.99,0,0]}).stunEnd,20);
 assert.equal(power({seconds:10,rod:shortRod,draws:[.99,.99,0,.5]}).stunEnd,15);
 assert.equal(power({seconds:8,draws:[.99,.10,.5,0]}).stunEnd,13);
 for(const settings of [{tier:14,draws:[.99,.99,0]},{distance:2,draws:[.99,.99,0]},{draws:[0]}]){
  const miss=power(settings);assert.equal(miss.won,undefined);assert.equal(miss.stunEnd,0);
 }
});
