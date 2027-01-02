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
