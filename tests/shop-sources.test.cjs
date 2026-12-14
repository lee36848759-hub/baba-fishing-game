'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const names=read('index.html').match(/const locationNames=\{[^;]+;/)[0];
const {RPG,entries,lookup}=vm.runInNewContext([
 read('rpg/model.js'),read('rpg/fish.js'),read('rpg/dark/species.js'),read('rpg/dark/engine.js'),read('rpg/port/sources.js'),names,
 '({RPG,...shopSourceCatalog({RPG,waters,locationNames,blackRoadSources})})'
].join('\n'));

test('the shop lists each accessory, treasure and material even before obtaining it',()=>{
 for(const [id,g] of Object.entries(RPG.goods)){
  if(g.treasure||['acc','part','scrap'].includes(g.type))assert.ok(lookup(id)?.brief,id);
 }
 for(const entry of entries.values()){
  assert.ok(entry.name&&entry.source&&entry.locations.every(Boolean),entry.id);
  assert.ok(['acc','part','tackle','jig'].includes(entry.group));
 }
 assert.equal(lookup('rodS2'),undefined);
 assert.equal(lookup('j0'),undefined);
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
test('boss, ordinary catch and crossing sources follow the native fishing point',()=>{
 const at=(id,name)=>lookup(id).locations.some(loc=>loc.includes(name));
 for(const [id,boss] of [['ruby','스킬라'],['staffUpper','글라우코스'],['whaleEye','성문지기 백각일각고래'],['afterglowRod','등대지기 대왕곰치'],['bladeNecklace','왕좌의 백철갑상어'],['ancientRoyalCrown','왕좌의 백철갑상어'],['keeperFang','몽환섬지기']]){
  assert.ok(lookup(id).detail.includes(boss));
  assert.ok(at(id,'흑해로 가는 길'));
 }
 assert.ok(!at('blackKnightRod','몽환의 섬'));
 assert.ok(at('blackKnightSpearTip','몽환의 섬'));
 assert.ok(!at('blackKnightSpearTip','에그헤드 해역'));
 assert.ok(!at('devilJig','풍차 마을 앞바다'));
 assert.match(lookup('heraclesRing').locations[0],/백각기사의 침수 성문/);
 assert.match(lookup('tranium').source,/후손들의 섬/);
 assert.match(lookup('sapphireGem').detail,/골목길/);
 assert.match(lookup('sapphireGem').locations[0],/백각기사의 침수 성문/);
});

test('the dark point lists only its own three treasures and scales with the exchange location',()=>{
 const dark=[...entries.keys()].filter(id=>lookup(id).locations.includes('암흑의 공포'));
 assert.deepEqual(dark.sort(),['eclipseRing','fullMoonJig','moonScale','predatorNecklace']);
 for(const id of ['eclipseRing','predatorNecklace'])assert.match(lookup(id).detail,/1%/);
 assert.match(lookup('fullMoonJig').detail,/0.5%.*보관함.*지그.*30개/);
 assert.match(lookup('moonScale').detail,/5~7마리 1개.*8~11마리 2개.*12마리 이상 3개/);
});
