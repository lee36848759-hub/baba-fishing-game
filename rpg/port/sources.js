'use strict';
// Presentation only. Keep shop hints out of gear effects, trade listings and saves.
function shopSourceCatalog({RPG,waters,locationNames,blackRoadSources}){
 const entries=new Map(),road=new Set(Object.values(blackRoadSources));
 const common=['egghead','kingdom','lighthouse','sunkenGate','dreamIsland','blackSea','descendantsSea'];
 const kingdom=common.slice(1),gate=common.slice(3);
 const allPoints=Object.keys(waters).filter(k=>k!=='blackRoad');
 const accessoryPoints=allPoints.filter(k=>k!=='darkSea');
 const ordinary=accessoryPoints.filter(k=>k!=='oceanLight');
 const timed='암흑의 공포와 대양을 가르는 빛에서는 성공 시에만 획득 가능';
 const aliases={knight:'knightReel',royalrod:'royalRod'};
 const prototypes={
  obsidianRod:[RPG.epicEquipment.obsidianRod.name,'rod'],
  mobidonReel:[RPG.epicEquipment.mobidonReel.name,'reel'],
  knightReel:[RPG.epicEquipment.knight.name,'reel'],royalRod:[RPG.epicEquipment.royalrod.name,'rod'],
  fusionRod:[RPG.epicEquipment.fusionRod.name,'rod'],fusionReel:[RPG.epicEquipment.fusionReel.name,'reel'],
  crystalRod:[RPG.epicEquipment.crystalRod.name,'rod'],crystalReel:[RPG.epicEquipment.crystalReel.name,'reel'],
  ambrosia:['암브로시아','acc'],guardianRing:[RPG.blackSeaRelics.guardianRing.name,'acc'],
  knightBelt:[RPG.blackSeaRelics.knightBelt.name,'acc']
 };
 function add(ids,points,{boss,short,extra='',craft=''}={}){
  // The crossing uses each species' native item pool.
  const crossing=boss?!!blackRoadSources[boss]:points.some(k=>road.has(k));
  const keys=crossing?[...points,'blackRoad']:points;
  const locations=keys.map(k=>locationNames[k]);
  const water=points===allPoints?'전포인트':points===ordinary?'일반 낚시터 전체':
   points===accessoryPoints?'일반 낚시터 전체 · 대양을 가르는 빛 성공 시':locations.join(', ');
  const condition=boss?'보스 '+fishDisplayName(boss):'';
  const detail=[condition,extra].filter(Boolean).join(' · ');
  const brief=[craft||short||water,condition].filter(Boolean).join(' · ');
  for(const id of ids){
   const g=RPG.goods[id];
   const [name,type]=prototypes[id]||[g.previewName||g.name,g.type];
   const group=({rod:'tackle',reel:'tackle',scrap:'part',hat:'apparel',shirt:'apparel',pants:'apparel',boots:'apparel'})[type]||type;
   entries.set(id,{id,name,group,locations,brief,source:craft||water,detail});
  }
 }
 const port={extra:'항구 낚시 상점에서도 구매 가능'};
 const alley='으슥한 골목길에서도 구매 가능';
 const fromRobotIsland='로봇섬부터',fromKingdom='가라앉은 왕국부터',fromGate='백각기사의 침수 성문부터';
 add(['a0','a1','a2','a3','a4','a5','a6','biscuitPouch'],accessoryPoints,port);
 add(Object.keys(RPG.goods).filter(id=>RPG.goods[id].owner),accessoryPoints);
 add(['nectar'],common,{short:fromRobotIsland});
 add(['ambrosia','hebeBlessing'],kingdom,{short:fromKingdom});
 add(['christopherRing'],allPoints,{extra:'착용 Lv.1 · '+timed+' · 상점 매입 전용'});
 add(['heraclesRing'],gate,{short:fromGate});
 add(['blackKnightSpearTip'],kingdom,{short:fromKingdom});
 add(['ruby'],['scylla'],{boss:waters.scylla[0]});
 add(['metalNecklace'],['egghead'],{boss:waters.egghead[0]});
 add(['bladeNecklace','ancientRoyalCrown'],['kingdom'],{boss:waters.kingdom[0]});
 add(['whaleEye'],['sunkenGate'],{boss:waters.sunkenGate[0]});
 add(['keeperFang','keeperScale'],['dreamIsland'],{boss:waters.dreamIsland[0]});
 add(['guardianRing','knightBelt'],['blackSea'],{boss:waters.blackSea[0]});

 add(['ancientrod0','ancientreel0'],ordinary);
 add(RPG.cursedGear,allPoints.filter(RPG.cursedPoint),{short:'갯바위부터 · Lv.10 이상 포인트',
  extra:timed+' · 장비당 최대 체력 10% 감소'});
 add(['staffUpper','staffLower'],['scylla'],{boss:waters.scylla[1]});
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
 add(['moonScale'],['darkSea'],{extra:'6~7마리 1개 · 8~11마리 2개 · 12마리 이상 3개 · 보름달의 지그 교환 재료'});
 for(const id of RPG.captainGear){
  const item=RPG.goods[id];
  add([id],['ghostIsland'],{boss:'해적선장',extra:'착용 Lv.'+item.level+' · '+item.effect});
 }
 for(const id of RPG.crystalGear){
  const item=RPG.goods[id];
  add([id],['crystalGate'],{boss:waters.crystalGate[0],extra:'착용 Lv.'+item.level+' · '+(item.previewEffect||item.effect)});
 }
 for(const [id,boss] of [['raulRing','라울'],['museNecklace','뮤즈']]){
  add([id],['crystalCastle'],{boss,extra:'두 기사를 모두 잡으면 획득 가능 · '+RPG.goods[id].previewEffect});
 }
 for(const id of RPG.crystalMaterials){
  add([id],['crystalCastle'],{extra:'뿔고래를 낚으면 획득 가능 · 크리스탈 연구실 제작 재료'});
 }
 for(const [id,recipe] of Object.entries(RPG.crystalRecipes)){
  const parts=Object.entries(recipe).map(([part,n])=>RPG.goods[part].name+' '+n+'개');
  add([id],['crystalCastle'],{craft:'크리스탈성 정문 · 크리스탈 연구실 제작',
   extra:'Lv.111부터 두 기사를 잡고 여왕을 누르세요. '+parts.join(' · ')+' · '+RPG.crystalCraftCost.toLocaleString('ko-KR')+'코인 · 카운터 무효 '+RPG.castleGuardRanges[id].join('~')+'% 무작위'});
 }
 for(const [boss,material,relic] of [['범고래','whaleLeather','orcaTooth'],['흰긴수염고래','whaleBaleen','whaleWing']]){
  add([material],['glacierRoad'],{boss,extra:'마리당 1개 · 설원 방한복 제작 재료'});
  add([relic],['glacierRoad'],{boss,extra:'착용 Lv.123 · '+RPG.accessoryEffect(relic,1)});
 }
 add(['kuwaTreasure'],['kuwaIsland'],{extra:'영구 장신구 · '+RPG.accessoryEffect('kuwaTreasure',1)});
 add(['kuwaFruit'],['kuwaIsland'],{extra:'이장님의 새총 도전에서 5마리 명중'});
 add(['kuwaJig'],['kuwaIsland'],{craft:'쿠와 열매 5개로 소모용 지그 2개 교환'});
 add(['kuwaPendant'],['kuwaIsland'],{craft:'쿠와 열매 100개로 이장님에게 제작 · 캐릭터당 1회'});
 add(['smithHammer'],['volcanoIsland'],{extra:'랜딩 성공 시 획득 · 화산 마을 대장간 영구 개방'});
 add(['obsidian'],['volcanoIsland'],{extra:'처음부터 수집 가능 · 화산왕 이그니온 랜딩 시 3개'});
 add(['ignionScale'],['volcanoIsland'],{boss:'화산왕 이그니온',extra:'랜딩 시 비늘 1개 확정 · 이그니온 의상 제작 재료'});
 for(const [id,count] of Object.entries(RPG.ignionRecipe)){
  add([id],['volcanoIsland'],{craft:'화산 마을 대장간 · 이그니온의 비늘 '+count+'개',extra:RPG.goods[id].effect});
 }
 add(['obsidianRod'],['volcanoIsland'],{craft:'망치 획득 후 화산 마을 대장간에서 제작',extra:RPG.epicEquipment.obsidianRod.options});
 add(['machineHeart'],['scientistIsland'],{boss:'포식왕 모비돈',extra:'박사의 연구소에서 심장 릴 제작에 사용'});
 add(['mobidonReel'],['scientistIsland'],{craft:'과학자들의 섬 · 박사의 연구소에서 제작',extra:RPG.epicEquipment.mobidonReel.options});
 add(['oceanCompass'],['oceanLight'],{extra:'90초 안에 5마리 이상 낚으면 획득 가능 · 착용 Lv.140 · '+RPG.accessoryEffect('oceanCompass',1)});
 add(RPG.glacierRecipes,['glacierRoad'],{craft:'빙하의 길 · 방한복 장인에게 제작',
  extra:'Lv.123부터 대기 화면 오른쪽 장인을 누르세요. 한 부위당 고래가죽과 고래수염 각 1개 · 4부위 착용 시 결빙 면역'});
 for(const id of RPG.poseidonGear){
  const item=RPG.goods[id];
  add([id],['poseidonSea'],{extra:'첫 번째부터 세 번째까지 백옥빛 물고기를 낚을 때마다 획득 가능 · 착용 Lv.'+item.level+' · '+item.effect});
 }
 add(['fusionRod','fusionReel','scholarJig'],[],{craft:locationNames.descendantsSea+' 연구소 제작',
  extra:'Lv.95부터 연구소에서만 제작 · 보석 6종 각 20개와 50,000코인 필요 · 트라니륨은 후손들의 섬에서 획득'});

 add(['rustRod','rustReel'],ordinary);
 add(Object.values(RPG.recipes).flat(),['egghead']);
 add(['secretScroll'],['kingdom'],{boss:waters.kingdom[0],extra:alley});
 add(['rodScroll'],['sunkenGate'],{boss:waters.sunkenGate[0],extra:'왕국기사의 로드 조합 재료 · '+alley});
 add(['whiteHorn'],['sunkenGate'],{boss:waters.sunkenGate[0],extra:'왕국기사의 로드 조합 재료 · 한 마리당 1개'});
 add(Object.keys(RPG.gemNames).filter(id=>id!=='sapphireGem'),kingdom,{short:fromKingdom,extra:alley});
 add(['sapphireGem'],gate,{short:fromGate,extra:alley});
 add(['tranium'],['descendantsSea'],{extra:'일반 낚시로 획득 · 상점 구매·판매 불가'});
 add(['forgeStone'],allPoints,{extra:'낚시로 획득 · '+timed+' · Mr.대장간 매입가 개당 '+RPG.forgeStoneSellPrice+'코인'});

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
    <input id="shopSourceQuery" type="search" aria-label="아이템, 낚시터, 보스 검색" placeholder="아이템, 낚시터, 보스 검색" autocomplete="off">
    <select id="shopSourceGroup" aria-label="아이템 종류">
     <option value="all">전체</option><option value="acc">장신구</option><option value="tackle">로드·릴</option>
     <option value="apparel">의류</option><option value="jig">지그</option><option value="part">제작 재료</option>
    </select>
   </div>
   <p>흑해로 가는 길에서는 만난 어종의 원래 낚시터에 따라 보물과 재료가 나와요.</p>
   <div id="shopSourceCount" role="status"></div>
   <ul id="shopSourceList" tabindex="0" aria-label="획득처 목록"></ul>`;
  document.body.append(dialog);
  const find=id=>dialog.querySelector('#'+id);
  const query=find('shopSourceQuery'),group=find('shopSourceGroup'),list=find('shopSourceList');
  const normalize=s=>s.toLowerCase().replace(/\s/g,'');
  const rows=[...entries.values()].map(entry=>{
   const {id,name,source,detail,locations}=entry;
   const item=make('li'),copy=make('div');
   copy.append(make('b',name),make('span',source));
   if(detail)copy.append(make('small',detail));
   const src=options.image(id);
   if(src){
    const icon=make('img');icon.alt='';icon.loading='lazy';icon.src=src;
    icon.onerror=()=>{icon.hidden=true};item.append(icon);
   }
   item.append(copy);
   return {item,group:entry.group,name:normalize(name),source:normalize(source),detail:normalize(detail),locations:locations.map(normalize)};
  });
  function filter(){
   const text=normalize(query.value);
   // Put matching names, exclusive points and bosses before common loot.
   const matches=[];
   for(const row of rows){
    if(group.value!=='all'&&row.group!==group.value)continue;
    let priority=0;
    if(text&&!row.name.includes(text)){
     if(row.source.includes(text))priority=1+row.locations.length;
     else if(row.detail.includes(text))priority=12;
     else if(row.locations.some(place=>place.includes(text)))priority=20;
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
 return {addLine,addButton};
}
