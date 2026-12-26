'use strict';
// Presentation only. Keep shop hints out of gear effects, trade listings and saves.
// Read the numbers assigned by the point picker, never the order of the fish tables.
function shopPointLabel(numbers){
 const runs=[];
 for(const n of [...new Set(numbers)].sort((a,b)=>a-b)){
  const last=runs[runs.length-1];
  if(last&&n===last[1]+1)last[1]=n;
  else runs.push([n,n]);
 }
 return runs.map(([a,b])=>a===b?a+'번':a+'번부터 '+b+'번').join(', ')+' 포인트';
}

function shopSourceCatalog({RPG,waters,locationNames,blackRoadSources,gearEffect}){
 const entries=new Map(),road=new Set(Object.values(blackRoadSources));
 const witch=RPG.witchBossSources(waters),witchPoints=new Set(Object.values(witch));
 const common=['egghead','kingdom','lighthouse','sunkenGate','dreamIsland','blackSea','descendantsSea'];
 const kingdom=common.slice(1),gate=common.slice(3);
 const dropPoints=Object.keys(waters).filter(k=>k!=='blackRoad'&&k!=='nasrSea');
 // The harbor races bypass the ordinary accessory, ancient gear and scrap rolls.
 const accessoryPoints=dropPoints.filter(k=>k!=='darkSea'&&k!=='tradeHarbor');
 const ordinary=accessoryPoints.filter(k=>k!=='oceanLight');
 const timed='암흑의 공포와 대양을 가르는 빛은 성공 시에만 획득';
 const aliases={knight:'knightReel',royalrod:'royalRod'};
 const prototypes={
  ...Object.fromEntries(Object.entries(RPG.rolledGear).map(([id,g])=>[id,[g.name,g.type]])),
  obsidianRod:[RPG.epicEquipment.obsidianRod.name,'rod'],
  mobidonReel:[RPG.epicEquipment.mobidonReel.name,'reel'],
  knightReel:[RPG.epicEquipment.knight.name,'reel'],royalRod:[RPG.epicEquipment.royalrod.name,'rod'],
  fusionRod:[RPG.epicEquipment.fusionRod.name,'rod'],fusionReel:[RPG.epicEquipment.fusionReel.name,'reel'],
  crystalRod:[RPG.epicEquipment.crystalRod.name,'rod'],crystalReel:[RPG.epicEquipment.crystalReel.name,'reel'],
  ambrosia:['암브로시아','acc'],guardianRing:[RPG.blackSeaRelics.guardianRing.name,'acc'],
  knightBelt:[RPG.blackSeaRelics.knightBelt.name,'acc']
 };
 function add(ids,points,{boss,short,extra='',craft='',use='',native=true}={}){
  // The crossing and the witch's orb can also award the native catch's loot.
  const keys=new Set(points);
  if(!craft&&native){
   if(boss?blackRoadSources[boss]:points.some(k=>road.has(k)))keys.add('blackRoad');
   if(waters.witchIsland&&(boss?witch[boss]:points.some(k=>witchPoints.has(k))))keys.add('witchIsland');
  }
  const locations=[...keys].map(k=>locationNames[k]);
  const numbers=locations.map(name=>parseInt(name,10)).filter(Number.isFinite);
  const water=numbers.length&&numbers.length===locations.length?shopPointLabel(numbers):
   points===dropPoints?'빈 나스르의 부탁을 제외한 모든 포인트':locations.join(', ');
  const source=[water,craft].filter(Boolean).join(' · ');
  const condition=boss?'보스 '+fishDisplayName(boss):'';
  const detail=[condition,points===accessoryPoints?'대양을 가르는 빛은 성공 시에만 획득':'',extra].filter(Boolean).join(' · ');
  const brief=[craft||short||water,condition].filter(Boolean).join(' · ');
  for(const id of ids){
   const g=RPG.goods[id];
   const [name,type]=prototypes[id]||[g.previewName||g.name,g.type];
   const group=id==='polarSeal'?'acc':({rod:'tackle',reel:'tackle',scrap:'part',hat:'apparel',shirt:'apparel',pants:'apparel',boots:'apparel'})[type]||type;
   // Show the possible range for rolled gear, never an arbitrary owned copy.
   const epicId=id==='royalRod'?'royalrod':id==='knightReel'?'knight':id;
   const epic=RPG.epicEquipment[epicId]||RPG.rolledGear[id];
   // Some prototypes are only stored under a rolled key. Read their fixed
   // equip level without rolling an item or showing one roll as its effect.
   const relic=RPG.blackSeaRelics[id];
   let level=g?.level??epic?.level;
   if(relic)level=RPG.goods[id+relic.min].level;
   if(id==='ambrosia')level=RPG.goods.ambrosia30.level;
   if(!level&&epic?.describe){
    const key=[epic.keyPrefix||epicId,...epic.ranges.map(([min])=>min)].join('_');
    level=epic.describe(key)?.level;
   }
   const effect=use||g?.previewEffect||epic?.options||
    (RPG.blackSeaRelics[id]?RPG.accessoryEffect(id):gearEffect(id));
   // Keep stable point keys and acquisition rules for the voyage log. Display
   // labels, item levels and the order of the fish tables are not progression.
   entries.set(id,{id,name,group,locations,numbers,brief,source,detail,effect,
    points:[...keys],boss,craft,extra,level});
  }
 }
 const port={extra:'항구 낚시 상점에서도 구매 가능'};
 const alley='으슥한 골목길에서도 구매 가능';
 const fromRobotIsland='로봇섬부터',fromKingdom='가라앉은 왕국부터',fromGate='백각기사의 침수 성문부터';
 add(['a0','a1','a2','a3','a4','a5','a6','biscuitPouch'],accessoryPoints,port);
 add(Object.keys(RPG.goods).filter(id=>RPG.goods[id].owner),accessoryPoints);
 add(['nectar'],common,{short:fromRobotIsland});
 add(['ambrosia','hebeBlessing'],kingdom,{short:fromKingdom});
 add(['christopherRing'],dropPoints,{extra:'착용 Lv.1 · '+timed+' · 상점 매입 전용'});
 add(['heraclesRing'],gate,{short:fromGate});
 add(['blackKnightSpearTip'],kingdom,{short:fromKingdom});
 add(['ruby'],['scylla'],{boss:waters.scylla[0]});
 add(['metalNecklace'],['egghead'],{boss:waters.egghead[0]});
 add(['bladeNecklace','ancientRoyalCrown'],['kingdom'],{boss:waters.kingdom[0]});
 add(['whaleEye'],['sunkenGate'],{boss:waters.sunkenGate[0]});
 add(['keeperFang','keeperScale'],['dreamIsland'],{boss:waters.dreamIsland[0]});
 add(['guardianRing','knightBelt'],['blackSea'],{boss:waters.blackSea[0]});

 add(['ancientrod0','ancientreel0'],ordinary);
 add(RPG.cursedGear,dropPoints.filter(RPG.cursedPoint),{short:'갯바위부터 · Lv.10 이상 포인트',
  extra:timed});
 add(['staffUpper','staffLower'],['scylla'],{boss:waters.scylla[1],extra:'상단과 하단을 모아 함께 장착'});
 add(['afterglowRod'],['lighthouse'],{boss:waters.lighthouse[0]});
 add(['blackKnightRod','blackKnightReel'],common.filter(k=>k!=='dreamIsland'),{short:fromRobotIsland+' · 몽환의 섬 제외'});
 add(['deepSeaRod','rainbowReel'],['dreamIsland']);
 add(['electricRod','electricReel'],[],{craft:'동아Inc. 조립',extra:'로봇섬에서 장비별 부품 3종 수집 · Lv.55부터 '+RPG.goods.electricRod.name+'와 '+RPG.goods.electricReel.name+'을 결합해 장착'});
 add(['knightReel'],[],{craft:'동아Inc. 조립',extra:'가라앉은 왕국에서 '+fishDisplayName(waters.kingdom[0])+'를 잡아 릴 문서 획득'});
 add(['royalRod'],[],{craft:'동아Inc. 조립',extra:'백각기사의 침수 성문에서 성문지기 백각일각고래를 잡아 로드 문서와 백각 수집'});
 add(['devilJig','lureJig','poseidonShard'],['mystery','scylla',...common],{short:'미스터리 섬부터'});
 add(['rainbowJig'],['dreamIsland']);
 add(['eclipseRing','predatorNecklace'],['darkSea'],{extra:'2분간 6마리 이상 낚으면 획득 가능'});
 add(['fullMoonJig'],['darkSea'],{extra:'2분간 6마리 이상 낚으면 획득 가능 · 보관함의 지그 탭에서 달빛 비늘 '+RPG.moonScaleCost+'개로도 교환 가능'});
 add(['moonScale'],['darkSea'],{extra:'6~7마리 1개 · 8~11마리 2개 · 12마리 이상 3개',use:RPG.moonScaleCost+'개로 보름달의 지그 1개 교환'});
 for(const id of RPG.captainGear){
  add([id],['ghostIsland'],{boss:'해적선장',extra:'착용 Lv.'+RPG.goods[id].level});
 }
 for(const id of RPG.crystalGear){
  add([id],['crystalGate'],{boss:waters.crystalGate[0],extra:'착용 Lv.'+RPG.goods[id].level});
 }
 for(const [id,boss] of [['raulRing','라울'],['museNecklace','뮤즈']]){
  add([id],['crystalCastle'],{boss,extra:'두 기사를 모두 잡으면 획득 가능'});
 }
 add(['queenMirror'],['crystalCastle'],{boss:'라울·뮤즈',native:false,
  extra:'크리스탈성에서 두 기사를 모두 잡으면 획득 가능 · 착용 Lv.'+RPG.queenMirror.level});
 for(const id of RPG.crystalMaterials){
  add([id],['crystalCastle'],{native:false,extra:'뿔고래 한 마리당 수정 2~3개 · 네 종류 모두 같은 확률',
   use:'크리스탈 연구실 제작 재료 · 로드 '+RPG.crystalRecipes.crystalRod[id]+'개 / 릴 '+RPG.crystalRecipes.crystalReel[id]+'개'});
 }
 for(const [id,recipe] of Object.entries(RPG.crystalRecipes)){
  const parts=Object.entries(recipe).map(([part,n])=>RPG.goods[part].name+' '+n+'개');
  add([id],['crystalCastle'],{craft:'크리스탈 연구실 제작',
   extra:'Lv.111부터 두 기사를 잡고 여왕을 누르세요. '+parts.join(' · ')+' · '+RPG.crystalCraftCost.toLocaleString('ko-KR')+'코인'});
 }
 for(const [boss,material,relic] of [['범고래','whaleLeather','orcaTooth'],['흰긴수염고래','whaleBaleen','whaleWing']]){
  add([material],['glacierRoad'],{boss,extra:'빙하의 길에서 마리당 1개',use:'설원 방한복 한 부위당 고래가죽·고래수염 각 1개'});
  add([relic],['glacierRoad'],{boss,extra:'착용 Lv.123'});
 }
 add(['kuwaTreasure'],['kuwaIsland'],{extra:'영구 장신구'});
 add(['kuwaFruit'],['kuwaIsland'],{extra:'이장님의 새총 도전에서 5마리 명중 시 5개',use:'5개로 쿠와 지그 2개 교환 · 100개로 쿠와새 팬던트 제작'});
 add(['kuwaJig'],['kuwaIsland'],{craft:'쿠와 열매 5개로 소모용 지그 2개 교환'});
 add(['kuwaPendant'],['kuwaIsland'],{craft:'쿠와 열매 100개로 이장님에게 제작'});
 add(['soulEssence'],['witchIsland'],{extra:'보스 등급에 따라 1~5개',use:'세리의 공방에서 구슬·모자·망토 제작'});
 add(['witchFragment'],['witchIsland'],{extra:'마녀의 섬 보스 처치 시 '+RPG.witchFragmentChance*100+'% 확률로 1개 획득',use:'세리의 공방에서 모자·망토 제작'});
 for(const [id,recipe] of Object.entries(RPG.witchRecipes)){
  const parts=Object.entries(recipe).filter(([,n])=>n).map(([part,n])=>RPG.goods[part].name+' '+n+'개');
  add([id],['witchIsland'],{craft:'세리의 공방 제작',extra:parts.join(' · ')});
 }
 add(['nasrNecklace'],['nasrSea'],{boss:'심해의 폭군 자하크',native:false,
  extra:'Lv.191 · 첫 승리 후 빈 나스르와 대화하면 현상금 2,000만 코인과 목걸이를 캐릭터당 한 번만 받습니다.'});
 add(['angelRosary'],['lostSouls'],{native:false,extra:'미카엘의 의뢰 · 구름 속 물고기를 낚으면 획득 가능',
  use:'로빈슨의 지도와 나침반을 소지하고 미카엘에게 돌려주면 귀향합니다.'});
 add(RPG.soulGear,['lostSouls'],{native:false,extra:'날개 달린 물고기를 낚으면 획득 가능 · 착용 Lv.195'});
 add(['polarSeal'],[],{native:false,craft:'Lv.200 · 1~29번 어종도감 완성',extra:'마스터 전용 칸에 자동 장착 · 30번 ‘집으로’에서 하루 한 번 보스 소환',
  use:RPG.goods.polarSeal.effect});
 add(['serpentLeather'],['knightCanal'],{boss:'거대 바다뱀',extra:'랜딩 시 1개 확정',native:false});
 add(['serpentBelt'],['knightCanal'],{craft:'조드에게 가죽조각 5개와 10만 코인으로 제작',extra:'제작할 때마다 옵션별 수치 결정'});
 for(const g of Object.values(RPG.canalItems))if(g.dropChance){
  add([g.art],['knightCanal'],{extra:'보스 외 어종 · 획득 시 옵션별 수치 결정',native:false});
 }
 add(['robinsonBelt'],['tradeHarbor'],{boss:'미스터 로빈슨',extra:'줄다리기 승리 시 획득 가능 · 착용 Lv.183',native:false});
 add(['robinsonMap','robinsonCompass'],['tradeHarbor'],{boss:'미스터 로빈슨',extra:'첫 승리 후 로빈슨과 대화하면 각각 1개 획득',native:false,
  use:'최종 엔딩에 지도와 나침반 모두 필요 · 영구 보관 · 장착·판매·거래·우편·삭제 불가'});
 add(['smithHammer'],['volcanoIsland'],{extra:'랜딩 성공 시 획득 가능',use:'화산 마을 대장간 영구 개방'});
 add(['obsidian'],['volcanoIsland'],{extra:'처음부터 수집 가능 · 화산왕 이그니온 랜딩 시 3개',use:'흑요석 로드 제작에 '+RPG.obsidianRecipe.obsidian+'개 필요'});
 add(['ignionScale'],['volcanoIsland'],{boss:'화산왕 이그니온',extra:'랜딩 시 비늘 1개 확정',use:'이그니온 의상 제작 재료'});
 for(const [id,count] of Object.entries(RPG.ignionRecipe)){
  add([id],['volcanoIsland'],{craft:'화산 마을 대장간 · 이그니온의 비늘 '+count+'개'});
 }
 add(['obsidianRod'],['volcanoIsland'],{craft:'망치 획득 후 화산 마을 대장간에서 제작'});
 add(['machineHeart'],['scientistIsland'],{boss:'포식왕 모비돈',use:'박사의 연구소에서 모비돈의 심장 릴 제작'});
 add(['mobidonReel'],['scientistIsland'],{craft:'박사의 연구소에서 제작'});
 add(['oceanCompass'],['oceanLight'],{extra:'90초 안에 5마리 이상 낚으면 획득 가능 · 착용 Lv.140'});
 add(RPG.glacierRecipes,['glacierRoad'],{craft:'방한복 장인에게 제작',
  extra:'Lv.123부터 대기 화면 오른쪽 장인을 누르세요. 한 부위당 고래가죽과 고래수염 각 1개'});
 for(const id of RPG.poseidonGear){
  add([id],['poseidonSea'],{extra:'첫 번째부터 세 번째까지 백옥빛 물고기를 낚을 때마다 획득 가능 · 착용 Lv.'+RPG.goods[id].level});
 }
 add(['fusionRod','fusionReel','scholarJig'],['descendantsSea'],{craft:'후손들의 섬 연구소 제작',
  extra:'Lv.95부터 연구소에서만 제작 · 보석 5종과 트라니륨 각 20개, 50,000코인 필요 · 트라니륨은 후손들의 섬에서 획득'});

 add(['rustRod','rustReel'],ordinary);
 add(Object.values(RPG.recipes).flat(),['egghead']);
 add(['secretScroll'],['kingdom'],{boss:waters.kingdom[0],extra:alley});
 add(['rodScroll'],['sunkenGate'],{boss:waters.sunkenGate[0],extra:alley});
 add(['whiteHorn'],['sunkenGate'],{boss:waters.sunkenGate[0],extra:'침수 성문에서 마리당 1개',use:'왕국기사의 로드 조립 재료'});
 for(const id of Object.keys(RPG.gemNames)){
  const use=[RPG.kingdomRecipe[id]?'왕국기사의 릴·로드 조립':'왕국기사의 로드 조립','집성 장비·텅스텐 지그 제작 시 각 '+RPG.fusionRecipe[id]+'개'];
  if(RPG.mobidonRecipe[id])use.push('모비돈의 심장 릴 제작 시 '+RPG.mobidonRecipe[id]+'개');
  add([id],[...(id==='sapphireGem'?gate:kingdom),'ghostIsland'],{short:id==='sapphireGem'?fromGate:fromKingdom,
   extra:'낚시로 발견 시 종류를 합해 2~3개 · 유령어의 보석주머니는 보석 3개 확정 · '+alley,use:use.join(' · ')});
 }
 add(['tranium'],['descendantsSea'],{extra:'낚시로 재료 발견 시 보석 5종과 트라니륨 중 무작위로 총 2~3개 · 상점 구매·판매 불가',
  use:'집성 장비·텅스텐 지그 제작 시 각 '+RPG.fusionRecipe.tranium+'개 · 모비돈의 심장 릴 제작 시 '+RPG.mobidonRecipe.tranium+'개'});
 add(['forgeStone'],dropPoints,{extra:'발견할 때마다 1개 · '+timed+' · Mr.대장간 매입가 개당 '+RPG.forgeStoneSellPrice+'코인',use:'장비 강화 시 목표 강화 단계당 1개'});

 function lookup(itemId){
  const id=RPG.canonicalAncient(RPG.baseId(itemId));
  if(!id)return;
  const g=RPG.goods[id];
  return entries.get(Object.hasOwn(aliases,id)?aliases[id]:g?.healthKind||g?.art||id);
 }
 return {entries,lookup};
}

function setupShopSources(options){
 const {entries,lookup}=shopSourceCatalog(options);
 const make=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  return node;
 };
 function addLine(box,id,materials=false){
  const entry=lookup(id);
  if(entry)box.append(make('small',materials?'재료 획득처 · '+entry.detail:'획득처 · '+entry.brief,'shopSourceLine'));
 }
 let dialog;
 function build(){
  dialog=document.createElement('dialog');dialog.id='shopSources';
  dialog.setAttribute('aria-labelledby','shopSourceTitle');
  dialog.innerHTML=`
   <div class="sourceHeader"><h2 id="shopSourceTitle">장비·보물·재료 획득처</h2><button type="button" id="shopSourceClose" autofocus>닫기</button></div>
   <div class="sourceFilters">
    <input id="shopSourceQuery" type="search" aria-label="아이템, 효과, 포인트, 보스 검색" placeholder="아이템, 효과, 포인트, 보스 검색" autocomplete="off">
    <select id="shopSourceGroup" aria-label="아이템 종류">
     <option value="all">전체</option><option value="acc">장신구</option><option value="tackle">로드·릴</option>
     <option value="apparel">의류</option><option value="jig">지그</option><option value="part">재료 · 중요 아이템</option>
    </select>
   </div>
   <p>12번과 23번, 30번은 어종의 원래 포인트를 기준으로 보상을 확인하세요. 30번에서는 일회성 의뢰 보상을 다시 받지 못합니다.</p>
   <div id="shopSourceCount" role="status"></div>
   <ul id="shopSourceList" tabindex="0" aria-label="획득처 목록"></ul>`;
  document.body.append(dialog);
  const find=id=>dialog.querySelector('#'+id);
  const query=find('shopSourceQuery'),group=find('shopSourceGroup'),list=find('shopSourceList');
  const normalize=s=>s.toLowerCase().replace(/\s/g,'');
  const rows=[...entries.values()].map(entry=>{
   const {id,name,source,detail,effect,locations,numbers}=entry;
   const item=make('li'),copy=make('div');
   copy.append(make('b',name),make('span',source));
   if(detail)copy.append(make('small',detail));
   const src=options.image(id);
   if(src){
    const icon=make('img');icon.alt='';icon.loading='lazy';icon.src=src;
    icon.onerror=()=>{icon.hidden=true};item.append(icon);
   }
   item.append(copy);
   if(effect)item.append(make('small',(entry.group==='part'?'용도':'효과')+' · '+effect,'sourceEffect'));
   return {item,group:entry.group,name:normalize(name),source:normalize(source),detail:normalize(detail),
    effect:normalize(effect),numbers,locations:locations.map(normalize)};
  });
  function filter(){
   const text=normalize(query.value);
   const point=text.match(/^(\d+)(?:\.|번)?(?:포인트)?$/);
   // Put matching names, exclusive points and bosses before common loot.
   const matches=[];
   for(const row of rows){
    if(group.value!=='all'&&row.group!==group.value)continue;
    let priority=0;
    if(point){
     if(!row.numbers.includes(Number(point[1])))continue;
     priority=row.numbers.length;
    }else if(text&&!row.name.includes(text)){
     if(row.source.includes(text))priority=1+row.locations.length;
     else if(row.locations.some(place=>place.includes(text)))priority=1+row.locations.length;
     else if(row.detail.includes(text))priority=12;
     else if(row.effect.includes(text))priority=30;
     else continue;
    }
    matches.push({item:row.item,priority});
   }
   const count=matches.length;
   list.replaceChildren(...matches.sort((a,b)=>a.priority-b.priority).map(row=>row.item));
   find('shopSourceCount').textContent=count?'총 '+count+'종':'일치하는 아이템이 없어요.';
   list.scrollTop=0;
  }
  BabaDialog.picker(group);
  query.oninput=group.onchange=filter;
  find('shopSourceClose').onclick=()=>dialog.close();
  dialog.onclose=()=>{group.value='all';BabaDialog.picker(group);query.value='';filter()};
  filter();
 }
 function addButton(title){
  const open=make('button','획득처');open.id='shopSourcesOpen';open.type='button';
  open.setAttribute('aria-haspopup','dialog');
  open.onclick=()=>{if(!dialog)build();dialog.showModal();dialog.querySelector('ul').scrollTop=0};
  title.append(open);
 }
 return {addLine,addButton,entries,lookup};
}
