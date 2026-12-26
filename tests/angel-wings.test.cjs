'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const {RPG,waters,profiles}=runInNewContext(read('rpg/model.js')+'\n'+read('rpg/fish.js')+'\n;({RPG,waters,profiles})');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' != '+b);
function account(lv=100,hero='nami'){
 const state=RPG.fresh();
 RPG.command(state,'create',hero);
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(lv);
 return {state,c};
}
const choose=(s,wing)=>RPG.command(s,'chooseWing',wing);

function legacyThresholds(){
 const old=[0];
 for(let lv=1;lv<=200;lv++){
  if(lv<=60)old[lv]=Math.ceil((lv-1)**2/3.55);
  else old[lv]=old[lv-1]+(lv<=100?36+3*(lv-61):Math.round(153*1.01**(lv-100)));
 }
 return old;
}
function v2Thresholds(){
 const old=legacyThresholds(),prior=old.slice();
 for(let lv=86;lv<=200;lv++)prior[lv]=prior[lv-1]+Math.round((old[lv]-old[lv-1])*1.3);
 return prior;
}
function v3Thresholds(){
 const old=v2Thresholds(),prior=old.slice();
 for(let lv=91;lv<=200;lv++){
  const step=Math.round((old[lv]-old[lv-1])*1.2);
  prior[lv]=prior[lv-1]+(lv>95?Math.round(step*1.2):step);
 }
 return prior;
}
function v4Thresholds(){
 const old=v3Thresholds(),prior=old.slice();
 for(let lv=91;lv<=200;lv++)prior[lv]=prior[lv-1]+Math.round((old[lv]-old[lv-1])*1.1);
 return prior;
}
function v5Thresholds(){
 const prior=v4Thresholds();
 let price=717;
 for(let lv=91;lv<=200;lv++){
  prior[lv]=prior[lv-1]+(lv<=100?217+50*(lv-91):Math.round(price));
  if(lv>100)price*=1.01;
 }
 return prior;
}
function v6Thresholds(){
 const old=v5Thresholds(),prior=old.slice();
 for(let lv=91;lv<=200;lv++)prior[lv]=prior[lv-1]+Math.floor(((old[lv]-old[lv-1])*7+5)/10);
 return prior;
}
function v7Thresholds(){
 const old=v6Thresholds(),prior=old.slice();
 for(let lv=101;lv<=200;lv++)prior[lv]=prior[lv-1]+Math.floor(((old[lv]-old[lv-1])*9+5)/10);
 return prior;
}
function v8Thresholds(){
 return Object.assign(v7Thresholds(),{9:18,89:3379,90:3535,100:6620,101:7076,102:7536,103:8001});
}
const v5=v5Thresholds(),v6=v6Thresholds(),v8=v8Thresholds();
const previousThresholds=[legacyThresholds,v2Thresholds,v3Thresholds,v4Thresholds,v5Thresholds,v6Thresholds,v7Thresholds,v8Thresholds];
test('every discounted step is positive, nondecreasing and never delays a level',()=>{
 assert.equal(RPG.wingLevel,100);
 assert.equal(RPG.maxLevel,200);
 assert.equal(RPG.xpCurveVersion,9);
 assert.equal(RPG.fresh().xpCurveVersion,9);
 const step=lv=>RPG.xpForLevel(lv+1)-RPG.xpForLevel(lv);
 assert.deepEqual([7,8,9,10,87,88,89,90,91,98,99,100,101,102,103,104,110,150,199].map(step),
  [3,3,4,5,130,131,133,135,160,368,376,377,378,379,380,381,399,594,968]);
 for(let lv=1;lv<=200;lv++){
  const expected=RPG.xpForLevel(lv);
  if(lv<200)assert.ok(Number.isSafeInteger(step(lv))&&step(lv)>0);
  if(lv>1&&lv<200)assert.ok(step(lv)>=step(lv-1),'drop at '+lv);
  assert.ok(expected<=v8[lv]);
  assert.equal(RPG.legacyDisplayXp(expected,8),v8[lv]);
  assert.equal(RPG.level({xp:expected}),lv);
  if(lv>1)assert.equal(RPG.level({xp:expected-1}),lv-1);
 }
 for(const [start,end,pct] of [[1,101,85],[101,200,80]]){
  assert.equal(RPG.xpForLevel(end)-RPG.xpForLevel(start),Math.round((v8[end]-v8[start])*pct/100));
 }
 assert.equal(v6[200],92203);
 assert.equal(RPG.xpForLevel(100),5638);
 assert.equal(RPG.xpForLevel(101),6015);
 assert.equal(RPG.xpForLevel(200),67274);
 assert.equal(RPG.level({xp:1e7}),200);
});

for(const version of [1,2,3,4,5,6,7,8])test('v'+version+' saves keep the full XP total, inactive crew and overflow, exactly once',()=>{
 const old=previousThresholds[version-1]();
 let lv=1;
 for(let xp=0;xp<=old[200]+10;xp++){
  const state={crew:{luffy:{xp},nami:{xp:old[100],wing:'wisdom'}}};
  if(version>1)state.xpCurveVersion=version;
  if(lv<200&&xp>=old[lv+1])lv++;
  RPG.upgradeExperience(state);
  assert.equal(state.xpCurveVersion,9);
  const converted=state.crew.luffy.xp;
  if(version>=5||lv<(version===1?85:90))assert.equal(converted,xp);
  else if(lv===200)assert.equal(converted-v5[200],xp-old[200]);
  else{
   const ratio=(xp-old[lv])/(old[lv+1]-old[lv]);
   assert.ok(Math.abs(converted-v5[lv]-(v5[lv+1]-v5[lv])*ratio)<0.500001);
  }
  const current=RPG.level(state.crew.luffy);
  assert.ok(current>=lv);
  assert.equal(RPG.savedLevel(xp,version),current);
  assert.equal(RPG.savedLevel(converted,9),current);
  const displayed=RPG.legacyDisplayXp(converted,version);
  assert.ok(displayed>=old[current]&&(current===200||displayed<old[current+1]));
  if(version===1)assert.equal(RPG.legacyDisplayXp(converted),displayed);
  assert.equal(state.crew.nami.xp,version>=5?old[100]:v5[100]);
  assert.equal(RPG.activeWing(state.crew.nami),'wisdom');
  RPG.upgradeExperience(state);
  assert.equal(state.crew.luffy.xp,converted);
 }
});

test('retroactive levels add spendable points and unlock wings without resetting allocated stats',()=>{
 const {state,c}=account();
 state.xpCurveVersion=5;
 c.xp=v5[99];c.stats=[51,40,0,7];
 assert.equal(RPG.savedLevel(c.xp,5),104);
 RPG.poolInventory(state);
 assert.equal(RPG.level(c),104);
 assert.deepEqual(c.stats,[51,40,0,7]);
 assert.equal(RPG.level(c)-1-RPG.spentGrowth(c),5);
 choose(state,'wisdom');
 for(let i=0;i<5;i++)RPG.command(state,'stat',null,i%2);
 RPG.poolInventory(state);
 assert.throws(()=>RPG.command(state,'stat',null,3));
 assert.equal(c.xp,v5[99]);
});

test('a v6 account receives the extra levels and points once, including a resting pet and inactive crew',()=>{
 const {state,c}=account();
 RPG.command(state,'create','luffy');
 state.xpCurveVersion=6;
 c.xp=v6[150];
 c.stats=[60,60,0,29];
 const active=RPG.current(state);
 active.xp=v6[199];
 active.pets={owned:{tan:1,kkul:2},active:'tan',food:0,xp:{tan:v6[199],kkul:v6[150]}};
 for(let i=0;i<2;i++){
  RPG.poolInventory(state);
  assert.equal(RPG.level(c),165);
  assert.equal(RPG.level(c)-1-RPG.spentGrowth(c),15);
  assert.equal(RPG.level(active),200);
  assert.equal(active.xp,90859);
  assert.equal(RPG.petLevel(active,'tan'),200);
  assert.equal(RPG.petProgress(active,'kkul').xp,38991);
  assert.equal(RPG.petLevel(active,'kkul'),165);
 }
});

for(const version of [1,2,3,4,5,6,7,8,9])test('the server serves current hero and pet levels to v'+version+' tabs without rewriting saved XP',()=>{
 const source=read('supabase/functions/baba-game-rpg/index.ts');
 const server=runInNewContext(source.slice(0,source.indexOf('import { createClient }'))+'\nRPG');
 const view=runInNewContext(source.slice(source.indexOf('const view=({state,revision,giftOpen})'),source.indexOf('const usedBeforeStamina='))+'\nview',
   {RPG:server,input:{xpCurveVersion:version},day:'test'});
 const prior=version<9?previousThresholds[version-1]():null;
 for(let lv=1;lv<=200;lv++){
  const xp=RPG.xpForLevel(lv);
  assert.equal(server.xpForLevel(lv),xp);
  const state={xpCurveVersion:5,crew:{nami:{xp,pets:{xp:{kkul:xp}}}}};
  server.upgradeExperience(state);
  const displayed=view({state}).rpg.crew.nami;
  assert.equal(displayed.xp,prior?prior[lv]:xp);
  assert.equal(displayed.pets.xp.kkul,displayed.xp);
  assert.equal(state.crew.nami.xp,xp);
  assert.equal(state.crew.nami.pets.xp.kkul,xp);
 }
});

test('a catch unlocks the selection and a character still gains growth points after Lv100',()=>{
 const {state,c}=account(99);
 c.xp=RPG.xpForLevel(100)-1;
 assert.throws(()=>choose(state,'strength'),/100/);
 const roll=()=>RPG.roll(state,'fishing',waters,profiles,()=>.95);
 RPG.land(state,roll());
 assert.equal(RPG.level(c),100);
 assert.equal(RPG.activeWing(c),null);
 choose(state,'strength');
 c.xp=RPG.xpForLevel(101)-1;
 c.stats[0]=99;
 assert.throws(()=>RPG.command(state,'stat',null,3));
 RPG.land(state,roll());
 assert.equal(RPG.level(c),101);
 RPG.command(state,'stat',null,3);
 assert.equal(RPG.spentGrowth(c),100);
 c.xp=RPG.xpForLevel(200)+150;
 c.stats[1]=99;
 assert.equal(RPG.spentGrowth(c),199);
 assert.throws(()=>RPG.command(state,'stat',null,1));
 assert.ok(Object.values(RPG.fightStats(c)).every(x=>typeof x!=='number'||Number.isFinite(x)));
});

test('choice is per hero, permanent and absent from the shared bag, market and upgrades',()=>{
 const {state,c}=account(200);
 assert.deepEqual(Object.keys(RPG.wings),['strike','harmony','strength','wisdom']);
 const before=JSON.stringify(state);
 for(const bad of ['j0','__proto__','constructor','',[],['strike'],{},null,undefined]){
  assert.throws(()=>choose(state,bad));
  assert.equal(JSON.stringify(state),before);
 }
 choose(state,'harmony');
 assert.equal(RPG.activeWing(c),'harmony');
 assert.equal(c.wingChoiceVersion,2);
 assert.equal(RPG.canReselectWing(c),false);
 assert.throws(()=>RPG.command(state,'reselectWing','strike'));
 assert.equal(c.bag.harmony,undefined);
 for(const id of Object.keys(RPG.wings)){
  assert.throws(()=>choose(state,id),/이미/);
  assert.equal(RPG.goods[id],undefined);
  assert.equal(RPG.requestKey(id),null);
  assert.equal(RPG.marketCategory(id),null);
  assert.equal(RPG.requestCatalog().some(o=>o.id===id),false);
  assert.equal(RPG.labTargets(state).some(o=>o.id===id),false);
 }
 for(const op of ['buy','sell','papaBuy','papaSell','unequip','transfer','equip'])
  assert.throws(()=>RPG.command(state,op,'harmony'));
 RPG.command(state,'reset');
 RPG.command(state,'create','sanji');
 const other=RPG.current(state);
 assert.equal(RPG.activeWing(other),null);
 assert.throws(()=>choose(state,'wisdom'),/100/);
 other.xp=RPG.xpForLevel(100);
 choose(state,'wisdom');
 const saved=JSON.parse(JSON.stringify(state));
 RPG.poolInventory(saved);
 assert.equal(RPG.activeWing(RPG.current(saved)),'wisdom');
 RPG.command(saved,'select','nami');
 assert.equal(RPG.activeWing(RPG.current(saved)),'harmony');
 assert.throws(()=>choose(saved,'wisdom'),/이미/);
});

test('legacy wings stay active until a free one-time reselection, independently per hero and across saves',()=>{
 const source=read('supabase/functions/baba-game-rpg/index.ts');
 const server=runInNewContext(source.slice(0,source.indexOf('import { createClient }'))+'\nRPG');
 for(const model of [RPG,server]){
  const {state,c}=account();
  assert.equal(model.canReselectWing(c),false);
  assert.throws(()=>model.command(state,'reselectWing','strength'));
  model.command(state,'chooseWing','wisdom');
  assert.equal(c.wingChoiceVersion,2);
  assert.equal(model.canReselectWing(c),false);
  assert.throws(()=>model.command(state,'reselectWing','strength'));
  // Pre-update saves contain the equipped wing only.
  delete c.wingChoiceVersion;
  c.coins=0;
  model.command(state,'create','sanji');
  const other=model.current(state);
  other.xp=model.xpForLevel(100);
  other.wing='strike';
  delete other.wingChoiceVersion;
  model.command(state,'select','nami');
  model.poolInventory(state);
  assert.equal(model.canReselectWing(c),true);
  assert.equal(model.activeWing(c),'wisdom');
  assert.equal(model.treasureFactors(c).wingFind,1.5);
  assert.throws(()=>model.command(state,'chooseWing','strength'));
  for(const bad of ['wisdom','constructor','__proto__','j0',null,['strength']]){
   assert.throws(()=>model.command(state,'reselectWing',bad));
   assert.equal(model.canReselectWing(c),true);
   assert.equal(c.wing,'wisdom');
  }
  c.xp=model.xpForLevel(99);
  assert.equal(model.canReselectWing(c),false);
  assert.throws(()=>model.command(state,'reselectWing','strength'));
  c.xp=model.xpForLevel(100);
  model.command(state,'reselectWing','strength');
  assert.equal(c.wingChoiceVersion,2);
  assert.equal(c.coins,0);
  assert.equal(model.treasureFactors(c).wingFind,1);
  const saved=JSON.parse(JSON.stringify(state));
  model.poolInventory(saved);
  assert.equal(model.activeWing(model.current(saved)),'strength');
  assert.equal(model.canReselectWing(model.current(saved)),false);
  assert.throws(()=>model.command(saved,'reselectWing','wisdom'));
  assert.throws(()=>model.command(saved,'chooseWing','wisdom'));
  model.command(saved,'select','sanji');
  assert.equal(model.activeWing(model.current(saved)),'strike');
  assert.equal(model.canReselectWing(model.current(saved)),true);
  model.command(saved,'reselectWing','harmony');
  assert.equal(model.activeWing(model.current(saved)),'harmony');
  assert.equal(saved.crew.nami.wing,'strength');
 }
});

test('level adjustment suspends the effect without clearing or replacing the permanent choice',()=>{
 const {state,c}=account(100);
 const old=RPG.stats(c).wind;
 choose(state,'harmony');
 c.xp=RPG.xpForLevel(99);
 RPG.poolInventory(state);
 assert.equal(RPG.activeWing(c),null);
 assert.equal(c.wing,'harmony');
 assert.equal(RPG.stats(c).wind,old);
 c.xp=RPG.xpForLevel(100);
 assert.equal(RPG.activeWing(c),'harmony');
 close(RPG.stats(c).wind,old*1.25);
 assert.throws(()=>choose(state,'strike'),/이미/);
});

test('strike doubles the combined MAX landing rate, capped at 85% for ordinary fish, without creating a MAX roll',()=>{
 const {state,c}=account();
 c.slots[0]='guardianRing30';
 const max=RPG.powerHookMax(c).chance;
 choose(state,'strike');
 assert.equal(RPG.powerHookMax(c).chance,max);
 assert.equal(RPG.fightStats(c).instantLandChance,.2);
 c.jig='scholarJig';
 assert.equal(RPG.fightStats(c).instantLandChance,.6);
 c.slots[1]='keeperFang';
 assert.equal(RPG.fightStats(c).instantLandChance,.8);
 c.rod='deepSeaRod';
 assert.equal(RPG.fightStats(c).instantLandChance,.85);
 c.slots=[];c.jig='j0';c.rod=null;
 assert.equal(RPG.fightStats(c).instantLandChance,0);
});

test('harmony and strength separately multiply reeling or health after gear and regional buffs',()=>{
 const {state,c}=account(100,'usopp');
 const fish={loc:'blackSea',meal:'sashimi'};
 Object.assign(c,{rod:'blackKnightRod',reel:'blackKnightReel',jig:'scholarJig',slots:['knightBelt8','heraclesRing']});
 const before=RPG.stats(c,fish),fight=RPG.fightStats(c,fish);
 choose(state,'harmony');
 // Harmony applies before the high-power reeling adjustment and drag floor.
 const raw=before.wind*1.25;
 close(RPG.stats(c,{...fish,legacyReeling:true}).wind,raw);
 const excess=raw-3,wind=3+1.005*excess/(1.005+excess);
 close(RPG.stats(c,fish).wind,wind);
 close(RPG.fightStats(c,fish).line,fight.line*Math.max(.30,1/wind)*before.wind);
 assert.equal(RPG.stats(c,fish).maxHealth,before.maxHealth);
 const strong=account(100,'usopp');
 Object.assign(strong.c,{rod:c.rod,reel:c.reel,jig:c.jig,slots:c.slots});
 choose(strong.state,'strength');
 const stats=RPG.stats(strong.c,fish);
 assert.equal(stats.maxHealth,Math.round(100*1.2*1.3*1.2*1.25));
 assert.equal(stats.wind,before.wind);
 assert.equal(stats.hook,before.hook);
});

function roll(wing,loc,draws,fallback=.9){
 const {state}=account();
 if(wing)choose(state,wing);
 let i=0;
 const fish=RPG.roll(state,loc,waters,profiles,()=>draws[i++]??fallback,false,()=>.99);
 return {fish,draws:i};
}
test('wisdom boosts ordinary and boss discovery by 50% on their final item rolls',()=>{
 const ordinary=[.99,.5,.5,.5,.5],boss=[0,.5,.5,.5,.5];
 const common=(wing,pick)=>roll(wing,'fishing',[...ordinary,pick]).fish.drop;
 assert.equal(common(null,.001499),'a0');
 assert.equal(common(null,.002249),'a2');
 assert.equal(common('wisdom',.002249),'a0');
 assert.equal(common('wisdom',.002251),'a1');
 const light=(wing,draw)=>roll(wing,'lighthouse',[...boss,draw]).fish.drop;
 assert.equal(light(null,.16499),'afterglowRod');
 assert.notEqual(light(null,.16501),'afterglowRod');
 assert.equal(light('wisdom',.24749),'afterglowRod');
 assert.notEqual(light('wisdom',.24751),'afterglowRod');
 const parts=(wing,draw)=>roll(wing,'egghead',[...ordinary,.9,draw,0]).fish.drop;
 assert.equal(parts(null,.01799),null);
 assert.equal(parts('wisdom',.01799),'rodPart1');
 assert.equal(parts('wisdom',.01801),null);
 const {draws}=roll(null,'blackSea',[0]);
 // After the two relic rolls, cursed gear, Christopher’s ring and the forge stone each draw once.
 // At Lv.90, .11249 misses the base 7.5% but falls within wisdom's 11.25%.
 const relics=[0,...Array(draws-6).fill(.9)];
 const guaranteed=['sapphireGem','sapphireGem','forgeStone'];
 assert.deepEqual([...roll(null,'blackSea',[...relics,.11249,.11249]).fish.kingdomDrops],guaranteed);
 // Isolate each chance so the single boss reward cannot mask a successful roll.
 for(const [draws,id] of [[[.11249,0,.9],'guardianRing30'],[[.9,.11249,0],'knightBelt5']]){
  assert.deepEqual([...roll('wisdom','blackSea',[...relics,...draws]).fish.kingdomDrops],
   ['sapphireGem','sapphireGem',id,'forgeStone']);
 }
 assert.deepEqual([...roll('wisdom','blackSea',[...relics,.11251,.11251]).fish.kingdomDrops],guaranteed);
});

test('wisdom applies to kingdom treasures and dream loot but leaves gems and passes alone',()=>{
 for(const loc of ['kingdom','dreamIsland']){
  const key=loc==='kingdom'?'blackKnightRod':'deepSeaRod';
  for(const [wing,chance] of [[null,.0002475],['wisdom',.00037125]]){
   assert.ok(roll(wing,loc,[.99],chance-1e-10).fish.kingdomDrops.includes(key));
   assert.ok(!roll(wing,loc,[.99],chance+1e-10).fish.kingdomDrops.includes(key));
  }
 }
 for(const wing of [null,'wisdom']){
  for(const [draw,count,pass] of [[.26,3,true],[.3,3,false],[.4,2,false]]){
   const fish=roll(wing,'kingdom',[.99],draw).fish;
   assert.equal(fish.papaPass,pass);
   assert.deepEqual([...fish.kingdomDrops],[...Array(count).fill('emeraldGem'),'forgeStone']);
  }
 }
});
