'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const RPG=vm.runInNewContext(read('rpg/model.js')+'\n;RPG');
const loc='scientistIsland',boss='포식왕 모비돈';
const {waters,profiles}=vm.runInNewContext(read('rpg/fish.js')+'\n'+read('rpg/scientist/species.js')+'\n;({waters,profiles})');
const recipe={machineHeart:1,tranium:50,tungstenGem:30,diamondGem:20};
const fixed=n=>()=>n;

function setup(lv=160){
 const s=RPG.fresh();
 RPG.command(s,'create','luffy');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(lv);
 const cast=(draw=.5,grade=.5,forced=null)=>RPG.roll(s,loc,waters,profiles,fixed(draw),false,fixed(grade),forced);
 const craft=(draw=.5)=>RPG.command(s,'scientistCraft','mobidonReel',null,fixed(draw));
 return {s,c,cast,craft};
}

test('all 60 ordinary species and Mobidon can each be landed and recorded',()=>{
 const {s,c}=setup();
 assert.equal(waters[loc][0],boss);
 assert.equal(waters[loc].length,61);
 assert.equal(new Set(waters[loc]).size,61);
 for(const [i,name] of waters[loc].entries()){
  c.condition={rod:100,reel:100};
  // Ordinary species use the second draw, after the natural boss check.
  const draws=i?[.5,(i-.5)/60]:[0,.5];
  const f=RPG.roll(s,loc,waters,profiles,()=>draws.shift()??.5);
  assert.equal(f.name,name);
  assert.equal(f.boss,i===0);
  assert.ok(f.cm>0&&f.kg>0&&f.price>0);
  RPG.land(s,f);
  assert.equal(c.seen[loc+'/'+name],true);
 }
 assert.equal(c.count,61);
});

test('Lv.160 unlocks ordinary fishing and solo Mobidon without another island gate',()=>{
 const {s,c,cast}=setup(159);
 assert.throws(()=>cast(),/Lv\.160/);
 assert.throws(()=>cast(.5,.5,boss),/Lv\.160/);
 c.xp=RPG.xpForLevel(160);
 assert.equal(RPG.crystalGateLock(s,loc),'');
 assert.match(RPG.crystalGateLock(s,'crystalCastle'),/유리 고래/);
 assert.throws(()=>cast(.5,.5,waters[loc][1]),/보스/);
 assert.equal(c.condition?.rod??100,100);
 assert.equal(RPG.bossChance(c,loc),.01);
 c.jig='lureJig';
 for(const f of [cast(.00999,.999),cast(.5,.5,boss)]){
  assert.equal(f.name,boss);
  assert.ok(f.boss&&f.ultra&&!f.mega&&!f.champion&&!f.doubleHit&&!f.overload);
  assert.equal(f.secondBurstDuration,3);
  assert.equal(RPG.catchXp(f),10);
 }
 assert.equal(cast(.01).boss,false);
});

test('both ordinary hooks are Mega or the regular 1.5% Ultra, with shared wear, journal and XP',()=>{
 const {s,c,cast}=setup();
 for(const [grade,ultra] of [[0,false],[.05999,false],[.06,true],[.07499,true],[.075,false],[.999,false]]){
  const f=cast(.5,grade);
  assert.equal(!!f.ultra,ultra);
  assert.equal(!!f.mega,!ultra);
  assert.equal(f.boss,false);
  assert.ok(!f.kingdomDrops?.includes('machineHeart'));
 }
 c.jig='lureJig';
 const hp=c.condition.rod,xp=c.xp;
 const f=cast(.05);
 assert.ok(f.doubleHit);
 for(const item of RPG.landedFish(f)){
  assert.ok(!item.boss&&item.mega&&!item.champion&&item.price>0);
  assert.ok(!item.kingdomDrops?.includes('machineHeart'));
 }
 assert.equal(f.reelDamage,RPG.championWear(f));
 assert.ok(f.reelDamage>0);
 RPG.land(s,f);
 assert.equal(c.condition.rod,hp-1-f.rodDamage);
 assert.equal(c.condition.reel,hp-1-f.reelDamage);
 assert.equal(c.count,2);
 assert.equal(c.fish.length,2);
 assert.equal(c.xp-xp,10);
 for(const item of RPG.landedFish(f))assert.equal(c.seen[loc+'/'+item.name],true);
});

test('the doubled heart rate caps at one guaranteed heart on the ticket, paid only on landing',()=>{
 assert.equal(RPG.machineHeartChance,1);
 for(const draw of [.799999,.80,1-Number.EPSILON]){
  const {s,c,cast}=setup();
  c.reel=RPG.rollEpic('mobidonReel',fixed(.999));
  c.bag[c.reel]=1;
  const f=cast(draw,.5,boss);
  assert.equal((f.kingdomDrops||[]).filter(id=>id==='machineHeart').length,1);
  assert.ok(f.kingdomDrops.includes('forgeStone'));
  assert.equal(c.bag.machineHeart,undefined);
  RPG.land(s,JSON.parse(JSON.stringify(f)));
  assert.equal(c.bag.machineHeart,1);
  assert.equal(c.bag.forgeStone,1);
  assert.equal(c.seen[loc+'/'+boss],true);
  assert.ok(c.fish[0].ultra&&c.fish[0].boss);
 }
});

test('machine heart is admin-grantable and bound, with no shop or market path',()=>{
 const {s,c}=setup();
 const id='machineHeart';
 c.bag[id]=1;
 assert.equal(RPG.grantItemKey(id),id);
 assert.equal(RPG.grantItemKey(id,1),null);
 assert.equal(RPG.marketCategory(id),null);
 assert.equal(RPG.requestKey(id),null);
 assert.equal(RPG.requestCatalog().some(entry=>entry.id===id),false);
 for(const op of ['buy','sell','papaBuy','papaSell','buyGem','sellGem'])assert.throws(()=>RPG.command(s,op,id));
 assert.equal(c.bag[id],1);
});

test('scientist crafting validates the level, family, cost and all parts before consuming anything',()=>{
 const {s,c,craft}=setup(159);
 assert.deepEqual({...RPG.mobidonRecipe},recipe);
 assert.equal(RPG.mobidonCraftCost,200000);
 Object.assign(c.bag,recipe);
 c.coins=200000;
 assert.throws(()=>craft(),/Lv\.160/);
 c.xp=RPG.xpForLevel(160);
 assert.throws(()=>RPG.command(s,'scientistCraft','crystalReel'));
 s.crystalCastleUnlocked=true;
 assert.throws(()=>RPG.command(s,'crystalCraft','mobidonReel'));
 assert.throws(()=>RPG.command(s,'forgeLab','mobidonReel'));
 for(const id of Object.keys(recipe)){
  c.bag[id]--;
  const before=JSON.stringify(c.bag);
  assert.throws(()=>craft());
  assert.equal(JSON.stringify(c.bag),before);
  assert.equal(c.coins,200000);
  c.bag[id]++;
 }
 c.coins--;
 assert.throws(()=>craft(),/200,000/);
 c.coins++;
 const key=craft();
 assert.equal(key,'mobidonReel_285_75_40_40_50');
 assert.equal(c.coins,0);
 for(const id of Object.keys(recipe))assert.equal(c.bag[id],0);
 assert.equal(c.bag[key],1);
});

test('grade-specific requests preserve five rolls, with no sixth counter option',()=>{
 const {s,c}=setup();
 const catalog=RPG.requestCatalog();
 for(const [draw,grade] of [[0,'C'],[.5,'B'],[.7,'A'],[.999,'S']]){
  const key=RPG.rollEpic('mobidonReel',fixed(draw)),g=RPG.goods[key];
  assert.equal(g.grade,grade);
  assert.equal(g.level,160);
  assert.equal(g.type,'reel');
  assert.ok(g.epic&&g.buybackOnly&&!g.reflectGuard);
  assert.ok(g.effect.includes(RPG.mobidonEffect));
  assert.equal(RPG.goods[key+'_15'],undefined);
  const request='want_mobidonReel_'+grade;
  assert.equal(RPG.marketCategory(key),'gear');
  assert.equal(RPG.marketCategory(request),'gear');
  assert.equal(RPG.requestKey(key),request);
  assert.ok(catalog.some(entry=>entry.id===request));
  c.bag[key]=1;
  assert.equal(RPG.requestStock(s,request)[0].id,key);
 }
 assert.equal(RPG.rollEpic('mobidonReel',fixed(0)),'mobidonReel_260_60_30_30_40');
 assert.equal(RPG.rollEpic('mobidonReel',fixed(.999)),'mobidonReel_310_90_50_50_60');
 assert.equal(RPG.goods.mobidonReel_311_90_50_50_60,undefined);
 assert.equal(RPG.goods.mobidonRod_310_90_50_50_60,undefined);
});

test('forge and lab enhance the rolled stats while keeping the grade and heartbeat effect',()=>{
 const {s,c}=setup(159);
 const key=RPG.rollEpic('mobidonReel',fixed(.5));
 c.bag[key]=1;c.bag.forgeStone=1;c.coins=60000;
 assert.equal(RPG.isMobidonReel(c),false);
 assert.throws(()=>RPG.command(s,'equip',key));
 c.xp=RPG.xpForLevel(160);
 RPG.command(s,'equip',key);
 assert.ok(RPG.isMobidonReel(c));
 const forge=RPG.command(s,'forge',key,'reel',fixed(0));
 assert.equal(forge.outcome,'success');
 const enhanced=RPG.command(s,'enhanceLab',forge.newId,'reel');
 assert.equal(c.reel,enhanced);
 assert.ok(RPG.isMobidonReel(c));
 const item=RPG.goods[enhanced];
 assert.ok(item.value>RPG.goods[key].value*1.2);
 assert.equal(item.grade,RPG.goods[key].grade);
 assert.ok(item.effect.includes(RPG.mobidonEffect));
 assert.equal(item.reflectGuard,undefined);
 assert.equal(RPG.requestKey(enhanced),enhanced);
});
