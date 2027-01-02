// @ts-nocheck
// The client and the session-authenticated Edge Function use the same rules.
const RPG = (() => {
 // Display name, base hooking, base reeling, base maximum HP.
 const heroes={
  luffy:['루피',100,100,105],
  zoro:['조로',90,115,105],
  sanji:['상디',110,105,110],
  nami:['나미',115,90,95],
  robin:['로빈',90,95,90],
  usopp:['우솝',125,95,100],
  chopper:['쵸파',85,105,100]
 };
 // Wings belong to one hero, never to the shared inventory or market.
 const wingLevel=100,maxLevel=200;
 const wings={
  strike:{name:'일격의 날개',color:'검은색',effect:'MAX 적중 시 장비 즉사 확률 2배 · 등급별 즉사 상한 +15%p (일반 85%~울트라 45%)'},
  harmony:{name:'조화의 날개',color:'흰색',effect:'릴링 +25%'},
  strength:{name:'강함의 날개',color:'녹색',effect:'최대 체력 +25%'},
  wisdom:{name:'지혜의 날개',color:'보라색',effect:'보물 발견 확률 +50% (1.5배)'}
 };
 // Keep the raw wing slot empty while the wing is off. Existing timed-run
 // snapshots only copy that slot and must not restore a disabled bonus.
 function ownedWing(c){
  const id=c?.wing??c?.storedWing;
  return typeof id==='string'&&Object.hasOwn(wings,id)?id:null;
 }
 function activeWing(c){
  return c?.wing&&c.xp>=heroThresholds(c)[wingLevel]?ownedWing(c):null;
 }
 // Older characters retain their wing until they confirm one free exchange.
 const wingChoiceVersion=2;
 function canReselectWing(c){
  return !!activeWing(c)&&(c.wingChoiceVersion??1)<wingChoiceVersion;
 }
 const healthPerPoint=2;
 const hookRecoveryPerPoint=.001,minimumWindPerPoint=.005;
 const powerHookGrowth=c=>1+hookRecoveryPerPoint*(c.stats?.[0]??0);
 // Slot 2 was the old hold stat. Keep its saved value out of the point budget.
 const growthSlots=[0,1,3];
 function spentGrowth(c){
  return growthSlots.reduce((sum,slot)=>sum+(c.stats[slot]??0),0);
 }
 const gemNames={diamondGem:'다이아',emeraldGem:'에메랄드',rubyGem:'루비',tungstenGem:'텅스텐',sapphireGem:'사파이어'};
 const gemSellPrice=500;
 const forgeStoneSellPrice=500;
 const economyLimits=Object.freeze({
  bossChance:.15,treasureMultiplier:15,bossLootChance:.85,medicineRefund:4,fishSaleMultiplier:2,metalCoinBonus:.25
 });
 const cappedTreasureBonus=(bonus,otherFactor=1)=>Math.min(bonus,economyLimits.treasureMultiplier/otherFactor);
 const cappedBossLootChance=chance=>Math.min(chance,economyLimits.bossLootChance);
 function gemBuyPrice(id){
  if(typeof id!=='string'||!Object.hasOwn(gemNames,id))return 0;
  return id==='sapphireGem'?10000:3000;
 }
 // Keep the health item pool separate from the entry levels of special encounters.
 const healthPointLevels={scylla:40,egghead:55,kingdom:65,lighthouse:73,sunkenGate:80,dreamIsland:85,blackSea:90,descendantsSea:95};
 const pointLevels={fishing:1,rocks:10,deep:15,windmill:25,mystery:30,...healthPointLevels,blackRoad:85,darkSea:97,poseidonSea:99,ghostIsland:100,crystalGate:105,crystalCastle:111,glacierRoad:123,kuwaIsland:130,oceanLight:140,witchIsland:150,scientistIsland:160,volcanoIsland:175,tradeHarbor:183,knightCanal:188,nasrSea:191,lostSouls:195,homecoming:199};
 // Preserve the earlier Lv.100+ bonus at the native point, including summons.
 // Double boss drops once more at every level, outside capped retention.
 const itemRate=(chance,factor=2)=>Math.min(1,chance*factor);
 // Apply the balance adjustment once per equipment roll, after the previous
 // rate caps. Quest items, crafting parts, encounter odds and passes are separate.
 const equipmentFactor=.75,materialFactor=1.5;
 const gearRate=(chance,factor=2)=>itemRate(chance,factor)*equipmentFactor;
 const materialRate=chance=>itemRate(chance,materialFactor);
 const materialCount=draw=>draw<.5?3:2;
 const nativeBossRate=(loc,rate,boss)=>boss&&pointLevels[loc]>=100?itemRate(rate):rate;
 const bossDropFactor=boss=>boss?2:1;
 const bossItemChance=(loc,rate,boss=true)=>itemRate(nativeBossRate(loc,rate,boss),bossDropFactor(boss));
 // Only shared loot and gems get the additional 50% on a boss hook.
 const bossCommonFactor=boss=>boss?1.5:1;
 const commonItemChance=(loc,rate,boss=false)=>itemRate(bossItemChance(loc,rate,boss),bossCommonFactor(boss));
 const witchFragmentChance=itemRate(bossItemChance('witchIsland',.30));
 const machineHeartChance=itemRate(bossItemChance('scientistIsland',.20));
 // Counter eligibility follows the point being fished, including summons.
 function counterChance(loc,boss){
  // Lv.105+ standard combat: the Ocean timed-ranking engine stays independent.
  if(loc==='oceanLight'||!(pointLevels[loc]>=105))return 0;
  return boss?.20:.10;
 }
 function witchBossSources(pools){
  const sources={};
  for(const key of ['fishing','rocks','deep','windmill','mystery','scylla','egghead','kingdom','lighthouse','sunkenGate','dreamIsland','blackSea','ghostIsland','crystalGate','crystalCastle','glacierRoad']){
   const count=['scylla','crystalCastle','glacierRoad'].includes(key)?2:1;
   for(const name of (pools[key]||[]).slice(0,count))sources[name]=key;
  }
  return sources;
 }
 const timedTrial=loc=>loc==='darkSea'||loc==='oceanLight';
 const cursedGear=Object.freeze(['cursedRod','cursedReel','cursedRing']);
 const cursedPoint=loc=>loc!=='nasrSea'&&pointLevels[loc]>=10;
 const cursedRate=gearRate(.0003);
 const christopherRate=gearRate(.0003);
 const independentDropChance=(rate,loc,bonus)=>rate*cappedTreasureBonus(bonus)*pointDropBonus(loc)*(loc==='dreamIsland'?2:1);
 function christopherRingChance(loc,bonus=1){
  if(!pointLevels[loc]||loc==='nasrSea')return 0;
  return independentDropChance(christopherRate,loc,bonus);
 }
 // One bonus item at most per catch. Each piece has the same base probability.
 function rollCursedGear(loc,bonus,rand,itemLoc=loc,boss=false){
  if(!cursedPoint(loc))return;
  const chance=commonItemChance(itemLoc,independentDropChance(cursedRate,loc,bonus),boss);
  const draw=rand();
  return cursedGear.find((_,i)=>draw<(i+1)*chance);
 }
 const pointTreasureRate=loc=>pointLevels[loc]>=80?.5:1;
 const pointDropBonus=loc=>['kingdom','lighthouse','sunkenGate','dreamIsland','blackSea','descendantsSea'].includes(loc)?1.1:1;
 const commonGemPool=Object.keys(gemNames).filter(id=>id!=='sapphireGem'),allGemPool=Object.keys(gemNames);
 // Base rates double original gem discovery; the point bonus applies at draw time.
 // Gate: 2*(1-.88*.97); dream island: 2*(1-.76*.94), including its existing 2x bonus.
 const gemDropRules={
  kingdom:{chance:.24,pool:commonGemPool},lighthouse:{chance:.24,pool:commonGemPool},
  sunkenGate:{chance:.2928,pool:allGemPool},dreamIsland:{chance:.5712,pool:allGemPool},
  blackSea:{chance:.2928,pool:allGemPool},
  // Three extra tickets preserve the five existing per-draw gem rates.
  descendantsSea:{chance:.2928*8/5,pool:[...allGemPool,'tranium','tranium','tranium']}
 };
 function rollGemDrops(loc,rand=Math.random,factor=2){
  const rule=Object.hasOwn(gemDropRules,loc)?gemDropRules[loc]:null;
  if(!rule)return [];
  const chance=materialRate(itemRate(rule.chance*pointDropBonus(loc),factor));
  const draw=rand();
  if(draw>=chance)return [];
  // The two halves of the successful interval are equally likely even at 100%.
  // Each piece uses the same regional pool, including tranium on the island.
  return Array.from({length:materialCount(draw/chance)},()=>rule.pool[Math.floor(rand()*rule.pool.length)]);
 }
 // Forge stones use the original two-draw discovery baseline. Increasing the
 // size of gem bundles must not compound their separate rate adjustment.
 function forgeStoneChance(loc){
  if(loc==='nasrSea')return 0;
  const source=Object.hasOwn(gemDropRules,loc)?loc:'kingdom';
  const {chance,pool}=gemDropRules[source];
  const nonGem=pool.filter(id=>!Object.hasOwn(gemNames,id)).length/pool.length;
  const discovery=Math.min(1,chance*pointDropBonus(source))*(1-nonGem**2);
  // Use the old discovery rate; scaling it upstream would compound the bonus.
  return materialRate(itemRate(Math.round((discovery+.03)*1e9)/1e9));
 }
 const knightForgeCost=5000;
 const kingdomRecipe={rustReel:1,secretScroll:1,diamondGem:5,emeraldGem:5,rubyGem:5,tungstenGem:5};
 const rodRecipe={rustRod:1,rodScroll:1,whiteHorn:1,...Object.fromEntries(Object.keys(gemNames).map(id=>[id,10]))};
 const fusionForgeCost=50000;
 const fusionRecipe={...Object.fromEntries(allGemPool.map(id=>[id,20])),tranium:20};
 const mobidonRecipe=Object.freeze({machineHeart:1,tranium:50,tungstenGem:30,diamondGem:20});
 const mobidonCraftCost=200000;
 const mobidonTackle={level:pointLevels.scientistIsland,epic:true,buybackOnly:true};
 const mobidonEffect='기계 심장 박동 · 돌진 중 드랙 누적 1초 후 돌진 종료 시 다음 릴링 성공 3회 회수량 +20% · 릴링 장력 증가량 −30% · 미스 시 미차감 · 파이팅당 1회';
 const isMobidonReel=c=>goods[c?.reel]?.art==='mobidonReel';
 const hammerChance=itemRate(.03);
 const volcanoRules=Object.freeze({hammerChance,bossHammerChance:bossItemChance('volcanoIsland',hammerChance),hammerPity:60,obsidianChance:itemRate(.25),bossObsidian:3});
 const hasSmithHammer=c=>Number.isSafeInteger(c?.bag?.smithHammer)&&c.bag.smithHammer>0;
 const smithHammerMisses=s=>Number.isSafeInteger(s?.smithHammerMisses)&&s.smithHammerMisses>=0&&s.smithHammerMisses<volcanoRules.hammerPity?s.smithHammerMisses:0;
 const obsidianRecipe=Object.freeze({obsidian:20});
 const ignionRecipe=Object.freeze({ignionHat:2,ignionShirt:3,ignionPants:3,ignionBoots:2});
 const ignionSet=c=>c?.hat==='ignionHat'&&c?.shirt==='ignionShirt'&&c?.pants==='ignionPants'&&c?.boots==='ignionBoots';
 const ignionSetEffect='4부위 세트 · 파워후킹 MAX 확률 상한 +3%p';
 const obsidianCraftCost=200000;
 const obsidianTackle={level:pointLevels.volcanoIsland,epic:true,buybackOnly:true,rushGuard:.12};
 const obsidianEffect='흑요석의 인내 · 돌진 중 장력 증가량 −12% · 강화 시 감소율 유지';
 const crystalCraftCost=100000;
 const crystalRecipes=Object.freeze({
  crystalRod:Object.freeze({whiteQuartz:20,blackQuartz:15,amethyst:10,roseQuartz:5}),
  crystalReel:Object.freeze({whiteQuartz:20,blackQuartz:5,amethyst:10,roseQuartz:15})
 });
 const crystalMaterials=Object.freeze(Object.keys(crystalRecipes.crystalRod));
 const castleAccessories=Object.freeze(['raulRing','museNecklace']);
 const castleTackle={level:111,epic:true,buybackOnly:true};
 const guardAccessories=Object.freeze([...castleAccessories,'crystalTiara']);
 const guardRange=Object.freeze([5,15]);
 const castleGuardRanges=Object.freeze(Object.fromEntries([...Object.keys(crystalRecipes),...guardAccessories,'obsidianRod'].map(kind=>[kind,guardRange])));
 // Preserve catalog keys already held, traded or in the mail. The 10% variant
 // shares the original stock key; other variants have their own rolled key.
 const castleAccessoryKey=(kind,n)=>n===10?kind:kind+'_'+n;
 const castleGuardPreview='카운터 무효 확률 '+guardRange.join('~')+'% (획득 시 결정)';
 const guardOutcome='무효 시 반사와 원래 스턴·즉사 모두 취소';
 const guardEffect=g=>(g?.reflectGuard!=null?'카운터 무효 확률 '+Math.round(g.reflectGuard*100)+'%':castleGuardPreview)+' · '+guardOutcome;
 const rodRanges=[[1800,2200],[35,55],[30,100],[30,50],[5,10]];
 const legacyRodRanges=[...rodRanges.slice(0,3),[10,30],[3,6]];
 const rodStunChance=.5;
 const rodOptions='버티기 1,800~2,200 · 후킹 +35~55%p · MAX 확률 +30~100% · 보물 발견 +'+rodRanges[3].join('~')+'% · MAX 적중 시 '+(rodStunChance*100)+'% 확률로 '+rodRanges[4].join('~')+'초 스턴';
 const rodForgeCost=20000;
 const reelRanges=[[30,50],[10,20],[160,200],[10,40],[10,40]];
 // Encoding the five rolls in the stock key preserves them through existing inventory and market transactions.
 const epicEquipment={
  royalrod:{name:'왕국기사의 로드',ranges:rodRanges,keyPrefix:'royalrodv2',options:rodOptions,describe:royalRod},
  knight:{name:'왕국기사의릴',ranges:reelRanges,keyPrefix:'knightv2',describe:knightItem},
  fusionRod:{name:'왕국의 집성 로드',ranges:[[2100,2400],[50,70],[80,150],[40,60],[30,60]],describe:fusionItem,
   options:'버티기 2,100~2,400 · 후킹 +50~70%p · 파워후킹 MAX 확률 +80~150% · 보물 발견 +40~60% · MAX 적중 시 즉사 30~60%'},
  fusionReel:{name:'왕국의 집성 릴',ranges:[[200,250],[40,70],[30,50],[40,60],[40,60]],describe:fusionItem,
   options:'회수량 200~250cm/회전 · 릴링 +40~70%p · 릴링 미스 −30~50%p · 보물 발견 +40~60% · 보스 등장 +40~60%'},
  mobidonReel:{...mobidonTackle,name:'모비돈의 심장 릴',ranges:[[260,310],[60,90],[30,50],[30,50],[40,60]],describe:fusionItem,
   options:'회수량 260~310cm/회전 · 릴링 +60~90%p · 릴링 미스 −30~50%p · 보물 발견 +30~50% · 보스 등장 +40~60% · '+mobidonEffect},
  obsidianRod:{...obsidianTackle,name:'흑요석 로드',ranges:[[2800,3150],[75,95],[140,200],[30,50],[35,55],castleGuardRanges.obsidianRod],describe:fusionItem,
   options:'버티기 2,800~3,150 · 후킹 +75~95%p · 파워후킹 MAX 확률 +140~200% · 보물 발견 +30~50% · MAX 적중 시 즉사 35~55% · '+guardEffect(obsidianTackle)+' · '+obsidianEffect},
  crystalRod:{...castleTackle,name:'크리스탈 로드',ranges:[[2400,2700],[60,80],[120,180],[40,60],[30,60],castleGuardRanges.crystalRod],describe:fusionItem,
   options:'버티기 2,400~2,700 · 후킹 +60~80%p · 파워후킹 MAX 확률 +120~180% · 보물 발견 +40~60% · MAX 적중 시 즉사 30~60% · '+guardEffect(castleTackle)},
  crystalReel:{...castleTackle,name:'크리스탈 릴',ranges:[[240,290],[55,85],[30,50],[40,60],[40,60],castleGuardRanges.crystalReel],describe:fusionItem,
   options:'회수량 240~290cm/회전 · 릴링 +55~85%p · 릴링 미스 −30~50%p · 보물 발견 +40~60% · 보스 등장 +40~60% · '+guardEffect(castleTackle)}
 };
 function rollEpic(id,random=Math.random){
  if(!Object.hasOwn(epicEquipment,id))throw Error('등록되지 않은 에픽 장비입니다.');
  const values=epicEquipment[id].ranges.map(([low,high])=>low+Math.floor(random()*(high-low+1)));
  return [epicEquipment[id].keyPrefix||id,...values].join('_');
 }
 function epicItem(key){
  if(typeof key!=='string')return;
  const id=key.split('_',1)[0].replace(/^(knight|royalrod)v2$/,'$1');
  if(Object.hasOwn(rolledGear,id))return rolledItem(key);
  if(Object.hasOwn(epicEquipment,id)){
   const item=epicEquipment[id].describe(key);
   if(item)item.price=treasurePrice(item.level);
   return item;
  }
 }
 function fusionItem(key){
  if(typeof key!=='string'||!/^(?:(?:fusion|crystal)(?:Rod|Reel)|mobidonReel|obsidianRod)(?:_[1-9][0-9]{0,3}){5,6}$/.test(key))return;
  const [kind,...parts]=key.split('_'),values=parts.map(Number),{name,ranges}=epicEquipment[kind];
  const crystal=Object.hasOwn(crystalRecipes,kind),mobidon=kind==='mobidonReel',obsidian=kind==='obsidianRod';
  if(!crystal&&values.length!==ranges.length)return;
  if(values.some((v,i)=>v<ranges[i][0]||v>ranges[i][1]))return;
  // The original five stats still determine grade. Existing five-field
  // castle gear retains its original 15% guard even after an upgrade.
  const score=values.slice(0,5).reduce((sum,v,i)=>sum+(v-ranges[i][0])*(2100/(ranges[i][1]-ranges[i][0])),0);
  const grade=score>=8400?'S':score>=6300?'A':score>=4200?'B':'C';
  const tackle=crystal?castleTackle:obsidian?obsidianTackle:mobidon?mobidonTackle:{level:90};
  const common={name:name+' ['+grade+'등급]',grade,rank:13,trait:0,art:kind,...tackle};
  if(crystal||obsidian)common.reflectGuard=(values[5]??15)/100;
  const special=(common.reflectGuard?' · '+guardEffect(common):'')+(obsidian?' · '+obsidianEffect:mobidon?' · '+mobidonEffect:'');
  if(kind.endsWith('Rod')){
   const [rushLimit,hookBonus,maxBoost,find,instantKill]=values;
   return {...goods.ancientrod0,...common,blank:obsidian?'#272334':crystal?'#ccf5ff':'#143b47',trim:obsidian?'#ff6338':crystal?'#e9bb70':'#e5b955',rushLimit,hookBonus,maxBoost,find,instantKill,
    effect:'버티기 '+rushLimit+' · 후킹 +'+hookBonus+'%p · 파워후킹 MAX 확률 +'+maxBoost+'% · 보물 발견 +'+find+'% · MAX 적중 시 즉사 '+instantKill+'%'+special};
  }
  const [value,wind,miss,find,boss]=values;
  return {...goods.ancientreel0,...common,value,wind,miss,find,boss,
   effect:'릴 회수량 '+value+'cm/회전 · 릴링 +'+wind+'%p · 릴링 미스 −'+miss+'%p · 보물 발견 +'+find+'% · 보스 등장 +'+boss+'%'+special};
 }
 function royalRod(key){
  if(!/^royalrod(?:v2)?(?:_[1-9][0-9]{0,3}){5}$/.test(key))return;
  const values=key.split('_').slice(1).map(Number);
  // Grade the original rolls to keep existing equipment and market listings in the same grade.
  const legacy=key.startsWith('royalrod_'),ranges=legacy?legacyRodRanges:rodRanges;
  if(values.some((v,i)=>v<ranges[i][0]||v>ranges[i][1]))return;
  const points=values.reduce((sum,v,i)=>sum+(v-ranges[i][0])*(8400/(ranges[i][1]-ranges[i][0])),0);
  const grade=points>=33600?'S':points>=25200?'A':points>=16800?'B':'C';
  const [rushLimit,hookBonus,maxBoost,rolledFind,rolledStun]=values;
  const find=legacy?rolledFind+20:rolledFind;
  const stunSeconds=legacy?5+Math.round((rolledStun-3)*5/3):rolledStun;
  return {...goods.ancientrod0,name:'왕국기사의 로드 ['+grade+'등급]',grade,level:65,rank:13,trait:0,art:'royalRod',blank:'#ddd5b8',trim:'#729bba',rushLimit,hookBonus,maxBoost,find,stunSeconds,stunChance:rodStunChance,
   effect:'버티기 '+rushLimit+' · 후킹 +'+hookBonus+'%p · 파워후킹 MAX 확률 +'+maxBoost+'% · 보물 발견 +'+find+'% · MAX 적중 시 '+(rodStunChance*100)+'% 확률로 '+stunSeconds+'초 스턴'};
 }
 function knightItem(key){
  if(typeof key!=='string'||!/^knight(?:v2)?(?:_[1-9][0-9]{0,2}){5}$/.test(key))return;
  // Legacy keys keep their identity and grade while their two 5-20 bonuses double.
  const legacy=key.startsWith('knight_');
  const values=key.split('_').slice(1).map((v,i)=>Number(v)*(legacy&&i>=3?2:1));
  if(values.some((v,i)=>v<reelRanges[i][0]||v>reelRanges[i][1]))return;
  const [wind,miss,value,find,boss]=values;
  // All five range widths divide 120, so comparisons at grade boundaries are exact.
  const points=values.reduce((sum,v,i)=>{
   const [low,high]=reelRanges[i];
   return sum+(v-low)*(120/(high-low));
  },0);
  const grade=points>=480?'S':points>=360?'A':points>=240?'B':'C';
  return {name:'왕국기사의릴 ['+grade+'등급]',grade,type:'reel',style:'S',rank:13,level:45,treasure:true,trait:0,
   wind,miss,value,find,boss,art:'knightReel',effect:grade+'등급 · 에픽 스피닝 릴 · 릴링 +'+wind+'%p · 릴링 미스 −'+miss+'%p · 릴 회수량 '+value+'cm/회전 · 보물 발견 +'+find+'% · 보스 등장 +'+boss+'%'};
 }
 const canonicalAncient=id=>typeof id==='string'?id.replace(/^ancient(rod|reel)[12]$/,(_,type)=>'ancient'+type+'0'):id;
 // An inventory key can carry one forge stage, then one optional research prefix.
 const forgeLevel=id=>typeof id==='string'&&id.startsWith('forge')&&/^forge[1-7]_/.test(id)?Number(id[5]):0;
 const unforge=id=>forgeLevel(id)?id.slice(7):id;
 const forgeBonus=(level,stackable=false)=>Number.isInteger(level)&&level>=1&&level<=7?(level===7?50:level*4)*(stackable ? .5 : 1):0;
 function baseId(key){
  const id=unforge(key);
  return typeof id==='string'&&id.startsWith('lab_')?id.slice(4):id;
 }
 function forgeItemBonus(key){
  const level=forgeLevel(key);
  if(!level)return 0;
  const id=baseId(key),item=goods[id];
  return forgeBonus(level,item?.type==='acc'&&!singleAccessoryKind(id,item));
 }
 function labRate(key){
  const level=forgeLevel(key);
  const researched=typeof key==='string'&&key.startsWith('lab_',level?7:0);
  return (100+forgeItemBonus(key))*(researched?120:100)/10000;
 }
 const scaledValue=(value,rate)=>Math.round(value*rate*1e9)/1e9;
 const forgeEffectLimits=Object.freeze({instantLand:5,emergencyRecovery:10});
 // MAX is rolled separately. Only the instant landing roll uses these
 // ceilings. Keep the same ordering for the locker and both combat engines.
 const instantLandGrades=Object.freeze([
  ['일반',{},70],['챔피언',{champion:true},60],['보스',{boss:true},50],
  ['메가',{mega:true},60],['울트라',{ultra:true},30]
 ].map(([label,fish,percent])=>Object.freeze({
  label,fish:Object.freeze(fish),base:percent/100,strike:(percent+15)/100
 })));
 function instantLandGrade(fish){
  // Use the highest grade, including Mega bosses and paired catches.
  const rank=item=>item?.ultra?4:item?.mega?3:item?.boss?2:item?.champion?1:0;
  return fish?.doubleHit?Math.max(rank(fish),rank(fish.secondFish)):rank(fish);
 }
 function instantLandCap(c,fish,strike=activeWing(c)==='strike',grade=instantLandGrade(fish)){
  if(fish?.legacyInstantLand)return strike?1:.85;
  if(grade===3&&fish?.legacyMegaInstant)return strike?.55:.40;
  return instantLandGrades[grade][strike?'strike':'base'];
 }
 function instantLandRate(c,fish,points,strike){
  const grade=instantLandGrade(fish);
  const mega=grade===3&&!fish?.legacyInstantLand&&!fish?.legacyMegaInstant;
  const wing=strike?(fish?.legacyWingRates?3:2):1;
  return Math.min(instantLandCap(c,fish,strike,grade),points*wing*(mega?1.5:1)/100);
 }
 const combatLimits=Object.freeze({
  instantLandChance:instantLandGrades[0].base,strikeInstantLandChance:instantLandGrades[0].strike,maxHookStunChance:.95,holdStunChance:.9,
  reelMissFloor:.01,medicineMissReduction:.9,afterglowCombinedRecovery:2.4,
  reelRecoveryMultiplier:1.8,rodLimitMultiplier:1.6,periodicHealPerSecond:4,eclipseReduction:.45,
  windThreshold:3,windLimit:5,predatorWindLimit:6,minWindPayout:.30
 });
 // The reference loadout uses the same physical rolls, research and consumables.
 function withoutForge(c){
  return {...c,rod:unforge(c.rod),reel:unforge(c.reel),hat:unforge(c.hat),slots:c.slots.map(unforge)};
 }
 function afterglowBonuses(rate){
  const doubleChance=scaledValue(.5,rate);
  const doubleRecovery=1+doubleChance,chargedRecovery=1+scaledValue(.3,rate);
  const combinedRecovery=Math.min(combatLimits.afterglowCombinedRecovery,scaledValue(doubleRecovery,chargedRecovery));
  return {doubleChance,doubleRecovery,chargedRecovery,combinedRecovery};
 }
 // Spread the limited bonus across the forge stages, above the research value.
 function forgeLimited(value,rate,researched,limit){
  const researchRate=researched?1.2:1,base=scaledValue(value,researchRate);
  const maxForgeRate=forgeBonus(7)/100;
  const progress=(rate/researchRate-1)/maxForgeRate;
  return scaledValue(base+progress*Math.min(base*maxForgeRate,limit),1);
 }
 const instantLandBonus=(chance,rate,researched)=>forgeLimited(chance,rate,researched,forgeEffectLimits.instantLand);
 const accessoryInstantLand=(chance,item)=>instantLandBonus(chance,item?.enhancementRate||1,item?.labAccessory);
 const labCost=50000;
 // The inventory key belongs to one physical copy. The lifetime allowance belongs to its crafter.
 const enhancedItems=new Map();
 function labItem(key){
  const id=baseId(key);
  if(id===key||!id||key.length>90)return;
  if(enhancedItems.has(key))return enhancedItems.get(key);
  if(baseId(id)!==id||canonicalAncient(id)!==id||!Object.hasOwn(goods,id))return;
  const item=goods[id];
  if((!['rod','reel','acc'].includes(item.type)&&!item.canalKind)||item.fixedOptions)return;
  const stage=forgeLevel(key),lab=unforge(key)!==id,rate=labRate(key);
  const g=item.rolledKind?rolledItem(id,rate,lab):item.type==='acc'?enhancedAccessory(item,id,rate,lab):enhancedTackle(item,id,rate,lab);
  const name=g.name+(lab?' [강화 +20%]':'')+(stage?' [+'+stage+'강]':'');
  const result=Object.freeze({...g,name,lab,forgeLevel:stage,baseId:id});
  // Combat repeatedly looks up worn gear. Keep the cache bounded even for rolled epics.
  if(enhancedItems.size>=256)enhancedItems.delete(enhancedItems.keys().next().value);
  enhancedItems.set(key,result);
  return result;
 }
 function enhancedTackle(item,id,rate,lab){
  // The base stock key records the original epic rolls. Boost the effect fields only.
  const g={...item,art:item.art||id},lines=[];
  if(item.grade){
   g.grade=item.grade;
   lines.push('최초 '+item.grade+'등급 유지');
  }
  const percent=(label,n,unit='%')=>{if(n)lines.push(label+' +'+(Math.round(n*1000)/1000)+unit)};
  const v=x=>scaledValue(x,rate);
  if(item.type==='rod'){
   g.rushLimit=v(item.rushLimit??(id==='electricRod'?1500:item.rank===13?1900:1800));
   g.hookBonus=v(item.hookBonus??(id==='electricRod'?30:item.rank*3));
   lines.push('버티기 '+g.rushLimit);percent('후킹',g.hookBonus,'%p');
  }else{
   g.value=v(item.value);
   g.wind=v(item.wind??(id==='electricReel'?50:item.rank*2+item.value/12));
   g.miss=v(item.miss??(id==='electricReel'?20:item.rank*1.4));
   lines.push('릴 회수량 '+g.value+'cm/회전');percent('릴링',g.wind,'%p');lines.push('릴링 미스 −'+g.miss+'%p');
  }
  for(const [field,label] of [['maxBoost','파워후킹 MAX 확률'],['find','보물 발견'],['boss','보스 등장']]){
   if(item[field]){g[field]=v(item[field]);percent(label,g[field])}
  }
  if(item.stunSeconds){
   g.stunChance=Math.min(1,v(item.stunChance));
   lines.push('MAX 적중 시 '+scaledValue(100,g.stunChance)+'% 확률로 '+g.stunSeconds+'초 스턴');
  }
  const kill=item.instantKill||(id==='deepSeaRod'?20:id==='rainbowReel'?10:0);
  if(kill){g.instantKill=instantLandBonus(kill,rate,lab);lines.push('MAX 적중 시 즉사 '+g.instantKill+'%')}
  if(id==='afterglowRod'){
   const {doubleChance,doubleRecovery,combinedRecovery}=afterglowBonuses(rate);
   g.maxBoost=v(100);lines.push('MAX 확률 +'+g.maxBoost+'%','더블 MAX 확률 '+scaledValue(100,doubleChance)+'% (회수량 '+doubleRecovery+'배)','잔광 12초 충전 후 첫 파워후킹 회수량 +'+v(30)+'% · 더블 MAX와 동시 '+combinedRecovery+'배 · 미스 시 소모');
  }
  if(item.healthPenalty)lines.push('최대 체력 −'+item.healthPenalty+'%');
  if(item.reflectGuard)lines.push(guardEffect(item));
  if(id.startsWith('blackKnight'))lines.push('흑기사 세트 효과 유지');
  if(id.startsWith('staff'))lines.push('세트 장착 · 파손 면역');
  if(id.startsWith('electric'))lines.push('전동 세트 장착 · 후킹 미스 +5%p');
  if(id==='electricReel')lines.push(electricResetEffect);
  if(item.art==='mobidonReel')lines.push(mobidonEffect);
  if(item.art==='obsidianRod')lines.push(obsidianEffect);
  g.effect=lines.join(' · ');
  return g;
 }
 const canalRecipe=Object.freeze({serpentLeather:5}),canalCraftCost=100000;
 // Field order is the permanent stock format. Only the numeric rolls travel
 // with an item. The same descriptions drive both previews and owned copies.
 const canalItems={
  serpentBelt:{name:'바다뱀의 가죽벨트',type:'acc',
   fields:['canalLimit','canalRush','canalDrag','guard','shedSeconds'],
   ranges:[[20,40],[15,35],[15,35],[10,20],[2,5]],
   describe:g=>'로드 버티기 한도 +'+g.canalLimit+'% · 돌진 중 장력 증가량 −'+g.canalRush+'% · 드랙 거리 증가량 −'+g.canalDrag+'% · 카운터 무효 확률 '+g.guard+'% · 탈피 · 파이팅당 1회 스턴·속박 해제 후 '+g.shedSeconds+'초간 면역'},
  pearlNecklace:{name:'진주목걸이',type:'acc',dropChance:gearRate(.0015),
   fields:['canalHealth','canalHeal','find','blessing'],ranges:[[20,40],[10,20],[30,70],[30,50]],
   describe:g=>'최대 체력 +'+g.canalHealth+'% · 10초마다 체력 '+g.canalHeal+' 회복 · 보물 발견 +'+g.find+'% · 진주의 축복 · 체력 30% 이하에서 최대 체력의 '+g.blessing+'% 회복 (파이팅당 1회)'},
  ancientKnightRing:{name:'고대기사의 반지',type:'acc',dropChance:gearRate(.001),
   fields:['canalHook','maxBoost','canalMaxRecovery','guard','strike'],
   ranges:[[15,35],[70,130],[20,40],[10,20],[5,15]],
   describe:g=>'후킹 +'+g.canalHook+'%p · 파워후킹 MAX 확률 +'+g.maxBoost+'% · MAX 회수 거리 +'+g.canalMaxRecovery+'% · 카운터 무효 확률 '+g.guard+'% · 기사의 일격 · MAX 적중 시 '+g.strike+'% 확률로 회수 거리 2배'},
  overlordHelm:{name:'패왕의 투구',type:'hat',dropChance:gearRate(.0005),
   fields:['canalHealth','canalWind','maxBoost','guard','maxCap','firstRush'],
   ranges:[[20,40],[15,35],[70,130],[10,20],[1,3],[20,40]],
   describe:g=>'최대 체력 +'+g.canalHealth+'% · 릴링 +'+g.canalWind+'% · 파워후킹 MAX 확률 +'+g.maxBoost+'% · 카운터 무효 확률 '+g.guard+'% · MAX 확률 상한 +'+g.maxCap+'%p · 패왕의 위압 · 첫 돌진력 −'+g.firstRush+'%'}
 };
 for(const [kind,def] of Object.entries(canalItems)){
  def.art=kind;def.level=pointLevels.knightCanal;
  def.options=def.describe(Object.fromEntries(def.fields.map((key,i)=>[key,def.ranges[i].join('~')])));
 }
 // Store the two original percentages in the stock key. The 50% guard is fixed.
 const queenMirror={
  art:'queenMirror',name:'여왕의 거울',level:115,type:'acc',reflectGuard:.50,mirrorWearReduction:.30,
  fields:['mirrorHealth','find'],ranges:[[10,30],[10,30]],
  describe:g=>'카운터 무효 확률 50% (고정) · '+guardOutcome+' · 로드·릴 내구도 손실 30% 감소 (고정) · 최대 체력 +'+g.mirrorHealth+'% · 보물 발견 +'+g.find+'%'
 };
 queenMirror.options=queenMirror.describe({mirrorHealth:'10~30',find:'10~30'})+' · 두 수치는 획득 시 각각 결정 · 캐릭터당 1개 착용';
 const rolledGear=Object.freeze({...canalItems,queenMirror});
 const canalDrops=Object.values(canalItems).filter(def=>def.dropChance);
 function rollCanalItem(kind,random=Math.random){
  if(!Object.hasOwn(canalItems,kind))throw Error('등록되지 않은 수로 장비입니다.');
  return rollGear(canalItems[kind],random);
 }
 function rollGear(def,random){
  return [def.art,...def.ranges.map(([lo,hi])=>lo+Math.floor(random()*(hi-lo+1)))].join('_');
 }
 const rolledCache=new Map();
 function rolledItem(key,rate=1,lab=false){
  if(rate===1&&rolledCache.has(key))return rolledCache.get(key);
  if(!/^[A-Za-z]+(?:_[1-9][0-9]{0,2}){2,6}$/.test(key))return;
  const [kind,...digits]=key.split('_'),def=rolledGear[kind];
  if(!def||digits.length!==def.fields.length)return;
  const g={rolledKind:kind,art:kind,name:def.name,type:def.type,level:def.level,price:treasurePrice(def.level),
   epic:true,treasure:true,buybackOnly:true,enhancementRate:rate};
  if(def===queenMirror){
   g.reflectGuard=def.reflectGuard;
   g.mirrorWearReduction=def.mirrorWearReduction;
  }else g.canalKind=kind;
  if(g.type==='acc')g.singleEquipKind=kind;
  for(let i=0;i<digits.length;i++){
   const n=Number(digits[i]),[lo,hi]=def.ranges[i],field=def.fields[i];
   if(n<lo||n>hi)return;
   // Counter rolls follow the existing guard rules. Time and MAX caps are fixed.
   if(['guard','shedSeconds','maxCap'].includes(field))g[field]=n;
   else if(field==='blessing')g[field]=forgeLimited(n,rate,lab,forgeEffectLimits.emergencyRecovery);
   else g[field]=scaledValue(n,rate);
  }
  if(g.guard)g.reflectGuard=g.guard/100;
  g.effect=def.describe(g)+(g.type==='acc'?' · 캐릭터당 1개 착용':'');
  if(rate===1){
   if(rolledCache.size>=256)rolledCache.delete(rolledCache.keys().next().value);
   rolledCache.set(key,Object.freeze(g));
  }
  return g;
 }

 // Spellstones: immutable server-rolled stock keys. Values are canonical
 // integer tenths; normal attributes roll whole percentages, instant-land tenths.
 const spellstoneOptions=Object.freeze([
  ['강철','버티기 한도',[[1,2],[5,10],[10,20]],'%'],
  ['일격','후킹',[[1,2],[4,8],[8,15]],'%'],
  ['질풍','릴링',[[1,2],[4,8],[8,15]],'%'],
  ['생명','최대 체력',[[1,3],[5,10],[10,20]],'%'],
  ['투지','파워후킹 MAX 확률',[[3,5],[10,20],[20,40]],'%'],
  ['강타','MAX 회수 거리',[[1,3],[6,12],[12,25]],'%'],
  ['사신','즉사·랜딩 확률',[[.1,.3],[1,2],[2,5]],'%p'],
  ['충격','MAX 기본 스턴 확률',[[1,2],[3,5],[5,10]],'%p'],
  ['수호','반사 카운터 무효 확률',[[1,2],[3,5],[5,10]],'%p'],
  ['파도','돌진 장력 증가량 감소',[[1,2],[3,6],[6,12]],'%'],
  ['탐욕','보물 발견',[[3,5],[10,20],[20,40]],'%'],
  ['도전','보스 등장',[[3,5],[10,20],[20,40]],'%'],
  ['대물','대어 출현',[[1,3],[5,10],[10,20]],'%'],
  ['황금','물고기 정산',[[1,2],[3,6],[6,12]],'%'],
  ['지혜','낚시 경험치',[[1,2],[3,6],[6,12]],'%']
 ].map(row=>Object.freeze([row[0],row[1],Object.freeze(row[2].map(x=>Object.freeze(x))),row[3]])));
 const spellstoneDropChance=.05,spellstoneCache=new Map();
 const spellstoneSlots=c=>Array.from({length:2},(_,i)=>c?.spellstones?.[i]??null);
 function spellstoneRange(index,lv){
  if(!Number.isSafeInteger(lv)||lv<1||lv>200||!Number.isSafeInteger(index)||!spellstoneOptions[index])return null;
  const [, ,ranges]=spellstoneOptions[index],scale=index===6?10:1;
  const a=lv<=100?0:1,b=a+1,t=a?(lv-100)/100:(lv-1)/99;
  // Only the maximum grows with level. A high-level stone can still roll the Lv.1 minimum.
  return [Math.round(ranges[0][0]*scale)*10/scale,Math.round((ranges[a][1]+(ranges[b][1]-ranges[a][1])*t)*scale)*10/scale];
 }
 function spellstoneItem(id){
  if(typeof id!=='string'||id.length>80||!/^spellstone_[1-9][0-9]{0,2}(?:_(?:0|[1-9][0-9]?)-[1-9][0-9]{0,2}){1,4}$/.test(id))return;
  if(spellstoneCache.has(id))return spellstoneCache.get(id);
  const [,lvText,...entries]=id.split('_'),lv=Number(lvText);
  if(lv>200)return;
  const seen=new Set(),options=[];
  for(const entry of entries){
   const [index,value]=entry.split('-').map(Number),range=spellstoneRange(index,lv);
   if(!range||seen.has(index)||value<range[0]||value>range[1]||index!==6&&value%10!==0)return;
   seen.add(index);options.push(Object.freeze({index,value:value/10}));
  }
  const first=options[0],effect=options.map(({index,value})=>spellstoneOptions[index][1]+(index===9?' −':' +')+value+spellstoneOptions[index][3]).join(' · ');
  const result=Object.freeze({name:spellstoneOptions[first.index][0]+'의 주문석',type:'spellstone',level:lv,art:'spellstone_'+first.index,
   spellstone:true,options:Object.freeze(options),effect:effect+' · 보스 드랍 · 착용 Lv.'+lv+' · 거래 가능 · 강화 불가',epic:true,treasure:true,buybackOnly:true,fixedOptions:true,price:0});
  if(spellstoneCache.size>=256)spellstoneCache.delete(spellstoneCache.keys().next().value);
  spellstoneCache.set(id,result);return result;
 }
 function spellstoneLevelBand(loc,c){
  const noBoss=new Set(['descendantsSea','darkSea','poseidonSea','kuwaIsland','oceanLight','lostSouls']);
  const lo=pointLevels[loc],cap=level(c);
  if(!lo||cap<lo||noBoss.has(loc))return null;
  // The next higher recommended point starts the next range; Home reaches Lv.200.
  const next=Math.min(201,...Object.entries(pointLevels).filter(([key,n])=>!noBoss.has(key)&&n>lo).map(([,n])=>n));
  return [lo,Math.min(cap,next-1,200)];
 }
 function rollSpellstone(loc,c,rand=Math.random){
  const band=spellstoneLevelBand(loc,c);if(!band)return null;
  const pick=n=>Math.min(n-1,Math.max(0,Math.floor(rand()*n)));
  const lv=band[0]+pick(band[1]-band[0]+1),r=rand();
  const count=r<.4?1:r<.7?2:r<.9?3:4;
  const pool=spellstoneOptions.map((_,i)=>i),extra=[];
  for(let i=0;i<count;i++){
   const index=pool.splice(pick(pool.length),1)[0],range=spellstoneRange(index,lv),step=index===6?1:10;
   extra.push(index+'-'+(range[0]+pick((range[1]-range[0])/step+1)*step));
  }
  return 'spellstone_'+lv+'_'+extra.join('_');
 }
 function spellstoneBonus(c,index,fish){
  // Exclude versioned timed battles, wall trials, and their historical replays.
  if(fish&&(timedTrial(fish.loc)||fish.dark||fish.legacyReeling!==undefined||fish.wall))return 0;
  let total=0;
  for(const id of spellstoneSlots(c)){
   const stone=spellstoneItem(id);if(!stone)continue;
   total+=stone.options.find(o=>o.index===index)?.value||0;
  }
  return Math.round(total*10)/10;
 }
 const spellstoneRate=(c,index,fish)=>1+spellstoneBonus(c,index,fish)/100;
 function normalizeSpellstoneSlots(s,stock){
  const used=new Map();
  for(const h of Object.values(s.crew)){
   h.spellstones=spellstoneSlots(h).map(id=>{
    const item=spellstoneItem(id),qty=(used.get(id)||0)+1;
    if(!item||item.level>level(h)||qty>(stock.bag[id]||0))return null;
    used.set(id,qty);return id;
   });
  }
 }
 // A single roll is attached after the server's preexisting exclusive loot
 // resolution. It becomes inventory only when the corresponding boss lands.
 function stageSpellstoneReward(result,loc,c,rand){
  if(timedTrial(loc))return;
  if(result.homeSource&&timedTrial(result.homeSource))return;
  for(let f=result;f;f=f.nextFight){
   const b=landedFish(f).find(x=>x.boss===true);
   if(!b&&!(loc==='tradeHarbor'&&f.harbor))continue;
   if(rand()<spellstoneDropChance){
    const key=rollSpellstone(loc,c,rand);
    if(key)(f.kingdomDrops??=[]).push(key);
   }
   return;
  }
 }
 // Use integer hundredths so small per-fish XP increments do not disappear.
 function spellstoneCatchXp(c,xp,percent){
  if(!Number.isSafeInteger(xp)||!Number.isSafeInteger(percent)||percent<=0||percent>24)return xp;
  const prior=Number.isInteger(c.spellstoneXpCarry)&&c.spellstoneXpCarry>=0&&c.spellstoneXpCarry<100?c.spellstoneXpCarry:0;
  const extra=prior+xp*percent;
  c.spellstoneXpCarry=extra%100;
  return xp+Math.floor(extra/100);
 }
 const goods=new Proxy({},{
  get(target,key){return target[canonicalAncient(key)]??spellstoneItem(key)??epicItem(key)??labItem(key)},
  getOwnPropertyDescriptor(target,key){
   const stored=Object.getOwnPropertyDescriptor(target,key);
   if(stored)return stored;
   const value=spellstoneItem(key)??epicItem(key)??labItem(key);
   if(value)return {value,configurable:true,enumerable:true};
  }
 });
 // Shop spinning gear in model-number order. The row index also determines saved IDs.
 // [required level, rank, rod rush limit, reel recovery (cm)]
 const ordinaryTiers=[
  [ 1,   2,   35,  80],
  [ 5, 2.6,   55,  85],
  [10, 3.2,   80,  90],
  [15, 3.8,  115,  95],
  [20, 4.5,  160, 100],
  [25, 5.2,  225, 105],
  [30,   6,  315, 110],
  [35, 6.8,  430, 116],
  [40, 7.6,  575, 122],
  [45, 8.4,  750, 128],
  [50, 9.2,  930, 135],
  [55,  10, 1120, 143],
  [60,10.6, 1300, 151],
  [70,11.3, 1480, 160],
  [80,  12, 1650, 170],
  [90,12.5, 1800, 180],
  [100, 13, 1850, 185],
  [110,13.4,1900, 190],
  [120,13.8,1950, 195],
  [130,14.2,2000, 200],
  [140,14.6,2050, 205],
  [150, 15, 2100, 210],
  [160,15.5,2150, 215],
  [170, 16, 2200, 220],
  [180,16.5,2250, 225],
  [190, 17, 2300, 230],
  [200,17.5,2350, 235]
 ];
 const ordinaryModels={rod:"SR",reel:"SP"};
 const finishes=['#445466','#334f5e','#495463','#453859','#165367','#404451','#383342','#324c66','#293b49','#181f33','#163e52',
  '#1b5267','#334871','#453961','#643254','#753736','#80603e','#355646','#126467','#205690','#544585','#7394ad'];
 const threads=['#99a5a8','#4296a4','#bd9361','#8652a2','#77b8c5','#6b83a7','#b88740','#7499ac','#baa971','#d3aa5c'];
 const ordinaryPrices=[1500,2500,4000,6200,9000,12500,17000,23000,30000,39500];
 for(const type of ['rod','reel'])for(const [i,[level,rank,rushLimit,recovery]] of ordinaryTiers.entries()){
  const high=i>=10,baseIndex=high?i-5:i,id=type+'S'+baseIndex+(high?'High':'');
  const priceBase=ordinaryPrices[high?9:baseIndex]+(type==='rod'?200:0);
  const g={name:'BABA '+ordinaryModels[type]+' '+((i+1)*1000),type,style:'S',ordinary:true,rank,level,trait:0,
   price:high?Math.round(priceBase*(108+(i-10)*8)/100):priceBase,value:type==='rod'?75+i*15:recovery};
  if(type==='rod')Object.assign(g,{rushLimit,blank:finishes[baseIndex],trim:high?'#e6b966':threads[baseIndex],length:.92+Math.min(baseIndex,10)*.011+.018,diameter:.75+Math.min(350,g.value)/480});
  else if(high){
   g.art='reelS'+Math.min(baseIndex,9);
   // Explicit wind enables cm-per-turn scaling above the legacy 180 cm baseline.
   if(level>=100)g.wind=rank*2+recovery/12;
  }
  goods[id]=g;
 }
 const standardJigs=[
  ['숏지그',0,'챔질 성공 시간 +5%'],
  ['슬로우지그',400,'버티기 중 장력 상승량 −10%'],
  ['롱지그',900,'릴링 회수 거리 +8%'],
  ['세미롱지그',1600,'릴링 회수 거리 +4% · 버티기 중 장력 상승량 −5%'],
  ['텅스텐 지그',2500,'릴링 미스 확률 −20%']
 ];
 standardJigs.forEach(([name,price,effect],i)=>goods['j'+i]={name,type:'jig',price,level:1,effect});
 const charms=['행운의 펜던트','심해의 목걸이','행운의 반지','미스터리 나침반','무지개 원석','황금바늘','잊혀진 낚시도서'];
 charms.forEach((name,i)=>goods['a'+i]={name,type:'acc',price:[8000,25000,12000,20000,16000,15000,18000][i],level:1});
 const breadEffects={power:'파워후킹 미스 확률 −15%p',luck:'대어 확률 +50%'};
 const breads={plain:['일반 빵',30,'스태미나 +5'],power:['파워빵',120,breadEffects.power+' · 자동 사용 · 파워 스태미나 우선'],luck:['행운의 빵',150,breadEffects.luck+' · 자동 사용']};
 // A pet is an account companion. Separate it from the marketable gear,
 // crafting ingredients and bread, with one stamina meter per companion.
 // Same thresholds as the crew. Only round the label, never the roll.
 const petLevelSteps=lv=>Math.min(maxLevel,Math.max(1,lv))-1;
 const petCapBonus=lv=>(1+4*petLevelSteps(lv)/(maxLevel-1))/100;
 const petEffect=bonus=>'파워후킹 MAX 상한 +'+Number((bonus*100).toFixed(2))+'%p';
 const companion=name=>Object.freeze({name,skill:'결정적 한방',effect:petEffect(petCapBonus(1))});
 const pets=Object.freeze({
  kkoko:companion('김꼬꼬'),pair:companion('팽이달이'),geumju:companion('금주'),tan:companion('김탄'),
  bbaggu:companion('빡구'),daol:companion('다올'),kkul:companion('꿀'),bokgil:companion('복길이')
 });
 const petPrice=100000,petFoodPrice=breads.plain[1]*2,foodPurchaseLimit=1000;
 const foodPurchaseLimitMessage='계정당 종류별 최대 '+foodPurchaseLimit.toLocaleString('ko-KR')+'개까지 보유할 수 있어요.';
 // Account aggregate. Meals remain per character; partially used meals still count as one serving.
 function foodHolding(state,kind,id){
  const crew=Object.values(state?.crew||{});let total=0;
  const add=n=>{if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(total+n))total=Infinity;else total+=n;};
  for(const c of crew){
   if(kind==='bread')add(c.bread?.[id]??0);
   else if(kind==='petFood')add(c.pets?.food??0);
   else if(kind==='meal'){
    if(c.meal?.id===id&&c.meal.left>0)add(1);
    for(const m of c.mealQueue||[])if(m.id===id)add(m.qty);
   }else return Infinity;
  }
  return total;
 }
 const foodPurchaseRoom=(state,kind,id)=>Math.max(0,foodPurchaseLimit-foodHolding(state,kind,id));
 function checkFoodPurchase(state,kind,id,qty){
  if(qty>foodPurchaseRoom(state,kind,id))throw Error(foodPurchaseLimitMessage);
 }
 const petState=c=>c?.pets??{owned:{},active:null,food:0};
 // Stamina remains in owned. Older pets have no experience entry until their first reward.
 function petXp(c,id){
  const xp=c?.pets?.xp?.[id];
  return Number.isSafeInteger(xp)&&xp>=0?xp:0;
 }
 function petLevel(c,id){return levelAtXp(petXp(c,id),levelXp)}
 function petProgress(c,id){
  const xp=petXp(c,id),lv=levelAtXp(xp,levelXp),maxed=lv===maxLevel;
  const from=xpForLevel(lv),bonus=petCapBonus(lv);
  return {level:lv,xp,maxed,earned:maxed?1:xp-from,required:maxed?1:xpForLevel(lv+1)-from,
   bonus,effect:petEffect(bonus)};
 }
 function grantPetXp(stock,id,amount){
  if(!Number.isSafeInteger(amount)||amount<=0||!Object.hasOwn(pets,id)||!Object.hasOwn(stock?.pets?.owned??{},id))return;
  const ledger=stock.pets.xp??={};
  ledger[id]=petXp(stock,id)+amount;
 }
 function readyPet(c){
  const stock=c?.pets,id=stock?.active;
  return id&&Object.hasOwn(pets,id)&&Object.hasOwn(stock.owned,id)&&
   (stock.owned[id]>0||stock.food>0)?id:null;
 }
 function petCommand(s,c,op,id,slot){
  const stock=petState(c);
  if(op==='buyPetFood'){
   if(id!=='petFood'||!Number.isSafeInteger(slot)||slot<1||!Number.isSafeInteger(stock.food+slot))
    throw Error('펫 먹이 수량을 확인해 주세요.');
   checkFoodPurchase(s,'petFood',id,slot);
   const amount=petFoodPrice*slot;
   if(!Number.isSafeInteger(amount)||!Number.isSafeInteger(c.coins)||amount>c.coins)throw Error('코인이 부족해요.');
   c.coins-=amount;
   stock.food+=slot;
  }else{
   if(typeof id!=='string'||!Object.hasOwn(pets,id)||slot!==1)throw Error('펫을 확인해 주세요.');
   const owned=Object.hasOwn(stock.owned,id);
   if(op==='buyPet'){
    if(owned)throw Error('이미 보유한 펫입니다.');
    if(!Number.isSafeInteger(c.coins)||c.coins<petPrice)throw Error('코인이 부족해요.');
    c.coins-=petPrice;
    stock.owned[id]=20;
   }else{
    if(!owned)throw Error('보유하지 않은 펫입니다.');
    if(op==='unequipPet'&&stock.active!==id)throw Error('동반 중인 펫을 확인해 주세요.');
    stock.active=op==='equipPet'?id:null;
   }
  }
  c.pets=stock;
 }
 function spendPetStamina(c,id){
  if(!id)return;
  const stock=c.pets;
  if(stock.owned[id]===0){
   stock.food--;
   stock.owned[id]=5;
  }
  stock.owned[id]--;
 }
 // Ordinary catches freeze the selected companion on the ticket; the timed
 // trial stores it in its angler snapshot. A sleeping pet gives no bonus.
 function fightPet(c,fish){
  if(fish?.pet!==undefined)return fish.pet;
  if(c?.tripPet!==undefined)return c.tripPet;
  // A previously issued ticket without a pet cannot inherit today's slot.
  if(fish?.hero&&fish.loc)return null;
  return readyPet(c);
 }
 // One signed percentage supplies both the bakery label and the combat multiplier.
 const loaf=(title,species,need,area,stat,percent,kind='normal')=>
  [title,species,need,stat+' '+(percent<0?'−':'+')+Math.abs(percent)+'%',area,kind,percent/100];
 const bossLoaf=(title,species,area,stat,percent)=>loaf(title,species,5,area,stat,percent,'boss');
 const events={
  braid:['릴링 꽈배기','우럭',3,'릴링 미스 확률 −1%p'],bean:['후킹 단팥빵','참돔',4,'파워후킹 미스 확률 −1%p'],
  walnut:['버티기 호두빵','방어',3,'돌진 중 줄 방출량 −2%'],salt:['광어 소금빵','광어',4,'릴링 회수 거리 +1%'],
  croissant:['농어 크루아상','농어',4,'돌진 직후 릴링 미스 확률 −1%p'],chocolate:['참치 초코빵','참치',2,'후킹 최대 회수 거리 +2%'],
  cheese:['감성돔 치즈빵','감성돔',4,'후킹 최소 회수 거리 +1%'],roll:['대구 모닝빵','대구',4,'드랙 장력 감소 속도 +1%'],
  baguette:['민어 바게트','민어',3,'돌진 장력 증가 속도 −1%'],cream:['한치 크림빵','한치',5,'릴링 장력 증가 속도 −1%'],
  swordFougasse:['황새치 푸가스', '황새치', 3, '입질 챔질 가능 시간 +2%', '스킬라의 해협 Lv.40'],
  eelTwist:['붕장어 꼬임빵', '유럽붕장어', 3, '버티기 중 장력 증가 속도 −1%', '스킬라의 해협 Lv.40'],
  rayPita:['가오리 피타', '매가오리', 3, '드랙 장력 감소 속도 +1%', '스킬라의 해협 Lv.40'],
  gearBun:['황동 톱니빵', '기계 고등어', 3, '릴링 회수 거리 +1%', '로봇섬 Lv.55'],
  lanternChoux:['초롱 슈', '기계 초롱아귀', 3, '릴링 장력 증가 속도 −1%', '로봇섬 Lv.55'],
  coralLoaf:['산호 식빵', '산호광어', 3, '후킹 최소 회수 거리 +1%', '가라앉은 왕국 Lv.65'],
  knightScone:['기사의 스콘', '기사방어', 3, '로드 버티기 한도 +1%', '가라앉은 왕국 Lv.65'],
  beaconBrioche:['등불 브리오슈', '등불우럭', 3, '돌진 장력 증가 속도 −1%', '절망의 등대섬 Lv.73'],
  mistBagel:['해무 베이글', '해무붕장어', 3, '후킹 최대 회수 거리 +1%', '절망의 등대섬 Lv.73'],
  moonPie:['초승달 파이', '낫날환도상어', 3, '물고기 정산가 +1%', '절망의 등대섬 Lv.73'],
  // Smaller pools supply more fish per outing. The island has 100 possible catches.
  inkBun:loaf('문어 먹물빵','문어',4,'낚시터 Lv.1','드랙 장력 감소 속도',1),
  coralTart:loaf('붉바리 딸기타르트','붉바리',4,'갯바위 Lv.10','후킹 최소 회수 거리',1),
  grouperRoll:loaf('자바리 버터롤','자바리',3,'심해 Lv.15','버티기 중 장력 증가 속도',-1),
  flyingBun:loaf('날치 바람빵','날치',3,'풍차 마을 앞바다 Lv.25','릴링 회수 거리',1.5),
  pistonPretzel:loaf('태엽 프레첼','기계 타폰',3,'로봇섬 Lv.55','드랙 사용 시 거리 증가량',-1.5),
  silverLoaf:loaf('은갑 식빵','은갑청어',3,'백각기사의 침수 성문 Lv.80','로드 버티기 한도',2),
  moonRibbon:loaf('달갈기 리본빵','달갈기갈치',3,'몽환의 섬 Lv.85','돌진 장력 증가 속도',-2),
  scarletMuffin:loaf('붉은눈 머핀','붉은눈고래상어',3,'심연의 흑해 Lv.90','최대 체력',2),
  peachDanish:loaf('복숭아 데니시','복숭아바리',2,'후손들의 섬 Lv.95','릴링 파워',2.5),
  spiralPie:loaf('왕국 나선파이','왕국나선앵무조개',2,'후손들의 섬 Lv.95','후킹 최대 회수 거리',2.5),
  // Strait bosses are paid out immediately as coins and cannot be deposited.
  kingEelTwist:bossLoaf('뱀장어 왕꽈배기','대왕뱀장어','낚시터 Lv.1','입질 챔질 가능 시간',3),
  titanBun:bossLoaf('대왕돗돔 밤빵','대왕돗돔','심해 Lv.15','최대 체력',3),
  galeCroissant:bossLoaf('폭풍 크루아상','폭풍돛새치','풍차 마을 앞바다 Lv.25','파워후킹 회수 거리',3),
  krakenBraid:bossLoaf('크라켄 매듭빵','크라켄','미스터리 섬 Lv.30','드랙 장력 감소 속도',3),
  armorRye:bossLoaf('장갑상어 호밀빵','심연의 장갑상어','로봇섬 Lv.55','버티기 중 장력 증가 속도',-3.5),
  crownBrioche:bossLoaf('백철 왕관빵','왕좌의 백철갑상어','가라앉은 왕국 Lv.65','로드 버티기 한도',3.5),
  morayRoll:bossLoaf('등대지기 롤케이크','등대지기 대왕곰치','절망의 등대섬 Lv.73','릴링 장력 증가 속도',-4),
  ivoryHorn:bossLoaf('백각 소라빵','성문지기 백각일각고래','백각기사의 침수 성문 Lv.80','드랙 사용 시 거리 증가량',-4),
  dreamChiffon:bossLoaf('몽환 무지개시폰','몽환섬지기','몽환의 섬 Lv.85','릴링 파워',4),
  abyssChoux:bossLoaf('검은 해마 슈','검은 해마','심연의 흑해 Lv.90','돌진 장력 증가 속도',-5)
 };
 function breadIngredientMatches(id,fish){
  const row=events[id];
  if(!fish||!Object.hasOwn(events,id)||row[1]!==fish.name)return false;
  // Older saves only marked champions. These boss names never occur in ordinary pools.
  return row[5]==='boss' ? fish.boss===true||fish.boss===undefined : !fish.boss;
 }
 for(const type of ['rod','reel'])goods['ancient'+type+'0']={name:type==='rod'?'고대의 낚싯대':'고대의 릴',type,style:'S',rank:12,value:180,level:20,treasure:true,trait:0,blank:'#45465e',trim:'#e3bb70',length:1.03,diameter:1.12};
 for(const [id,name] of [['rustRod','녹슨 낚싯대'],['rustReel','녹슨 릴']])goods[id]={name,type:'scrap',price:500,treasure:true};
 goods.jLarge={name:'대물 유혹 지그',type:'jig',price:6500,level:1,papa:true,effect:'대어 확률 +50%',art:'j3'};
 goods.jBoss={name:'심해의 보스 지그',type:'jig',price:10000,level:1,papa:true,effect:'보스 출현 확률 +30%',art:'j4'};
 for(const [id,name] of Object.entries(gemNames))goods[id]={name,type:'part',level:1,price:0,effect:(id==='sapphireGem'?'침수 성문·몽환의 섬·심연의 흑해·후손들의 섬 드롭 (흑해로 가는 길에서는 원래 서식지 기준) · 왕국기사의 로드 조립 재료':'왕국기사의 릴·로드 조립 재료')+` · 집성 장비와 학자의 텅스텐 지그 제작 시 장비당 20개 · 골목길 구매 ${gemBuyPrice(id).toLocaleString('ko-KR')}코인 / 판매 ${gemSellPrice}코인`};
 // Drop material only. Keep it out of gemNames, which is the alley's stock list.
 goods.forgeStone={name:'강화석',type:'part',level:1,price:0,
  effect:'빈 나스르의 부탁을 제외한 모든 포인트에서 획득 · Mr.대장간에서 목표 강화 단계당 1개 사용 · 개당 '+forgeStoneSellPrice+'코인에 판매 가능'};
 goods.machineHeart={name:'기계 심장',type:'part',art:'machineHeart',level:1,price:0,bound:true,
  effect:'과학자들의 섬 · 포식왕 모비돈 랜딩 시 '+machineHeartChance*100+'% 확률로 1개 획득 · 모비돈의 심장 릴 제작 재료 · 거래 불가'};
 goods.smithHammer={name:'대장장이의 잃어버린 망치',type:'part',art:'smithHammer',level:1,price:0,bound:true,
  effect:'화산섬의 비밀 · 일반 어종 '+volcanoRules.hammerChance*100+'%, 이그니온 '+volcanoRules.bossHammerChance*100+'% · '+volcanoRules.hammerPity+'회 성공 안에 확정 획득 · 화산 마을 대장간 영구 개방 · 제작 시 유지 · 거래 불가'};
 goods.serpentLeather={name:'바다뱀 가죽조각',type:'part',art:'serpentLeather',level:1,price:0,bound:true,
  effect:'거대 바다뱀을 낚으면 1개 확정 · 조드에게 '+canalRecipe.serpentLeather+'개와 10만 코인을 주면 바다뱀의 가죽벨트 제작 · 거래 불가'};
 goods.obsidian={name:'흑요석',type:'part',art:'obsidian',level:1,price:0,bound:true,
  effect:'화산섬의 비밀 · 일반 어종 랜딩 성공 시 출조당 '+volcanoRules.obsidianChance*100+'% 확률로 1개 · 보스는 '+volcanoRules.bossObsidian+'개 확정 · 흑요석 로드 제작 시 '+obsidianRecipe.obsidian+'개 · 거래 불가'};
 for(const id of ['tungstenGem','diamondGem'])goods[id].effect+=' · 모비돈의 심장 릴 제작 시 '+mobidonRecipe[id]+'개';
 goods.tranium={name:'트라니륨',type:'part',level:1,price:0,effect:'후손들의 섬 일반 낚시에서만 획득 · 왕국의 집성 로드·릴과 학자의 텅스텐 지그 제작 시 장비당 20개 · 모비돈의 심장 릴 제작 시 '+mobidonRecipe.tranium+'개 · 상점 구매·판매 불가'};
 for(const [id,name] of Object.entries({whiteQuartz:'백수정',blackQuartz:'흑수정',amethyst:'자수정',roseQuartz:'장미수정'})){
  goods[id]={name,type:'part',art:id,level:1,price:0,
   effect:'크리스탈성 뿔고래 한 마리당 수정 2~3개 · 네 종류 모두 같은 확률 · 크리스탈 연구실 제작 재료 · 로드 '+crystalRecipes.crystalRod[id]+'개 / 릴 '+crystalRecipes.crystalReel[id]+'개 · 상점 구매·판매 불가'};
 }
 function registerGuardAccessory(id,name,stats){
  const [min,max]=castleGuardRanges[id];
  for(let guard=min;guard<=max;guard++){
   const key=castleAccessoryKey(id,guard);
   goods[key]={name:name+' (카운터 무효 확률 '+guard+'%)',art:id,type:'acc',treasure:true,...stats,
    singleEquipKind:id,reflectGuard:guard/100};
  }
  goods[id].previewName=name;
 }
 registerGuardAccessory('raulRing','라울의 수호 반지',castleTackle);
 registerGuardAccessory('museNecklace','뮤즈의 공명 목걸이',castleTackle);
 // The artisan consumes one of each material. Only the two accessories
 // roll randomly; neither they nor the four garments enter the auction.
 const glacierMaterials=Object.freeze(['whaleLeather','whaleBaleen']);
 const glacierAccessories=Object.freeze(['orcaTooth','whaleWing']);
 const glacierRecipes=Object.freeze(['snowHat','snowShirt','snowPants','snowBoots']);
 const glacierItem={level:pointLevels.glacierRoad,treasure:true,epic:true,buybackOnly:true};
 const snowBonus='설원 2부위 체력 소모 −10% · 3부위 파워후킹 MAX 확률 +50% · 4부위 결빙 면역 및 파워후킹 재사용 시간 1초 감소 (누적)';
 function snowCount(c){
  return Number(c?.hat==='snowHat')+Number(c?.shirt==='snowShirt')+Number(c?.pants==='snowPants')+Number(c?.boots==='snowBoots');
 }
 for(const [id,name,boss] of [['whaleLeather','고래가죽','범고래'],['whaleBaleen','고래수염','흰긴수염고래']]){
  goods[id]={name,type:'part',art:id,level:1,price:0,
   effect:'빙하의 길 · '+boss+' 랜딩 시 1개 확정 · 이누이트 장인에게 고래가죽과 고래수염 1개씩 전달하면 설원 방한복 1부위 제작'};
 }
 goods.orcaTooth={...glacierItem,name:'범고래의 이빨',type:'acc',art:'orcaTooth',singleEquipKind:'orcaTooth',maxBoost:80};
 goods.whaleWing={...glacierItem,name:'수염고래의 날개',type:'acc',art:'whaleWing',singleEquipKind:'whaleWing'};
 for(const [id,type,name,effect] of [
  ['snowHat','hat','설원 모자','최대 체력 +20% · 릴링 미스 확률 −20% · 보스 등장 +50%'],
  ['snowShirt','shirt','설원 상의','로드 버티기 한도 +25% · 후킹 +15%p · 첫 돌진 중 장력 증가량 −30%'],
  ['snowPants','pants','설원 하의','10초마다 체력 12 회복 · 드랙 사용 시 거리 증가량 −25% · 체력 50% 이하 시 최대 체력의 30% 회복 (파이팅당 1회)'],
  ['snowBoots','boots','설원 부츠','릴링 +15% · 보물 발견 +50% · 돌진 종료 후 5초간 릴링 회수량 +30%']
 ])goods[id]={...glacierItem,name,type,art:id,effect:'에픽 의류 · '+effect+' · '+snowBonus};
 goods.ignionScale={name:'이그니온의 비늘',type:'part',art:'ignionScale',level:1,price:0,bound:true,
  effect:'화산섬의 비밀 · 화산왕 이그니온 랜딩 시 1개 확정 · 이그니온 의류 제작 재료 · 거래 불가'};
 const ignionItem={level:pointLevels.volcanoIsland,bound:true,treasure:true,epic:true,buybackOnly:true,fixedOptions:true};
 for(const [id,type,name,effect] of [
  ['ignionHat','hat','모자','최대 체력 +20% · 파워후킹 MAX 확률 +75%'],
  ['ignionShirt','shirt','상의','로드 버티기 한도 +30% · 후킹 +20%p'],
  ['ignionPants','pants','하의','10초마다 체력 15 회복 · 드랙 사용 시 거리 증가량 −20%'],
  ['ignionBoots','boots','신발','릴링 +20% · 보물 발견 +40%']
 ])goods[id]={...ignionItem,name:'이그니온의 '+name,type,art:id,effect:'에픽 의류 · '+effect+' · '+ignionSetEffect+' · 거래 불가'};
 goods.ignionHat.maxBoost=75;
 const soulGear=Object.freeze(['soulHat','soulShirt','soulPants','soulBoots']);
 const soulSetEffect='4종 착용 시 천사 의상 적용 · 백금빛 오로라 · 파워후킹 MAX 확률 +100% · MAX 상한 +4%p';
 const soulRules=Object.freeze({rosaryChance:itemRate(.01),pieceChance:gearRate(.001)});
 const soulSet=c=>c?.hat==='soulHat'&&c.shirt==='soulShirt'&&c.pants==='soulPants'&&c.boots==='soulBoots';
 const soulForm=c=>soulSet(c)?(c.hero==='nami'||c.hero==='robin'?'ivory':'guardian'):null;
 for(const [id,type,name,effect] of [
  ['soulHat','hat','머리띠','최대 체력 +30% · 릴링 +30% · 릴링 미스 확률 −30%'],
  ['soulShirt','shirt','상의','로드 버티기 한도 +40% · 파워후킹 MAX 확률 +100% · MAX 적중 시 즉사 확률 25%'],
  ['soulPants','pants','하의','10초마다 체력 20 회복 · 드랙 사용 시 거리 증가량 −30%'],
  ['soulBoots','boots','신발','보물 발견 확률 +120% · 릴링 +10%']
 ])goods[id]={name:'천사의 '+name,type,art:id,level:pointLevels.lostSouls,bound:true,treasure:true,epic:true,
  buybackOnly:true,fixedOptions:true,effect:'에픽 의류 · '+effect+' · '+soulSetEffect+' · 거래 불가'};
 // These two entries are character entitlements, never stock in the shared bag.
 goods.angelRosary={name:'천사의 묵주',art:'angelRosary',type:'part',level:pointLevels.lostSouls,price:0,bound:true,
  effect:'잃어버린 영혼 · 로빈슨의 지도와 나침반을 가지고 미카엘에게 돌려주세요. 캐릭터 귀속'};
 goods.polarSeal={name:'북극성의 증표',art:'polarSeal',type:'master',level:maxLevel,price:0,bound:true,fixedOptions:true,legendary:true,
  effect:'전설 · 마스터 전용 · 체력·릴링·버티기 +30% · 파워후킹 MAX 확률 +100% · MAX 상한 +3%p · 보물 발견 +100% · 별의 인도 하루 1회 · 거래·우편·판매·강화 불가'};
 // Online play uses the full account journal, including discoveries made by
 // other crew. For offline play require every exact location/species key.
 const journalPoints=Object.keys(pointLevels).filter(key=>key!=='homecoming');
 function earnedPointBadges(c){
  if(!c)return [];
  if(Array.isArray(c.journalBadges))return journalPoints.filter(id=>c.journalBadges.includes(id));
  // Offline characters use their own exact discoveries.
  if(typeof waters==='undefined'||!c.seen)return [];
  return journalPoints.filter(id=>waters[id]?.length&&waters[id].every(name=>c.seen[id+'/'+name]===true));
 }
 function isMaster(c){
  if(!(c?.xp>=heroThresholds(c)[maxLevel]))return false;
  if(typeof c.journalComplete==='boolean')return c.journalComplete;
  return !!c.seen&&typeof waters!=='undefined'&&journalPoints.every(key=>
   waters[key]?.length&&waters[key].every(name=>c.seen[key+'/'+name]===true));
 }
 // Qualification grants one auto-equipped seal. A free slot survives ordinary
 // gear changes and never consumes one of the four accessory slots.
 const hasPolarSeal=c=>isMaster(c)&&c.masterSlot!=='off';
 // Title visibility is cosmetic. It does not change the seal or its bonuses.
 function monthlyTitlePlace(c){
  const place=c?.monthlyTitlePlace;
  return Number.isInteger(place)&&place>=1&&place<=5?place:0;
 }
 // One visible title per character. Older saves could have all three enabled.
 // A point badge was always picked explicitly, unlike the two default titles.
 function headTitle(c,qualified){
  if(!c)return '';
  if(c.pointBadge&&journalPoints.includes(c.pointBadge)&&
     (!Array.isArray(c.journalBadges)||c.journalBadges.includes(c.pointBadge)))return 'PointBadge';
  if(c.monthlyTitleOff!==true&&monthlyTitlePlace(c))return 'MonthlyTitle';
  if(c.masterTitleOff!==true&&(qualified??isMaster(c)))return 'MasterTitle';
  return '';
 }
 const hasMasterTitle=c=>headTitle(c)==='MasterTitle';
 const activeMonthlyTitle=c=>headTitle(c,false)==='MonthlyTitle'?monthlyTitlePlace(c):0;
 function selectHeadTitle(c,kind,point){
  c.masterTitleOff=kind!=='MasterTitle';
  c.monthlyTitleOff=kind!=='MonthlyTitle';
  if(kind==='PointBadge')c.pointBadge=point;
  else delete c.pointBadge;
 }
 const summonDate=now=>new Date(now+9*3600000).toISOString().slice(0,10);
 const canSummon=(c,now=Date.now())=>hasPolarSeal(c)&&c.summonDay!==summonDate(now);
 const nasrBounty=20000000;
 const ownsNasrNecklace=c=>c.nasrQuest==='claimed';
 const hasNasrNecklace=c=>!!c?.slots?.includes('nasrNecklace');
 goods.nasrNecklace={name:'알라의 보살핌',art:'nasrNecklace',type:'acc',level:pointLevels.nasrSea,
  treasure:true,epic:true,bound:true,buybackOnly:true,fixedOptions:true,singleEquipKind:'nasrNecklace',reflectGuard:.15,
  effect:'착용 중 상시 적용 · 최대 체력 +30% · 파워후킹 MAX 회수 거리 +30% · 카운터 무효 확률 15% · MAX 확률 상한 +2%p · 신의 가호는 데스·즉사 반사·침몰을 통틀어 파이팅당 1회 발동합니다. 카운터 무효로 막지 못한 첫 위협을 막고 최대 체력의 30%를 회복합니다. · 캐릭터 귀속 · 거래·우편·판매·삭제·강화 불가'};
 const journeyItems=Object.freeze(['robinsonMap','robinsonCompass']);
 const canFinishJourney=c=>journeyItems.every(id=>Number.isSafeInteger(c?.bag?.[id])&&c.bag[id]>0);
 for(const id of journeyItems){
  goods[id]={name:id==='robinsonMap'?'로빈슨의 지도':'로빈슨의 나침반',type:'part',art:id,level:1,price:0,bound:true,
   effect:'여정을 마치려면 로빈슨의 지도와 나침반이 모두 필요합니다. · 영구 보관 · 장착·판매·거래·우편·삭제 불가'};
 }
 goods.robinsonBelt={name:'로빈슨의 벨트',art:'robinsonBelt',type:'acc',level:pointLevels.tradeHarbor,treasure:true,epic:true,buybackOnly:true,singleEquipKind:'robinsonBelt'};
 // Only the seed lure pays for a cast. It never replaces a hero's equipped jig.
 const kuwaAccessories=Object.freeze(['kuwaPendant']);
 const kuwaItem={type:'acc',level:pointLevels.kuwaIsland,treasure:true,epic:true,buybackOnly:true};
 goods.kuwaFruit={name:'쿠와 열매',type:'part',art:'kuwaFruit',level:1,price:0,bound:true,
  effect:'새총 도전 성공 시 5개 · 이장님에게 열매 5개로 쿠와 지그 2개 교환 또는 100개로 쿠와새 팬던트 제작'};
 goods.kuwaJig={name:'쿠와 지그',type:'part',art:'kuwaJig',level:1,price:0,bound:true,
  effect:'쿠와 열매 씨앗으로 만든 소모품 · 쿠와섬의 비밀에서 낚시할 때마다 1개 사용 · 출조권 추가 소모 없음'};
 goods.kuwaPendant={...kuwaItem,name:'쿠와새 팬던트',art:'kuwaPendant',singleEquipKind:'kuwaPendant',bound:true};
 goods.kuwaTreasure={...kuwaItem,name:'쿠와섬의 지그',art:'kuwaTreasure',type:'jig',effect:'에픽 지그 · 모든 포인트 쌍걸이 30% · 코인 +20% · 영구 장비 · 강화 불가'};
 const witchItem={level:pointLevels.witchIsland,bound:true,treasure:true,epic:true,buybackOnly:true,fixedOptions:true};
 const witchRecipes=Object.freeze({
  seriOrb:Object.freeze({soulEssence:100,witchFragment:0}),
  witchHat:Object.freeze({soulEssence:30,witchFragment:10}),
  witchCloak:Object.freeze({soulEssence:30,witchFragment:10})
 });
 const witchSet=c=>c?.hat==='witchHat'&&c?.shirt==='witchCloak';
 // Older timed tickets keep their original wardrobe, before it granted combat bonuses.
 const witchHatActive=c=>c?.hat==='witchHat'&&!c.legacyWitch;
 const witchCloakActive=c=>c?.shirt==='witchCloak'&&!c.legacyWitch;
 const witchOwned=(c,id)=>(c?.bag?.[id]||0)>0;
 goods.soulEssence={name:'영혼의 정수',type:'part',art:'soulEssence',level:1,price:0,bound:true,effect:'마녀의 섬 보스를 잡으면 등급에 따라 1~5개 획득 · 세리의 공방 제작 재료'};
 goods.witchFragment={name:'마녀의 의류 조각',type:'part',art:'witchFragment',level:1,price:0,bound:true,effect:'마녀의 섬 보스 사냥 성공 시 '+witchFragmentChance*100+'% 확률로 1개 획득 · 세리의 공방 의류 제작 재료'};
 goods.seriOrb={...witchItem,name:'세리의 구슬',art:'seriOrb',type:'acc',singleEquipKind:'seriOrb'};
 const witchBonus='마녀의 모자와 망토 동시 착용 시 보랏빛 오로라 · 파워후킹 MAX 확률 상한 +2%p · 시간 역행 · 장력 100% 초과 시 30%로 되돌리고 물고기 2초 정지 (파이팅당 1회, 전동릴과 별도) · 거래 불가';
 goods.witchHat={...witchItem,name:'마녀의 모자',art:'witchHat',type:'hat',maxBoost:70,reflectGuard:.10,
  effect:'에픽 의류 · 최대 체력 +20% · 파워후킹 MAX 확률 +70% · MAX 회수 거리 +20% · 카운터 무효 확률 10% · '+witchBonus};
 goods.witchCloak={...witchItem,name:'마녀의 망토',art:'witchCloak',type:'shirt',
  effect:'에픽 의류 · 로드 버티기 한도 +25% · 릴링 회수량 +15% · '+witchBonus};
 goods.oceanCompass={name:'대양의 나침반',art:'oceanCompass',type:'acc',level:pointLevels.oceanLight,treasure:true,epic:true,buybackOnly:true,singleEquipKind:'oceanCompass'};
 const captainGear=Object.freeze(['captainHat','captainJacket','captainBoots','soulNecklace']);
 const captainItem={treasure:true,epic:true,level:100};
 const captainBonus='선장 의류 3종 착용 시 파워후킹 MAX 확률 +50% · 붉은 오로라';
 goods.captainHat={...captainItem,name:'선장의 모자',type:'hat',art:'captainHat',
  effect:'에픽 모자 · 최대 체력 +20% · 릴링 +20% · 릴링 미스 확률 −20% · '+captainBonus};
 goods.captainJacket={...captainItem,name:'선장의 자켓',type:'shirt',art:'captainJacket',
  effect:'에픽 상의 · 로드 버티기 한도 +20% · 파워후킹 MAX 확률 +100% · MAX 적중 시 즉사 확률 20% · '+captainBonus};
 goods.captainBoots={...captainItem,name:'선장의 부츠',type:'boots',art:'captainBoots',
  effect:'에픽 신발 · 보물 발견 확률 +100% · '+captainBonus};
 goods.soulNecklace={...captainItem,name:'선원들의 목걸이',type:'acc',art:'soulNecklace',singleEquipKind:'soulNecklace',soulMaxChance:.5,fixedOptions:true};
 const crystalGear=Object.freeze(['crystalTiara','crystalBrooch']);
 const crystalAccessory={type:'acc',level:100,treasure:true,epic:true};
 registerGuardAccessory('crystalTiara','크리스탈 티아라',{...crystalAccessory,maxBoost:50,find:50});
 // The base key is the minimum roll. Trade, research and forging preserve the original option.
 const broochKey=find=>find===50?'crystalBrooch':'crystalBrooch_'+find;
 const broochName=find=>'크리스탈 브로치 (보물 +'+find+'%)';
 for(let find=50;find<=100;find++){
  goods[broochKey(find)]={...crystalAccessory,name:broochName(find),art:'crystalBrooch',singleEquipKind:'crystalBrooch',find};
 }
 const hasShirt=(c,id)=>c?.shirt===id;
 const captainSetCount=c=>Number(c?.hat==='captainHat')+Number(hasShirt(c,'captainJacket'))+Number(c?.boots==='captainBoots');
 const captainSet=c=>captainSetCount(c)===3;
 const hasSoulNecklace=c=>!!c?.slots?.some(id=>baseId(id)==='soulNecklace');
 // An attempt is consumed even on a miss. Recheck after the cooldown so
 // a heal above 70% saves the other attempt until the next health loss.
 const autoSoulReady=(attempts,hp,maxHp)=>attempts>0&&maxHp>0&&hp*10<=maxHp*7;
 const poseidonGear=Object.freeze(['poseidonShirt','poseidonPants','poseidonManica']);
 // The set has its own additional reduction. Common rewards never use this rate.
 const poseidonGearChance=gearRate(.003*pointTreasureRate('poseidonSea')*.5);
 const darkRate=pointTreasureRate('darkSea');
 const darkLoot=Object.freeze({eclipseRing:gearRate(.01*darkRate),predatorNecklace:gearRate(.01*darkRate),fullMoonJig:gearRate(.005*darkRate)});
 const poseidonBlessing='해신의 가호 · 체력이 처음 30% 이하가 되면 최대 체력의 50% 즉시 회복 · 파이팅당 1회 (3연전 전체 1회)';
 const poseidonSetCount=c=>Number(hasShirt(c,'poseidonShirt'))+Number(c?.pants==='poseidonPants')+Number(!!c?.slots?.some(id=>baseId(id)==='poseidonManica'));
 const poseidonSet=c=>poseidonSetCount(c)===3;
 const templeItem={treasure:true,epic:true,level:99};
 goods.poseidonShirt={...templeItem,name:'포세이돈의 상의',type:'shirt',art:'poseidonShirt',effect:'에픽 의류 · 로드 버티기 한도 +20% · 최대 체력 +20%'};
 goods.poseidonPants={...templeItem,name:'포세이돈의 하의',type:'pants',art:'poseidonPants',effect:'에픽 의류 · 파이팅 중 10초마다 체력 10 회복 · 드랙 사용 시 거리 증가량 −20%'};
 goods.poseidonManica={...templeItem,name:'포세이돈의 마니카',type:'acc',art:'poseidonManica',singleEquipKind:'poseidonManica'};
 const moonScaleCost=30;
 goods.moonScale={name:'달빛 비늘',type:'part',art:'moonScale',level:1,price:0,
  effect:'암흑의 공포 완료 시 6~7마리 1개 · 8~11마리 2개 · 12마리 이상 3개 · '+moonScaleCost+'개로 보름달의 지그 1개 교환'};
 for(const [id,name] of [['eclipseRing','월식의 반지'],['predatorNecklace','포식자의 목걸이']]){
  goods[id]={name,type:'acc',art:id,level:97,treasure:true,epic:true,singleEquipKind:id};
 }
 goods.secretScroll={name:'고대의 비밀조합 문서(릴)',type:'part',level:1,price:0,treasure:true,effect:'왕국기사의릴 조립에 1장 필요합니다.'};
 goods.rodScroll={name:'고대의 비밀조합 문서(로드)',type:'part',level:1,price:0,effect:'왕국기사의 로드 조립에 1장 필요합니다.'};
 goods.ancientRoyalCrown={name:'고대왕실의 왕관',type:'acc',level:65,treasure:true,singleEquipKind:'ancientRoyalCrown'};
 goods.bladeNecklace={name:'치명의 칼날 목걸이',type:'acc',level:55,treasure:true};
 goods.christopherRing={name:'크리스토퍼의 반지',type:'acc',level:1,treasure:true,buybackOnly:true,singleEquipKind:'christopherRing',
  stunChance:.05,stunSeconds:5,instantKill:5};
 goods.blackKnightSpearTip={name:'흑기사의 부러진 창끝',type:'acc',level:60,treasure:true};
 const curse={level:10,treasure:true,healthPenalty:10};
 const cursedTackle={...curse,style:'S',rank:2.2,trait:0,find:10};
 goods.cursedRod={...cursedTackle,name:'저주받은 로드',art:'cursedRod',type:'rod',value:90,
  blank:'#222748',trim:'#ae65ff',diameter:1.2,length:1.03,rushLimit:1000,hookBonus:30,maxBoost:30,
  effect:'스피닝 로드 · 버티기 한도 1,000 · 후킹 +30%p · 파워후킹 MAX 확률 +30% · 보물 발견 +10% · 최대 체력 −10%'};
 goods.cursedReel={...cursedTackle,name:'저주받은 릴',art:'cursedReel',type:'reel',value:150,wind:0,miss:15,
  effect:'스피닝 릴 · 릴 회수량 150cm/회전 · 릴링 미스 확률 −15%p · 보물 발견 +10% · 최대 체력 −10%'};
 goods.cursedRing={...curse,name:'저주받은 반지',art:'cursedRing',type:'acc',maxBoost:30,find:30};
 const blackKnightDropChance=.0003;

 goods.whiteHorn={name:'성문지기의 백각',type:'part',level:1,price:0,effect:'성문지기 백각일각고래 랜딩 시 마리당 1개 확정 · 왕국기사의 로드 조립 재료'};
 goods.keeperFang={name:'섬지기의송곳니',type:'acc',level:70,treasure:true};
 goods.keeperScale={name:'섬지기의비늘',type:'acc',level:70,treasure:true};
 const keeperRelics=['keeperFang','keeperScale'];
 const keeperMaxBonus=30;
 const keeperSetText='종류별 1개 · 송곳니와 비늘 동시 착용 시 파워후킹 MAX 회수 거리 +'+keeperMaxBonus+'% (고정)';
 const keeperSet=c=>keeperRelics.every(kind=>c.slots.some(id=>baseId(id)===kind));
 goods.whaleEye={name:'백각고래의 눈',type:'acc',level:70,treasure:true};
 for(const [id,type,title] of [['blackKnightRod','rod','로드'],['blackKnightReel','reel','릴']]){
  const ancient=goods['ancient'+type+'0'];
  goods[id]={...ancient,name:'사라진 흑기사의 '+title,level:50,rank:13.2,value:198,trait:1.1*(.025+.004*12)/(.025+.004*13.2),rushLimit:1980,blank:'#191c22',trim:'#555963',
   effect:(type==='rod'?'버티기 1,980 · 후킹 +39.6%p':'회수량 198cm · 릴링 +42.9%p')+' · 후킹 특화 · 흑기사 로드와 릴 동시 착용 시 파워후킹 MAX 확률 +100% · 세트 착용 시 심연의 흑해에서 후킹·릴링·최대 체력 +30%'};
 }
 goods.deepSeaRod={...goods.ancientrod0,name:'심해의낚시대',style:'S',level:70,rank:13,hookBonus:44,rushLimit:2200,maxBoost:100,blank:'#202e47',trim:'#b8a17c',effect:'몽환의 섬 어종에서 드롭 · 무지개빛 스피닝 로드 · 버티기 2,200 · 후킹 +44%p · 파워후킹 MAX 확률 +100% · MAX 적중 시 즉사 20% (섬지기의송곳니와 함께 착용 시 30%)'};
 goods.rainbowReel={...goods.ancientreel0,name:'무지개 릴',art:'rainbowReel',level:70,rank:13,value:210,wind:45,maxBoost:30,effect:'몽환의 섬 어종에서 드롭 · 무지개빛 스피닝 릴 · 회수량 210cm/회전 · 릴링 +45%p · 파워후킹 MAX 확률 +30% · MAX 적중 시 즉사 확률 +10%p'};
 goods.afterglowRod={...goods.ancientrod0,name:'등대지기의 잔광 낚싯대',level:50,rank:13,trait:0,hookBonus:40,rushLimit:2000,blank:'#272329',trim:'#bf985a',effect:'에픽 스피닝 로드 · 버티기 한도 2,000 · 후킹 +40%p · 파워후킹 MAX 확률 +100% · MAX의 50%가 더블 MAX(회수량 1.5배) · 잔광 12초 자동 충전 · 완충 후 다음 파워후킹에 잔광 소모(적중 시 회수량 +30%, 미스 시에도 재충전)'};
 goods.ruby={name:'루비 목걸이',type:'acc',treasure:true,level:40,maxBoost:30};
 goods.staffUpper={...goods.ancientrod0,trait:1,name:'푸른 지팡이 상단',rank:13,level:40,set:true,blank:'#155385',trim:'#51e8ee'};
 goods.staffLower={...goods.ancientreel0,name:'푸른 지팡이 하단',level:40,set:true};

 const recipes={
  electricRod:['rodPart1','rodPart2','rodPart3'],
  electricReel:['reelPart1','reelPart2','reelPart3']
 };
 const electricRodName='로봇섬 붉은 릴링 낚싯대',electricReelName='로봇섬 붉은 전동릴';
 const partNames=['붉은 블랭크','강화 가이드','전동 로드 그립','전동 모터','구동 스풀','전동 제어기'];
 Object.values(recipes).flat().forEach((id,i)=>{
  goods[id]={name:'로봇섬 '+partNames[i],type:'part',level:1,price:0,treasure:true,effect:'동아Inc. 조립 부품 · '+(i<3?electricRodName:electricReelName)+' 제작에 필요합니다.'};
 });
 goods.metalNecklace={name:'금속탐지목걸이',type:'acc',level:55,treasure:true};
 goods.electricRod={...goods.ancientrod0,name:electricRodName,style:'E',level:55,set:true,blank:'#a31b25',trim:'#ecbd62',effect:'Lv.55 전동 세트 · '+electricReelName+'과 결합 장착 · 후킹 +30%p · 기본 로드 버티기 한도 1,500'};
 const electricResetEffect='장력 100% 초과 시 0%로 자동 초기화 (파이팅당 1회)';
 goods.electricReel={...goods.ancientreel0,name:electricReelName,style:'E',level:55,set:true,brand:'다이와',effect:'Lv.55 전동 세트 · '+electricRodName+'와 결합 장착 · 릴 회수량 '+goods.ancientreel0.value+'cm/회전 · 릴링 +50%p · 릴링 미스 확률 −20%p · 고대 세트 대비 파워후킹 미스 확률 +5%p · '+electricResetEffect};
 const tackleSets={staff:['staffUpper','staffLower'],electric:['electricRod','electricReel']};
 const matchesSet=(c,[rod,reel])=>baseId(c?.rod)===rod&&baseId(c?.reel)===reel;
 const isStaff=c=>matchesSet(c,tackleSets.staff);
 const isElectric=c=>matchesSet(c,tackleSets.electric);
 const keepsakes=[
  ['worldMap','미완성 세계지도','nami'],
  ['threeBelt','삼도류 벨트','zoro'],
  ['medicineCase','신비의 약품상자','chopper'],
  ['ancientBook','고고학 서적','robin'],
  ['crewDiary','우솝의 일기장','usopp'],
  ['chefKnife','상디의 식칼','sanji'],
  ['strawHat','루피의 모자','luffy']
 ];
 for(const [id,name,owner] of keepsakes){
  goods[id]={name,owner,type:'acc',level:1,treasure:true};
 }
 const healthTreasures={
  biscuitPouch:['건빵주머니',1],
  nectar:['넥타르',45],
  ambrosia:['암브로시아',60],
  hebeBlessing:['헤베의 축복',60],
  heraclesRing:['헤라클래스의 반지',80]
 };
 for(const [kind,[name,level]] of Object.entries(healthTreasures)){
  const item={name,level,type:'acc',treasure:true,healthKind:kind};
  if(['ambrosia','hebeBlessing','heraclesRing'].includes(kind))item.singleEquipKind=kind;
  if(kind==='biscuitPouch')Object.assign(item,{shopStock:true,price:25000});
  if(kind==='ambrosia'){
   // The inventory key carries the original roll through landing, equip and trade.
   for(let find=30;find<=50;find++)goods[kind+find]={...item,name:name+' (+'+find+'%)',art:kind,find};
  }else goods[kind]=item;
 }
 // The black seahorse's relics never enter the ordinary health treasure pool.
 // Fixed inventory keys carry the roll through transfers, trades and reconnects.
 const beltStunChance=.50;
 const blackSeaRelics={
  guardianRing:{name:'흑기사의 수호반지',min:30,max:60},
  knightBelt:{name:'흑기사의 허리벨트',min:5,max:10}
 };
 for(const [art,{name,min,max}] of Object.entries(blackSeaRelics)){
  for(let value=min;value<=max;value++){
   const ring=art==='guardianRing';
   goods[art+value]={name:name+(ring?' (MAX +'+value+'%)':' (스턴 '+value+'초)'),
    type:'acc',level:80,treasure:true,singleEquipKind:art,art,
    maxBoost:ring?value:100,...(ring?{find:30}:{stunSeconds:value})};
  }
 }
 const blackSeaSet=c=>baseId(c?.rod)==='blackKnightRod'&&baseId(c?.reel)==='blackKnightReel';
 function relic(c,kind){
  for(const id of c.slots)if(id&&goods[id]?.singleEquipKind===kind)return goods[id];
 }
 function canalEffects(c){
  return {
   shedSeconds:relic(c,'serpentBelt')?.shedSeconds||0,
   blessing:(relic(c,'pearlNecklace')?.blessing||0)/100,
   strike:(relic(c,'ancientKnightRing')?.strike||0)/100,
   firstRush:(goods[c.hat]?.firstRush||0)/100
  };
 }
 const counterGuardCapPercent=100;
 // Sum whole percentage points once per accessory family, then apply the cap.
 function counterGuard(c){
  const hat=witchHatActive(c)||goods[c.hat]?.canalKind?c.hat:null;
  let points=0;
  const seen=new Set();
  for(const id of [c.rod,c.reel,hat,...c.slots]){
   const item=id&&goods[id];
   if(!item?.reflectGuard)continue;
   if(item.singleEquipKind){
    if(seen.has(item.singleEquipKind))continue;
    seen.add(item.singleEquipKind);
   }
   points+=Math.round(item.reflectGuard*100);
  }
  return Math.min(counterGuardCapPercent,points+spellstoneBonus(c,8))/100;
 }
 // Only check the guard after a counter or a blockable boss skill has triggered.
 function blocksCounter(c,rand=Math.random){
  const guard=counterGuard(c);
  return guard>0&&rand()<guard;
 }
 function counterSummary(loc,boss,c){
  const base=counterChance(loc,boss);
  const chance='카운터 확률 '+Math.round(base*100)+'%';
  // The logbook can be opened before the selected character's equipment loads.
  if(!Array.isArray(c?.slots))return chance;
  const guard=counterGuard(c);
  return chance+' · 내 카운터 무효 확률 '+Math.round(guard*100)+'% · 실제 반사 확률 '+scaledValue(base*100,1-guard)+'%';
 }
 // Raw probabilities before the wing multiplier and the shared instant-land ceiling.
 function crystalStats(c){
  const brooch=relic(c,'crystalBrooch');
  return {
   reflectGuard:counterGuard(c),
   stunChance:brooch?scaledValue(.10,brooch.enhancementRate||1):0,
   deathChance:brooch?scaledValue(accessoryInstantLand(10,brooch),.01):0
  };
 }
 // Points without a level gate are eligible for level-one treasures.
 function eligibleHealthTreasures(loc){
  const level=healthPointLevels[loc]||1;
  return Object.keys(healthTreasures).filter(id=>healthTreasures[id][1]<=level);
 }
 // Strengthen numerics on the selected copy, not health thresholds, cooldowns,
 // rarity, prices or the number of equipment slots a character can use.
 function enhancedAccessory(item,originalId,rate,lab){
  const g={...item,baseId:originalId,labAccessory:lab,enhancementRate:rate,art:item.art||originalId};
  for(const key of ['maxBoost','find'])if(typeof item[key]==='number')g[key]=scaledValue(item[key],rate);
  if(g.art==='guardianRing')g.name=blackSeaRelics.guardianRing.name+' (MAX +'+g.maxBoost+'%)';
  if(g.art==='knightBelt')g.name=blackSeaRelics.knightBelt.name+' (스턴 '+g.stunSeconds+'초)';
  if(g.art==='crystalBrooch')g.name=broochName(g.find);
  if(g.healthKind==='ambrosia')g.name=healthTreasures.ambrosia[0]+' (+'+g.find+'%)';
  g.effect=describeAccessory(originalId,g,1);
  return g;
 }
 const hebeAttemptLimit=2;
 const medicineCaseHeal=3;
 function emergencyRecovery(item,heal){
  const rate=item?.enhancementRate||1,lab=item?.labAccessory;
  const limit=forgeEffectLimits.emergencyRecovery;
  return {chance:forgeLimited(50,rate,lab,limit),heal:forgeLimited(heal,rate,lab,limit)};
 }
 function equippedRecovery(c,kind,heal){
  let best={chance:0,heal:0};
  for(const key of c.slots){
   if(baseId(key)!==kind)continue;
   const effect=emergencyRecovery(goods[key],heal);
   if(effect.chance>best.chance||(effect.chance===best.chance&&effect.heal>best.heal))best=effect;
  }
  return best;
 }
 function periodicHealing(c){
  const hoodie=hasShirt(c,'blackHoodie'),pants=c.pants==='blackCargoPants';
  let heal10=5*(Number(hoodie)+Number(pants)+Number(hoodie&&pants)),heal15=0;
  for(const id of c.slots){
   const item=goods[id],rate=item?.enhancementRate||1;
   switch(item?.healthKind){
    case 'biscuitPouch': heal10+=5*rate;break;
    case 'nectar': heal15+=10*rate;break;
    case 'heraclesRing': heal10+=10*rate;break;
    case 'ambrosia': heal15+=15*rate;break;
    case 'hebeBlessing': heal15+=20*rate;break;
   }
  }
  heal10+=5*uniqueRate(c,'ancientRoyalCrown')+medicineCaseHeal*activeItem(c,'medicineCase')+10*relicRate(c,'museNecklace')+(relic(c,'pearlNecklace')?.canalHeal||0);
  if(c.pants==='poseidonPants')heal10+=10;
  if(c.pants==='snowPants')heal10+=12;
  if(c.pants==='ignionPants')heal10+=15;
  if(c.pants==='soulPants')heal10+=20;
  return {heal10,heal15};
 }
 function healthEquipment(c){
  let {heal10,heal15}=periodicHealing(c);
  const recovery=heal10/10+heal15/15;
  if(recovery>combatLimits.periodicHealPerSecond&&c.slots.some(forgeLevel)){
   const original=periodicHealing(withoutForge(c));
   const ceiling=Math.max(combatLimits.periodicHealPerSecond,original.heal10/10+original.heal15/15);
   if(recovery>ceiling){
    const reduction=ceiling/recovery;
    heal10=scaledValue(heal10,reduction);heal15=scaledValue(heal15,reduction);
   }
  }
  const nectar=equippedRecovery(c,'nectar',30),hebe=equippedRecovery(c,'hebeBlessing',50);
  const canal=canalEffects(c);
  return {heal10,heal15,poseidonGuard:poseidonSet(c),nectar:!!nectar.chance,hebeAttemptsLeft:hebe.chance?hebeAttemptLimit:0,
   ...(hasNasrNecklace(c)?{nasrGrace:true}:{}),
   ...(canal.shedSeconds||canal.blessing||canal.strike||canal.firstRush?{canal}:{}),
   nectarChance:nectar.chance/100,nectarHeal:nectar.heal,hebeChance:hebe.chance/100,hebeHeal:hebe.heal,
   ...(snowCount(c)>=2?{snowSaver:true}:{}),...(c.pants==='snowPants'?{snowRecovery:true}:{}),
   next10:10,next15:15,elapsed:0,maxReady:false};
 }
 const stunBonusPoints=20,basicStunSeconds=3,spearStunSeconds=5,holdStunSeconds=5;
 function accessoryEffect(id,count=1){
  const item=goods[id];
  return describeAccessory(item?.baseId??id,item,count);
 }
 function describeAccessory(id,item,count){
  if(item?.rolledKind||id==='nasrNecklace')return item.effect;
  const owner=item?.owner,lab=item?.labAccessory,rate=item?.enhancementRate||1;
  const boost=n=>scaledValue(n,rate),amount=n=>boost(n*count);
  const accrued=rate>1?' (소수점은 누적 지급)':'';
  if(id==='seriOrb')return '영구 장신구 · 출조권 초기화마다 착용 시 5회 추가 · 해제해도 유지, 같은 기간 중복 지급 불가 · 거래 불가';
  if(id==='kuwaPendant')return '에픽 장신구 · 쿠와섬의 비밀에서만 경험치 2배 (고정) · 코인 +'+boost(100)+'% · 캐릭터당 1회 제작, 1개 착용 · 거래 불가';
  if(id==='kuwaTreasure')return goods.kuwaTreasure.effect;
  if(id==='oceanCompass')return '에픽 장신구 · 릴링 +'+boost(25)+'% · 릴링 회수량 +'+boost(20)+'% · 돌진 중 장력 증가량 −'+boost(20)+'% · 캐릭터당 1개 착용';
  if(id==='robinsonBelt')return '에픽 장신구 · 로드 버티기 한도 +'+boost(25)+'% · 버티기 중 장력 증가량 −'+boost(20)+'% · 선장의 반격 · 돌진 중 1초 연속 버티면 다음 파워후킹 회수 거리 +50% (돌진당 1회 · 중첩 불가 · 강화 시 고정) · 캐릭터당 1개 착용';
  if(id==='orcaTooth')return '에픽 장신구 · 파워후킹 MAX 확률 +'+boost(80)+'% · MAX 회수 거리 +'+boost(35)+'% · 캐릭터당 1개 착용';
  if(id==='whaleWing')return '에픽 장신구 · 릴링 회수량 +'+boost(20)+'% · 돌진 중 장력 증가량 −'+boost(20)+'% · 캐릭터당 1개 착용';
  if((item?.art??id)==='raulRing')return '에픽 장신구 · 로드 버티기 한도 +'+boost(15)+'% · 최대 체력 +'+boost(15)+'% · 후킹 +'+boost(10)+'%p · '+guardEffect(item)+' · 캐릭터당 1개 착용';
  if((item?.art??id)==='museNecklace')return '에픽 장신구 · 릴링 +'+boost(15)+'% · 10초마다 체력 '+boost(10)+' 회복 · 파워후킹 재사용 시간 2초 감소 · '+guardEffect(item)+' · 캐릭터당 1개 착용';
  if((item?.art??id)==='crystalTiara')return '에픽 장신구 · '+guardEffect(item)+' · 파워후킹 MAX 확률 +'+(item?.maxBoost??50)+'% · 보물 발견 +'+(item?.find??50)+'% · 캐릭터당 1개 착용';
  if((item?.art??id)==='crystalBrooch')return '에픽 장신구 · 파워후킹 MAX 적중 시 '+boost(10)+'% 확률로 5~10초 기절 · 즉사·랜딩 '+accessoryInstantLand(10,item)+'% · 보물 발견 +'+(item?.find??'50~100')+'% (획득 시 '+(item?.find?'+50~100% 중 하나로 ':'')+'고정) · 캐릭터당 1개 착용';
  if(id==='soulNecklace')return '에픽 장신구 · 내 체력 70% 이하에서 영혼 흡수 자동 시전 · 파이팅당 최대 2회 (실패 시에도 차감) · 회당 성공 확률 50% · 성공하면 물고기의 남은 체력을 절반으로 줄이고 줄어든 비율만큼 내 체력 회복 · 파이팅 종료까지 파워후킹 MAX 확률 50% 고정 (중첩 불가) · 1개 착용 · 강화 불가';
  if(id==='christopherRing')return '파워후킹 MAX 적중 시 '+boost(item.stunChance*100)+'% 확률로 '+item.stunSeconds+'초 스턴 · 즉사 확률 +'+accessoryInstantLand(item.instantKill,item)+'%p · 캐릭터당 1개 착용';
  if(id==='cursedRing')return '파워후킹 MAX 확률 +'+scaledValue(item.maxBoost,count)+'% · 보물 발견 +'+scaledValue(item.find,count)+'% · 최대 체력 −'+item.healthPenalty*count+'% · 중복 착용 시 모두 중첩';
  if((item?.art??id)==='guardianRing')return '보물 발견 +'+(item?.find??30)+'% · 최대 체력 +'+boost(10)+'% · 파워후킹 MAX 확률 +'+(item?.maxBoost??'30~60')+'% (획득 시 고정) · MAX 적중 시 즉사·랜딩 '+accessoryInstantLand(10,item)+'% · 캐릭터당 1개 착용';
  if((item?.art??id)==='knightBelt')return '로드 버티기 한도 +'+boost(20)+'% · 릴링 +'+boost(20)+'% · 파워후킹 MAX 확률 +'+(item?.maxBoost??100)+'% · MAX 적중 시 '+boost(beltStunChance*100)+'% 확률로 '+(item?.stunSeconds??'5~10')+'초 스턴 (획득 시 고정) · 캐릭터당 1개 착용';
  switch(item?.healthKind){
   case 'biscuitPouch':return '파이팅 중 10초마다 체력 '+amount(5)+' 회복';
   case 'nectar':{
    const {chance,heal}=emergencyRecovery(item,30);
    return '15초마다 체력 '+amount(10)+' 회복 · 파이팅당 1회 · 체력이 처음 50% 이하가 될 때 '+chance+'% 확률로 최대 체력의 '+heal+'% 회복';
   }
   case 'ambrosia':return '15초마다 체력 '+boost(15)+' 회복 · 보물 발견 확률 +'+item.find+'% (획득 시 +30~50% 중 하나로 고정'+(lab?', 이후 연구소 강화 반영':'')+') · 수치와 관계없이 캐릭터당 1개 착용';
   case 'hebeBlessing':{
    const {chance,heal}=emergencyRecovery(item,50);
    return '15초마다 체력 '+boost(20)+' 회복 · 체력이 30% 이하로 내려갈 때 '+chance+'% 확률로 최대 체력의 '+heal+'% 회복 (파이팅당 최대 '+hebeAttemptLimit+'회 시도, 실패해도 1회 차감) · 이 회복 후 첫 파워후킹 확정 MAX · 캐릭터당 1개 착용';
   }
   case 'heraclesRing':return '최대 체력 +'+boost(20)+'% · 10초마다 체력 '+boost(10)+' 회복 · 파워후킹 MAX 확률 +'+boost(20)+'% · 캐릭터당 1개 착용';
  }
  const stats='후킹·릴링·체력';
  const treasureChance=percent=>'보물 발견 확률 +'+amount(percent)+'%';
  const treasure=treasureChance(50);
  const boss='보스 출현 확률 +';
  const sale='물고기 판매가 +'+amount(15)+'%';
  const stunEffect=' · 파워후킹 MAX 적중 시 '+basicStunSeconds+'초 기절 확률 +'+amount(stunBonusPoints)+'%p (최종 '+Math.min(100,10+amount(stunBonusPoints))+'%)';
  const labels={
   poseidonManica:'에픽 장신구 · 릴링 시 장력 증가량 −'+boost(20)+'% · 파워후킹 회수 거리 +'+boost(20)+'% · 파워후킹 재사용 시간 1초 감소 · 캐릭터당 1개 착용',
   eclipseRing:'에픽 장신구 · 돌진 중 장력 증가량 −'+scaledValue(100,eclipseReduction(rate))+'% · 드랙 사용 시 거리 증가량 −'+scaledValue(100,eclipseReduction(rate))+'% · 로드 버티기 한도 +'+boost(15)+'% · 캐릭터당 1개 착용',
   predatorNecklace:'에픽 장신구 · 릴링 파워 +'+boost(20)+'% · 릴링 미스 확률 −'+boost(20)+'% · 물고기 체력 30% 이하일 때 릴링 파워 추가 +'+boost(30)+'% (암흑의 공포에서는 남은 거리 30% 이하) · 캐릭터당 1개 착용',
   keeperFang:'파워후킹 MAX 적중 시 '+scaledValue(accessoryInstantLand(10,item),count)+'% 확률로 즉사·랜딩 · 파워후킹 MAX 확률 +'+amount(20)+'% · 보스 등장 +'+amount(50)+'% · '+keeperSetText,
   keeperScale:'기본 능력치 +'+amount(10)+'% (우솝 +'+amount(20)+'%) · 보물 발견 +'+amount(50)+'% · '+keeperSetText,
   whaleEye:'보스 등장·보물 발견·미확인 어종 확률 각각 +'+boost(50)+'% · 캐릭터당 1개 착용',
   blackKnightSpearTip:'목걸이 · 파워후킹 MAX 적중 시 '+boost(10)+'% 확률로 물고기 '+spearStunSeconds+'초 기절 · 즉사·랜딩 '+accessoryInstantLand(10,item)+'% (루피 착용 시 기절 '+boost(15)+'% · 즉사 '+accessoryInstantLand(15,item)+'%) · 캐릭터당 1개 착용',
   a0:'대어 확률 +'+amount(15)+'%',
   a1:boss+amount(30)+'%',
   a2:treasureChance(20),
   a3:'미등록 일반 어종 선택 가중치 +'+amount(50)+'%',
   a4:sale,
   a5:'후킹 +'+amount(10)+'%',
   a6:'물고기 5마리마다 추가 경험치 +'+amount(1)+accrued+' · 출조 성공 시 암흑의 공포는 1마리, 대양을 가르는 빛은 2마리만 누적',
   ancientRoyalCrown:'로드 버티기 한도 +'+boost(10)+'% · 릴링 +'+boost(20)+'% · 10초마다 체력 '+boost(5)+' 회복 · 파워후킹 재사용 시간 2초 감소 · 캐릭터당 1개 착용',
   bladeNecklace:'파워후킹 MAX 확률 +'+amount(50)+'% · MAX 적중 시 스턴 확률 +'+amount(10)+'%p ('+basicStunSeconds+'초) · 보물 발견 +'+amount(15)+'%',
   ruby:boss+amount(50)+'% · 파워후킹 MAX 확률 +'+amount(goods.ruby.maxBoost)+'% · MAX 적중 시 기본 '+boost(10)+'% 확률로 물고기 '+basicStunSeconds+'초 기절',
   metalNecklace:treasure+' · 랜딩 시 정산 기준액의 '+amount(5)+'% 추가 코인',
   worldMap:'대어 확률 +'+amount(20)+'% · 미등록 일반 어종 출현 확률 +'+amount(20)+'%',
   threeBelt:'로드 버티기 한도 +'+amount(10)+'% · 돌진 중 버티기 시 '+holdStunSeconds+'초 기절 확률 '+amount(stunBonusPoints)+'% (돌진당 1회)',
   medicineCase:'릴링 미스 확률 −'+amount(20)+'% · 출조 5회마다 일반 스태미나 +'+amount(1)+accrued+' · 파이팅 중 10초마다 체력 '+amount(medicineCaseHeal)+' 회복',
   ancientBook:treasure,
   crewDiary:stats+' +'+amount(5)+'%',
   chefKnife:sale,
   strawHat:stats+' +'+amount(3)+'% · 보스전 파워후킹 MAX 확률 +'+amount(100)+'%'+stunEffect
  };
  return owner?heroes[owner][0]+' 착용 시 · '+labels[id]+' · '+boss+amount(50)+'%':labels[id];
 }
 for(const [id,item] of Object.entries(goods)){
  if(item.type==='acc')item.effect=accessoryEffect(id);
 }
 for(const id of guardAccessories)goods[id].previewEffect=describeAccessory(id,null,1);
 goods.crystalBrooch.previewName='크리스탈 브로치';
 goods.crystalBrooch.previewEffect=describeAccessory('crystalBrooch',null,1);
 const apparel={
  blackHoodie:['검은 후드','shirt','10초마다 체력 5 회복 · 검은 포켓바지와 함께 착용하면 10초마다 5 추가 회복'],
  blackCargoPants:['검은 포켓바지','pants','10초마다 체력 5 회복 · 검은 후드와 함께 착용하면 10초마다 5 추가 회복'],
  blackTee:['동아 블랙 티셔츠','shirt','로드 버티기 한도 +10% · 파워후킹 성공 시 회수 거리 +10%'],
  whiteTee:['동아 화이트 티셔츠','shirt','로드 버티기 한도 +10% · 파워후킹 재사용 시간 1초 감소'],
  brownShorts:['동아 브라운 반바지','pants','물고기 한 마리 획득 시 로드·릴 내구도 각각 1 회복 (최대 100)'],
  blackShorts:['동아 블랙 반바지','pants','물고기 획득 시 정산가의 10%를 즉시 추가 코인으로 지급']
 };
 for(const [id,[name,type,effect]] of Object.entries(apparel))goods[id]={name,type,effect,price:6000,level:1};
 const hasSantaSet=c=>c?.shirt==='santaShirt'&&c.pants==='santaPants';
 const santaSetEffect='랜딩 추가 코인 +20% · 보물 획득 확률 +200% · 빨간색 오로라';
 for(const [id,type,name] of [['santaShirt','shirt','산타 상의'],['santaPants','pants','산타 하의']]){
  goods[id]={name,type,art:id,level:1,price:0,bound:true,fixedOptions:true,
   effect:'크리스마스 선물 · 산타 상의와 하의를 함께 착용하면 '+santaSetEffect+' · 거래 불가'};
 }
 const treasureJigs=['devilJig','lureJig','poseidonShard'];
 const dreamTreasureJigs=[...treasureJigs,'rainbowJig'];
 goods.fullMoonJig={name:'보름달의 지그',type:'jig',level:97,treasure:true,art:'fullMoonJig',
  maxBoost:50,rushBlockSeconds:5,find:50,unseen:50,
  effect:'파워후킹 MAX 확률 +50% · MAX 적중 시 5초간 돌진 봉쇄 · 보물 발견 확률 +50% · 미확인 어종 확률 +50%'};
 goods.scholarJig={name:'학자의 텅스텐 지그',type:'jig',level:90,treasure:true,art:'scholarJig',
  maxBoost:50,wind:10,instantKill:20,effect:'파워후킹 MAX 확률 +50% · 릴링 +10% · 파워후킹 MAX 적중 시 즉사 20%'};
 goods.rainbowJig={name:'무지개 지그',type:'jig',level:65,treasure:true,art:'rainbowJig',effect:'몽환의 섬 무지개 나무로 깎은 지그 · 보물 발견 +50% · 대어 확률 +50% · 파워후킹 MAX 적중 시 10% 확률로 물고기가 5초간 기절합니다.'};
 goods.devilJig={name:'악마의 지그',type:'jig',level:30,treasure:true,art:'devilJig',effect:'돌진할 때마다 10% 확률로 물고기가 5초 동안 기절합니다. 기절 중 장력은 0%입니다.'};
 goods.lureJig={name:'유혹의 지그',type:'jig',level:30,treasure:true,art:'lureJig',effect:'한 마리 히트 시 힘 100% · 10% 확률로 두 마리 히트 시 각각 75%씩, 합산 힘 150%'};
 goods.poseidonShard={name:'포세이돈의 창날조각',type:'jig',level:45,treasure:true,art:'poseidonShard',effect:'대어 상대 파워후킹 MAX 확률 +50% · 보물 발견 확률 +50%'};
 // Weight only numeric effects. Ownership, wear and trade use each exact stock key.
 const copies=(c,id)=>c.slots.reduce((n,key)=>n+(baseId(key)===id?Math.round(1000*labRate(key)):0),0)/1000;
 const uniqueRate=(c,id)=>c.slots.reduce((best,key)=>baseId(key)===id?Math.max(best,labRate(key)):best,0);
 // Each equipped copy contributes its own upgraded bonuses and fixed health cost.
 const cursedRingStat=(c,field)=>c.slots.reduce((sum,id)=>baseId(id)==='cursedRing'?sum+goods[id][field]:sum,0);
 const relicRate=(c,kind)=>{const item=relic(c,kind);return item?item.enhancementRate||1:0};
 function wholeBonus(c,carry,amount){
  // Keep the saved fifths unit and accumulate half-percent forge steps exactly.
  const thousandths=Math.round((c[carry]||0)*200)+Math.round(amount*1000);
  if(thousandths%1000)c[carry]=(thousandths%1000)/200;else delete c[carry];
  return Math.floor(thousandths/1000);
 }
 function fishingBookXp(c,book,count=1){
  if(!book)return 0;
  const before=c.book??0;
  c.book=before+count;
  const groups=Math.floor(c.book/5)-Math.floor(before/5);
  return groups?wholeBonus(c,'bookFifths',groups*Number(book)):0;
 }
 const activeItem=(c,id)=>c.hero===goods[id].owner?copies(c,id):0;
 function singleAccessoryKind(id,item){
  return item?.singleEquipKind??(keeperRelics.includes(id)||id==='whaleEye'||id==='blackKnightSpearTip'?id:null);
 }
 const keeperConflict=(c,id,slot)=>keeperRelics.includes(baseId(id))&&c.slots.some((other,i)=>i!==slot&&baseId(other)===baseId(id));
 function healthTreasureConflict(c,id,slot){
  const kind=goods[id]?.singleEquipKind;
  return !!kind&&c.slots.some((other,i)=>i!==slot&&goods[other]?.singleEquipKind===kind);
 }
 // Stock already includes equipped copies. Only clear surplus slot references on old saves.
 function clearDuplicateHealthTreasures(slots){
  const kept=new Map();
  const option=item=>item.stunSeconds??item.maxBoost??item.find??item.enhancementRate??1;
  slots.forEach((id,i)=>{
   const item=goods[id],base=baseId(id);
   const kind=singleAccessoryKind(base,item);
   if(!kind)return;
   const prior=kept.get(kind);
   if(prior===undefined){kept.set(kind,i);return;}
   if(option(item)>option(goods[slots[prior]])){
    slots[prior]=null;
    kept.set(kind,i);
   }else slots[i]=null;
  });
 }
 const statBonus=c=>1+.05*activeItem(c,'crewDiary')+.03*activeItem(c,'strawHat')+(c.hero==='usopp'?.20:.10)*copies(c,'keeperScale');
 function statMultiplier(c,fish){
  const meal=fish?fish.meal==='sashimi':c.meal?.id==='sashimi'&&c.meal.left>0;
  return statBonus(c)*(meal?1.2:1)*((fish?.witchSource||fish?.loc)==='blackSea'&&blackSeaSet(c)?1.3:1);
 }
 // Equipment bonuses scale the grade's base chance. Growth adds percentage points afterwards.
 const hookMaxBase=Object.freeze({normal:.0625,boss:.05,mega:.0375,ultra:.025});
 const hookMaxBaseV13=Object.freeze({normal:.0625,boss:.05,mega:.04,ultra:.03});
 const hookMaxChancePerPoint=.0001;
 // One ceiling per grade. The second entry describes conditional jig or hat bonuses.
 const hookMaxGroups=[
  [['일반',{}],['대어·챔피언',{large:true}]],
  [['보스',{boss:true}],['대어·챔피언 보스',{boss:true,large:true}]],
  [['메가급',{mega:true}],['메가급 보스',{mega:true,boss:true}]],
  [['울트라급',{ultra:true}],['울트라급 보스',{ultra:true,boss:true}]]
 ];
 function powerHookMax(c,fish={},trialRules){
  const boss=!!fish.boss,mega=!!fish.mega,ultra=!!fish.ultra;
  const large=!!(fish.large||fish.champion||fish.trophy||mega||ultra);
  const set=blackSeaSet(c);
  const rod=(set?100:c.rod==='afterglowRod'?100:(goods[c.rod]?.maxBoost||0))*rodPerformance(c);
  const reel=(goods[c.reel]?.maxBoost||0)*reelPerformance(c);
  const charms=goods.ruby.maxBoost*copies(c,'ruby')+50*copies(c,'bladeNecklace')+20*copies(c,'keeperFang')+20*copies(c,'heraclesRing')
   +cursedRingStat(c,'maxBoost')+(relic(c,'guardianRing')?.maxBoost||0)+(relic(c,'knightBelt')?.maxBoost||0)
   +(relic(c,'crystalTiara')?.maxBoost||0)+(relic(c,'orcaTooth')?.maxBoost||0)+(relic(c,'ancientKnightRing')?.maxBoost||0);
  const magic=witchHatActive(c)&&(trialRules==null||trialRules>=15);
  const helm=goods[c.hat]?.canalKind?goods[c.hat]:null;
  const hat=(boss?100*activeItem(c,'strawHat'):0)+(magic?goods.witchHat.maxBoost:0)+(c.hat==='ignionHat'?goods.ignionHat.maxBoost:0)+(helm?.maxBoost||0);
  const jig=large&&c.jig==='poseidonShard'?50:goods[c.jig]?.maxBoost||0;
  const captain=(hasShirt(c,'captainJacket')?100:0)+(captainSet(c)?50:0);
  const angel=soulSet(c),polar=hasPolarSeal(c);
  const bonus=rod+reel+charms+hat+jig+captain+(snowCount(c)>=3?50:0)
   +(hasShirt(c,'soulShirt')?100:0)+(angel?100:0)+(polar?100:0)+(trialRules==null?spellstoneBonus(c,4,fish):0);
  // Previously issued Dark Trial tickets must replay with their original odds.
  const legacy=trialRules!=null&&trialRules<11;
  const rates=trialRules===13?hookMaxBaseV13:hookMaxBase;
  const base=trialRules!=null&&trialRules<13?1/16:
   ultra?rates.ultra:mega?rates.mega:boss?rates.boss:rates.normal;
  const gearCap=legacy
   ? (mega ? .30 : boss ? .45 : large ? .40 : .35)
   : (ultra ? .25 : mega ? .30 : boss ? .35 : .40);
  const growthBonus=(c.stats?.[0]??0)*hookMaxChancePerPoint;
  const pet=fightPet(c,fish);
  // Use the level at casting during combat, and the current saved XP in previews.
  let cap=gearCap,legacyPetChance=0;
  if(Object.hasOwn(pets,pet)){
   const frozen=fish.petLevel??c.tripPetLevel;
   const lv=frozen??(fish.hero&&fish.loc?1:petLevel(c,pet));
   if(trialRules!=null&&trialRules<12){
    // Preserve the old direct chance boost only when replaying a prior ticket.
    legacyPetChance=.10+.10*petLevelSteps(trialRules<9?1:lv)/(maxLevel-1);
    if(trialRules===5||trialRules===6)cap+=legacyPetChance;
   }else{
    cap=(gearCap*100+petCapBonus(lv)*100)/100;
   }
  }
  if(magic&&witchSet(c))cap=(cap*100+2)/100;
  if(ignionSet(c))cap=(cap*100+3)/100;
  if(angel)cap=(cap*100+4)/100;
  if(polar)cap=(cap*100+3)/100;
  if(helm)cap=(cap*100+helm.maxCap)/100;
  if(hasNasrNecklace(c))cap=(cap*100+2)/100;
  const chance=Math.min(cap,base*(100+bonus)/100+growthBonus+legacyPetChance);
  const soul=fish.soulBoost&&relic(c,'soulNecklace');
  if(soul){
   if(trialRules==null||trialRules>=18){
    const fixed=soul.soulMaxChance;
    return {base,bonus,growthBonus,cap:fixed,chance:fixed,soulActive:true};
   }
   // Matches issued before automatic absorption used a +500% base bonus.
   const boost=base*5,limit=legacy?Math.min(1,cap+boost):cap;
   return {base,bonus:bonus+500,growthBonus,cap:limit,chance:Math.min(limit,chance+boost)};
  }
  return {base,bonus,growthBonus,cap,chance};
 }
 function hookTier(c,boss,rand=Math.random,large=false,mega=false,soulBoost=false,pet,trialRules,petLevel,ultra=false,chanceScale=1){
  const roll=rand();
  const max=powerHookMax(c,{boss,large,mega,ultra,soulBoost,pet,petLevel},trialRules);
  const chance=max.soulActive?max.chance:max.chance*Math.max(0,Math.min(1,chanceScale));
  // Below 1/16, reserve just the final MAX interval and split the remainder evenly.
  if(chance<1/16)return roll>=1-chance?15:Math.min(14,Math.floor(roll*15/(1-chance)));
  // Preserve the old draw order for existing tickets and higher chances.
  const tier=Math.floor(roll*16);
  if(tier===15)return tier;
  return chance>1/16&&rand()<(16*chance-1)/15?15:tier;
 }
 const rodMaterials=Object.freeze(['whiteHorn','rodScroll']);
 function newsItem(id){const g=goods[id];return !!(g&&(g.type==='acc'||g.treasure||g.rare))}
 // Treasure announcements are independent of which registered items admins can grant.
 function canAnnounceItem(id){return newsItem(id)||Object.hasOwn(gemNames,id)}
 function bossChance(c,loc){
  if(loc==='lostSouls'||loc==='descendantsSea'||timedTrial(loc)||loc==='poseidonSea'||loc==='kuwaIsland'||loc==='tradeHarbor')return 0;
  if(loc==='blackRoad'||loc==='witchIsland')return 1;
  const base=(loc==='knightCanal'||loc==='nasrSea'||loc==='homecoming')?.03:loc==='scylla'?.01:Math.min(.01,.001+level(c)*.00034);
  const matching=c.slots.reduce((n,id)=>n+(goods[id]?.owner===c.hero?labRate(id):0),0);
  const chance=base*(1+.5*copies(c,'keeperFang'))*(1+.5*uniqueRate(c,'whaleEye'))*(1+(goods[c.reel]?.boss||0)*reelPerformance(c)/100)*(1+.5*matching)*(1+.5*copies(c,'ruby')+.3*copies(c,'a1'))*(c.jig==='jBoss'?1.3:1);
  return Math.min(chance*(c.hat==='snowHat'?1.5:1)*spellstoneRate(c,11),economyLimits.bossChance);
 }
 const breadEffectTrips=5;
 const buffTrips=(c,id)=>c.buffs?.[id]===true?1:Number(c.buffs?.[id])||0;
 const specialtyBread=c=>{
  if(c.selectedBread==='plain')return undefined;
  const usable=id=>buffTrips(c,id)>0||breadStock(c,id)>0;
  if(['power','luck'].includes(c.selectedBread)&&usable(c.selectedBread))return c.selectedBread;
  return ['power','luck'].find(usable);
 };
 const breadCount=c=>Object.values(c.bread||{}).reduce((a,n)=>a+n,0);
 const breadStock=(c,id)=>c.bread?.[id]||0;
 const benefit=(c,id)=>c.breadEffects?.[id]||0;
 const loafBonus=(c,id)=>benefit(c,id)*events[id][6];
 const loafRate=(c,id,second)=>1+loafBonus(c,id)+(second?loafBonus(c,second):0);
 const fishBreadLimit=5;
 function fishBreadMade(s,id){
  return Object.values(s.crew).reduce((total,c)=>total+breadStock(c,id)+benefit(c,id),0);
 }
 function breadRecipes(group){
  if(!['all','normal','boss'].includes(group))throw Error('영구빵 종류를 다시 선택해 주세요.');
  return Object.entries(events).filter(([,row])=>group==='all'||(row[5]||'normal')===group);
 }
 // The inventory can contain pooled deposits from older characters. Keep
 // incomplete batches and any surplus beyond the account's craft limit.
 function breadClaimPlan(s,group){
  const c=current(s),counts={},items=[];
  let total=0;
  for(const [id,[,,need]] of breadRecipes(group)){
   const progress=c.deposits?.[id]||0;
   if(!Number.isSafeInteger(progress)||progress<need)continue;
   const made=fishBreadMade(s,id);
   const count=Math.min(Math.floor(progress/need),fishBreadLimit-made);
   if(!Number.isSafeInteger(count)||count<=0)continue;
   counts[id]=count;
   total+=count;
   items.push([id,progress,made,count]);
  }
  return {counts,total,token:JSON.stringify([s.active,group,items])};
 }
 // One open batch per recipe, just like depositing fish individually.
 // The game server recomputes this selection before changing either balance.
 function breadDepositPlan(s,group){
  const c=current(s),recipes=new Map();
  for(const [id,[,name,need]] of breadRecipes(group)){
   const progress=c.deposits?.[id]||0;
   if(progress>=need||fishBreadMade(s,id)>=fishBreadLimit)continue;
   recipes.set(name,{id,progress,room:need-progress,stock:[]});
  }
  c.fish.forEach((fish,i)=>{
   const recipe=recipes.get(fish.name);
   if(recipe&&breadIngredientMatches(recipe.id,fish))recipe.stock.push(i);
  });
  const indices=new Set(),counts={},items=[];
  let price=0,ready=0;
  for(const {id,progress,room,stock} of recipes.values()){
   if(!stock.length)continue;
   stock.sort((a,b)=>(c.fish[a].price||0)-(c.fish[b].price||0));
   const selected=stock.slice(0,room);
   counts[id]=selected.length;
   if(selected.length===room)ready++;
   for(const i of selected){
    const fish=c.fish[i];
    indices.add(i);
    price+=fish.price||0;
    items.push([id,progress,i,fish.price,fish.kg,fish.cm,fish.boss,fish.champion,fish.mega,fish.metal,...(fish.ultra?['ultra']:[])]);
   }
  }
  return {counts,indices,total:indices.size,price,ready,token:JSON.stringify([s.active,group,items])};
 }
 function remaining(s,used,day){
  return s.staminaDay===day?s.stamina:Math.max(0,20-used);
 }
 function checkKuwaLevel(c){
  if(!c||level(c)<pointLevels.kuwaIsland)throw Error('쿠와섬의 비밀은 Lv.130부터 플레이할 수 있습니다.');
 }
 function spendKuwaJig(s){
  const c=current(s);
  checkKuwaLevel(c);
  if(!Number.isSafeInteger(c.bag.kuwaJig)||c.bag.kuwaJig<1)throw Error('쿠와 지그가 없습니다. 이장님에게 쿠와 열매 5개를 지그 2개로 교환하세요.');
  return --c.bag.kuwaJig;
 }
 function spendStamina(s,used,day){
  const c=current(s);
  if(s.staminaDay!==day){s.staminaDay=day;s.stamina=Math.max(0,20-used);}
  const special=specialtyBread(c);
  if(special){
   if(!buffTrips(c,special)){
    c.bread[special]--;
    c.buffs??={};
    c.buffs[special]=breadEffectTrips;
   }
   return;
  }
  if(s.stamina<=0){
   if(!breadStock(c,'plain'))throw Error('STAMINA_EMPTY');
   c.bread.plain--;s.stamina=5;
  }
  s.stamina--;
  const medicineCount=activeItem(c,'medicineCase');
  if(medicineCount){
   c.medicineTrips=((c.medicineTrips||0)+1)%5;
   if(c.medicineTrips===0){
    const refund=wholeBonus(c,'medicineFifths',medicineCount);
    s.stamina=Math.min(20,s.stamina+Math.min(refund,economyLimits.medicineRefund));
   }
  }
 }
 const traits={luffy:[0,0,1.32,1.22,1,1],zoro:[0,.09,1,.65,1,1],sanji:[.055,0,1,1,1.3,1],nami:[0,-.14,.79,1,1,1],robin:[0,0,1,1,1,1],usopp:[-.14,0,1,1,.83,1],chopper:[0,0,1,1.32,1,1.35]};
 const pairedFishShare=.75;
 function doubleHitChance(c){
  // Upgrades change the coin reward only. Use a single draw for both items.
  return c.jig==='kuwaTreasure'?.30:c.jig==='lureJig'?.10:0;
 }
 function hitStrengthMultiplier(doubleHit){
  // A double hit fights as one encounter; each of the two fish contributes 75%.
  return doubleHit === true ? 2 * pairedFishShare : 1;
 }
 const predatorWind=rate=>1+.20*rate, predatorFinish=rate=>1+.30*rate;
 function eclipseReduction(rate){
  return Math.min(combatLimits.eclipseReduction,scaledValue(.30,rate));
 }
 function reelTurnRecovery(c,reel,speed=traits[c.hero][4]){
  return speed*reelPerformance(c)*(goods[baseId(c.reel)]?.wind!=null?reel.value/180:labRate(c.reel))*(1+(benefit(c,'salt')+benefit(c,'gearBun'))*.01)*(c.jig==='j2'?1.08:c.jig==='j3'?1.04:1)*loafRate(c,'flyingBun')*(1+.20*relicRate(c,'whaleWing'))*(1+.20*uniqueRate(c,'oceanCompass'))*(witchCloakActive(c)?1.15:1);
 }
 function rawReelingPower(c,reel,multiplier,energy,fish){
  const predator=uniqueRate(c,'predatorNecklace');
  const reelBonus=isElectric(c)?50*labRate(c.reel):(reel?.wind??(reel?reel.rank*2+reel.value/12:0));
  return multiplier*(heroes[c.hero][2]+c.stats[1]+reelBonus*reelPerformance(c))/100*(1+.2*relicRate(c,'knightBelt'))*(1+.2*uniqueRate(c,'ancientRoyalCrown'))*(1+(goods[c.jig]?.wind||0)/100)*(activeWing(c)==='harmony'?(fish?.legacyWingRates?1.5:1.25):1)
   *(c?.hat==='captainHat'?1.2:c?.hat==='soulHat'?1.3:1)*(c.boots==='soulBoots'?1.1:1)*(hasPolarSeal(c)?1.3:1)*(1+(goods[c.hat]?.canalWind||0)/100)*(c.boots==='snowBoots'?1.15:c.boots==='ignionBoots'?1.2:1)*predatorWind(predator)*(energy<=30?predatorFinish(predator):1)*loafRate(c,'peachDanish','dreamChiffon')*(1+.15*relicRate(c,'museNecklace'))*(1+.25*uniqueRate(c,'oceanCompass'))*spellstoneRate(c,2,fish);
 }
 function forgedReelingPower(c,reel,multiplier,energy,fish){
  const power=rawReelingPower(c,reel,multiplier,energy,fish);
  if(!forgeLevel(c.reel)&&!forgeLevel(c.hat)&&!c.slots.some(forgeLevel))return power;
  const original=withoutForge(c),originalReel=goods[original.reel];
  const originalPower=rawReelingPower(original,originalReel,statMultiplier(original,fish),energy,fish);
  const originalRecovery=originalPower*reelTurnRecovery(original,originalReel);
  return Math.min(power,originalRecovery*combatLimits.reelRecoveryMultiplier/reelTurnRecovery(c,reel));
 }
 function reelingPower(c,reel,multiplier,energy,fish){
  const power=forgedReelingPower(c,reel,multiplier,energy,fish);
  if(fish?.legacyReeling)return power;
  // Reserve half a percentage point for every potential allocation through
  // Lv.200. The earned part is already in power, so only soften the excess.
  const start=combatLimits.windThreshold+minimumWindPerPoint*Math.min(maxLevel-1,c.stats[1]);
  if(power<=start)return power;
  const finish=energy<=30&&uniqueRate(c,'predatorNecklace')>0;
  const limit=finish?combatLimits.predatorWindLimit:combatLimits.windLimit;
  const room=limit-combatLimits.windThreshold-minimumWindPerPoint*(maxLevel-1);
  const excess=power-start;
  return start+room*excess/(room+excess);
 }
 // This floor applies to the effect of reeling against the same 100% setup.
 // Other gear and location modifiers retain their own separate effects.
 const reelingDragFactor=wind=>Math.max(combatLimits.minWindPayout,1/wind);
 function fishLoad(fish){
  return Math.min(2,Math.log1p((fish?.kg||0)/12)*.55+(fish?.cm||0)/260+(fish?.boss?.22:0));
 }
 function fightStats(c,fish,afterRush=false,energy=100){
  const r=goods[c.rod],e=goods[c.reel],lv=level(c),[wind,hook,range,payout,speed,drag]=traits[c.hero];
  const rodRate=rodPerformance(c),reelRate=reelPerformance(c);
  const reel=e?.rank||0,quality=(r?.rank||0)*rodRate+reel*reelRate;
  const trait=[r,e].reduce((sum,g,i)=>sum+(g?(g.trait??(g.rank%2?1:-1))*(.025+.004*g.rank)*(i===0?rodRate:reelRate):0),0);
  // Timed replay encounters carry legacyReeling and retain their versioned rules.
  const mate=fish?.doubleHit && !('legacyReeling' in fish) && !fish.harbor && !fish.harborStage && !fish.tug && !fish.wall && !fish.divine && fish.secondFish;
  const load=mate?(fishLoad(fish)+fishLoad(mate))*pairedFishShare:hitStrengthMultiplier(fish?.doubleHit)*fishLoad(fish);
  const manica=uniqueRate(c,'poseidonManica');
  const hookLength=(hasShirt(c,'blackTee')?1.1:1)*(1+.2*manica)*loafRate(c,'galeCroissant')*spellstoneRate(c,1,fish);
  const mealBoost=statMultiplier(c,fish);
  const reelPower=reelingPower(c,e,mealBoost,energy,fish);
  const payoutFactor=fish?.legacyReeling?payout/reelPower:payout*reelingDragFactor(reelPower);
  const cap=n=>Math.min(.88,Math.max(.035,n));
  const electric=isElectric(c);
  const spear=uniqueRate(c,'blackKnightSpearTip'),spearBaseChance=c.hero==='luffy'?15:10;
  const spearInstant=c.slots.reduce((best,id)=>baseId(id)==='blackKnightSpearTip'?Math.max(best,accessoryInstantLand(spearBaseChance,goods[id])):best,0);
  const fangInstant=c.slots.reduce((total,id)=>baseId(id)==='keeperFang'?total+accessoryInstantLand(10,goods[id]):total,0);
  const guardian=relic(c,'guardianRing'),guardianRing=!!guardian;
  const christopher=relic(c,'christopherRing');
  const christopherInstant=christopher?accessoryInstantLand(christopher.instantKill,christopher):0;
  const ruby=Math.max(1,uniqueRate(c,'ruby')),rubyStun=10*ruby;
  const belt=relic(c,'knightBelt');
  const serpent=relic(c,'serpentBelt');
  const robinson=uniqueRate(c,'robinsonBelt');
  const eclipse=1-eclipseReduction(uniqueRate(c,'eclipseRing')),predator=uniqueRate(c,'predatorNecklace');
  const strike=activeWing(c)==='strike';
  const {stunChance:broochStunChance,deathChance:broochDeathChance}=crystalStats(c);
  const instantLand=(hasShirt(c,'captainJacket')?20:hasShirt(c,'soulShirt')?25:0)+(r?.instantKill||(c.rod==='deepSeaRod'?20:0))*rodRate+(e?.instantKill||(c.reel==='rainbowReel'?10:0))*reelRate+(goods[c.jig]?.instantKill||0)+fangInstant+spearInstant+(guardian?accessoryInstantLand(10,guardian):0)+scaledValue(100,broochDeathChance)+christopherInstant+spellstoneBonus(c,6,fish);
  const medicineReduction=Math.min(combatLimits.medicineMissReduction,.20*activeItem(c,'medicineCase'));
  const reelMiss=cap(.34+.15*load-lv*.0045-c.stats[1]*.006-(electric?.20*labRate(c.reel):e?.miss?e.miss/100:reel*.014)*reelRate+wind-benefit(c,'braid')*.01-(afterRush?(c.hero==='robin'?.20:0)+benefit(c,'croissant')*.01:0))*(1-medicineReduction)*(c.jig==='j4'?.8:1)*(1-.20*predator)*(c?.hat==='soulHat'?.7:c?.hat==='captainHat'||c?.hat==='snowHat'?.8:1);
  return {rushTension:eclipse*(1-.20*relicRate(c,'whaleWing'))*(1-.20*uniqueRate(c,'oceanCompass'))*(1-(r?.rushGuard||0)*rodRate)*(1-(serpent?.canalRush||0)/100)*(1-spellstoneBonus(c,9,fish)/100),dragDistance:eclipse*(1-(serpent?.canalDrag||0)/100)*(c.pants==='soulPants'?.7:c.pants==='poseidonPants'||c.pants==='ignionPants'?.8:c.pants==='snowPants'?.75:1)*loafRate(c,'pistonPretzel','ivoryHorn'),rushBlockSeconds:goods[c.jig]?.rushBlockSeconds||0,
   predatorWind:predatorWind(predator),predatorFinish:predatorFinish(predator),load,trait,guardianRing,beltStunSeconds:belt?.stunSeconds||0,beltStunChance:beltStunChance*relicRate(c,'knightBelt'),
   spearStunChance:spearBaseChance*spear/100,spearStunSeconds:spear?spearStunSeconds:0,broochStunChance,broochDeathChance,
   christopherStunChance:christopher?scaledValue(christopher.stunChance,christopher.enhancementRate||1):0,
   christopherStunSeconds:christopher?.stunSeconds||0,
   rodStunChance:(r?.stunChance||0)*rodRate,
   instantLandChance:instantLandRate(c,fish,instantLand,strike),
   powerHookStunChance:Math.min(combatLimits.maxHookStunChance,(rubyStun+10*copies(c,'bladeNecklace')+stunBonusPoints*activeItem(c,'strawHat')+spellstoneBonus(c,7,fish))/100),
   powerStunSeconds:basicStunSeconds,
   holdStunChance:Math.min(combatLimits.holdStunChance,stunBonusPoints*activeItem(c,'threeBelt')/100),
   holdStunSeconds,
   biteWindow:2.4*(1+.02*benefit(c,'swordFougasse'))*(c.jig==='j0'?1.05:1)*loafRate(c,'kingEelTwist'),
   harborCounter:robinson>0,
   holdTension:(c.jig==='j1'?.90:c.jig==='j3'?.95:1)*(1-.01*benefit(c,'eelTwist'))*loafRate(c,'grouperRoll','armorRye')*(1-.20*robinson),
   reelMiss:Math.max(combatLimits.reelMissFloor,reelMiss),
   hookMiss:(electric?.05:0)+cap(.40+.18*load-lv*.005-c.stats[0]*.008-quality*.007-trait+hook-benefit(c,'bean')*.01-(fish?.powerBread?.15:0)),
   // Apply after tier selection so tiers below MAX keep their original range.
   keeperMaxRecovery:(keeperSet(c)?1+keeperMaxBonus/100:1)*(1+.35*relicRate(c,'orcaTooth'))*(witchHatActive(c)?1.20:1)*(1+(relic(c,'ancientKnightRing')?.canalMaxRecovery||0)/100)*(hasNasrNecklace(c)?1.3:1)*spellstoneRate(c,5,fish),
   hookMin:hookLength*mealBoost*.035*range*(1+trait+(benefit(c,'cheese')+benefit(c,'coralLoaf'))*.01)*loafRate(c,'coralTart'),
   hookMax:hookLength*mealBoost*.115*range*(1+trait+benefit(c,'chocolate')*.02+benefit(c,'mistBagel')*.01)*loafRate(c,'spiralPie'),
   line:payoutFactor*Math.max(.30,1+trait-.012*lv-quality*.012-benefit(c,'walnut')*.02),
   reel:reelTurnRecovery(c,e,speed),
   drag:drag*(1+(benefit(c,'roll')+benefit(c,'rayPita'))*.01)*loafRate(c,'inkBun','krakenBraid'),
   rush:(1-(benefit(c,'baguette')+benefit(c,'beaconBrioche'))*.01)*loafRate(c,'moonRibbon','abyssChoux'),
   tension:(1-(benefit(c,'cream')+benefit(c,'lanternChoux'))*.01)*(1-.2*manica)*loafRate(c,'morayRoll'),manica};
 }
 const soldInShop=g=>!g.bound&&g.type!=='master'&&!g.lab&&!g.forgeLevel&&!g.papa&&g.type!=='part'&&(!g.treasure||g.shopStock===true);
 const buybackPercent=40;
 const repairBasisPoints=140,repairPercent=repairBasisPoints/100;
 // A drop-only treasure's level sets its buyback. Derive its catalog value
 // from the same percentage used for store equipment and rolled previews.
 function treasurePrice(level){
  const buyback=level<=10?30000:level===20?37500:level===99?150000:level*1500;
  return buyback*100/buybackPercent;
 }
 function salePrice(g){
  if(g.spellstone)return 10000;
  const price=g.preview?treasurePrice(g.level):g.price;
  return Math.floor(price*buybackPercent/100);
 }
 const papaPrice=g=>g.papa?g.price:Math.floor(g.price*.8);
 const xpCurveVersion=9;
 const fresh=()=>({xpCurveVersion,active:null,crew:{},trips:{},day:'',used:0});
 function normalizeAncientStock(stock,wear=false){
  if(!stock)return;
  for(const id of Object.keys(stock)){
   const key=canonicalAncient(id);if(key===id)continue;
   if(wear)(stock[key]??=[]).push(...stock[id]);else stock[key]=(stock[key]||0)+stock[id];
   delete stock[id];
  }
 }
 function normalizeAncientCatch(f){
  if(!f)return;
  for(const key of ['castRod','castReel','drop','extraDrop'])if(Object.hasOwn(f,key))f[key]=canonicalAncient(f[key]);
  if(f.secondFish)normalizeAncientCatch(f.secondFish);
 }
 function normalizeAncient(s){
  normalizeAncientStock(s.pendingBag);
  for(const h of Object.values(s.crew||{})){
   normalizeAncientStock(h.bag);normalizeAncientStock(h.wornStock,true);
   for(const type of ['rod','reel'])if(Object.hasOwn(h,type))h[type]=canonicalAncient(h[type]);
  }
  for(const f of Object.values(s.trips||{}))normalizeAncientCatch(f);
 }
 // Legacy saves used two tops. Only move equipped references: the shared
 // bag already includes every copy, even the ones currently being worn.
 function normalizeClothing(c){
  const lv=level(c);
  if(c.shirt==='captainHat'||'shirt2' in c){
   const tops=[c.shirt,c.shirt2];
   if(tops.includes('captainHat'))c.hat='captainHat';
   c.shirt=tops.find(id=>goods[id]?.type==='shirt'&&lv>=goods[id].level)||null;
   delete c.shirt2;
  }
  if(lv<witchItem.level){
   if(c.hat==='witchHat')c.hat=null;
   if(c.shirt==='witchCloak')c.shirt=null;
  }
  if(lv<glacierItem.level){
   for(const id of glacierRecipes)if(c[goods[id].type]===id)c[goods[id].type]=null;
  }
  if(lv<pointLevels.lostSouls){
   for(const id of soulGear)if(c[goods[id].type]===id)c[goods[id].type]=null;
  }
  if(lv<ignionItem.level){
   for(const id of Object.keys(ignionRecipe))if(c[goods[id].type]===id)c[goods[id].type]=null;
  }
  if(lv<captainItem.level){
   if(c.hat)c.hat=null;
   if(c.boots)c.boots=null;
   if(c.shirt==='captainJacket')c.shirt=null;
  }
 }
 // Keep the single account stock on the active crew record, which is also
 // the wallet addressed by the transactional administrator grant functions.
 // Bag quantities include worn copies. Never add a copy for a slot or a preset.
 function migrateKuwaJig(s,bag){
  const id='kuwaTreasure',isKuwa=k=>baseId(k)===id;
  for(const k of Object.keys(bag)){
   if(k===id||!isKuwa(k))continue;
   const total=(bag[id]||0)+bag[k];
   if(!Number.isSafeInteger(total)||total<0)throw Error('쿠와섬의 지그 수량 확인이 필요합니다.');
   bag[id]=total;delete bag[k];
   if(s.tradeLocks?.[k]){s.tradeLocks[id]=true;delete s.tradeLocks[k]}
  }
  let available=bag[id]||0;
  const crew=Object.values(s.crew);
  function move(p,lv,limit){
   const legacy=p.slots?.some(isKuwa);
   if(legacy)p.slots=p.slots.map(k=>isKuwa(k)?null:k);
   if(isKuwa(p.jig)||(!p.jig&&legacy))
    p.jig=lv>=goods[id].level&&limit>0?id:null;
   return p.jig===id;
  }
  // Keep existing jig choices before filling any empty slots.
  for(const occupied of [true,false])for(const h of crew){
   if(isKuwa(h.jig)!==occupied)continue;
   if(move(h,level(h),available))available--;
  }
  for(const h of crew)for(const n of [1,2]){
   const p=h.equipmentPresets?.[n];
   if(p)move(p,level(h),bag[id]||0);
  }
 }
 function poolInventory(s){
  upgradeExperience(s);
  normalizeAncient(s);
  const target=s.crew[s.active];if(!target)return;
  for(const source of Object.values(s.crew)){
   if((dreamTreasureJigs.includes(source.jig)||source.jig==='fullMoonJig')&&level(source)<goods[source.jig].level)source.jig=null;
   if(!Array.isArray(source.slots))source.slots=[];
   while(source.slots.length<4)source.slots.push(null);
   clearDuplicateHealthTreasures(source.slots);
   normalizeClothing(source);
   if(level(source)<pointLevels.knightCanal){
    if(goods[source.hat]?.canalKind)source.hat=null;
    source.slots=source.slots.map(id=>goods[id]?.canalKind?null:id);
   }
   if(level(source)<pointLevels.kuwaIsland)source.slots=source.slots.map(id=>kuwaAccessories.includes(baseId(id))?null:id);
   if(level(source)<witchItem.level)source.slots=source.slots.map(id=>id==='seriOrb'?null:id);
   if(level(source)<pointLevels.oceanLight)source.slots=source.slots.map(id=>baseId(id)==='oceanCompass'?null:id);
   if(level(source)<pointLevels.tradeHarbor)source.slots=source.slots.map(id=>baseId(id)==='robinsonBelt'?null:id);
   if(level(source)<glacierItem.level)source.slots=source.slots.map(id=>glacierAccessories.includes(baseId(id))?null:id);
   if(level(source)<captainItem.level&&hasSoulNecklace(source))
    source.slots=source.slots.map(id=>baseId(id)==='soulNecklace'?null:id);
   if(level(source)<crystalAccessory.level)source.slots=source.slots.map(id=>crystalGear.includes(goods[id]?.singleEquipKind)?null:id);
   if(level(source)<queenMirror.level)source.slots=source.slots.map(id=>goods[id]?.art==='queenMirror'?null:id);
   if(level(source)<castleTackle.level)source.slots=source.slots.map(id=>castleAccessories.includes(goods[id]?.singleEquipKind)?null:id);
   if(level(source)<goods.cursedRing.level)source.slots=source.slots.map(id=>baseId(id)==='cursedRing'?null:id);
   if(level(source)<goods.poseidonShirt.level){
    if(source.shirt==='poseidonShirt')source.shirt=null;
    if(source.pants==='poseidonPants')source.pants=null;
    if(source.slots.some(id=>baseId(id)==='poseidonManica'))
     source.slots=source.slots.map(id=>baseId(id)==='poseidonManica'?null:id);
   }
   if(level(source)<goods.fullMoonJig.level){
    source.slots=source.slots.map(id=>['eclipseRing','predatorNecklace'].includes(baseId(id))?null:id);
   }
   if(level(source)<80)source.slots=source.slots.map(id=>Object.hasOwn(blackSeaRelics,goods[id]?.singleEquipKind)?null:id);
   if(uniqueRate(source,'ruby')&&level(source)<goods.ruby.level){
    source.slots=source.slots.map(id=>baseId(id)==='ruby'?null:id);
   }
   // The prince's gift belongs to this hero even while another hero holds the shared bag.
   if(!ownsNasrNecklace(source)||level(source)<pointLevels.nasrSea)
    source.slots=source.slots.map(id=>id==='nasrNecklace'?null:id);
   if(source===target)continue;
   if(source.pets){
    // The entire account collection follows the wallet, including zero
    // stamina companions and an optional active slot independent of presets.
    target.pets=source.pets;
    delete source.pets;
   }
   for(const key of ['coins','papaPasses']){
    if(source[key])target[key]=(target[key]||0)+source[key];
    delete source[key];
   }
   for(const key of ['bag','bread','deposits']){
    if(!source[key])continue;
    const dest=target[key]??={};
    for(const [id,count] of Object.entries(source[key]))dest[id]=(dest[id]||0)+count;
    delete source[key];
   }
   if(source.wornStock){
    target.wornStock??={};
    for(const [id,values] of Object.entries(source.wornStock))(target.wornStock[id]??=[]).push(...values);
    delete source.wornStock;
   }
   if(source.fish){target.fish=(target.fish||[]).concat(source.fish);delete source.fish}
  }
  target.coins=(target.coins||0)+(s.pendingCoins||0);delete s.pendingCoins;
  target.bag??={};target.fish??=[];
  for(const [id,count] of Object.entries(s.pendingBag||{}))target.bag[id]=(target.bag[id]||0)+count;
  delete s.pendingBag;
  migrateKuwaJig(s,target.bag);
  normalizeSpellstoneSlots(s,target);
  // Reconstruct exactly one visible copy from the active hero's durable entitlement.
  if(ownsNasrNecklace(target))target.bag.nasrNecklace=1;
  else delete target.bag.nasrNecklace;
  const before=wearSnapshot(s);
  for(const h of Object.values(s.crew)){
   // Unequip orphaned set pieces without consuming them or losing their wear.
   const paired=isStaff(h)||isElectric(h);
   for(const type of gearTypes){
    const item=goods[h[type]];
    if(!item)continue;
    if(item.set&&!paired||(item.set||item.ordinary||item.healthPenalty||item.reflectGuard)&&level(h)<item.level)h[type]=null;
   }
   if(!isStaff(h))delete h.previousStaffGear;
   if(!isElectric(h))delete h.previousElectricGear;
  }
  updateWornStock(s,before);
  pruneEquipmentPresets(s);
  for(const h of Object.values(s.crew)){
   if(h.equipmentPresets&&h.activePreset==null)h.activePreset=activePreset(h);
  }
 }
 const wornIds=c=>[c.rod,c.reel,c.jig,c.hat,c.shirt,c.pants,c.boots,...c.slots,...spellstoneSlots(c)];
 function wearers(s,id){
  const owners=id==='nasrNecklace'?[current(s)].filter(Boolean):Object.values(s.crew);
  return owners.flatMap(h=>wornIds(h).filter(item=>item===id).map(()=>h));
 }
 const current=s=>s.crew[s.active];
 const tackleStyle=(c,type)=>goods[c[type]]?.style||'S';
 function tackleReady(c){
  if(!c)return false;
  if(isStaff(c)||isElectric(c))return true;
  return gearTypes.every(type=>c[type]==null||goods[c[type]]?.type===type&&!goods[c[type]].set);
 }
 const tackleMessage='전동 세트와 푸른 지팡이는 각각 두 부품을 모두 갖춰 세트로 장착해 주세요.';
 // Check only new casts and cup entries. Worn gear can still be equipped,
 // repaired or replaced, and a cast on the last point can finish normally.
 function fishingLock(c){
  if(!tackleReady(c))return tackleMessage;
  if(isStaff(c))return '';
  const rod=(c.condition?.rod??100)<=0,reel=(c.condition?.reel??100)<=0;
  if(!rod&&!reel)return '';
  const item=rod&&reel?'로드와 릴':rod?'로드':'릴';
  return item+' 내구도가 0입니다. 동아Inc.에서 수리하거나 장비를 교체해 주세요.';
 }
 // Preserve the thresholds used by each save version and by older open tabs.
 const legacyLevelXp=[0];
 for(let lv=1;lv<=100;lv++){
  const steps=lv-60;
  legacyLevelXp[lv]=lv<=60?Math.ceil((lv-1)**2/3.55):981+steps*36+3*steps*(steps-1)/2;
 }
 const baseStep=legacyLevelXp[100]-legacyLevelXp[99];
 for(let lv=101;lv<=maxLevel;lv++)legacyLevelXp[lv]=legacyLevelXp[lv-1]+Math.round(baseStep*1.01**(lv-100));
 // Scale each already-rounded step, starting with start -> start + 1.
 function scaleLevelCosts(previous,start,percent){
  const next=previous.slice();
  for(let lv=start;lv<maxLevel;lv++){
   const cost=previous[lv+1]-previous[lv];
   next[lv+1]=next[lv]+Math.round(cost*percent/100);
  }
  return next;
 }
 const levelXpV2=scaleLevelCosts(legacyLevelXp,85,130);
 const levelXpV3=scaleLevelCosts(scaleLevelCosts(levelXpV2,90,120),95,120);
 const levelXpV4=scaleLevelCosts(levelXpV3,90,110);
 // Reconstruct v5 first. Apply the discount to each whole XP cost, not
 // to the cumulative thresholds or to an already discounted step.
 const levelXpV5=levelXpV4.slice(0,91);
 const costAt90=levelXpV4[91]-levelXpV4[90];
 const costAt100=costAt90+10*50;
 for(let lv=90;lv<maxLevel;lv++){
  const cost=lv<100?costAt90+(lv-90)*50:Math.round(costAt100*1.01**(lv-100));
  levelXpV5[lv+1]=levelXpV5[lv]+cost;
 }
 const levelXpV6=scaleLevelCosts(levelXpV5,90,70);
 // The extra 10% starts at 100→101 and uses each rounded v6 cost.
 const levelXpV7=scaleLevelCosts(levelXpV6,100,90);
 // Repair the three drops without moving either end of each interval.
 // Use the same 1% growth as above. Round cumulative shares so that the
 // original interval budget is exact and rounding errors don't accumulate.
 const levelXpV8=levelXpV7.slice();
 for(const [start,end] of [[8,10],[88,91],[99,104]]){
  const budget=levelXpV7[end]-levelXpV7[start];
  const weight=1.01**(end-start)-1;
  for(let lv=start+1;lv<end;lv++){
   const share=(1.01**(lv-start)-1)/weight;
   levelXpV8[lv]=levelXpV7[start]+Math.round(budget*share);
  }
 }
 // v9 discounts the cost of leaving each level. Preserve each band's
 // rounded total while joining the two rates with a rising 1 XP step.
 const levelXp=[0,0];
 const oldStep=lv=>levelXpV8[lv+1]-levelXpV8[lv];
 const boundary=(oldStep(100)*85+oldStep(101)*80)/200;
 for(const [start,end,percent] of [[1,101,85],[101,maxLevel,80]]){
  let budget=Math.round((levelXpV8[end]-levelXpV8[start])*percent/100);
  const steps=[],costs=[];
  let weight=0;
  for(let lv=start;lv<end;lv++){
   const bridge=Math.round(boundary+lv-100.5);
   const price=oldStep(lv)*percent/100;
   if(lv<=100?price>bridge:price<bridge){
    costs[lv]=bridge;
    budget-=bridge;
   }else{
    steps.push(lv);
    weight+=oldStep(lv);
   }
  }
  // Proportionally allocate the remaining XP. Largest remainders win,
  // breaking ties in favor of later levels so equal steps never invert.
  let left=budget;
  for(const lv of steps){
   costs[lv]=Math.floor(oldStep(lv)*budget/weight);
   left-=costs[lv];
  }
  const remainder=lv=>oldStep(lv)*budget%weight;
  steps.sort((a,b)=>remainder(b)-remainder(a)||b-a);
  for(let i=0;i<left;i++)costs[steps[i]]++;
  for(let lv=start;lv<end;lv++)levelXp[lv+1]=levelXp[lv]+costs[lv];
 }
 function thresholdsForVersion(version){
  if(version>=xpCurveVersion)return levelXp;
  if(version>=8)return levelXpV8;
  if(version>=7)return levelXpV7;
  if(version>=6)return levelXpV6;
  if(version>=5)return levelXpV5;
  if(version>=4)return levelXpV4;
  if(version>=3)return levelXpV3;
  return version>=2?levelXpV2:legacyLevelXp;
 }
 function xpForLevel(lv){return levelXp[Math.min(maxLevel,lv)]}
 function levelAtXp(xp,thresholds){
  let low=1,high=maxLevel;
  while(low<high){
   const mid=(low+high+1)>>1;
   if(xp>=thresholds[mid])low=mid;else high=mid-1;
  }
  return low;
 }
 // Only a timed replay snapshot uses the previous curve. Saved crew and
 // pets always use the current thresholds with their full earned XP.
 function heroThresholds(c){return c?.trialXpVersion===8?levelXpV8:levelXp}
 function level(c){return levelAtXp(c.xp,heroThresholds(c))}
 // The admin roster reads raw saves, including characters that have not
 // signed in since the discount. Use the same total as a normal profile read.
 function savedLevel(xp,version){return levelAtXp(upgradedXp(xp,version),levelXp)}
 function convertXp(xp,from,to){
  if(xp<=0)return xp;
  const lv=levelAtXp(xp,from),earned=xp-from[lv];
  if(lv===maxLevel)return to[lv]+earned;
  const oldCost=from[lv+1]-from[lv],newCost=to[lv+1]-to[lv];
  return to[lv]+Math.min(newCost-1,Math.round(earned*newCost/oldCost));
 }
 function upgradedXp(xp,version){
  // Discounts and smoothing since v5 preserve all XP, even above the cap.
  // Earlier saves still receive their original migration to v5 exactly once.
  return version>=5?xp:convertXp(xp,thresholdsForVersion(version),levelXpV5);
 }
 function upgradeExperience(state){
  if(state.xpCurveVersion>=xpCurveVersion)return;
  for(const hero of Object.values(state.crew||{})){
   if(Number.isFinite(hero.xp))hero.xp=upgradedXp(hero.xp,state.xpCurveVersion);
  }
  state.xpCurveVersion=xpCurveVersion;
 }
 function legacyDisplayXp(xp,version){return convertXp(xp,levelXp,thresholdsForVersion(version))}
 const equipped=(c,id)=>wornIds(c).includes(id);
 // Full performance down to 50, then lose one percentage point per point
 // of durability. Missing condition on an older ticket means full performance.
 const tacklePerformance=hp=>(50+Math.max(0,Math.min(50,hp??100)))/100;
 function rodPerformance(c){
  return baseId(c.rod)==='staffUpper'?1:tacklePerformance(c.condition?.rod);
 }
 function reelPerformance(c){
  return baseId(c.reel)==='staffLower'?1:tacklePerformance(c.condition?.reel);
 }
 function rodAfterglow(c){
  return afterglowBonuses(labRate(c.rod)*rodPerformance(c));
 }
 function rodHookBonus(c,r=goods[c.rod]){
  return isElectric(c)?30*labRate(c.rod):(r?.hookBonus??(r?.rank||0)*3);
 }
 const shirtHookBonus=c=>hasShirt(c,'snowShirt')?15:hasShirt(c,'ignionShirt')?20:0;
 // Ordinary power hooks use a distance fraction instead of stats.hook.
 // Apply only the change in the rod's share of that combined stat.
 function rodHookRatio(c){
  const rate=rodPerformance(c);
  if(rate===1)return 1;
  const base=heroes[c.hero][1]+2*c.stats[0]+10*relicRate(c,'raulRing')+(relic(c,'ancientKnightRing')?.canalHook||0)+shirtHookBonus(c),rod=rodHookBonus(c);
  return (base+rod*rate)/(base+rod);
 }
 function stats(c,fish,energy=100){
  const bonus=statMultiplier(c,fish),h=heroes[c.hero],r=goods[c.rod],e=goods[c.reel];
  // A curse is fixed per equipped piece. Only the positive effects scale with upgrades.
  const penalty=(r?.healthPenalty||0)+(e?.healthPenalty||0)+cursedRingStat(c,'healthPenalty');
  const ring=relicRate(c,'raulRing');
  return {hook:bonus*(h[1]+2*c.stats[0]+10*ring+(relic(c,'ancientKnightRing')?.canalHook||0)+shirtHookBonus(c)+rodHookBonus(c,r)*rodPerformance(c))/100*(1+.1*copies(c,'a5'))*spellstoneRate(c,1,fish),
   wind:reelingPower(c,e,bonus,energy,fish),
   maxHealth:Math.round(bonus*(c.hat==='soulHat'?1.3:1)*(hasPolarSeal(c)?1.3:1)*(hasNasrNecklace(c)?1.3:1)*(hasShirt(c,'poseidonShirt')?1.2:1)*(c?.hat==='captainHat'||c?.hat==='snowHat'||c?.hat==='ignionHat'||witchHatActive(c)?1.2:1)*(1+.2*copies(c,'heraclesRing'))*(1+.1*relicRate(c,'guardianRing'))*(1+.15*ring)*(1+(relic(c,'queenMirror')?.mirrorHealth||0)/100)*(1+(relic(c,'pearlNecklace')?.canalHealth||0)/100)*(1+(goods[c.hat]?.canalHealth||0)/100)*(h[3]+healthPerPoint*(c.stats[3]??0))*(activeWing(c)==='strength'?1.25:1)*loafRate(c,'scarletMuffin','titanBun')*((100-penalty)/100)*spellstoneRate(c,3,fish))};
 }
 const gearTypes=['rod','reel'];
 const equipTypes=['jig',...gearTypes,'acc','hat','shirt','pants','boots','spellstone'];
 // Keep the shop price of retail goods such as the biscuit pouch.
 for(const g of Object.values(goods)){
  if(g.treasure&&equipTypes.includes(g.type)&&!g.shopStock)g.price=treasurePrice(g.level);
 }
 const starterKey=type=>type==='rod'?'starterRod':'starterReel';
 // A request identifies a catalog item (or an epic family and grade).
 // On fulfillment, transfer the seller's exact stock key, preserving all five options.
 function marketCategory(id){
  if(typeof id!=='string')return null;
  if(id.startsWith('want_')&&Object.hasOwn(rolledGear,id.slice(5)))return rolledGear[id.slice(5)].type==='acc'?'acc':'gear';
  if(/^want_(rod|reel|fusionRod|fusionReel|crystalRod|crystalReel|mobidonReel|obsidianRod)_[SABC]$/.test(id))return 'gear';
  const key=canonicalAncient(id);
  if(key==='j0'||!Object.hasOwn(goods,key)||goods[key].bound)return null;
  const type=goods[key].type;
  return type==='acc'?'acc':['rod','reel','jig','hat','shirt','pants','boots','spellstone'].includes(type)?'gear':'etc';
 }
 function requestKey(id){
  if(typeof id!=='string'||id.length>90||id==='j0'||!Object.hasOwn(goods,id))return null;
  const g=goods[id];
  // A stone can be listed by its exact roll only. Mail and reverse orders
  // use requestKey and cannot substitute a different level or option set.
  if(g.bound||g.spellstone)return null;
  // A forged or researched copy must not fill an unenhanced request.
  if(g.baseId)return id;
  if(g.rolledKind)return 'want_'+g.rolledKind;
  const family=Object.hasOwn(epicEquipment,g.art)?g.art:g.type;
  return g.grade?'want_'+family+'_'+g.grade:id;
 }
 function requestCatalog(){
  const entries=Object.entries(goods).filter(([id,g])=>id!=='j0'&&!g.bound).map(([id,g])=>({
   id,name:g.name,type:g.type,level:g.level,description:g.effect||'',artId:id
  }));
  for(const kind of Object.keys(epicEquipment)){
   for(const roll of [.95,.70,.50,.1]){
    const artId=rollEpic(kind,()=>roll),g=goods[artId];
    entries.push({id:requestKey(artId),name:g.name,type:g.type,level:g.level,artId,
     description:'에픽 '+g.grade+'등급 한정 · 세부 옵션은 판매자가 보유한 장비에 따라 달라집니다. 같은 옵션의 장비로만 수량 전체를 거래합니다.'});
   }
  }
  for(const g of Object.values(rolledGear)){
   const artId=rollGear(g,()=>0);
   entries.push({id:requestKey(artId),name:g.name,type:g.type,level:g.level,artId,
    description:g.options+' · 미강화 장비 한정 · 세부 수치는 판매자가 보유한 장비에 따라 달라집니다.'});
  }
  return entries;
 }
 const tradeLocked=(s,id)=>s?.tradeLocks?.[canonicalAncient(id)]===true;
 const tradeLockMessage='거래 잠금 중입니다. 보관함에서 잠금을 해제한 후 판매해 주세요.';
 function requestStock(s,requestItem){
  const stock=s?.crew?.[s.active];
  if(!stock||typeof requestItem!=='string')return [];
  const matches=[];
  for(const [id,total] of Object.entries(stock.bag||{})){
   if(tradeLocked(s,id)||requestKey(id)!==requestItem)continue;
   const qty=total-wearers(s,id).length-(stock.wornStock?.[id]?.length||0);
   if(qty>0)matches.push({id,qty});
  }
  return matches;
 }
 function wearSnapshot(s){
  return Object.values(s.crew).flatMap(c=>gearTypes.map(type=>({c,type,id:c[type],value:c.condition?.[type]??100})));
 }
 function updateWornStock(s,before){
  const stock=current(s);stock.wornStock??={};
  const changes=before.filter(row=>row.id!==row.c[row.type]);
  for(const {c,type,id,value} of changes){
   if(!id)(c.starterCondition??={})[type]=value;
   else if(value<100)(stock.wornStock[id]??=[]).unshift(value);
  }
  const incoming={};
  for(const {c,type} of changes)if(c[type])incoming[c[type]]=(incoming[c[type]]||0)+1;
  for(const {c,type} of changes){
   const id=c[type];
   let value=100;
   if(!id)value=c.starterCondition?.[type]??100;
   else{
    const spareCount=(stock.bag[id]||0)-wearers(s,id).length+incoming[id]--;
    const damaged=stock.wornStock[id]||[];
    if(damaged.length&&damaged.length>=spareCount){
     const best=damaged.reduce((index,n,i)=>n>damaged[index]?i:index,0);
     value=damaged.splice(best,1)[0];
    }
   }
   (c.condition??={})[type]=value;
   if(!id&&c.starterCondition)delete c.starterCondition[type];
  }
 }
 function repairCost(id,value){
  const item=goods[id];
  // Integer tenths avoid an extra coin when fractional damage is rounded up.
  const damageTenths=Math.round((100-Math.max(0,Math.min(100,value)))*10);
  const baseFee=Math.ceil((item?.price||0)*repairBasisPoints*damageTenths/(10000*100*10));
  if(!baseFee||!item.baseId)return baseFee;
  // Apply the combined forge and lab rate to the original whole-coin fee.
  // Integer basis points avoid a stray coin from floating-point rounding.
  const rate=Math.round(labRate(id)*10000);
  return Math.ceil(baseFee*rate/10000);
 }
 function repairRows(s){
  const rows=[],stock=current(s);
  function add(id,slot,durability,hero){
   if(durability<100)rows.push({id,slot,durability,cost:repairCost(id,durability),hero});
  }
  for(const c of Object.values(s.crew)){
   for(const type of gearTypes){
    add(c[type]||starterKey(type),c.hero,c.condition?.[type]??100,c.hero);
    if(c[type])add(starterKey(type),c.hero,c.starterCondition?.[type]??100,c.hero);
   }
  }
  for(const [id,values] of Object.entries(stock?.wornStock||{}))values.forEach((value,i)=>add(id,i,value,null));
  return rows;
 }
 function metalPrice(f){return f?.metal?Math.round(f.price*1.1):0}
 // Use final measured lengths. Both hooks share a single fight and its cap.
 const megaOnlyPoint=loc=>loc==='scientistIsland'||loc==='volcanoIsland'||loc==='knightCanal';
 function championLength(f){
  // Mega-only waters incur length-based wear without a separate champion grade.
  const length=item=>(item?.champion||megaOnlyPoint(f?.loc))&&Number.isFinite(item?.cm)?Math.max(0,item.cm):0;
  return length(f)+(f?.doubleHit?length(f.secondFish):0);
 }
 function championWear(f){return Math.min(10,Math.ceil(championLength(f)/100))}
 // Store tenths so a one-point cast really costs 0.7 with the mirror.
 // Freeze costs before issuing each ticket. Settlement never rechecks gear.
 const wearMultiplier=c=>1-(relic(c,'queenMirror')?.mirrorWearReduction||0);
 const scaledWear=(amount,multiplier=1)=>Math.round(amount*multiplier*10)/10;
 function remainingDurability(hp,damage){
  return Math.max(0,scaledWear((hp??100)-damage));
 }
 function applyFightWear(s,f,charged=null){
  if(!f||f.wearApplied||(!f.rodDamage&&!f.reelDamage))return 0;
  const c=s.crew[f.hero];
  let rodWear=0;
  for(const type of gearTypes){
   const id=type==='rod'?f.castRod:f.castReel,damage=f[type+'Damage'];
   if(!damage||f[type+'Destroyed']||baseId(id)===(type==='rod'?'staffUpper':'staffLower'))continue;
   let condition,key=type;
   if(c[type]===id||!id){
    condition=c[type]===id?(c.condition??={}):(c.starterCondition??={});
   }else{
    const stock=current(s),spares=(stock.bag[id]||0)-wearers(s,id).length;
    if(spares<=0)continue;
    condition=(stock.wornStock??={})[id]??=[];
    key=0;
   }
   const before=condition[key]??100;
   condition[key]=remainingDurability(before,damage);
   const loss=scaledWear(Math.max(0,before-condition[key]));
   if(charged)charged[type]=loss;
   if(type==='rod')rodWear=loss;
  }
  f.wearApplied=true;
  return rodWear;
 }
 // One stock key can represent several identical copies. Only the selected
 // hero's slots and unequipped copies can be changed by either workshop.
 function upgradeTargets(s,eligible){
  const c=current(s),targets=[];
  if(!c)return targets;
  for(const [id,total] of Object.entries(c.bag||{})){
   if(!Number.isSafeInteger(total)||total<1||canonicalAncient(id)!==id||!Object.hasOwn(goods,id))continue;
   const item=goods[id];
   if((!['rod','reel','acc'].includes(item.type)&&!item.canalKind)||item.fixedOptions||!eligible(item))continue;
   const free=total-wearers(s,id).length;
   const wear=c.wornStock?.[id]||[];
   if(free<wear.length)continue;
   const add=(slot,where,condition)=>targets.push({id,slot,where,condition});
   if(item.type==='acc'){
    c.slots.forEach((it,i)=>{if(it===id)add('acc'+i,'장신구 '+(i+1))});
   }else if(c[item.type]===id)add(item.type,'착용 중',gearTypes.includes(item.type)?c.condition?.[item.type]??100:undefined);
   if(free<=0)continue;
   if(free>wear.length)add('bag','보관함',gearTypes.includes(item.type)?100:undefined);
   wear.forEach((hp,i)=>add('wear:'+i+':'+hp,'보관함',hp));
  }
  return targets.sort((a,b)=>Number(a.where==='보관함')-Number(b.where==='보관함'));
 }
 const labTargets=s=>upgradeTargets(s,item=>!item.lab);
 const labKey=id=>(forgeLevel(id)?'forge'+forgeLevel(id)+'_':'')+'lab_'+baseId(id);
 const forgeRules=Object.freeze([null,70,60,50,40,20,20,10].map((chance,n)=>n===0?null:Object.freeze({
  cost:n===7?100000:n*10000,stones:n,chance,breakChance:n===7?20:0,bonus:forgeBonus(n)
 })));
 const forgeTargets=s=>upgradeTargets(s,item=>(item.forgeLevel??0)<7);
 // Admin grants use the same stock keys as the forge. Only the base item
 // and a separate stage are selectable, never research or stacked prefixes.
 function grantItemKey(id,stage=0){
  // Permanent quest items must be earned, including on notice mail grants.
  if(id==='smithHammer'||id==='nasrNecklace'||id==='angelRosary'||id==='polarSeal'||journeyItems.includes(id))return null;
  if(typeof id!=='string'||baseId(id)!==id||!Object.hasOwn(goods,id)||goods[id]?.spellstone||
     !Number.isInteger(stage)||stage<0||stage>=forgeRules.length)return null;
  if(!stage)return id;
  const key='forge'+stage+'_'+id;
  return Object.hasOwn(goods,key)?key:null;
 }
 function replaceUpgradeTarget(s,{id,slot},key){
  const c=current(s);
  if(gearTypes.includes(slot)){
   // An outstanding wear notification still belongs to this equipped piece.
   const cast=slot==='rod'?'castRod':'castReel';
   for(const f of Object.values(s.trips||{})){
    if(f?.hero!==c.hero||f.landed||f[cast]!==id)continue;
    if(key)f[cast]=key;
    else f[slot+'Destroyed']=true;
   }
   if(key)c[slot]=key;
   else{
    const before=wearSnapshot(s).filter(row=>row.c===c);
    // Do not put the destroyed piece's wear back into storage. The surviving
    // piece of a matched set is returned with its own wear.
    before.find(row=>row.type===slot).value=100;
    const other=slot==='rod'?'reel':'rod';
    c[slot]=null;
    if(goods[id].set){
     c[other]=null;
     delete c.previousStaffGear;delete c.previousElectricGear;
    }
    updateWornStock(s,before);
   }
  }
  else if(slot==='hat')c.hat=key;
  else if(slot.startsWith('acc'))c.slots[Number(slot[3])]=key;
  else if(slot.startsWith('wear:')){
   const [hp]=c.wornStock[id].splice(Number(slot.split(':')[1]),1);
   if(key)(c.wornStock[key]??=[]).push(hp);
  }
  c.bag[id]--;
  if(!c.bag[id])for(const owner of Object.values(s.crew)){
   for(const prev of ['previousStaffGear','previousElectricGear']){
    if(owner[prev]?.includes(id))owner[prev]=owner[prev].map(part=>part===id?key:part);
   }
  }
  if(key){
   if(tradeLocked(s,id))s.tradeLocks[key]=true;
   c.bag[key]=(c.bag[key]||0)+1;
  }
  pruneEquipmentPresets(s,id,c.bag[id],key);
  if(!c.bag[id]&&s.tradeLocks)delete s.tradeLocks[id];
 }
 function enhanceLab(s,id,slot){
  const c=current(s);
  if(!c||level(c)<95)throw Error('후손들의 섬 연구소는 Lv.95부터 이용할 수 있습니다.');
  if(c.labUpgrade)throw Error('이 캐릭터는 이미 평생 한 번의 강화를 사용했습니다.');
  const target=labTargets(s).find(t=>t.id===id&&t.slot===slot);
  if(!target||!Object.hasOwn(goods,labKey(id)))throw Error('강화할 수 있는 장비 한 개를 다시 선택해 주세요.');
  if(!Number.isSafeInteger(c.coins)||c.coins<labCost)throw Error('강화 비용 50,000코인이 필요합니다.');
  const key=labKey(id);
  replaceUpgradeTarget(s,target,key);
  c.coins-=labCost;
  c.labUpgrade=key;
  return key;
 }
 function forge(s,id,slot,random){
  const c=current(s);
  const target=forgeTargets(s).find(t=>t.id===id&&t.slot===slot);
  if(!target)throw Error('강화 가능한 장비 한 개를 다시 선택해 주세요.');
  const oldLevel=forgeLevel(id),targetLevel=oldLevel+1;
  const {cost,stones,chance,breakChance}=forgeRules[targetLevel];
  const key='forge'+targetLevel+'_'+unforge(id);
  if(!Object.hasOwn(goods,key)||!Number.isSafeInteger((c.bag[key]??0)+1))
   throw Error('강화할 장비와 보유 수량을 확인해 주세요.');
  if(breakChance&&tradeLocked(s,id))throw Error('잠긴 장비는 7강에 도전할 수 없습니다. 보관함에서 잠금을 해제해 주세요.');
  if(!Number.isSafeInteger(c.coins)||c.coins<cost)throw Error('강화 비용 '+cost.toLocaleString('ko-KR')+'코인이 필요합니다.');
  if(!Number.isSafeInteger(c.bag.forgeStone)||c.bag.forgeStone<stones)throw Error('강화석 '+stones+'개가 필요합니다.');
  // One draw per attempt. The loss rate is unconditional, never a second roll after failure.
  const roll=random();
  const success=roll<chance/100;
  const destroyed=breakChance>0&&roll>=(100-breakChance)/100;
  const newId=success?key:destroyed?null:id;
  if(newId!==id)replaceUpgradeTarget(s,target,newId);
  c.coins-=cost;
  c.bag.forgeStone-=stones;
  return {outcome:success?'success':destroyed?'destroyed':'fail',id,newId,level:success?targetLevel:destroyed?0:oldLevel,targetLevel,cost,stones};
 }
 function availablePart(s,id){
  const stock=current(s);
  return Object.keys(stock.bag).filter(key=>baseId(key)===id&&Object.hasOwn(goods,key)&&stock.bag[key]>wearers(s,key).length)
   .sort((a,b)=>labRate(b)-labRate(a)||forgeLevel(b)-forgeLevel(a))[0];
 }
 // Save exact inventory keys, not copied gear stats, counts or durability.
 const presetFields=['rod','reel','jig','hat','shirt','pants','boots'];
 function equipmentPreset(c){
  return {...Object.fromEntries(presetFields.map(type=>[type,c[type]??null])),
   slots:Array.from({length:4},(_,i)=>c.slots?.[i]??null),spellstones:spellstoneSlots(c),grams:c.grams??0,
   ...(isStaff(c)&&c.previousStaffGear?{previousStaffGear:[...c.previousStaffGear]}:{}),
   ...(isElectric(c)&&c.previousElectricGear?{previousElectricGear:[...c.previousElectricGear]}:{})};
 }
 function presetMatches(c,preset){
  return !!preset&&presetFields.every(type=>(c[type]??null)===preset[type])&&
   (c.grams??0)===preset.grams&&c.slots.every((id,i)=>(id??null)===preset.slots?.[i])&&spellstoneSlots(c).every((id,i)=>id===spellstoneSlots(preset)[i]);
 }
 // The worn slots are authoritative. Older saves have no preset number and
 // start on 1, unless only their manually saved second outfit matches.
 function activePreset(c){
  if(c.activePreset===1||c.activePreset===2)return c.activePreset;
  return presetMatches(c,c.equipmentPresets?.[2])&&!presetMatches(c,c.equipmentPresets?.[1])?2:1;
 }
 function syncActivePreset(c){
  if(c.activePreset===1||c.activePreset===2)
   (c.equipmentPresets??={})[c.activePreset]=equipmentPreset(c);
 }
 // Apply a stock reduction to references only. Each outfit has its own
 // allowance, so an item shared by 1 and 2 is never reserved or counted twice.
 function pruneEquipmentPresets(s,removed=null,remaining=0,replacement=null){
  const bag=current(s)?.bag;
  if(!bag)return;
  for(const c of Object.values(s.crew)){
   if(!c.equipmentPresets)continue;
   for(const n of [1,2]){
    const p=c.equipmentPresets[n];
    if(!p)continue;
    const used=new Map(),lv=level(c);
    function keep(id,type){
     if(!id)return null;
     const count=used.get(id)||0;
     if(id===removed&&count>=remaining)id=replacement;
     if(!id||!Object.hasOwn(goods,id))return null;
     const item=goods[id],qty=(used.get(id)||0)+1;
     const available=id==='nasrNecklace'?Number(ownsNasrNecklace(c)):(bag[id]||0);
     if(item.type!==type||lv<item.level||qty>available)return null;
     used.set(id,qty);return id;
    }
    for(const type of presetFields)p[type]=keep(p[type],type);
    p.slots=Array.from({length:4},(_,i)=>keep(p.slots?.[i],'acc'));
    p.spellstones=spellstoneSlots(p).map(id=>keep(id,'spellstone'));
    clearDuplicateHealthTreasures(p.slots);
    if(!tackleReady(p))p.rod=p.reel=null;
    for(const key of ['previousStaffGear','previousElectricGear']){
     if(!(key==='previousStaffGear'?isStaff(p):isElectric(p)))delete p[key];
     else if(Array.isArray(p[key]))p[key]=gearTypes.map((type,i)=>keep(p[key][i],type));
    }
   }
  }
 }
 function switchEquipmentPreset(s,c,p){
  if(!p||!Array.isArray(p.slots)||p.slots.length!==4)throw Error('저장된 장비 설정이 없습니다.');
  const next=equipmentPreset(p),counts=new Map();
  const check=(id,type)=>{
   if(id===null)return;
   const item=typeof id==='string'&&Object.hasOwn(goods,id)?goods[id]:null;
   if(!item||item.type!==type||level(c)<item.level||id==='nasrNecklace'&&!ownsNasrNecklace(c))throw Error('장착할 수 없는 장비가 있습니다: '+(item?.name||'삭제된 장비'));
   counts.set(id,(counts.get(id)||0)+1);
  };
  for(const type of presetFields)check(next[type],type);
  next.slots.forEach(id=>check(id,'acc'));
  next.spellstones.forEach(id=>check(id,'spellstone'));
  if(![-1,0,1].includes(next.grams))throw Error('지그 중량 설정을 확인해 주세요.');
  if(!tackleReady(next))throw Error(tackleMessage);
  const unique=new Set();
  for(const id of next.slots){
   const kind=singleAccessoryKind(baseId(id),goods[id]);
   if(kind&&unique.has(kind))throw Error('중복 착용 제한이 있는 장신구가 포함되어 있습니다.');
   if(kind)unique.add(kind);
  }
  for(const [id,count] of counts){
   const other=wearers(s,id).filter(owner=>owner!==c).length;
   if((c.bag[id]||0)<count)throw Error(goods[id].name+' 보유 수량이 부족합니다.');
   if(c.bag[id]<other+count)throw Error('다른 캐릭터가 '+goods[id].name+' 장비를 착용 중입니다.');
  }
  // Preserve the ordinary gear that the paired tackles restore on removal.
  const previous=isStaff(c)?c.previousStaffGear:isElectric(c)?c.previousElectricGear:[c.rod??null,c.reel??null];
  delete c.previousStaffGear;delete c.previousElectricGear;
  if(isStaff(next))next.previousStaffGear??=previous??[null,null];
  if(isElectric(next))next.previousElectricGear??=previous??[null,null];
  Object.assign(c,next);
 }
 function command(s,op,id,slot,random=Math.random){
  id=canonicalAncient(id);
  const switching=['staffOn','staffOff','electricOn','electricOff','starter','equip','transfer','unequip','applyEquipmentPreset','switchPreset'].includes(op);
  const before=switching?wearSnapshot(s):null;
  const result=performCommand(s,op,id,slot,random);
  if(before)updateWornStock(s,before);
  if(op==='transfer'){for(const h of Object.values(s.crew))syncActivePreset(h)}
  else if(current(s)&&(switching||['clear','clearSpellstone','grams','forge','enhanceLab'].includes(op)))syncActivePreset(current(s));
  return result;
 }
 function performCommand(s,op,id,slot,random){
  const c=current(s),g=Object.hasOwn(goods,id)?goods[id]:null;
  const fail=m=>{throw Error(m)};
  if(op==='create'){
   if(!Object.hasOwn(heroes,id)||s.crew[id])fail('캐릭터 슬롯을 확인해 주세요.');
   s.crew[id]={hero:id,xp:0,count:0,coins:s.pendingCoins||0,stats:[0,0,0,0],bag:{j0:1},rod:null,reel:null,jig:'j0',slots:Array(4).fill(null),spellstones:[null,null],grams:0,fish:[],seen:{},book:0};delete s.pendingCoins;s.active=id;poolInventory(s);return
  }
  if(op==='select'&&Object.hasOwn(s.crew,id)){s.active=id;poolInventory(s);return}
  if(!c)fail('먼저 캐릭터를 만들어 주세요.');
  if(op==='equipWing'||op==='unequipWing'){
   if(id!==c.hero)fail('캐릭터를 다시 확인해 주세요.');
   if(level(c)<wingLevel)fail('날개는 Lv.100부터 장착할 수 있습니다.');
   const wing=ownedWing(c);
   if(!wing)fail('먼저 날개를 선택해 주세요.');
   if(op==='equipWing'){c.wing=wing;delete c.storedWing}
   else{c.storedWing=wing;c.wing=null}
   return;
  }
  if(op==='equipPointBadge'||op==='unequipPointBadge'||op==='equipMasterTitle'||
     op==='unequipMasterTitle'||op==='equipMonthlyTitle'||op==='unequipMonthlyTitle'){
   if(id!==c.hero)fail('캐릭터를 다시 확인해 주세요.');
   const off=op.startsWith('unequip'),kind=op.slice(off?7:5);
   if(kind==='MasterTitle'&&!isMaster(c))fail('Lv.200 달성과 전체 어종도감 완성이 필요합니다.');
   if(kind==='MonthlyTitle'&&!monthlyTitlePlace(c))fail('직전 기간 전체 대물왕 1~5위만 사용할 수 있습니다.');
   if(kind==='PointBadge'&&!off&&!earnedPointBadges(c).includes(slot))fail('해당 포인트의 도감을 완성해야 합니다.');
   // A delayed removal of an old title must not clear a newer choice.
   if(!off)selectHeadTitle(c,kind,slot);
   else if(headTitle(c)===kind&&(kind!=='PointBadge'||typeof slot!=='string'||slot===c.pointBadge))
    selectHeadTitle(c,'');
   return;
  }
  if(op==='returnRosary'||op==='equipSeal'||op==='unequipSeal'){
   if(id!=null&&id!==c.hero)fail('캐릭터를 다시 확인해 주세요.');
   if(op==='returnRosary'){
    if(level(c)<pointLevels.lostSouls||c.soulQuest!=='pending')fail('먼저 천사의 묵주를 찾아 주세요.');
    if(!canFinishJourney(c))fail('거대 무역항에서 로빈슨의 지도와 나침반을 모두 받아 오세요.');
    c.soulQuest='claimed';
   }else{
    if(!isMaster(c))fail('Lv.200 달성과 전체 어종도감 완성이 필요합니다.');
    c.masterSlot=op==='equipSeal'?'polarSeal':'off';
   }
   return;
  }
  if(op==='claimNasr'){
   if(id!==c.hero||level(c)<pointLevels.nasrSea)fail('빈 나스르의 부탁을 받은 캐릭터를 확인해 주세요.');
   if(c.nasrQuest==='claimed')fail('이 캐릭터는 이미 현상금과 선물을 받았습니다.');
   if(c.nasrQuest!=='pending')fail('먼저 심해의 폭군 자하크를 낚아 주세요.');
   if(!Number.isSafeInteger(c.coins)||c.coins<0||c.coins>2147483647-nasrBounty)
    fail('코인 보유 한도를 초과합니다. 2,000만 코인을 받을 공간을 확보해 주세요.');
   c.coins+=nasrBounty;
   c.nasrQuest='claimed';
   c.bag.nasrNecklace=1;
   return 'nasrNecklace';
  }
  if(g===goods.nasrNecklace&&(id!=='nasrNecklace'||op==='transfer'||(op==='equip'&&!ownsNasrNecklace(c))))
   fail('알라의 보살핌은 빈 나스르에게 선물받은 캐릭터만 착용할 수 있습니다.');
  if(['buyPet','buyPetFood','equipPet','unequipPet'].includes(op))return petCommand(s,c,op,id,slot);
  if(op==='switchPreset'){
   if(id!==c.hero||![1,2].includes(slot))fail('캐릭터 또는 장비 설정 번호를 확인해 주세요.');
   const previous=activePreset(c);
   if(previous===slot)return;
   const worn=equipmentPreset(c);
   // The first use of the second outfit starts with the free starter tackle.
   const spareJig=c.jig==='j0'||(c.bag.j0||0)>wearers(s,'j0').length;
   const next=c.equipmentPresets?.[slot]??equipmentPreset({jig:spareJig?'j0':null});
   switchEquipmentPreset(s,c,next);
   (c.equipmentPresets??={})[previous]=worn;
   c.activePreset=slot;
   return;
  }
  // Keep explicit saves usable for tabs opened before automatic switching.
  if(op==='saveEquipmentPreset'||op==='applyEquipmentPreset'){
   if(id!==c.hero||![1,2].includes(slot))fail('캐릭터 또는 장비 설정 번호를 확인해 주세요.');
   if(op==='saveEquipmentPreset'){
    (c.equipmentPresets??={})[slot]=equipmentPreset(c);
   }else switchEquipmentPreset(s,c,c.equipmentPresets?.[slot]);
   delete c.activePreset;
   return;
  }
  // New locker action. Old clients keep their original choose/reselect protocol.
  if(op==='switchWing'){
   if(level(c)<wingLevel)fail('날개는 Lv.100부터 변경할 수 있습니다.');
   const prior=ownedWing(c);
   if(!prior||slot!==(c.wing?'on:':'off:')+prior)fail('보관함에서 현재 날개를 다시 확인해 주세요.');
   if(typeof id!=='string'||!Object.hasOwn(wings,id)||id===c.wing)fail('다른 날개를 선택해 주세요.');
   c.wing=id;delete c.storedWing;c.wingChoiceVersion=wingChoiceVersion;
   return;
  }
  if(op==='chooseWing'||op==='reselectWing'){
   if(level(c)<wingLevel)fail('날개는 Lv.100부터 선택할 수 있습니다.');
   if(op==='reselectWing'){
    if(!canReselectWing(c))fail('날개 재선택 기회가 없습니다.');
    if(c.wing===id)fail('현재 장착한 날개입니다. 다른 날개를 선택해 주세요.');
   }else if(c.wing!=null||c.storedWing!=null)fail('이 캐릭터는 이미 날개를 선택했습니다.');
   if(typeof id!=='string'||!Object.hasOwn(wings,id))fail('선택할 날개를 확인해 주세요.');
   c.wing=id;c.wingChoiceVersion=wingChoiceVersion;return;
  }
  if(op==='enhanceLab')return enhanceLab(s,id,slot);
  if(op==='forge')return forge(s,id,slot,random);
  if((g?.lab||g?.forgeLevel)&&['buy','papaBuy'].includes(op))fail('강화 장비는 상점에서 구매할 수 없습니다.');
  if(op==='setTradeLock'){
   const count=id==='papaPass'?(c.papaPasses||0):(c.bag[id]||0);
   if(typeof slot!=='boolean'||(id!=='papaPass'&&!marketCategory(id))||(slot&&count<1))
    fail('거래 잠금을 설정할 보유 아이템을 선택해 주세요.');
   if(slot)(s.tradeLocks??={})[id]=true;
   else if(s.tradeLocks)delete s.tradeLocks[id];
   return;
  }
  if(g===goods.forgeStone&&['buy','sell','papaBuy','papaSell','buyScroll','buyGem','sellGem'].includes(op))
   fail('강화석은 Mr.대장간에서만 판매할 수 있습니다.');
  if((g?.bound||g===goods.tranium||g===goods.moonScale||crystalMaterials.includes(id)||glacierMaterials.includes(id))&&['buy','sell','papaBuy','papaSell','buyScroll','buyGem','sellGem'].includes(op))
   fail(g.name+'은 상점에서 구매하거나 판매할 수 없습니다.');
  if(op==='exchangeMoonJig'){
   const scales=c.bag.moonScale,total=(c.bag.fullMoonJig??0)+1;
   if(id!=null&&id!=='fullMoonJig')fail('교환할 지그를 확인해 주세요.');
   if(!Number.isSafeInteger(scales)||scales<moonScaleCost)fail('달빛 비늘 '+moonScaleCost+'개가 필요합니다.');
   if(!Number.isSafeInteger(total)||total<1)fail('보유 지그 수량을 확인해 주세요.');
   c.bag.moonScale=scales-moonScaleCost;c.bag.fullMoonJig=total;
   return 'fullMoonJig';
  }
  if((op==='papaSell'||op==='sell'||op==='sellGem'||op==='sellForgeStone')&&tradeLocked(s,id))fail(tradeLockMessage);
  if(op==='sellForgeStone'){
   if(id!=='forgeStone'||!Number.isSafeInteger(slot)||slot<1||!Number.isSafeInteger(c.bag.forgeStone)||slot>c.bag.forgeStone)
    fail('판매할 강화석 수량을 확인해 주세요.');
   const total=forgeStoneSellPrice*slot;
   if(!Number.isSafeInteger(total)||!Number.isSafeInteger(c.coins)||!Number.isSafeInteger(c.coins+total))fail('코인 정산 범위를 초과했어요.');
   c.bag.forgeStone-=slot;c.coins+=total;return;
  }
  if(op==='repair'){
   const row=repairRows(s).find(r=>r.id===id&&r.slot===slot);
   if(!row)fail('수리할 장비를 확인해 주세요.');
   if(c.coins<row.cost)fail('수리 비용이 부족합니다.');
   if(typeof slot==='number')c.wornStock[id].splice(slot,1);
   else{
    const h=s.crew[slot],type=goods[id]?.type||(id==='starterRod'?'rod':'reel');
    if(id===starterKey(type)&&h[type])(h.starterCondition??={})[type]=100;
    else (h.condition??={})[type]=100;
   }
   c.coins-=row.cost;return;
  }
  if(op==='kuwaExchange'){
   checkKuwaLevel(c);
   const pendant=id==='kuwaPendant',sets=slot??1;
   if(!pendant&&id!=='kuwaJig')fail('이장님과 교환할 아이템을 확인해 주세요.');
   if(!Number.isSafeInteger(sets)||sets<1||(pendant&&sets!==1))fail('교환 수량을 확인해 주세요.');
   if(pendant&&c.kuwaPendantCrafted)fail('쿠와새 팬던트는 캐릭터당 한 번만 제작할 수 있습니다.');
   const cost=sets*(pendant?100:5),fruit=c.bag.kuwaFruit;
   if(!Number.isSafeInteger(cost)||!Number.isSafeInteger(fruit)||fruit<cost)fail('쿠와 열매가 부족합니다.');
   const count=c.bag[id]??0,total=count+sets*(pendant?1:2);
   if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(total))fail('보유 수량을 확인해 주세요.');
   c.bag.kuwaFruit=fruit-cost;
   c.bag[id]=total;
   if(pendant)c.kuwaPendantCrafted=true;
   return id;
  }
  if(op==='witchCraft'){
   if(level(c)<witchItem.level)fail('세리의 공방에서는 Lv.150부터 제작할 수 있습니다.');
   if(typeof id!=='string'||!Object.hasOwn(witchRecipes,id))fail('세리의 공방에서 제작할 장비를 확인해 주세요.');
   if(witchOwned(c,id))fail('이미 보유한 장비입니다.');
   const cost=Object.entries(witchRecipes[id]).filter(([,amount])=>amount>0);
   for(const [part,amount] of cost){
    if(!Number.isSafeInteger(c.bag[part])||c.bag[part]<amount)fail(goods[part].name+' '+amount+'개가 필요합니다.');
   }
   for(const [part,amount] of cost)c.bag[part]-=amount;
   c.bag[id]=1;
   return id;
  }
  if(op==='glacierCraft'){
   if(level(c)<glacierItem.level)fail('설원 방한복은 Lv.123부터 제작할 수 있습니다.');
   if(!glacierRecipes.includes(id))fail('제작할 설원 방한복 부위를 확인해 주세요.');
   for(const material of glacierMaterials){
    if(!Number.isSafeInteger(c.bag[material])||c.bag[material]<1)fail('고래가죽과 고래수염이 1개씩 필요합니다.');
   }
   const total=(c.bag[id]??0)+1;
   if(!Number.isSafeInteger(total)||total<1)fail('보유 의류 수량을 확인해 주세요.');
   for(const material of glacierMaterials)c.bag[material]--;
   c.bag[id]=total;
   return id;
  }
  if(op==='crystalCraft'||op==='scientistCraft'||op==='volcanoCraft'||op==='canalCraft'){
   let recipe,cost;
   if(op==='canalCraft'){
    if(level(c)<pointLevels.knightCanal)fail('조드에게는 Lv.188부터 제작을 의뢰할 수 있습니다.');
    if(id!=='serpentBelt')fail('조드는 바다뱀의 가죽벨트만 제작합니다.');
    recipe=canalRecipe;cost=canalCraftCost;
   }else if(op==='volcanoCraft'){
    if(level(c)<obsidianTackle.level)fail('화산 마을 대장간은 Lv.175부터 이용할 수 있습니다.');
    if(!hasSmithHammer(c))fail('대장장이의 잃어버린 망치를 먼저 낚아 주세요.');
    if(typeof id==='string'&&Object.hasOwn(ignionRecipe,id)){
     if((c.bag[id]??0)!==0)fail('이미 보유한 이그니온 의류입니다.');
     const scales=ignionRecipe[id];
     if(!Number.isSafeInteger(c.bag.ignionScale)||c.bag.ignionScale<scales)fail('이그니온의 비늘 '+scales+'개가 필요합니다.');
     c.bag.ignionScale-=scales;
     c.bag[id]=1;
     return id;
    }
    if(id!=='obsidianRod')fail('화산 마을 대장간에서 제작할 장비를 확인해 주세요.');
    recipe=obsidianRecipe;cost=obsidianCraftCost;
   }else if(op==='scientistCraft'){
    if(level(c)<mobidonTackle.level)fail('과학자들의 섬에서는 Lv.160부터 제작할 수 있습니다.');
    if(id!=='mobidonReel')fail('과학자들의 섬에서 제작할 장비를 확인해 주세요.');
    recipe=mobidonRecipe;cost=mobidonCraftCost;
   }else{
    if(s.crystalCastleUnlocked!==true)fail('두 문지기 기사를 모두 낚고 여왕을 만나세요.');
    if(level(c)<castleTackle.level)fail('크리스탈 연구실에서는 Lv.111부터 제작할 수 있습니다.');
    if(typeof id!=='string'||!Object.hasOwn(crystalRecipes,id))fail('크리스탈 연구실에서 제작할 장비를 확인해 주세요.');
    recipe=crystalRecipes[id];cost=crystalCraftCost;
   }
   const parts=Object.entries(recipe);
   for(const [part,qty] of parts){
    if(!Number.isSafeInteger(c.bag[part])||c.bag[part]<qty)fail(goods[part].name+' '+qty+'개가 필요합니다.');
   }
   if(!Number.isSafeInteger(c.coins)||c.coins<cost)fail('제작 비용 '+cost.toLocaleString('ko-KR')+'코인이 필요합니다.');
   const key=op==='canalCraft'?rollCanalItem(id,random):rollEpic(id,random),total=(c.bag[key]??0)+1;
   if(!Object.hasOwn(goods,key)||!Number.isSafeInteger(total)||total<1)fail('제작할 장비의 수량을 확인해 주세요.');
   c.coins-=cost;
   for(const [part,qty] of parts)c.bag[part]-=qty;
   c.bag[key]=total;
   return key;
  }
  // Stale clients could previously submit a shop order without visiting the lab.
  if(op==='forgeFusionRod'||op==='forgeFusionReel'||op==='forgeScholarJig')
   fail('게임을 다시 열고 후손들의 섬 연구소에서 제작해 주세요. 연구소 입장은 Lv.95부터 가능합니다.');
  if(op==='forgeLab'){
   if(level(c)<95)fail('후손들의 섬 연구소에서는 Lv.95부터 제작할 수 있습니다.');
   if(!['fusionRod','fusionReel','scholarJig'].includes(id))fail('연구소에서 제작할 장비를 확인해 주세요.');
   // The bag is shared across the crew, but the crafting right belongs to the maker.
   if(id==='scholarJig'&&c.scholarJigCrafted===true)
    fail('학자의 텅스텐 지그는 캐릭터당 한 번만 제작할 수 있습니다.');
   const parts=Object.entries(fusionRecipe);
   if(parts.some(([part,qty])=>(c.bag[part]||0)<qty))fail('보석 5종과 트라니륨을 각각 20개씩 준비해 주세요.');
   if((c.coins||0)<fusionForgeCost)fail('조립 비용 50,000코인이 필요합니다.');
   const key=id==='scholarJig'?id:rollEpic(id);
   c.coins-=fusionForgeCost;
   for(const [part,qty] of parts)c.bag[part]-=qty;
   c.bag[key]=(c.bag[key]||0)+1;
   if(id==='scholarJig')c.scholarJigCrafted=true;
   return key;
  }
  if(op==='forgeRoyalRod'){
   for(const [part,qty] of Object.entries(rodRecipe))if((c.bag[part]||0)<qty)fail('조립 재료가 부족합니다.');
   if(c.coins<rodForgeCost)fail('조립 비용 20,000코인이 필요합니다.');
   const key=rollEpic('royalrod');
   c.coins-=rodForgeCost;
   for(const [part,qty] of Object.entries(rodRecipe))c.bag[part]-=qty;
   c.bag[key]=(c.bag[key]||0)+1;
   return key;
  }
  if(op==='forgeKnight'){
   const entries=Object.entries(kingdomRecipe);
   if(entries.some(([k,qty])=>(c.bag[k]||0)<qty))fail('녹슨 릴, 문서와 보석 4종을 각각 5개씩 준비해 주세요.');
   if((c.coins||0)<knightForgeCost)fail('조립 비용 5,000코인이 필요합니다.');
   const key=rollEpic('knight');
   c.coins-=knightForgeCost;
   for(const [k,qty] of entries)c.bag[k]-=qty;
   c.bag[key]=(c.bag[key]||0)+1;
   return key;
  }
  if(op==='buyScroll'){
   if(c.coins<20000)fail('20,000코인이 필요합니다.');
   c.coins-=20000;const scroll=id==='rodScroll'?'rodScroll':'secretScroll';c.bag[scroll]=(c.bag[scroll]||0)+1;return;
  }
  if(op==='buyGem'){
   const price=gemBuyPrice(id);
   if(!price||!Number.isSafeInteger(slot)||slot<1)fail('구매할 보석과 수량을 확인해 주세요.');
   const cost=price*slot,stock=(c.bag[id]||0)+slot;
   if(!Number.isSafeInteger(cost)||!Number.isSafeInteger(stock))fail('구매 수량을 확인해 주세요.');
   if(c.coins<cost)fail('코인이 부족합니다.');
   c.coins-=cost;c.bag[id]=stock;return;
  }
  if(op==='sellGem'){
   if(!Object.hasOwn(gemNames,id)||!Number.isSafeInteger(slot)||slot<1||slot>(c.bag[id]||0)||!Number.isSafeInteger(c.coins+gemSellPrice*slot))fail('판매 수량을 확인해 주세요.');
   c.bag[id]-=slot;c.coins+=gemSellPrice*slot;return;
  }
  if(op==='assemble'){
   const parts=Object.hasOwn(recipes,id)?recipes[id]:null;
   if(!parts||parts.some(k=>(c.bag[k]||0)<1))fail('서로 다른 조립 부품 3종이 필요합니다.');
   if(c.coins<2000)fail('조립 비용 2,000코인이 필요합니다.');
   parts.forEach(k=>c.bag[k]--);c.bag[id]=(c.bag[id]||0)+1;c.coins-=2000;return;
  }
  if(op==='harborClaim'){
   // A second tab may already have collected the shared crew's pair.
   if(canFinishJourney(c))return;
   if(s.harborGiftPending!==true)fail('미스터 로빈슨을 먼저 이겨야 합니다.');
   for(const part of journeyItems)c.bag[part]=1;
   delete s.harborGiftPending;
   return 'harborGifts';
  }
  if(op==='harborAdvance'){
   const f=typeof id==='string'&&Object.hasOwn(s.trips||{},id)?s.trips[id]:null;
   if(!f||f.hero!==c.hero)fail('출조 기록을 확인해 주세요.');
   advanceHarbor(f,slot);
   return;
  }
  if(op==='fightWear'){
   const f=Object.hasOwn(s.trips||{},id)?s.trips[id]:null;
   if(!f||f.hero!==c.hero)fail('출조 기록을 확인해 주세요.');
   applyFightWear(s,f);return;
  }
  if(op==='sellMetalAll'){
   const metal=c.fish.filter(f=>f.metal);if(!metal.length)fail('판매할 금속 어종이 없습니다.');
   c.coins+=metal.reduce((sum,f)=>sum+metalPrice(f),0);c.fish=c.fish.filter(f=>!f.metal);return;
  }
  if(op==='depositAll'){
   const plan=breadDepositPlan(s,id);
   if(!plan.total)fail('지금 적립할 수 있는 물고기가 없어요.');
   if(slot!==plan.token)fail('적립할 물고기가 바뀌었어요. 목록을 다시 확인해 주세요.');
   c.deposits??={};
   for(const [key,count] of Object.entries(plan.counts))c.deposits[key]=(c.deposits[key]||0)+count;
   c.fish=c.fish.filter((_,i)=>!plan.indices.has(i));
   return;
  }
  if(op==='claimBreadAll'){
   const plan=breadClaimPlan(s,id);
   if(!plan.total)fail('지금 받을 수 있는 빵이 없어요.');
   if(slot!==plan.token)fail('완성된 빵이 바뀌었어요. 목록을 다시 확인해 주세요.');
   c.bread??={};
   for(const [key,count] of Object.entries(plan.counts)){
    c.deposits[key]-=events[key][2]*count;
    c.bread[key]=breadStock(c,key)+count;
   }
   return;
  }
  if(op==='sellFish'||op==='deposit'||op==='sellMetal'){
   const index=slot;
   if(!Number.isInteger(index)||!c.fish[index]||c.fish[index].name!==id)fail('물고기 목록을 다시 확인해 주세요.');
   const f=c.fish[index];
   if(op==='deposit'){
    const recipe=Object.entries(events).find(([key])=>breadIngredientMatches(key,f));
    if(!recipe)fail('이벤트 빵에 적립할 수 없는 어종이에요.');
    const [key,entry]=recipe;
    if(fishBreadMade(s,key)>=fishBreadLimit)fail('이 빵은 5개를 모두 만들어서 더 적립할 수 없어요.');
    c.deposits??={};
    if((c.deposits[key]||0)>=entry[2])fail('완성된 빵을 먼저 받아 주세요.');
    c.deposits[key]=(c.deposits[key]||0)+1;
   }else if(op==='sellMetal'){
    if(!f.metal)fail('금속 어종만 매입합니다.');
    c.coins+=metalPrice(f);
   }else c.coins+=f.price;
   c.fish.splice(index,1);return;
  }
  if(op==='selectBread'){
   if(!Object.hasOwn(breads,id)||id!=='plain'&&!breadStock(c,id)&&!buffTrips(c,id))fail('사용할 빵이 없어요.');
   c.selectedBread=id;
   return;
  }
  if(['buyBread','claimBread','eatBread'].includes(op)){
   const bread=Object.hasOwn(breads,id)?breads[id]:null,event=Object.hasOwn(events,id)?events[id]:null;
   if(!bread&&!event)fail('빵 종류를 확인해 주세요.');
   c.bread??={};c.deposits??={};c.breadEffects??={};c.buffs??={};
   if(op==='eatBread'){
    if(!breadStock(c,id)||id==='plain')fail('먹을 수 있는 빵이 없어요.');
    if(event){if(benefit(c,id)>=5)fail('이 빵의 능력치가 이미 최대예요.');c.breadEffects[id]=benefit(c,id)+1;}
    else {if(buffTrips(c,id))fail('이 빵의 효과가 아직 남아 있어요.');c.buffs[id]=breadEffectTrips;c.selectedBread=id;}
    c.bread[id]--;return;
   }
   const quantity=op==='buyBread'?slot:1;
   if(!Number.isSafeInteger(quantity)||quantity<1)fail('구매 수량을 확인해 주세요.');
   if(op==='buyBread')checkFoodPurchase(s,'bread',id,quantity);
   const stock=breadStock(c,id)+quantity;
   if(!Number.isSafeInteger(stock))fail('구매 수량을 확인해 주세요.');
   if(op==='buyBread'){
    if(!bread)fail('빵 종류를 확인해 주세요.');
    const cost=bread[1]*quantity;
    if(!Number.isSafeInteger(cost))fail('구매 수량을 확인해 주세요.');
    if(c.coins<cost)fail('잔액을 확인해 주세요.');
    c.coins-=cost;
   }else{
    if(fishBreadMade(s,id)>=fishBreadLimit)fail('이 빵은 이미 5개를 모두 만들었어요.');
    if(!event||(c.deposits[id]||0)<event[2])fail('적립 수량을 확인해 주세요.');
    c.deposits[id]-=event[2];
   }
   c.bread[id]=stock;return;
  }
  if(op==='papaBuy'){
   if(!g||g.treasure||!['rod','reel','jig'].includes(g.type)||!g.price||c.bag[id]||!c.papaPasses)fail('사용권과 보유 장비를 확인해 주세요.');
   const price=papaPrice(g);if(c.coins<price)fail('코인이 부족해요.');
   c.coins-=price;c.papaPasses--;c.bag[id]=1;return;
  }
  if(op==='settle'){c.coins+=c.fish.reduce((a,f)=>a+f.price,0);c.fish=[];return}
  if(op==='reset'){c.stats=[0,0,0,0];return}
  if(op==='stat'&&growthSlots.includes(slot)&&spentGrowth(c)<level(c)-1){c.stats[slot]=(c.stats[slot]??0)+1;return}
  if(op==='statBatch'){
   const {index,amount}=slot??{};
   if(id!==null||!Number.isSafeInteger(index)||!growthSlots.includes(index))fail('배분할 능력치를 확인해 주세요.');
   const remaining=level(c)-1-spentGrowth(c);
   if(!Number.isSafeInteger(amount)||amount<1||!Number.isSafeInteger(remaining)||amount>remaining)
    fail('남은 성장 포인트 안에서 1 이상의 정수를 입력해 주세요.');
   c.stats[index]=(c.stats[index]??0)+amount;
   return;
  }
  if(op==='grams'&&[-1,0,1].includes(slot)){c.grams=slot;return}
  if(op==='clear'&&[0,1,2,3].includes(slot)){c.slots[slot]=null;return}
  if(op==='clearSpellstone'&&[0,1].includes(slot)){c.spellstones=spellstoneSlots(c);c.spellstones[slot]=null;return}
  if(op==='staffOn'||op==='electricOn'){
   const staff=op==='staffOn',parts=staff?tackleSets.staff:tackleSets.electric;
   const wearing=staff?isStaff(c):isElectric(c);
   if(wearing&&id==null)return;
   if(id!=null&&(!parts.includes(baseId(id))||!g?.set))fail('선택한 세트 장비를 확인해 주세요.');
   if(staff&&isElectric(c))fail('먼저 전동 세트를 해제해 주세요.');
   if(!staff&&isStaff(c))fail('먼저 지팡이 세트를 해제해 주세요.');
   const pair=parts.map((part,i)=>{
    const worn=c[gearTypes[i]];
    if(baseId(id)===part){
     if(worn===id||(c.bag[id]||0)>wearers(s,id).length)return id;
     fail('선택한 장비는 사용할 수 없습니다.');
    }
    return wearing?worn:availablePart(s,part);
   });
   if(level(c)<(staff?40:55)||!pair.every(Boolean))fail(staff?'Lv.40 이상이며 사용 가능한 두 조각이 필요해요.':'Lv.55 이상이며 두 완성 장비가 모두 필요합니다.');
   if(!wearing)c[staff?'previousStaffGear':'previousElectricGear']=[c.rod,c.reel];
   [c.rod,c.reel]=pair;return;
  }
  if(op==='staffOff'||op==='electricOff'){
   const staff=op==='staffOff',prev=staff?'previousStaffGear':'previousElectricGear';
   if(!(staff?isStaff(c):isElectric(c)))return;
   [c.rod,c.reel]=gearTypes.map((type,i)=>{
    const key=c[prev]?.[i],item=goods[key];
    if(item?.type!==type||item.set||(c.bag[key]||0)<=wearers(s,key).length)return null;
    return (item.ordinary||item.healthPenalty||item.reflectGuard)&&level(c)<item.level?null:key;
   });
   delete c[prev];return;
  }
  if(op==='starter'||['equip','transfer','unequip'].includes(op)&&gearTypes.includes(g?.type)){
   if(isElectric(c))fail('먼저 전동 세트를 해제해 주세요.');
   if(isStaff(c))fail('먼저 지팡이 세트를 해제해 주세요.');
  }
  if(g?.set&&['equip','transfer','unequip'].includes(op))fail('두 조각은 세트로 착용해 주세요.');
  if(op==='starter'&&gearTypes.includes(id)){c[id]=null;return}
  if(!g)fail('선택한 항목을 확인해 주세요.');
  if(op==='buy'){
   if(!soldInShop(g))fail('이 매장에서는 구매할 수 없어요.');
   if(c.coins<g.price||g.type!=='acc'&&c.bag[id])fail('잔액 또는 보유 상태를 확인해 주세요.');
   c.coins-=g.price;c.bag[id]=(c.bag[id]||0)+1;return
  }
  if(!c.bag[id])fail('보유한 아이템이 없습니다.');
  if(op==='papaSell'||op==='sell'&&g.type!=='jig'&&g.type!=='scrap'){
   const qty=slot??1,available=c.bag[id]-wearers(s,id).length;
   if(!Number.isSafeInteger(qty)||qty<1||qty>available)fail('착용 중인 장비를 제외한 판매 가능 수량을 확인해 주세요.');
   const balance=c.coins+qty*salePrice(g);
   if(!Number.isSafeInteger(balance))fail('코인 정산 범위를 초과했어요.');
   if(gearTypes.includes(g.type))c.wornStock?.[id]?.splice(0,qty);
   c.bag[id]-=qty;c.coins=balance;pruneEquipmentPresets(s,id,c.bag[id]);return
  }
  if(op==='unequip'&&id==='kuwaTreasure'&&c.jig===id){c.jig=null;return}
  if(op==='unequip'&&['rod','reel','hat','shirt','pants','boots'].includes(g.type)&&c[g.type]===id){c[g.type]=null;return}
  if((op==='equip'||op==='transfer')&&equipTypes.includes(g.type)&&level(c)>=g.level){
   const owner=op==='transfer'?slot?.from:null;
   if(op==='transfer')slot=slot.slot;
   if(g.type==='acc'&&![0,1,2,3].includes(slot))fail('장착 위치를 선택해 주세요.');
   if(g.type==='spellstone'&&![0,1].includes(slot))fail('주문석 전용 슬롯을 선택해 주세요.');
   // Old clients may still send a top index. Each garment has one fixed slot.
   if(g.type==='shirt'&&slot!=null&&![0,1].includes(slot))fail('상의 착용 위치를 확인해 주세요.');
   if(healthTreasureConflict(c,id,slot))fail((blackSeaRelics[g.singleEquipKind]?.name||healthTreasures[g.singleEquipKind]?.[0]||g.name)+' 장착 한도는 캐릭터당 1개입니다.');
   if(keeperConflict(c,id,slot))fail('같은 섬지기 장신구는 캐릭터당 1개만 착용할 수 있습니다.');
   if(baseId(id)==='whaleEye'&&c.slots.some((item,i)=>baseId(item)===baseId(id)&&i!==slot))fail('백각고래의 눈은 캐릭터당 1개만 착용할 수 있습니다.');
   if(baseId(id)==='blackKnightSpearTip'&&c.slots.some((item,i)=>baseId(item)===baseId(id)&&i!==slot))fail('흑기사의 부러진 창끝은 캐릭터당 1개만 착용할 수 있습니다.');
   const already=g.type==='acc'?c.slots[slot]===id:g.spellstone?spellstoneSlots(c)[slot]===id:equipped(c,id);
   if(!already&&wearers(s,id).length>=c.bag[id]){
    const from=s.crew[owner];
    if(!from||from===c||!equipped(from,id))fail('착용 중인 캐릭터를 확인하고 다시 선택해 주세요.');
    if(g.type==='acc')from.slots[from.slots.indexOf(id)]=null;
    else if(g.spellstone){from.spellstones=spellstoneSlots(from);from.spellstones[from.spellstones.indexOf(id)]=null;}
    else if(g.type==='jig')from.jig=id!=='j0'&&wearers(s,'j0').length<(c.bag.j0||0)?'j0':null;
    else from[g.type]=null;
   }
   if(g.type==='acc')c.slots[slot]=id
   else if(g.spellstone){c.spellstones=spellstoneSlots(c);c.spellstones[slot]=id;}
   else c[g.type]=id;
   return
  }
  fail('장착 레벨 또는 여분 수량을 확인해 주세요.')
 }
 function mealCount(state){
  return Object.values(state?.crew||{}).reduce((total,c)=>{
   const waiting=(c.mealQueue||[]).reduce((sum,item)=>sum+item.qty,0);
   return total+waiting+(c.meal?.left>0?1:0);
  },0);
 }
 const meals={flatfish:['도다리세꼬시','대어 확률 +20%'],herring:['청어구이','보물 발견 확률 +20%'],sashimi:['모듬회','후킹·릴링·체력 +20%']};
 const dailyTicketLimit=40;
 const lotteryTiers=[
  {prize:200000,weight:4},{prize:100000,weight:160},{prize:500,weight:200},
  {prize:300,weight:400},{prize:100,weight:1200},{prize:50,weight:3200}
 ];
 function drawLottery(random){
  let ticket=Math.floor(random()*10000);
  for(const tier of lotteryTiers){
   if(ticket<tier.weight)return tier.prize;
   ticket-=tier.weight;
  }
  return 0;
 }
 function storeAppliedMeal(c){
  if(c.meal?.left>0){
   const queue=c.mealQueue??=[];
   queue.unshift({id:c.meal.id,qty:1,left:c.meal.left});
  }
  delete c.meal;
 }
 function portTrade(state,op,choice,qty,day,random){
  const c=current(state);
  if(!c)throw Error('먼저 캐릭터를 선택해 주세요.');
  if(!Number.isSafeInteger(qty)||qty<1)throw Error('수량을 확인해 주세요.');
  if(op==='chooseMeal'||op==='pauseMeal'){
   if(qty!==1||!Object.hasOwn(meals,choice))throw Error('보유한 메뉴를 선택해 주세요.');
   if(op==='pauseMeal'){
    if(!c.meal?.left)return {};
    if(c.meal.id!==choice)throw Error('적용 중인 식사가 바뀌었어요. 다시 확인해 주세요.');
    storeAppliedMeal(c);return {};
   }
   if(c.meal?.id===choice&&c.meal.left>0)return {};
   const queue=c.mealQueue||[],index=queue.findIndex(item=>item.id===choice&&item.qty>0);
   if(index<0)throw Error('보유한 식사가 없어요.');
   const serving=queue[index],left=serving.left??20;
   if(--serving.qty===0)queue.splice(index,1);
   storeAppliedMeal(c);
   c.meal={id:choice,left};return {};
  }
  let cost=0,prize=0,result={};
  if(op==='tickets'){
   const used=state.ticketDay===day?state.ticketCount||0:0;
   if(qty>dailyTicketLimit-used)throw Error('출조권은 하루에 최대 '+dailyTicketLimit+'회까지 구매할 수 있어요.');
   cost=70*qty;
  }else if(op==='meal'){
   if(!Object.hasOwn(meals,choice))throw Error('메뉴를 확인해 주세요.');
   checkFoodPurchase(state,'meal',choice,qty);
   cost=100*qty;
   if(!Number.isSafeInteger(cost))throw Error('수량을 확인해 주세요.');
  }else if(op==='sellPass'){
   if(tradeLocked(state,'papaPass'))throw Error(tradeLockMessage);
   if(qty>(c.papaPasses||0))throw Error('보유한 사용권 수량을 확인해 주세요.');
   prize=50*qty;
  }else if(op==='dice'){
   if(!['odd','even'].includes(choice))throw Error('홀 또는 짝을 선택해 주세요.');
   cost=qty;
  }else if(op==='lottery'){
   if(qty>10)throw Error('한 번에 최대 10장까지 구매할 수 있어요.');
   cost=50*qty;
  }else throw Error('거래 종류를 확인해 주세요.');
  if(cost>c.coins)throw Error('코인이 부족해요.');
  if(op==='dice'){
   const face=1+Math.floor(random()*6);
   prize=(face%2===1)===(choice==='odd')?qty*2:0;
   result={face,prize};
  }else if(op==='lottery'){
   const tickets=Array.from({length:qty},()=>drawLottery(random));
   prize=tickets.reduce((a,b)=>a+b,0);result={tickets,prize,ranks:tickets.map(amount=>lotteryTiers.findIndex(t=>t.prize===amount)+1)};
  }
  const balance=c.coins-cost+prize;
  if(!Number.isSafeInteger(balance))throw Error('코인 정산 범위를 초과했어요.');
  c.coins=balance;
  if(op==='sellPass')c.papaPasses-=qty;
  if(op==='meal'){
   const queue=c.mealQueue??=[],last=queue[queue.length-1];
   if(last?.id===choice&&(last.left??20)===20)last.qty+=qty;
   else queue.push({id:choice,qty});
  }
  if(op==='tickets'){
   state.ticketCount=(state.ticketDay===day?state.ticketCount||0:0)+qty;state.ticketDay=day;
   result.ticketCount=state.ticketCount;
  }
  return result;
 }
 function powerHookCooldown(c){
  return 8-(hasShirt(c,'whiteTee')?1:0)-(c?.slots&&uniqueRate(c,'poseidonManica')?1:0)-(c?.slots&&uniqueRate(c,'ancientRoyalCrown')?2:0)-(c?.slots&&relicRate(c,'museNecklace')?2:0)-(snowCount(c)===4?1:0);
 }
 function shirtLimit(c){
  const id=c.shirt;
  if(id==='santaShirt')return 1;
  if(id==='soulShirt')return 1.4;
  if(id==='ignionShirt')return 1.3;
  if(id==='snowShirt'||witchCloakActive(c))return 1.25;
  if(id==='poseidonShirt'||id==='captainJacket')return 1.2;
  return goods[id]?.type==='shirt'?1.1:1;
 }
 function rawRodLimit(c){
  const rank=goods[c.rod]?.rank||0;
  const limits=[9,16,24,38,60,90,135,200,300,480,760,1000,1800,1900];
  return (isElectric(c)?1500*labRate(c.rod):(goods[c.rod]?.rushLimit??limits[rank]))*(1+.1*activeItem(c,'threeBelt'))*shirtLimit(c)*(1+.01*benefit(c,'knightScone'))*loafRate(c,'silverLoaf','crownBrioche')*(1+.2*relicRate(c,'knightBelt'))*(1+.1*uniqueRate(c,'ancientRoyalCrown'))*(1+.15*uniqueRate(c,'eclipseRing'))*(1+.15*relicRate(c,'raulRing'))*(1+.25*uniqueRate(c,'robinsonBelt'))*(1+(relic(c,'serpentBelt')?.canalLimit||0)/100)*spellstoneRate(c,0);
 }
 function rodLimit(c){
  let limit=rawRodLimit(c);
  if(forgeLevel(c.rod)||c.slots.some(forgeLevel))
   limit=Math.min(limit,rawRodLimit(withoutForge(c))*combatLimits.rodLimitMultiplier);
  return limit*rodPerformance(c)*(hasPolarSeal(c)?1.3:1);
 }
 function rushOutcome(c,name,kg,boss,rand,doubleHit=false,rushPower=1){
  const limit=rodLimit(c);
  const base=kg*(/참치|새치|방어|부시리|상어/.test(name)?1.45:1)*(boss?1.15:1);
  // Exceptional rushes use one fish's contribution; only the rod feels their combined peak.
  const individualLoad=kg*(doubleHit ? pairedFishShare : 1);
  const exceptional=individualLoad>=150&&rand()<.01;
  const strength=exceptional?3+4*rand():.8+.4*rand();
  const peak=base*strength*hitStrengthMultiplier(doubleHit)*rushPower;
  return {peak,overload:peak>limit*1.25,needsDrag:peak>limit&&peak<=limit*1.25};
 }
 // Weights include the old fallback order. A failed accessory roll can
 // yield ancient gear or scrap, and only the remaining space can yield jigs.
 function rewardWeights(loc,treasureBonus,findBonus,jigFind,override){
  const dream=loc==='dreamIsland',pointBonus=dream?pointDropBonus(loc):1;
  const itemFind=cappedTreasureBonus(treasureBonus,findBonus*pointBonus);
  const scale=itemFind*findBonus,health=eligibleHealthTreasures(loc);
  const weights=[],cuts=[.002,.0025,.003,.0034,.0038,.0042,.0046];
  let previous=0;
  for(const [i,cut] of cuts.entries()){
   weights.push(['a'+i,(cut-previous)*scale]);previous=cut;
  }
  for(const [id] of keepsakes)weights.push([id,.0004*scale]);
  if(!dream)for(const id of health)weights.push([id,.0004*scale]);
  const remaining=()=>Math.max(0,1-weights.reduce((sum,[,weight])=>sum+weight,0));
  const empty=remaining(),ancient=Math.min(1,.0012*scale);
  const scrap=Math.max(0,Math.min(1,.06*itemFind/jigFind)-ancient);
  for(const id of ['ancientrod0','ancientreel0'])weights.push([id,empty*ancient/2]);
  for(const id of ['rustRod','rustReel'])weights.push([id,empty*scrap/2]);
  if(override){
   // Scylla replaces the whole slot. The lighthouse and robot bosses
   // replace an existing common item only on a successful boss draw.
   const {ids,chance,replace}=override;
   if(replace)weights.length=0;
   else for(const entry of weights)entry[1]*=1-chance;
   weights.unshift(...ids.map(id=>[id,chance/ids.length]));
  }
  if(dream||['mystery','scylla','egghead','kingdom','lighthouse','sunkenGate','blackSea','descendantsSea'].includes(loc)){
   const jigs=dream?dreamTreasureJigs:treasureJigs;
   const perJig=remaining()*Math.min(.001*scale,1/jigs.length);
   for(const id of jigs)weights.push([id,perJig]);
  }
  if(dream){
   const perHealth=Math.min(.0004*scale,remaining()/health.length);
   for(const id of health)weights.push([id,perHealth]);
   const total=weights.reduce((sum,[,weight])=>sum+weight,0);
   for(const entry of weights)entry[1]*=Math.min(pointBonus,1/total);
  }
  return weights;
 }
 // One shared slot. Overrides are first, so their existing probabilities
 // stay fixed while common rewards grow proportionally into unused space.
 function rollReward(weights,keep,factor,rand,commonFactor,exclusiveCount){
  let total=0;
  for(const entry of weights){
   entry[1]*=keep(entry[0])*factor;
   total+=entry[1];
  }
  if(commonFactor>1&&total<1){
   let exclusive=0;
   for(let i=0;i<exclusiveCount;i++)exclusive+=weights[i][1];
   const common=total-exclusive;
   if(common>0){
    const scale=Math.min(commonFactor,(1-exclusive)/common);
    for(let i=exclusiveCount;i<weights.length;i++)weights[i][1]*=scale;
   }
  }
  // Scale the final shared treasure table without renormalizing the removed
  // weight back into another item, even when the original slot was full.
  let ticket=rand()*Math.max(1,total);
  for(const [id,weight] of weights){ticket-=weight*equipmentFactor;if(ticket<0)return id;}
  return null;
 }
 const pointLengthLimits={fishing:60,rocks:100,deep:100};
 const megaChance=.06,ultraChance=.015;
 const ghostMegaChance=megaChance*5,ghostUltraChance=ultraChance*5;
 // Native and summoned bosses use the same 0.6% per-piece base.
 const rareBossGearChance=.008*equipmentFactor;
 const rareBossRoll=bonus=>rareBossGearChance*cappedTreasureBonus(bonus);
 const captainGearChance=rareBossGearChance,crystalGearChance=rareBossGearChance;
 function rushGrade(f,suffix=''){
  const grade=f?.ultra?'울트라급':f?.mega?'메가급':'';
  return grade?grade+suffix:'';
 }
 // Final per-piece probability on a successful captain catch. Discovery
 // applies once. One ticket can grant at most one of the four pieces.
 function rollCaptainGear(bonus,rand=Math.random){
  const chance=rareBossRoll(bonus);
  const draw=rand();
  return captainGear.find((_,i)=>draw<(i+1)*chance);
 }
 // Each guard keeps the same per-piece probability. Disjoint intervals
 // make the pair a single source, regardless of which guard enters first.
 function rollCourtReward(bonus,rand,atCastle){
  const chance=rareBossRoll(bonus),draw=rand();
  if(draw<chance)return rollGuardAccessory('raulRing',rand);
  if(draw<2*chance)return rollGuardAccessory('museNecklace',rand);
  if(atCastle&&draw<3*chance)return rollGear(queenMirror,rand);
 }
 // Every slot in a whale's bundle picks uniformly, with replacement.
 const crystalFromRoll=draw=>crystalMaterials[Math.floor(draw*crystalMaterials.length)];
 function rollCastleDrop(item,bonus,rand,factor=2){
  const pick=rand();
  if(item.boss){
   if(pick>=rareBossRoll(bonus))return null;
   const kind=item.name==='라울'?'raulRing':'museNecklace';
   return rollGuardAccessory(kind,rand);
  }
  const chance=materialRate(.5*factor);
  if(pick>=chance)return null;
  return crystalFromRoll(pick/chance);
 }
 function rollGuardAccessory(kind,rand){
  const [low,high]=castleGuardRanges[kind];
  return castleAccessoryKey(kind,low+Math.floor(rand()*(high-low+1)));
 }
 // Guaranteed crafting part and a separate, discovery-limited accessory draw.
 // Roll on the cast ticket once, then use the saved drops at settlement.
 function rollGlacierDrops(item,bonus,rand=Math.random){
  if(!item.boss)return [];
  const orca=item.name==='범고래';
  const drops=[orca?'whaleLeather':'whaleBaleen'];
  if(rand()<rareBossRoll(bonus))drops.push(orca?'orcaTooth':'whaleWing');
  return drops;
 }
 function rollCrystalGear(bonus,rand=Math.random){
  const chance=rareBossRoll(bonus),draw=rand();
  const piece=crystalGear.find((_,i)=>draw<(i+1)*chance);
  if(piece==='crystalTiara')return rollGuardAccessory(piece,rand);
  return piece==='crystalBrooch'?broochKey(50+Math.floor(rand()*51)):piece;
 }
 // One pouch per ghost, fixed on the server ticket after final size rolls.
 // Convert hundredths of a kg to 20% bone weight without rounding up a coin.
 function ghostPouch(kg,rand){
  const boneKg=Math.round(kg*100)/500;
  const gems=Array.from({length:3},()=>allGemPool[Math.floor(rand()*allGemPool.length)]);
  return {boneKg,coins:Math.floor(boneKg),gems};
 }
 const poseidonRushMultiplier=1.25,megaSecondBurst=2.5;
 function megaRush(f,age){
  if(!f?.mega&&!f?.ultra)return null;
  const burst=f.burstDuration??10,firstEnd=1+burst,secondStart=firstEnd+.7,secondEnd=secondStart+(f.secondBurstDuration??megaSecondBurst);
  const period=secondEnd+((f.witchSource||f.loc)==='glacierRoad'?8:2.8),elapsed=Math.max(0,age-3),cycle=elapsed%period;
  return {cycle,secondEnd,rushNumber:Math.floor(elapsed/period),
   inRush:cycle>=1&&cycle<firstEnd||cycle>=secondStart&&cycle<secondEnd,
   afterRush:cycle>=firstEnd&&cycle<secondStart||cycle>=secondEnd,
   warning:cycle<1?'first':cycle>=firstEnd&&cycle<secondStart?'second':''};
 }
 // The same registry gates entry on the client and the server. Every new
 // fishing point automatically participates, regardless of level or chapter.
 const bungmanLocations=Object.keys(pointLevels);
 // The live server passes its own quota window. Only isolated previews use the default hours.
 function bungmanLocation(now=Date.now(),start){
  if(start===undefined){
   const hour=Math.floor(now/3600000);
   if(![9,13,17,21].includes((hour+9)%24))return null;
   start=hour*3600000;
  }
  if(!Number.isFinite(start)||!Number.isFinite(now)||now<start||now-start>=600000)return null;
  // Preserve the existing on-the-hour seed. Distinguish minute appointments.
  let hash=(Math.floor(start/3600000)^Math.imul(Math.floor(start/60000)%60,0x9e3779b1))>>>0;
  hash=Math.imul(hash^(hash>>>16),0x21f0aaad);
  hash=Math.imul(hash^(hash>>>15),0x735a2d97);
  const draw=((hash^(hash>>>15))>>>0)/4294967296;
  return draw<0.50?bungmanLocations[Math.floor(draw/0.50*bungmanLocations.length)]:null;
 }
 function speciesFactors(c){
  const unseenMultiplier=(1+.2*activeItem(c,'worldMap'))*(1+.5*uniqueRate(c,'whaleEye'))*(1+(goods[c.jig]?.unseen||0)/100);
  return {unseenMultiplier,unseenWeight:1+.5*copies(c,'a3')};
 }
 function pickSpecies(c,loc,ordinary,rand){
  const {unseenMultiplier,unseenWeight}=speciesFactors(c);
  const weights=ordinary.map(n=>(loc==='kingdom'?kingdomFish[n].weight:1)*(c.seen[loc+'/'+n]?1:unseenWeight));
  if(unseenMultiplier>1){
   const seen=ordinary.map(n=>!!c.seen[loc+'/'+n]);
   const known=weights.reduce((sum,w,i)=>sum+(seen[i]?w:0),0),total=weights.reduce((sum,w)=>sum+w,0);
   if(known>0&&known<total){
    const knownScale=Math.max(0,(total-unseenMultiplier*(total-known))/(unseenMultiplier*known));
    for(let j=0;j<weights.length;j++)if(seen[j])weights[j]*=knownScale;
   }
  }
  let ticket=rand()*weights.reduce((a,b)=>a+b,0),index=0;while(index<weights.length-1&&ticket>=weights[index])ticket-=weights[index++];
  return ordinary[index];
 }
 // One equipment or scrap reward for a boss landing, even for a pair.
 // Leave crafting materials, gems, quests, tickets and coins in their own channels.
 const bossEquipment=new Set(['ruby','staffUpper','staffLower','metalNecklace','afterglowRod',
  'bladeNecklace','ancientRoyalCrown','whaleEye','keeperFang','keeperScale','guardianRing','knightBelt',
  ...captainGear,...crystalGear,...castleAccessories,'queenMirror',...glacierAccessories,'robinsonBelt']);
 function limitBossLoot(f,rand){
  if(!f.boss&&!f.secondFish?.boss&&!f.harbor)return;
  const candidates=[];
  function collect(id,holder,field){
   const g=goods[id];
   if(!g||g.type==='part'||g.spellstone)return;
   // Give exclusive equipment first choice. Keep rare shared finds ahead
   // of the ordinary slot, which can be full at high discovery.
   const priority=bossEquipment.has(g.art||id)?3:id==='christopherRing'||cursedGear.includes(id)?2:g.type==='scrap'?0:1;
   candidates.push({holder,field,priority});
  }
  collect(f.drop,f,'drop');collect(f.extraDrop,f,'extraDrop');
  for(const item of landedFish(f)){
   item.kingdomDrops?.forEach((id,i)=>collect(id,item.kingdomDrops,i));
  }
  if(candidates.length<2)return;
  const best=Math.max(...candidates.map(x=>x.priority));
  const winners=candidates.filter(x=>x.priority===best);
  const keep=winners.length===1?winners[0]:winners[Math.floor(rand()*winners.length)];
  for(const entry of candidates.reverse()){
   if(entry===keep)continue;
   if(Array.isArray(entry.holder))entry.holder.splice(entry.field,1);
   else entry.holder[entry.field]=null;
  }
  f.announce=newsItem(f.drop);
 }
 // Raid settlement grants only individual loot, never a second solo catch or leaderboard entry.
 function raidLoot(c,name,boss,pools,profiles,rand){
  c={...c,spellstones:[null,null]};
  const loc=blackRoadSources[name];
  const f=rollEncounter(c,loc,pools,profiles,rand,false,rand,{name,boss,raid:true});
  limitBossLoot(f,rand);
  return [f.drop,f.extraDrop,...(f.kingdomDrops||[])].filter(Boolean);
 }
 // Story progress belongs to the account. Only the active hero's level is personal.
 const dreamKeeper='몽환섬지기';
 function hasDreamKeeperEntry(s){
  return Object.values(s.crew).some(c=>c.seen?.['dreamIsland/'+dreamKeeper]===true);
 }
 // Kilograms and coins for an ordinary catch. Extend the end segments
 // beyond the table and round once after the grade and equipment bonuses.
 const fishPrices=[
  [1,150],[10,250],[50,350],[100,450],[500,700],
  [1000,1000],[5000,2000],[10000,3000],[50000,8000],[100000,12000]
 ];
 function fishPrice({kg,boss,mega,ultra,champion},saleRate=1){
  let i=1;
  while(i<fishPrices.length-1&&kg>fishPrices[i][0])i++;
  const [lo,lowPrice]=fishPrices[i-1],[hi,highPrice]=fishPrices[i];
  const base=lowPrice+(kg-lo)*(highPrice-lowPrice)/(hi-lo);
  const grade=boss?4:ultra?3:mega?2:champion?1.5:1;
  return Math.round(base*grade*saleRate);
 }
 // Both rewards use the same catch value, so their percentages add before
 // multiplying existing sale bonuses. Special coin drops use this rate too.
 function kuwaCoinRate(c,loc){
  return scaledValue(1+(c.jig==='kuwaTreasure'?.2:0)+(loc==='kuwaIsland'?uniqueRate(c,'kuwaPendant'):0),1);
 }
 function fishSaleRate(c,loc){
  const equipmentRate=(1+.15*copies(c,'a4'))*(1+.15*activeItem(c,'chefKnife'));
  return Math.min(equipmentRate*(timedTrial(loc)?1:spellstoneRate(c,13)),economyLimits.fishSaleMultiplier)*(1+.01*benefit(c,'moonPie'))*kuwaCoinRate(c,loc);
 }
 const metalCoinCopies=c=>Math.min(copies(c,'metalNecklace'),economyLimits.metalCoinBonus/.05);
 // Timed tickets keep the metal and shorts flags used at cast time.
 function landingCoinBonus(c,price,metal=metalCoinCopies(c),shorts=c.pants==='blackShorts'){
  return Math.floor(price*.05*metal)+(shorts?Math.floor(price/10):0)+(hasSantaSet(c)?Math.floor(price/5):0);
 }
 // Browsing is free. Use the same level gate before starting a paid trip
 // on the client and on the server, including the introductory waters.
 function pointLevelLock(c,loc){
  if(!Object.hasOwn(pointLevels,loc))return '낚시 장소를 선택해 주세요.';
  const min=pointLevels[loc];
  if(!c||level(c)<min)return 'Lv.'+min+'부터 낚시할 수 있습니다.';
  if(loc==='lostSouls'){
   if(c.nasrQuest!=='claimed')return '자하크를 낚고 빈 나스르의 선물을 받아 주세요.';
   if(!activeWing(c))return ownedWing(c)?'먼저 보관함에서 날개를 장착해 주세요.':'먼저 보관함에서 날개를 선택해 주세요.';
  }
  if(loc==='homecoming'&&c.soulQuest!=='claimed')return '천사의 묵주를 미카엘에게 돌려주고 집으로 돌아오세요.';
  return '';
 }
 function blackRoadLock(s){
  const c=current(s);
  if(!c||level(c)<85)return '흑해로 가는 길은 Lv.85부터 낚시할 수 있습니다. 몽환의 섬에서 몽환섬지기도 한 번 잡아야 합니다.';
  return s.blackRoadUnlocked===true?'':'몽환의 섬에서 보스 몽환섬지기를 한 번 잡으세요. 몽환섬지기가 배를 이끌고 흑해로 가는 길을 열어 줍니다.';
 }
 function crystalGateLock(s,loc){
  return loc==='crystalCastle'&&s.crystalGateUnlocked!==true
   ?'크리스탈성 입구에서 유리 고래를 잡아 성문을 먼저 여세요.':'';
 }
 // Each race has one qualifying target. A single ticket holds the pair so
 // neither people nor practice rounds ever appear in the fish journal.
 const harborBeltChance=gearRate(bossItemChance('tradeHarbor',.05));
 const harborRaceSeconds=Object.freeze({1:20,2:40});
 // Use the normal and champion-boss rates without creating extra fish.
 const harborDuelXp=Object.freeze({sailor:catchXp({boss:false,champion:false}),robinson:catchXp({boss:true,champion:true})});
 function harborQualified(item,stage){
  return !!item&&!item.boss&&(!!item.mega||!!item.ultra||stage===1&&item.champion===true);
 }
 function harborTicket(c,pool,rand,encounter){
  const loc='tradeHarbor';
  const race=(names,stage)=>{
   const name=pickSpecies(c,loc,names,rand);
   const f=encounter(loc,{name,boss:false,harbor:stage});
   f.sailorTime=harborRaceSeconds[stage];
   return f;
  };
  const f=race(pool,1),second=race(pool.filter(n=>n!==f.name),2);
  f.secondFish=second;f.doubleHit=true;
  f.harbor={stage:1,since:Date.now()};
  // Damage from both fish is charged only once, even on a reconnect.
  f.rodDamage=Math.min(40,f.rodDamage+second.rodDamage);
  f.reelDamage=Math.min(10,f.reelDamage+second.reelDamage);
  second.rodDamage=second.reelDamage=0;
  return f;
 }
 function advanceHarbor(f,report){
  const run=f?.harbor,stage=run?.stage,ms=report?.elapsed,now=Date.now();
  if(f?.loc!=='tradeHarbor'||!run||![1,2,3].includes(stage)||stage!==report?.stage||
     !Number.isSafeInteger(ms)||ms<2900||ms>now-run.since+1200)
   throw Error('무역항 시합 순서와 시간을 확인해 주세요.');
  if(stage<3){
   const item=stage===1?f:f.secondFish;
   if(!harborQualified(item,stage)||ms>=item.sailorTime*1000)
    throw Error('선원보다 먼저 대상어를 낚아야 합니다.');
  }
  run.stage++;run.since=now;
 }
 // Black Road and the Witch summon other points' fish. List each native
 // school once while retaining its location even for duplicate names.
 const homeSources=journalPoints.filter(key=>key!=='blackRoad'&&key!=='witchIsland');
 function nativeBossCount(key){
  if(timedTrial(key)||['descendantsSea','poseidonSea','kuwaIsland','tradeHarbor','lostSouls'].includes(key))return 0;
  return ['scylla','crystalCastle','glacierRoad'].includes(key)?2:1;
 }
 function homeBosses(pools=waters){
  return homeSources.flatMap(key=>(pools[key]||[]).slice(0,nativeBossCount(key)));
 }
 function homeDraw(c,pools,rand,chosen){
  const bosses=homeBosses(pools);
  if(chosen!=null&&!bosses.includes(chosen))throw Error('집으로에서 소환할 보스를 다시 선택해 주세요.');
  if(chosen!=null||rand()<bossChance(c,'homecoming')){
   const boss=chosen??bosses[Math.floor(rand()*bosses.length)];
   const source=homeSources.find(k=>pools[k]?.slice(0,nativeBossCount(k)).includes(boss));
   if(!source)throw Error('보스 출현 정보를 다시 확인해 주세요.');
   return {source,boss};
  }
  // Draw a school proportional to its ordinary entries. The school itself
  // then applies its native discovery, grade, species and treasure rules.
  const size=key=>Math.max(0,(pools[key]?.length||0)-nativeBossCount(key));
  let index=rand()*homeSources.reduce((n,key)=>n+size(key),0);
  for(const source of homeSources)if((index-=size(source))<0)return {source,boss:null};
  throw Error('어종 정보를 다시 확인해 주세요.');
 }
 // Timed schools lend their opening fish and loot, never a timed ticket,
 // ranking entry or full-run payout. Only a successful landing pays out.
 function homeTrial(c,source,master,bungman,rand){
  c={...c,spellstones:[null,null]};
  const ocean=source==='oceanLight',trial=ocean?OceanTrial:DarkTrial,special=specialtyBread(c);
  const {dark,...f}=trial.entry(c,rand,{
   powerBread:special==='power'&&buffTrips(c,'power')>0,luckyBread:special==='luck'&&buffTrips(c,'luck')>0,
   price:fishSaleRate(c,source),metal:metalCoinCopies(c),book:copies(c,'a6'),master,bungman
  });
  // Ordinary catches retain both fish from the same replay seed.
  if(doubleHitChance(c)>0)Object.assign(f,trial.create(dark).fish);
  // Timed pairs omit boss flags. Ordinary loot helpers default a missing flag to boss.
  if(f.secondFish)f.secondFish.boss=false;
  const wear=isStaff(c)?0:championWear(f);
  Object.assign(f,{devil:c.jig==='devilJig',recoverWear:dark.recoverWear,
   rodDamage:wear,reelDamage:wear,burstDuration:f.ultra||f.mega?10+rand()*6:2.6+rand()*1.4,
   rushPower:trial.rushMultiplier,overload:false,needsDrag:false,doubleHit:!!f.doubleHit});
  f.firstStun=f.devil&&rand()<.1;
  for(const item of ocean?landedFish(f):[f]){
   const drops=item.kingdomDrops=ocean?rollOceanLoot(dark,rand):['moonScale'];
   if(ocean){
    if(rand()<oceanCompassChance*dark.find)drops.push('oceanCompass');
   }else for(const [id,chance] of Object.entries(darkLoot))if(rand()<chance*dark.find)drops.push(id);
   const piece=rollCursedGear(source,dark.cursedFind??dark.find,rand);
   if(piece)drops.push(piece);
  }
  return f;
 }
 function roll(s,loc,pools,profiles,rand=Math.random,master=false,megaRand=rand,forcedBoss=null,selectedBoss=null,tripClock=null){
  const c=current(s),pool=pools[loc];if(!pool||!c)throw Error('포인트와 캐릭터를 선택해 주세요.');
  const equipmentLock=fishingLock(c);
  if(equipmentLock)throw Error(equipmentLock);
  const levelLock=pointLevelLock(c,loc);
  if(levelLock)throw Error(levelLock);
  if(loc==='lostSouls'&&forcedBoss!=null)throw Error('잃어버린 영혼에는 보스가 없습니다.');
  const summon=selectedBoss!=null,now=summon?Date.now():null;
  if(summon){
   if(loc!=='homecoming'||forcedBoss!=null)throw Error('집으로에서만 별의 인도를 사용할 수 있습니다.');
   if(!hasPolarSeal(c))throw Error('마스터 전용 슬롯에 북극성의 증표를 착용해 주세요.');
   if(!canSummon(c,now))throw Error('오늘의 별의 인도를 이미 사용했습니다. 자정에 다시 사용할 수 있습니다.');
  }
  if(loc==='kuwaIsland'&&forcedBoss!=null)throw Error('쿠와섬의 비밀에는 보스가 없습니다.');
  if(loc==='oceanLight'&&forcedBoss!=null)throw Error('대양을 가르는 빛에는 보스가 없습니다.');
  const gateLock=crystalGateLock(s,loc);
  if(gateLock)throw Error(gateLock);
  if(loc==='blackRoad'){
   const lock=blackRoadLock(s);
   if(lock)throw Error(lock);
  }
  const wearTypes=gearTypes.filter(type=>baseId(c[type])!==(type==='rod'?'staffUpper':'staffLower'));
  // A crossing is one trip. Both independent catches use the same starting
  // equipment, meal and bread, and each keeps its native point's loot table.
  const pet=readyPet(c);
  // Freeze the event once per cast. Summoned fish use the destination,
  // not their native habitat. Multi-stage trips keep the same benefit.
  const bungman=!summon&&(tripClock?bungmanLocation(tripClock.now,tripClock.start):bungmanLocation())===loc;
  const encounter=(source,road=null,boss=null)=>
   rollEncounter(c,source,pools,profiles,rand,master,megaRand,road,boss,loc,bungman);
  let result;
  if(loc==='homecoming'){
   const {source,boss}=homeDraw(c,pools,rand,selectedBoss??forcedBoss);
   const stage=source==='poseidonSea'||source==='tradeHarbor'
    ?{name:pickSpecies(c,source,pools[source],rand),boss:false,...(source==='poseidonSea'?{poseidon:true}:{harbor:1})}:null;
   result=timedTrial(source)?homeTrial(c,source,master,bungman,rand):
    rollEncounter(c,source,pools,profiles,rand,master,megaRand,stage,boss,source,bungman,true);
   // Keep the actual destination for trip settlement and the native point
   // for skill routing, sprite selection and journal credit.
   result.loc=loc;
   result.homeSource=result.witchSource=source;
   for(const item of landedFish(result))item.sourceLoc=source;
   if(summon)result.starSummon=true;
  }else if(loc==='tradeHarbor'){
   if(forcedBoss!=null)throw Error('무역항은 선원과의 시합부터 시작합니다.');
   result=harborTicket(c,pool,rand,encounter);
  }else if(loc==='poseidonSea'){
   const remaining=pool.slice();
   let tail;
   for(let stage=1;stage<=3;stage++){
    const name=pickSpecies(c,loc,remaining,rand);
    remaining.splice(remaining.indexOf(name),1);
    const next=encounter(loc,{name,boss:false,poseidon:true});
    // Scale the active fight after the initial rod overload roll.
    next.rushPower=poseidonRushMultiplier;
    next.burstDuration*=poseidonRushMultiplier;
    if(next.mega||next.ultra)next.secondBurstDuration=(next.secondBurstDuration??megaSecondBurst)*poseidonRushMultiplier;
    next.stage=stage;
    if(tail)tail.nextFight=next;else result=next;
    tail=next;
   }
  }else if(timedTrial(loc)){
   const trial=loc==='oceanLight'?OceanTrial:DarkTrial,special=specialtyBread(c);
   result=trial.entry({...c,spellstones:[null,null]},rand,{
    powerBread:special==='power'&&buffTrips(c,'power')>0,luckyBread:special==='luck'&&buffTrips(c,'luck')>0,
    price:fishSaleRate(c,loc),metal:metalCoinCopies(c),book:copies(c,'a6'),master,bungman
   });
  }else if(loc==='witchIsland'){
   // The orb chooses a boss uniformly, independent of journal and lure bonuses.
   const name=forcedBoss??pool[Math.floor(rand()*pool.length)];
   const source=witchBossSources(pools)[name];
   if(!pool.includes(name)||!source)throw Error('마녀의 섬 보스를 확인해 주세요.');
   result=encounter(source,null,name);
   result.witchSource=source;
   // One reward per completed encounter, including the two castle guards.
   result.witchEssence=Math.max(...landedFish(result).map(item=>item.ultra?5:item.mega?3:item.champion?2:1));
   result.witchFragment=rand()<witchFragmentChance?1:0;
  }else if(loc==='blackRoad'){
   const champion=pickSpecies(c,loc,pool.slice(-40),rand);
   const guardian=forcedBoss??pickSpecies(c,loc,pool.slice(0,-40),rand);
   result=encounter(blackRoadSources[champion],{name:champion,boss:false});
   result.nextFight=encounter(blackRoadSources[guardian],{name:guardian,boss:true});
  }else result=encounter(loc,null,forcedBoss);
  // One set of independent rolls per trip, even for a double. Persist the
  // result on the first hook without paying rewards or advancing the count.
  const source=result.homeSource||loc;
  if(source==='lostSouls'){
   const chance=soulRules.pieceChance*encounterBonuses(c,result.luckyBread,master).bonus;
   for(const item of landedFish(result)){
    // One categorical draw per fish, each part has the same final chance.
    const piece=soulGear[Math.floor(rand()/chance)];
    if(piece)(item.kingdomDrops??=[]).push(piece);
   }
   // This personal draw cannot be raised by treasure gear or paired hooks.
   if(!c.soulQuest&&rand()<soulRules.rosaryChance)result.angelRosary=true;
  }
  if(source==='volcanoIsland'){
   const drops=result.kingdomDrops??=[];
   const hammerRate=result.boss?volcanoRules.bossHammerChance:volcanoRules.hammerChance;
   if(!hasSmithHammer(c)&&(smithHammerMisses(s)+1>=volcanoRules.hammerPity||rand()<hammerRate))drops.push('smithHammer');
   if(result.boss)drops.push(...Array(volcanoRules.bossObsidian).fill('obsidian'),'ignionScale');
   else if(rand()<volcanoRules.obsidianChance)drops.push('obsidian');
  }
  // Roll after the entire encounter chain, then credit only the fish landed.
  // Timed trials settle separately after validating the player's trace.
  if(!timedTrial(loc)&&source!=='nasrSea'){
   const ringChance=christopherRingChance(source,encounterBonuses(c,result.luckyBread,master).bonus);
   for(let f=result;f;f=f.nextFight){
    for(const item of source==='darkSea'?[f]:landedFish(f))if(rand()<commonItemChance(f.witchSource||loc,ringChance,item.boss))(item.kingdomDrops??=[]).push('christopherRing');
   }
   for(let f=result;f;f=f.nextFight){
    const chance=forgeStoneChance(f.sourceLoc||f.loc);
    for(const item of landedFish(f))if(rand()<commonItemChance(f.witchSource||loc,chance,item.boss))(item.kingdomDrops??=[]).push('forgeStone');
   }
  }
  // Resolve new tickets once, before client presentation and server settlement.
  // A journey can contain an ordinary first fight and a boss in the next.
  for(let f=result;f;f=f.nextFight)limitBossLoot(f,rand);
  stageSpellstoneReward(result,loc,c,rand);
  for(let f=result;f;f=f.nextFight){
   const ordinary=!timedTrial(loc)&&!(result.homeSource&&timedTrial(result.homeSource));
   if(ordinary){f.castSpellstones=spellstoneSlots(c);f.spellstoneXp=spellstoneBonus(c,14);}
  }
  // Charge once only after all encounters roll successfully. The final
  // stamina point also powers the cast, including every stage or paired fish.
  const companionLevel=pet?petLevel(c,pet):null,wearRate=wearMultiplier(c);
  for(let f=result;f;f=f.nextFight){
   // Timed trials snapshot both pieces separately and settle their replayed
   // damage at the end. Other encounters already include any pair caps.
   if(!timedTrial(loc)){
    f.castRodCondition=Math.max(0,c.condition?.rod??100);
    f.castReelCondition=Math.max(0,c.condition?.reel??100);
    f.rodDamage=scaledWear(f.rodDamage,wearRate);
    f.reelDamage=scaledWear(f.reelDamage,wearRate);
   }
   for(const item of landedFish(f)){
    item.pet=pet;
    if(pet)item.petLevel=companionLevel;
   }
  }
  if(summon)c.summonDay=summonDate(now);
  spendPetStamina(c,pet);
  c.condition??={};
  for(const type of wearTypes)c.condition[type]=remainingDurability(c.condition[type],scaledWear(1,wearRate));
  if(result.powerBread||result.luckyBread){
   const special=result.powerBread?'power':'luck',trips=buffTrips(c,special);
   if(trips>1)c.buffs[special]=trips-1;
   else delete c.buffs[special];
  }
  if(c.meal&&--c.meal.left<=0){
   const next=c.mealQueue?.[0];
   if(next){c.meal={id:next.id,left:next.left??20};if(--next.qty===0)c.mealQueue.shift()}
   else delete c.meal;
  }
  return result;
 }
 function treasureFactors(c){
  const jigFind=(c.jig==='poseidonShard'||c.jig==='rainbowJig')?1.5:1+(goods[c.jig]?.find||0)/100;
  const ambrosiaFind=c.slots.reduce((sum,id)=>sum+(goods[id]?.healthKind==='ambrosia'?goods[id].find:0),0);
  const guardianFind=1+(relic(c,'guardianRing')?.find||0)/100;
  const crystalFind=(1+(relic(c,'crystalTiara')?.find||0)/100)*(1+(relic(c,'crystalBrooch')?.find||0)/100)*(1+(relic(c,'queenMirror')?.find||0)/100);
  // Scale discovery once, before the usual item roll. Gems and fishing
  // passes have separate, non-treasure draws.
  const bootFind=c.boots==='soulBoots'?2.2:c.boots==='captainBoots'?2:c.boots==='snowBoots'?1.5:c.boots==='ignionBoots'?1.4:1;
  const wingFind=activeWing(c)==='wisdom'?1.5:1;
  const cursedRingFind=1+cursedRingStat(c,'find')/100;
  // The lighthouse rod and robot parts use only apparel and wings.
  // Include the complete Santa outfit once, before the usual discovery caps.
  const apparelFind=wingFind*bootFind*(hasSantaSet(c)?3:1);
  const kingdomFind=(hasPolarSeal(c)?2:1)*apparelFind*guardianFind*crystalFind*(1+ambrosiaFind/100)*(1+.5*copies(c,'keeperScale'))*(1+.5*uniqueRate(c,'whaleEye'))*(1+(goods[c.rod]?.find||0)*rodPerformance(c)/100)*(1+.15*copies(c,'bladeNecklace'))*(1+(goods[c.reel]?.find||0)*reelPerformance(c)/100)*cursedRingFind*(1+(relic(c,'pearlNecklace')?.find||0)/100);
  return {jigFind,wingFind,kingdomFind,cursedRingFind,bootFind,apparelFind};
 }
 // Calculate these before consuming the last meal/bread charge. The timed
 // trial freezes the same non-boss rates for its server-side replay.
 function encounterBonuses(c,luckyBread,master){
  const meal=c.meal?.left>0?c.meal.id:null;
  const mapMultiplier=1+.2*activeItem(c,'worldMap');
  const largeBonus=(master?50:0)+(luckyBread?50:0)+(meal==='flatfish'?20:0)+15*copies(c,'a0');
  const largeChance=Math.min(1,12*(100+largeBonus)/10000*mapMultiplier*((c.jig==='jLarge'||c.jig==='rainbowJig')?1.5:1)*spellstoneRate(c,12));
  const {jigFind,wingFind,kingdomFind,bootFind,apparelFind}=treasureFactors(c);
  const ringBonus=1+.2*copies(c,'a2');
  const findBonus=(meal==='herring'?1.2:1)*ringBonus;
  const treasure=kingdomFind*jigFind*(1+.5*activeItem(c,'ancientBook'))*(1+.5*copies(c,'metalNecklace'))*spellstoneRate(c,10);
  return {meal,largeChance,jigFind,wingFind,bootFind,apparelFind,ringBonus,findBonus,treasure,bonus:cappedTreasureBonus(treasure*findBonus)};
 }
 function sizeRushFish(item,[,hi,,heavy],scale,factor,minGrowth){
  item.cm=Math.max(Math.round(hi*scale*factor),Math.round(item.cm*minGrowth));
  item.kg=Math.max(Math.round(heavy*(item.cm/hi)**2.4*100)/100,Math.round(item.kg*minGrowth**2.4*100)/100);
  item.large=true;
  item.score=Math.round(item.kg*100)+item.cm*10;
 }
 function sizeMega(item,profile,scale,rand){
  const factor=3+2*rand();
  sizeRushFish(item,profile,scale,factor,1.5);
  item.mega=true;item.megaPower=5+(factor-3);
 }
 function sizeUltra(item,profile,scale,rand){
  const factor=5+2*rand();
  sizeRushFish(item,profile,scale,factor,2);
  item.ultra=true;item.megaPower=7+(factor-5);
 }
 function commonAccessory(loc,pick){
  const cuts=[.002,.0025,.003,.0034,.0038,.0042,.0046],i=cuts.findIndex(v=>pick<v);
  if(i>=0)return 'a'+i;
  const index=Math.floor((pick-.0046)/.0004);
  return keepsakes[index]?.[0]??eligibleHealthTreasures(loc)[index-keepsakes.length]??null;
 }
 // Keep the original odds for scrap and gear equippable below Lv.50.
 // Parts can have a catalog level but no equip requirement.
 function keepRate(id,keepChance,treasureRate){
  // Ambrosia's option is chosen after the shared reward draw.
  const key=id==='ambrosia'?'ambrosia30':id;
  const item=goods[key],treasure=newsItem(key);
  if(!treasure&&!rodMaterials.includes(key))return 1;
  const lowLevelGear=equipTypes.includes(item.type)&&item.level<50;
  return keepChance*(treasure&&item.type!=='scrap'&&!lowLevelGear?treasureRate:1);
 }
 const oceanCompassChance=gearRate(.0005);
 // The timed trial freezes discovery at entry and draws independently per verified fish.
 function rollOceanLoot(config,rand=Math.random){
  const loc='oceanLight',id=commonAccessory(loc,rand()/cappedTreasureBonus(config.find??1));
  return id&&rand()<gearRate(keepRate(id,.5*pointDropBonus(loc),pointTreasureRate(loc)))?[id]:[];
 }
 function rollEncounter(c,loc,pools,profiles,rand,master,megaRand,road=null,forcedBoss=null,arena=road?.raid?'blackRoad':loc,bungman=false,home=false){
  const lv=level(c),pool=pools[loc],witch=arena==='witchIsland';
  const strait=loc==='scylla',egghead=loc==='egghead',dreamIsland=loc==='dreamIsland',blackSea=loc==='blackSea',island=loc==='descendantsSea';
  const castle=loc==='crystalCastle',haunted=loc==='ghostIsland',crystal=loc==='crystalGate'||castle;
  const glacier=loc==='glacierRoad',kuwa=loc==='kuwaIsland',megaOnly=megaOnlyPoint(loc);
  const nasr=loc==='nasrSea',souls=loc==='lostSouls';
  if(nasr&&forcedBoss!=null&&forcedBoss!==pool[0])throw Error('빈 나스르의 부탁 보스를 확인해 주세요.');
  if(megaOnly&&forcedBoss!=null&&forcedBoss!==pool[0])throw Error((loc==='knightCanal'?'타락한 기사들의 쉼터':loc==='volcanoIsland'?'화산섬의 비밀':'과학자들의 섬')+' 보스를 확인해 주세요.');
  if(glacier&&forcedBoss&&!pool.slice(0,2).includes(forcedBoss))throw Error('빙하의 길 보스를 확인해 주세요.');
  const guardsReady=castle&&pool.slice(2).some(n=>c.seen[loc+'/'+n]);
  if(castle&&forcedBoss&&!pool.slice(0,2).includes(forcedBoss))throw Error('문지기 이름을 확인해 주세요.');
  const itemDropMultiplier=dreamIsland?2:1;
  // The orb used to discard half of all native awards. Removing that
  // check already doubles those rates. Global and island rolls bypass it.
  const nativeFactor=witch?1:2;
  // The orb preserves the native size and loot tables. The crossing uses its own.
  const rulesPoint=witch?loc:arena;
  const treasureRate=road?.raid?1:pointTreasureRate(rulesPoint);
  const special=specialtyBread(c),powerBread=special==='power'&&buffTrips(c,'power')>0,luckyBread=special==='luck'&&buffTrips(c,'luck')>0;
  const {meal,largeChance,jigFind,apparelFind,ringBonus,findBonus,treasure,bonus}=encounterBonuses(c,luckyBread,master);
  const saleRate=fishSaleRate(c,arena);
  const pendant=kuwa&&uniqueRate(c,'kuwaPendant')>0;
  const scale=rulesPoint==='mystery'?2.09:['lighthouse','sunkenGate','dreamIsland','blackSea','descendantsSea'].includes(rulesPoint)?2:1;
  function priceCatch(fish){
   if(fish.ghost){fish.price=0;fish.coinBonus=0;return fish;}
   if(pendant)fish.kuwaXp=2;
   if(fish.coinBag)fish.coinBagCoins=Math.round(1000*kuwaCoinRate(c,arena));
   const price=fish.coinBag?fish.coinBagCoins:fishPrice(fish,saleRate);
   fish.coinBonus=landingCoinBonus(c,price);
   fish.price=fish.coinBag?0:price*(bungman?2:1);
   return fish;
  }
  function rollFish(selectedBoss=null,second=false){
   // Glacier whales, Zahhak and bosses of Mega-only points fight solo.
   const eligible=(!(glacier||megaOnly||nasr)||!second)&&(!castle||(!second&&guardsReady));
   const boss=road?road.boss:!!selectedBoss||!home&&eligible&&rand()<bossChance(c,loc);
   // Choose the shoal first so journal discovery never skews the 50:50 split.
   const ghost=haunted&&!boss&&rand()<.5;
   const split=(pool.length+1)/2;
   const ordinary=road||haunted&&boss?null:pickSpecies(c,loc,
    haunted?(ghost?pool.slice(split):pool.slice(1,split)):pool.slice(island||kuwa||souls?0:(strait||castle||glacier)?2:1),rand);
   const name=road?road.name:selectedBoss??(boss?pool[(strait||castle||glacier)&&rand()<.5?1:0]:ordinary),[lo,hi,light,heavy]=profiles[name];
   const large=!!road||blackSea||dreamIsland||crystal||glacier||megaOnly||rand()<largeChance,trophy=!boss&&lv>=30&&rand()<.005;
   const pointLimit=pointLengthLimits[rulesPoint];
   const cap=pointLimit?1:Math.min(1,.40+lv*.021),low=strait?Math.max(101,lo):Math.min(lo,hi*cap*.85);
   const rawLength=trophy?hi*(.98+.08*rand()):boss?lo+(hi-lo)*rand():low+(hi*cap-low)*(large?.78+.22*rand():rand()**1.6);
   // Scale the whole species range so capped catches retain individual sizes.
   const sizeFactor=pointLimit&&!boss?Math.min(1,pointLimit/(hi*1.06)):1;
   const championEligible=boss || ((haunted || strait || egghead || blackSea || island || kuwa || loc==='kingdom' || loc==='lighthouse' || loc==='sunkenGate') && (large || trophy));
   const champion=nasr?!boss:!!road || dreamIsland || crystal || glacier || (!megaOnly && championEligible && rand()<.20);
   const giantBoss=!nasr && boss && (large || champion);
   let length=rawLength*sizeFactor;
   if(giantBoss){
    const mysteryMax=pointLimit?profiles[pools.mystery[0]][1]*2.09:0;
    const min=Math.max(hi*1.1,mysteryMax*.9),max=Math.max(hi*1.25,mysteryMax);
    length=min+(max-min)*rand();
   }
   if(champion||megaOnly)length*=1+rand()*.5;
   const cm=Math.max(1,Math.round(length*scale)),exp=Math.log(heavy/light)/Math.log(hi/lo);
   let kg=Math.max(.01,Math.round(light*(length/lo)**exp*scale**2.4*100)/100);

   const reflect=counterChance(home?'homecoming':arena,boss);
   return priceCatch({name,kg,cm,boss,large:large||trophy||champion,champion,trophy,giantBoss,
    ...(haunted?{ghost,rushPower:ghost?3:1}:{}),
    ...(glacier?{rushPower:!boss?1.4:name==='범고래'?1.6:1.5}:{}),
    ...(crystal?{rushPower:boss?1.5:1.25}:{}),
    ...(reflect?{counterChance:reflect}:{}),
    coinBag:strait&&boss,score:Math.round(kg*100)+cm*10});
  }
  const first=rollFish(forcedBoss);
  const {name,boss,coinBag}=first;
  const treasureBonus=treasure*(boss?1.25:1);
  const bossLootBonus=cappedTreasureBonus(treasureBonus*ringBonus);
  // The shared slot belongs to the first hook. Independent rolls use the
  // actual fish so a boss on either hook never boosts its ordinary partner.
  const keepChance=Math.min(1,.5*itemDropMultiplier*pointDropBonus(loc));
  const keep=(id,item=first)=>keepRate(id,nativeBossRate(loc,keepChance,item.boss),treasureRate);
  const factorFor=item=>nativeFactor*bossDropFactor(item.boss);
  const commonFactorFor=item=>factorFor(item)*bossCommonFactor(item.boss);
  const award=(item,id,chance,factor=factorFor(item))=>{
   const rate=goods[id]?.type==='part'?itemRate:gearRate;
   return rand()<rate(chance*keep(id,item),factor);
  };
  const awardCommon=(item,id,chance)=>award(item,id,chance,commonFactorFor(item));
  const lighthouseChance=cappedBossLootChance(.10*apparelFind);
  let override;
  if(coinBag)override=name==='스킬라'
   ?{ids:['ruby'],chance:cappedBossLootChance(.25*bossLootBonus),replace:true}
   :{ids:['staffUpper','staffLower'],chance:cappedBossLootChance(.5*bossLootBonus),replace:true};
  else if(loc==='lighthouse'&&boss)override={ids:['afterglowRod'],chance:lighthouseChance};
  else if(egghead&&boss)override={ids:['metalNecklace'],chance:cappedBossLootChance(.25*bossLootBonus)};
  let reward=road?.harbor||nasr?null:
   rollReward(rewardWeights(loc,treasureBonus,findBonus,jigFind,override),keep,
    factorFor(first),rand,bossCommonFactor(boss),override?.ids.length??0);
  if(reward==='ambrosia')reward='ambrosia'+(30+Math.floor(rand()*21));
  let part=null;
  if(egghead){
   const parts=Object.values(recipes).flat();
   // All six robot parts have the same retention and share one draw.
   if(award(first,parts[0],.012*apparelFind))part=parts[Math.floor(rand()*parts.length)];
  }
  let extraDrop=reward?part:null;
  reward??=part;
  const papaPass=!nasr&&rand()<itemRate(commonItemChance(loc,.12*itemDropMultiplier*pointDropBonus(loc),boss));
  const randomRodDamage=!road?.boss&&baseId(c.rod)!=='staffUpper'&&rand()<.05?10+Math.floor(rand()*21):0;
  let burstDuration=loc==='kingdom'?kingdomFish[name].burst+rand()*.7:(boss?4.1:2.6)+(boss?1.9:1.4)*rand();
  // Separate targets share pressure only after the existing support trigger.
  const guards=castle&&boss;
  const pairChance=doubleHitChance(c);
  const doubleHit=guards||(!witch&&!road&&!((glacier||megaOnly||nasr)&&boss)&&pairChance>0&&rand()<pairChance);
  if(glacier&&boss){
   sizeUltra(first,profiles[name],scale,megaRand);
   priceCatch(first);
   burstDuration=(name==='범고래'?10:14)+megaRand()*2;
   first.secondBurstDuration=3;
   first.megaPressure=1;
  }
  const {peak,...rush}=rushOutcome(c,name,first.kg,boss,rand,doubleHit&&!guards,first.rushPower);
  const devil=c.jig==='devilJig',firstStun=devil&&rand()<.10;
  let deferredOverload=firstStun&&rush.overload;
  if(firstStun&&!crystal){rush.overload=false;rush.needsDrag=false}
  const secondFish=guards?rollFish(pool[name===pool[0]?1:0],true):doubleHit?rollFish(null,true):null;
  if(loc==='lighthouse'&&secondFish?.boss&&award(secondFish,'afterglowRod',lighthouseChance))extraDrop='afterglowRod';
  if(['egghead','kingdom','lighthouse','sunkenGate','dreamIsland','blackSea','descendantsSea'].includes(loc))for(const item of [first,secondFish].filter(Boolean)){
   const drops=item.kingdomDrops=[];
   // Dream Island applies its point bonus to candidates before the final roll.
   const candidateBonus=cappedTreasureBonus(bonus*(dreamIsland?pointDropBonus(loc):1));
   if(loc==='dreamIsland'){
    // A guardian can award at most one of the two equally weighted relics.
    if(item.boss&&award(item,'keeperFang',cappedBossLootChance(.06*candidateBonus)))drops.push(rand()<.5?'keeperFang':'keeperScale');
    if(award(item,'deepSeaRod',Math.min(1,.0003*candidateBonus)))drops.push('deepSeaRod');
    if(award(item,'rainbowReel',Math.min(1,.0003*candidateBonus)))drops.push('rainbowReel');
   }else{
    if(awardCommon(item,'blackKnightRod',blackKnightDropChance*bonus))drops.push('blackKnightRod');
    if(awardCommon(item,'blackKnightReel',blackKnightDropChance*bonus))drops.push('blackKnightReel');
   }
   if(loc==='egghead')continue;
   if(awardCommon(item,'blackKnightSpearTip',Math.min(1,blackKnightDropChance*candidateBonus)))drops.push('blackKnightSpearTip');
   if(loc==='sunkenGate'&&item.boss){
    drops.push('whiteHorn');
    if(award(item,'whaleEye',cappedBossLootChance(.03*bonus)))drops.push('whaleEye');
    if(award(item,'rodScroll',cappedBossLootChance(.10*bonus)))drops.push('rodScroll');
   }
   drops.push(...rollGemDrops(loc,rand,commonFactorFor(item)));
   if(loc==='kingdom'&&item.boss){
    if(award(item,'secretScroll',cappedBossLootChance(.10*bonus)))drops.push('secretScroll');
    for(const id of ['bladeNecklace','ancientRoyalCrown']){
     if(award(item,id,cappedBossLootChance(.05*bonus)))drops.push(id);
    }
   }
  }
  // Save exclusive drops once. Landing and retries never reroll.
  for(const item of [first,secondFish]){
   if(!item)continue;
   ensureBossHorn(loc,item);
   // Independent draws bypass common treasure retention.
   if(arena==='knightCanal'){
    if(item.boss)(item.kingdomDrops??=[]).push('serpentLeather');
    else for(const gear of canalDrops){
     if(rand()<gear.dropChance*bonus)(item.kingdomDrops??=[]).push(rollCanalItem(gear.art,rand));
    }
   }
   if(kuwa&&rand()<gearRate(.0005*bonus))(item.kingdomDrops??=[]).push('kuwaTreasure');
   if(glacier&&item.boss)(item.kingdomDrops??=[]).push(...rollGlacierDrops(item,bonus,rand));
   // One independent roll on the catch ticket, unaffected by treasure boosts.
   if(loc==='scientistIsland'&&item.boss&&rand()<machineHeartChance)(item.kingdomDrops??=[]).push('machineHeart');
   if(haunted&&item.boss){
    const piece=rollCaptainGear(bonus,rand);
    if(piece)(item.kingdomDrops??=[]).push(piece);
   }
   if(castle){
    if(guards&&item===secondFish)continue;
    const piece=guards?rollCourtReward(bonus,rand,!home&&arena==='crystalCastle'):rollCastleDrop(item,bonus,rand,nativeFactor);
    if(piece){
     const drops=item.kingdomDrops??=[];
     drops.push(piece);
     const count=guards?1:materialCount(rand());
     for(let i=1;i<count;i++)drops.push(crystalFromRoll(rand()));
    }
   }else if(crystal&&item.boss){
    const piece=rollCrystalGear(bonus,rand);
    if(piece)(item.kingdomDrops??=[]).push(piece);
   }
   if(blackSea&&item.boss){
    // These relics bypass retention, so scale their independent chances here.
    // Fix the option in the stock key before saving the catch for any retry.
    const chance=gearRate(cappedBossLootChance(.05*bonus)*treasureRate,factorFor(item));
    for(const [kind,{min,max}] of Object.entries(blackSeaRelics)){
     if(rand()<chance)item.kingdomDrops.push(kind+(min+Math.floor(rand()*(max-min+1))));
    }
   }
  }
  // Fixed Mega bosses keep their grade on either hook. All other fish
  // retain their point's original Mega and Ultra intervals.
  const fixedMega=item=>item.boss&&(castle||haunted||item.name==='검은 해마');
  // Preserve the companion pattern seed before changing the measured catch.
  let originalMateSeed;
  function rollRushGrade(item){
   const draw=fixedMega(item)?0:megaRand();
   const mega=haunted?ghostMegaChance:megaChance;
   // Keep the ordinary Ultra interval and promote lower grades to Mega.
   const ultra=souls||megaOnly&&item.boss||draw>=mega&&draw<mega+(haunted?ghostUltraChance:ultraChance);
   if(ultra)sizeUltra(item,profiles[item.name],scale,megaRand);
   else if(road?.harbor===2||megaOnly||draw<mega)sizeMega(item,profiles[item.name],scale,megaRand);
   else return false;
   if(loc==='scientistIsland'&&arena===loc&&!home&&!road&&!item.boss&&pool.indexOf(item.name)>0){
    if(item===secondFish)originalMateSeed=(item.cm*65537+Math.round(item.kg*100))>>>0;
    item.cm=Math.round(item.cm*115/100);
    item.kg=Math.round(Math.round(item.kg*100)*120/100)/100;
    item.score=Math.round(item.kg*100)+item.cm*10;
    item.rushPower=item.ultra?1.15:1.2;
    item.endurance=1.2;
   }
   priceCatch(item);
   return true;
  }
  // Keep legacy draws in their original order. Pair profiles are finalized below.
  if(glacier){
   // Fixed champion/ultra ranks. Re-evaluate the same peak against a
   // progressively colder rod in combat, never snap on the cast itself.
   first.glacierPeak=peak;
   rush.overload=false;rush.needsDrag=false;deferredOverload=false;
  }else if((loc==='knightCanal'||nasr)&&boss){
   // Zahhak's profile already gives the full Ultra length (48–80 m).
   // Both fights use a fixed pull independent of the random body size.
   if(nasr){
    first.zahhak=true;first.ultra=true;first.large=true;first.giantBoss=true;
   }else{
    sizeUltra(first,profiles[name],scale,megaRand);
    first.serpent=true;
   }
   priceCatch(first);
   first.megaPower=5.8*1.35+2*.95;
   first.rushPower=3.456*1.1*(nasr?1.15:1);
   first.endurance=nasr?1.5:1.2;
   burstDuration=14;
   first.secondBurstDuration=7;
   rush.overload=false;rush.needsDrag=false;deferredOverload=false;
  }else if(!nasr&&rollRushGrade(first)){
   burstDuration=10+megaRand()*6;
   if(first.ultra)first.secondBurstDuration=3;
   Object.assign(rush,rushOutcome(c,name,Math.max(first.kg,600+megaRand()*400),boss,megaRand,doubleHit&&!guards,crystal?first.rushPower:1));
   // Gear limits change the pressure; landing is decided by the player's control.
   first.megaPressure=rush.overload?1.35:rush.needsDrag?1.15:1;
   rush.overload=false;rush.needsDrag=false;deferredOverload=false;
  }else if(crystal||nasr||road?.harbor){
   // Champion whales often outweigh a Lv.100 rod. As with megas, let the
   // player manage the extra pressure instead of snapping the line on entry.
   first.rushPower=(first.rushPower??1)*(rush.overload?1.35:rush.needsDrag?1.15:1);
   rush.overload=false;rush.needsDrag=false;deferredOverload=false;
  }
  if(secondFish&&(souls||castle||haunted||megaOnly||fixedMega(secondFish)))rollRushGrade(secondFish);
  if(guards){
   const pressure=rushOutcome(c,secondFish.name,secondFish.kg,true,megaRand,false,secondFish.rushPower);
   secondFish.megaPressure=pressure.overload?1.35:pressure.needsDrag?1.15:1;
   secondFish.burstDuration=10+megaRand()*6;
   secondFish.firstStun=devil&&rand()<.10;
  }
  // One mutually exclusive set drop per landed champion. Roll it once on
  // the server's ticket, preserving an existing common reward in the other slot.
  if(arena==='poseidonSea'&&road?.poseidon){
   const chance=Math.min(1/poseidonGear.length,poseidonGearChance*bonus);
   const pick=rand();
   const piece=poseidonGear.find((_,i)=>pick<(i+1)*chance);
   if(piece){extraDrop=reward;reward=piece}
  }
  if(!road?.raid&&cursedPoint(arena)){
   for(const item of [first,secondFish])if(item){
    const piece=rollCursedGear(arena,bonus,rand,loc,item.boss);
    if(piece)(item.kingdomDrops??=[]).push(piece);
   }
  }
  if(haunted)for(const item of [first,secondFish]){
   if(item?.ghost){
    item.gemPouch=ghostPouch(item.kg,rand);
    item.gemPouch.coins=Math.round(item.gemPouch.coins*kuwaCoinRate(c,arena));
   }
  }
  if(doubleHit&&!guards&&secondFish&&!road){
   // Deterministic companion draws from server-issued attributes, never consume loot RNG.
   let seed=originalMateSeed??((secondFish.cm*65537+Math.round(secondFish.kg*100))>>>0);
   for(const ch of secondFish.name)seed=Math.imul(seed^ch.codePointAt(0),16777619)>>>0;
   const rollMate=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const mate=secondFish,high=mate.mega||mate.ultra;
   mate.burstDuration=high?10+rollMate()*6:loc==='kingdom'?kingdomFish[mate.name].burst+rollMate()*.7:
    (mate.boss?4.1:2.6)+(mate.boss?1.9:1.4)*rollMate();
   if(mate.ultra)mate.secondBurstDuration=3;
   const shot=rushOutcome(c,mate.name,high?Math.max(mate.kg,600+rollMate()*400):mate.kg,
    mate.boss,rollMate,true,high&&!crystal?1:mate.rushPower);
   shot.peak/=hitStrengthMultiplier(true);
   const pressure=v=>v>rodLimit(c)*1.25?1.35:v>rodLimit(c)?1.15:1;
   if(high)mate.megaPressure=pressure(shot.peak);
   if(first.mega||first.ultra)first.megaPressure=pressure(rush.peak/hitStrengthMultiplier(true));
   if(glacier)mate.glacierPeak=shot.peak,first.glacierPeak=peak/hitStrengthMultiplier(true);
   else if(crystal||nasr){
    if(!high)mate.rushPower=(mate.rushPower??1)*pressure(shot.peak);
    if(!first.mega&&!first.ultra)first.rushPower=(crystal?(first.boss?1.5:1.25):1)*pressure(peak/hitStrengthMultiplier(true));
   }else{
    first.soloPeak=peak/hitStrengthMultiplier(true);
    mate.soloPeak=shot.peak;
    // The server's saveCatch rejects overloaded tickets. Grade-specific
    // pressure is handled separately and must not also snap the rod.
    const openingPeak=pairedFishShare*((first.mega||first.ultra?0:first.soloPeak)+(high?0:mate.soloPeak));
    const tooHeavy=openingPeak>rodLimit(c)*1.25;
    deferredOverload=!!firstStun&&tooHeavy;
    rush.overload=!firstStun&&tooHeavy;
    rush.needsDrag=!firstStun&&!tooHeavy&&openingPeak>rodLimit(c);
   }
  }
  const catchPair={...first,loc:arena,doubleHit,...(doubleHit?{secondFish}:{})};
  const extraWear=isStaff(c)?0:championWear(catchPair);
  return {...catchPair,devil,firstStun,deferredOverload,rodDamage:randomRodDamage+extraWear,reelDamage:extraWear,castRod:c.rod,castReel:c.reel,recoverWear:c.pants==='brownShorts',extraDrop,meal,burstDuration,...rush,powerBread,luckyBread,papaPass,bungman,...(road&&!road.poseidon&&!road.harbor?{sourceLoc:loc}:{}),hero:c.hero,drop:reward,announce:newsItem(reward),book:copies(c,'a6')};
 }
 function ensureBossHorn(loc,item){
  if(loc!=='sunkenGate'||!item.boss)return;
  const drops=item.kingdomDrops??=[];
  if(!drops.includes('whiteHorn'))drops.push('whiteHorn');
 }
 function catchXp(item){
  const base=item.ultra?10:item.mega?5:item.boss?3:item.champion?2:1;
  return item.kuwaXp===2?base*2:base;
 }
 function landedFish(f){return f.doubleHit?[f,f.secondFish||f]:[f]}
 function settleSmithHammer(s,stock,f){
  // Outstanding tickets can land out of order. Recheck the shared bag
  // and the number of prior landings, never repeat the random draw.
  const found=hasSmithHammer(stock),misses=smithHammerMisses(s);
  const drops=f.kingdomDrops??=[];
  if(found||drops.includes('smithHammer')||misses+1>=volcanoRules.hammerPity){
   delete s.smithHammerMisses;
   if(found)f.kingdomDrops=drops.filter(id=>id!=='smithHammer');
   else if(!drops.includes('smithHammer'))drops.push('smithHammer');
  }else s.smithHammerMisses=misses+1;
 }
 function land(s,f,random=Math.random){
  if(f.loc==='tradeHarbor'){
   if(f.harbor?.stage!==4||!(Date.now()-f.harbor.since>=1800)||!f.doubleHit||
      !harborQualified(f,1)||!harborQualified(f.secondFish,2))
    throw Error('선원 세 명과 로빈슨을 모두 이겨야 합니다.');
   f.harbor.stage=5;
   // The victory is durable even if the player leaves before talking to him.
   if(!canFinishJourney(current(s)))s.harborGiftPending=true;
   // Only the final settlement rolls the belt. A saved receipt never rerolls.
   if(random()<harborBeltChance){
    f.drop='robinsonBelt';f.announce=true;
    limitBossLoot(f,random);
   }
  }
  if((f.witchSource||f.loc)==='crystalCastle'&&(f.boss||f.secondFish?.boss)){
   if(!f.doubleHit||!f.boss||!f.secondFish?.boss||![f.name,f.secondFish.name].includes('라울')||
      ![f.name,f.secondFish.name].includes('뮤즈'))throw Error('문지기 두 명을 모두 잡아야 합니다.');
   if(f.loc==='crystalCastle')s.crystalCastleUnlocked=true;
  }
  normalizeAncientCatch(f);const c=s.crew[f.hero],stock=current(s);applyFightWear(s,f);const fish=landedFish(f),quantity=fish.length;
  // Only a landed server ticket counts. Journal entries and unlanded casts do not.
  if(f.loc==='nasrSea'&&f.zahhak===true&&f.boss===true&&f.ultra===true&&!f.doubleHit&&
     f.name==='심해의 폭군 자하크'&&!c.nasrQuest)c.nasrQuest='pending';
  const source=f.homeSource||f.loc;
  if(source==='lostSouls'&&f.angelRosary&&!c.soulQuest){
   c.soulQuest='pending';
   (f.kingdomDrops??=[]).push('angelRosary');
  }
  if(source==='volcanoIsland'){
   settleSmithHammer(s,stock,f);
   // Ignion is the only boss here. The rescue belongs to the crew and
   // survives gear changes, crafting away the scales and hero switches.
   if(f.boss)s.fireFairyRescued=true;
  }
  if(f.loc==='witchIsland'&&f.boss){
   if(f.witchEssence)stock.bag.soulEssence=(stock.bag.soulEssence||0)+f.witchEssence;
   if(f.witchFragment)stock.bag.witchFragment=(stock.bag.witchFragment||0)+f.witchFragment;
  }
  const beforeXp=c.xp;
  if(f.recoverWear){
   c.condition??={};
   for(const [type,id] of [['rod',f.castRod],['reel',f.castReel]]){
    if(f[type+'Destroyed'])continue;
    if(c[type]===id)c.condition[type]=Math.min(100,scaledWear((c.condition[type]??100)+quantity));
    else if(!id){
     c.starterCondition??={};
     c.starterCondition[type]=Math.min(100,scaledWear((c.starterCondition[type]??100)+quantity));
    }else if(stock.wornStock?.[id]?.length){
     const wear=stock.wornStock[id];
     wear[0]=Math.min(100,scaledWear(wear[0]+quantity));
     if(wear[0]===100)wear.shift();
    }
   }
  }
  for(const item of fish){
   // A cast saved before the guarantee can still be landed after deployment.
   ensureBossHorn(f.sourceLoc||f.loc,item);
   if(f.loc==='knightCanal'&&item.boss&&item.name==='거대 바다뱀'){
    const drops=item.kingdomDrops??=[];
    if(!drops.includes('serpentLeather'))drops.push('serpentLeather');
    s.canalUnlocked=true;
   }
   for(const id of item.kingdomDrops||[])if(id!=='angelRosary')stock.bag[id]=(stock.bag[id]||0)+1;
   stock.coins+=item.coinBonus||0;
   c.seen[source+'/'+item.name]=true;
   // A second fish counts too. A returning keeper in another location does not.
   if(f.loc==='dreamIsland'&&item.boss===true&&item.name===dreamKeeper)s.blackRoadUnlocked=true;
   if(f.loc==='crystalGate'&&item.boss===true&&item.name==='유리 고래')s.crystalGateUnlocked=true;
   c.count++;
   // Timed trials count the verified haul once at settlement.
   if(!timedTrial(f.loc)){
    const earned=catchXp(item)+fishingBookXp(c,f.book)*(item.kuwaXp===2?2:1);
    c.xp+=spellstoneCatchXp(c,earned,f.spellstoneXp);
   }
   if(item.gemPouch){
    stock.coins+=item.gemPouch.coins;
    for(const id of item.gemPouch.gems)stock.bag[id]=(stock.bag[id]||0)+1;
   }else if(item.coinBag)stock.coins+=item.coinBagCoins??1000;
   else stock.fish.push({name:item.name,kg:item.kg,cm:item.cm,price:item.price,...(item.champion?{champion:true,boss:item.boss}:item.boss?{boss:true}:{}),...(item.ultra?{ultra:true}:item.mega?{mega:true}:{}),...((f.witchSource||f.sourceLoc||f.loc)==='egghead'?{metal:true}:{})});
  }
  if(f.loc==='tradeHarbor'){
   c.xp+=spellstoneCatchXp(c,harborDuelXp.sailor+harborDuelXp.robinson,f.spellstoneXp);
   f.harbor.xp=c.xp-beforeXp;
  }
  // Credit the full settlement, including book and duel XP, once to the pet
  // that spent stamina, even if another character is now using the bag.
  grantPetXp(stock,f.pet,c.xp-beforeXp);
  if(['staffUpper','staffLower'].includes(f.drop)){
   const found=s.staffDiscoveries??={};
   if(found.staffUpper&&!found.staffLower)f.drop='staffLower';
   if(found.staffLower&&!found.staffUpper)f.drop='staffUpper';
   found[f.drop]=true;
  }
  if(f.extraDrop)stock.bag[f.extraDrop]=(stock.bag[f.extraDrop]||0)+1;
  if(f.papaPass)stock.papaPasses=(stock.papaPasses||0)+1;if(f.drop)stock.bag[f.drop]=(stock.bag[f.drop]||0)+1}
 return {spellstoneOptions,spellstoneSlots,spellstoneRange,spellstoneItem,rollSpellstone,spellstoneLevelBand,spellstoneDropChance,spellstoneBonus,stageSpellstoneReward,headTitle,earnedPointBadges,hasSantaSet,santaSetEffect,landingCoinBonus,autoSoulReady,soulGear,soulRules,soulSet,soulForm,soulSetEffect,isMaster,hasPolarSeal,canSummon,homeBosses,nasrBounty,hasNasrNecklace,queenMirror,rolledGear,canalItems,canalEffects,rollCanalItem,canalRecipe,canalCraftCost,reelingDragFactor,powerHookGrowth,hookRecoveryPerPoint,minimumWindPerPoint,counterChance,counterGuardCapPercent,counterSummary,blocksCounter,harborRaceSeconds,harborDuelXp,harborBeltChance,witchFragmentChance,machineHeartChance,harborQualified,canFinishJourney,ignionRecipe,ignionSet,ignionSetEffect,volcanoRules,hasSmithHammer,smithHammerMisses,obsidianRecipe,obsidianCraftCost,obsidianEffect,mobidonRecipe,mobidonCraftCost,mobidonEffect,isMobidonReel,witchBossSources,witchSet,witchOwned,witchRecipes,pointLevelLock,oceanCompassChance,rollOceanLoot,kuwaAccessories,spendKuwaJig,doubleHitChance,glacierAccessories,glacierMaterials,glacierRecipes,snowCount,rollGlacierDrops,crystalCraftCost,crystalRecipes,crystalMaterials,castleAccessories,castleGuardRanges,castleAccessoryKey,pets,petPrice,petFoodPrice,foodPurchaseLimit,foodPurchaseLimitMessage,foodHolding,foodPurchaseRoom,petState,readyPet,petLevel,petCapBonus,petProgress,grantPetXp,activePreset,pruneEquipmentPresets,crystalGateLock,crystalStats,crystalGear,crystalGearChance,rollCrystalGear,rollCastleDrop,encounterBonuses,speciesFactors,captainGear,captainSet,captainSetCount,normalizeClothing,hasSoulNecklace,hasShirt,economyLimits,cursedGear,cursedPoint,cursedRate,rollCursedGear,christopherRate,christopherRingChance,treasureFactors,dreamKeeper,hasDreamKeeperEntry,blackRoadLock,darkLoot,poseidonGear,poseidonGearChance,poseidonSet,poseidonSetCount,poseidonBlessing,rodMaterials,moonScaleCost,raidLoot,maxLevel,xpCurveVersion,savedLevel,upgradeExperience,legacyDisplayXp,wingLevel,wings,ownedWing,activeWing,canReselectWing,hasMasterTitle,monthlyTitlePlace,activeMonthlyTitle,baseId,labRate,labKey,labCost,labTargets,availablePart,forgeLevel,unforge,forgeBonus,forgeItemBonus,forgeEffectLimits,combatLimits,instantLandGrades,instantLandCap,afterglowBonuses,forgeRules,forgeTargets,grantItemKey,forgeStoneSellPrice,forgeStoneChance,blackSeaSet,blackSeaRelics,healthEquipment,healthPerPoint,hookMaxChancePerPoint,spentGrowth,tradeLocked,tradeLockMessage,marketCategory,requestCatalog,requestKey,requestStock,keeperConflict,healthTreasureConflict,canonicalAncient,normalizeAncient,soldInShop,salePrice,rodRecipe,rodForgeCost,fusionRecipe,fusionForgeCost,epicEquipment,rollEpic,knightForgeCost,kingdomRecipe,gemNames,gemBuyPrice,gemSellPrice,rollGemDrops,fishLoad,hitStrengthMultiplier,bungmanLocation,sizeMega,sizeUltra,rushGrade,megaChance,ultraChance,ghostMegaChance,ghostUltraChance,captainGearChance,rollCaptainGear,megaRush,accessoryEffect,breadEffects,isStaff,isElectric,tackleSets,buybackPercent,repairPercent,repairRows,repairCost,wearSnapshot,updateWornStock,championLength,championWear,applyFightWear,fishPrice,fishSaleRate,metalPrice,recipes,pointLengthLimits,lotteryTiers,xpForLevel,hookMaxBase,hookMaxGroups,powerHookMax,hookTier,bossChance,newsItem,canAnnounceItem,poolInventory,wearers,presetMatches,meals,mealCount,dailyTicketLimit,portTrade,powerHookCooldown,rodPerformance,reelPerformance,wearMultiplier,scaledWear,rodAfterglow,rodHookRatio,rodLimit,rushOutcome,heroes,goods,fresh,current,level,tackleStyle,tackleReady,tackleMessage,fishingLock,stats,equipped,command,roll,land,landedFish,catchXp,fishingBookXp,breads,events,breadIngredientMatches,breadDepositPlan,breadClaimPlan,breadCount,breadStock,fishBreadMade,fishBreadLimit,benefit,fightStats,papaPrice,remaining,spendStamina,buffTrips,specialtyBread}
})();

// Team BABA v3.3.5 · baba-game Edge Function
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const profiles = {
  '우럭':[24,65,.20,4.1], '광어':[36,105,.46,12.8], '참돔':[26,98,.30,12],
  '농어':[32,110,.32,13.5], '감성돔':[26,63,.32,4.8], '방어':[42,130,.75,26],
  '부시리':[48,155,1.05,42], '삼치':[42,120,.45,10.5], '대구':[36,115,.4,17],
  '민어':[38,120,.57,18.5], '참치':[55,205,3.1,145], '다금바리':[40,145,.8,42],
  '자바리':[38,115,.85,27], '붉바리':[26,60,.28,4.0], '능성어':[32,110,.49,22],
  '갈치':[65,155,.15,2.05], '문어':[30,105,.36,6.5], '갑오징어':[10,24,.09,1.05],
  '한치':[14,39,.08,.95], '쥐치':[15,33,.065,.72],
  '크라켄':[30,105,.36,6.5], '대왕뱀장어':[120,180,4,15], '대왕돌돔':[55,78,3.0,8.8], '대왕돗돔':[130,172,38,88]
};
const waters = {
  fishing:['대왕뱀장어','우럭','광어','참돔','쥐치','갑오징어','한치','문어'],
  rocks:['대왕돌돔','감성돔','농어','참돔','우럭','부시리','붉바리','능성어'],
  deep:['대왕돗돔','방어','부시리','삼치','대구','민어','참치','다금바리','자바리','붉바리','능성어','갈치']
};
waters.mystery=['크라켄', ...new Set(Object.values(waters).flatMap(pool=>pool.slice(1)))];
waters.windmill=["폭풍돛새치","날치","만새기","꼬치삼치","학공치","꽁치","전갱이","고등어","청어","정어리","멸치","숭어","샛줄멸","참돔","감성돔","돌돔","벵에돔","쥐치","말쥐치","우럭","광어","양태","성대","노래미","쏨뱅이","농어","방어","부시리","삼치","황다랑어"];
Object.assign(profiles,{"날치":[18,40,0.06,0.7],"만새기":[45,150,0.9,32],"꼬치삼치":[40,155,0.4,30],"학공치":[20,45,0.025,0.24],"꽁치":[20,40,0.04,0.22],"전갱이":[15,45,0.04,1.1],"고등어":[20,55,0.09,2],"청어":[16,40,0.04,0.7],"정어리":[12,28,0.016,0.18],"멸치":[8,16,0.006,0.035],"숭어":[25,80,0.18,5],"샛줄멸":[9,17,0.006,0.04],"돌돔":[25,70,0.32,6.5],"벵에돔":[20,60,0.17,4],"말쥐치":[17,45,0.09,1.5],"양태":[25,75,0.12,3],"성대":[20,55,0.08,1.8],"노래미":[16,45,0.07,1.4],"쏨뱅이":[16,40,0.08,1.3],"황다랑어":[55,190,3.2,115],"폭풍돛새치":[120,310,8,120]});

const straitFish={"황새치": [101, 390, 10, 420], "청새치": [101, 370, 9, 280], "흑새치": [101, 400, 14, 500], "대서양녹새치": [101, 390, 12, 470], "참다랑어": [101, 300, 19, 410], "눈다랑어": [101, 240, 17, 195], "날개다랑어": [101, 140, 16, 49], "이빨다랑어": [101, 220, 16, 126], "꼬치고기": [101, 185, 7, 47], "대왕꼬치고기": [101, 200, 8, 55], "날새기": [101, 192, 9, 69], "유럽붕장어": [101, 280, 3, 91], "대왕곰치": [101, 245, 4, 38], "대왕바리": [101, 265, 18, 330], "대서양골리앗바리": [101, 240, 17, 270], "대서양넙치": [101, 290, 11, 255], "청새리상어": [101, 320, 5, 165], "청상아리": [101, 330, 9, 252], "귀상어": [101, 310, 7, 178], "환도상어": [101, 415, 4, 190], "매가오리": [101, 265, 5, 99], "무명갈전갱이": [101, 170, 13, 76]};
Object.assign(profiles,straitFish,{스킬라:[220,330,180,250],글라우코스:[240,360,220,320]});
waters.scylla=["스킬라", "글라우코스", "광어", "농어", "방어", "부시리", "삼치", "대구", "민어", "참치", "다금바리", "자바리", "능성어", "갈치", "문어", "만새기", "꼬치삼치", "황다랑어", "황새치", "청새치", "흑새치", "대서양녹새치", "참다랑어", "눈다랑어", "날개다랑어", "이빨다랑어", "꼬치고기", "대왕꼬치고기", "날새기", "유럽붕장어", "대왕곰치", "대왕바리", "대서양골리앗바리", "대서양넙치", "청새리상어", "청상아리", "귀상어", "환도상어", "매가오리", "무명갈전갱이"];

// Robot Island catalogue. Sprite order is stable; the encounter pool places its boss first.
const eggheadSpecies = [
 ['고등어','무명갈전갱이'], ['날치','날새기'], ['참다랑어','참다랑어'], ['청새치','청새치'],
 ['돛새치','대서양녹새치'], ['꼬치고기','꼬치고기'], ['만새기','날새기'], ['동갈치','꼬치고기'],
 ['붉평치','대서양넙치'], ['무명갈전갱이','무명갈전갱이'], ['참돔','무명갈전갱이'], ['자바리','대왕바리'],
 ['넙치','대서양넙치'], ['복어','무명갈전갱이'], ['쏠배감펭','무명갈전갱이'], ['쏨뱅이','무명갈전갱이'],
 ['곰치','대왕곰치'], ['놀래기','날새기'], ['나비고기','매가오리'], ['제비활치','매가오리'],
 ['초롱아귀','대왕바리'], ['산갈치','유럽붕장어'], ['풍선장어','대왕곰치'], ['독사고기','꼬치고기'],
 ['샛비늘치','날새기'], ['세발치','꼬치고기'], ['실러캔스','대서양골리앗바리'], ['민태','날새기'],
 ['귀신고기','꼬치고기'], ['통구멍','무명갈전갱이'], ['귀상어','귀상어'], ['환도상어','환도상어'],
 ['톱가오리','매가오리'], ['쥐가오리','매가오리'], ['철갑상어','청상아리'], ['황새치','황새치'],
 ['개복치','대서양골리앗바리'], ['타폰','날새기'], ['고래상어','흑새치'], ['심연의 장갑상어','글라우코스']
];
const eggheadFishNames = eggheadSpecies.map(([name,reference], index) => {
 const metalName = index === eggheadSpecies.length - 1 ? name : '기계 ' + name;
 const ratio = 55 / 40;
 profiles[metalName] = profiles[reference].map((value, field) =>
  field < 2 ? Math.round(value * ratio) : Math.round(value * ratio * 100) / 100);
 return metalName;
});
waters.egghead = [eggheadFishNames[39], ...eggheadFishNames.slice(0,39)];

const kingdomFish = {};
const kingdomSchools = [
 [
  "성벽우럭:우럭 산호광어:광어 청기와참돔:참돔 비단감성돔:감성돔 황동쥐치:쥐치 문지기농어:농어 유리한치:한치 청등삼치:삼치 은촛대갈치:갈치 자수정갑오징어:갑오징어 해자민어:민어 호박붉바리:붉바리",
  2.88,
  2.2,
  6.0,
  1
 ],
 [
  "성배방어:방어 왕관혹돔:참돔 돌문자바리:자바리 청동능성어:능성어 유리비늘돗돔:대왕돗돔 청옥대구:대구 금띠부시리:부시리 성탑꼬치고기:꼬치고기 깃발날새기:날새기 보석문어:문어 월광넙치:대서양넙치 은갑갈치:갈치 수정민어:민어 금관농어:농어",
  2.42,
  2.8,
  5.2,
  1
 ],
 [
  "기사방어:방어 금갑참치:참치 청동철갑상어:청상아리 창날황새치:황새치 성루대왕곰치:대왕곰치 은방패가오리:매가오리 깃창흑새치:흑새치 왕실다금바리:다금바리",
  2.25,
  3.3,
  4.8,
  0.85
 ],
 [
  "백은귀상어:귀상어 청금환도상어:환도상어 용문골리앗바리:대서양골리앗바리 성문참다랑어:참다랑어 흑요석청새치:청새치 옥좌매가오리:매가오리",
  2.4,
  3.8,
  4.5,
  0.43
 ],
 [
  "근위대청상아리:청상아리 왕홀황새치:황새치 황금대왕바리:대왕바리 심연의흑새치:흑새치",
  2.64,
  4.2,
  4.2,
  0.26
 ],
 [
  "왕좌의_백철갑상어:글라우코스",
  1.985,
  4.8,
  4,
  1
 ]
];
for(const [group,power,burst,rest,weight] of kingdomSchools){
 for(const pair of group.split(' ')){
  const [label,base]=pair.split(':'),name=label.replaceAll('_',' ');
  const [lo,hi,light,heavy]=profiles[base];
  profiles[name]=[Math.round(lo*1.5),Math.round(hi*1.5),light*1.65,heavy*1.65];
  kingdomFish[name]={base,power,burst,rest,weight};
 }
}
waters.kingdom=['왕좌의 백철갑상어',...Object.keys(kingdomFish).filter(name=>name!=='왕좌의 백철갑상어')];

const lighthouseFish = {
 '등대지기 대왕곰치':'대왕곰치',
 '등불우럭':'우럭',
 '안개광어':'광어',
 '잿빛참돔':'참돔',
 '먹구름농어':'농어',
 '밤비늘감성돔':'감성돔',
 '파수꾼방어':'방어',
 '검은띠부시리':'부시리',
 '달그늘삼치':'삼치',
 '침선대구':'대구',
 '종소리민어':'민어',
 '밤눈다금바리':'다금바리',
 '균열자바리':'자바리',
 '잿불붉바리':'붉바리',
 '돌계단능성어':'능성어',
 '초승달갈치':'갈치',
 '먹물문어':'문어',
 '유령갑오징어':'갑오징어',
 '별무리한치':'한치',
 '등불황새치':'황새치',
 '파도창청새치':'청새치',
 '무월흑새치':'흑새치',
 '석탑녹새치':'대서양녹새치',
 '검은등참다랑어':'참다랑어',
 '밤눈눈다랑어':'눈다랑어',
 '달무리날개다랑어':'날개다랑어',
 '송곳니이빨다랑어':'이빨다랑어',
 '망루꼬치고기':'꼬치고기',
 '쇠사슬대왕꼬치고기':'대왕꼬치고기',
 '검푸른날새기':'날새기',
 '해무붕장어':'유럽붕장어',
 '수문대왕바리':'대왕바리',
 '해저골리앗바리':'대서양골리앗바리',
 '그림자넙치':'대서양넙치',
 '잿빛청새리상어':'청새리상어',
 '흑철청상아리':'청상아리',
 '망치귀상어':'귀상어',
 '낫날환도상어':'환도상어',
 '장막매가오리':'매가오리',
 '은등갈전갱이':'무명갈전갱이',
};
waters.lighthouse=Object.keys(lighthouseFish);
for(const [name,base] of Object.entries(lighthouseFish)) profiles[name]=profiles[base];

const gateSpecies=[["은갑청어", "청어"], ["푸른실까나리", "멸치"], ["자수정자리돔", "돌돔"], ["물결등고등어", "고등어"], ["은점정어리", "정어리"], ["검은돌망둑", "우럭"], ["금눈전갱이", "전갱이"], ["홍깃학공치", "학공치"], ["청회숭어", "숭어"], ["비단놀래기", "노래미"], ["은날개날치", "날치"], ["표범무늬쥐치", "쥐치"], ["동빛참돔", "참돔"], ["은침동갈치", "갈치"], ["홍가시쑤기미", "쏨뱅이"], ["화강암볼락", "우럭"], ["남빛바리", "능성어"], ["먹갑옷감성돔", "감성돔"], ["별점넙치", "대서양넙치"], ["자줏깃쏠배감펭", "쏨뱅이"], ["투구성대", "성대"], ["은리본갈치", "갈치"], ["성벽붕장어", "유럽붕장어"], ["대리석가오리", "매가오리"], ["자줏빛돌문어", "문어"], ["백묵갑오징어", "갑오징어"], ["회랑암초상어", "청상아리"], ["성문참다랑어", "참다랑어"], ["거울병어", "참돔"], ["낫지느러미꼬치고기", "대왕꼬치고기"], ["유령은상어", "청새리상어"], ["가시왕관초롱아귀", "대왕바리"], ["붉은볏산갈치", "갈치"], ["쪽빛늑대장어", "대왕곰치"], ["청동갑철갑상어", "청상아리"], ["흑요실러캔스", "다금바리"], ["자주망토대왕오징어", "문어"], ["은망치귀상어", "귀상어"], ["왕실쥐가오리", "매가오리"], ["고대검황새치", "황새치"], ["상아톱가오리", "청상아리"], ["황금문장대왕바리", "대서양골리앗바리"], ["은채찍환도상어", "환도상어"], ["창기병청새치", "청새치"], ["성문지기 백각일각고래", "대왕곰치"]];
waters.sunkenGate=[gateSpecies[44][0],...gateSpecies.slice(0,44).map(([name])=>name)];
for(const [name,reference] of gateSpecies)profiles[name]=profiles[reference];
profiles[waters.sunkenGate[0]]=[250,520,95,660];

const dreamSpecies = [
 ['안개돛가오리','매가오리'],
 ['성문철갑어','청상아리'],
 ['달갈기갈치','유럽붕장어'],
 ['청등산갈치','유럽붕장어'],
 ['먹구름복어','무명갈전갱이'],
 ['돌고리곰치','대왕곰치'],
 ['유리턱아귀','대왕바리'],
 ['붉은닻귀상어','귀상어'],
 ['등불초롱어','참다랑어'],
 ['폭풍부채새치','청새치'],
 ['흑요비늘돔','대서양골리앗바리'],
 ['나팔주둥이실고기','꼬치고기'],
 ['푸른창황새치','황새치'],
 ['파도뿔쥐치','무명갈전갱이'],
 ['노을볏쏨뱅이','대왕바리'],
 ['돌탑그루퍼','대서양골리앗바리'],
 ['보름달개복치','대왕바리'],
 ['검은깃날치','날새기'],
 ['백야톱가오리','매가오리'],
 ['장막해마','유럽붕장어'],
 ['은사슬꼬치고기','대왕꼬치고기'],
 ['번개무늬전기가오리','매가오리'],
 ['용골고등어','날개다랑어'],
 ['종소리민어','대왕바리'],
 ['산호관쏠배감펭','대왕바리'],
 ['금환눈다랑어','눈다랑어'],
 ['난파선넙치','대서양넙치'],
 ['빙하송곳니늑대고기','대왕곰치'],
 ['별무리철갑상어','청상아리'],
 ['몽환섬지기','성문지기 백각일각고래']
];
waters.dreamIsland=[dreamSpecies.at(-1)[0],...dreamSpecies.slice(0,-1).map(([name])=>name)];
for(const [name,reference] of dreamSpecies)profiles[name]=profiles[reference];
// Its long, slender body can be landed with late-game gear. Champion rushes can still overload it.
profiles['몽환섬지기']=[250,520,35,175];

// Keep the original water with each name. Several species inhabit more than
// one point, whose art and treasure tables differ even for the same fish.
const blackRoadSchools = {
 fishing:['우럭','광어','문어'],
 rocks:['감성돔','농어','능성어'],
 deep:['방어','다금바리','대구'],
 mystery:['참치','부시리'],
 windmill:['만새기','꼬치삼치','황다랑어'],
 scylla:['흑새치','참다랑어','청상아리','대왕곰치','귀상어'],
 egghead:['기계 실러캔스','기계 철갑상어','기계 고래상어','기계 초롱아귀'],
 kingdom:['청동철갑상어','왕실다금바리','왕홀황새치','근위대청상아리'],
 lighthouse:['밤눈다금바리','등불황새치','장막매가오리','무월흑새치'],
 sunkenGate:['흑요실러캔스','은채찍환도상어','왕실쥐가오리','고대검황새치'],
 dreamIsland:['붉은닻귀상어','폭풍부채새치','장막해마','빙하송곳니늑대고기','별무리철갑상어']
};
const blackRoadSources={};
const blackRoadBosses=[];
for(const [point,school] of Object.entries(blackRoadSchools)){
 const bosses=waters[point].slice(0,point==='scylla'?2:1);
 blackRoadBosses.push(...bosses);
 for(const name of [...bosses,...school])blackRoadSources[name]=point;
}
waters.blackRoad=[...blackRoadBosses,...Object.values(blackRoadSchools).flat()];

// Keep sprite order stable. Length and weight ranges are before the deep-water
// size multiplier. The encounter pool, unlike the sprite list, is boss-first.
const blackSeaSpecies=[
 ['은못전갱이','무명갈전갱이',88,152,8,42],
 ['칼등고등어','고등어',97,175,10,55],
 ['그믐청어','청어',85,144,7,34],
 ['흑깃날치','날치',96,178,6,38],
 ['쐐기학공치','학공치',132,230,5,27],
 ['쇠비늘감성돔','감성돔',102,184,15,79],
 ['철투구우럭','우럭',108,191,16,90],
 ['핏빛관쏨뱅이','쏨뱅이',84,165,11,63],
 ['까마귀성대','성대',97,174,9,47],
 ['뿔방패쥐치','쥐치',86,157,9,52],
 ['사슬갑놀래기','노래미',108,202,9,60],
 ['가시철구복어','무명갈전갱이',92,164,13,77],
 ['붉은띠연어','농어',118,216,14,88],
 ['흑요송어','농어',104,194,12,74],
 ['금테비단잉어','참돔',116,212,18,104],
 ['무쇠턱대구','대구',126,225,16,95],
 ['밤장막넙치','대서양넙치',143,267,19,133],
 ['월식개복치','대왕바리',141,245,32,186],
 ['긴수염메기','대구',136,290,13,125],
 ['철가면아귀','대왕바리',115,201,21,112],
 ['비늘갑농어','농어',120,218,14,86],
 ['녹슨닻그루퍼','대서양골리앗바리',130,232,23,149],
 ['검붉은대왕바리','대왕바리',153,275,28,186],
 ['갈고리이빨꼬치고기','대왕꼬치고기',132,242,11,61],
 ['칠흑가물치','꼬치고기',122,218,15,83],
 ['먹구름곰치','대왕곰치',153,312,10,84],
 ['사슬꼬리붕장어','유럽붕장어',160,350,8,76],
 ['은날갑갈치','갈치',182,390,6,51],
 ['심야산갈치','유럽붕장어',222,452,13,99],
 ['적안용고기','대왕곰치',170,332,19,147],
 ['초승달방어','방어',123,225,16,92],
 ['철갑이빨다랑어','이빨다랑어',138,247,19,106],
 ['흑창참다랑어','참다랑어',147,274,28,172],
 ['파도검황새치','황새치',160,374,14,151],
 ['군기돛새치','청새치',162,385,12,135],
 ['먹빛매가오리','매가오리',138,288,12,107],
 ['장막쥐가오리','매가오리',164,346,17,158],
 ['번개갑전기가오리','매가오리',125,228,15,99],
 ['흑검톱가오리','매가오리',154,314,12,113],
 ['철벽철갑상어','청상아리',146,288,18,130],
 ['가시지느러미청새리상어','청새리상어',151,328,12,131],
 ['쇠망치귀상어','귀상어',142,318,14,149],
 ['흑월환도상어','환도상어',171,421,9,143],
 ['심연청상아리','청상아리',154,345,17,172],
 ['붉은눈고래상어','흑새치',182,392,23,207],
 ['검은 해마','장막해마',258,522,36,174]
];
for(const [name,,...range] of blackSeaSpecies)profiles[name]=range;
waters.blackSea=[blackSeaSpecies.at(-1)[0],...blackSeaSpecies.slice(0,-1).map(([name])=>name)];

// Descendants’ Island has no reserved boss entry. Keep all 100 in the order
// of their sprites. Profiles are cm and kg before the island's size multiplier.
const descendantsSpecies=[
 ['해바라기나비고기',24,58,.32,3.8],
 ['초승달나비고기',23,54,.27,3.1],
 ['구름나비고기',30,64,.48,4.2],
 ['금실깃대돔',35,79,.64,6.8],
 ['비단천사고기',41,96,1.12,11.5],
 ['남옥양쥐돔',45,104,1.25,13],
 ['산호왕관쥐치',49,112,1.56,15.8],
 ['파란뿔쥐치',45,108,1.28,14.4],
 ['연꽃제비활치',54,121,2.9,24],
 ['금빛반달돔',46,110,2.14,20],
 ['바다유리흰동가리',18,43,.11,1.25],
 ['살구흰동가리',21,46,.14,1.33],
 ['보랏빛자리돔',28,65,.42,4.2],
 ['햇살줄돔',33,74,.81,7.24],
 ['진주담셀',25,56,.28,2.94],
 ['별모래놀래기',45,116,1.2,13],
 ['비취혹돔',90,186,13,84],
 ['파랑앵무고기',63,142,5.4,39],
 ['무지개세줄놀래기',61,133,3.12,26],
 ['동백꽃용치놀래기',48,102,1.39,10.2],
 ['아침놀전갱이',54,125,2.15,21],
 ['물방울전갱이',63,139,3.52,28],
 ['노랑리본방어',112,236,14,98],
 ['금꼬리부시리',126,256,16,115],
 ['라임빛잿방어',101,215,12,85],
 ['은실고등어',57,132,1.92,20],
 ['물결무늬삼치',104,228,8.6,63],
 ['진주눈정어리',28,69,.27,3.6],
 ['바람깃날치',43,105,.74,9.3],
 ['비취날개날치',48,121,1.13,13.6],
 ['노을빛참돔',78,168,9,61],
 ['흰돛감성돔',70,153,7.8,52],
 ['산호벤자리',62,144,5,38],
 ['황토성돌돔',88,177,13,81],
 ['파도꽃벵에돔',63,140,5.9,41],
 ['달무리옥돔',50,124,2.05,22],
 ['청금석옥두어',55,129,2.6,24],
 ['유리점돗돔',128,280,29,161],
 ['장미꽃금눈돔',59,136,4,33],
 ['별사탕청돔',53,111,2.2,18],
 ['청록점그루퍼',121,267,25,159],
 ['복숭아바리',86,188,10,68],
 ['바위꽃다금바리',124,271,26,162],
 ['청동종능성어',98,218,15,103],
 ['망루붉바리',77,169,9,68],
 ['빛무늬자바리',107,227,17,117],
 ['왕관농어',106,231,12,92],
 ['잔물결민어',96,216,10.3,86],
 ['금수염촉수',44,106,1.05,12],
 ['바닷바람숭어',67,159,4.34,39],
 ['연분홍쏨뱅이',43,102,1.8,19],
 ['유리날개성대',54,118,2.1,20],
 ['꽃불쏠배감펭',46,109,2.45,21],
 ['바다공작양태',83,193,4.2,44],
 ['금구슬가시복',56,126,4.9,41],
 ['청자거북복',45,108,2.18,24],
 ['해바라기복어',58,139,4.7,53],
 ['별빛넙치',131,279,22,141],
 ['모래꽃가자미',65,147,4.2,37],
 ['물방울개복치',134,238,37,169],
 ['수국곰치',116,267,5,51],
 ['꿀무늬곰치',139,318,8.2,77],
 ['초록리본장어',113,290,2.3,28],
 ['은사다리붕장어',151,349,7.2,71],
 ['옥빛산갈치',228,486,16,115],
 ['금바늘학공치',70,171,1.3,15],
 ['긴나팔주둥이',94,220,2.4,25],
 ['산들바람꼬치고기',110,258,8,76],
 ['은빛쐐기갈치',166,361,6.2,47],
 ['황금솔방울실고기',65,156,.61,7.1],
 ['푸른종만새기',98,220,10,82],
 ['금갈기만새기',109,234,13.2,95],
 ['산호등가다랑어',83,183,8,61],
 ['황금지느러미다랑어',117,245,18,120],
 ['별눈참다랑어',143,286,30,168],
 ['옥색날개다랑어',105,213,15,94],
 ['천문대돛새치',144,346,12,121],
 ['아침별청새치',158,372,15,138],
 ['왕국문장황새치',157,380,16,151],
 ['구름꼬리흑새치',168,399,17,157],
 ['금모래노랑가오리',95,219,6.7,55],
 ['진주등매가오리',127,286,12,99],
 ['돛구름쥐가오리',162,368,19,154],
 ['옥빛톱가오리',154,337,13,116],
 ['하늘점전기가오리',105,241,9.3,82],
 ['별무늬수염상어',127,269,14,102],
 ['백사장레몬상어',145,318,14.1,126],
 ['은월귀상어',153,348,15.8,145],
 ['리본환도상어',185,430,12,134],
 ['구름섬고래상어',194,432,28,178],
 ['분홍산호해마',22,59,.19,2.1],
 ['바다풀잎해룡',39,106,.32,4.8],
 ['별빛수정새우',19,49,.09,1.17],
 ['해바라기닭새우',49,113,1.86,17],
 ['황금조개꽃게',43,107,1.63,15],
 ['청금석소라게',28,74,.84,10],
 ['보석무늬갑오징어',47,114,3,31],
 ['유리등한치',52,137,1.48,23],
 ['쪽빛고리문어',102,278,8.4,109],
 ['왕국나선앵무조개',56,145,6.8,67]
];
for(const [name,...range] of descendantsSpecies)profiles[name]=range;
waters.descendantsSea=descendantsSpecies.map(([name])=>name);

// BEGIN DARK SEA RULES
// Stable journal order. Centimetres and rush power are independent: the
// smallest moonlit shoals can still charge as fast as the larger predators.
const darkSpecies = [
  // Deep-bodied, saw-toothed piranhas
  ['핏줄피라냐',       16,34,3.38,'#ff505b',0],
  ['별가루피라냐',     14,28,3.12,'#6fc9ff',1],
  ['초승달피라냐',     19,39,3.56,'#c6b3ff',2],
  ['은갈기피라냐',     18,42,3.04,'#96ebed',3],
  ['천둥피라냐',       24,47,3.91,'#ffb02e',4],
  ['청동눈피라냐',     21,40,2.96,'#dd9356',5],
  ['청띠피라냐',       16,31,3.24,'#359fff',6],
  ['보랏빛소용돌이피라냐',22,44,3.68,'#b576ff',7],
  ['밤호랑이피라냐',   23,49,3.86,'#ff8831',8],
  ['흑진주피라냐',     18,36,3.32,'#93a9ce',9],

  // Long, narrow jaws and a scythe-shaped tail
  ['서리줄송곳니',     20,42,3.66,'#79e1ff',0],
  ['불씨송곳니',       17,35,3.41,'#ff7240',1],
  ['달낫송곳니',       28,55,3.78,'#f3df8a',2],
  ['섬광송곳니',       24,46,3.95,'#88ffdc',3],
  ['벼락송곳니',       22,51,3.99,'#d6f855',4],
  ['비취눈송곳니',     18,38,3.27,'#4fe5a7',5],
  ['자줏빛띠송곳니',   23,48,3.58,'#fd6bb7',6],
  ['회오리송곳니',     20,45,3.45,'#998aff',7],
  ['흑표송곳니',       27,53,3.74,'#c5a264',8],
  ['유리송곳니',       17,32,3.53,'#d4eeff',9],

  // Tall, armoured hatchetfish
  ['붉은금도끼어',     16,31,2.97,'#fa634d',0],
  ['황금점도끼어',     15,29,2.83,'#ffca52',1],
  ['월식도끼어',       20,39,3.47,'#9693ff',2],
  ['백금날도끼어',     22,41,3.33,'#f0f3cc',3],
  ['균열도끼어',       23,43,3.67,'#ff9857',4],
  ['핏눈도끼어',       18,35,3.51,'#ef3e78',5],
  ['검은띠도끼어',     21,40,3.16,'#50cedf',6],
  ['심연도끼어',       25,48,3.72,'#836aff',7],
  ['줄범도끼어',       19,37,3.28,'#ffaf4f',8],
  ['금강비늘도끼어',   26,50,3.61,'#6ee3c3',9],

  // Bioluminescent hunters
  ['푸른불등롱어',     15,32,3.26,'#54a9ff',0],
  ['반딧불등롱어',     14,27,2.91,'#c7ff6b',1],
  ['그믐등롱어',       18,39,3.39,'#be8aff',2],
  ['도깨비불등롱어',   19,41,3.62,'#44f2d8',3],
  ['뇌광등롱어',       23,48,3.88,'#ffe153',4],
  ['홍옥눈등롱어',     17,36,3.34,'#ff506e',5],
  ['녹띠등롱어',       18,40,3.19,'#43e8a8',6],
  ['안개등롱어',       21,42,3.41,'#c3cfff',7],
  ['잿불등롱어',       24,47,3.69,'#ff7e52',8],
  ['은하등롱어',       22,45,3.55,'#83dfff',9],

  // Long pectoral fins for breaking the surface
  ['칼금날개치',       24,49,3.64,'#9cb6ff',0],
  ['유성날개치',       17,38,3.72,'#ffc767',1],
  ['반달날개치',       21,43,3.53,'#cedeef',2],
  ['은화살날개치',     27,54,3.87,'#86f1f6',3],
  ['번갯불날개치',     23,46,3.97,'#f4ff6d',4],
  ['공작눈날개치',     19,41,3.45,'#4ec8ff',5],
  ['산호띠날개치',     20,44,3.51,'#ff6c93',6],
  ['폭풍날개치',       29,57,3.93,'#b2a1ff',7],
  ['검은범날개치',     25,52,3.81,'#f6a43e',8],
  ['보름달날개치',     32,60,4.00,'#fdf1aa',9]
].map(([name,minCm,maxCm,power,color,pattern])=>({name,minCm,maxCm,power,color,pattern}));
// Both the browser and the authenticated game server use this fixed-step
// simulation. One run is one cast. Only controls are submitted for replay.
waters.darkSea=darkSpecies.map(row=>row.name);
for(const {name,minCm,maxCm} of darkSpecies){
 profiles[name]=[minCm,maxCm,Math.max(.04,minCm**3*.000016),maxCm**3*.000022];
}
// Keep every previously issued Dark Sea and Cup ticket on its original
// species, clock and RNG stream. Other timed points supply their own course.
function createFishingTrial({duration=120,drawIndex,course}={}){
 const species=course?.species??darkSpecies,loc=course?.location??'darkSea';
 // Ticket v2 saves six catches. Rules 3 added grades and stronger rushes,
 // 4 added the keeper pair, 5 the brooch stun and 6 the shared pet MAX bonus.
 // Rules 7 include pet bonuses within the normal MAX ceiling.
 // Rules 9 freeze the companion level for deterministic MAX rolls.
 // Rules 10 freeze rod durability before the casting cost. Older tickets retain full power.
 // Rules 11 add Ultra and grade-based MAX ceilings. Older rolls keep their original draw order.
 // Rules 12 raise only the MAX ceiling for an active pet.
 // Rules 13 use grade-specific MAX odds and Christopher's ring stun.
 // Rules 14 lower Mega and Ultra base MAX chances. Replay older tickets at their issued rates.
 // Rules 15 enable witch gear stats and the once-per-fight tension reset.
 // Rules 16 soften stacked reeling bonuses and cap the drag reduction from reeling.
 // Rules 17 snapshot reel condition and wear reduction. Earlier tickets have
 // no reel condition and use full reel performance throughout the run.
 // Rules 18 trigger soul absorption from the fight state instead of bit 3.
 // Rules 19 apply grade-specific instant landing limits to new fights.
 // Rules 20 triple Mega and Ultra rates. Keep the old intervals for issued tickets.
 // Rules 21 increase Mega instant landing only. Earlier tickets retain
 // their own equipment rates and caps, without consuming extra draws.
 // Rule 23 applies only to newly issued Dark Sea solo trials.
 const rules=drawIndex?21:course?22:23,rushMultiplier=course?.rushMultiplier??1.5;
 const grades=course?.grades??{mega:RPG.megaChance*2.5,champion:.30,ultra:RPG.ultraChance*2.5};
 const previousGrades=course?.previousGrades??{mega:.05,champion:.30,ultra:.0125};
 const rate=20, ticks=rate*duration, target=course?.target??6, cooldown=8*rate, legacyCooldown=110;
 function random(g){
  g.seed=(Math.imul(1664525,g.seed)+1013904223)>>>0;
  return g.seed/4294967296;
 }
 // At 20 ticks per second, higher grades cut the time to the next
 // attack by 0.15s per grade and keep pulling for another 0.20s.
 function scheduleRush(g,first){
  if(!first&&g.kit?.canal)g.kit.canal.firstRush=0;
  if(g.config.rules>=3){
   const grade=g.fish.ultra?3:g.fish.mega?2:g.fish.champion?1:0;
   g.rush=g.t+(first?28:34)+Math.floor(random(g)*(first?15:20))-3*grade;
   g.until=g.rush+24+Math.floor(random(g)*6)+4*grade;
  }else{
   g.rush=g.t+(first?45:49)+Math.floor(random(g)*(first?21:27));
   g.until=g.rush+(first?21:20)+Math.floor(random(g)*(first?6:7));
  }
 }
 function spawn(g){
  const r=()=>random(g),cfg=g.config;
  const force=cfg.rules>=3?rushMultiplier:1;
  if(cfg.v===1){
   // The original random stream is part of every outstanding v1 ticket.
   const index=darkSpeciesIndex(g,r),fish=darkSpecies[index];
   const cm=fish.minCm+Math.floor((fish.maxCm-fish.minCm+1)*Math.pow(r(),cfg.lucky?.76:1.25));
   const kg=Math.max(.04,Math.round(cm**3*(.000014+r()*.000009)*100)/100);
   const price=RPG.fishPrice({kg},cfg.price);
   g.fish={name:fish.name,kg,cm,score:Math.round(kg*100)+cm*10,price,
    coinBonus:Math.floor(price*.05*cfg.metal)+(cfg.shorts?Math.floor(price/10):0)};
   g.index=index;
  }else{
   const {index,fish}=rollDarkFish(g,r);
   g.index=index;g.fish=fish;
   // From rule 22 only the timed points carry HP and periodic recovery clocks.
   // Keep combat-only effects local to each fish and replay old tickets unchanged.
   const prior=cfg.rules>=22&&!cfg.cupRules&&!drawIndex&&g.wave>0?g.kit:null;
   g.maxHealth=cfg.maxHealth;
   g.health=prior?Math.min(g.maxHealth,Math.max(0,g.health)):g.maxHealth;
   g.kit=RPG.healthEquipment(cfg.angler);
   if(prior){
    for(const key of ['elapsed','next10','next15'])
     if(key in prior)g.kit[key]=prior[key];
   }
   const c=cfg.angler;
   if(RPG.isMobidonReel(c))
    g.kit.heartbeat={dragTicks:0,armedAt:null,turns:0,boosted:false};
   if(RPG.hasSoulNecklace(c))g.soul={attempts:2,boost:false,readyAt:0,...(cfg.rules>=18?{results:[]}:{})};
   const pairChance=RPG.doubleHitChance(c);
   if(pairChance>0&&r()<pairChance){
    fish.doubleHit=true;
    fish.secondFish=rollDarkFish(g,r).fish;
   }
   // Count each fight once, including losses. Replay uses only the issued seed and controls.
   if(cfg.championWear)g.championWear=(g.championWear||0)+RPG.championWear(fish);
   // Health and discovery are already frozen on the ticket. Rebuild the
   // other two wing bonuses with the rules in force when it was issued.
   const encounter={...cfg.context,...fish,legacyWingRates:cfg.rules<8,
    legacyInstantLand:!(cfg.rules>=19),legacyMegaInstant:!(cfg.rules>=21),legacyReeling:!(cfg.rules>=16)};
   g.fight=RPG.fightStats(c,encounter);
   g.afterMiss=RPG.fightStats(c,encounter,true).reelMiss;
   const wind=RPG.stats(c,encounter).wind;
   // Use the effective finish ratio so the necklace cannot bypass the curve.
   if(cfg.rules>=16&&g.fight.predatorFinish>1)
    g.fight.predatorFinish=RPG.stats(c,encounter,30).wind/wind;
   // Keep the timed sea's distance scale while retaining the equipment
   // multipliers, including the predator necklace's finishing boost.
   // Only tickets issued under rules 5 must replay their original pet effects.
   const legacyPet=cfg.rules===5?c.tripPet:null;
   if(legacyPet==='kkul')g.kit.heal10+=5;
   g.rushLine=legacyPet==='pair'?.85:1;
   g.fight.line*=g.rushLine;
   const reelFactor=legacyPet==='daol'?1.1:1;
   g.fight.reel*=reelFactor;
   g.speed=4.35*g.fight.predatorWind*reelFactor+1.55*wind*g.fight.reel;
   g.limit=cfg.limit;
   const rush=RPG.rushOutcome(c,fish.name,fish.kg,false,r,!!fish.doubleHit,force);
   g.rushPower=rush.peak;g.overload=rush.overload;g.needsDrag=rush.needsDrag;
   g.energy=100;g.strength=RPG.hitStrengthMultiplier(fish.doubleHit);
   g.blockUntil=g.afterRush=g.nextTurn=0;
   g.reelMiss=g.held=false;
   g.critical=null;
  }
  g.power=species[g.index].power*(g.strength??1)*force;
  if(g.fish.ultra)g.power*=1.10;
  if(course)course.prepareFight(g,species[g.index],r);
  else g.initial=g.distance=(cfg.rules>=3?65:45)+Math.round(8*r()+g.fish.cm*.15);
  g.tension=18;
  g.arrived=g.t;
  scheduleRush(g,true);
  g.reset=false;
  if(cfg.rules>=15){g.rewindUsed=false;g.rewindUntil=0}
  g.hitUntil=0;
  g.wait=0;
  g.wave++;
 }
 function create(config){
  if((course||config.context?.loc)&&config.context?.loc!==loc)throw Error('INVALID_DARK_INPUT');
  if(course&&(config.v!==2||!Number.isInteger(config.rules)||config.rules<14))throw Error('INVALID_DARK_INPUT');
  // Outstanding tickets used the v8 curve. Keep their original level on
  // replay without modifying the issued ticket or the player's profile.
  if(config.v===2&&config.angler.trialXpVersion==null)
   config={...config,angler:{...config.angler,trialXpVersion:8}};
  // An outstanding ticket may still store the captain's hat in either top
  // slot. Replay a migrated copy without changing the issued snapshot.
  if(config.v===2&&('shirt2' in config.angler||config.angler.shirt==='captainHat')){
   config={...config,angler:{...config.angler}};
   RPG.normalizeClothing(config.angler);
  }
  // Before rules 15 the same IDs denoted cosmetic clothing. Preserve the
  // original loadout (including the ordinary shirt limit) for old replays.
  if(config.v===2&&!(config.rules>=15)&&(config.angler.hat==='witchHat'||config.angler.shirt==='witchCloak')){
   config={...config,angler:{...config.angler,legacyWitch:true}};
  }
  const g={config,t:0,seed:config.seed,wave:0,caught:[],missed:0,charge:0,mode:0,flash:null};
  if(config.v===2)g.glow=0;
  spawn(g);
  return g;
 }
 function rewardConfig(c,config,bonuses){
  const {largeChance,bonus}=RPG.encounterBonuses(c,bonuses.luckyBread,bonuses.master);
  const {unseenWeight,unseenMultiplier}=RPG.speciesFactors(c);
  config.largeChance=largeChance;
  config.find=config.cursedFind=bonus;
  config.recoverWear=c.pants==='brownShorts';
  if(unseenWeight>1||unseenMultiplier>1){
   config.unseenWeight=unseenWeight;
   config.discovery=unseenMultiplier;
   config.unseen=species.flatMap(({name},i)=>c.seen?.[loc+'/'+name]?[]:[i]);
  }
 }
 function darkSpeciesIndex(g,r){
  if(drawIndex)return drawIndex(g,r);
  const cfg=g.config;
  if(cfg.unseen){
   // Only the journal at launch and fish landed during this run count.
   // Weight the unrecorded pool before applying direct discovery boosts.
   const known=[],unseen=[];
   for(let i=0;i<species.length;i++){
    if(i===g.index)continue;
    const newFish=cfg.unseen.includes(i)&&!g.caught.some(f=>f.name===species[i].name);
    (newFish?unseen:known).push(i);
   }
   const weight=unseen.length*(cfg.unseenWeight??1);
   const pool=r()<weight*cfg.discovery/(weight+known.length)?unseen:known;
   return pool[Math.floor(r()*pool.length)];
  }
  const index=Math.floor(r()*species.length);
  // Preserve the draw order for active v1 tickets.
  return index===g.index?(index+1+Math.floor(r()*(species.length-1)))%species.length:index;
 }
 function rollDarkFish(g,r){
  const cfg=g.config,index=darkSpeciesIndex(g,r);
  const {name,minCm,maxCm}=species[index];
  const large=r()<cfg.largeChance,trophy=r()<.005;
  const cm=trophy?Math.round(maxCm*(.98+.08*r())):
   Math.round(minCm+(maxCm-minCm)*(large?.78+.22*r():r()**1.6));
  const kg=course?course.mass(species[index],cm,r):Math.max(.04,Math.round(cm**3*(.000014+r()*.000009)*100)/100);
  const fish={name,kg,cm,large:large||trophy,trophy,score:Math.round(kg*100)+cm*10};
  if(cfg.rules>=3){
   // One exclusive roll per fish, including the second fish on a lure.
   const {mega,champion,ultra}=cfg.rules>=20?grades:previousGrades;
   const grade=r();
   if(grade<mega)RPG.sizeMega(fish,profiles[name],1,r);
   else if(grade<mega+champion){
    const factor=1+r()*.5;
    fish.champion=fish.large=true;
    fish.cm=Math.round(cm*factor);
    fish.kg=Math.round(kg*factor**3*100)/100;
    fish.score=Math.round(fish.kg*100)+fish.cm*10;
   }else if(cfg.rules>=11&&grade<mega+champion+ultra)RPG.sizeUltra(fish,profiles[name],1,r);
  }
  const price=RPG.fishPrice(fish,cfg.price);
  // Both timed courses replay the cast-time event, including paired catches.
  fish.price=cfg.bungman?price*2:price;
  fish.coinBonus=RPG.landingCoinBonus(cfg.angler,price,cfg.metal??0,!!cfg.shorts);
  return {index,fish};
 }
 function entry(c,rand,bonuses={}){
  // Freeze just the combat inputs. Neither a later gear change nor a meal
  // expiring when the cast is charged may change a server replay.
  const {hero,xp,rod,reel,jig,hat,shirt,pants,boots,wing}=c;
  const angler={...(RPG.hasPolarSeal(c)?{journalComplete:true}:{}),hero,xp,rod,reel,jig,hat,shirt,pants,boots,wing,stats:[...c.stats],slots:[...c.slots],
   condition:{rod:Math.max(0,c.condition?.rod??100),reel:Math.max(0,c.condition?.reel??100)},
   breadEffects:{...c.breadEffects}};
  // Serialize this combat-only copy on the same scale old tabs read.
  // Dark Sea, Ocean and both Cup modes must predict the same replay.
  angler.trialXpVersion=8;
  if(c.trialXpVersion!==8)angler.xp=RPG.legacyDisplayXp(xp,8);
  angler.tripPet=RPG.readyPet(c);
  if(angler.tripPet)angler.tripPetLevel=RPG.petLevel(c,angler.tripPet);
  const meal=c.meal?.left>0?c.meal.id:null;
  const context={loc,meal,powerBread:!!bonuses.powerBread};
  const stats=RPG.stats(angler,context),fight=RPG.fightStats(angler,context);
  const config={v:2,rules,target,seed:Math.floor(rand()*4294967296)>>>0,angler,context,championWear:!RPG.isStaff(c),
   wearMultiplier:RPG.wearMultiplier(c),
   cooldown:RPG.powerHookCooldown(angler)*rate,limit:RPG.rodLimit(angler),maxHealth:stats.maxHealth,
   electric:RPG.isElectric(angler),lucky:!!bonuses.luckyBread,
   price:bonuses.price??1,bungman:!!bonuses.bungman,metal:bonuses.metal??0,shorts:pants==='blackShorts',
   maxChance:RPG.powerHookMax(angler).chance,blockTicks:fight.rushBlockSeconds*rate,
   tension:fight.tension,hook:(5+3.3*stats.hook)*(bonuses.powerBread?1.15:1)};
  rewardConfig(c,config,bonuses);
  // The plays table reserves second_fish for ordinary casts. A lure pair
  // is replayed from the seed and credited only in the timed catch batch.
  const {doubleHit,secondFish,...first}=create(config).fish;
  return {...first,loc,hero,castRod:rod,castReel:reel,
   dark:config,book:bonuses.book,meal,powerBread:bonuses.powerBread,
   luckyBread:bonuses.luckyBread,boss:false,bungman:config.bungman};
 }
 function stage(g){
  if(g.t>=ticks)return 'end';
  if(g.wait)return 'next';
  if(g.critical)return 'critical';
  if(g.t<g.hitUntil)return 'stun';
  if(g.t<g.rewindUntil||g.t<g.blockUntil)return 'reel';
  if(g.t>=g.rush&&g.t<g.until)return 'rush';
  const warning=g.config.rules>=3?8:14;
  if(g.t>=g.rush-warning&&g.t<g.rush)return 'warning';
  return 'reel';
 }
 function signal(g,key){g.flash={key,at:g.t,name:g.fish.name,index:g.index}}
 function resolve(g,success){
  if(success&&g.fish.doubleHit){
   const {doubleHit,secondFish,...first}=g.fish;
   g.caught.push(first,secondFish);
  }else if(success)g.caught.push(g.fish);
  else g.missed++;
  // resolve runs before step advances the clock. A pair can cross the
  // six-fish mark in one step, and later landings must keep that first time.
  if(!course&&success&&g.config.v===2&&g.caught.length>=target)g.sixTicks??=g.t+1;
  signal(g,success?'caught':'lost');
  g.wait=16;
 }
 // One roll per reel turn, power hook or eligible rush. All combat randomness
 // comes from the ticket seed. Only settlement may use private server draws.
 function recover(g,hp){
  const prev=g.health;
  g.health=Math.min(g.maxHealth,g.health+hp);
  if(g.health>prev)signal(g,'heal');
 }
 function spend(g,effort){
  const k=g.kit,before=g.health,max=g.maxHealth;
  g.health=Math.max(0,before-1.54*effort*(k.snowSaver?.9:1));
  if(k.snowRecovery&&before>max*.5&&g.health<=max*.5){
   k.snowRecovery=false;recover(g,max*.3);return;
  }
  if(k.poseidonGuard&&before>max*.3&&g.health<=max*.3){
   k.poseidonGuard=false;recover(g,max*.5);return;
  }
  if(k.canal?.blessing>0&&before>max*.3&&g.health<=max*.3){
   recover(g,max*k.canal.blessing);k.canal.blessing=0;return;
  }
  if(k.nectar&&before>max*.5&&g.health<=max*.5){
   k.nectar=false;
   if(random(g)<k.nectarChance)recover(g,max*k.nectarHeal/100);
  }
  if(k.hebeAttemptsLeft>0&&before>max*.3&&g.health<=max*.3){
   k.hebeAttemptsLeft--;
   if(random(g)<k.hebeChance){recover(g,max*k.hebeHeal/100);k.maxReady=true}
  }
 }
 function tickKit(g){
  const k=g.kit;
  k.elapsed++;
  let heal=0;
  if(k.elapsed>=k.next10*rate){heal+=k.heal10;k.next10+=10}
  if(k.elapsed>=k.next15*rate){heal+=k.heal15;k.next15+=15}
  if(heal)recover(g,heal);
 }
 function fatigue(g){return g.health<=g.maxHealth*.5?.75:1}
 function exhaust(g,effort){g.energy=Math.max(0,g.energy-effort*.42/g.strength)}
 function stun(g,seconds){
  g.hitUntil=Math.max(g.hitUntil,g.t+Math.round(rate*seconds));
  g.tension=0;
 }
 function canDrain(g){
  return !!g.soul?.attempts&&g.t>=g.soul.readyAt&&g.t<ticks&&!g.wait&&!g.critical&&g.energy>0;
 }
 // Only issued manual-mode tickets can request a soul pulse from the client.
 function soulReady(g){return !(g.config.rules>=18)&&canDrain(g)}
 function validButtons(g,bits){
  const limit=g.soul&&!(g.config.rules>=18)?14:6;
  return Number.isInteger(bits)&&bits>=0&&bits<=limit&&(bits&3)!==3;
 }
 function drain(g){
  const s=g.soul;
  s.attempts--;s.readyAt=g.t+rate/4;
  s.success=random(g)<.5;
  // Two attempts may resolve within one feedback animation.
  s.results?.push(s.success);
  s.until=g.t+rate;
  if(s.success){
   const points=g.energy/2;
   g.energy-=points;
   g.health=Math.min(g.maxHealth,g.health+g.maxHealth*points/100);
   s.boost=true;
  }
  signal(g,s.success?'soul':'soulMiss');
 }
 function powerHook(g){
  const cfg=g.config,c=cfg.angler,f=g.fight,rod=RPG.goods[c.rod],r=()=>random(g);
  const blessed=g.kit.maxReady;
  g.kit.maxReady=false;g.charge=0;
  const keeper=RPG.baseId(c.rod)==='afterglowRod'?RPG.rodAfterglow(c):null;
  const glowing=keeper&&g.glow>=12*rate;
  if(glowing)g.glow=0;
  spend(g,1.25);
  if(!blessed&&r()<f.hookMiss){signal(g,'hookMiss');return}
  const maxPet=cfg.rules===5&&c.tripPet!=='bbaggu'?null:c.tripPet;
  const tier=blessed?15:RPG.hookTier(c,false,r,g.fish.large,!!g.fish.mega,g.soul?.boost,maxPet,cfg.rules,c.tripPetLevel,!!g.fish.ultra);
  const double=keeper&&tier===15&&r()<keeper.doubleChance;
  const factor=glowing?(double?keeper.combinedRecovery:keeper.chargedRecovery):double?keeper.doubleRecovery:1;
  // Retain the timed point's hook distance unit; use the ordinary range,
  // tier interpolation and equipment bonuses to scale it.
  const length=f.hookMin+(f.hookMax-f.hookMin)*tier/15;
  const keeperRecovery=cfg.rules>=4&&tier===15?f.keeperMaxRecovery:1;
  const strike=tier===15&&g.kit.canal?.strike>0&&r()<g.kit.canal.strike;
  const amount=Math.min(Math.max(0,g.distance-2),cfg.hook*length/.075*factor*keeperRecovery*fatigue(g)*(course?.wave(g.t)?1.3:1)*(strike?2:1));
  g.distance-=amount;
  g.tension=Math.max(0,g.tension-18);
  exhaust(g,tier===15?2.75:2.5);
  if(tier!==15||amount<=0){signal(g,'power');return}
  if(f.instantLandChance>0&&r()<f.instantLandChance){
   // A Cup MAX kill must not take longer than winding the remaining line.
   // Keep the original animation and replay timing for solo and older seats.
   const duration=course||cfg.cupRules>=2
    ?Math.min(rate/2,Math.max(1,Math.floor(rate*g.distance/(1.5*g.speed*f.predatorFinish))))
    :Math.round(rate*(2+3*Math.min(1,g.distance/162)));
   const total=course?duration:Math.min(ticks-g.t,duration);
   g.critical={start:g.distance,at:g.t,total};
   g.energy=0;signal(g,'critical');return;
  }
  if(cfg.blockTicks)g.blockUntil=g.t+cfg.blockTicks;
  const rodStun=rod?.stunSeconds&&r()<f.rodStunChance?rod.stunSeconds:0;
  const jig=c.jig==='rainbowJig'&&r()<.10?5:0;
  const spear=f.spearStunChance>0&&r()<f.spearStunChance?f.spearStunSeconds:0;
  const belt=f.beltStunChance>0&&r()<f.beltStunChance?f.beltStunSeconds:0;
  const brooch=cfg.rules>=5&&f.broochStunChance>0&&r()<f.broochStunChance?5+Math.floor(6*r()):0;
  const ring=f.christopherStunChance>0&&r()<f.christopherStunChance?f.christopherStunSeconds:0;
  const seconds=Math.max(rodStun,jig,spear,belt,brooch,ring)||(r()<f.powerHookStunChance?f.powerStunSeconds:0);
  if(seconds)stun(g,seconds);
  signal(g,double||strike?'doubleMax':cfg.blockTicks?'moonMax':'max');
 }
 function fightStep(g,buttons){
  const cfg=g.config,f=g.fight,pull=g.mode===1,drag=g.mode===2;
  if(!g.critical){
   g.glow=Math.min(12*rate,g.glow+1);
   // Check health again after the cooldown. A successful heal can postpone
   // the second attempt. A simultaneous hook gets the bonus on this tick.
   if(canDrain(g)&&(cfg.rules>=18
    ?RPG.autoSoulReady(g.soul.attempts,g.health,g.maxHealth)
    :buttons&8))drain(g);
   if((buttons&4)&&g.charge>=cfg.cooldown)powerHook(g);
  }
  if(g.critical){
   const {at,start,total}=g.critical,elapsed=g.t-at+1;
   const part=Math.min(1,elapsed/(course||cfg.cupRules>=2?total:Math.max(1,total-3)));
   g.distance=start*(1-part)*(1-.35*part);
   if(elapsed>=total){
    g.critical=null;resolve(g,true);
    if(cfg.cupRules>=2)signal(g,'criticalCatch');
   }
   return;
  }
  const frozen=g.t<g.rewindUntil;
  if(!frozen&&g.t===g.rush&&cfg.angler.jig==='devilJig'&&random(g)<.10){
   stun(g,5);signal(g,'stun');
  }
  if(stage(g)==='rush'&&!g.mode&&!g.held&&f.holdStunChance>0){
   g.held=true;
   if(random(g)<f.holdStunChance){stun(g,f.holdStunSeconds);signal(g,'stun')}
  }
  const mode=stage(g),rush=mode==='rush',stunned=mode==='stun';
  const wave=course?.wave(g.t),reelRate=wave?1.3:1;
  const opening=g.kit.canal?.firstRush||0,rushRate=(wave?1.2:1)*(1-opening);
  // The kit is fresh for each fish and shared by a paired catch. No extra
  // RNG calls, so old tickets without this gear retain their exact replay.
  const kit=g.kit,beat=kit.heartbeat;
  // Partial drags carry across rushes on this fish. Warnings and stuns don't count.
  if(beat&&beat.dragTicks<rate&&rush&&drag)beat.dragTicks++;
  if(kit.snowRush&&!rush){
   kit.snowRush=false;
   kit.snowSpent=true;
   if(cfg.angler.boots==='snowBoots')kit.snowUntil=g.t+5*rate;
  }
  if(rush&&(cfg.angler.shirt==='snowShirt'||cfg.angler.boots==='snowBoots'))kit.snowRush=true;
  if(g.t>=g.rush&&g.t<g.until){
   if(opening&&g.t===g.rush)g.needsDrag=g.rushPower*(1-opening)>g.limit;
   if(wave&&g.t===g.rush&&g.rushPower*rushRate>g.limit)g.needsDrag=true;
   if(!rush||drag)g.needsDrag=false;
   const overload=g.overload&&(!opening||g.rushPower*(1-opening)>g.limit*1.25);
   if(rush&&(overload||(g.needsDrag&&g.t-g.rush>=Math.round(.8*rate)))){
    resolve(g,false);signal(g,'snap');return;
   }
  }
  spend(g,((rush?2:.3)+(drag?.2:0))/rate);
  exhaust(g,(stunned||frozen?0:rush?2.4:.3)/rate);
  if(pull&&g.t>=g.nextTurn){
   g.nextTurn=g.t+Math.round(.39*rate/reelRate);
   spend(g,1);
   g.reelMiss=random(g)<(g.t<g.afterRush?g.afterMiss:f.reelMiss);
   // A turn spans multiple simulation ticks. Charge it once, only if it
   // can take in line (the Cup blocks all recovery during a rush).
   if(beat){
    beat.boosted=beat.turns>0&&!g.reelMiss&&!(rush&&cfg.cupRules>=2);
    if(beat.boosted)beat.turns--;
   }
   if(g.reelMiss)signal(g,'reelMiss');else exhaust(g,2);
  }
  const strength=g.energy===0?.6:1;
  const beforeRush=g.distance;
  if(rush){
   const snowGuard=cfg.angler.shirt==='snowShirt'&&!kit.snowSpent?.7:1;
   const pressure=(66*(cfg.rules>=3?rushMultiplier:1)+g.power*13)*(pull?1+.38*(1-.2*f.manica):1)*f.rush*f.rushTension*strength*snowGuard;
   // Preserve the electric reel's reset and give the player time to switch.
   // Winding against the rush after its first half-second adds pressure.
   const windingLoad=cfg.cupRules>=2&&g.t-g.rush>=rate/2?1.25:1;
   g.tension+=(drag?-68*f.drag:pressure*rushRate*(pull?windingLoad:f.holdTension))/rate;
   g.distance+=(drag?3.1*f.dragDistance*f.line:6.4*g.rushLine)*g.power*strength*rushRate/3.5/rate;
  }else if(drag){
   g.tension-=45*f.drag/rate;
   g.distance+=.7*f.dragDistance/rate;
  }else if(!pull&&!frozen)g.tension-=12/rate;
  if(pull&&!g.reelMiss){
   const finish=(g.energy<=30||g.distance<=g.initial*.3)?f.predatorFinish:1;
   const recovery=rush?(cfg.cupRules>=2?0:.25):stunned?1.32:1;
   // Faster turns and greater recovery per turn stack during a light wave.
   const wound=g.speed*reelRate*reelRate*finish*fatigue(g)*(g.energy===0?1.27:1)*recovery*(g.tension>83?.46:1)*(g.t<kit.snowUntil?1.3:1)*(beat?.boosted?1.2:1)/rate;
   const paidOut=g.distance-beforeRush;
   g.distance-=wound;
   // Only a clean turn with rod headroom and traction can hold the line.
   // Keep natural gains; never suppress overload, drag, fatigue or tension costs.
   if(rush&&cfg.rules>=23&&!course&&!drawIndex&&!cfg.cupRules&&g.health>0&&
      !g.overload&&!g.needsDrag&&g.rushPower*rushRate<=.9*g.limit&&
      g.tension<=80&&paidOut>0&&wound>=.12*paidOut){
    g.distance=Math.min(g.distance,beforeRush-Math.min(.4/rate,wound*.20));
   }
   if(!rush)g.tension+=5.3*f.tension*(beat?.boosted?.7:1)/rate;
  }
  tickKit(g);
  g.charge=Math.min(cfg.cooldown,g.charge+1);
  g.tension=stunned?0:Math.max(0,g.tension);
  // A paired catch shares one charge. At exactly 100 a remaining safeguard
  // can still trigger on the next rise. The next two seconds are calm, not
  // a stun: reeling works at normal speed and tension is not forced to zero.
  if(g.tension>=100&&cfg.rules>=15&&!g.rewindUsed&&RPG.witchSet(cfg.angler)){
   if(g.tension>100){
    g.rewindUsed=true;g.rewindUntil=g.t+1+2*rate;
    g.tension=30;signal(g,'rewind');
   }
  }else if(g.tension>=100&&cfg.electric&&!g.reset){
   if(g.tension>100){g.reset=true;g.tension=0;signal(g,'electric')}
  }else if(g.tension>=100){resolve(g,false);return}
  if(g.distance<=0)resolve(g,true);
  else if(g.t-g.arrived>=rate*24||g.distance>g.initial+21)resolve(g,false);
  else if(beat&&beat.armedAt===null&&beat.dragTicks>=rate&&g.t+1===g.until){
   beat.armedAt=g.t+1;
   beat.turns=3;
  }
 }
 // Bits 0/1 select hold, wind or drag. Bit 2 pulses power, bit 3 is legacy only.
 function step(g,buttons=g.mode){
  if(g.config.rules>=18&&!validButtons(g,buttons))throw Error('INVALID_DARK_INPUT');
  if(g.t>=ticks)return;
  g.mode=buttons&3;
  if(g.wait){
   g.t++;
   if(--g.wait===0&&g.t<ticks)spawn(g);
   return;
  }
  const cfg=g.config;
  if(g.t===g.until){
   if(cfg.v===2){g.afterRush=g.t+Math.round(1.4*rate);g.held=false}
   scheduleRush(g,false);
  }
  if(cfg.v===2){fightStep(g,buttons);g.t++;return}
  // Keep the legacy simulation intact for paused or in-flight v1 runs.
  if((buttons&4)&&g.charge>=(cfg.cooldown??legacyCooldown)){
   g.charge=0;
   g.distance-=cfg.hook;
   g.hitUntil=g.t+14;
   g.tension=Math.max(0,g.tension-18);
   if(cfg.blockTicks&&random(g)<cfg.maxChance){
    // Cancel the current charge as well as any charge due within the next five seconds.
    g.rush=Math.max(g.rush,g.t+cfg.blockTicks);
    g.until=g.rush+20+Math.floor(random(g)*7);
    signal(g,'moonMax');
   }else signal(g,'power');
  }
  const mode=stage(g),pull=g.mode===1,drag=g.mode===2;
  if(mode==='rush'){
   g.tension+=drag?-68*cfg.drag/rate:(66+g.power*13)*(pull?1+.38*(cfg.reelPressure??1):1)*cfg.rush*(cfg.rushTension??1)/rate;
   g.distance+=(drag?3.1*(cfg.dragDistance??1):6.4)*g.power/3.5/rate;
  }else if(drag){
   g.tension-=45*cfg.drag/rate;
   g.distance+=.7*(cfg.dragDistance??1)/rate;
  }else if(pull){
   // This encounter tracks remaining distance instead of a separate health bar.
   const finish=g.distance<=g.initial*.3?(cfg.finish??1):1;
   g.distance-=cfg.speed*finish*(mode==='stun'?1.32:1)/rate;
   g.tension+=5.3*cfg.tension/rate;
  }else g.tension-=12/rate;
  g.charge=Math.min(cfg.cooldown??legacyCooldown,g.charge+1);
  g.tension=Math.max(0,g.tension);
  if(g.tension>=100&&cfg.electric&&!g.reset){
   if(g.tension>100){g.reset=true;g.tension=0;signal(g,'electric')}
  }else if(g.tension>=100){resolve(g,false)}
  if(!g.wait){
   if(g.distance<=0)resolve(g,true);
   else if(g.t-g.arrived>=rate*24||g.distance>g.initial+21)resolve(g,false);
  }
  g.t++;
 }
 function replay(config,trace,endTick=ticks){
  if((config?.v!==1&&config?.v!==2)||!Number.isInteger(endTick)||endTick<0||endTick>ticks||
     !Array.isArray(trace)||trace.length>endTick)throw Error('INVALID_DARK_INPUT');
  const g=create(config);
  for(const input of trace){
   if(!Array.isArray(input)||input.length!==2)throw Error('INVALID_DARK_INPUT');
   const [t,buttons]=input;
   if(!Number.isInteger(t)||t<g.t||t>=endTick||!validButtons(g,buttons))
     throw Error('INVALID_DARK_INPUT');
   while(g.t<t)step(g);
   step(g,buttons);
  }
  while(g.t<endTick)step(g);
  return g;
 }
 function scaleCount(count,required=target){return count>=12?3:count>=8?2:count>=required?1:0}
 function rewardXp(caught){
  // Lure pairs are already separate catches. The score used for records can rank them differently.
  return caught.reduce((best,fish)=>Math.max(best,RPG.catchXp(fish)),0);
 }
 function settleWear(state,ticket,championWear){
  if(!championWear)return {};
  // The Ocean receipt stores the integer wave total. Scale it only once,
  // then report what each piece actually lost, including at zero durability.
  const damage=RPG.scaledWear(championWear,ticket.dark.wearMultiplier??1),charged={};
  const rodWear=RPG.applyFightWear(state,{...ticket,rodDamage:damage,reelDamage:damage},charged);
  return {championWear,rodWear,reelWear:charged.reel??0};
 }
 function settle(state,id,trace,abandoned,roll=Math.random,endTick){
  const ticket=state.trips?.[id];
  if(!ticket||ticket.loc!=='darkSea'||!state.crew[ticket.hero])throw Error('INVALID_OR_EXPIRED_PLAY');
  // Only a forfeit can use a shortened trace. Older forfeits did not save one.
  const skipLegacy=abandoned&&!ticket.dark.championWear&&!(ticket.dark.rules>=18);
  const run=skipLegacy?{}:replay(ticket.dark,trace,abandoned?(endTick??0):ticks);
  const caught=abandoned?[]:run.caught,{sixTicks,championWear=0}=run;
  const wear=settleWear(state,ticket,championWear);
  const required=ticket.dark.v===1?5:target;
  const count=caught.length,completed=!abandoned&&count>=required;
  const moonScales=completed?scaleCount(count,required):0,darkDrops=[];
  // One successful Dark Sea trip advances the book once, even for a paired catch.
  const bookXp=completed?RPG.fishingBookXp(state.crew[ticket.hero],ticket.book,1):0;
  const xp=completed?rewardXp(caught)+bookXp:0;
  let forgeStones=0;
  if(completed){
   for(const item of caught)RPG.land(state,{...item,hero:ticket.hero,loc:'darkSea',
    recoverWear:ticket.dark.recoverWear,castRod:ticket.castRod,castReel:ticket.castReel,
    rodDestroyed:ticket.rodDestroyed,reelDestroyed:ticket.reelDestroyed});
   state.crew[ticket.hero].xp+=xp;
   RPG.grantPetXp(RPG.current(state),ticket.pet??ticket.dark.angler?.tripPet,xp);
   const bag=RPG.current(state).bag;
   bag.moonScale=(bag.moonScale||0)+moonScales;
   // Use private randomness supplied by the server, never the public replay seed.
   // The receipt saves the draws in the same transaction as the fish.
   for(const [key,chance] of Object.entries(RPG.darkLoot)){
    if(roll()<chance*(ticket.dark.find??1)){
     bag[key]=(bag[key]||0)+1;
     darkDrops.push(key);
    }
   }
   // One private series draw per successful timed expedition, alongside the moon rewards.
   const piece=RPG.rollCursedGear('darkSea',ticket.dark.cursedFind??1,roll);
   if(piece){bag[piece]=(bag[piece]||0)+1;darkDrops.push(piece)}
   if(roll()<RPG.christopherRingChance('darkSea',ticket.dark.find)){
    bag.christopherRing=(bag.christopherRing||0)+1;
    darkDrops.push('christopherRing');
   }
   const chance=RPG.forgeStoneChance('darkSea');
   for(let i=0;i<count;i++)if(roll()<chance)forgeStones++;
   if(forgeStones)bag.forgeStone=(bag.forgeStone||0)+forgeStones;
  }
  delete state.trips[id];
  return {completed,count,target:required,...wear,...(completed&&ticket.dark.v===2?{sixTicks}:{}),
   catches:completed?caught.sort((a,b)=>b.score-a.score):[],xp,bookXp,abandoned,moonScales,darkDrops,forgeStones};
 }
 function sixTime(value){
  if(!Number.isInteger(value)||value<1||value>ticks)return '';
  const hundredths=Math.round(value*100/rate);
  const pad=n=>String(n).padStart(2,'0');
  return pad(Math.floor(hundredths/6000))+':'+pad(Math.floor(hundredths/100)%60)+'.'+pad(hundredths%100);
 }
 const {champion:championChance,mega:megaChance,ultra:ultraChance}=grades;
 return {rules,rewardXp,championChance,megaChance,ultraChance,rushMultiplier,rate,duration,ticks,target,cooldown,legacyCooldown,sixTime,entry,create,stage,step,soulReady,validButtons,replay,settleWear,settle,scaleCount,get loot(){return RPG.darkLoot}};
}
const DarkTrial=createFishingTrial();
// END DARK SEA RULES
// BEGIN POSEIDON RULES
// Journal order is stable. Lengths are base centimetres, before the catch grade.
const ivorySpecies = [
  ['백옥참돔',         94,177,2.49],
  ['물결관줄돔',      103,198,2.62],
  ['진주꽃감성돔',     91,182,2.58],
  ['수정방패돌돔',    117,212,2.74],
  ['서리깃벵에돔',     98,188,2.65],
  ['해신의왕관돔',    132,248,3.03],

  ['새벽별다랑어',    193,327,3.22],
  ['파도갈퀴참치',    178,315,3.28],
  ['은하점다랑어',    165,298,3.11],
  ['빙정비늘참치',    221,365,3.41],
  ['여명날개다랑어',  215,348,3.53],
  ['천궁참다랑어',    251,418,3.76],

  ['별돛새치',        225,388,3.31],
  ['청백줄황새치',    244,410,3.52],
  ['진주부채새치',    211,352,3.25],
  ['유리돛청새치',    275,450,3.68],
  ['바람깃황새치',    250,423,3.57],
  ['해신의백창새치',  300,500,3.80],

  ['백야비행어',      105,194,2.87],
  ['물비단날치',       96,183,2.83],
  ['진주깃나비날치',   90,176,2.65],
  ['얼음날개날치',    124,220,2.96],
  ['하늘꼬리날치',    114,207,3.07],
  ['백봉황날치',      140,249,3.22],

  ['별빛비단잉어',    128,245,2.56],
  ['구름띠용잉어',    146,260,2.70],
  ['진주방울잉어',    101,212,2.40],
  ['연꽃비늘잉어',    135,250,2.68],
  ['여울꼬리비단잉어',144,292,2.83],
  ['금관백룡잉어',    188,347,3.15],

  ['별무리용어',      167,340,2.97],
  ['파도수염용어',    154,328,3.02],
  ['월광여의주용어',  192,370,3.10],
  ['벽옥갑용어',      183,350,3.08],
  ['흰갈기용어',      203,391,3.25],
  ['천년백룡어',      248,456,3.48],

  ['별눈백상어',      237,413,3.52],
  ['은줄범상어',      203,359,3.24],
  ['진주점상어',      189,332,3.15],
  ['빙하갑상어',      227,388,3.57],
  ['눈꽃지느러미상어',216,395,3.45],
  ['신전수문백상어',  287,492,3.78],

  ['새벽별철갑상어',  203,365,3.13],
  ['청류철갑상어',    187,338,3.00],
  ['진주등철갑상어',  210,363,3.28],
  ['수정탑철갑상어',  237,400,3.46],
  ['흰깃철갑상어',    192,352,3.08],
  ['옥좌황제철갑상어',295,477,3.64],

  ['별가시쏠배감펭',  115,214,2.89],
  ['유백줄쏠배감펭',  107,199,2.85],
  ['꽃진주볼락',       92,192,2.53],
  ['빙벽쏨뱅이',      129,236,2.94],
  ['흰공작쏠배감펭',  123,221,3.08],
  ['태양관사자쏠배감펭',151,274,3.23],

  ['별자리매가오리',  200,356,3.00],
  ['물결띠쥐가오리',  236,390,3.23],
  ['우윳빛점가오리',  186,350,2.95],
  ['수정날개가오리',  240,402,3.38],
  ['비단너울가오리',  216,373,3.20],
  ['백옥신전의쥐가오리',291,492,3.75]
].map(([name,minCm,maxCm,power],i)=>({name,minCm,maxCm,power,family:Math.floor(i/6),pattern:i%6}));
// One expedition, three distinct champions. The following stage stays on the
// server until the current landing and its profile update have committed.
waters.poseidonSea=ivorySpecies.map(f=>f.name);
for(const {name,minCm,maxCm} of ivorySpecies){
 const mass=cm=>Math.round(cm**3*.0000032*100)/100;
 profiles[name]=[minCm,maxCm,mass(minCm),mass(maxCm)];
}
const PoseidonChain=(()=>{
 function land(state,id,newId){
  const f=state.trips[id],stage=f?.stage;
  if(f?.loc!=='poseidonSea'||![1,2,3].includes(stage)||!f.champion||f.boss||f.doubleHit||
     !state.crew[f.hero]||!!f.nextFight!==(stage<3)||!!f.poseidonPlayId!==(stage>1))
   throw Error('INVALID_OR_EXPIRED_PLAY');
  const payload={poseidonStage:stage,landedDrop:f.drop,announce:RPG.newsItem(f.drop)};
  if(f.extraDrop)payload.landedExtraDrop=f.extraDrop;
  const gear=f.kingdomDrops?.filter(id=>id==='christopherRing'||RPG.cursedGear.includes(id));
  if(gear?.length){
   payload.kingdomDrops=gear;
   if(f.poseidonPlayId)payload.poseidonPlayId=f.poseidonPlayId;
  }
  if(stage<3){
   const nextPlayId=newId();
   if(state.trips[nextPlayId]||f.nextFight.stage!==stage+1||f.nextFight.hero!==f.hero)
    throw Error('INVALID_OR_EXPIRED_PLAY');
   const child={...f.nextFight,poseidonPlayId:f.poseidonPlayId||id};
   const {nextFight,...encounter}=child;
   state.trips[nextPlayId]=child;
   payload.nextPlayId=nextPlayId;
   payload.nextFight=encounter;
  }else{
   state.crew[f.hero].poseidonEncountered=true;
   payload.poseidonComplete=true;
  }
  RPG.land(state,f);
  delete state.trips[id];
  return payload;
 }
 return {land};
})();
// END POSEIDON RULES
// BEGIN GHOST ISLAND SPECIES
// The two shoals share a stable journal order, dimensions and base strength.
// Only the spectral member's rush is amplified by the combat rules.
const ghostSpecies = [
  ['초승달비늘돔',   124,224,2.94],
  ['노을왕관참돔',   115,217,2.86],
  ['검은닻돌돔',     142,263,3.20],
  ['은촛대황돔',     135,246,3.08],

  ['남옥참다랑어',   243,381,3.65],
  ['황금뱃길방어',   184,342,3.41],
  ['폭풍눈참치',     267,445,3.84],
  ['은빛나침반삼치', 201,370,3.48],

  ['밤하늘돛새치',   282,461,3.73],
  ['불꽃깃청새치',   247,426,3.57],
  ['난파선황새치',   325,527,3.99],
  ['백야깃발새치',   263,449,3.69],

  ['자수정초롱아귀', 154,299,3.36],
  ['해무등불아귀',   163,309,3.43],
  ['금빛미끼아귀',   139,268,3.16],
  ['망자의횃불아귀', 177,315,3.50],

  ['핏빛부채감펭',   127,243,3.09],
  ['유리관쏠배감펭', 138,262,3.20],
  ['산호깃양볼락',   106,211,2.87],
  ['바다종가시볼락', 159,288,3.34],

  ['비취날개성대',   131,244,3.04],
  ['잉크깃날치',     108,214,2.84],
  ['은하수나비성대', 147,267,3.19],
  ['해질녘불새치',   184,326,3.53],

  ['용골비단갈치',   265,458,3.76],
  ['월식산갈치',     311,520,3.98],
  ['푸른수염용어',   243,419,3.68],
  ['심야꽃댕기갈치', 227,398,3.59],

  ['보물함철갑어',   212,380,3.50],
  ['청동점실러캔스', 192,341,3.40],
  ['석양비늘철갑어', 238,405,3.63],
  ['고대문장용어',   278,465,3.82],

  ['황혼늑대고기',   168,314,3.39],
  ['옻빛송곳니바리', 196,345,3.45],
  ['바다안개꼼치',   166,311,3.33],
  ['녹슨별돗돔',     226,397,3.67],

  ['밤바다백상어',   267,458,3.81],
  ['은사슬범상어',   248,423,3.70],
  ['심연등불상어',   224,409,3.65],
  ['검은깃발상어',   315,532,4.02]
].map(([name,minCm,maxCm,power],i)=>({
  name,ghostName:'유령 '+name,minCm,maxCm,power,family:Math.floor(i/4),pattern:i%4
}));
waters.ghostIsland=['해적선장',...ghostSpecies.map(f=>f.name),...ghostSpecies.map(f=>f.ghostName)];
profiles['해적선장']=[360,580,225,940];
for(const {name,ghostName,minCm,maxCm,family} of ghostSpecies){
  const density=[4.8,3.7,2.8,5.4,4.3,3.6,2.2,3.9,4.6,3.5][family];
  const kg=cm=>Math.round(cm**3*density/10000)/100;
  profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
  profiles[ghostName]=profiles[name].slice();
}
// END GHOST ISLAND SPECIES
// BEGIN CRYSTAL GATE SPECIES
// Fifteen families with four related species each. This is journal order,
// distinct from the encounter pool, where the boss always occupies slot 0.
const crystalSpecies = [
 ['청수정나비돔',      111,218,3.12],
 ['분홍창문나비돔',    123,239,3.19],
 ['금실달나비돔',      130,248,3.25],
 ['은관깃대돔',        142,259,3.32],

 ['수문장감성돔',      160,267,3.38],
 ['장미비늘참돔',      145,255,3.30],
 ['호박방패돌돔',      157,258,3.36],
 ['빛무리황돔',        136,224,3.21],

 ['수정촉가시볼락',    142,241,3.28],
 ['홍옥불꽃감펭',      163,288,3.55],
 ['황금가시쏠배감펭',  139,253,3.33],
 ['유리꽃사자감펭',    175,311,3.58],

 ['물방울가시복',      114,202,3.10],
 ['벚꽃수정복',        120,222,3.15],
 ['일광별복',          125,237,3.23],
 ['백금가시복',        146,262,3.34],

 ['청유리날치',        124,236,3.22],
 ['자운나비날치',      113,221,3.18],
 ['황수정날개성대',    167,287,3.47],
 ['하늘거울비행어',    154,264,3.40],

 ['벽옥비단잉어',      167,315,3.48],
 ['홍련술잉어',        144,280,3.41],
 ['금박유리잉어',      153,302,3.47],
 ['순백너울잉어',      202,357,3.66],

 ['푸른창돛새치',      283,481,4.05],
 ['자수정검황새치',    296,495,4.11],
 ['태양돛청새치',      311,529,4.21],
 ['백금검새치',        334,553,4.32],

 ['성벽그늘방어',        214,360,3.78],
 ['석류빛참다랑어',    272,448,4.03],
 ['금빛화살삼치',      198,347,3.64],
 ['수정갑옷다랑어',    256,426,3.97],

 ['푸른구슬아귀',      158,281,3.41],
 ['자줏빛종초롱아귀',  168,314,3.53],
 ['금등불아귀',        155,273,3.39],
 ['유리별초롱아귀',    185,332,3.61],

 ['용린수정어',        248,406,3.88],
 ['연꽃수염용어',      266,429,3.94],
 ['금사슬용어',        282,474,4.02],
 ['백야운룡어',        303,498,4.13],

 ['비취물결갈치',      267,449,3.98],
 ['자수정리본갈치',    298,481,4.09],
 ['금관산갈치',        319,520,4.20],
 ['햇무리산갈치',      335,550,4.30],

 ['물빛방패철갑상어',  244,405,3.87],
 ['자옥별철갑상어',    232,390,3.82],
 ['황금성문철갑상어',  285,493,4.07],
 ['은빛요새철갑상어',  303,523,4.24],

 ['유리날개가오리',    239,379,3.84],
 ['장밋빛매가오리',    251,397,3.89],
 ['태양무늬가오리',    262,428,3.96],
 ['천공수정쥐가오리',  321,516,4.23],

 ['남옥송곳니상어',    265,436,4.01],
 ['홍옥범상어',        288,481,4.06],
 ['해오름청상아리',    299,505,4.17],
 ['성문지기백상아리',  341,559,4.35],

 ['청금석실러캔스',    202,348,3.65],
 ['수정인장실러캔스',  231,391,3.85],
 ['금고리갑주어',      236,411,3.91],
 ['왕실문장갑주어',    295,477,4.08]
].map(([name,minCm,maxCm,power],i)=>({
 name,minCm,maxCm,power,family:Math.floor(i/4),pattern:i%4
}));
waters.crystalGate=['유리 고래',...crystalSpecies.map(f=>f.name)];
profiles['유리 고래']=[405,625,250,1060];
for(const {name,minCm,maxCm,family} of crystalSpecies){
 const density=[4.6,4.9,4.3,5.8,3.5,4.5,2.8,3.7,5.4,3.0,2.2,3.9,3.6,3.5,4.1][family];
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}
// END CRYSTAL GATE SPECIES
// BEGIN AUCTION CATALOG
// Draw a family before its options. A brooch with 51 possible rolls
// has the same selection weight as a rolled tiara of the same level.
const AuctionCatalog=(()=>{
 const families=new Map(),qualityByItem=new Map(),epics=new Map();
 const optionFields={ambrosia:'find',guardianRing:'maxBoost',knightBelt:'stunSeconds',crystalBrooch:'find',crystalTiara:'reflectGuard'};
 // Fishing Papa's four treasure departments. This also excludes apparel,
 // rusty scrap, recipes, parts and regular shop accessories.
 for(const [id,g] of Object.entries(RPG.goods)){
  if(!g.treasure||g.buybackOnly||!['rod','reel','jig','acc'].includes(g.type)||g.lab||g.forgeLevel)continue;
  const family=g.singleEquipKind||id;
  if(!families.has(family))families.set(family,[]);
  families.get(family).push(id);
 }
 // All current option widths divide 8400. Keep full precision through the
 // final coin rounding, even when two options display the same whole score.
 const unit=8400;
 for(const [family,items] of families){
  if(items.length===1){qualityByItem.set(items[0],null);continue;}
  const field=optionFields[family],values=items.map(id=>{
   const value=RPG.goods[id][field];
   return field==='reflectGuard'?Math.round(100*value):value;
  });
  const low=Math.min(...values),high=Math.max(...values);
  if(!(high>low))throw Error('경매 옵션 범위가 없습니다. '+family);
  items.forEach((id,i)=>qualityByItem.set(id,(values[i]-low)*unit/(high-low)));
 }
 // The queen's recipes are craft-only, even though they share the five-roll format.
 const auctionEpics=Object.keys(RPG.epicEquipment).filter(kind=>!RPG.epicEquipment[kind].buybackOnly);
 for(const kind of auctionEpics){
  const spec=RPG.epicEquipment[kind];
  epics.set(spec.keyPrefix||kind,spec.ranges);
 }
 const pool=[...families.values(),...auctionEpics].map(family=>{
  // A deterministic minimum roll reads the model's level without using RNG.
  const sample=Array.isArray(family)?family[0]:RPG.rollEpic(family,()=>0);
  const level=RPG.goods[sample].level;
  return {family,weight:level<=100?111-level:11*.95**(level-100)};
 });
 function quote(item){
  if(typeof item!=='string'||item.length>90)return null;
  let score=qualityByItem.get(item),maximum=unit;
  if(score===undefined){
   const [prefix,...parts]=item.split('_'),ranges=epics.get(prefix);
   // Accept only current, canonical rolls, never legacy aliases or
   // enhanced, preview, malformed or out-of-range inventory keys.
   if(!ranges||parts.length!==ranges.length||!Object.hasOwn(RPG.goods,item))return null;
   score=0;
   maximum=unit*ranges.length;
   for(let i=0;i<ranges.length;i++){
    const value=Number(parts[i]),[lo,hi]=ranges[i];
    if(!Number.isSafeInteger(value)||String(value)!==parts[i]||value<lo||value>hi)return null;
    score+=(value-lo)*unit/(hi-lo);
   }
  }
  const g=RPG.goods[item],basePrice=g.price;
  if(!Number.isSafeInteger(basePrice)||basePrice<1)return null;
  // Match the existing epic labels, including the keeper's afterglow rod.
  const epic=!!(g.epic||g.grade||(['rod','reel'].includes(g.type)&&/^에픽(?:\s|$)/.test(g.effect||'')));
  const quality=score===null?null:Math.round(100*score/maximum);
  // Both bonuses use the store price: +100% for epics plus 0–100% for rolls.
  const startPrice=Math.round(basePrice*((epic?2:1)*maximum+(score??0))/maximum);
  return {item,basePrice,startPrice,quality,epic};
 }
 function draw(count,random=Math.random){
  if(!Number.isSafeInteger(count)||count<1||count>pool.length)throw RangeError('경매 출품 개수를 확인해 주세요.');
  function roll(){
   const value=random();
   if(!Number.isFinite(value)||value<0||value>=1)throw RangeError('경매 추첨값을 확인해 주세요.');
   return value;
  }
  const remaining=pool.slice();
  return Array.from({length:count},()=>{
   // Recompute after removal. The final interval also absorbs any floating
   // point residue at the upper boundary for fractional post-100 weights.
   const total=remaining.reduce((sum,entry)=>sum+entry.weight,0);
   let ticket=roll()*total,i=0;
   while(i+1<remaining.length&&ticket>=remaining[i].weight){
    ticket-=remaining[i].weight;
    i++;
   }
   const [{family}]=remaining.splice(i,1);
   let item;
   if(Array.isArray(family))item=family[Math.floor(roll()*family.length)];
   else{
    item=RPG.rollEpic(family,roll);
    // Only a rolled S grade can be replaced. Accept the second roll as-is,
    // including another S, without changing crafting or fishing drops.
    if(RPG.goods[item].grade==='S'&&roll()<.5)item=RPG.rollEpic(family,roll);
   }
   const lot=quote(item);
   if(!lot)throw Error('경매 출품 정보를 확인해 주세요.');
   return lot;
  });
 }
 return Object.freeze({draw,quote,size:pool.length});
})();
// END AUCTION CATALOG
async function handleAuction(db,member,input,read,view){
  if(input.version!==5)return response({error:'GAME_UPDATE_REQUIRED'},409);
  if(input.op==='auctionBid'){
    const {listing,price,requestId,expectedHero}=input;
    if(typeof listing!=='string'||!uuid.test(listing)||typeof requestId!=='string'||!uuid.test(requestId)||
       typeof expectedHero!=='string'||!Number.isSafeInteger(price)||price<1)
      return response({error:'경매 물품과 입찰 금액을 확인해 주세요.'},400);
    for(let attempt=0;attempt<3;attempt++){
      const {state,revision}=await read();
      // The RPC checks the receipt first, then validates the active character,
      // deadline, amount and wallet under the lot and account locks.
      const {error}=await db.rpc('baba_auction_bid',{p_member:member.id,p_nick:member.nickname,
        p_lot:listing,p_request:requestId,p_price:price,p_expected:expectedHero,p_revision:revision,p_body:state});
      if(!error)break;
      if(error.message==='RPG_CONFLICT'&&attempt<2)continue;
      if(error.code==='P0001')return response({error:error.message==='RPG_CONFLICT'?
        '다른 변경이 먼저 처리되었습니다. 다시 시도해 주세요.':error.message},409);
      throw error;
    }
  }
  // No user-supplied stock, stats, opening price, time, or seller is used.
  // A unique, server-timed database slot makes the result common to all players.
  const [candidate]=AuctionCatalog.draw(1,randomFraction);
  const page=await db.rpc('baba_auction_board',{p_member:member.id,p_candidate:candidate});
  if(page.error)throw page.error;
  // Read after settlement to include a newly won item or returned bid.
  return response({ok:true,...page.data,...view(await read())});
}

function randomFraction() {return crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;}
// The two guards occupy the first two encounter slots. The remaining entries
// are in journal/portrait order. Base lengths are in cm, before grade scaling.
const castleSpecies = [
 ['청옥외뿔고래',     270,438,3.73,4.5,'#7da9ff'],
 ['황수정혹등고래',   344,558,4.24,4.3,'#f5c96c'],
 ['남옥갈고리범고래', 297,480,3.96,4.2,'#34cfcc'],
 ['장미관밍크고래',   261,429,3.67,3.8,'#f7a2d8'],
 ['비취나선대왕고래', 374,595,4.47,4.2,'#77d9af'],
 ['자수정향유고래',   345,562,4.32,4.7,'#be8cec'],

 ['물안개쌍각고래',   315,492,4.06,4.8,'#a4e2d2'],
 ['금송곳일각고래',   280,458,3.84,4.1,'#789dfa'],
 ['불꽃쌍각범고래',   321,512,4.15,4.4,'#ff9453'],
 ['은사슴혹등고래',   355,567,4.34,4.3,'#d1c8ff'],
 ['흑월들쇠고래',     288,455,3.83,4.6,'#a1a4bd'],
 ['황금쌍창긴수염고래',350,572,4.37,4.9,'#ffda62'],

 ['라일락왕관고래',   254,417,3.68,4.5,'#d3a1ff'],
 ['해돋이수염고래',   337,534,4.20,4.3,'#ffc769'],
 ['녹옥쌍검범고래',   313,493,4.03,4.4,'#80debb'],
 ['은검부리고래',     265,445,3.78,3.9,'#a7ddff'],
 ['벚꽃날개참고래',   328,528,4.18,4.0,'#ffbbde'],
 ['홍옥사슴뿔고래',   364,587,4.45,4.4,'#ee6989'],

 ['보랏빛은창범고래', 302,486,4.02,4.4,'#9670df'],
 ['금실흰돌고래',     245,402,3.62,4.5,'#ffe59a'],
 ['숲의왕혹등고래',   363,572,4.39,4.4,'#5fce96'],
 ['초승달북극고래',   355,554,4.27,4.9,'#c4a6fc'],
 ['청금검대왕고래',   382,606,4.51,4.1,'#6c9df8'],
 ['산호쌍창향유고래', 354,577,4.40,4.7,'#ff965d'],

 ['복숭아빛흰돌고래', 238,389,3.57,4.6,'#ffb8c2'],
 ['빙하쌍각혹등고래', 351,569,4.36,4.3,'#8fdcea'],
 ['은나선밍크고래',   281,450,3.82,3.9,'#bf92e9'],
 ['흑수정순록고래',   337,550,4.28,4.9,'#a495b2'],
 ['북극성일각고래',   302,489,4.04,4.3,'#bddcff'],
 ['황금왕관혹등고래', 389,617,4.59,4.4,'#ffca60']
].map(([name,minCm,maxCm,power,density,color])=>({name,minCm,maxCm,power,density,color}));

waters.crystalCastle=['라울','뮤즈',...castleSpecies.map(f=>f.name)];
profiles['라울']=[410,636,260,1080];
profiles['뮤즈']=[402,628,254,1065];
for(const {name,minCm,maxCm,density} of castleSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}

// Encounter slots 0 and 1 are fixed Ultra bosses. Their profile ranges precede
// sizeUltra's 5–7× length scaling and must not be multiplied a second time.
const glacierBosses = [
 {name:'범고래',family:'orca',color:'#183956',power:5.25},
 {name:'흰긴수염고래',family:'blue',color:'#608eba',power:5.4}
];
profiles['범고래']=[110,170,26,96];
profiles['흰긴수염고래']=[330,500,480,1800];

// Polar game profiles, not biological size limits. The first 25 are Arctic,
// the remaining 25 Antarctic. Journal order is also the portrait order.
const glacierSpecies = [
 ['북극대구',     'cod',    109,186,4.14,7.2,'#457898'],
 ['얼음대구',     'cod',    118,199,4.17,7.3,'#7ac5cb'],
 ['태평양대구',   'cod',    152,254,4.38,8.5,'#747756'],
 ['명태',         'cod',    133,211,4.22,6.5,'#4c617a'],
 ['빨간대구',     'cod',    115,194,4.18,7.9,'#ac5046'],
 ['태평양잠상어', 'shark',  288,473,4.84,5.5,'#435879'],
 ['북극가오리',   'ray',    186,279,4.42,6.7,'#387e9b'],
 ['알래스카가오리','ray',   209,307,4.55,6.5,'#825148'],
 ['태평양청어',   'silver',  98,160,4.07,6.8,'#245a83'],
 ['북극빙어',     'silver',  87,141,4.02,5.8,'#80aeb8'],
 ['북극시스코',   'silver', 117,188,4.15,6.1,'#3e7e76'],
 ['곱사연어',     'salmon', 151,224,4.29,8.3,'#7b675d'],
 ['백연어',       'salmon', 157,243,4.35,7.4,'#746e8a'],
 ['은연어',       'salmon', 156,231,4.32,7.5,'#3383a4'],
 ['홍연어',       'salmon', 143,216,4.25,8.1,'#bc373a'],
 ['왕연어',       'salmon', 191,285,4.49,8.6,'#2f5966'],
 ['빙하샛비늘치', 'lantern', 78,129,4.01,6.4,'#353965'],
 ['큰눈둑중개',   'sculpin',101,172,4.11,8.9,'#7a5145'],
 ['극지둑중개',   'sculpin',114,189,4.18,9.1,'#4e637e'],
 ['빙하등가시치', 'eel',    159,269,4.39,3.2,'#326d73'],
 ['북방늑대고기', 'wolf',   215,348,4.62,6.0,'#5f5477'],
 ['베링늑대고기', 'wolf',   200,328,4.56,5.8,'#755438'],
 ['북극가자미',   'flat',   117,190,4.13,7.6,'#756f4d'],
 ['강도다리',     'flat',   139,228,4.31,7.1,'#795341'],
 ['그린란드넙치', 'flat',   181,295,4.46,7.8,'#4d696c'],

 ['남극이빨고기', 'tooth',  234,395,4.79,8.3,'#4e687f'],
 ['남극은어',     'silver',  82,137,4.02,5.9,'#78a3bd'],
 ['남극별가오리', 'ray',    173,275,4.45,7.3,'#765273'],
 ['매케인가오리', 'ray',    181,293,4.47,6.4,'#58684c'],
 ['이튼가오리',   'ray',    203,321,4.56,6.9,'#447678'],
 ['드윗얼음고기', 'ice',    142,234,4.35,5.7,'#7597aa'],
 ['하마투스얼음고기','ice', 126,214,4.26,6.4,'#62848d'],
 ['남극얼음고기', 'ice',    159,252,4.37,6.8,'#588dbe'],
 ['휜턱얼음고기', 'ice',    118,196,4.19,5.3,'#8878a6'],
 ['요나얼음고기', 'ice',    161,271,4.44,6.6,'#6ba99f'],
 ['민몸용고기',   'dragon', 151,251,4.47,4.1,'#697d8c'],
 ['에메랄드남극암치','rock',118,197,4.18,8.2,'#217964'],
 ['줄무늬남극암치','rock',  138,228,4.3, 8.7,'#7a6043'],
 ['뭉툭머리남극암치','rock',121,209,4.21,9.2,'#576578'],
 ['가는머리남극암치','rock',115,187,4.15,7.2,'#4c7692'],
 ['심해남극암치', 'rock',   125,198,4.23,7.8,'#514566'],
 ['가시남극암치', 'rock',   105,174,4.14,8.8,'#876745'],
 ['줄눈남극암치', 'rock',   151,240,4.32,7.7,'#a75a52'],
 ['드브리스꼼치', 'snail',   92,157,4.08,7.7,'#ac737f'],
 ['남극등가시치', 'eel',    143,245,4.37,3.4,'#5b6187'],
 ['보랏빛심해대구','cod',   162,276,4.41,6.1,'#5b4c87'],
 ['남극민태',     'tail',   161,267,4.43,3.7,'#435e7f'],
 ['능선비늘민태', 'tail',   198,316,4.54,4.2,'#806852'],
 ['큰눈민태',     'tail',   184,306,4.51,4.1,'#51787a'],
 ['휘트슨민태',   'tail',   147,234,4.34,3.9,'#725e79']
].map(([name,family,minCm,maxCm,power,density,color])=>({name,family,minCm,maxCm,power,density,color}));
waters.glacierRoad=[...glacierBosses,...glacierSpecies].map(f=>f.name);
for(const {name,minCm,maxCm,density} of glacierSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}

// Kuwa shoals have no boss slot. All 50 entries, including index 0, are catchable.
// Distinct permanent keys keep discoveries separate from the other islands.
// Length and weight are game encounter ranges, before grade modifiers.
const kuwaSpecies=[
 // Name, portrait number, length bounds, power, density, reflected colour, journal note.
 ['봄노을참돔',31,141,236,4.33,8.7,'#ed9284','노을이 지면 등지느러미에 벚꽃빛이 번진다.'],
 ['물결비단고등어',26,116,187,4.22,6.1,'#4386bb','떼를 지어 돌 때마다 푸른 물결이 두 겹으로 보인다.'],
 ['금눈나비고기',1,88,154,4.13,7.9,'#edb63e','꼬리 가까운 검은 점에 금빛 테가 둘러져 있다.'],
 ['별꽃매가오리',82,192,323,4.62,6.4,'#358fa8','모래 위를 스치면 등에 박힌 별꽃이 반짝인다.'],
 ['오색점자바리',46,185,302,4.57,8.6,'#ad6573','오색 반점 덕분에 꽃 핀 산호 사이로 잘 숨는다.'],
 ['봄바람날치',30,103,173,4.21,5.9,'#7baada','선착장을 향해 불어오는 봄바람을 타고 활공한다.'],
 ['쿠와깃대돔',4,107,171,4.17,7.8,'#edcb68','긴 등지느러미가 쿠와나무의 새순처럼 흔들린다.'],
 ['자개천사고기',5,110,185,4.23,8.3,'#ad8be1','옆구리의 얇은 비늘이 자개처럼 빛을 흩뜨린다.'],
 ['연잎양쥐돔',6,115,189,4.26,7.4,'#48b696','둥근 몸을 기울여 수면에 뜬 작은 잎을 쫓는다.'],
 ['산딸기쥐치',7,120,197,4.28,7.6,'#d47384','반짝이는 주둥이로 바위틈의 조개를 쪼아 먹는다.'],
 ['꽃잎제비활치',9,126,208,4.32,8.1,'#ce95ab','긴 지느러미가 물속에 잠긴 꽃잎처럼 보인다.'],
 ['여명반달돔',10,115,182,4.19,8.4,'#f2ad5f','해가 막 뜰 때 선착장의 맨 끝 기둥을 맴돈다.'],
 ['귤꽃흰동가리',12,78,132,4.12,7.1,'#f09247','아가미 옆 흰 띠가 봄에 핀 귤꽃을 닮았다.'],
 ['라일락자리돔',13,94,159,4.14,7.6,'#ab83da','작은 무리가 보랏빛 구름처럼 떠다닌다.'],
 ['햇무리줄돔',14,102,167,4.15,8.2,'#daa649','맑은 날 줄무늬 사이로 둥근 빛무리가 맺힌다.'],
 ['진달래놀래기',16,119,198,4.26,6.6,'#df7191','분홍 산호에 기대어 잠들었다가 밀물에 깨어난다.'],
 ['청옥혹돔',17,170,287,4.53,8.5,'#439f96','나이가 들수록 이마가 푸른 옥처럼 짙어진다.'],
 ['무지갯결앵무고기',18,153,247,4.43,7.8,'#36b8b0','물속 바위를 갉을 때 고운 모래가 흩어진다.'],
 ['채운전갱이',21,131,210,4.34,6.8,'#ef9e71','빽빽한 무리가 잠깐씩 구름의 색을 띤다.'],
 ['금빛잎방어',23,198,327,4.64,7.4,'#e6bc48','쿠와 잎이 떠내려가는 길목에서 작은 물고기를 노린다.'],
 ['흰물보라부시리',24,205,342,4.69,7.8,'#6fa4c4','물살을 가르며 돌진해 하얀 거품을 남긴다.'],
 ['은물살삼치',27,179,309,4.55,5.6,'#4e87ae','쏜살같이 지나가면 은빛 꼬리만 눈에 남는다.'],
 ['구슬비정어리',28,90,146,4.13,6.7,'#96b8e1','수백 마리가 튀어 오르면 빗방울 소리가 난다.'],
 ['꽃그늘감성돔',32,137,228,4.34,8.3,'#746397','꽃나무 그늘 아래서 씨앗이 가라앉기를 기다린다.'],
 ['보석띠돌돔',34,148,253,4.44,9.1,'#547894','검은 띠 사이로 일곱 빛깔의 비늘이 드러난다.'],
 ['물빛벵에돔',35,128,212,4.29,8.1,'#4a9aab','바닷물의 깊이에 따라 등이 청록과 보랏빛을 오간다.'],
 ['매화옥돔',36,118,199,4.27,7.5,'#e18093','희고 붉은 비늘이 어우러져 매화 무늬를 이룬다.'],
 ['꿀빛금눈돔',39,126,208,4.31,8.4,'#e79146','쿠와 열매가 무르익는 계절에 눈이 더욱 밝아진다.'],
 ['푸른꽃그루퍼',41,198,325,4.66,8.7,'#428f9c','봄철에는 푸른 반점이 꽃송이처럼 모여든다.'],
 ['황금씨다금바리',43,200,338,4.71,9.0,'#bd8642','이장님은 황금씨 무늬를 풍어의 징조로 여긴다.'],
 ['새벽종능성어',44,166,272,4.5,8.7,'#9184b0','마을의 첫 종이 울릴 무렵 암초에서 모습을 드러낸다.'],
 ['홍매붉바리',45,148,249,4.42,8.8,'#e25d65','산란기가 다가오면 붉은 반점이 한층 짙어진다.'],
 ['물안개농어',47,172,295,4.53,7.2,'#7ea7bc','폭포에서 피어난 물안개를 따라 갯바위로 다가온다.'],
 ['달빛민어',48,160,273,4.49,7.1,'#9dacce','달이 뜬 밤이면 선착장 아래서 낮은 울음이 들린다.'],
 ['금실촉수',49,113,186,4.21,7.1,'#dfa264','금실 같은 두 수염으로 모래밭을 샅샅이 훑는다.'],
 ['유채꽃성대',52,126,208,4.32,7.3,'#ee9b64','날개를 활짝 펼칠 때 노란 무늬가 도드라진다.'],
 ['단풍깃쏠배감펭',53,119,195,4.29,8.2,'#df7656','화려한 지느러미 아래 날카로운 가시를 숨겼다.'],
 ['별구슬가시복',55,136,221,4.35,9.2,'#bdab5e','몸이 부풀면 별무늬 사이에서 가시가 솟는다.'],
 ['유리거북복',56,114,186,4.23,9.1,'#3ba89f','네모난 몸에 얇은 유리 조각 같은 광택이 감돈다.'],
 ['금모래넙치',58,190,322,4.6,7.2,'#b39061','빛나는 모래를 뒤집어쓰고 지그를 노린다.'],
 ['꽃비가자미',59,137,228,4.34,7.6,'#ca9672','바닥에 내려앉은 봄꽃을 등에 얹고 헤엄친다.'],
 ['자수정곰치',61,173,313,4.56,3.2,'#866db6','어두운 바위 굴 안에서 보라색 눈이 먼저 반짝인다.'],
 ['비단띠장어',63,183,331,4.6,2.8,'#4bb685','조류를 등지고 몸을 비틀어 좁은 틈을 지난다.'],
 ['물수정산갈치',65,249,445,4.77,2.3,'#70acce','긴 몸을 세워 헤엄치면 물속에 빛의 기둥이 선다.'],
 ['바늘빛학공치',66,133,220,4.35,4.3,'#8ec6be','수면 바로 아래에서 긴 턱으로 씨앗을 건져 올린다.'],
 ['바람비늘만새기',71,180,307,4.56,6.6,'#7cbc56','힘껏 뛰어오르는 순간 이마에 황금빛이 번진다.'],
 ['산호물결가다랑어',73,155,264,4.47,7.5,'#5483be','산호초를 따라 큰 원을 그리며 무리 지어 헤엄친다.'],
 ['은하수참다랑어',75,212,355,4.73,8.1,'#42669d','작은 점들이 등을 가로질러 길게 이어져 있다.'],
 ['풍차돛새치',77,234,405,4.79,4.5,'#477eb5','풍차를 향해 높이 솟은 등지느러미가 돛을 닮았다.'],
 ['꽃구름쥐가오리',83,220,382,4.74,5.6,'#657ba6','활짝 편 날개가 얕은 바다에 커다란 그림자를 드리운다.']
].map(([name,portrait,minCm,maxCm,power,density,color,note])=>({name,portrait,minCm,maxCm,power,density,color,note}));
waters.kuwaIsland=kuwaSpecies.map(row=>row.name);
for(const {name,minCm,maxCm,density} of kuwaSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}

// Shared by the browser and the authenticated game function. Replay the input
// coordinates instead of accepting a client-supplied hit count or win flag.
const KuwaFlight=(()=>{
 const duration=30000,capacity=8,goal=5,reload=300;
 const mod=(n,m)=>((n%m)+m)%m;
 const rows=[0,1,2,1,0,2,1];
 function noise(seed,id){
  let v=Math.imul(1597334677,id+127);
  for(let i=0;i<seed.length;i++)v=Math.imul(v^seed.charCodeAt(i),16777619);
  v=Math.imul(v^(v>>>16),0x45d9f3b);
  return ((v^(v>>>16))>>>0)/4294967296;
 }
 // Each five consecutive arrivals in a group carry two fruits, shuffled by
 // seed. There cannot be a long fruitless wait after collecting a pair.
 function hasFruit(seed,id){
  const group=Math.floor(id/5),first=Math.floor(5*noise(seed,group*2));
  const next=1+Math.floor(4*noise(seed,group*2+1));
  const index=mod(id,5);
  return index===first||index===(first+next)%5;
 }
 function frame(seed,ms,state=0){
  const key=String(seed),fastAt=typeof state==='number'?(state>=3?0:null):state.fastAt;
  const fast=fastAt==null?0:Math.max(0,ms-fastAt);
  const clock=(ms+.45*fast)/610+noise(key,800),last=Math.floor(clock);
  const wobble=Math.min(1,fast/360),reverse=noise(key,801)<.5;
  const birds=[];
  // Seven staggered crossings keep five to seven targets visible. The same
  // bird never yields a second fruit even if struck more than once.
  for(let i=0;i<7;i++){
   const id=last-i,slot=mod(id,7),row=rows[slot],q=(clock-id)/7;
   const phase=noise(key,id+240)*6.283,dir=(row===1)!==reverse?-1:1;
   const turn=q*12+phase;
   const dx=.016*Math.sin(turn)+wobble*.047*Math.sin(q*32+phase);
   const x=.5+dir*((q-.5)*1.18+dx);
   const y=.202+row*.145+.025*Math.sin(turn)+wobble*.021*Math.sin(q*36+phase);
   const size=.195+.045*noise(key,id+440);
   birds.push({id,slot,x,y,size,dir,fruit:hasFruit(key,id)&&!state.collected?.includes(id)});
  }
  return birds;
 }
 function hit(birds,shot){
  let best=null,distance=1;
  for(const bird of birds){
   // Ellipses are normalized to the same fixed 9:16 field on every device.
   const dx=(bird.x-shot.x)/(bird.size*.48),dy=(bird.y-shot.y)/(bird.size*.266);
   const d=dx*dx+dy*dy;
   if(d<=distance){best=bird;distance=d}
  }
  return best;
 }
 function evaluate(seed,shots){
  if(!Array.isArray(shots)||shots.length>capacity)throw Error('새총은 최대 8발까지 쏠 수 있습니다.');
  const state={hits:0,collected:[],fastAt:null,lastTime:null,lastBird:null,success:false,failed:false,reason:''};
  for(const shot of shots){
   const {t,x,y}=shot||{};
   if(state.success||state.failed||!Number.isSafeInteger(t)||t<0||t>=duration||
      (state.lastTime!==null&&t-state.lastTime<reload)||
      !Number.isFinite(x)||x<0||x>1||!Number.isFinite(y)||y<0||y>1)
     throw Error('새총 발사 기록을 확인해 주세요.');
   state.lastTime=t;
   const bird=hit(frame(seed,t,state),shot);
   state.lastBird=bird?.id??null;
   if(!bird)continue;
   if(!bird.fruit){state.failed=true;state.reason='flock';continue}
   state.collected.push(bird.id);
   if(++state.hits===3)state.fastAt=t;
   if(state.hits===goal)state.success=true;
  }
  if(!state.success&&!state.failed&&shots.length===capacity){state.failed=true;state.reason='empty'}
  return state;
 }
 return {duration,capacity,goal,reload,frame,evaluate};
})();

// The same replay runs for offline tests and inside the authenticated server.
// Quota and the character save share a single transaction at the caller.
const KuwaHunt=(()=>{
 function run(state,input,used,day,now=Date.now(),timing=null){
  const c=RPG.current(state);
  if(!c||input.expectedHero!==state.active||RPG.level(c)<130)throw Error('쿠와섬의 비밀은 Lv.130부터 도전할 수 있습니다.');
  if(input.op==='kuwaStart'){
   RPG.spendStamina(state,used,day);
   const seed=crypto.randomUUID();
   c.kuwaRun={id:input.requestId,seed,at:now};
   return seed;
  }
  if(input.op!=='kuwaFinish')throw Error('새총 도전 내용을 확인해 주세요.');
  const run=c.kuwaRun;
  if(!run||run.id!==input.runId)throw Error('이미 종료된 새총 도전입니다.');
  const result=KuwaFlight.evaluate(run.seed,input.shots),elapsed=now-run.at;
  if(elapsed<0||result.lastTime>elapsed+120)throw Error('새총 발사 시간을 확인해 주세요.');
  delete c.kuwaRun;
  // Permit the start response, closing animation and final POST to travel.
  // A late response cannot score a shot outside the 30 s flight window.
  if(elapsed>KuwaFlight.duration+9000)return 'timeout';
  if(!result.success)return result.reason||'timeout';
  const count=c.bag.kuwaFruit??0;
  if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(count+5))throw Error('열매 수량을 확인해 주세요.');
  c.bag.kuwaFruit=count+5;
  if(timing)timing.ms=result.lastTime;
  return 'kuwaFruit';
 }
 return {run};
})();

// Shared with the timed replay. Every entry is catchable, including the first.
// Portrait numbers remain stable when journal order changes. Size precedes grade.
const oceanSpecies = [
 // Name, portrait, length in cm, rush power, weight factor, colour, journal note.
 ['번개참다랑어',  1,224,347,3.15,11.5,'#48caff','무리가 방향을 틀면 옆구리에서 푸른 번개가 친다.'],
 ['은띠참다랑어',  2,233,359,3.19,11.8,'#bee2ff','넓은 은빛 띠가 꼬리에서 아가미까지 휘어 오른다.'],
 ['물안개참다랑어',3,218,332,3.01,11.4,'#91dbff','동이 트기 직전 엷은 물안개 아래로 모여든다.'],
 ['금점참다랑어',  4,228,351,3.08,11.7,'#ffda67','꼬리 앞에 늘어선 작은 지느러미가 금빛으로 빛난다.'],
 ['초승달참다랑어',5,237,364,3.26,11.9,'#87bfff','아가미 뒤에 초승달을 닮은 흰 무늬가 있다.'],
 ['물결참다랑어',  6,231,357,3.22,11.2,'#44f1ff','옆구리를 타고 흐르는 푸른 물결로 짝을 찾는다.'],
 ['금낫황다랑어',  7,193,294,2.82, 9.2,'#ffcd48','몸을 돌릴 때 긴 지느러미 두 개가 금낫처럼 휜다.'],
 ['햇살황다랑어',  8,207,321,2.91,10.4,'#ffe195','깊은 곳까지 내려가도 두 줄의 금빛이 남는다.'],
 ['새벽별황다랑어',9,205,315,2.97,10.3,'#ffeb92','수평선에 마지막 별이 남을 때 수면 위로 뛰어오른다.'],
 ['북두황다랑어', 10,212,329,3.05,10.1,'#73defa','등에 새겨진 일곱 별이 북극성이 있는 쪽을 가리킨다.'],
 ['흰줄가다랑어', 11,180,271,2.60, 9.6,'#caefff','작은 무리가 나란히 헤엄쳐 바다에 흰 선을 긋는다.'],
 ['별가루가다랑어',12,184,279,2.64, 9.8,'#7bcaff','밤바다에 별가루 같은 비늘을 흩뿌리고 지나간다.'],
 ['금실가다랑어', 13,186,285,2.73, 9.7,'#ffda71','가느다란 금빛 줄이 물살에 따라 구불구불 일렁인다.'],
 ['달그림자가다랑어',14,191,287,2.79,10.2,'#adaeff','달빛이 비친 배 그림자에 숨어 먹잇감을 노린다.'],
 ['비취날개다랑어',15,196,297,2.84, 9.4,'#41f2d6','긴 가슴지느러미를 펼치면 비취빛이 번진다.'],
 ['눈꽃날개다랑어',16,203,306,2.88, 9.6,'#d4f1ff','찬 해류에 실려 와 하얀 포말 속에서 날개를 편다.'],
 ['자수정눈다랑어',17,214,332,3.04,10.9,'#b49cff','깊은 바다의 희미한 빛까지 커다란 눈에 모은다.'],
 ['여명눈다랑어', 18,221,344,3.12,11.2,'#ffa363','거센 물살을 거슬러 해 뜨는 쪽으로 가장 먼저 나아간다.'],
 ['밤바다참다랑어',19,238,363,3.30,12.0,'#7190ea','달이 숨으면 검푸른 등이 밤바다 속으로 사라진다.'],
 ['북극성참다랑어',20,243,370,3.35,12.2,'#fff2a2','길을 잃은 뱃사람들이 이 무리를 따라 북쪽을 찾았다고 한다.'],

 ['푸른줄청새치', 21,262,418,3.66,4.3,'#53e2ff','먹잇감을 쫓을 때 푸른 세로줄이 한꺼번에 밝아진다.'],
 ['은실청새치',   22,249,391,3.54,4.1,'#a1c7ff','옆구리의 은빛 줄이 수면에 비친 별빛과 이어진다.'],
 ['보라안개청새치',23,268,423,3.70,4.2,'#a591ff','황혼의 마지막 빛을 받아 등지느러미가 보랏빛으로 물든다.'],
 ['해류청새치',   24,279,439,3.82,4.4,'#53f5dd','두 해류가 만나는 거친 물살에서 속도를 더 낸다.'],
 ['금모래청새치', 25,283,442,3.86,4.5,'#ffce71','금빛 반점이 꼬리까지 이어져 모래톱처럼 보인다.'],
 ['달무리청새치', 26,271,427,3.75,4.3,'#c0dfff','달이 뜨면 무리를 감싸듯 커다란 원을 그린다.'],
 ['은하돛새치',   27,244,378,3.52,3.7,'#8c9eff','활짝 편 돛 위로 작은 별들이 강을 이룬다.'],
 ['물빛돛새치',   28,230,369,3.40,3.6,'#68ecff','햇빛이 얇은 돛을 통과하면 푸른 점들이 드러난다.'],
 ['오로라돛새치', 29,246,386,3.57,3.8,'#ca83fb','파란빛과 보랏빛이 돛의 주름을 따라 번갈아 흐른다.'],
 ['금테돛새치',   30,252,397,3.62,3.9,'#ffda7e','파도 위로 금테 두른 돛을 내밀고 먹잇감을 몰아간다.'],
 ['흑진주녹새치', 31,285,451,3.90,4.8,'#6f9fcd','검은 등에서 진주처럼 은은한 광택이 난다.'],
 ['천둥녹새치',   32,296,463,3.96,4.9,'#70ccff','수면을 내리치는 육중한 몸통이 천둥소리를 낸다.'],
 ['서리백새치',   33,239,373,3.45,3.8,'#dffaff','한밤중에도 하얀 등지느러미가 서리처럼 빛난다.'],
 ['산호빛백새치', 34,248,385,3.56,3.9,'#ffaba7','먼 산호초에서 떠나온 무리가 따뜻한 물길을 따른다.'],
 ['바람깃청새치',35,235,367,3.42,3.7,'#73eacc','바람이 바뀌는 순간 수면을 스치듯 가속한다.'],
 ['유성청새치',36,250,393,3.60,3.8,'#98deff','수평선 아래로 뛰어들 때 하얀 꼬리 자국이 길게 남는다.'],
 ['달검황새치',   37,268,420,3.74,4.1,'#c2e3ff','달이 바다 한가운데 비칠 때 긴 칼끝을 드러낸다.'],
 ['태양황새치',   38,277,438,3.81,4.3,'#ffbf5f','해 뜨는 수평선을 향해 뻗은 주둥이에 금빛이 번진다.'],
 ['혜성황새치',   39,289,458,3.94,4.4,'#92b8ff','한 번의 도약으로 긴 다랑어 대열을 가로지른다.'],
 ['극광황새치',   40,302,475,4.00,4.6,'#69ffde','큰 무리의 끝을 지키며 긴 주둥이로 빛의 길을 가른다.']
].map(([name,portrait,minCm,maxCm,power,density,color,note])=>{
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 return {name,portrait,family:name.endsWith('다랑어')?'tuna':'billfish',
  minCm,maxCm,minKg:kg(minCm),maxKg:kg(maxCm),power,color,note};
});
if(typeof waters!=='undefined')waters.oceanLight=oceanSpecies.map(row=>row.name);
if(typeof profiles!=='undefined'){
 for(const {name,minCm,maxCm,minKg,maxKg} of oceanSpecies)profiles[name]=[minCm,maxCm,minKg,maxKg];
}

// Shared by the browser and the server. Only the server supplies reward rolls.
const OceanTrial=(()=>{
 'use strict';
 const location='oceanLight',rate=DarkTrial.rate;
 function wave(t){
  return (t>=30*rate&&t<38*rate)||(t>=60*rate&&t<68*rate);
 }
 function mass({minCm,maxCm,minKg,maxKg},cm,r){
  // Fit a length-weight curve to each species before applying its grade.
  const exponent=Math.log(maxKg/minKg)/Math.log(maxCm/minCm);
  return Math.round(minKg*(cm/minCm)**exponent*(.93+.14*r())*100)/100;
 }
 function prepareFight(g,row,r){
  // Tuna tire more slowly. Billfish have a stronger initial rush.
  if(row.family==='tuna')g.strength*=1.15;
  // Even an oversized Ultra can be saved by releasing the drag in time.
  g.needsDrag||=g.overload;
  g.overload=false;
  g.initial=g.distance=40+Math.round(8*r()+15*Math.log1p(g.fish.cm/220));
 }
 const engine=createFishingTrial({duration:90,course:{location,species:oceanSpecies,target:5,
  // Ocean has no normal grade. Champions take the rest of the roll.
  grades:{mega:.15,champion:.82,ultra:.03},previousGrades:{mega:.05,champion:.94,ultra:.01},
  rushMultiplier:1.3,mass,prepareFight,wave}});
 function weight(fish){
  return fish.reduce((sum,f)=>sum+Math.round(f.kg*100),0)/100;
 }
 function rewardXp(fish){
  let first=0,second=0;
  for(const item of fish){
   const xp=RPG.catchXp(item);
   if(xp>=first){second=first;first=xp}
   else if(xp>second)second=xp;
  }
  return first+second;
 }
 function settle(state,id,trace,abandoned=false,roll=Math.random,endTick){
  const ticket=state.trips?.[id],cfg=ticket?.dark;
  if(ticket?.loc!==location||cfg?.v!==2||cfg.context?.loc!==location||!state.crew[ticket.hero])
   throw Error('INVALID_OR_EXPIRED_PLAY');
  if(typeof abandoned!=='boolean')throw Error('INVALID_DARK_INPUT');
  // A forfeit pays wear up to its final input. Only a full replay can pay rewards.
  const run=engine.replay(cfg,trace,abandoned?(endTick??0):engine.ticks);
  const caught=abandoned?[]:run.caught,count=caught.length,completed=count>=engine.target;
  const wear=engine.settleWear(state,ticket,run.championWear);
  // Book progress follows the two catches that earn base XP, irrespective of total weight.
  const crew=state.crew[ticket.hero],bookXp=completed?RPG.fishingBookXp(crew,ticket.book,2):0;
  const xp=completed?rewardXp(caught)+bookXp:0,darkDrops=[];
  let forgeStones=0;
  if(completed){
   const find=cfg.find??1;
   for(const item of caught){
    const drops=RPG.rollOceanLoot(cfg,roll);
    if(roll()<RPG.oceanCompassChance*find)drops.push('oceanCompass');
    const piece=RPG.rollCursedGear(location,cfg.cursedFind??find,roll);
    if(piece)drops.push(piece);
    if(roll()<RPG.christopherRingChance(location,find))drops.push('christopherRing');
    darkDrops.push(...drops);
    if(roll()<RPG.forgeStoneChance(location)){forgeStones++;drops.push('forgeStone')}
    RPG.land(state,{...item,hero:ticket.hero,loc:location,kingdomDrops:drops,recoverWear:cfg.recoverWear,
     castRod:ticket.castRod,castReel:ticket.castReel,rodDestroyed:ticket.rodDestroyed,reelDestroyed:ticket.reelDestroyed});
   }
   crew.xp+=xp;
   RPG.grantPetXp(RPG.current(state),ticket.pet??cfg.angler.tripPet,xp);
  }
  delete state.trips[id];
  return {completed,count,target:engine.target,totalWeight:completed?weight(caught):0,
   ...wear,catches:completed?caught.sort((a,b)=>b.score-a.score):[],
   xp,bookXp,abandoned,moonScales:0,darkDrops,kingdomDrops:darkDrops,forgeStones};
 }
 const {rules,championChance,megaChance,ultraChance,rushMultiplier,duration,ticks,target,
  cooldown,entry,create,stage,step,soulReady,validButtons,replay}=engine;
 return {rules,championChance,megaChance,ultraChance,rushMultiplier,rate,duration,ticks,target,
  cooldown,entry,create,stage,step,soulReady,validButtons,replay,settle,wave,weight,rewardXp};
})();

waters.witchIsland=Object.keys(RPG.witchBossSources(waters));
// The specimen number is shared by the catalogue, the encounter pool and
// the portrait filename. Lengths and weights precede the Mega/Ultra roll.
const scientistSpecies=[
 // Name, cm range, power, density, colour, assembly record, field observation.
 ['포식왕 모비돈',320,480,5.85,10.0,'#2f4762','향유고래 머리·몸통·수평 꼬리 + 메갈로돈 턱·등지느러미','잠수하면 등지느러미가 사라지고, 선체를 두드리는 기계 심장 소리만 남는다.'],

 // 001–010  상어
 ['톱날철갑상어',182,316,5.08,6.7,'#55768d','톱상어 머리 + 철갑상어 몸통 + 참치 꼬리','선착장 말뚝에 남은 빗살 자국과 주둥이의 톱니 간격이 일치한다.'],
 ['망치날개상어',154,269,4.97,6.1,'#407eb3','귀상어 머리 + 청상아리 몸통 + 날치 가슴지느러미','수면을 박차고 나올 때 넓은 머리로 먼저 바람을 가른다.'],
 ['붉은돛백상어',171,294,5.02,8.2,'#cb5348','백상아리 머리 + 붉은돔 몸통 + 돛새치 등지느러미','해 질 무렵 작은 배로 오인한 박사가 이 녀석에게 구조 신호를 보냈다.'],
 ['쌍꼬리청상어',198,337,5.18,6.3,'#357ab5','청상아리 몸통 + 참치 꼬리 2개','두 꼬리가 엇박자로 움직이면 발밑에 작은 소용돌이가 생긴다.'],
 ['가시턱뱀상어',115,207,4.78,7.9,'#9b8449','뱀상어 머리 + 가시복 몸통 + 곰치 꼬리','몸을 부풀릴 때마다 턱 아래의 실밥이 팽팽해진다.'],
 ['등불악상어',160,282,4.96,6.9,'#396a87','아귀 발광기관 + 악상어 몸통','연구소의 야간 등불을 끄면 이마의 불빛을 세 번 깜빡인다.'],
 ['낫꼬리망치상어',220,369,5.23,4.3,'#547a9a','귀상어 머리 + 환도상어 꼬리','고개를 왼쪽으로 돌린 순간 오른쪽에서 긴 꼬리가 수면을 친다.'],
 ['황금비늘톱상어',144,251,4.92,7.2,'#c3973a','톱상어 머리 + 황금잉어 비늘 + 방어 꼬리','햇빛을 받으면 톱니 사이로 금빛 반점이 모래밭에 찍힌다.'],
 ['전격이빨상어',164,291,5.03,6.6,'#467b97','백상아리 턱 + 전기가오리 몸통','모래에 파묻힌 둥근 등판 위로 은빛 이빨 한 줄이 솟는다.'],
 ['칠성갑옷상어',178,303,5.06,7.7,'#596f83','칠성장어 입 + 철갑상어 골판 + 상어 몸통','둥근 입으로 배 밑에 매달리면 골판이 나무에 긁히는 소리가 난다.'],

 // 011–020  장어·곰치
 ['망치머리곰치',125,219,4.83,3.7,'#597966','귀상어 머리 + 곰치 몸통','몸이 쏙 들어가는 바위틈에도 머리가 걸려 늘 꼬리부터 숨는다.'],
 ['톱코전격장어',146,276,4.95,3.1,'#477d91','톱상어 주둥이 + 전기뱀장어 몸통','물속 쇠사슬에 톱니를 문지르면 파란 불꽃이 끝에서 끝으로 튄다.'],
 ['붉은날개곰치',132,231,4.85,3.6,'#b14d47','곰치 머리와 몸통 + 쏠배감펭 지느러미','굴 입구에 붉은 지느러미만 내밀고 산호처럼 가만히 있는다.'],
 ['철갑독장어',156,288,5.02,4.2,'#69806c','철갑상어 골판 + 바다뱀장어 몸통 + 독가시','몸을 둥글게 말면 골판 사이의 가시가 바깥을 향한다.'],
 ['쌍머리심해곰치',174,305,5.11,3.8,'#605881','서로 다른 곰치 머리 2개 + 붕장어 몸통','왼쪽 머리가 잠든 사이 오른쪽 머리가 굴 입구를 지킨다.'],
 ['등불이빨장어',127,234,4.87,3.2,'#4e666e','아귀 발광기관 + 곰치 턱 + 장어 몸통','발광기관을 아래로 늘어뜨려 제 턱의 그림자를 감춘다.'],
 ['칼날꼬리곰치',197,354,5.16,2.7,'#6795ab','곰치 몸통 + 갈치 뒷부분','꼬리의 은빛을 따라가던 작은 물고기가 반대편 입 앞에서 멈췄다.'],
 ['가시복뱀장어',103,195,4.74,3.5,'#ad9250','가시복 머리 + 뱀장어 몸통','겁을 먹으면 머리만 부풀어 긴 꼬리가 물 아래로 축 늘어진다.'],
 ['창턱바다장어',194,341,5.12,2.9,'#4d7891','황새치 주둥이 + 갯장어 몸통','모래에 주둥이를 박은 채 몸을 세우면 갈대처럼 흔들린다.'],
 ['검은돛곰치',162,286,5.01,3.6,'#404765','검은 곰치 몸통 + 돛새치 등지느러미','달빛이 비치는 밤이면 검은 돛 하나가 부두 아래를 오간다.'],

 // 021–030  가오리
 ['백상턱가오리',231,387,5.34,6.5,'#456380','백상아리 턱 + 대왕쥐가오리 몸통','넓은 날개가 배를 덮을 때 그늘 한가운데서 하얀 턱이 벌어진다.'],
 ['쌍독침가오리',139,244,4.89,5.1,'#c8a044','노랑가오리 몸통 + 독침 꼬리 2개','모래 위를 떠난 뒤에도 평행한 두 줄이 길게 남는다.'],
 ['망치눈전기가오리',159,273,5.03,6.8,'#4c8294','귀상어 눈과 머리 + 전기가오리 몸통','몸은 모래에 숨겼는데 양옆으로 멀찍이 떨어진 두 눈이 따로 깜빡인다.'],
 ['톱날날개가오리',177,302,5.07,5.7,'#658998','톱상어 주둥이 2개 + 가오리 양 날개','날갯짓 한 번에 양쪽 수초가 같은 높이로 잘려 나갔다.'],
 ['철갑방패가오리',158,271,4.99,8.2,'#778478','철갑상어 골판 + 홍어 몸통','가라앉은 방패를 건지려다 등에 박힌 다섯 줄의 골판을 보았다.'],
 ['등불심해가오리',162,283,5.01,6.3,'#3d4867','아귀 머리 + 검은 가오리 몸통','해저에 닿은 불빛이 넓어졌다 좁아지면 날개를 접고 있는 중이다.'],
 ['창코독가오리',170,297,5.05,5.6,'#ae894c','황새치 머리 + 노랑가오리 몸통','날카로운 코로 모래를 헤집고 날개로 작은 게들의 퇴로를 막는다.'],
 ['붉은가시가오리',111,205,4.79,7.1,'#c25649','쏠배감펭 독가시 + 홍어 몸통','등에서 솟은 붉은 가시가 물결을 따라 부채처럼 펼쳐진다.'],
 ['갈퀴꼬리가오리',218,378,5.24,4.2,'#4f7999','가오리 몸통 + 환도상어 꼬리','제 키보다 긴 꼬리를 휘둘러 작은 물고기를 날개 아래로 몰아넣는다.'],
 ['사익비행가오리',214,361,5.29,5.9,'#4985a6','대왕쥐가오리 날개 + 날치 날개 한 쌍','큰 날개로 물을 밀고 작은 날개로 바람을 타며 방파제를 넘어간다.'],

 // 031–040  참치·새치
 ['톱코참다랑어',172,299,5.07,8.4,'#3875a3','톱상어 머리 + 참다랑어 몸통','빠르게 헤엄칠수록 톱니마다 가느다란 거품 줄기가 뻗는다.'],
 ['철갑황새치',204,348,5.22,6.7,'#577a8b','황새치 머리 + 철갑상어 몸통','벽에 창끝이 박혀도 골판을 달그락거리며 뒤로 빠져나온다.'],
 ['쌍돛청새치',210,355,5.26,4.9,'#386aa2','청새치 몸통 + 돛새치 등지느러미 2개','앞돛을 접고 뒷돛을 펼치자 뱃머리 앞에서 직각으로 꺾었다.'],
 ['백상턱다랑어',179,298,5.08,8.6,'#415e8b','백상아리 턱 + 눈다랑어 몸통','커다란 눈으로 먹잇감을 좇다가 마지막 순간에만 넓은 턱을 연다.'],
 ['망치머리돛새치',191,327,5.15,5.1,'#4567a1','귀상어 머리 + 돛새치 몸통','몸을 기울이면 넓은 머리와 푸른 돛이 십자 모양을 이룬다.'],
 ['전격창새치',178,314,5.16,3.8,'#417c9e','황새치 주둥이 + 전기뱀장어 몸통 + 청새치 꼬리','번개가 칠 때면 창끝부터 꼬리까지 꿰맨 두 곳이 환해진다.'],
 ['가시등참다랑어',172,286,5.06,8.8,'#437ea1','참다랑어 몸통 + 가시복 등가시','가속할 때는 가시가 눕고 멈춰 설 때는 일제히 일어선다.'],
 ['사익황다랑어',145,249,4.95,7.8,'#588d83','황다랑어 몸통 + 날치 날개 4개','먼저 앞날개가 물을 가르고, 뒷날개가 수면에 금빛 자국을 남긴다.'],
 ['낫꼬리흑새치',235,395,5.31,4.4,'#3a4f6e','흑새치 몸통 + 환도상어 꼬리','검은 등판 뒤로 낫처럼 휜 꼬리가 한참 뒤에야 떠오른다.'],
 ['붉은이빨새치',200,343,5.19,5.4,'#b45950','곰치 턱 + 붉은돔 비늘 + 황새치 몸통','옆구리에서 반사된 붉은빛이 벌어진 이빨 사이까지 물들인다.'],

 // 041–050  복어·돔
 ['망치머리가시복',96,169,4.72,9.1,'#b89555','귀상어 머리 + 가시복 몸통','머리 양쪽 끝으로 수조 벽을 짚고 몸을 부풀리는 버릇이 있다.'],
 ['톱날독복',93,157,4.68,8.7,'#987860','톱상어 주둥이 + 자주복 몸통','작은 톱날로 굴 껍데기 이음새를 긁어 벌린다.'],
 ['철갑돌돔',121,207,4.82,9.8,'#67737f','돌돔 머리 + 철갑상어 골판','줄무늬를 따라 골판을 꿰매 둔 탓에 옆에서 보면 철창처럼 보인다.'],
 ['백상턱참돔',124,215,4.84,8.9,'#c77568','백상아리 턱 + 참돔 몸통','머리보다 넓은 턱으로 조개 바구니를 통째로 물고 달아났다.'],
 ['등불가시복',105,179,4.76,9.4,'#ab8056','아귀 머리와 발광기관 + 가시복 몸통','불빛이 비칠 때마다 벽에 가시 그림자가 해처럼 번진다.'],
 ['날개독가시돔',117,208,4.85,7.9,'#527986','감성돔 몸통 + 날치 날개 + 독가시','날개를 접어도 끝에 달린 가시만큼은 옆구리 밖에 남는다.'],
 ['쌍꼬리황금복',98,177,4.75,8.6,'#d3a83d','황복 몸통 + 참치 꼬리 2개','꼬리 두 개를 반대로 저어 몸을 제자리에서 빙글빙글 돌린다.'],
 ['전격돌돔',115,206,4.87,8.5,'#4c7588','돌돔 머리 + 전기가오리 몸통','물 밑에 숨은 채 부리처럼 생긴 이로 조개를 깨는 소리를 낸다.'],
 ['창코갑옷복',123,224,4.89,8.3,'#8d9867','황새치 주둥이 + 복어 몸통 + 철갑 골판','몸이 부풀면 골판이 벌어지고 사이사이 검은 매듭이 드러난다.'],
 ['붉은돛강담돔',127,229,4.88,8.4,'#b25e51','강담돔 몸통 + 붉은 돛새치 지느러미','등의 붉은 돛을 접자 점박이 무늬가 바위에 섞여 흔적도 없이 사라졌다.'],

 // 051–060  심해 괴물
 ['삼두심해아귀',201,336,5.27,6.8,'#685576','아귀 머리 3개 + 대형 곰치 몸통','세 입이 저마다 다른 먹이를 노리는 바람에 몸통이 매듭처럼 꼬이곤 한다.'],
 ['칠성흡혈아귀',109,198,4.85,7.7,'#8f4759','칠성장어 입 + 심해아귀 몸통','관측창을 닦아도 다음 날이면 동그란 입 자국이 한 줄씩 늘었다.'],
 ['쌍등불악귀어',134,226,4.91,7.2,'#695e95','아귀 발광기관 2개 + 송곳니고기 턱','불빛 두 개가 가까워지면 그 사이로 기다란 송곳니가 드러난다.'],
 ['철갑송곳니어',170,297,5.12,7.4,'#576480','송곳니고기 머리 + 철갑상어 몸통','앞니가 너무 길어 입을 다물면 아래턱의 홈에 꼭 맞게 들어간다.'],
 ['망치눈유령어',129,238,4.94,4.6,'#7896b0','귀상어 눈 + 투명한 심해어 몸통','멀리서는 두 눈만 떠다니지만 가까이 가면 몸을 꿰맨 검은 실이 보인다.'],
 ['톱날심해룡',247,416,5.38,2.8,'#4b7e92','톱상어 머리 + 산갈치 몸통 + 가시복 등가시','길게 늘어선 가시를 따라가다 배 반대편에서 톱날을 발견했다.'],
 ['전격등불아귀',169,313,5.17,4.1,'#575287','심해아귀 머리 + 전기뱀장어 몸통','먹이를 삼키고 나면 등불이 잠시 꺼지고 꼬리 끝만 보랏빛으로 빛난다.'],
 ['사안괴물곰치',155,261,5.04,6.9,'#775379','눈 4개 + 곰치 턱 + 아귀 몸통','위쪽 두 눈은 찌를, 아래쪽 두 눈은 바늘을 따라 움직인다.'],
 ['삼중턱악마어',197,324,5.29,8.4,'#824659','상어·곰치·아귀의 턱을 겹쳐 조립','첫 번째 턱이 물을 가르고 두 번째가 먹이를 붙들면 안쪽 턱이 끌어당긴다.'],
 ['백골갑옷산갈치',266,438,5.42,2.6,'#9bafbe','노출된 상어 골격 + 철갑 골판 + 산갈치 몸통','밤바다에서 뼈마디가 차례로 빛나며 해저로 내려가는 계단처럼 보인다.']
].map(([name,minCm,maxCm,power,density,color,parts,observation],portrait)=>{
 const family=portrait===0?'보스':['상어','장어·곰치','가오리','참치·새치','복어·돔','심해 괴물'][Math.floor((portrait-1)/10)];
 const number=String(portrait).padStart(3,'0');
 return {name,portrait,number,family,minCm,maxCm,power,density,color,parts,observation,boss:portrait===0,
  note:'조립 부위 · '+parts+'\n'+observation};
});
waters.scientistIsland=scientistSpecies.map(row=>row.name);
for(const {name,minCm,maxCm,density} of scientistSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}
// Portrait 000 is the solo boss. Lengths and weights are measured before
// the fishing model scales the individual catch to Mega or Ultra.
const volcanoSpecies=[
 // Name, min/max cm, power, weight factor, colour, field observation.
 ['화산왕 이그니온',345,498,6.18,10.2,'#b6171b','흑요석 왕관을 쓴 고대 실러캔스. 용암처럼 빛나는 비늘 사이에 불의 요정을 가둬 제 뜻대로 불을 썼다. 비늘을 두드리는 작은 소리는 요정의 구조 신호다.'],

 // 001–010
 ['불여울흉상어',157,275,5.14,6.1,'#df3a2e','붉은 여울을 옆으로 가를 때 물 위로 까만 지느러미 끝만 살짝 내민다.'],
 ['모루귀상어',234,393,5.49,6.8,'#c82e2c','대장간 모루처럼 너른 머리로 모래밭을 훑으며 숨어 있는 가오리를 찾는다.'],
 ['홍옥뱀상어',223,374,5.46,8.3,'#c32439','해 질 무렵 옆구리의 짙은 줄이 물결 그림자와 겹치면 눈앞에서도 자취를 감춘다.'],
 ['불채찍환도상어',266,445,5.62,4.3,'#ed4929','긴 꼬리로 수면을 내리치자 불씨처럼 반짝이는 물방울이 뱃전까지 날아왔다.'],
 ['흑요톱상어',164,292,5.23,5.9,'#ad2328','주둥이 가장자리의 톱니에 흑요석 가루가 반짝인다. 바닥을 긁어 새우를 몰아낸 흔적이다.'],
 ['불별고래상어',304,472,5.81,8.2,'#ce3536','밤마다 항구를 한 바퀴 돈다. 부두에 앉은 아이들이 등을 수놓은 불빛을 세다 잠들곤 한다.'],
 ['열풍청상아리',212,361,5.56,7.2,'#ed3830','화산에서 뜨거운 바람이 불어오면 배 앞을 가로질러 돛 높이까지 솟구친다.'],
 ['잿불백상아리',255,411,5.73,9.2,'#b52b29','붉은 물 아래서 입을 벌리는 순간 새하얀 이빨이 두 줄로 번쩍인다.'],
 ['석류표범상어',169,285,5.16,5.7,'#d84643','석류알 같은 반점이 있는 긴 꼬리를 둥글게 말고 검은 바위 위에서 낮잠을 잔다.'],
 ['화구마귀상어',196,322,5.39,5.3,'#bf3440','분화구 아래 물골에 긴 코를 내밀고 기다리다 미끼가 스치면 턱부터 튀어나온다.'],

 // 011–020
 ['불낫황다랑어',171,292,5.29,9.8,'#ea4130','낫처럼 휜 지느러미가 한꺼번에 수면을 뚫으면 바다에 불길이 줄지어 선다.'],
 ['화염돛새치',212,377,5.52,4.1,'#db2e25','물결을 따라 접혔다 펴지는 붉은 돛에 놀라 항구의 뱃사람들이 불종을 울린 적이 있다.'],
 ['적검황새치',238,398,5.64,4.5,'#bd252c','뜨거운 물살과 찬 물살이 맞닿는 선을 긴 칼끝으로 따라간다.'],
 ['불방패갈전갱이',166,292,5.37,10.6,'#d0372d','먹잇감을 발견하면 넓적한 옆구리를 방패처럼 세우고 바위 쪽으로 몰아붙인다.'],
 ['불화살꼬치삼치',159,276,5.29,5.1,'#ed4735','화살처럼 직선으로 내달린다. 갑판 아래로 지나간 뒤에야 붉은 물살이 두 갈래로 갈라진다.'],
 ['노을만새기',151,262,5.21,7.1,'#e84231','수면을 뛰어넘을 때마다 이마에서 꼬리까지 주홍빛 노을이 차오른다.'],
 ['홍련녹새치',246,419,5.67,4.8,'#ce233d','깊은 물속에서 돌진해 흩어 놓은 물보라가 붉은 연꽃처럼 둥글게 퍼진다.'],
 ['화산개이빨다랑어',186,313,5.46,9.4,'#ac2321','송곳니로 어부가 매단 밧줄을 끊어 놓고 그 뒤에 생긴 그늘에서 먹잇감을 기다린다.'],
 ['불띠가다랑어',142,251,5.14,9.1,'#dc3b35','무리가 뱃전에 바짝 붙어 달리면 배 아래로 굵은 불띠가 이어진다.'],
 ['홍관수탉고기',144,246,5.19,8.0,'#c9212b','새벽 첫 배가 닻을 올릴 무렵 닭 볏처럼 긴 등지느러미를 곧추세우고 나타난다.'],

 // 021–030
 ['불꽃쏠배감펭',98,183,4.96,8.5,'#f3522e','붉은 지느러미를 활짝 펼쳐 작은 물고기의 퇴로를 막고 바위틈까지 몰아간다.'],
 ['불왕관대왕바리',192,331,5.52,11.2,'#ba262e','머리에 왕관 무늬를 두른 바리다. 포구 아래 가장 큰 돌굴을 몇 대째 지키고 있다.'],
 ['화로참돔',131,225,5.11,11.0,'#db4540','비늘 한 장 한 장이 화로 속 숯불처럼 밝아졌다 어두워진다.'],
 ['노을줄퉁돔',124,217,5.08,9.7,'#ea4935','해가 산 너머로 넘어가면 옆줄을 맞춰 나란히 부두 기둥 사이로 들어온다.'],
 ['동백나비고기',86,166,4.86,8.2,'#e43a48','마을 앞바다에 동백꽃이 떨어지면 꽃잎 곁을 맴돌며 작은 입으로 콕콕 건드린다.'],
 ['숯불쥐치',104,192,4.99,8.6,'#b93126','가장 뜨거운 바윗골에 몸을 끼우고 등가시를 세워 거센 물살을 버틴다.'],
 ['산호불비늘돔',136,238,5.12,10.2,'#eb4742','앵무새 부리 같은 이빨로 산호 바위를 긁는 소리가 배 밑에서 또각또각 들린다.'],
 ['석류혹놀래기',172,293,5.36,10.5,'#cf3248','이마의 흠집을 본 대장장이는 해마다 같은 녀석이 돌아온다고 알아본다.'],
 ['불밤송이가시복',111,199,5.04,9.4,'#e24932','어선 그림자가 드리우면 몸을 잔뜩 부풀려 새빨간 밤송이처럼 떠오른다.'],
 ['불부채제비활치',118,208,5.07,8.8,'#cc3131','등지느러미와 뒷지느러미를 번갈아 접으며 부챗살처럼 천천히 방향을 바꾼다.'],

 // 031–040
 ['심홍대왕곰치',218,379,5.48,3.8,'#a51b2c','새 용암이 굳어 생긴 굴마다 머리를 들이밀어 보고 가장 깊은 곳에 터를 잡는다.'],
 ['홍비단리본장어',209,365,5.32,2.2,'#df2e46','붉은 비단 한 필을 풀어 놓은 듯 굽이치는 몸이 따뜻한 해류의 방향을 알려 준다.'],
 ['불침동갈치',182,315,5.25,2.8,'#ef4733','잔잔한 아침 바다에 바늘 끝 같은 주둥이만 내밀고 떠다니는 곤충을 기다린다.'],
 ['적동갈치',211,361,5.37,2.3,'#db3b23','수직으로 선 몸을 살짝 돌리면 막 두드려 편 구리판처럼 붉은 옆면이 번쩍인다.'],
 ['불뿔용곰치',172,309,5.38,4.6,'#b6272e','눈 위에 솟은 작은 뿔이 흔들리기 시작하면 어부들은 그물에서 손을 뗀다.'],
 ['벼락불전기가오리',133,235,5.24,8.1,'#d1312e','먹잇감을 덮친 자리에 섬광이 일고 검은 모래가 동그랗게 움푹 팬다.'],
 ['홍익매가오리',189,332,5.34,4.8,'#d32937','한쪽 날개 끝으로 수면을 스칠 때마다 매가 낮게 선회하듯 큰 원을 그린다.'],
 ['화산쥐가오리',255,422,5.68,6.4,'#ba2329','용암이 바다와 만나는 곳에서 피어오른 기포를 배에 잔뜩 달고 유유히 지나간다.'],
 ['노을부채가오리',152,274,5.23,5.5,'#ec4335','부채처럼 넓은 몸을 살랑거리며 검은 모래에 파묻히고 가느다란 꼬리만 남긴다.'],
 ['용골가래상어',188,338,5.41,5.9,'#bc2f26','납작한 머리 뒤로 솟은 등줄기가 물 위에서 보면 뒤집힌 배의 용골을 닮았다.'],

 // 041–050
 ['분화구대왕오징어',270,454,5.74,3.4,'#d32a36','긴 두 팔로 해저 분화구 가장자리를 짚고 뜨거운 물기둥을 타고 오른다.'],
 ['홍귀덤보문어',101,192,4.97,7.3,'#eb4750','귀처럼 생긴 지느러미를 번갈아 펄럭인다. 헤엄치는 모습을 보고 마을 아이들이 춤을 만들었다.'],
 ['노을갑오징어',119,214,5.08,8.1,'#e6402f','등에 노을빛 물결이 세 번 지나가면 긴 촉수 두 개가 미끼를 감싼다.'],
 ['불나선앵무조개',106,186,4.95,9.6,'#dd3f2b','어부는 껍데기의 붉은 나선을 보고 옛날 용암이 포구를 돌아 흐르던 길을 그려 보였다.'],
 ['홍련고리문어',93,176,4.94,7.8,'#e3313a','돌 틈에 숨은 몸은 새빨갛지만 위협을 느끼면 팔의 작은 고리들만 푸르게 빛난다.'],
 ['비단불흰꼴뚜기',121,217,5.12,6.2,'#eb5652','넓은 지느러미가 비단처럼 일렁인다. 산호초 위에서 뒤로 헤엄치며 무리를 이끈다.'],
 ['화산닭새우',115,207,5.13,6.7,'#e53c25','더듬이 두 개를 길게 뻗어 새로 솟은 바위 아래 숨을 틈을 더듬는다.'],
 ['불망치갯가재',102,184,5.15,6.4,'#df3b28','조개를 깨는 소리에 대장장이가 쏜살같이 뛰어나왔다. 이번에도 찾던 망치는 아니었다.'],
 ['흑요투구게',130,227,5.19,7.1,'#a62025','물 빠진 갯벌에 붉은 투구가 줄지어 움직인다. 지나간 자리에는 꼬리로 그은 선이 남는다.'],
 ['홍갑왕게',149,256,5.37,6.8,'#db3229','단단한 갑옷을 벗는 날에는 동료들이 둥글게 둘러서서 파도를 막아 준다.'],

 // 051–060
 ['불씨초롱아귀',131,243,5.32,8.6,'#ba212d','이마에 매단 불씨를 물결에 맞춰 흔든다. 어둠 속에서 보면 작은 배의 등불과 꼭 같다.'],
 ['용암독사고기',142,266,5.43,4.7,'#cf2423','길게 휜 송곳니 사이로 용암빛이 비치면 작은 물고기들이 일제히 몸을 낮춘다.'],
 ['불점샛비늘치',97,186,5.03,6.7,'#ec4a35','배를 따라 늘어선 불점으로 서로의 자리를 알린다. 수천 마리가 모이면 바닷속에 마을 하나가 생긴다.'],
 ['홍우산긴팔오징어',238,393,5.56,2.7,'#d63941','우산처럼 큰 지느러미 아래 긴 팔을 직각으로 늘어뜨린 채 바닥을 쓸며 나아간다.'],
 ['홍련주름상어',208,354,5.57,5.5,'#ae1622','꽃잎처럼 주름진 아가미를 벌리고 몸을 용수철처럼 감았다가 한순간에 튀어나간다.'],
 ['불도끼고기',103,197,5.09,6.1,'#d73226','옆에서 보면 붉은 도끼날이 선명하지만 정면에서는 가느다란 실 한 줄로 보인다.'],
 ['적갑성대',161,284,5.38,6.9,'#d63528','갑옷을 두른 채 지느러미 끝으로 바닥을 짚고 걷는다. 검은 모래에 발자국 세 줄이 찍혔다.'],
 ['불송곳은상어',187,336,5.47,4.5,'#cd3340','길고 뾰족한 코로 바위 틈새를 더듬는다. 흑요석 조각에 비친 자기 모습에 흠칫 놀라기도 한다.'],
 ['용암띠산갈치',286,461,5.69,2.5,'#ea3a34','수면 가까이 떠오르면 산을 타고 내려온 용암의 강이 바다 한복판까지 이어진 듯하다.'],
 ['태고의 홍옥실러캔스',226,382,5.71,9.9,'#a81422','마을에서 가장 오래된 벽화에 그려진 물고기다. 벽화 속 비늘은 화산이 깨어난 해부터 붉게 칠해졌다.']
].map(([name,minCm,maxCm,power,density,color,note],portrait)=>{
 const family=portrait===0?'보스':['상어','다랑어·새치','산호초','곰치·가오리','연체동물·갑각류','심해'][Math.floor((portrait-1)/10)];
 return {name,portrait,number:String(portrait).padStart(3,'0'),family,minCm,maxCm,power,density,color,boss:portrait===0,note};
});
waters.volcanoIsland=volcanoSpecies.map(row=>row.name);
for(const {name,minCm,maxCm,density} of volcanoSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}
// The four opponents never enter the catch pool. Each port fish has its own
// permanent journal key and borrows a matching painted portrait and jaw pose.
// Fields: name, portrait in rpg/island/fish, cm range, power, density, colour, observation.
const harborSpecies=[
 ['물동이전갱이',22,92,164,5.12,7.1,'#5aa6b3','우물에서 물동이를 채운 선원들이 잔교를 지날 때마다 발소리를 따라 헤엄친다.'],
 ['잔교농어',47,116,224,5.35,7.8,'#82a7ae','잔교 기둥 옆에 가만히 서 있다가 밀물에 떠오는 새우를 한입에 삼킨다.'],
 ['동전비늘참돔',31,109,198,5.37,9.1,'#d47b61','생선 시장 앞에서 몸을 기울일 때마다 비늘 한 장 한 장이 갓 찍어 낸 동전처럼 빛났다.'],
 ['닻줄감성돔',32,102,184,5.25,8.8,'#68889a','묵은 닻줄에 붙은 따개비를 깨물어 먹는다. 밤에 배 밑에서 딱딱 소리가 나면 이 녀석이다.'],
 ['선창다금바리',43,168,291,5.63,9.7,'#ad8b67','선창 아래 빈 포도주 통에 자리를 잡았다. 덩치가 더 커지면 어떻게 나올지 궁금하다.'],
 ['밧줄곰치',62,181,334,5.57,3.6,'#c5a35e','밧줄 더미에 머리를 올려놓고 낮잠을 잔다. 새로 온 갑판원이 하마터면 배에 묶을 뻔했다.'],
 ['부표가시복',55,86,155,5.18,11.2,'#d6ac41','깜짝 놀라 몸을 부풀린 채 수로의 부표 사이에 떠 있었다. 뱃사람들이 부표 수를 다시 셌다.'],
 ['모랫자루넙치',58,152,286,5.48,6.4,'#bc9268','모래를 뒤집어쓴 채 납작하게 엎드린다. 밀가루 포대가 터진 날에는 혼자만 갈색이었다.'],
 ['흰물살부시리',24,154,266,5.52,7.2,'#62a4a2','커다란 범선이 지나간 뒤 하얗게 일어난 물살 속에서 치어 떼를 몰아붙인다.'],
 ['은비늘삼치',27,143,251,5.43,5.1,'#81b4c8','경매 시작을 알리는 종이 울릴 무렵이면 은빛 줄무늬가 수면을 가른다.'],
 ['쾌속날치',30,76,149,5.22,5.6,'#4faebf','물 위로 뛰어올라 두 범선 사이를 단숨에 건넜다. 돛에 걸렸다가 갑판원의 도움으로 돌아가기도 한다.'],
 ['깃발만새기',72,142,269,5.53,6.4,'#c1c748','배마다 매단 깃발이 바람에 펄럭이면 똑같이 등지느러미를 세우고 뱃전을 따라 달린다.'],
 ['향료선황다랑어',74,172,296,5.68,8.1,'#e0ab3b','남쪽에서 후추와 계피를 싣고 오는 배를 따라왔다. 부두 아이들은 등에서 계피 향이 난다고 우긴다.'],
 ['원양참다랑어',75,185,329,5.73,8.8,'#4876a4','먼바다를 건넌 녀석답게 힘이 좀처럼 빠지지 않는다. 낚싯대를 쥔 두 손에 물집이 잡혔다.'],
 ['무역풍돛새치',77,196,362,5.74,4.2,'#35699a','첫 무역풍이 불면 항구 입구에서 푸른 돛을 펴고 상선들보다 먼저 바다로 나간다.'],
 ['뱃머리황새치',79,212,384,5.83,4.6,'#44899c','길게 뻗은 주둥이로 뱃머리를 톡 건드린다. 오래된 상선의 선수상 아래에 빗살 같은 흠집이 남았다.'],
 ['돛그늘쥐가오리',83,214,391,5.76,5.3,'#528da7','정오마다 하얀 돛이 남긴 그늘을 따라 느긋하게 날개를 젓는다. 배가 떠나면 다음 그늘로 옮겨 간다.'],
 ['망치머리귀상어',88,215,372,5.84,6.1,'#7197ac','조선소 앞 모래밭을 넓적한 머리로 훑는다. 목수가 못을 박을 때마다 꼬리로 장단을 맞췄다.'],
 ['길잡이고래상어',90,289,476,5.97,8.3,'#507995','등에 별자리처럼 흰 점이 흩어져 있다. 안개가 자욱한 날 이 녀석의 등을 따라가면 항구 입구가 나온다.'],
 ['귀향산갈치',65,294,507,5.88,2.6,'#8bb2bd','귀항하는 배 옆에 긴 은빛 띠가 나타났다. 로빈슨 선장은 고향이 가까워졌다는 징조라며 모자를 벗었다.']
].map(([name,portrait,minCm,maxCm,power,density,color,note],i)=>({
 name,portrait,minCm,maxCm,power,density,color,note,number:String(i+1).padStart(3,'0'),boss:false
}));
waters.tradeHarbor=harborSpecies.map(row=>row.name);
for(const {name,minCm,maxCm,density} of harborSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}

// The journal number is permanent. The portrait column is a separate index
// into the island paintings and their measured landing poses, as at the port.
const canalSpecies=[
 // Name, portrait, cm range, power, density, colour, field observation.
 ['거대 바다뱀',0,475,720,6.38,3.8,'#287f81','수문 양쪽에 걸린 검푸른 비늘을 따라가니 모두 한 몸이었다. 조드는 송곳니를 보고 한 발 물러서더니 가죽 조각은 꼭 챙겨 오라고 외쳤다.'],

 // 001–005
 ['회벽돌돔',34,109,192,5.52,9.1,'#8b8581','벽돌 틈으로 스며든 줄 알았다. 성벽에 비친 줄무늬가 꼬리를 흔들기 전까지는.'],
 ['문장깃대돔',4,85,157,5.33,8.6,'#d8af59','찢어진 군기 아래 긴 등지느러미가 나부낀다. 기사단 문장에 그려진 물고기가 바로 이 녀석이다.'],
 ['녹청혹돔',17,158,286,5.78,9.7,'#549384','물에 잠긴 청동 조각상에 이마를 문지른다. 투구 한쪽만 반질반질해진 까닭을 알았다.'],
 ['쇠못쥐치',8,94,168,5.42,8.5,'#5882ab','다리 밑에 등을 대고 가시를 세우면 영락없는 쇠못이다. 망치를 들고 온 목수가 한참을 웃었다.'],
 ['붉은술자리돔',13,78,142,5.29,8.1,'#98719f','투구에서 풀린 붉은 술 한 가닥을 두고 온 무리가 줄다리기를 한다. 투구 주인은 그늘에서 코를 골았다.'],

 // 006–010
 ['은갑방어',23,164,297,5.87,7.6,'#6c98ad','몸을 틀자 햇빛이 은빛 옆구리에 튕겨 나왔다. 한낮이면 성벽 위까지 물고기 모양의 빛이 달린다.'],
 ['사슬고등어',26,106,197,5.57,6.2,'#578799','한 마리가 방향을 틀면 뒤따르던 무리가 차례로 휜다. 물속에서 굵은 사슬을 감아 올리는 듯하다.'],
 ['수문정어리',28,81,151,5.31,5.4,'#90acb4','수문 아래로 드나드는 길을 귀신같이 안다. 조드는 이 녀석들에게도 통행료를 받을 궁리를 하고 있다.'],
 ['석궁날치',29,98,175,5.49,5.8,'#5a9eb9','물살을 박차고 날아 보초의 빈 화살통에 쏙 들어갔다. 양쪽 둑에서 동시에 웃음이 터졌다.'],
 ['흉갑돗돔',38,188,343,6.03,9.5,'#687d89','앞가슴의 단단한 비늘에 낚싯바늘이 휘었다. 검 한 자루만 찬 기사가 비늘 한 장을 얻자며 따라왔다.'],

 // 011–015
 ['회랑능성어',44,145,267,5.79,9.4,'#968668','아치가 드리운 그늘 사이를 느릿느릿 누빈다. 다음 기둥 뒤에 미끼를 내려 두니 어김없이 나타났다.'],
 ['보초붉바리',45,126,221,5.63,9.3,'#b66e5d','같은 돌구멍에 턱을 괴고 밤낮없이 오가는 배를 살핀다. 이 성에서 근무를 가장 잘 서는 보초다.'],
 ['방벽자바리',46,165,308,5.93,9.8,'#897967','허물어진 방벽에 둥지를 틀고 제 굴 앞에 굴러온 돌을 입으로 물어다 가지런히 쌓는다.'],
 ['파수종민어',48,147,268,5.77,8.1,'#a49a81','해 질 무렵 배 밑에서 둥둥 소리가 났다. 파수종을 치러 올라간 기사가 아직 밧줄도 못 잡았다는데.'],
 ['창끝성대',52,103,189,5.51,6.8,'#bb8267','모래밭에 제법 반듯한 점선이 남았다. 창자루로 짚으며 걸은 듯한 자국 끝에서 푸른 날개가 펼쳐졌다.'],

 // 016–020
 ['철퇴쏠배감펭',53,109,202,5.65,8.5,'#bb7256','가시를 활짝 편 채 철퇴 곁에 숨었다. 손잡이를 잡으려던 기사가 슬며시 검으로 무기를 바꿨다.'],
 ['투구거북복',56,93,172,5.48,10.7,'#6f9d96','버려진 투구에 들어가 눈구멍으로 밖을 내다본다. 빈 투구와 눈이 마주친 건 이번이 처음이다.'],
 ['석판가자미',59,138,253,5.76,6.2,'#af9778','발밑 석판 한 장이 느닷없이 헤엄쳐 갔다. 모래먼지가 가라앉자 잃어버린 동전 몇 닢이 드러났다.'],
 ['해자곰치',61,195,365,5.96,3.7,'#587b99','예전 해자와 수로가 만나는 구멍에서 머리만 내밀고 산다. 누군가 바다뱀이냐고 묻자 기사들이 고개를 저었다.'],
 ['쇠창살붕장어',64,215,392,5.83,3.1,'#8f9b9e','썰물 때 쇠창살 사이를 비집고 빠져나간다. 살이 통통하게 오른 가을에는 밀물이 올 때까지 꼼짝도 못 한다.'],

 // 021–025
 ['칼등갈치',69,238,436,5.89,2.4,'#9cb8c7','달이 뜨면 물속에 꼿꼿이 서서 작은 물고기를 노린다. 그날 밤 기사들은 검을 몇 번이고 다시 세었다.'],
 ['군기청새치',78,219,405,6.02,4.6,'#427e9f','해협에서 물살을 거슬러 올라온다. 푸른 등지느러미가 수문을 통과하면 뒤이어 정어리 떼가 쏟아진다.'],
 ['검집흑새치',80,251,442,6.09,4.8,'#4f647c','돌 틈에 긴 주둥이를 꽂고 가만히 쉬다가 먹잇감이 지나가면 검을 뽑듯 순식간에 몸을 돌린다.'],
 ['원형방패노랑가오리',81,164,302,5.78,5.2,'#b59a5a','노란 등이 수면에 떠오르자 방패만 든 기사가 제 방패를 물에 비춰 봤다. 크기까지 꼭 닮았다.'],
 ['톱날톱가오리',84,211,393,5.98,5.9,'#659b99','나무 수문 아래쪽에 길쭉한 홈이 팼다. 톱날 달린 주둥이를 좌우로 휘둘러 숨어 있던 새우를 꺼낸다.'],

 // 026–030
 ['수갑환도상어',89,284,484,6.12,4.5,'#6284a0','기다란 꼬리로 작은 무리를 둥글게 에워싼다. 고리가 닫히는 순간 채찍 소리가 돌벽 사이로 울렸다.'],
 ['은빛수염상어',86,195,351,5.94,6.6,'#8a9ca1','수염으로 돌 틈을 훑으며 밤새 먹이를 찾는다. 새벽이면 낚시하다 잠든 기사들의 미끼부터 살핀다.'],
 ['성채닭새우',94,95,176,5.44,6.8,'#c78249','성벽 꼭대기처럼 톱니가 돋은 껍데기를 벗었다. 빈 껍데기를 낚아 올린 기사가 온종일 크기를 자랑했다.'],
 ['녹슨갑옷꽃게',95,92,169,5.46,7.2,'#ad784b','철갑에 핀 녹과 등딱지 색이 똑같다. 기사가 갑옷을 털자 집게를 번쩍 들고 옆걸음으로 달아났다.'],
 ['수문장문어',99,178,335,6.04,4.9,'#6a728f','다리마다 열쇠를 하나씩 감고 있었다. 조드가 한참을 달래고서야 수문 열쇠 하나를 돌려받았다.']
].map(([name,portrait,minCm,maxCm,power,density,color,note],i)=>({
 name,portrait,minCm,maxCm,power,density,color,note,number:String(i).padStart(3,'0'),boss:i===0,
 family:i===0?'보스':['성벽','돌다리','회랑','해자','해협 입구','수문'][Math.floor((i-1)/5)]
}));
waters.knightCanal=canalSpecies.map(row=>row.name);
for(const {name,minCm,maxCm,density} of canalSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}

function registerCanalFish(data,art,poses){
 for(const {name,portrait,power,color,note,number,boss} of canalSpecies){
  const base=boss?null:descendantsSpecies[portrait-1][0];
  data[name]={power,color,max:profiles[name][3],note,number,islandStyle:boss?'eel':data[base].islandStyle};
  art[name]=boss?'rpg/canal/serpent.webp':art[base];
  if(boss)poses[art[name]]=[.9815,.3882,274,.994];
 }
}

// The journal follows the ship's course, then the descent to the wreck.
// Portrait references are independent of journal numbers and resolve in fish-art.js.
// Both the client and the authoritative catch rules use the final centimetre
// range here. Zahhak's 48–80 m already includes his Ultra size.
const nasrSpecies=[
 // Name, portrait, length range, power, density, accent, style, field note.
 ['심해의 폭군 자하크',null,4800,8000,6.65,.36,'#af443e','octopus','뱃전에 돋은 줄 알았던 둥근 자국들이 일제히 움직였다. 여덟 팔 중 하나가 풀리자 그 안에서 실종된 첫 배의 이름이 새겨진 널빤지가 떠올랐다.'],

 // 001–005
 ['맞바람날치','ghost/043',105,183,5.48,5.1,'#68b7bf','speed','바람을 정면으로 받으며 날개를 편다. 뱃머리를 스친 녀석이 한 바퀴 돌아 또 먼저 가고 있었다.'],
 ['비취물결만새기','island/071',186,340,5.77,6.2,'#239890','speed','파도 안쪽 푸른 벽을 타고 달린다. 파도가 깨지기 직전, 이마부터 꼬리까지 금빛이 번진다.'],
 ['흰비단돛새치','ghost/023',262,466,6.07,3.8,'#79aabd','speed','흰 돛을 달고 홀로 돌아오는 배를 봤다고 했다. 망원경으로 보니 돛 아래로 길쭉한 주둥이가 뻗어 있었다.'],
 ['먹줄가다랑어','island/073',149,267,5.66,7.8,'#3c788c','speed','나란히 헤엄칠 때는 옆구리의 줄이 한 치도 어긋나지 않는다. 배 밑에서 무리가 갈라지면 먹줄을 튕기는 소리가 난다.'],
 ['뜬닻개복치','island/060',222,387,5.89,12.3,'#9586ab','standard','큰바람이 지나가면 수면에 드러누워 쉰다. 녀석의 그늘에 배를 대고 쉬어 간 작은 고깃배도 있다.'],

 // 006–010
 ['은노날개다랑어','ocean/016',192,345,5.83,7.1,'#57c9bc','speed','긴 가슴지느러미 한 쌍으로 물살을 젓는다. 나스르의 배에서 가장 힘센 노잡이도 세 번 만에 손을 들었다.'],
 ['주홍깃청새치','ghost/019',243,432,6.01,4.1,'#387ca0','speed','등지느러미 끝이 줄지어 솟자 선장이 키를 틀었다. 그 뒤를 따라가면 해류가 둘로 갈라지는 자리에 닿는다.'],
 ['굽은칼꼬치고기','island/068',172,318,5.81,4.9,'#659e91','speed','배가 기울 때마다 은빛 칼날이 물 밖으로 튀어 올랐다. 뱃전에 늘어뜨린 밧줄 끝이 사선으로 잘려 있었다.'],
 ['별점등불상어','ghost/077',228,405,5.97,5.6,'#437e9a','speed','뱃바닥을 비추던 작은 별 하나가 오른쪽으로 돌더니 나머지도 따라 돌았다. 한 마리의 배에 달린 불빛이었다.'],
 ['풍랑깃상어','ghost/079',318,548,6.23,4.9,'#365d78','speed','바다가 가장 거칠 때 물 위로 긴 등지느러미를 세운다. 선원들은 그 끝이 가리키는 쪽에서 다음 파도가 온다고 했다.'],

 // 011–015
 ['진주비매가오리','island/082',216,382,5.86,5.4,'#447a89','flat','등에 흩어진 흰 점들이 한꺼번에 하늘로 솟구친다. 녀석이 물로 돌아가고 나서도 한참 동안 갑판에 비가 내렸다.'],
 ['쌍등잔홍어','glacier/31',171,316,5.74,6.4,'#bc803f','flat','가슴 양쪽의 둥근 무늬가 등잔 한 쌍을 닮았다. 밤새 제자리에서 배를 기다리는 듯 모래에 엎드려 있다.'],
 ['뇌운전기가오리','island/085',167,292,5.78,6.5,'#6066a0','flat','하늘에 구름 한 점 없는데 낚싯대를 잡은 손끝이 저렸다. 바로 발밑에서 잿빛 구름이 몸을 일으켰다.'],
 ['청록깃가오리','glacier/32',186,334,5.81,5.8,'#369f9d','flat','한 마리가 긴 꼬리를 세우면 뒤따르던 무리도 차례로 방향을 튼다. 맨 앞자리는 돌아가며 맡는다.'],
 ['침묵잠상어','glacier/08',329,565,6.25,5.4,'#50637e','speed','두 번의 교대가 끝날 때까지 배와 같은 속도로 헤엄쳤다. 세 번째 망꾼은 녀석이 꼬리를 딱 한 번 움직이는 걸 봤다.'],

 // 016–020
 ['석류빛금눈돔','island/039',121,208,5.57,9.2,'#c35254','standard','어두운 선창에 석류알이 한 줌 굴러다녔다. 등불을 들이대자 모두 두 알씩 짝을 지어 달아났다.'],
 ['공작깃성대','ghost/041',139,244,5.63,6.8,'#c38449','standard','지느러미를 활짝 펴자 늙은 상인이 품에서 수놓은 손수건을 꺼냈다. 고향에 두고 온 공작의 꼬리가 꼭 이랬다고 한다.'],
 ['닻가시둑중개','glacier/21',128,221,5.62,8.7,'#778599','grouper','녹슨 닻 사이에 얼굴만 내밀고 있다. 닻을 끌어올리니 가시에 낡은 밧줄을 감은 채 딸려 왔다.'],
 ['잿불쑤기미','island/051',119,211,5.59,9.5,'#ac6e65','grouper','불탄 배의 재가 쌓인 곳에 붉은 산호 한 가지가 남았다. 새우가 그 위에 앉자 산호가 입을 쩍 벌렸다.'],
 ['흑단이빨바리','ghost/067',231,407,6.02,8.8,'#396f70','grouper','부러진 돛대 속을 집으로 삼는다. 입구를 조금씩 갉아 넓힌 탓에 녀석의 나이는 나이테를 세듯 알 수 있다.'],

 // 021–025
 ['갈고리수염용어','ghost/053',278,467,6.08,2.9,'#437ea0','ribbon','아래턱의 수염으로 난파선 틈을 더듬는다. 오늘은 미끼를 빼먹고 내 바늘까지 수염에 걸어 갔다.'],
 ['쇠고리늑대고기','glacier/23',215,377,5.96,5.9,'#756191','grouper','뱃전의 쇠고리를 깨물고 버틴다. 목수가 새 고리를 달자 옆에서 입을 벌리고 차례를 기다렸다.'],
 ['황동점실러캔스','ghost/059',218,394,5.94,6.9,'#927449','grouper','황동 못이 박힌 키 옆에 숨어 있었다. 낡은 키를 건져 올리니 못의 절반이 천천히 헤엄쳐 사라졌다.'],
 ['비단보꼼치','glacier/46',108,187,5.49,7.9,'#c88287','standard','찢어진 비단 사이를 드나들며 알을 감싼다. 선원 하나가 헤진 소매를 잘라 물에 띄워 주었다.'],
 ['은실갈치','ghost/049',255,453,5.97,2.3,'#75a5b5','ribbon','가라앉은 상선의 두 동강 난 선체 사이를 오간다. 위에서 내려다보면 은실로 틈을 꿰매는 것 같다.'],

 // 026–030
 ['계피무늬갑오징어','island/097',144,256,5.69,5.4,'#b9794e','squid','계피 껍질처럼 말린 무늬가 등 위로 일렁인다. 향신료 상자 속에 숨을 때는 글씨까지 흉내 낸다.'],
 ['유리잔한치','island/098',129,238,5.67,3.7,'#72b8c0','squid','투명한 몸 안으로 마지막에 삼킨 새우가 보였다. 마주 보던 새우도 뒤늦게 상황을 알아차린 눈치였다.'],
 ['상아결앵무조개','island/100',98,171,5.47,8.6,'#bc8e60','standard','껍데기의 방마다 공기를 채워 깊이를 맞춘다. 어린 조개들은 저마다 방을 하나씩 비우고 어미 곁으로 가라앉았다.'],
 ['홍옥수염새우','island/093',87,152,5.43,5.9,'#ce675c','standard','실처럼 긴 수염을 흔들어 서로의 위치를 알린다. 어둠 속에서 한 마리가 멈추면 뒤따르던 수백 마리도 멈춘다.'],
 ['남보석나비성대','ghost/045',134,231,5.61,6.4,'#786db4','standard','파란 보석을 잔뜩 박은 부채 한 쌍이 바닥을 쓸었다. 부챗살 사이로 모래가 빠지면 작은 게만 남는다.'],

 // 031–035
 ['서릿점등가시치','glacier/47',175,322,5.78,3.3,'#426e93','eel','찬물이 솟는 바위틈에 몸을 감는다. 등에 박힌 하얀 점들이 물결칠 때면 표층의 물도 금세 차가워진다.'],
 ['나침반긴꼬리대구','glacier/49',168,305,5.76,4.5,'#54879b','ribbon','무리가 머리를 맞대고 둥글게 돈다. 바늘 같은 꼬리 하나만 늘 같은 쪽을 향해 있어 선장이 뱃길에 표시해 두었다.'],
 ['녹주석민태','glacier/51',153,271,5.68,4.6,'#39958e','ribbon','바닥에 드리운 그림자가 몸보다 몇 배나 크다. 초록 눈으로 올려다본 뒤 긴 꼬리 끝으로 모래 위의 제 그림자를 지운다.'],
 ['야경샛비늘치','glacier/19',92,163,5.46,6.3,'#427ccd','standard','밤마다 불빛을 두 번씩 깜빡이며 올라온다. 당직을 서던 막내가 등불로 답하자 그날은 새벽까지 곁에 남았다.'],
 ['자줏빛종대구','glacier/48',166,296,5.73,6.5,'#976095','standard','배 깊은 곳에서 울리는 낮은 소리로 짝을 찾는다. 바람이 잠깐 멎었을 때 가라앉은 배의 종소리가 들린 까닭이다.'],

 // 036–040
 ['칠성톱니돔','dark/002',128,229,5.64,8.9,'#6386ac','standard','옆구리의 별무늬를 따라가던 치어가 순식간에 사라졌다. 별자리 끝에 톱니가 두 줄이나 돋아 있다.'],
 ['푸른심지송곳니','dark/011',157,288,5.82,4.8,'#368694','speed','푸른 선이 꼬리에서 아가미까지 타들어 간다. 불빛이 턱에 닿을 때 녀석이 튀어나온다는 걸 두 번째에야 알았다.'],
 ['금테도끼어','dark/021',136,243,5.72,7.4,'#bd8048','standard','몸을 살짝 틀면 날카로운 배 가장자리에만 금빛이 돈다. 동전을 주우려던 게가 집게발을 붙들고 달아났다.'],
 ['항로등초롱아귀','dark/031',201,365,5.96,7.9,'#4677a4','grouper','어두운 밤에 푸른 불빛을 따라 키를 돌리면 같은 자리를 맴돌게 된다. 이 녀석은 제 집에서 한 뼘도 벗어나지 않는다.'],
 ['해무수염아귀','ghost/027',182,331,5.89,8.2,'#53877c','grouper','턱 아래 늘어진 수염으로 고운 펄을 일으킨다. 물속에 피어오른 안개가 걷히면 아귀 한 마리만 남는다.'],

 // 041–045
 ['핏빛댕기산갈치','ghost/051',321,559,6.15,2.1,'#aa5264','ribbon','붉은 댕기 같은 등지느러미가 몇 길이나 이어진다. 댕기가 수면에 닿던 날, 해구 아래에서 거대한 무언가가 뒤척였다.'],
 ['구리사슬장어','glacier/22',246,432,5.99,3.2,'#518976','eel','닻줄을 따라 감긴 녹슨 사슬이 매듭을 하나씩 풀었다. 줄 끝에 남은 건 둥근 빨판 자국뿐이었다.'],
 ['황금띠리본장어','island/063',237,418,5.94,2.7,'#3b9289','eel','평소에는 바위 구멍에서 노란 콧등만 내민다. 오늘은 구멍마다 검은 물이 차올라 모두 몸을 빼고 있었다.'],
 ['찢긴돛늑대고기','ghost/065',205,364,5.92,6.6,'#7e5974','grouper','찢긴 돛 조각을 물고 한참을 놓아주지 않았다. 펼쳐 보니 나스르의 문장이 반만 남아 있었다.'],
 ['적신호송곳니','dark/017',186,338,5.93,4.2,'#bd4d54','speed','등줄기에 붉은빛이 켜지는 건 더 큰 포식자를 만났을 때다. 어느새 배 아래 온 바다가 붉게 물들었다.'],

 // 046–050
 ['그을음줄범상어','ghost/075',307,534,6.22,5.3,'#687389','speed','검은 줄 사이로 하얀 고리 모양의 흉터가 이어졌다. 가장 작은 흉터에도 나스르의 방패가 쏙 들어갔다.'],
 ['파도턱백상어','ghost/073',353,592,6.31,5.8,'#43798b','speed','파도를 갈라 날치 떼를 쫓던 녀석이 갑자기 방향을 틀었다. 뱃머리 너머에서 상어보다 굵은 팔이 솟았다.'],
 ['녹등심해아귀','dark/037',221,397,6.03,7.7,'#669456','grouper','초록 등불을 길게 늘어뜨리고 바닥을 훑는다. 불빛이 닿는 자리마다 깊고 둥근 구덩이가 두 줄로 파여 있다.'],
 ['재바람날개치','dark/048',175,328,5.87,4.3,'#75739a','speed','검은 먹물 기둥을 타고 수면까지 치솟는다. 날개를 털자 흰 돛 위로 까만 빗방울이 후두둑 떨어졌다.'],
 ['잔불긴턱아귀','ghost/031',233,416,6.11,6.8,'#ba5a40','grouper','해구 깊은 곳에 남은 마지막 불빛. 희미한 불 아래로 눈 하나가 떠졌다. 아귀 한 마리가 그 눈동자 안에 고스란히 비쳤다.']
].map(([name,portrait,minCm,maxCm,power,density,color,islandStyle,note],i)=>({
 name,portrait,minCm,maxCm,power,density,color,islandStyle,note,number:String(i).padStart(3,'0'),boss:i===0,
 family:i===0?'보스':['바람길','뱃머리','배 아래','침몰한 선창','부러진 용골','흩어진 화물','찬물층','등불의 바다','먹물 경계','해구'][Math.floor((i-1)/5)]
}));
waters.nasrSea=nasrSpecies.map(row=>row.name);
for(const {name,minCm,maxCm,density} of nasrSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}

// The six flocks follow the order of the plates in souls/fish.
// Name, length in cm, body density, jaw height, naturalist's field note.
const soulSpecies=[
 ['백익다랑어',184,361,1.6,.66,'긴 날개를 접으면 구름 한 장도 흔들지 않고 하늘을 가로지른다.'],
 ['장미빛천사잉어',71,139,2,.59,'흰 깃이 분홍으로 물들 때마다 어디선가 장미 향이 났다.'],
 ['성가은줄돔',49,97,2.6,.58,'세로줄을 따라 흐르는 바람이 세 음으로 화음을 낸다.'],
 ['새벽비단베타',32,76,1.7,.58,'비단처럼 펼친 꼬리에 첫 햇살을 받아 새벽을 알린다.'],
 ['성운수염고래',620,1290,.9,.55,'구름 아래로 늘어뜨린 긴 수염을 선원들은 단비로 착각했다.'],
 ['은종메기',85,163,1.5,.65,'수염 끝의 이슬 두 방울이 만나면 은종 소리가 울린다.'],
 ['수호백상어',303,583,1.1,.62,'길을 잃은 치어 떼가 집을 찾을 때까지 한 바퀴씩 곁을 돈다.'],
 ['백야날치',48,92,.8,.69,'별빛을 모은 날개 덕에 해가 져도 한동안 그림자가 남는다.'],
 ['순백월광돔',67,137,2.4,.67,'초승달을 따르던 한 쌍이 보름날에야 다시 만났다.'],
 ['성문바리',128,248,2.2,.59,'둥근 반점을 세어 보니 미카엘의 문에 새겨진 별과 꼭 같았다.'],
 ['여명꽃놀래기',51,106,2.1,.68,'새벽마다 가장 먼저 일어나 태양의 문 앞에서 지느러미를 편다.'],
 ['해무리복',52,104,3.7,.56,'몸을 부풀리고 햇빛에 비치면 작은 해무리가 생긴다.'],
 ['일광검새치',238,527,.86,.67,'긴 주둥이에 비친 햇살 한 줄기가 안개를 두 갈래로 갈랐다.'],
 ['홍염황금잉어',89,184,1.8,.61,'젖은 날개에서도 불씨가 피어올랐다. 손바닥에 닿자 따뜻했다.'],
 ['불꽃갈기쏠배감펭',54,113,2.2,.69,'낙조의 마지막 불씨를 등에 심고 밤새 구름밭을 지킨다.'],
 ['석양공작어',41,87,1.6,.62,'꼬리를 펼쳐 낮을 붙들지만 해는 늘 꼬리 끝으로 빠져나간다.'],
 ['흑점고래상어',510,978,1,.71,'해를 가로지를 때 날개 사이로 수백 개의 작은 해가 비쳤다.'],
 ['태양수염메기',118,235,1.8,.67,'해 뜨기 직전 수염부터 붉게 달아오르는 하늘의 해시계다.'],
 ['적양불상어',266,529,1.3,.68,'물어뜯긴 구름의 가장자리에 한참 동안 붉은 노을이 남는다.'],
 ['금빛일륜어',72,152,1.6,.54,'해를 등지고 도는 무리가 커다란 황금 고리를 그렸다.'],
 ['북두칠성다랑어',165,327,1.55,.63,'옆구리의 일곱 점에는 길을 잃은 선원들의 기도가 담겨 있다.'],
 ['은하비단잉어',79,142,1.9,.64,'보랏빛 꼬리를 저을 때마다 작은 별들이 오래 떠 있었다.'],
 ['초승달깃돔',51,105,2.2,.6,'달이 보이지 않는 밤이면 제 몸의 달무늬로 동료를 부른다.'],
 ['밤하늘혹등고래',708,1394,.92,.54,'밤새 들리던 낮은 노랫소리는 별 사이를 건너는 고래의 인사였다.'],
 ['별무리동자개',56,114,1.8,.68,'수염으로 별빛의 떨림을 더듬어 가장 조용한 구름을 고른다.'],
 ['유성청상아리',203,412,1.2,.51,'푸른 꼬리 한 번에 하늘을 건너며 짧은 유성우를 남긴다.'],
 ['견우별날치',36,81,.86,.6,'일 년에 한 번 은하수 건너편으로 날아갔다가 둘이 돌아온다.'],
 ['심야청금바리',132,255,2.05,.62,'한밤의 구름 속에서 금빛 테두리만 떠다니는 듯 보인다.'],
 ['새별홍연어',92,179,1.3,.64,'먼 별까지 다녀온 뒤에도 태어난 구름 냄새를 기억한다.'],
 ['오로라꼬리베타',29,68,1.6,.6,'밤하늘에 번지는 오로라를 그대로 꼬리에 담았다.'],
 ['청옥황줄돔',62,121,2.4,.56,'푸른 수정 날개가 맞부딪히며 맑고 짧은 소리를 냈다.'],
 ['석류석다금바리',135,264,2.15,.61,'옆구리마다 붉은 빛이 익으면 따뜻한 구름으로 떠난다.'],
 ['빙정검새치',235,465,.92,.65,'얼음 결정이 맺힌 부리로 구름 사이에 반듯한 길을 낸다.'],
 ['무지개금룡어',86,164,1.7,.52,'날개에 빛을 통과시켜 보니 갑판에 일곱 빛깔 물결이 일었다.'],
 ['홍수정가시감펭',57,122,2.15,.65,'맑은 가시마다 장밋빛 작은 구름이 하나씩 갇혀 있다.'],
 ['녹주석참치',176,337,1.5,.62,'초록빛 결정이 바람을 쪼개어 뒤따르는 치어를 감싼다.'],
 ['금강석가시복',48,99,3.5,.57,'놀라면 반짝이는 가시로 온몸을 덮어 별 하나가 된다.'],
 ['자수정해마',38,79,1.3,.45,'작은 꼬리를 긴 빛줄기에 감고 거꾸로 잠든다.'],
 ['청금강상어',215,436,1.15,.55,'투명한 등지느러미 너머로 지나간 하늘이 한 번 더 보였다.'],
 ['오색광범고래',446,872,1.3,.6,'크리스탈성에서 길을 잃은 빛을 모아 날개에 달았다.'],
 ['이슬민트고등어',58,122,1.5,.65,'새벽 이슬을 꼬리에 매달아 메마른 구름에 나른다.'],
 ['벚꽃수염잉어',78,148,1.9,.63,'수염 사이로 꽃잎이 진다. 떨어진 꽃잎은 다시 비늘이 된다.'],
 ['라일락줄돔',49,97,2.3,.54,'보랏빛 날갯짓을 따라가면 구름에 핀 라일락 숲에 닿는다.'],
 ['복숭아빛돔',75,139,2.3,.63,'부드러운 빛이 부푼 뺨에 맺혀 구름 정령들의 길을 밝힌다.'],
 ['산들바람날치',47,92,.85,.64,'한쪽 날개만 살짝 기울여도 바람이 가려는 곳을 알아낸다.'],
 ['달맞이솜메기',81,172,1.6,.63,'초저녁 구름 위로 수염을 빼꼼 내밀고 달이 뜨기를 기다린다.'],
 ['수국구름바리',117,225,2.15,.59,'등 위의 꽃무늬는 비가 올수록 짙고 푸르러진다.'],
 ['꽃잎비단금붕어',34,71,1.7,.59,'살구빛 꼬리 끝에서 작은 봄바람이 피어났다.'],
 ['화령용어',182,362,1.25,.61,'꺼진 등불 곁을 스치자 심지에 다시 불이 붙었다.'],
 ['뇌운마상어',244,496,1.15,.58,'우레가 울리기 직전 황금빛 번개가 날개 뼈를 타고 흐른다.'],
 ['창공황제새치',268,545,.9,.62,'머리 위로 드리운 넓은 날개가 구름의 꼭대기를 가리킨다.'],
 ['하늘눈긴수염고래',825,1584,.9,.49,'구름층마다 남겨 둔 노랫소리로 하늘의 깊이를 잰다.'],
 ['푸른성벽철갑어',143,282,1.4,.58,'날개 아래 겹겹이 포갠 비늘에는 오래된 왕국의 문양이 남았다.'],
 ['황혼등불아귀',137,275,2.1,.63,'작은 등불이 안개를 비추자 그 속에서 별자리 하나가 움직였다.'],
 ['금관참다랑어',207,398,1.52,.61,'금빛 볏을 낮추면 뒤따르던 무리가 일제히 방향을 튼다.'],
 ['붉은천문바리',145,283,2.1,.57,'구름의 문이 열릴 때마다 몸에 새겨진 붉은 고리가 하나씩 빛난다.'],
 ['백금비룡장어',310,672,.49,.5,'몸을 똬리 틀어 만든 고리 안으로 바람이 소용돌이친다.'],
 ['천궁별가오리',242,485,1.24,.53,'고요히 날개를 펼치자 그 아래로 작은 밤하늘이 생겨났다.'],
 ['천해점박이고래상어',588,1137,1.02,.54,'구름의 바다를 건너며 등에 맺힌 별가루를 먼 곳까지 옮긴다.'],
 ['북극성황금철갑어',175,349,1.42,.58,'긴 여행을 마친 밤, 이 물고기의 코끝은 우리 집을 향하고 있었다.']
].map(([name,minCm,maxCm,density,jaw,note],i)=>({
 name,minCm,maxCm,density,jaw,note,number:String(i+1).padStart(3,'0'),
 family:['천사어','태양어','은하어','수정어','정령어','천공어'][Math.floor(i/10)],
 color:['#ebdfbd','#ff9654','#738de9','#71cfed','#efb5db','#b9b1ef'][Math.floor(i/10)],
 power:Math.round((5.55+Math.min(.88,maxCm/650)+(i%5)*.06)*100)/100
}));
waters.lostSouls=soulSpecies.map(row=>row.name);
for(const {name,minCm,maxCm,density} of soulSpecies){
 const kg=cm=>Math.round(cm**3*density/10000)/100;
 profiles[name]=[minCm,maxCm,kg(minCm),kg(maxCm)];
}
// A shared fishing ground, never a second journal for the same discoveries.
Object.defineProperty(waters,'homecoming',{value:[...new Set(Object.values(waters).flat())],enumerable:false});
function registerSoulFish(data,art,poses){
 for(const {name,power,color,note,family,number,jaw} of soulSpecies){
  data[name]={power,color,note:family+' · '+note,number,max:profiles[name][3]};
  art[name]='rpg/souls/fish/'+number+'.webp';
  poses[art[name]]=[.035,jaw,86,1];
 }
}

const selectableBosses=Object.fromEntries(Object.entries(waters)
  .filter(([location])=>location!=='lostSouls'&&location!=='tradeHarbor'&&location!=='descendantsSea'&&location!=='darkSea'&&location!=='poseidonSea'&&location!=='kuwaIsland'&&location!=='oceanLight')
  .map(([location,pool])=>[location,location==='witchIsland'?pool:location==='blackRoad'?blackRoadBosses:pool.slice(0,(location==='scylla'||location==='crystalCastle'||location==='glacierRoad')?2:1)]));
const resetTime=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const resetDateTime=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
function resetTimestamp(value){
  if(typeof value!=='string'||!resetDateTime.test(value))return null;
  const stamp=Date.parse(value+':00+09:00');
  if(!Number.isFinite(stamp)||new Date(stamp+9*3600000).toISOString().slice(0,16)!==value)return null;
  return new Date(stamp).toISOString();
}

const cors = {
  'Access-Control-Allow-Origin': 'https://lee36848759-hub.github.io',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey',
  'Vary': 'Origin',
};
function response(body: unknown, status=200) { return new Response(JSON.stringify(body), {status,headers:{...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}}); }
const SESSION_SECONDS = 2 * 60 * 60;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const encoder = new TextEncoder();
type Member = { id: string, nickname: string, canResetQuota: boolean };

function decodePart(value: string) {
  if (!/^[\w-]+$/.test(value)) throw Error('Invalid encoding');
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function encodePart(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}
function encodeJson(value: object) { return encodePart(encoder.encode(JSON.stringify(value))); }
async function signingKey() {
  const secret = Deno.env.get('BABA_GAME_SIGNING_KEY');
  if (!secret) throw Error('SERVER_KEY_NOT_CONFIGURED');
  return crypto.subtle.importKey('raw', encoder.encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);
}

async function verifiedMember(token: unknown, kind: 'launch' | 'session', key: CryptoKey): Promise<Member> {
  const isLaunch = kind === 'launch';
  const failure = isLaunch ? 'INVALID_OR_EXPIRED_LAUNCH_TOKEN' : 'GAME_SESSION_EXPIRED';
  try {
    if (typeof token !== 'string' || token.length > 4096) throw Error();
    const parts = token.split('.');
    if (parts.length !== 3) throw Error();
    const [h, p, sig] = parts;
    const valid = await crypto.subtle.verify('HMAC', key, decodePart(sig), encoder.encode(h + '.' + p));
    if (!valid) throw Error();
    const header = JSON.parse(new TextDecoder().decode(decodePart(h)));
    const claims = JSON.parse(new TextDecoder().decode(decodePart(p)));
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'HS256' || header.typ !== 'JWT' || claims.status !== 'active'
        || claims.iss !== (isLaunch ? 'team-baba-gas' : 'baba-game-edge')
        || claims.aud !== (isLaunch ? 'baba-game' : 'baba-game-session')
        || typeof claims.sub !== 'string' || !claims.sub || !Number.isInteger(claims.iat) || !Number.isInteger(claims.exp)
        || claims.iat < Date.parse('2026-12-15T06:05:20Z') / 1000
        || claims.iat > now + 30 || claims.exp <= now || claims.exp <= claims.iat
        || claims.exp - claims.iat > (isLaunch ? 300 : SESSION_SECONDS)) throw Error();
    return {id: claims.sub, nickname: String(claims.nickname || '회원').slice(0, 50), canResetQuota: claims.canResetQuota === true};
  } catch {
    throw Error(failure);
  }
}

async function openSession(member: Member, key: CryptoKey) {
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_SECONDS;
  const claims = {iss: 'baba-game-edge', aud: 'baba-game-session', sub: member.id, nickname: member.nickname,
    status: 'active', canResetQuota: member.canResetQuota, iat: now, exp: expiresAt};
  const unsigned = encodeJson({alg: 'HS256', typ: 'JWT'}) + '.' + encodeJson(claims);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(unsigned));
  return response({ok: true, sessionToken: unsigned + '.' + encodePart(new Uint8Array(signature)), expiresAt});
}

// Only the verified account can address its mailbox. Database identifiers,
// request receipts and the other member's profile are never sent to clients.
async function mailPending(db,m){
  const {data,error}=await db.rpc('baba_mail_pending',{m});
  if(error)throw error;
  return data===true;
}
// Notice mail creates rewards. Only the signed administrator action reaches
// this RPC. Recipients are determined from the game roster in the transaction.
async function handleAdminMail(db,member,input){
  const invalid=()=>response({error:'공지 내용과 보상 수량을 확인해 주세요.'},400);
  if(input.op==='preview'){
    const {data,error}=await db.rpc('baba_mail_audience');
    if(error)throw error;
    return response({ok:true,total:data.total,roster:data.roster});
  }
  const {requestId,roster,coins=0,items=[],body=''}=input;
  const amount=x=>Number.isSafeInteger(x)&&x>=0&&x<=2147483647;
  if(input.op!=='send'||typeof requestId!=='string'||!uuid.test(requestId)||
    typeof roster!=='string'||!/^[0-9a-f]{64}$/.test(roster)||
    typeof body!=='string'||body.trim().length>500||body.includes('\0')||
    !amount(coins)||!Array.isArray(items)||items.length>5||
    (!body.trim()&&!coins&&!items.length))return invalid();
  const rewards=[];
  for(const part of items){
    const id=RPG.grantItemKey(part?.id,part?.forgeLevel);
    if(!id||id==='j0'||!amount(part.qty)||!part.qty||rewards.some(x=>x.id===id))return invalid();
    rewards.push({id,qty:part.qty,wear:[]});
  }
  const {data,error}=await db.rpc('baba_mail_broadcast',{
    p_admin:member.id,p_request:requestId,p_roster:roster,p_message:body.trim(),p_coins:coins,p_items:rewards
  });
  if(error?.message==='ROSTER_CHANGED')return response({error:'ROSTER_CHANGED'},409);
  if(error?.code==='P0001'&&/^[가-힣]/.test(error.message))return response({error:error.message},409);
  if(error)throw error;
  return response({ok:true,total:data.total,replayed:data.replayed});
}

function mailView(row,sent){
  return {id:row.id,peer:sent?row.recipient_name:row.sender_name,body:row.message,items:row.items,
    coins:row.coins??0,notice:!!row.broadcast_id,sentAt:row.sent_at,readAt:row.read_at,claimedAt:row.claimed_at};
}
async function handleMail(db,member,input,read,view){
  const m=member.id,{op,mailId}=input;
  const invalid=(error,status=400)=>response({error},status);
  const validId=id=>Number.isSafeInteger(id)&&id>0;
  const fields='id,sender_name,recipient_name,message,items,coins,broadcast_id,sent_at,read_at,claimed_at';
  const table=()=>db.from('baba_mail_letters');
  if(op==='badge')return response({ok:true,hasMail:await mailPending(db,m)});
  if(op==='delete'){
    if(!validId(mailId)||!['inbox','sent'].includes(input.box))return invalid('삭제할 우편을 확인해 주세요.');
    const {data,error}=await db.rpc('baba_mail_delete',{m,letter_id:mailId,mail_box:input.box});
    if(error)throw error;
    if(data==='pending')return invalid('첨부된 코인과 아이템을 먼저 받아 주세요.',409);
    if(data!=='deleted')return invalid('해당 우편을 찾지 못했습니다.',404);
    return response({ok:true,hasMail:await mailPending(db,m)});
  }
  if(op==='list'){
    if(!['inbox','sent'].includes(input.box)||(input.before!=null&&!validId(input.before)))
      return invalid('우편함 목록을 다시 확인해 주세요.');
    const sent=input.box==='sent',size=20;
    let query=table().select(fields).eq(sent?'sender':'recipient',m)
      .is(sent?'sender_deleted_at':'recipient_deleted_at',null);
    if(input.before!=null)query=query.lt('id',input.before);
    const [{data,error},hasMail]=await Promise.all([query.order('id',{ascending:false}).limit(size+1),mailPending(db,m)]);
    if(error)throw error;
    return response({ok:true,hasMail,letters:data.slice(0,size).map(row=>mailView(row,sent)),more:data.length>size});
  }
  if(op==='read'){
    if(!validId(mailId))return invalid('우편 번호를 확인해 주세요.');
    let result=await table().update({read_at:new Date().toISOString()})
      .eq('id',mailId).eq('recipient',m).is('recipient_deleted_at',null).is('read_at',null).select(fields).maybeSingle();
    if(!result.error&&!result.data)
      result=await table().select(fields).eq('id',mailId).eq('recipient',m).is('recipient_deleted_at',null).maybeSingle();
    if(result.error)throw result.error;
    if(!result.data)return invalid('받은 우편을 찾지 못했습니다.',404);
    return response({ok:true,letter:mailView(result.data,false),hasMail:await mailPending(db,m)});
  }
  const send=op==='send',parts=[];
  const {coins=0,items=[]}=input;
  if(!send&&(op!=='claim'||!validId(mailId)))return invalid('우편 요청을 확인해 주세요.');
  const text=typeof input.body==='string'?input.body.trim():'';
  const recipient=typeof input.recipient==='string'?input.recipient.trim():'';
  if(send){
    if(input.notice||input.broadcast_id!=null)return invalid('개인 우편은 공지로 보낼 수 없습니다.');
    if(!Number.isSafeInteger(coins)||coins<0||coins>2147483647)
      return invalid('보낼 코인 수량을 확인해 주세요.');
    if(typeof input.requestId!=='string'||!uuid.test(input.requestId))return invalid('발송 요청 번호를 확인해 주세요.');
    if(input.replyTo!=null&&!validId(input.replyTo))return invalid('답장할 우편을 다시 확인해 주세요.');
    if(!recipient||recipient.length>200||recipient.includes('\0'))return invalid('받는 분의 닉네임을 선택해 주세요.');
    if(!Array.isArray(items)||items.length>5)return invalid('물품은 한 통에 최대 5종까지 보낼 수 있습니다.');
    if(!text&&!items.length&&!coins)return invalid('메시지, 코인, 아이템 중 하나를 추가해 주세요.');
    if(text.length>500||text.includes('\0'))return invalid('메시지를 500자 이내로 작성해 주세요.');
    for(const item of items){
      const id=RPG.canonicalAncient(item?.id),qty=item?.qty;
      if(!RPG.requestKey(id)||!validId(qty)||parts.some(part=>part.id===id))
        return invalid('보낼 수 있는 아이템과 수량을 확인해 주세요.');
      // No client-supplied stats or wear. The transaction extracts those from stock.
      parts.push({id,qty});
    }
  }
  for(let attempt=0;attempt<3;attempt++){
    const {state,revision}=await read();
    if(!state.active||state.active!==input.expectedHero)return invalid('RPG_HERO_CHANGED',409);
    if(send){
      // Drop only preset references here. The RPC checks the actual bag, all worn
      // copies and trade locks, and handles duplicate requests before any debit.
      const bag=RPG.current(state).bag;
      for(const part of parts)RPG.pruneEquipmentPresets(state,part.id,(bag[part.id]||0)-part.qty);
    }
    const {data,error}=await db.rpc('baba_mail_transfer',{
      m,n:member.nickname,rev:revision,profile_body:state,rid:send?input.requestId:null,
      target_nick:send?recipient:null,memo:send?text:null,parts:send?parts:null,claim_id:send?null:mailId,
      reply_id:send?input.replyTo??null:null,p_coins:send?coins:0
    });
    if(error?.message==='RPG_CONFLICT')continue;
    if(error?.code==='P0001'&&/^[가-힣]/.test(error.message))return invalid(error.message,409);
    if(error)throw error;
    if(!send&&data.recipient_deleted_at)return invalid('받은 우편을 찾지 못했습니다.',404);
    const [profile,hasMail]=await Promise.all([read(),mailPending(db,m)]);
    return response({ok:true,...view(profile),hasMail,letter:mailView(data,send)});
  }
  return invalid('보관함이 변경되었습니다. 다시 시도해 주세요.',409);
}

// Cache only the authenticated account's settled rank. A new KST month
// invalidates the entry immediately, even on a long-lived Edge isolate.
const previousRankCache=new Map();
const RankCycle=(()=>{
 const day=86400000,kst=32400000,launch='2027-01-01';
 const iso=t=>new Date(t).toISOString().slice(0,10);
 const date=k=>Date.parse((k.length===7?k+'-01':k)+'T00:00:00Z');
 function of(d){
  if(typeof d!=='string'||!/^\d{4}-\d\d-\d\d$/.test(d))return '';
  const t=date(d);
  if(!Number.isFinite(t)||iso(t)!==d)return '';
  if(d<launch)return d.slice(0,7);
  if(d<'2027-01-04')return launch;
  return iso(t-(new Date(t).getUTCDay()+6)%7*day)
 }
 const at=t=>Number.isFinite(t)?of(iso(t+kst)):'';
 const valid=k=>typeof k==='string'&&k>='2000-01'&&of(k.length===7?k+'-01':k)===k;
 const next=k=>k.length===7?Date.UTC(+k.slice(0,4),+k.slice(5),1)-kst:date(k)+(k===launch?3:7)*day-kst;
 const previous=k=>at(date(k)-kst-1);
 function select(k,d){
  const current=of(d);
  if(typeof k!=='string')return '';
  if(k===d.slice(0,7))return current;
  if(k.length===7&&k>='2027-01'&&k<d.slice(0,7)&&of(k+'-01'))return of(k+'-01');
  return valid(k)&&k<=current?k:''
 }
 const label=k=>!valid(k)?'':k.length===7?k+' 월간':k+' ~ '+iso(next(k)+kst-day)+' 주간';
 return {of,at,valid,next,previous,select,label,iso,date}
})();

async function previousRankTitle(db,memberId,month){
  const source=RankCycle.previous(month);
  const cached=previousRankCache.get(memberId);
  if(cached?.month===source&&cached.until>Date.now())return cached;
  try{
    const {data,error}=await db.rpc('baba_previous_rank_title',{p_member_id:memberId});
    if(!error&&data?.month===source&&Number.isInteger(data.place)&&data.place>=0&&data.place<=5){
      // Zero can precede the 00:01 settlement. Refresh it sooner than an award.
      const title={month:source,place:data.place,until:Date.now()+(data.place?300000:30000)};
      if(previousRankCache.size>=512)previousRankCache.delete(previousRankCache.keys().next().value);
      previousRankCache.set(memberId,title);
      return title;
    }
  }catch{/* A cosmetic lookup must not interrupt fishing or settlement. */}
  return {month:source,place:0};
}

// One deterministic wall fight. Inputs are sampled every 20 ms on both ends.
function wallEngine(c,seed){
 const pet=RPG.readyPet(c),bread=RPG.specialtyBread(c);
 const assignedCatch={hero:c.hero,castRod:c.rod,castReel:c.reel,castRodCondition:c.condition?.rod??100,
  castReelCondition:c.condition?.reel??100,meal:c.meal?.left>0?c.meal.id:null,pet,petLevel:pet?RPG.petLevel(c,pet):null,
  powerBread:bread==='power'&&RPG.buffTrips(c,'power')>0,luckyBread:bread==='luck'&&RPG.buffTrips(c,'luck')>0,
  name:'황금 물고기',loc:'tradeHarbor',tug:true,harborStage:3,kg:91,cm:182,healthKit:RPG.healthEquipment(c)};
 const kit=assignedCatch.healthKit,playerMaxHealth=RPG.stats(c,assignedCatch).maxHealth,cd=RPG.powerHookCooldown(c);
 let playerHealth=playerMaxHealth,energy=100,dist=62,tension=28,charge=0,next=0,frame=0,stun=0,done=false;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const notice=()=>{},fishEndurance=1;
 const wallEnergyLoss=.42;
function wallFishHP(amount){
  energy=Math.max(0,energy-amount*wallEnergyLoss/fishEndurance);
}
const wallLoss=1.54;
function wallSpendHP(effort,fixedLoss=0){
  const before=playerHealth,kit=assignedCatch.healthKit;
  playerHealth=Math.max(0,before-(effort*wallLoss+fixedLoss)*(kit?.snowSaver?.9:1));
  if(kit?.snowRecovery&&before>playerMaxHealth*.5&&playerHealth<=playerMaxHealth*.5){
    kit.snowRecovery=false;
    playerHealth=Math.min(playerMaxHealth,playerHealth+playerMaxHealth*.3);
    notice('설원 하의 · 최대 체력의 30% 회복',1.5);
    return;
  }
  if(!kit)return;
  if(kit.poseidonGuard&&before>playerMaxHealth*.3&&playerHealth<=playerMaxHealth*.3){
    kit.poseidonGuard=false;
    playerHealth=Math.min(playerMaxHealth,playerHealth+playerMaxHealth*.5);
    notice('해신의 가호 · 최대 체력의 50% 회복',1.8);
    return;
  }
  if(kit.canal?.blessing>0&&before>playerMaxHealth*.3&&playerHealth<=playerMaxHealth*.3){
    const heal=kit.canal.blessing;
    kit.canal.blessing=0;
    playerHealth=Math.min(playerMaxHealth,playerHealth+playerMaxHealth*heal);
    notice('진주의 축복 · 최대 체력의 '+Number((heal*100).toFixed(2))+'% 회복',1.5);
    return;
  }
  if(kit.nectar&&before>playerMaxHealth*.5&&playerHealth<=playerMaxHealth*.5){
    kit.nectar=false;
    if(rng()<kit.nectarChance){
      playerHealth=Math.min(playerMaxHealth,playerHealth+kit.nectarHeal/100*playerMaxHealth);
      notice('넥타르 · 최대 체력의 '+kit.nectarHeal+'% 회복',1.2);
    }
  }
  if(kit.hebeAttemptsLeft>0&&before>playerMaxHealth*.3&&playerHealth<=playerMaxHealth*.3){
    kit.hebeAttemptsLeft--;
    if(rng()<kit.hebeChance){
      playerHealth=Math.min(playerMaxHealth,playerHealth+kit.hebeHeal/100*playerMaxHealth);
      kit.maxReady=true;
      notice('헤베의 축복 · 최대 체력의 '+kit.hebeHeal+'% 회복 · 다음 파워후킹 확정 MAX',1.5);
    }
  }
}
function wallTickHP(dt){
  const kit=assignedCatch.healthKit;
  if(!kit)return;
  kit.elapsed+=dt;
  let heal=0;
  while(kit.elapsed+1e-8>=kit.next10){heal+=kit.heal10;kit.next10+=10;}
  while(kit.elapsed+1e-8>=kit.next15){heal+=kit.heal15;kit.next15+=15;}
  if(heal)playerHealth=Math.min(playerMaxHealth,playerHealth+heal);
}
function wallStrength(){
  return playerHealth<=playerMaxHealth*.5?.75:1;
}
 let hp=10000,deathReady=0;
 const cache=new Map();
 function step(mask){
  if(done||![0,1,2,4,5,6].includes(mask)||((mask&4)&&charge<cd))throw Error('INVALID_CONTROL');
  frame++;
  const age=frame-150,cycle=age%335,drag=!!(mask&2),wind=!!(mask&1);
  let rush=false,tier=0,impact='',damage=0;
  function hit(kind,power){
   impact=kind;damage=Math.min(hp,Math.round(power));hp-=damage;
  }
  if(age>0){
   const state=(cycle>=100&&cycle<170?1:0)+(energy===0?2:0);
   if(!cache.has(state))cache.set(state,[RPG.fightStats(c,assignedCatch,!!(state&1),energy),RPG.stats(c,assignedCatch,energy)]);
   const [f,b]=cache.get(state);
   if(mask&4){
    charge=0;wallSpendHP(1.25);
    const blessed=kit.maxReady;kit.maxReady=false;
    if(blessed||rng()>=Math.min(.32,f.hookMiss)){
     tier=blessed?15:RPG.hookTier(c,false,rng,false,false,false,pet,undefined,assignedCatch.petLevel??1,false,1);
     wallFishHP(tier===15?2.75:2.5);
     const max=tier===15;
     const death=max&&age>=deathReady&&rng()<Math.min(.18,f.instantLandChance);
     const shock=max&&!death&&rng()<f.powerHookStunChance;
     const factor=max?Math.max(1,f.keeperMaxRecovery||1)*(rng()<(kit.canal?.strike||0)?2:1):1;
     const force=RPG.rodHookRatio(c)*RPG.powerHookGrowth(c)*factor*(f.hookMin+(f.hookMax-f.hookMin)*tier/15)/(max?.09085:.062);
     const scale=Math.min(1.3,Math.max(.8,Math.sqrt(force)))*(.6+.4*wallStrength());
     if(death){hit('DEATH',Math.min(1800,1500*scale));deathReady=age+1000}
     else if(shock){hit('스턴',900*scale);stun=age+Math.min(125,Math.max(75,Math.round(f.powerStunSeconds*50)))}
     else hit(max?'MAX':'후킹',(max?700:250)*scale);
    }
   }
   charge=Math.min(cd,charge+.02);
   if(!tier&&cycle===50&&c.jig==='devilJig'&&age>335&&age>=stun&&rng()<.10){hit('스턴',900);stun=age+100}
   rush=cycle>=50&&cycle<100&&age>=stun;
   wallSpendHP(((rush?2:.3)+(drag?.2:0))*.02);
   wallFishHP((rush?2.4:.3)*.02);
   const p=3.9*1.35+f.load*.95,wave=(Math.sin(frame*.02*2.6)+1)/2,strength=energy===0?.6:1;
   const force=rush?.48*(age<100?1-(kit.canal?.firstRush||0):1):1;
   const pull=(.45+wave*.6+.77)*p*strength*force;
   const rate=(20+8*p)*f.rush*strength*f.rushTension*force;
   const d=rush?(drag?-24*f.drag:rate)+(wind?rate*.72:0):drag?-25*f.drag:(36+(5*p+4*wave)*strength-tension)*.45;
   tension=age<stun?0:Math.max(0,tension+d*.02*(!wind&&!drag&&d>0?f.holdTension:1));
   if(rush)dist+=pull*(drag?(.88+f.load*.14)*f.line*f.dragDistance:.20)*.02*.72;
   if(!damage&&wind&&frame>=next){
    next=frame+20;wallSpendHP(1);
    if(rng()>=Math.min(.22,f.reelMiss)){
     const speed=Math.min(1.65,b.wind*f.reel)*(.6+.4*wallStrength());
     hit('릴링',36*speed*(energy===0?1.12:1)*(rush?.25:1)*(tension>83?.46:1));
     if(age>=stun)tension+=Math.max(1,2+p*1.65)*f.tension*(rush?f.rushTension*force:1);
     wallFishHP(2);
    }
   }
   if(damage)dist=Math.max(2,dist-damage*.011);
   wallTickHP(.02);
   if(tension>=100&&!kit.rewindUsed&&RPG.witchSet(c)){kit.rewindUsed=true;tension=30;stun=age+100}
  }
  if(!Number.isFinite(dist+tension+playerHealth+energy+charge))throw Error('INVALID_STATS');
  const won=hp===0&&tension<100&&dist<124;
  done=won||tension>=100||dist>=124||age>=9000;
  return {frame,hp,impact,damage,dist,tension,energy,playerHealth,charge,rush,tier,done,won,ms:age*20};
 }
 return step;
}
async function wallService(db,member,input){
 const {op,id,inputs,request}=input;
 const fields={board:[],begin:['request','equipment'],checkpoint:['id','inputs'],finish:['id','inputs'],cancel:['id']};
 if(input.version!==5||!Object.hasOwn(fields,op)||Object.keys(input).some(k=>!['action','version','sessionToken','op',...fields[op]].includes(k)))throw Error('request');
 if(op!=='board'&&!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(op==='begin'?request:id))throw Error('id');
 const call=async (kind,p)=>{
  const {data,error}=await db.rpc('baba_wall_v2',{m:member.id,op:kind,p});
  if(error)throw Error('state');
  return data;
 };
 if(op==='board'||op==='cancel')return call(op,{id});
 if(op==='begin'){
  const {hero}=await call('prepare',{});
  if(RPG.fishingLock(hero)||JSON.stringify(input.equipment)!==JSON.stringify(['hero','rod','reel','jig','xp'].map(k=>hero[k])))throw Error('gear');
  wallEngine(hero,1)(0);
  const ticket=await call(op,{request,nickname:member.nickname,hero});
  if(ticket.practice)ticket.hero=hero;
  return ticket;
 }
 if(!Array.isArray(inputs)||inputs.length<151||inputs.length>9150||inputs.some(i=>![0,1,2,4,5,6].includes(i)))throw Error('controls');
 const hex=inputs.map(i=>'0'+i).join('');
 if(op==='checkpoint')return call(op,{id,hex});
 const ticket=await call('claim',{id,hex});
 if(ticket.ms)return ticket;
 if(ticket.practice)throw Error('closed');
 let success=false;
 try{
  const step=wallEngine(ticket.hero,ticket.seed);let state;
  for(const i of inputs)state=step(i);
  success=state.won;
 }catch{}
 const result=await call('resolve',{id,success});
 if(!result.ms)throw Error('invalid');
 return result;
}

Deno.serve(async req => {
  if(req.headers.get('upgrade')?.toLowerCase()==='websocket')return response({error:'RAID_ENDPOINT_MOVED'},410);
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  if (req.method !== 'POST') return response({error: 'METHOD_NOT_ALLOWED'}, 405);
  const gameMaintenance = false;
  // Previously opened clients clear their stored tokens and stop polling on this error.
  if (gameMaintenance) return response({error:'GAME_SESSION_EXPIRED',maintenance:true,message:'현재 바바게임은 점검 중입니다. 점검이 끝나면 다시 접속해 주세요.'}, 503);
  try {
    const input = await req.json().catch(() => null);
    if (!input || typeof input !== 'object') return response({error: 'INVALID_REQUEST'}, 400);
    const {action, version} = input;
    if(action==='raid')return response({error:'레이드는 일시 중단되었습니다. 게임을 새로고침해 주세요.'},410);
    if (version !== 4 && version !== 5) return response({error: 'GAME_UPDATE_REQUIRED'}, 409);
    const key = await signingKey();
    if (version === 5 && action === 'openSession') {
      if(typeof input.launchToken==='string' && /^club1_[0-9a-f]{64}$/.test(input.launchToken)){
        const redeemed=await fetch('https://tzcuagoxfydrbtdqorlp.supabase.co/functions/v1/baba-club/redeem-game-ticket',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket:input.launchToken})
        });
        if(!redeemed.ok) return response({error:'INVALID_OR_EXPIRED_LAUNCH_TOKEN'},401);
        const member=await redeemed.json();
        if(typeof member.id!=='string'||!member.id||typeof member.nickname!=='string'||typeof member.canResetQuota!=='boolean')
          return response({error:'INVALID_OR_EXPIRED_LAUNCH_TOKEN'},401);
        return openSession(member,key);
      }
      return openSession(await verifiedMember(input.launchToken, 'launch', key), key);
    }
    const member = version === 4 ? await verifiedMember(input.launchToken, 'launch', key)
      : await verifiedMember(input.sessionToken, 'session', key);
    if (['resetAllQuota','adminTripSettings','adminTripTimes','adminTripAppointment','adminBossSettings','adminSetBoss']
      .includes(action) && (version!==5||!member.canResetQuota)) return response({error:'ADMIN_REQUIRED'},403);
    const url = Deno.env.get('SUPABASE_URL'), secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !secret) return response({error: 'SERVER_DATABASE_NOT_CONFIGURED'}, 503);
    const db = createClient(url, secret, {auth: {persistSession: false, autoRefreshToken: false}});
    const day = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
    const month = day.slice(0, 7);
    if(action==='wall'){
      try{return response({ok:true,...await wallService(db,member,input)})}
      catch{return response({error:'도전 상태를 확인할 수 없습니다. 진행 중인 시도는 최대 210초 뒤 만료됩니다.'},409)}
    }
    if(['adminTripSettings','adminTripTimes','adminTripAppointment'].includes(action)){
      if(action==='adminTripTimes'){
        const times=input.times;
        if(!Array.isArray(times)||times.length<1||times.length>24||times.some(t=>typeof t!=='string'||!resetTime.test(t)))
          return response({error:'자동 리셋 시각을 HH:MM 형식으로 1~24개 입력해 주세요.'},400);
        const {error}=await db.rpc('baba_admin_set_trip_times',{p_admin:member.id,p_times:times});
        if(error)throw error;
      }
      if(action==='adminTripAppointment'){
        const resetAt=resetTimestamp(input.at);
        if(!resetAt||typeof input.cancel!=='boolean')return response({error:'예약 날짜와 시간을 확인해 주세요.'},400);
        const {error}=await db.rpc('baba_admin_set_trip_appointment',{p_admin:member.id,p_at:resetAt,p_cancel:input.cancel});
        if(error?.message==='RESET_TIME_PASSED')return response({error:'이미 지난 시각입니다.'},409);
        if(error)throw error;
      }
      const now=new Date().toISOString();
      const [schedule,appointments]=await Promise.all([
        db.rpc('baba_trip_reset_times',{p_at:now}),
        db.from('baba_trip_reset_appointments').select('reset_at').gt('reset_at',now).order('reset_at')
      ]);
      if(schedule.error||appointments.error)throw schedule.error||appointments.error;
      return response({ok:true,times:schedule.data,appointments:appointments.data.map(row=>row.reset_at)});
    }
    if(action==='adminBossSettings'||action==='adminSetBoss'){
      const {target,location,species,count,requestId,previous}=input;
      if(typeof target!=='string'||!target.trim())return response({error:'대상 회원을 선택해 주세요.'},400);
      if(action==='adminSetBoss'){
        if(typeof location!=='string'||!Object.hasOwn(selectableBosses,location)||!Number.isInteger(count)||count<0||count>2147483647||
          (count>0&&!selectableBosses[location].includes(species))||typeof requestId!=='string'||!uuid.test(requestId)||
          !(previous===null||typeof previous==='string'&&uuid.test(previous)))
          return response({error:'낚시터, 보스와 출현 횟수를 확인해 주세요.'},400);
        const {error}=await db.rpc('baba_admin_set_boss_encounter',{
          p_admin:member.id,p_member:target,p_location:location,p_species:count===0?null:species,
          p_count:count,p_setting:requestId,p_previous:previous
        });
        if(error?.message==='MEMBER_NOT_FOUND')return response({error:'회원을 찾을 수 없습니다.'},404);
        if(error?.message==='BOSS_SETTING_CHANGED')return response({error:'BOSS_SETTING_CHANGED'},409);
        if(error)throw error;
      }
      const {data,error}=await db.from('baba_admin_boss_encounters').select('location,species,remaining,setting_id').eq('member_id',target);
      if(error)throw error;
      return response({ok:true,bosses:selectableBosses,settings:data});
    }
    if(action==='diceStatus'){
      const {data,error}=await db.from('baba_dice_daily').select('rounds').eq('member_id',member.id).eq('play_day',day).maybeSingle();
      if(error)throw error;
      return response({ok:true,diceCount:data?.rounds||0,diceDay:day});
    }
    if(action==='lotteryStatus'){
      const {data,error}=await db.from('baba_lottery_daily').select('tickets').eq('member_id',member.id).eq('play_day',day).maybeSingle();
      if(error)throw error;
      return response({ok:true,lotteryCount:data?.tickets||0,lotteryDay:day});
    }
    if(action==='portNews'){
      const {data,error}=await db.from('baba_port_news').select('nickname,game,amount').order('created_at',{ascending:false}).limit(5);
      if(error)throw error;
      return response({ok:true,news:data});
    }
    if(action==='treasureNews'){
      const [{data,error},hasMail]=await Promise.all([db.from('baba_rpg_treasure_news')
        .select('nickname,item_id,found_at,quantity,news_message')
        .not('item_id','in','('+RPG.rodMaterials.join(',')+')').order('found_at',{ascending:false})
        .order('play_id',{ascending:false}).limit(10),
        mailPending(db,member.id).catch(()=>undefined)]);
      if(error)throw error;
      return response({ok:true,news:data,hasMail});
    }
    if(action==='adminEquipment'||action==='adminJournal'||action==='adminMarkJournal'){
      if(version!==5||!member.canResetQuota)return response({error:'ADMIN_REQUIRED'},403);
      const {target,hero,location,mode,species,requestId}=input;
      if(typeof target!=='string'||!target.trim()||typeof hero!=='string'||!Object.hasOwn(RPG.heroes,hero))
        return response({error:'회원과 캐릭터를 선택해 주세요.'},400);
      if(action!=='adminEquipment'&&(typeof location!=='string'||!Object.hasOwn(waters,location)))
        return response({error:'낚시터를 다시 선택해 주세요.'},400);
      if(action==='adminMarkJournal'){
        // Never turn an omitted or invalid species into a whole-point completion.
        if(typeof requestId!=='string'||!uuid.test(requestId)||
          !(mode==='point'&&species===null||mode==='species'&&typeof species==='string'&&waters[location].includes(species)))
          return response({error:'도감 등록 범위를 다시 확인해 주세요.'},400);
        const {data,error}=await db.rpc('baba_admin_journal_mark',{
          p_admin:member.id,p_target:target,p_hero:hero,p_location:location,p_species:species,p_request:requestId
        });
        if(error){
          if(['CHARACTER_NOT_FOUND','MEMBER_NOT_FOUND'].includes(error.message))return response({error:'회원 또는 캐릭터를 찾을 수 없습니다.'},404);
          if(error.message==='REQUEST_CONFLICT')return response({error:'이미 처리한 요청입니다. 기록을 다시 확인해 주세요.'},409);
          if(['INVALID_REQUEST','INVALID_LOCATION','INVALID_SPECIES'].includes(error.message))return response({error:'잘못된 도감 등록 요청입니다.'},400);
          throw error;
        }
        return response({ok:true,added:data.added,seenAdded:data.seenAdded});
      }
      const {data:profile,error}=await db.from('baba_rpg_profiles').select('state').eq('member_id',target).maybeSingle();
      if(error)throw error;
      const state=profile?.state,c=state?.crew?.[hero];
      if(!c)return response({error:'캐릭터를 찾을 수 없습니다.'},404);
      if(action==='adminJournal'){
        const result=await db.rpc('baba_admin_journal_status',{p_target:target,p_location:location});
        if(result.error)throw result.error;
        const {caught,real,registered,master}=result.data;
        const seen=waters[location].filter(name=>c.seen?.[location+'/'+name]===true);
        return response({ok:true,hero,location,seen,count:c.count||0,caught,real,registered,master});
      }
      // Project the shared bag and the inspected hero's bound gift on this read-only copy.
      state.active=hero;
      RPG.poolInventory(state);
      const stock=RPG.current(state)||c;
      const val=id=>typeof id==='string'?id:null;
      const equipped={rod:val(c.rod),reel:val(c.reel),jig:val(c.jig),shirt:val(c.shirt),pants:val(c.pants),
        ...(RPG.level(c)>=100?{hat:val(c.hat),boots:val(c.boots)}:{}),
        slots:Array.from({length:4},(_,n)=>val(c.slots?.[n])),labUpgrade:val(c.labUpgrade),
        condition:{rod:c.condition?.rod??100,reel:c.condition?.reel??100}};
      const wing=RPG.activeWing(c);
      if(wing)equipped.wing=wing;
      const inventory=[];
      for(const [id,qty] of Object.entries(stock.bag||{})){
        if(!Number.isSafeInteger(qty)||qty<=0||!Object.hasOwn(RPG.goods,id))continue;
        const wearers=RPG.wearers(state,id).map(h=>h.hero);
        const wear=stock.wornStock?.[id];
        inventory.push({id,qty,wearers,wear:Array.isArray(wear)?wear.filter(Number.isFinite):[]});
      }
      return response({ok:true,hero,equipped,inventory});
    }
    if(action==='setCharacterLevel'){
      if(version!==5||!member.canResetQuota)return response({error:'ADMIN_REQUIRED'},403);
      const {target,hero,level,previous,requestId}=input;
      if(typeof target!=='string'||!target||!Object.hasOwn(RPG.heroes,hero)||
        ![level,previous].every(n=>Number.isInteger(n)&&n>=1&&n<=RPG.maxLevel)||
        typeof requestId!=='string'||!uuid.test(requestId))return response({error:'INVALID_REQUEST'},400);
      for(let attempt=0;attempt<4;attempt++){
        const {data:profile,error}=await db.from('baba_rpg_profiles').select('state,revision').eq('member_id',target).maybeSingle();
        if(error)throw error;
        const c=profile?.state?.crew?.[hero];
        if(!c)return response({error:'캐릭터를 찾을 수 없습니다.'},404);
        RPG.upgradeExperience(profile.state);
        const actual=RPG.level(c);
        if(actual===level)return response({ok:true,level});
        if(actual!==previous)return response({ok:true,level:actual,changedElsewhere:true});
        c.xp=RPG.xpForLevel(level);
        if(level<actual){
          if(RPG.spentGrowth(c)>level-1)c.stats=[0,0,0,0];
          const before=RPG.wearSnapshot(profile.state);
          for(const key of ['rod','reel','jig']){
            if(RPG.goods[c[key]]?.level>level)c[key]=key==='jig'?'j0':null;
          }
          RPG.updateWornStock(profile.state,before);
          c.slots=c.slots.map(id=>RPG.goods[id]?.level>level?null:id);
          RPG.poolInventory(profile.state);
        }
        const saved=await db.rpc('baba_rpg_commit',{m:target,n:'',rev:profile.revision,body:profile.state,op:'adminLevel:'+member.id,id:requestId,payload:{}});
        if(saved.error?.message.includes('RPG_CONFLICT'))continue;
        if(saved.error)throw saved.error;
        return response({ok:true,level});
      }
      return response({error:'캐릭터 정보가 변경되었습니다. 다시 시도해 주세요.'},409);
    }
    if(action==='adminMail'){
      if(version!==5||!member.canResetQuota)return response({error:'ADMIN_REQUIRED'},403);
      return await handleAdminMail(db,member,input);
    }
    if(action==='grantMembers'||action==='grantMember'){
      if(version!==5||!member.canResetQuota)return response({error:'ADMIN_REQUIRED'},403);
      if(action==='grantMembers'){
        const offset=input.offset??0;
        if(!Number.isSafeInteger(offset)||offset<0)return response({error:'INVALID_REQUEST'},400);
        const {data,error}=await db.from('baba_admin_game_roster').select('member_id,nickname,active,experience,coins,xp_curve_version')
          .order('nickname').order('member_id').range(offset,offset+99);
        if(error)throw error;
        const members=data.map(({member_id,nickname,active,experience,coins,xp_curve_version})=>({
          member_id,nickname,active,coins,characters:Object.entries(experience).filter(([id])=>Object.hasOwn(RPG.heroes,id))
            .map(([id,xp])=>({id,level:RPG.savedLevel(Number(xp)||0,xp_curve_version)}))
        }));
        return response({ok:true,members});
      }
      if(typeof input.requestId!=='string'||!uuid.test(input.requestId)||typeof input.target!=='string'||
        typeof input.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.day)||
        ![input.trips,input.coins].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=2147483647)||
        (input.item!=null && (typeof input.item!=='string'||RPG.baseId(input.item)!==input.item||!Object.hasOwn(RPG.goods,input.item)))||
        (input.epic!=null && (typeof input.epic!=='string'||!Object.hasOwn(RPG.epicEquipment,input.epic)||input.item!=null))||
        !(input.trips||input.coins||input.item||input.epic))return response({error:'INVALID_REQUEST'},400);
      const {forgeLevel=0}=input;
      if(input.item==null&&input.epic==null&&forgeLevel!==0)return response({error:'INVALID_REQUEST'},400);
      const quantity=input.quantity===undefined?1:input.quantity;
      const silent=input.item!=null&&!RPG.canAnnounceItem(input.item);
      // Grants of items require opt-in. Coins and trips alone use the RPC's neutral true flag.
      const {publishNews:requestedNews = !input.item && !input.epic}=input;
      const publishNews=silent?false:requestedNews;
      if(!Number.isSafeInteger(quantity)||quantity<1||quantity>2147483647||typeof publishNews!=='boolean'||
        (input.newsMessage!=null&&(typeof input.newsMessage!=='string'||input.newsMessage.length>200)))
        return response({error:'INVALID_REQUEST'},400);
      const newsMessage=silent?null:(input.newsMessage?.trim()||null);
      if((!publishNews&&newsMessage)||(!input.item&&!input.epic&&(quantity!==1||!publishNews||newsMessage)))
        return response({error:'INVALID_REQUEST'},400);
      let grantedItem=input.item??null;
      if(input.epic){
        // Replaying an acknowledged or interrupted grant must produce the same inventory key.
        const ranges=RPG.epicEquipment[input.epic].ranges;
        const rolls=[];
        for(let i=0;i<ranges.length;i+=8){
          const seed=JSON.stringify([member.id,input.target,input.requestId,input.epic,i]);
          const digest=new DataView(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(seed)));
          for(let j=0;j<8;j++)rolls.push(digest.getUint32(j*4)/4294967296);
        }
        let index=0;
        grantedItem=RPG.rollEpic(input.epic,()=>rolls[index++]);
      }
      if(grantedItem!=null){
        grantedItem=RPG.grantItemKey(grantedItem,forgeLevel);
        if(!grantedItem)return response({error:'INVALID_REQUEST'},400);
      }
      const {error}=await db.rpc('baba_rpg_member_grant_v3',{p_admin:member.id,p_request:input.requestId,
        p_member:input.target,p_day:input.day,p_trips:input.trips,p_coins:input.coins,p_item:grantedItem,
        p_quantity:quantity,p_publish_news:publishNews,p_news_message:newsMessage});
      if(error){
        if(error.message.includes('RESET_DAY_CHANGED'))return response({error:'RESET_DAY_CHANGED'},409);
        if(error.code==='23503'||error.message.includes('INVALID_REQUEST'))return response({error:'INVALID_REQUEST'},400);
        throw error;
      }
      return response({ok:true,grantedItem});
    }
    if(action==='launchGift'){
      if(version!==5||!member.canResetQuota)return response({error:'ADMIN_REQUIRED'},403);
      if(typeof input.requestId!=='string'||!uuid.test(input.requestId))return response({error:'INVALID_REQUEST'},400);
      const {data,error}=await db.rpc('baba_rpg_pay_coins',{admin_id:member.id,request_id:input.requestId});
      if(error)throw error;
      return response({ok:true,paid:data});
    }
    if(action==='oceanRank'){
      const {data,error}=await db.rpc('baba_ocean_rank',{p_member:member.id});
      if(error)throw error;
      return response({ok:true,...data,periodId:data.month,month:input.rankPeriods===1?data.month:day.slice(0,7)});
    }
    if(action==='miniRank'){
      if(!['darkSix','darkCount','cupBingo','cupCount','ocean','kuwa'].includes(input.event))return response({error:'INVALID_EVENT'},400);
      const {data,error}=await db.rpc('baba_mini_rank',{p_member:member.id,p_event:input.event});
      if(error)throw error;
      return response({ok:true,...data,periodId:data.month,month:input.rankPeriods===1?data.month:day.slice(0,7)});
    }
    if(['status','port','market','mail','rpg','start','saveCatch','darkFinish','oceanFinish'].includes(action)){
      // Never read the draw time or location from the request. One immutable clock per call.
      async function readTripClock(db){
        const now=Date.now();
        const {data,error}=await db.rpc('baba_trip_window_start',{p_at:new Date(now).toISOString()});
        const start=Date.parse(data);
        if(error||!Number.isFinite(start)||start>now)throw error||Error('INVALID_TRIP_CLOCK');
        return {now,start};
      }
      // Resolve pre-update journal entries once per request. A manual journal
      // grant is not a landing. The next normal commit persists the result.
      let previousLanding,titleLookup;
      const titleCommand=action==='rpg'&&['equipMonthlyTitle','unequipMonthlyTitle'].includes(input.op);
      const read=async()=>{
        const [{data,error},title]=await Promise.all([
          db.rpc('baba_rpg_read',{m:member.id}),
          input.titleHudVersion===1||titleCommand
            ?(titleLookup??=previousRankTitle(db,member.id,RankCycle.of(day))):null
        ]);
        if(error)throw error;
        const state=data.state||RPG.fresh();RPG.poolInventory(state);
        // The account journal includes other crew members and legitimate journal
        // grants. Re-read it after settlement so the last catch unlocks immediately.
        const crew=Object.values(state.crew);
        let complete=false,earned=new Set();
        const badgesRequested=input.titleHudVersion===1||input.op==='equipPointBadge';
        if((badgesRequested&&crew.length)||crew.some(c=>RPG.level(c)>=RPG.maxLevel)){
          const rows=await db.from('baba_masters').select('location').eq('member_id',member.id);
          if(rows.error)throw rows.error;
          earned=new Set(rows.data.map(row=>row.location));
          complete=Object.keys(waters).every(key=>earned.has(key));
        }
        for(const c of crew){
          c.journalComplete=complete;
          if(badgesRequested)Object.defineProperty(c,'journalBadges',{value:[...earned],enumerable:false,configurable:true});
          // The award is read-only and account-wide. Only the character's
          // visibility preference is included in the JSON sent to commit.
          if(title)Object.defineProperties(c,{
            monthlyTitlePlace:{value:title.place,enumerable:false,configurable:true},
            monthlyTitleMonth:{value:title.month,enumerable:false,configurable:true}
          });
        }
        if(state.blackRoadUnlocked==null&&RPG.hasDreamKeeperEntry(state)){
          previousLanding??=await db.from('baba_landed_fish').select('id').eq('member_id',member.id)
            .eq('location','dreamIsland').eq('species',RPG.dreamKeeper).limit(1).maybeSingle();
          if(!previousLanding.error)state.blackRoadUnlocked=!!previousLanding.data;
          else if(action==='start'&&input.location==='blackRoad')throw previousLanding.error;
        }
        return {...data,state};
      };
      const view=({state,revision,giftOpen})=>{
        // Match each open tab's XP scale without changing the saved totals.
        const displayXp=xp=>RPG.legacyDisplayXp(xp,input.xpCurveVersion);
        const crew=Object.fromEntries(Object.entries(state.crew).map(([id,c])=>{
            const title=c.monthlyTitleMonth?{monthlyTitlePlace:c.monthlyTitlePlace,monthlyTitleMonth:c.monthlyTitleMonth}:{};
            if(c.journalBadges)title.journalBadges=c.journalBadges;
            if(input.xpCurveVersion>=RPG.xpCurveVersion)return [id,c.monthlyTitleMonth||c.journalBadges?{...c,...title}:c];
            const hero={...c,...title,xp:displayXp(c.xp)};
            if(c.pets?.xp){
              const xp=Object.fromEntries(Object.entries(c.pets.xp).map(([pet,total])=>[pet,displayXp(total)]));
              hero.pets={...c.pets,xp};
            }
            return [id,hero];
          }));
        return {rpg:{active:state.active,crew,canalUnlocked:state.canalUnlocked===true,harborGiftPending:state.harborGiftPending===true,fireFairyRescued:state.fireFairyRescued===true,smithHammerMisses:RPG.smithHammerMisses(state),blackRoadUnlocked:state.blackRoadUnlocked===true,crystalGateUnlocked:state.crystalGateUnlocked===true,crystalCastleUnlocked:state.crystalCastleUnlocked===true,tradeLocks:state.tradeLocks||{}},revision,giftOpen,ticketCount:state.ticketDay===day?state.ticketCount||0:0};
      };
      const usedBeforeStamina=async state=>{
        if(state.staminaDay===day)return 0;
        const midnight=new Date(day+'T00:00:00+09:00');
        const tomorrow=new Date(midnight.getTime()+86400000);
        const {count,error}=await db.from('baba_game_plays_v3').select('id',{count:'exact',head:true})
          .eq('member_id',member.id).neq('location','kuwaIsland').gte('started_at',midnight.toISOString()).lt('started_at',tomorrow.toISOString());
        if(error)throw error;
        return count||0;
      };
      if(action==='mail'){
        if(version!==5)return response({error:'GAME_UPDATE_REQUIRED'},409);
        return await handleMail(db,member,input,read,view);
      }
      if(action==='market'){
        if(input.op==='auctionList'||input.op==='auctionBid')return await handleAuction(db,member,input,read,view);
        const {op,listing,requestId}=input;const item=RPG.canonicalAncient(input.item);
        if(op==='searchBuyers'){
          const term=typeof input.term==='string'?input.term.trim():'';
          if(!term||term.length>200)return response({ok:true,buyers:[]});
          const {data,error}=await db.rpc('baba_market_search_buyers',{viewer:member.id,term});
          if(error)throw error;
          return response({ok:true,buyers:data.map(row=>row.nickname)});
        }
        if(op==='ackSales'){
          const {ids=[],purchaseIds=[]}=input;
          if(!Array.isArray(ids)||!Array.isArray(purchaseIds)||ids.length+purchaseIds.length<1||ids.length+purchaseIds.length>50||
             [...ids,...purchaseIds].some(id=>typeof id!=='string'||!uuid.test(id)))
            return response({error:'확인할 거래를 선택해 주세요.'},400);
          if(ids.length){
            const {error}=await db.from('baba_market_sale_notices').delete().eq('seller',member.id).in('listing_id',ids);
            if(error)throw error;
          }
          if(purchaseIds.length){
            const {error}=await db.from('baba_market_buy_notices').delete().eq('buyer',member.id).in('listing_id',purchaseIds);
            if(error)throw error;
          }
          return response({ok:true});
        }
        const reverse=['request','fulfill','withdraw'].includes(op);
        const side=input.side??(reverse?'request':'sale'),category=input.category??'all';
        if(!['list','post','buy','cancel','request','fulfill','withdraw'].includes(op)||
           !['sale','request'].includes(side)||!['all','gear','acc','etc'].includes(category)||
           (op!=='list'&&reverse!==(side==='request')))
          return response({error:'거래 종류를 확인해 주세요.'},400);
        const offset=op==='list'?(input.offset??0):0;
        if(!Number.isSafeInteger(offset)||offset<0||offset>2147483647)return response({error:'페이지 번호를 확인해 주세요.'},400);
        const catalog=RPG.requestCatalog();
        if(op!=='list'){
          const posting=op==='post'||op==='request';
          if(typeof requestId!=='string'||!uuid.test(requestId))return response({error:'거래 요청 번호를 확인해 주세요.'},400);
          if(!posting&&(typeof listing!=='string'||!uuid.test(listing)))return response({error:'거래를 선택해 주세요.'},400);
          if(posting&&(!Number.isSafeInteger(input.qty)||input.qty<1||!Number.isSafeInteger(input.price)||input.price<1))
            return response({error:'수량과 총액을 확인해 주세요.'},400);
          const stonePost=op==='post'&&!!RPG.spellstoneItem(item);
          if(op==='post'&&((!stonePost&&!RPG.requestKey(item))||(input.target!=null&&(typeof input.target!=='string'||input.target.length>200))))
            return response({error:'판매 상품과 구매 대상을 확인해 주세요.'},400);
          // Resolve grade from the actual inventory key. Never trust a client-supplied price,
          // grade, account, or quantity when filling someone else's request.
          const matchKey=op==='request'?catalog.find(entry=>entry.id===item)?.id:op==='fulfill'?RPG.requestKey(item):null;
          if((op==='request'||op==='fulfill')&&!matchKey)return response({error:'거래 가능한 물품을 선택해 주세요.'},400);
          for(let attempt=0;attempt<3;attempt++){
            const {revision,state}=await read();
            // The SQL RPC counts ordinary slots only. Check both dedicated
            // slots across the whole crew on every revision-checked attempt.
            const locked=(op==='post'||op==='fulfill')&&RPG.tradeLocked(state,item);
            const owned=stonePost?RPG.current(state)?.bag?.[item]:0;
            const unavailable=stonePost&&(!Number.isSafeInteger(owned)||owned-RPG.wearers(state,item).length<input.qty);
            if(locked||unavailable){
              // A retry can arrive after a sale used up the last copy or the seller locked it.
              const {data:receipt,error}=await db.from('baba_rpg_receipts').select('request_id')
                .eq('member_id',member.id).eq('action','market:'+op).eq('request_id',requestId).maybeSingle();
              if(error)throw error;
              if(receipt)break;
              return response({error:locked?RPG.tradeLockMessage:'착용 중인 주문석을 제외한 판매 가능 수량을 확인해 주세요.'},409);
            }
            // Market RPCs subtract from the submitted bag in the same transaction.
            // Prune the saved references in that body, without touching its stock.
            if((op==='post'||op==='fulfill')&&Object.values(state.crew).some(c=>c.equipmentPresets)){
              let qty=input.qty;
              if(op==='fulfill'){
                const order=await db.from('baba_market_buy_requests').select('qty').eq('id',listing).maybeSingle();
                if(order.error)throw order.error;
                qty=Number(order.data?.qty);
              }
              if(Number.isSafeInteger(qty)&&qty>0)
                RPG.pruneEquipmentPresets(state,item,(RPG.current(state)?.bag?.[item]||0)-qty);
            }
            const args={m:member.id,n:member.nickname,rev:revision,body:state,op,rid:requestId,
              item_key:posting||op==='fulfill'?item:null,num:posting?input.qty:null,cost:posting?input.price:null};
            const result=reverse?
              await db.rpc('baba_market_request_trade',{...args,request_key:posting?null:listing,match_key:matchKey}):
              await db.rpc('baba_market_trade',{...args,listing_id:posting?null:listing,target_nick:posting?(input.target||null):null,
                has_wear:posting&&['rod','reel'].includes(RPG.goods[item].type)});
            if(!result.error)break;
            if(result.error.message==='RPG_CONFLICT'&&attempt<2)continue;
            if(result.error.code==='P0001')return response({error:result.error.message==='RPG_CONFLICT'?'다른 변경이 먼저 처리되었습니다. 다시 시도해 주세요.':result.error.message},409);
            throw result.error;
          }
        }
        const keys=group=>catalog.filter(x=>RPG.marketCategory(x.id)===group).flatMap(({id})=>{
          if(group!=='acc'||side==='request')return [id];
          const variants=[id,'lab_'+id];
          return variants.concat(...RPG.forgeRules.slice(1).map((_,i)=>variants.map(key=>'forge'+(i+1)+'_'+key)));
        });
        const [page,profile]=await Promise.all([db.rpc('baba_market_board',{m:member.id,board:side,category,
          accessory_keys:category==='gear'||category==='acc'?keys('acc'):[],
          misc_keys:category==='gear'||category==='etc'?keys('etc'):[],skip_rows:offset}),read()]);
        if(page.error)throw page.error;
        let sales=[];
        if(op==='list'&&offset===0){
          const [sold,bought]=await Promise.all([
            db.from('baba_market_sale_notices').select('listing_id,item,qty,price,buyer_name')
              .eq('seller',member.id).order('sold_at').order('listing_id').limit(25),
            input.side==null?Promise.resolve({data:[],error:null}):
              db.from('baba_market_buy_notices').select('listing_id,item,qty,price,seller_name')
                .eq('buyer',member.id).order('sold_at').order('listing_id').limit(25)
          ]);
          if(sold.error||bought.error)throw sold.error||bought.error;
          sales=[...sold.data,...bought.data.map(row=>({...row,kind:'purchase',buyer_name:row.seller_name}))].slice(0,25);
        }
        return response({ok:true,...page.data,side,category,listings:(page.data.listings||[]).map(row=>({...row,item:RPG.canonicalAncient(row.item)})),...view(profile),sales:sales.map(row=>({...row,item:RPG.canonicalAncient(row.item)}))});
      }
      if(action==='status'){
        const profile=await read();
        const stamina=RPG.remaining(profile.state,await usedBeforeStamina(profile.state),day);
        const [{data:quota,error},tripClock]=await Promise.all([
          db.rpc('baba_rpg_member_quota',{p_member:member.id,p_name:member.nickname}),readTripClock(db)
        ]);
        if(error)throw error;
        return response({ok:true,memberId:member.id,version:5,limit:20,...quota,tripClock,stamina,day,month,canResetQuota:member.canResetQuota,...view(profile)});
      }
      const id=(action==='rpg'||action==='port')?input.requestId:input.playId;
      // baba_rpg_commit persists only the text field "crafted" for rpg receipts.
      // Decode the committed result for both the first response and any retries.
      function workshopResult(receipt) {
        if(action==='oceanFinish')return {...receipt,oceanBest:receipt.best};
        if(typeof receipt?.crafted!=='string'||!receipt.crafted.startsWith('forge:'))return receipt;
        const {crafted,...rest}=receipt;
        return {...rest,forge:JSON.parse(crafted.slice(6))};
      }
      if(typeof id!=='string'||!uuid.test(id))return response({error:'INVALID_REQUEST'},400);
      for(let attempt=0;attempt<3;attempt++){
        const {revision,state}=await read();
        const {data:receipt,error:receiptError}=await db.from('baba_rpg_receipts').select('result').eq('member_id',member.id).eq('action',action).eq('request_id',id).maybeSingle();
        if(receiptError)throw receiptError;
        if(receipt)return response({ok:true,...workshopResult(receipt.result),...view(await read())});
        if((action==='rpg'||action==='port'||action==='start')&&input.expectedHero!==state.active)
          return response({error:'RPG_HERO_CHANGED'},409);
        let payload={},bossSetting=null;
        const slingshot={ms:null};
        if(action==='port'){
          if(input.day!==day)return response({error:'RESET_DAY_CHANGED'},409);
          try{payload=RPG.portTrade(state,input.op,input.choice,input.qty,day,randomFraction)}
          catch(e){return response({error:String(e.message)},400)}
          const {data,error}=await db.rpc('baba_port_commit',{m:member.id,n:member.nickname,rev:revision,body:state,id,
            kind:input.op,quantity:input.qty,trade_day:day,payload});
          if(error?.message?.includes('LOTTERY_DAILY_LIMIT'))return response({error:'LOTTERY_DAILY_LIMIT'},409);
          if(error?.message?.includes('DICE_DAILY_LIMIT'))return response({error:'DICE_DAILY_LIMIT'},409);
          if(error?.message?.includes('RPG_CONFLICT'))continue;
          if(error)throw error;
          return response({ok:true,...data,...view(await read())});
        }
        if(action==='rpg'){
          try{
            if(input.op==='forge'&&RPG.forgeLevel(input.id)===6&&input.acceptLoss!==true)
              throw Error('7강 도전 전 장비 파괴 위험을 확인해 주세요.');
            if(input.op==='sell'||input.op==='papaSell'){
              const item=RPG.goods[input.id];
              // The biscuit pouch is the one item whose old quote was higher.
              if(item&&(input.unitPrice!=null||item.healthKind==='biscuitPouch')&&input.unitPrice!==RPG.salePrice(item))
                throw Error('매입가가 변경됐습니다. 게임에 다시 접속해 금액을 확인해 주세요.');
            }
            if(input.op==='repair'){
              // Old clients without a quote used lower prices. Only allow free repairs without a quote.
              const row=RPG.repairRows(state).find(r=>r.id===input.id&&r.slot===input.slot);
              if(row&&row.cost!==(input.repairCost??0))
                throw Error('수리비가 변경됐습니다. 게임에 다시 접속해 금액을 확인해 주세요.');
            }
            const crafted=input.op==='kuwaStart'||input.op==='kuwaFinish'
              ?KuwaHunt.run(state,input,input.op==='kuwaStart'?await usedBeforeStamina(state):0,day,Date.now(),slingshot)
              :RPG.command(state,input.op,input.id,input.slot,randomFraction);
            if(crafted)payload={crafted:input.op==='forge'?'forge:'+JSON.stringify(crafted):crafted};
          }catch(e){return response({error:String(e.message)},400)}
        }
        if(action==='start'){
          if(state.trips[id]?.poseidonPlayId)return response({error:'INVALID_PLAY'},409);
          if(input.location==='darkSea'&&input.darkRules!==DarkTrial.rules)return response({error:'암흑의 공포가 업데이트됐어요. 새로고침 후 다시 입장해 주세요.'},409);
          if(typeof input.location!=='string'||!Object.hasOwn(waters,input.location)||!RPG.current(state))return response({error:'캐릭터와 포인트를 선택해 주세요.'},400);
          if(input.selectedBoss!=null&&(typeof input.selectedBoss!=='string'||input.location!=='homecoming'||!RPG.homeBosses(waters).includes(input.selectedBoss)))
            return response({error:'별의 인도에서 보스를 다시 선택해 주세요.'},400);
          const required=RPG.pointLevelLock(RPG.current(state),input.location);
          if(required)return response({error:required},400);
          const equipmentLock=RPG.fishingLock(RPG.current(state));
          if(equipmentLock)return response({error:equipmentLock},409);
          if(input.location==='oceanLight'&&input.darkRules!==OceanTrial.rules)return response({error:'대양을 가르는 빛이 업데이트됐어요. 새로고침해 주세요.'},409);
          const gateLock=RPG.crystalGateLock(state,input.location);
          if(gateLock)return response({error:gateLock},409);
          if(input.location==='blackRoad'){
            const lock=RPG.blackRoadLock(state);
            if(lock)return response({error:lock},409);
          }
          const pier=input.location==='kuwaIsland';
          const used=pier?0:await usedBeforeStamina(state);
          try{
            if(pier)RPG.spendKuwaJig(state);
            else RPG.spendStamina(state,used,day);
          }catch(e){return response({error:String(e.message)},409)}
          const [master,override,tripClock]=await Promise.all([
            db.from('baba_masters').select('location').eq('member_id',member.id).eq('location',input.location).maybeSingle(),
            db.from('baba_admin_boss_encounters').select('species,setting_id').eq('member_id',member.id).eq('location',input.location).maybeSingle(),
            readTripClock(db)
          ]);
          if(master.error||override.error)throw master.error||override.error;
          bossSetting=override.data?.setting_id??null;
          let f;try{
            f=RPG.roll(state,input.location,waters,profiles,randomFraction,Boolean(master.data),randomFraction,override.data?.species,input.selectedBoss,tripClock);
          }catch(e){return response({error:String(e.message)},409)}
          // Only the first fish is playable at launch. Keep the next roll on the server.
          const {nextFight,...encounter}=f;
          payload={playId:id,catch:encounter,stamina:pier?RPG.remaining(state,await usedBeforeStamina(state),day):state.stamina};state.trips[id]=f;
          if(input.location==='oceanLight'){
            const rank=await db.rpc('baba_ocean_rank',{p_member:member.id});
            if(rank.error)throw rank.error;
            payload.oceanBest=Number(rank.data?.best)||0;
          }
          // Old unfinished casts cannot remain creditable indefinitely.
          for(const key of Object.keys(state.trips).slice(0,-50))delete state.trips[key]
        }
        if(action==='oceanFinish'){
          if(typeof input.abandoned!=='boolean'||!Number.isSafeInteger(input.endTick)||input.endTick<0||
             input.endTick>OceanTrial.ticks||(!input.abandoned&&input.endTick!==OceanTrial.ticks))
            return response({error:'INVALID_DARK_INPUT'},400);
          try{
            payload=OceanTrial.settle(state,id,input.trace,input.abandoned,randomFraction,input.endTick);
          }catch(e){
            if(['INVALID_DARK_INPUT','INVALID_OR_EXPIRED_PLAY'].includes(e.message))return response({error:e.message},400);
            throw e;
          }
          const {data,error}=await db.rpc('baba_ocean_finish',{m:member.id,rev:revision,body:state,id,payload});
          if(error?.message?.includes('RPG_CONFLICT'))continue;
          if(error)return response({error:['OCEAN_TOO_EARLY','INVALID_OR_EXPIRED_PLAY'].find(code=>error.message.includes(code))||'TRANSACTION_FAILED'},409);
          return response({ok:true,...data,oceanBest:data.best,...view(await read())});
        }
        if(action==='darkFinish'){
          if(typeof input.abandoned!=='boolean')return response({error:'INVALID_DARK_INPUT'},400);
          try{
            payload=DarkTrial.settle(state,id,input.trace,input.abandoned,randomFraction,input.endTick);
          }catch(e){
            if(['INVALID_DARK_INPUT','INVALID_OR_EXPIRED_PLAY'].includes(e.message))return response({error:e.message},400);
            throw e;
          }
          const {data,error}=await db.rpc('baba_dark_finish',{m:member.id,rev:revision,body:state,id,payload});
          if(error?.message?.includes('RPG_CONFLICT'))continue;
          if(error)return response({error:['DARK_TOO_EARLY','INVALID_OR_EXPIRED_PLAY'].find(code=>error.message.includes(code))||'TRANSACTION_FAILED'},409);
          return response({ok:true,...data,...view(await read())});
        }
        if(action==='saveCatch'){if(!state.trips[id]||state.trips[id].loc==='darkSea'||state.trips[id].loc==='oceanLight')return response({error:'INVALID_OR_EXPIRED_PLAY'},400);
          if(state.trips[id].overload)return response({error:'물고기의 돌진을 낚시대가 버티지 못했어요.'},409);
          if(state.trips[id].loc==='poseidonSea'){
            try{payload=PoseidonChain.land(state,id,()=>crypto.randomUUID())}
            catch(e){
              if(e.message==='INVALID_OR_EXPIRED_PLAY')return response({error:e.message},400);
              throw e;
            }
            const {data,error}=await db.rpc('baba_poseidon_land',{m:member.id,rev:revision,body:state,id,payload});
            if(error?.message?.includes('RPG_CONFLICT'))continue;
            if(error)return response({error:error.message.includes('INVALID_OR_EXPIRED_PLAY')?'INVALID_OR_EXPIRED_PLAY':'TRANSACTION_FAILED'},409);
            return response({ok:true,...data,...view(await read())});
          }
          const f=state.trips[id];
          if(f.loc==='tradeHarbor'&&(f.harbor?.stage!==4||!(Date.now()-f.harbor.since>=1800)))
            return response({error:'무역항 시합을 순서대로 마쳐 주세요.'},409);
          RPG.land(state,f,randomFraction);payload={landedDrop:f.drop,kingdomDrops:RPG.landedFish(f).flatMap(item=>item.kingdomDrops||[]),landedExtraDrop:f.extraDrop,announce:RPG.newsItem(f.drop)};
          if(f.loc==='tradeHarbor')payload.harborXp=f.harbor.xp;
          delete state.trips[id];
          if(f.loc==='blackRoad'&&f.nextFight){
            // Replaying the first receipt returns the same boss and cannot spend another trip.
            payload.nextPlayId=crypto.randomUUID();
            payload.nextFight={...f.nextFight,roadPlayId:id};
            state.trips[payload.nextPlayId]=payload.nextFight;
          }else if(f.roadPlayId)payload.roadPlayId=f.roadPlayId;
        }
        const commit={m:member.id,n:member.nickname,rev:revision,body:state,id,payload};
        const {data,error}=action==='start'
          ?await db.rpc('baba_rpg_start_with_boss',{...commit,p_setting:bossSetting})
          :action==='rpg'&&input.op==='kuwaStart'
          ?await db.rpc('baba_kuwa_start',commit)
          :action==='rpg'&&input.op==='kuwaFinish'
          ?await db.rpc('baba_kuwa_finish',{...commit,p_run:input.runId,p_ms:slingshot.ms})
          :await db.rpc('baba_rpg_commit',{...commit,op:action});
        if(error?.message?.includes('RPG_CONFLICT'))continue;
        if(error)return response({error:['DAILY_LIMIT_REACHED','INVALID_OR_EXPIRED_PLAY','INVALID_PLAY'].find(code=>error.message.includes(code))||'TRANSACTION_FAILED'},409);
        return response({ok:true,...workshopResult(data),...view(await read())});
      }
      return response({error:'다시 시도해 주세요.'},409)
    }
    if(action==='journal'){
      const {data,error}=await db.rpc('baba_journal_with_dark_times',{p_member:member.id});
      if(error)throw error;
      return response({ok:true,nickname:member.nickname,...data,darkPeriod:data.darkMonth,darkMonth:input.rankPeriods===1?data.darkMonth:day.slice(0,7)});
    }
    if (action === 'resetAllQuota') {
      if (typeof input.requestId !== 'string' || !uuid.test(input.requestId)
          || typeof input.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.day)) return response({error: 'INVALID_RESET_REQUEST'}, 400);
      const {data, error} = await db.rpc('baba_v335_reset_all', {p_request_id: input.requestId, p_admin: member.id, p_day: input.day});
      if (error) {
        if (error.message.includes('RESET_DAY_CHANGED')) return response({error: 'RESET_DAY_CHANGED'}, 409);
        if (error.message.includes('INVALID_RESET_REQUEST')) return response({error: 'INVALID_RESET_REQUEST'}, 400);
        throw error;
      }
      return response({ok: true, ...data});
    }
    if (action === 'leaderboard') {
      const selected=RankCycle.select(input.month??month,day);
      if (!selected)
        return response({error: 'INVALID_MONTH'}, 400);
      if (input.species && (typeof input.species!=='string'||!Object.hasOwn(profiles, input.species))) return response({error: 'INVALID_SPECIES'}, 400);
      const {data, error} = await db.rpc('baba_v3_rank', {p_member: member.id, p_month: selected.length===7?selected+'-01':selected, p_species: input.species || null});
      if (error) throw error;
      return response({ok: true, month: input.rankPeriods===1?selected:selected.slice(0,7),periodId:selected, ...data});
    }
    return response({error: 'UNKNOWN_ACTION'}, 400);
  } catch (error) {
    const message = String((error as Error)?.message || error);
    if (message === 'INVALID_OR_EXPIRED_LAUNCH_TOKEN' || message === 'GAME_SESSION_EXPIRED') return response({error: message}, 401);
    if (message === 'SERVER_KEY_NOT_CONFIGURED') return response({error: message}, 503);
    console.error('baba-game request failed', message);
    return response({error: 'SERVER_ERROR'}, 500);
  }
});
