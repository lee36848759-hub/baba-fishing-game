'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const files=['model','fish','dark/species','dark/engine','poseidon/species','poseidon/chain','port/shops'];
const {RPG:R,waters,profiles,DarkTrial:T,PoseidonChain:P,forgeItemStats}=runInNewContext(
 files.map(path=>read('rpg/'+path+'.js')).join('\n')+'\n;({RPG,waters,profiles,DarkTrial,PoseidonChain,forgeItemStats})');
const ids=['cursedRod','cursedReel','cursedRing'];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
function hero(level=10){
 const state=R.fresh();
 R.command(state,'create','usopp');
 const c=R.current(state);
 c.xp=R.xpForLevel(level);
 for(const id of ids)c.bag[id]=2;
 return {state,c};
}
test('cursed treasures use Lv10 gates, admin grants, artwork, trading and 30k buyback',()=>{
 const {state,c}=hero(9);
 const html=read('index.html');
 const choices=runInNewContext(html.slice(html.indexOf('function grantItemChoices('),html.indexOf('function filterGrantItems('))+";grantItemChoices('저주받은')",{RPG:R});
 assert.deepEqual(Array.from(choices.values()).flat().map(row=>row[0]).sort(),[...ids].sort());
 for(const id of ids){
  const g=R.goods[id];
  const art=readFileSync(join(__dirname,'..','rpg/treasures/'+id+'.webp'));
  assert.equal(art.toString('ascii',0,4),'RIFF');
  assert.equal(art.toString('ascii',8,16),'WEBPVP8X');
  assert.ok(art[20]&0x10,id+' must have a transparent background');
  assert.ok(R.newsItem(id)&&R.canAnnounceItem(id)&&!R.soldInShop(g));
  assert.equal(g.level,10);
  assert.equal(R.requestKey(id),id);
  assert.equal(R.salePrice(g),30000);
  assert.throws(()=>R.command(state,'equip',id,0),/레벨/);
 }
 c.xp=R.xpForLevel(10);
 for(const id of ids)R.command(state,'equip',id,0);
 R.command(state,'equip','cursedRing',1);
 assert.throws(()=>R.command(state,'equip','cursedRing',2),/수량|착용 중인 캐릭터/);
 c.xp=R.xpForLevel(9);
 R.poolInventory(state);
 assert.ok(!c.rod&&!c.reel&&c.slots.every(id=>!id));
 for(const id of ids)assert.equal(c.bag[id],2);
});
test('locker and dark sea rewards reference the same cursed artwork',()=>{
 for(const file of ['index.html','rpg/dark/play.js']){
  const src=read(file);
  assert.ok(src.split('\n').some(line=>line.includes('RPG.cursedGear')&&line.includes("'rpg/treasures/'+id+'.webp'")),file);
 }
});
test('each piece deducts ten percent once, without reducing the other stats',()=>{
 const {state,c}=hero();
 const original=R.stats(c),fish={kg:30,cm:85},bare=R.fightStats(c,fish);
 assert.equal(original.maxHealth,100);
 R.command(state,'equip',ids[0]);
 assert.equal(R.rodLimit(c),1000);
 assert.equal(R.stats(c).maxHealth,90);
 near(R.stats(c).hook-original.hook,.30);
 assert.equal(R.powerHookMax(c).bonus,30);
 near(R.treasureFactors(c).kingdomFind,1.1);
 R.command(state,'equip',ids[1]);
 assert.equal(R.stats(c).maxHealth,80);
 assert.equal(R.stats(c).wind,original.wind);
 near(R.fightStats(c,fish).reel/bare.reel,150/180);
 near(bare.reelMiss-R.fightStats(c,fish).reelMiss,.15);
 near(R.treasureFactors(c).kingdomFind,1.1*1.1);
 R.command(state,'equip',ids[2],0);
 assert.equal(R.stats(c).maxHealth,70);
 assert.equal(R.powerHookMax(c).bonus,60);
 near(R.powerHookMax(c).chance,.1);
 near(R.treasureFactors(c).kingdomFind,1.1*1.1*1.3);
 for(const id of ids){
  const g=R.goods[id];
  assert.match(g.effect,/최대 체력 −10%/);
  if(g.type==='acc')R.command(state,'clear',null,0);else R.command(state,'unequip',id);
 }
 assert.equal(R.stats(c).maxHealth,100);
});
test('forge and lab enhance only positive bonuses, with the penalty shown in the preview',()=>{
 const {c}=hero(100);
 for(const prefix of ['','forge4_','lab_','forge7_lab_']){
  const [rod,reel,ring]=ids.map(id=>prefix+id);
  Object.assign(c,{rod,reel,slots:[ring]});
  assert.equal(R.stats(c).maxHealth,70);
  for(const id of [rod,reel,ring]){
   const g=R.goods[id];
   assert.equal(R.salePrice(g),30000);
   assert.match(g.effect,/최대 체력 −10%/);
   assert.equal(Object.fromEntries(forgeItemStats(id))['최대 체력'],'−10%');
   near(g.find,R.goods[R.baseId(id)].find*R.labRate(id));
  }
  near(R.rodLimit(c),1000*R.labRate(rod));
  near(R.powerHookMax(c).bonus,30*R.labRate(rod)+30*R.labRate(ring));
 }
});
test('per-piece weights start at the rocks and respect the selected point and discovery bonuses',()=>{
 const rate=R.cursedRate;
 assert.equal(rate,.00045);
 for(const loc of Object.keys(waters)){
  assert.equal(R.cursedPoint(loc),loc!=='fishing',loc);
  if(loc==='fishing'){
   assert.equal(R.rollCursedGear(loc,15,()=>0),undefined);
   continue;
  }
  const scale=loc==='dreamIsland'?2.2:['kingdom','lighthouse','sunkenGate','blackSea','descendantsSea'].includes(loc)?1.1:1;
  for(const bonus of [1,2,18]){
   const chance=rate*Math.min(15,bonus)*scale;
   for(const [i,id] of ids.entries()){
    const end=chance*(i+1);
    assert.equal(R.rollCursedGear(loc,bonus,()=>end-1e-10),id);
    assert.equal(R.rollCursedGear(loc,bonus,()=>end+1e-10),ids[i+1]);
    for(const [native,multiplier] of [['rocks',3],['ghostIsland',6]]){
     assert.equal(R.rollCursedGear(loc,bonus,()=>end*multiplier-1e-10,native,true),id);
     assert.equal(R.rollCursedGear(loc,bonus,()=>end*multiplier+1e-10,native,true),ids[i+1]);
    }
   }
  }
 }
});
test('a boss pays one piece of equipment while ordinary stages keep their independent bonuses',()=>{
 for(const loc of ['fishing','rocks','deep','windmill','mystery','blackRoad','poseidonSea']){
  const {state,c}=hero(100);state.blackRoadUnlocked=true;
  const first=R.roll(state,loc,waters,profiles,()=>0,false,()=>.99);
  assert.equal(c.bag.cursedRod,2);
  const cloned=JSON.parse(JSON.stringify(first));
  if(loc==='poseidonSea'){
   state.trips.root=cloned;
   for(let i=1;i<=3;i++){
    const receipt=P.land(state,i===1?'root':'play'+i,()=> 'play'+(i+1));
    assert.deepEqual([...receipt.kingdomDrops],['cursedRod','christopherRing']);
    if(i>1)assert.equal(receipt.poseidonPlayId,'root');
    assert.equal(c.bag.cursedRod,2+i);
   }
  }else{
   const boss=loc!=='blackRoad';
   assert.equal(cloned.boss,boss);
   // All draws win. At equal rare priority the zero tie-break picks the
   // first candidate. Fishing is below the level gate for cursed gear.
   const rare=loc==='fishing'?'christopherRing':'cursedRod';
   assert.equal(cloned.drop,boss?null:'a0');
   assert.deepEqual(cloned.kingdomDrops,boss?[rare,'forgeStone']:['cursedRod','christopherRing','forgeStone']);
   R.land(state,cloned);
   assert.equal(c.bag.cursedRod,loc==='fishing'?2:3);
   assert.equal(c.bag.christopherRing||0,loc==='fishing'||loc==='blackRoad'?1:0);
   assert.equal(c.bag.forgeStone,1);
   if(loc==='blackRoad'){
    assert.ok(cloned.nextFight.boss);
    assert.equal(cloned.nextFight.drop,null);
    assert.deepEqual(cloned.nextFight.kingdomDrops,['cursedRod','forgeStone']);
    R.land(state,cloned.nextFight);
    assert.equal(c.bag.cursedRod,4);
    assert.equal(c.bag.christopherRing,1);
    assert.equal(c.bag.forgeStone,2);
   }
  }
 }
 const {state,c}=hero(100);
 Object.assign(c,{rod:ids[0],reel:ids[1],slots:[ids[2]]});
 const trial=T.entry(c,()=>.5,{});
 near(trial.dark.find,1.1*1.1*1.3);
 near(trial.dark.cursedFind,trial.dark.find);
});
test('the deployed server bundle embeds the client model and special encounter rules',()=>{
 const bundle=read('supabase/functions/baba-game-rpg/index.ts');
 for(const path of ['model','dark/engine','poseidon/chain'])assert.ok(bundle.includes(read('rpg/'+path+'.js').trim()),path);
});

test('stacked rings add their bonuses and health penalties across a reload, sale and removal',()=>{
 const {state,c}=hero();
 c.bag.cursedRing=4;
 for(let i=1;i<=4;i++){
  R.command(state,'equip','cursedRing',i-1);
  assert.equal(R.powerHookMax(c).bonus,i*30);
  near(R.treasureFactors(c).kingdomFind,1+i*.3);
  assert.equal(R.stats(c).maxHealth,100-i*10);
  near(T.entry(c,()=>.5,{}).dark.find,1+i*.3);
 }
 assert.match(R.accessoryEffect('cursedRing',4),/MAX 확률 [+]120%.*보물 발견 [+]120%.*체력 −40%/);
 R.command(state,'equip','cursedRod');
 R.command(state,'equip','cursedReel');
 const saved=JSON.parse(JSON.stringify(state));
 R.poolInventory(saved);
 const h=R.current(saved);
 assert.equal(R.wearers(saved,'cursedRing').length,4);
 assert.equal(R.stats(h).maxHealth,40);
 assert.equal(R.powerHookMax(h).bonus,150);
 near(R.treasureFactors(h).kingdomFind,1.1*1.1*2.2);
 assert.throws(()=>R.command(saved,'papaSell','cursedRing',1),/판매 가능/);
 R.command(saved,'clear',null,2);
 R.command(saved,'papaSell','cursedRing',1);
 assert.equal(R.stats(h).maxHealth,50);
 assert.equal(R.powerHookMax(h).bonus,120);
 assert.equal(h.bag.cursedRing,3);
});
test('each upgraded ring contributes only its actual roll while each penalty stays at ten percent',()=>{
 const {state,c}=hero();
 const rings=['cursedRing','lab_cursedRing','forge7_cursedRing','forge7_lab_cursedRing'];
 for(const [i,id] of rings.entries()){
  c.bag[id]=1;
  R.command(state,'equip',id,i);
 }
 const sum=30+36+37.5+45;
 near(R.powerHookMax(c).bonus,sum);
 near(R.treasureFactors(c).kingdomFind,1+sum/100);
 assert.equal(R.stats(c).maxHealth,60);
 assert.match(R.accessoryEffect('forge7_cursedRing',2),/MAX 확률 [+]75%.*보물 발견 [+]75%.*체력 −20%/);
});
