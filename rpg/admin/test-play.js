'use strict';

const adminTestCoins=100_000_000;

// Build a new inventory, never a copy of a member profile. Use the same
// equipment, enhancement and preset checks that apply in the locker.
function createAdminTestProfile(RPG){
 const s=RPG.fresh();
 RPG.command(s,'create','luffy');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(RPG.maxLevel);
 const points=RPG.maxLevel-1,share=Math.floor(points/3);
 c.stats=[points-2*share,share,0,share];
 RPG.command(s,'chooseWing','strike');
 c.pets={owned:{kkoko:20},xp:{kkoko:c.xp},active:'kkoko',food:0};
 s.blackRoadUnlocked=s.crystalGateUnlocked=s.crystalCastleUnlocked=true;

 const stage=RPG.forgeRules.length-1;
 const bestEpic=kind=>RPG.rollEpic(kind,()=>1-Number.EPSILON);
 const bestGuard=kind=>RPG.castleAccessoryKey(kind,RPG.castleGuardRanges[kind][1]);
 function wear(id,slot){
  const item=RPG.goods[id];
  const key=['rod','reel','acc'].includes(item.type)?RPG.grantItemKey(id,stage):id;
  if(!key)throw Error('테스트 장비의 강화 단계를 확인해 주세요.');
  c.bag[key]=1;
  RPG.command(s,'equip',key,slot);
 }
 wear(bestEpic('crystalRod'));
 wear(bestEpic('crystalReel'));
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
 // Leave both existing presets intact. The temporary test inventory can
 // craft a complete set, try the two relics or fight without protection.
 for(const id of RPG.glacierMaterials)c.bag[id]=4;
 for(const id of RPG.glacierAccessories)c.bag[RPG.grantItemKey(id,stage)]=1;
 c.coins=adminTestCoins;
 return s;
}

// A one-use navigation marker requests a fresh test page. Only the status
// response from the game server can authorize it. Discard the real profile.
function createAdminTestSession(RPG,owner){
 const values=new Map();
 const storage={
  getItem:key=>values.get(key)??null,
  setItem:(key,value)=>values.set(key,String(value)),
  removeItem:key=>values.delete(key)
 };
 const actions=new Set(['status','start','saveCatch','darkFinish','rpg','journal','leaderboard',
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
   if(location==='descendantsSea'||location==='darkSea')continue;
   const bosses=location==='poseidonSea'?['포세이돈']:location==='blackRoad'?blackRoadBosses:
    waters[location].slice(0,['scylla','crystalCastle','glacierRoad'].includes(location)?2:1);
   for(const name of bosses){
    const key=location+'/'+name;
    choices.set(key,{location,name});
    const label=location==='poseidonSea'?'포세이돈 · 3연전 건너뛰고 마지막 연출':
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
   storage.setItem(store,JSON.stringify(createAdminTestProfile(RPG)));
   ready=true;
  }
  const boss=action==='start'&&p.location!=='poseidonSea'?bossAt(p.location):null;
  return runLocal(action,p,storage,'admin-test',{boss,coins:adminTestCoins});
 }
 return {storage,request,bindBossPicker,bossAt};
}
