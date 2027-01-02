'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{readFileSync,existsSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const read=n=>readFileSync(join(__dirname,'..',n),'utf8');
const model=read('rpg/model.js'),html=read('index.html');
const RPG=vm.runInNewContext(model+';RPG');
const last=1-Number.EPSILON;
function setup(lv=200){const s=RPG.fresh();RPG.command(s,'create','nami');const c=RPG.current(s);c.xp=RPG.xpForLevel(lv);return {s,c};}
function stone(index,lv=200,upper=true){const r=RPG.spellstoneRange(index,lv);return 'spellstone_'+lv+'_'+index+'-'+r[upper?1:0]}
function equip(...ids){const {s,c}=setup();for(let i=0;i<ids.length;i++){const id=ids[i];c.bag[id]=(c.bag[id]||0)+1;RPG.command(s,'equip',id,i);}return {s,c};}
test('all 200 levels: fixed Lv1 minimum, exact maximum anchors, integer/tenths, continuous monotone and immutable canonical keys',()=>{
 const anchors=[1,100,200];
 for(let index=0;index<15;index++){
  const opt=RPG.spellstoneOptions[index];assert.ok(Object.isFrozen(opt[2]));
  for(let j=0;j<3;j++)assert.deepEqual(Array.from(RPG.spellstoneRange(index,anchors[j])),[Math.round(opt[2][0][0]*10),Math.round(opt[2][j][1]*10)]);
  for(let lv=1;lv<=200;lv++){
   const range=RPG.spellstoneRange(index,lv);
   assert.equal(range[0],Math.round(opt[2][0][0]*10));
   if(lv!==1){const prev=RPG.spellstoneRange(index,lv-1);assert.ok(range.every((v,i)=>v>=prev[i]));}
   for(const value of range){assert.ok(Number.isInteger(value));if(index!==6)assert.equal(value%10,0);}
   for(const upper of [false,true]){
    const id=stone(index,lv,upper),g=RPG.goods[id];assert.ok(Object.hasOwn(RPG.goods,id),id);
    assert.equal(g.name,opt[0]+'의 주문석');assert.equal(g.type,'spellstone');assert.equal(g.level,lv);assert.equal(g.art,'spellstone_'+index);
    assert.ok(g.effect.includes(opt[1]));assert.ok(g.fixedOptions&&!g.bound&&g.buybackOnly);
   }
  }
 }
});
test('maximum-only bounds allow inclusive high-level minimum and maximum actual rolls for all 15 options',()=>{
 const c=setup().c;
 for(let index=0;index<15;index++)for(const value of [0,last]){
  const rng=[last,0,(index+.5)/15,value];
  const id=RPG.rollSpellstone('homecoming',c,()=>rng.shift());
  assert.equal(id,stone(index,200,value===last));
  const range=RPG.spellstoneRange(index,200),step=index===6?1:10;
  assert.equal(RPG.goods['spellstone_200_'+index+'-'+(range[1]+step)],undefined);
  assert.equal(RPG.goods['spellstone_200_'+index+'-'+(range[0]-step)],undefined);
 }
 assert.deepEqual(Array.from(RPG.spellstoneRange(0,200)),[10,200]);
 assert.deepEqual(Array.from(RPG.spellstoneRange(6,200)),[1,50]);
});
test('boss-capable point bands cover every item level 1–200 without exceeding actual player level',()=>{
 const points='fishing rocks deep windmill mystery scylla egghead kingdom lighthouse sunkenGate dreamIsland blackRoad blackSea descendantsSea darkSea poseidonSea ghostIsland crystalGate crystalCastle glacierRoad kuwaIsland oceanLight witchIsland scientistIsland volcanoIsland tradeHarbor knightCanal nasrSea lostSouls homecoming'.split(' ');
 const c=setup().c,levels=new Set();for(const point of points){const band=RPG.spellstoneLevelBand(point,c);if(!band)continue;for(let n=band[0];n<=band[1];n++)levels.add(n);}
 assert.equal(levels.size,200);
 for(const loc of ['descendantsSea','darkSea','poseidonSea','kuwaIsland','oceanLight','lostSouls'])assert.equal(RPG.spellstoneLevelBand(loc,c),null);
 assert.equal(RPG.rollSpellstone('homecoming',setup(199).c,()=>last),RPG.rollSpellstone('homecoming',setup(199).c,()=>last));
 assert.equal(RPG.goods[RPG.rollSpellstone('homecoming',setup(199).c,()=>last)].level,199);
 assert.equal(RPG.goods[RPG.rollSpellstone('homecoming',c,()=>last)].level,200);
 assert.equal(RPG.rollSpellstone('homecoming',setup(198).c,()=>last),null);
});
test('option counts use exact boundaries and no duplicate outcomes; unique primary naming',()=>{
 const c=setup().c;
 for(const [value,count] of [[0,1],[.399999,1],[.4,2],[.699999,2],[.7,3],[.899999,3],[.9,4],[last,4]]){
  let calls=0;const id=RPG.rollSpellstone('fishing',c,()=>++calls===2?value:last),g=RPG.goods[id];
  assert.equal(g.options.length,count);
  assert.equal(new Set(g.options.map(x=>x.index)).size,count);
  assert.equal(g.name,RPG.spellstoneOptions[g.options[0].index][0]+'의 주문석');
 }
});
test('invalid, out-of-band, duplicate, forged/lab, fabricated inventory and unrelated-slot keys rejected',()=>{
 const {s,c}=setup(1);for(const id of ['spellstone_0_0-10','spellstone_201_0-10','spellstone_01_0-10','spellstone_1_00-10','spellstone_1_0-1','spellstone_1_0-40','spellstone_1_0-10_0-20','spellstone_1_15-10','spellstone_1_0-10_1-10_2-10_3-10_4-30','forge1_spellstone_1_0-10','lab_spellstone_1_0-10','spellstone_1_6-4'])assert.equal(RPG.goods[id],undefined,id);
 const id=stone(0,1);assert.throws(()=>RPG.command(s,'equip',id,0),/보유/);
 c.bag[id]=1;assert.throws(()=>RPG.command(s,'equip',id,2),/주문석/);
 c.bag[stone(0,200)]=1;assert.throws(()=>RPG.command(s,'equip',stone(0,200),0),/레벨/);
 assert.equal(RPG.marketCategory(id),'gear');assert.equal(RPG.requestKey(id),null);assert.equal(RPG.grantItemKey(id),null);
 assert.equal(RPG.goods['forge1_'+id],undefined);assert.equal(RPG.goods['lab_'+id],undefined);
 assert.throws(()=>RPG.command(s,'buy',id),/구매/);
});
test('two dedicated slots only, matching options add, exact quantity enforced, preset and old save safe',()=>{
 const id=stone(8),{s,c}=setup();c.bag[id]=1;
 RPG.command(s,'equip',id,0);assert.throws(()=>RPG.command(s,'equip',id,1),/착용 중/);
 c.bag[id]=2;RPG.command(s,'equip',id,1);assert.equal(RPG.spellstoneBonus(c,8),20);assert.equal(c.slots.length,4);assert.ok(c.slots.every(x=>x===null));assert.equal(RPG.wearers(s,id).length,2);
 RPG.command(s,'switchPreset',c.hero,2);assert.ok(RPG.spellstoneSlots(c).every(x=>x===null));RPG.command(s,'switchPreset',c.hero,1);assert.equal(RPG.spellstoneBonus(c,8),20);
 RPG.command(s,'clearSpellstone',null,1);assert.equal(RPG.spellstoneBonus(c,8),10);
 delete c.spellstones;RPG.poolInventory(s);assert.deepEqual(Array.from(c.spellstones),[null,null]);assert.equal(c.bag[id],2);
 c.spellstones=[id,id,'malformed'];c.bag[id]=1;RPG.poolInventory(s);assert.deepEqual(Array.from(c.spellstones),[id,null]);
});
test('boss additional drop is separate from original gear, only once per outing, no ordinary/timed roll',()=>{
 const {c}=setup(),f={loc:'fishing',boss:false,doubleHit:true,secondFish:{boss:true},drop:'captainHat',kingdomDrops:['forgeStone']};
 RPG.stageSpellstoneReward(f,'fishing',c,()=>0);assert.equal(f.drop,'captainHat');
 assert.ok(f.kingdomDrops.includes('forgeStone'));assert.equal(f.kingdomDrops.filter(key=>RPG.goods[key].spellstone).length,1);
 for(const [loc,enc] of [['fishing',{boss:false}],['darkSea',{boss:true}],['homecoming',{boss:true,homeSource:'oceanLight'}]])RPG.stageSpellstoneReward(enc,loc,c,()=>{throw Error('unexpected draw')});
 const road={boss:false,nextFight:{boss:true}};RPG.stageSpellstoneReward(road,'blackRoad',c,()=>0);assert.equal(road.kingdomDrops,undefined);assert.equal(road.nextFight.kingdomDrops.length,1);
 const summon={boss:true,homeSource:'fishing',starSummon:true};RPG.stageSpellstoneReward(summon,'homecoming',c,()=>0);assert.equal(RPG.goods[summon.kingdomDrops[0]].level,199);
 const miss={boss:true};RPG.stageSpellstoneReward(miss,'fishing',c,()=>.05);assert.equal(miss.kingdomDrops,undefined);
});
test('15 attributes apply to actual model, preserve caps and exclude timed fight snapshot',()=>{
 const base=setup().c,f={loc:'fishing',boss:false};
 const attr=(i,fn)=>{const c=equip(stone(i)).c;const val=fn(c),initial=fn(base);assert.ok(val>initial,'option '+i+' '+val+' > '+initial);return [c,val,initial];};
 attr(0,c=>RPG.rodLimit(c));
 attr(1,c=>RPG.stats(c,f).hook);
 attr(1,c=>RPG.fightStats(c,f).hookMin);
 attr(2,c=>RPG.stats(c,f).wind);
 attr(3,c=>RPG.stats(c,f).maxHealth);
 attr(4,c=>RPG.powerHookMax(c,f).chance);
 attr(5,c=>RPG.fightStats(c,f).keeperMaxRecovery);
 attr(6,c=>RPG.fightStats(c,f).instantLandChance);
 attr(7,c=>RPG.fightStats(c,f).powerHookStunChance);
 attr(8,c=>RPG.crystalStats(c).reflectGuard);
 assert.ok(RPG.fightStats(equip(stone(9)).c,f).rushTension<RPG.fightStats(base,f).rushTension);
 attr(10,c=>RPG.encounterBonuses(c,false,false).bonus);attr(11,c=>RPG.bossChance(c,'fishing'));
 attr(12,c=>RPG.encounterBonuses(c,false,false).largeChance);attr(13,c=>RPG.fishSaleRate(c,'fishing'));
 assert.equal(RPG.spellstoneBonus(equip(stone(14)).c,14),12);
 const c=equip(stone(1),stone(2)).c;
 assert.deepEqual(JSON.stringify(RPG.stats(c,{loc:'darkSea',legacyReeling:false})),JSON.stringify(RPG.stats(base,{loc:'darkSea',legacyReeling:false})));
 const guard=equip(stone(8),stone(8)).c;guard.slots=['queenMirror_13_27','raulRing_15','museNecklace_15','crystalTiara_15'];assert.equal(RPG.crystalStats(guard).reflectGuard,1);
});
test('server and client identical source, icon assets present and responsive UI entry paths',()=>{
 assert.ok(read('supabase/functions/baba-game-rpg/index.ts').includes(model.trim()));
 if(existsSync(join(__dirname,'..','server/index.ts')))assert.ok(read('server/index.ts').includes(model.trim()));
 for(let i=0;i<15;i++){const file=join(__dirname,'..','rpg','spellstone','spellstone_'+i+'.webp');assert.ok(existsSync(file));const bytes=readFileSync(file);assert.equal(bytes.subarray(8,12).toString(),'WEBP');}
 assert.match(html,/castSpellstones\?\?\[null,null\]/);assert.match(html,/주문석 장착 위치 · 전용 슬롯 2개/);assert.match(html,/clearSpellstone/);
 assert.match(read('rpg/gate/logbook.js'),/보스 사냥 성공 시 5%/);assert.match(read('rpg/gate/logbook.js'),/최대 수치만 증가하며, 최소 수치는 Lv.1과 같습니다/);
});
test('real standard cast and settlement award one remembered stone only when landed; existing boss loot unchanged over seeded pairs',()=>{
 const code=model+'\n'+read('rpg/fish.js')+';({RPG,waters,profiles})';
 const oldCode=model.replace('stageSpellstoneReward(result,loc,c,rand);',';')+'\n'+read('rpg/fish.js')+';({RPG,waters,profiles})';
 const a=vm.runInNewContext(code),b=vm.runInNewContext(oldCode);
 function state(R){const s=R.fresh();R.command(s,'create','nami');const c=R.current(s);c.xp=R.xpForLevel(200);return s}
 function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}}
 let awarded=0,missed=0;
 for(let i=0;i<500;i++){
  const s=state(a.RPG),old=state(b.RPG),ra=rng(i*17+997),rb=rng(i*17+997);
  const f=a.RPG.roll(s,'fishing',a.waters,a.profiles,ra,false,ra,'대왕뱀장어');
  const g=b.RPG.roll(old,'fishing',b.waters,b.profiles,rb,false,rb,'대왕뱀장어');
  assert.equal(f.drop,g.drop);assert.equal(f.extraDrop,g.extraDrop);
  const keys=(f.kingdomDrops||[]).filter(id=>a.RPG.goods[id]?.spellstone);
  assert.ok(keys.length<=1);
  assert.deepEqual(Array.from((f.kingdomDrops||[]).filter(k=>!a.RPG.goods[k]?.spellstone)),Array.from(g.kingdomDrops||[]));
  assert.ok(keys.every(k=>!a.RPG.current(s).bag[k]),'nothing credited on start or failed fight');
  const failed=JSON.parse(JSON.stringify(s));delete failed.trips.play;
  assert.ok(keys.every(k=>!a.RPG.current(failed).bag[k]));
  if(keys.length){awarded++;a.RPG.land(s,f,ra);assert.equal(a.RPG.current(s).bag[keys[0]],1);}else missed++;
 }
 assert.ok(awarded>10&&awarded<42,'observed '+awarded+' rolls in 500');assert.equal(awarded+missed,500);
 console.log('Observed '+awarded+'/500 seeded boss drops, prior exclusive/common drops identical for all 500');
});
test('actual settlement XP snapshots persist after switching and fractional gains are not lost',()=>{
 const {RPG:R,waters,profiles}=vm.runInNewContext(model+'\n'+read('rpg/fish.js')+';({RPG,waters,profiles})');
 const s=R.fresh();R.command(s,'create','nami');const c=R.current(s);c.xp=R.xpForLevel(200);
 const id=stone(14);c.bag[id]=2;R.command(s,'equip',id,0);R.command(s,'equip',id,1);
 const first=c.xp;
 let expected=0;
 for(let i=0;i<10;i++){
  const f=R.roll(s,'fishing',waters,profiles,()=>.5,false,()=>.5,'대왕뱀장어');
  assert.equal(f.spellstoneXp,24);assert.deepEqual(Array.from(f.castSpellstones),[id,id]);
  const xp=R.catchXp(f)+R.fishingBookXp(c,f.book);
  expected+=xp;
  R.command(s,'clearSpellstone',null,0);R.command(s,'clearSpellstone',null,1);
  R.land(s,f,()=>.5);
  R.command(s,'equip',id,0);R.command(s,'equip',id,1);
 }
 assert.equal(c.xp-first,expected+Math.floor(expected*.24));
});
test('all rolls pay a flat 10,000 each, no retail, no mail, no enhancement or re-rolling',()=>{
 for(const lv of [1,25,100,200])for(let option=0;option<15;option++)for(const upper of [false,true]){
  const id=stone(option,lv,upper),{s,c}=setup();
  const item=RPG.goods[id];
  assert.equal(RPG.marketCategory(id),'gear');assert.equal(RPG.requestKey(id),null);
  assert.equal(RPG.soldInShop(item),false);assert.equal(RPG.salePrice(item),10000);
  c.papaPasses=1;c.coins=100000;
  for(const op of ['buy','papaBuy'])assert.throws(()=>RPG.command(s,op,id));
  assert.equal(c.papaPasses,1);assert.equal(c.coins,100000);
  c.bag[id]=3;
  for(const op of ['sell','papaSell']){
   for(const qty of [0,-1,.01,4,'1',Infinity,NaN])assert.throws(()=>RPG.command(s,op,id,qty));
   RPG.command(s,op,id,op==='sell'?1:2);
  }
  assert.equal(c.bag[id],0);assert.equal(c.coins,130000);assert.equal(RPG.goods[id].effect,item.effect);
  assert.equal(RPG.goods['forge1_'+id],undefined);assert.equal(RPG.goods['lab_'+id],undefined);
 }
});
test('shop protects all worn and locked copies across both slots and the shared account, prunes alternate preset',()=>{
 const id='spellstone_200_6-50_0-200_11-400_13-120',other=stone(5),{s,c}=setup();
 c.bag[id]=5;c.bag[other]=1;c.coins=150;
 RPG.command(s,'equip',id,0);RPG.command(s,'equip',id,1);
 RPG.command(s,'create','robin');const b=RPG.current(s);b.xp=RPG.xpForLevel(200);
 RPG.command(s,'equip',id,0);RPG.command(s,'equip',other,1);
 RPG.command(s,'switchPreset',b.hero,2);RPG.command(s,'equip',id,1);
 RPG.command(s,'setTradeLock',id,true);
 for(const op of ['sell','papaSell'])assert.throws(()=>RPG.command(s,op,id,1),/거래 잠금/);
 RPG.command(s,'setTradeLock',id,false);assert.throws(()=>RPG.command(s,'sell',id,3),/착용/);
 RPG.command(s,'papaSell',id,2);
 assert.equal(b.bag[id],3);assert.equal(b.coins,20150);assert.equal(RPG.wearers(s,id).length,3);
 assert.throws(()=>RPG.command(s,'papaSell',id,1),/착용/);
 RPG.command(s,'sell',other,1);assert.equal(b.equipmentPresets[1].spellstones[1],null);
 assert.equal(b.coins,30150);assert.equal(RPG.goods[id].level,200);assert.equal(RPG.goods[id].options.length,4);
});
test('Edge validates exact roll, quantity, shared wear and locks on every market post, with idempotent retries',async()=>{
 const edge=read('supabase/functions/baba-game-rpg/index.ts');
 const start=edge.indexOf("      if(action==='market'){"),end=edge.indexOf("      if(action==='status'){",start);
 assert.ok(start>0&&end>start);
 const market=vm.runInNewContext('(async function(input,db,read){const action="market",member={id:"seller",nickname:"S"},view=()=>({}),response=(body,status=200)=>({body,status}),uuid=/^[a-z]+$/;'+edge.slice(start,end)+'})',{RPG});
 const id='spellstone_200_6-50_0-200_11-400_13-120';
 const {s,c}=setup();c.bag[id]=3;RPG.command(s,'equip',id,0);RPG.command(s,'equip',id,1);
 const input={op:'post',requestId:'abc',item:id,qty:1,price:33456,target:'buyer',side:'sale',category:'gear'};
 let revision=1,receipt=false,conflict=false,calls=0;
 const db={from(name){
  assert.equal(name,'baba_rpg_receipts');
  return {select(){return this},eq(){return this},async maybeSingle(){return {data:receipt?{request_id:'abc'}:null}}};
 },async rpc(name,args){
  if(name==='baba_market_board')return {data:{listings:[]}};
  assert.equal(name,'baba_market_trade');calls++;
  assert.equal(args.item_key,id);assert.equal(args.num,1);assert.equal(args.target_nick,input.target);assert.equal(args.cost,input.price);assert.equal(args.rev,revision);assert.equal(args.has_wear,false);
  if(conflict){revision++;c.bag[id]=2;return {error:{message:'RPG_CONFLICT'}}}
  receipt=true;c.bag[id]--;revision++;return {};
 }};
 const post=(fields={})=>market({...input,...fields},db,async()=>({state:structuredClone(s),revision}));
 for(const item of [id+'_0-10','spellstone_1_6-50','forge1_'+id,'lab_'+id,'j0','no_such_id'])assert.equal((await post({item})).status,400);
 for(const qty of [0,-1,1.5,'1',Number.MAX_SAFE_INTEGER+1])assert.equal((await post({qty})).status,400);
 assert.equal((await post({qty:2})).status,409);assert.equal(calls,0);
 RPG.command(s,'setTradeLock',id,true);assert.equal((await post()).status,409);assert.equal(calls,0);
 RPG.command(s,'setTradeLock',id,false);conflict=true;assert.equal((await post()).status,409);assert.equal(calls,1);
 conflict=false;c.bag[id]=3;assert.equal((await post()).status,200);assert.equal(calls,2);
 assert.equal((await post()).status,200);assert.equal(calls,2);assert.equal(c.bag[id],2);
 assert.equal(RPG.wearers(s,id).length,2);
});
