'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const html=read('index.html');
const gear=html.match(/function gearEffect\(id,count=1\)\{[\s\S]*?\n \}/)[0];
const names=html.match(/const locationNames=\{[^;]+;/)[0];
const {RPG,entries,lookup,sourceOptions}=vm.runInNewContext([
 read('rpg/fish-labels.js'),read('rpg/model.js'),read('rpg/fish.js'),read('rpg/dark/species.js'),read('rpg/dark/engine.js'),
 read('rpg/poseidon/species.js'),read('rpg/poseidon/chain.js'),read('rpg/ghost/species.js'),read('rpg/crystal/species.js'),
 read('rpg/castle/species.js'),read('rpg/glacier/species.js'),
 read('rpg/kuwa/species.js'),read('rpg/ocean/species.js'),read('rpg/scientist/species.js'),read('rpg/volcano/species.js'),read('rpg/harbor/species.js'),read('rpg/canal/species.js'),read('rpg/nasr/species.js'),
 read('rpg/witch/species.js'),read('rpg/port/sources.js'),names,gear,
 'const sourceOptions={RPG,waters,locationNames,blackRoadSources,gearEffect};',
 '({RPG,sourceOptions,...shopSourceCatalog(sourceOptions)})'
].join('\n'));

// Use the selector order from the game, including gaps and both special fishing areas.
const numbered={...sourceOptions,locationNames:{}};
const picker=html.match(/<select id="location".*?<\/select>/s)[0];
for(const [i,[,id]] of [...picker.matchAll(/<option value="([^"]+)">/g)].entries()){
 numbered.locationNames[id]=String(i+1).padStart(2,'0')+'. '+sourceOptions.locationNames[id];
}
const guideCode=read('rpg/fish-labels.js')+'\n'+read('rpg/port/sources.js');
const catalog=vm.runInNewContext(guideCode+'\nshopSourceCatalog(numbered)',{numbered});
test('numbered locations merge consecutive points only and preserve boss and crafting conditions',()=>{
 const item=catalog.lookup;
 assert.equal(item('cursedRod').source,'2번부터 27번 포인트');
 assert.equal(item('cursedRod').locations.length,26);
 assert.equal(item('ancientRoyalCrown').source,'8번, 12번, 23번 포인트');
 assert.match(item('ancientRoyalCrown').detail,/보스 왕좌의 백상아리/);
 assert.equal(item('keeperScale').source,'11번부터 12번, 23번 포인트');
 assert.equal(item('blackKnightReel').source,'7번부터 10번, 12번부터 14번, 23번 포인트');
 assert.equal(item('whiteQuartz').source,'19번 포인트');
 assert.equal(item('eclipseRing').source,'15번 포인트');
 assert.equal(item('forgeStone').source,'1번부터 27번 포인트');
 assert.match(item('witchHat').source,/23번 포인트 · 세리의 공방 제작/);
 assert.match(item('crystalRod').source,/19번 포인트 · 크리스탈 연구실 제작/);
 assert.equal(item('royalRod').source,'동아Inc. 조립');
 assert.match(item('serpentLeather').detail,/거대 바다뱀/);
 for(const [kind,g] of Object.entries(RPG.canalItems)){
  const key=RPG.rollCanalItem(kind,()=>.325);
  const info=item('forge7_lab_'+key);
  assert.equal(info.effect,g.options);
  assert.match(info.source,/^27번 포인트/);
  if(kind==='serpentBelt')assert.match(info.source,/조드.*가죽조각 5개.*10만 코인/);
 }
 for(const id of ['robinsonMap','robinsonCompass','robinsonBelt']){
  assert.equal(item(id).source,'26번 포인트');
  assert.match(item(id).detail,/미스터 로빈슨/);
  if(id==='robinsonBelt')assert.match(item(id).effect,/버티기 한도.*선장의 반격/);
  else assert.match(item(id).effect,/지도와 나침반 모두 필요.*영구 보관/);
 }
 assert.equal(item('a0').source,'1번부터 14번, 16번부터 25번, 27번 포인트');
 for(const id of ['a0','biscuitPouch','ancientrod0','rustReel'])assert.ok(!item(id).points.includes('tradeHarbor'));
 for(const id of Object.keys(RPG.gemNames)){
  assert.ok(item(id).points.includes('ghostIsland'));
  assert.match(item(id).detail,/유령어의 보석주머니/);
 }
});
test('every entry has a use or a base effect, with ranges for items rolled on acquisition',()=>{
 for(const {id,group,effect,detail} of entries.values()){
  assert.ok(effect,id);
  assert.doesNotMatch(effect,/undefined|NaN|드[롭랍]률/,id);
  assert.ok(!detail.includes(effect),id);
  if(group==='part')assert.doesNotMatch(effect,/확률|%/,id);
 }
 assert.equal(lookup('ancientRoyalCrown').effect,RPG.accessoryEffect('ancientRoyalCrown'));
 assert.match(lookup('keeperScale').effect,/회수 거리 \+30%/);
 assert.match(lookup('guardianRing').effect,/\+30~60%/);
 assert.match(lookup('ambrosia').effect,/\+30~50%/);
 assert.match(lookup('crystalTiara').effect,/카운터 무효 확률 5~15%/);
 assert.match(lookup('knightReel').effect,/160~200cm/);
 assert.match(lookup('ancientrod0').effect,/버티기 한도/);
 assert.match(lookup('staffUpper').effect,/파손 면역/);
 assert.match(lookup('rustRod').effect,/조립/);
 assert.match(lookup('witchHat').effect,/시간 역행/);
});
test('the shop lists each accessory, treasure and material even before obtaining it',()=>{
 for(const [id,g] of Object.entries(RPG.goods)){
  if(g.treasure||['acc','part','scrap'].includes(g.type))assert.ok(lookup(id)?.brief,id);
 }
 for(const entry of entries.values()){
  assert.ok(entry.name&&entry.source&&entry.locations.every(Boolean),entry.id);
  assert.ok(['acc','part','tackle','jig','apparel'].includes(entry.group));
 }
 assert.equal(lookup('rodS2'),undefined);
 assert.equal(lookup('j0'),undefined);
});
test('the guide keeps acquisition conditions and item effects but no drop rates at any point',()=>{
 for(const {id,brief,source,detail} of entries.values()){
  assert.doesNotMatch([brief,source,detail].join(' '),/드[롭랍]률|추첨|확률로 획득|보물 발견 (?:미)?적용|기본 [\d.]+%|마리당 [\d.]+%|0\.\d+%/,id);
 }
 const description=id=>lookup(id).detail+' · '+lookup(id).effect;
 for(const id of RPG.crystalMaterials){
  assert.match(description(id),/뿔고래.*크리스탈 연구실/);
  assert.doesNotMatch(lookup(id).detail,/%/);
 }
 assert.match(description('captainBoots'),/해적선장.*보물 발견 확률 \+100%/);
 assert.match(description('cursedRod'),/최대 체력 −10%/);
 assert.match(description('museNecklace'),/뮤즈.*두 기사.*카운터 무효 확률/);
 assert.match(description('orcaTooth'),/범고래.*Lv\.123.*파워후킹 MAX 확률 \+80%/);
 assert.match(description('whaleWing'),/흰긴수염고래.*릴링 회수량 \+20%/);
 assert.match(description('whaleLeather'),/범고래.*1개.*방한복/);
});
test('enhanced, rolled, legacy and preview ids share their original source',()=>{
 for(const key of Object.keys(RPG.epicEquipment)){
  const sample=RPG.rollEpic(key,()=>.4);
  assert.ok(lookup(key));
  assert.equal(lookup(sample),lookup(key));
  assert.equal(lookup('lab_'+sample),lookup(key));
 }
 for(const id of ['guardianRing30','lab_guardianRing60','knightBelt5','lab_knightBelt10']){
  assert.match(lookup(id).source,/심연의 흑해/);
  assert.match(lookup(id).detail,/검은 해마/);
 }
 assert.equal(lookup('lab_ambrosia37'),lookup('ambrosia'));
 assert.equal(lookup('ancientreel2'),lookup('ancientreel0'));
});
test('only the island laboratory makes the fusion equipment and scholar jig',()=>{
 for(const id of ['fusionRod','fusionReel','scholarJig']){
  const {source,brief,detail}=lookup(id);
  assert.match(source,/후손들의 섬 연구소 제작/);
  assert.match(detail,/Lv\.95부터 연구소에서만 제작/);
  assert.doesNotMatch([source,brief,detail].join(' '),/동아/);
 }
 for(const id of ['royalRod','knightReel','electricRod','electricReel'])assert.match(lookup(id).source,/동아Inc\. 조립/);
 const notes=read('rpg/gate/logbook.js').match(/<details class="islandRecipes"[^>]*>([\s\S]+?)<\/details>/)[1];
 assert.match(notes,/연구소에서만 제작/);
 assert.doesNotMatch(notes,/동아/);
});
test('Robot Island names match across old gear IDs, assembly parts, the guide and the bakery',()=>{
 assert.equal(sourceOptions.locationNames.egghead,'로봇섬');
 for(const [id,name] of [['electricRod','로봇섬 붉은 릴링 낚싯대'],['electricReel','로봇섬 붉은 전동릴']]){
  assert.equal(RPG.goods[id].name,name);
  assert.equal(lookup(id).name,name);
  assert.ok(lookup(id).detail.includes(name));
  assert.ok(RPG.goods['forge7_lab_'+id].name.startsWith(name));
  assert.equal(RPG.recipes[id].length,3);
  for(const part of RPG.recipes[id]){
   assert.match(lookup(part).name,/^로봇섬 /);
   assert.equal(lookup(part).locations[0],'로봇섬');
   assert.ok(RPG.goods[part].effect.includes(name));
  }
 }
 for(const id of ['gearBun','lanternChoux','pistonPretzel','armorRye'])assert.equal(RPG.events[id][4],'로봇섬 Lv.55');
});
test('boss, ordinary catch and crossing sources follow the native fishing point',()=>{
 const at=(id,name)=>lookup(id).locations.some(loc=>loc.includes(name));
 for(const [id,boss] of [['ruby','스킬라'],['staffUpper','글라우코스'],['whaleEye','성문지기 백각일각고래'],['afterglowRod','등대지기 대왕곰치'],['bladeNecklace','왕좌의 백상아리'],['ancientRoyalCrown','왕좌의 백상아리'],['keeperFang','몽환섬지기']]){
  assert.ok(lookup(id).detail.includes(boss));
  assert.ok(at(id,'흑해로 가는 길'));
 }
 assert.match(lookup('knightReel').detail,/왕좌의 백상아리/);
 assert.ok(!at('blackKnightRod','몽환의 섬'));
 assert.ok(at('blackKnightSpearTip','몽환의 섬'));
 assert.ok(!at('blackKnightSpearTip','로봇섬'));
 assert.ok(!at('devilJig','풍차 마을 앞바다'));
 assert.match(lookup('heraclesRing').locations[0],/백각기사의 침수 성문/);
 assert.match(lookup('tranium').source,/후손들의 섬/);
 assert.match(lookup('sapphireGem').detail,/골목길/);
 assert.match(lookup('sapphireGem').locations[0],/백각기사의 침수 성문/);
});

test('forge stone uses one source label while staying searchable by every point with drops',()=>{
 const entry=lookup('forgeStone');
 assert.equal(entry.source,'빈 나스르의 부탁을 제외한 모든 포인트');
 assert.equal(entry.brief,'빈 나스르의 부탁을 제외한 모든 포인트');
 assert.match(RPG.goods.forgeStone.effect,/빈 나스르의 부탁을 제외한 모든 포인트/);
 assert.deepEqual([...entry.locations].sort(),Object.keys(sourceOptions.waters).filter(k=>k!=='nasrSea').map(k=>sourceOptions.locationNames[k]).sort());
});

test('Christopher ring is listed as an accessory at all points with drops, including the starting pond',()=>{
 const ring=lookup('christopherRing');
 assert.equal(ring.name,'크리스토퍼의 반지');
 assert.equal(ring.group,'acc');
 assert.equal(ring.source,'빈 나스르의 부탁을 제외한 모든 포인트');
 assert.deepEqual([...ring.locations].sort(),Object.keys(sourceOptions.waters).filter(k=>k!=='nasrSea').map(k=>sourceOptions.locationNames[k]).sort());
 assert.equal(lookup('forge7_lab_christopherRing'),ring);
});

test('only the personal quest gift is listed at Nasr, with the prince and the shared grace limit',()=>{
 const necklace=catalog.lookup('nasrNecklace');
 assert.equal(necklace.source,'28번 포인트');
 assert.match(necklace.detail,/심해의 폭군 자하크.*빈 나스르.*2,000만 코인.*캐릭터당 한 번/);
 assert.match(necklace.effect,/상시 적용.*카운터 무효 확률 15%.*통틀어 파이팅당 1회.*귀속.*강화 불가/);
 assert.deepEqual([...catalog.entries.values()].filter(e=>e.numbers.includes(28)).map(e=>e.id),['nasrNecklace']);
 assert.match(read('rpg/port/shops.js'),/빈 나스르의 부탁을 제외한 모든 포인트.*강화석/);
});

test('the dark point lists the Christopher ring, three moon treasures, cursed gear, scales and forge material',()=>{
 const dark=[...entries.keys()].filter(id=>lookup(id).locations.includes('암흑의 공포'));
 assert.deepEqual(dark.sort(),['christopherRing','cursedReel','cursedRing','cursedRod','eclipseRing','forgeStone','fullMoonJig','moonScale','predatorNecklace']);
 for(const id of ['eclipseRing','predatorNecklace','fullMoonJig']){
  assert.match(lookup(id).detail,/2분간 6마리 이상.*획득 가능/);
  assert.doesNotMatch(lookup(id).detail,/%/);
 }
 assert.match(lookup('fullMoonJig').detail,/보관함.*지그.*30개/);
 assert.match(lookup('moonScale').detail,/6~7마리 1개.*8~11마리 2개.*12마리 이상 3개/);
});

test('the three Poseidon treasures describe every eligible landing without revealing the ending',()=>{
 const ids=['poseidonShirt','poseidonPants','poseidonManica'];
 assert.deepEqual([...RPG.poseidonGear],ids);
 for(const id of ids){
  const info=lookup(id),item=RPG.goods[id];
  assert.deepEqual([...info.locations],['포세이돈과의 조우']);
  assert.equal(info.name,item.name);
  assert.equal(info.group,id==='poseidonManica'?'acc':'apparel');
  assert.match(info.detail,/첫 번째부터 세 번째까지.*백옥빛 물고기를 낚을 때마다/);
  assert.doesNotMatch(info.detail.split('착용 Lv.')[0],/%/);
  assert.ok(item.effect&&info.effect.includes(item.effect));
  assert.doesNotMatch(info.detail,/줄이 터|어리석은|첫 돌진|undefined|NaN/);
  assert.equal(RPG.soldInShop(item),false);
 }
});

test('the source guide displays effects and filters by point, name, boss, effect and item group',()=>{
 class Element{
  children=[]; nodes=new Map(); value='';
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  querySelector(selector){
   if(!this.nodes.has(selector))this.nodes.set(selector,new Element());
   return this.nodes.get(selector);
  }
  setAttribute(){}
  showModal(){}
 }
 const document={body:new Element(),createElement:()=>new Element()},title=new Element();
 const guide=vm.runInNewContext(guideCode+'\nsetupShopSources({...numbered,image:id=>id})',
  {document,numbered,BabaDialog:{picker(){}}});
 guide.addButton(title);title.children[0].onclick();
 const dialog=document.body.children[0],group=dialog.querySelector('#shopSourceGroup');
 const query=dialog.querySelector('#shopSourceQuery'),list=dialog.querySelector('#shopSourceList');
 assert.match(dialog.innerHTML,/<option value="apparel">의류<\/option>/);
 group.value='all';
 const search=value=>{query.value=value;query.oninput();return list.children.map(row=>row.children[0].src)};
 assert.ok(search('재사용 시간').includes('ancientRoyalCrown'));
 assert.deepEqual(search('왕좌의 백상아리').filter(id=>id==='ancientRoyalCrown'),['ancientRoyalCrown']);
 assert.ok(search('가라앉은 왕국').includes('ancientRoyalCrown'));
 assert.ok(search('12번 포인트').includes('ancientRoyalCrown'));
 assert.ok(!search('2번').includes('ancientRoyalCrown'));
 assert.ok(search('09').includes('blackKnightReel'));
 assert.ok(!search('11번').includes('blackKnightReel'));
 assert.ok(search('20번').includes('cursedRod'));
 assert.deepEqual(search('99번'),[]);
 assert.deepEqual(search('28번'),['nasrNecklace']);
 assert.deepEqual(search('빈 나스르'),['nasrNecklace']);
 assert.equal(search('').length,entries.size);
 for(const row of list.children){
  const e=lookup(row.children[0].src),line=row.children.at(-1);
  assert.equal(line.className,'sourceEffect');
  assert.equal(line.textContent,(e.group==='part'?'용도':'효과')+' · '+e.effect);
 }
 query.value='포세이돈과의 조우';group.value='apparel';query.oninput();
 assert.deepEqual(list.children.map(row=>row.children[0].src),['poseidonShirt','poseidonPants']);
 group.value='acc';group.onchange();
 assert.equal(list.children[0].children[0].src,'poseidonManica');
 assert.ok(list.children.every(row=>lookup(row.children[0].src).group==='acc'));
});

test('the clothing shop shows only purchasable clothes even when a Poseidon piece is owned',()=>{
 const script=read('rpg/port/shops.js'),rows=[];
 const start=script.indexOf('function renderWorkshop('),end=script.indexOf('function renderBoard(',start);
 vm.runInNewContext(script.slice(start,end)+'\nrenderWorkshop()',{
  RPG,workTab:'clothes',hero:()=>({bag:{poseidonShirt:1},coins:100000}),
  button:()=>({}),itemRow:id=>rows.push(id)
 });
 assert.deepEqual(rows.sort(),['blackCargoPants','blackHoodie','blackShorts','blackTee','brownShorts','whiteTee']);
});

test('harbor belt forge previews use the equipped stats while the counter stays fixed',()=>{
 const source=read('rpg/port/shops.js');
 const compare=vm.runInNewContext(source.slice(source.indexOf('function forgeAccessoryStats('),source.indexOf('function forgeItemStats('))+';forgeAccessoryStats',{RPG});
 const values=id=>Object.fromEntries(compare(id));
 assert.deepEqual(values('robinsonBelt'),{'로드 버티기':'+25%','버티기 장력 증가량':'−20%','선장의 반격 회수 거리':'+50%'});
 assert.deepEqual(values('forge7_lab_robinsonBelt'),{'로드 버티기':'+45%','버티기 장력 증가량':'−36%','선장의 반격 회수 거리':'+50%'});
});
