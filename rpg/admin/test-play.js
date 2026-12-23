'use strict';

const adminTestCoins=100_000_000;
const trialEquipmentTypes={rod:'로드',reel:'릴',jig:'지그',acc:'장신구',hat:'모자',shirt:'상의',pants:'하의',boots:'신발'};

// Only invoked on the in-memory snapshot of a verified test session. Equip
// through the ordinary commands to preserve presets, wear and slot checks.
function equipAdminTestItem(RPG,s,{id,stage=0,slot,expectedHero}){
 const c=RPG.current(s);
 if(!c||c.hero!==expectedHero)throw Error('테스트 캐릭터를 다시 확인해 주세요.');
 function stock(key){
  const g=RPG.goods[key];
  const worn=g.type==='acc'?c.slots[slot]===key:c[g.type]===key;
  const needed=RPG.wearers(s,key).length+(worn?0:1);
  c.bag[key]=Math.max(c.bag[key]||0,needed);
 }
 function unpair(){
  if(RPG.isStaff(c))RPG.command(s,'staffOff');
  if(RPG.isElectric(c))RPG.command(s,'electricOff');
 }
 if(stage===0&&(id==='snowSet'||id==='soulSet')){
  const parts=id==='soulSet'?RPG.soulGear:RPG.glacierRecipes;
  for(const key of parts){stock(key);RPG.command(s,'equip',key)}
  return id;
 }
 // These checkpoints exist only in a verified test session's private memory.
 // Leave a new session untouched so the quests can also be played from scratch.
 if(stage===0&&['heavenTrial','rosaryTrial','masterTrial'].includes(id)){
  c.nasrQuest='claimed';
  c.bag.nasrNecklace=c.bag.robinsonMap=c.bag.robinsonCompass=1;
  if(id==='heavenTrial')delete c.soulQuest;
  else c.soulQuest='pending';
  if(id==='masterTrial'){
   RPG.command(s,'returnRosary',c.hero);
   for(const [point,names] of Object.entries(waters)){
    if(point==='homecoming')continue;
    for(const name of names)c.seen[point+'/'+name]=true;
   }
   RPG.command(s,'equipSeal',c.hero);
  }
  return id;
 }
 if(stage===0&&(id==='starterRod'||id==='starterReel')){
  unpair();
  RPG.command(s,'starter',id==='starterRod'?'rod':'reel');
  return id;
 }
 // Simulate an already redeemed gift only in this disposable test profile.
 if(stage===0&&id==='nasrNecklace'){
  c.nasrQuest='claimed';c.bag[id]=1;
  RPG.command(s,'equip',id,slot);
  return id;
 }
 const key=RPG.grantItemKey(id,stage),g=key&&RPG.goods[key];
 if(!g||!Object.hasOwn(trialEquipmentTypes,g.type)||RPG.canonicalAncient(id)!==id)
  throw Error('착용할 장비와 강화 단계를 확인해 주세요.');
 if(g.type==='rod'||g.type==='reel')unpair();
 if(g.set){
  const [set,parts]=Object.entries(RPG.tackleSets).find(([,ids])=>ids.includes(id));
  const pair=parts.map(part=>RPG.grantItemKey(part,stage));
  pair.forEach(stock);
  // Specify both halves: there can already be stronger spares in the bag.
  for(const part of pair)RPG.command(s,set+'On',part);
 }else{
  stock(key);
  RPG.command(s,'equip',key,g.type==='acc'?slot:null);
 }
 return key;
}

// Build a new inventory, never a copy of a member profile. Use the same
// equipment, enhancement and preset checks that apply in the locker.
function createAdminTestProfile(RPG,hero='luffy'){
 const s=RPG.fresh();
 addAdminTestHero(RPG,s,hero);
 const c=RPG.current(s);
 c.pets={owned:{kkoko:20},xp:{kkoko:c.xp},active:'kkoko',food:0};
 s.blackRoadUnlocked=s.crystalGateUnlocked=s.crystalCastleUnlocked=true;
 // Pets, crafting supplies and relics belong to the shared test bag.
 c.bag.soulEssence=160;c.bag.witchFragment=20;
 for(const [key,n] of Object.entries(RPG.mobidonRecipe))c.bag[key]=n*3;
 // A test character still has to land a fish to open the smithy.
 s.smithHammerMisses=RPG.volcanoRules.hammerPity-1;
 c.bag.obsidian=RPG.obsidianRecipe.obsidian*3;
 c.bag.ignionScale=Object.values(RPG.ignionRecipe).reduce((sum,n)=>sum+n,0);
 c.bag.serpentLeather=RPG.canalRecipe.serpentLeather*3;
 c.bag.kuwaFruit=100;c.bag.kuwaJig=2;
 for(const id of RPG.glacierMaterials)c.bag[id]=4;
 for(const id of RPG.glacierAccessories)c.bag[RPG.grantItemKey(id,RPG.forgeRules.length-1)]=1;
 return s;
}

// Run once per hero. Returning to a hero uses the ordinary select command
// so their equipment, presets and catches survive changes within this trial.
function addAdminTestHero(RPG,s,hero){
 RPG.command(s,'create',hero);
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(RPG.maxLevel);
 const points=RPG.maxLevel-1,share=Math.floor(points/3);
 c.stats=[points-2*share,share,0,share];
 RPG.command(s,'chooseWing','strike');

 const stage=RPG.forgeRules.length-1;
 const bestEpic=kind=>RPG.rollEpic(kind,()=>1-Number.EPSILON);
 const bestGuard=kind=>RPG.castleAccessoryKey(kind,RPG.castleGuardRanges[kind][1]);
 function wear(id,slot){
  const item=RPG.goods[id];
  const key=['rod','reel','acc'].includes(item.type)?RPG.grantItemKey(id,stage):id;
  if(!key)throw Error('테스트 장비의 강화 단계를 확인해 주세요.');
  // Give this hero a copy even if another hero is using the same item.
  c.bag[key]=(c.bag[key]||0)+1;
  RPG.command(s,'equip',key,slot);
 }
 wear(bestEpic('obsidianRod'));
 wear(bestEpic('mobidonReel'));
 // Spend this character's single permanent upgrade on retrieval.
 c.coins=RPG.labCost;
 RPG.command(s,'enhanceLab',c.reel,'reel');
 for(const id of ['scholarJig','captainHat','captainJacket','poseidonPants','captainBoots'])wear(id);
 c.scholarJigCrafted=true;

 // Both presets share one physical set of tackle and its durability.
 wear(bestGuard('museNecklace'),1);
 wear('knightBelt'+RPG.blackSeaRelics.knightBelt.max,3);
 wear('poseidonManica',0);
 wear('ancientRoyalCrown',2);
 RPG.command(s,'saveEquipmentPreset',c.hero,2);
 wear(bestGuard('raulRing'),0);
 wear(bestGuard('crystalTiara'),2);
 RPG.command(s,'saveEquipmentPreset',c.hero,1);
 c.coins=adminTestCoins;
}

// A one-use navigation marker requests a fresh test page. Only the status
// response from the game server can authorize it. Discard the real profile.
function createAdminTestSession(RPG,owner,initialHero){
 const firstHero=typeof initialHero==='string'&&Object.hasOwn(RPG.heroes,initialHero)?initialHero:'luffy';
 const values=new Map();
 const storage={
  getItem:key=>values.get(key)??null,
  setItem:(key,value)=>values.set(key,String(value)),
  removeItem:key=>values.delete(key)
 };
 const actions=new Set(['status','start','saveCatch','darkFinish','oceanFinish','oceanRank','miniRank','rpg','journal','leaderboard',
  'port','portNews','lotteryStatus','diceStatus']);
 let ready=false,selected=null;
 function bossAt(location){
  return ready&&selected&&selected.location===location?selected.name:null;
 }
 function bindBossPicker(picker,point,names){
  // Match the regular boss roster, retaining the original species keys for rolls.
  // Poseidon is a scripted encounter and never enters the catch table.
  const choices=new Map();
  for(const {value:location} of point.options){
   if(['descendantsSea','darkSea','kuwaIsland','oceanLight','lostSouls','homecoming'].includes(location))continue;
   const bosses=location==='tradeHarbor'?['미스터 로빈슨']:location==='witchIsland'?waters.witchIsland:location==='poseidonSea'?['포세이돈']:location==='blackRoad'?blackRoadBosses:
    waters[location].slice(0,['scylla','crystalCastle','glacierRoad'].includes(location)?2:1);
   for(const name of bosses){
    const key=location+'/'+name;
    choices.set(key,{location,name});
    const label=location==='poseidonSea'?'포세이돈 · 3연전 건너뛰고 마지막 연출':
     location==='tradeHarbor'?'미스터 로빈슨 · 거대 무역항 최종 줄다리기':
     fishDisplayName(name)+(location==='crystalCastle'?' 먼저':'')+' · '+names[location];
    picker.add(new Option(label,key));
   }
  }
  picker.addEventListener('change',()=>{
   selected=ready?choices.get(picker.value)??null:null;
   if(selected&&point.value!==selected.location){
    point.value=selected.location;
    point.dispatchEvent(new Event('change',{bubbles:true}));
   }
  });
  point.addEventListener('change',()=>{
   if(selected&&selected.location!==point.value){selected=null;picker.value='';}
  });
 }
 async function request(action,p,remote,runLocal,store){
  if(!actions.has(action))throw Error('테스트 중에는 이용할 수 없습니다.');
  if(!ready){
   if(action!=='status')throw Error('관리자 권한을 확인하고 있습니다.');
   const verified=await remote();
   if(!verified.ok||verified.version!==5||verified.canResetQuota!==true||verified.memberId!==owner)
    throw Error('최고관리자 인증이 필요합니다. 테스트를 종료해 주세요.');
   storage.setItem(store,JSON.stringify(createAdminTestProfile(RPG,firstHero)));
   ready=true;
  }
  const boss=action==='start'&&p.location!=='poseidonSea'?bossAt(p.location):null;
  return runLocal(action,p,storage,'admin-test',{boss,coins:adminTestCoins,equip:equipAdminTestItem,create:addAdminTestHero});
 }
 return {storage,request,bindBossPicker,bossAt};
}
