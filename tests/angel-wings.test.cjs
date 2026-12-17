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
const previousThresholds=[legacyThresholds,v2Thresholds,v3Thresholds,v4Thresholds];
test('90→91 starts at 217, steps rise by 50 through 100→101 and by 1% thereafter',()=>{
 assert.equal(RPG.wingLevel,100);
 assert.equal(RPG.maxLevel,200);
 assert.equal(RPG.xpCurveVersion,5);
 assert.equal(RPG.fresh().xpCurveVersion,5);
 const old=v4Thresholds();
 const step=lv=>RPG.xpForLevel(lv+1)-RPG.xpForLevel(lv);
 assert.deepEqual([89,90,91,95,99,100,101,102,110,150,199].map(step),
  [160,217,267,467,667,717,724,731,792,1179,1920]);
 let expected=0,price=717;
 for(let lv=1;lv<=200;lv++){
  if(lv<=90)expected=old[lv];
  else if(lv<=100)expected+=217+50*(lv-91);
  else{expected+=Math.round(price);price*=1.01}
  assert.equal(RPG.xpForLevel(lv),expected);
  assert.equal(RPG.level({xp:expected}),lv);
  if(lv>1)assert.equal(RPG.level({xp:expected-1}),lv-1);
 }
 assert.equal(RPG.xpForLevel(100)-RPG.xpForLevel(90),4420);
 assert.equal(RPG.xpForLevel(200)-RPG.xpForLevel(90),126655);
 assert.equal(RPG.level({xp:1e7}),200);
});

for(const version of [1,2,3,4])test('v'+version+' saves retain every level, relative progress, inactive crew and cap overflow exactly once',()=>{
 const old=previousThresholds[version-1]();
 let lv=1;
 for(let xp=0;xp<=old[200]+10;xp++){
  const state={crew:{luffy:{xp},nami:{xp:old[100],wing:'wisdom'}}};
  if(version>1)state.xpCurveVersion=version;
  if(lv<200 && xp>=old[lv+1])lv++;
  assert.equal(RPG.savedLevel(xp,version),lv);
  RPG.upgradeExperience(state);
  assert.equal(state.xpCurveVersion,5);
  const converted=state.crew.luffy.xp;
  assert.equal(RPG.savedLevel(converted,state.xpCurveVersion),lv);
  const displayed=RPG.legacyDisplayXp(converted,version);
  assert.equal(RPG.savedLevel(displayed,version),lv);
  assert.equal(displayed,xp);
  if(version===1)assert.equal(RPG.legacyDisplayXp(converted),xp);
  if(lv<(version===1?85:90))assert.equal(converted,xp);
  else if(lv===200)assert.equal(converted-RPG.xpForLevel(200),xp-old[200]);
  else{
   const ratio=(xp-old[lv])/(old[lv+1]-old[lv]);
   const step=RPG.xpForLevel(lv+1)-RPG.xpForLevel(lv);
   assert.ok(Math.abs(converted-RPG.xpForLevel(lv)-step*ratio)<0.500001);
  }
  assert.equal(RPG.activeWing(state.crew.nami),'wisdom');
  RPG.upgradeExperience(state);
  assert.equal(state.crew.luffy.xp,converted);
 }
});

for(const version of [2,3,4])test('the server uses the same thresholds and serves v'+version+' tabs XP in their own units',()=>{
 const source=read('supabase/functions/baba-game-rpg/index.ts');
 const server=runInNewContext(source.slice(0,source.indexOf('import { createClient }'))+'\nRPG');
 const view=runInNewContext(source.slice(source.indexOf('const view=({state,revision,giftOpen})'),source.indexOf('const usedBeforeStamina='))+'\nview',
   {RPG:server,input:{xpCurveVersion:version},day:'test'});
 const prior=previousThresholds[version-1]();
 for(let lv=1;lv<=200;lv++){
  assert.equal(server.xpForLevel(lv),RPG.xpForLevel(lv));
  const state={xpCurveVersion:version,crew:{nami:{xp:prior[lv]}}};
  server.upgradeExperience(state);
  assert.equal(view({state}).rpg.crew.nami.xp,prior[lv]);
  assert.equal(state.crew.nami.xp,RPG.xpForLevel(lv));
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

test('strike doubles the combined MAX landing rate, capped at 100%, without creating a MAX roll',()=>{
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
 assert.equal(RPG.fightStats(c).instantLandChance,1);
 c.slots=[];c.jig='j0';c.rod=null;
 assert.equal(RPG.fightStats(c).instantLandChance,0);
});

test('harmony and strength separately multiply reeling or health after gear and regional buffs',()=>{
 const {state,c}=account(100,'usopp');
 const fish={loc:'blackSea',meal:'sashimi'};
 Object.assign(c,{rod:'blackKnightRod',reel:'blackKnightReel',jig:'scholarJig',slots:['knightBelt8','heraclesRing']});
 const before=RPG.stats(c,fish),fight=RPG.fightStats(c,fish);
 choose(state,'harmony');
 close(RPG.stats(c,fish).wind,before.wind*1.25);
 close(RPG.fightStats(c,fish).line,fight.line/1.25);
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
test('wisdom boosts ordinary and boss discovery by 50% while preserving final acceptance',()=>{
 const ordinary=[.99,.5,.5,.5,.5],boss=[0,.5,.5,.5,.5];
 const common=(wing,pick,accept)=>roll(wing,'fishing',[...ordinary,pick,.9],accept).fish.drop;
 assert.equal(common(null,.00299,.49),'a2');
 assert.equal(common('wisdom',.00299,.49),'a0');
 assert.equal(common('wisdom',.00299,.50),null);
 assert.notEqual(common('wisdom',.003,.49),'a0');
 const light=(wing,draw)=>roll(wing,'lighthouse',[...boss,.9,.9,draw],.49).fish.drop;
 assert.equal(light(null,.1499),null);
 assert.equal(light('wisdom',.1499),'afterglowRod');
 assert.equal(light('wisdom',.1501),null);
 const parts=(wing,draw)=>roll(wing,'egghead',[...ordinary,.9,.9,.9,draw,0],.49).fish.drop;
 assert.equal(parts(null,.01799),null);
 assert.equal(parts('wisdom',.01799),'rodPart1');
 assert.equal(parts('wisdom',.01801),null);
 const {draws}=roll(null,'blackSea',[0]);
 // After the two relic rolls, cursed gear, Christopher’s ring and the forge stone each draw once.
 // At Lv.90, .03749 misses the base 2.5% but falls within wisdom's 3.75%.
 const relics=[0,...Array(draws-6).fill(.9)];
 assert.deepEqual([...roll(null,'blackSea',[...relics,.03749,.03749]).fish.kingdomDrops],[]);
 assert.deepEqual([...roll('wisdom','blackSea',[...relics,.03749,0,.03749,0]).fish.kingdomDrops],['guardianRing30','knightBelt5']);
 assert.deepEqual([...roll('wisdom','blackSea',[...relics,.03751,.03751]).fish.kingdomDrops],[]);
});

test('wisdom applies to kingdom treasures and dream loot but leaves gems and passes alone',()=>{
 for(const loc of ['kingdom','dreamIsland']){
  const before=roll(null,loc,[.99],.0004).fish;
  const after=roll('wisdom',loc,[.99],.0004).fish;
  const key=loc==='kingdom'?'blackKnightRod':'deepSeaRod';
  assert.ok(!before.kingdomDrops.includes(key));
  assert.ok(after.kingdomDrops.includes(key));
  assert.ok(!roll('wisdom',loc,[.99],.0005).fish.kingdomDrops.includes(key));
 }
 for(const wing of [null,'wisdom']){
  const fish=roll(wing,'kingdom',[.99],.3).fish;
  assert.equal(fish.papaPass,false);
  assert.deepEqual([...fish.kingdomDrops],[]);
 }
});
