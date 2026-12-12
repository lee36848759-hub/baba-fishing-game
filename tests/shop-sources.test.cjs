'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const names=read('index.html').match(/const locationNames=\{[^;]+;/)[0];
const {RPG,entries,lookup}=vm.runInNewContext([
 read('rpg/model.js'),read('rpg/fish.js'),read('rpg/port/sources.js'),names,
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
  assert.equal(lookup(id).source,'심연의 흑해');
  assert.match(lookup(id).detail,/검은 해마/);
 }
 assert.equal(lookup('lab_ambrosia37'),lookup('ambrosia'));
 assert.equal(lookup('ancientreel2'),lookup('ancientreel0'));
});
test('boss, ordinary catch and crossing sources follow the native fishing point',()=>{
 for(const [id,boss] of [['ruby','스킬라'],['staffUpper','글라우코스'],['whaleEye','성문지기 백각일각고래'],['afterglowRod','등대지기 대왕곰치'],['bladeNecklace','왕좌의 백철갑상어'],['keeperFang','몽환섬지기']]){
  assert.ok(lookup(id).detail.includes(boss));
  assert.ok(lookup(id).locations.includes('흑해로 가는 길'));
 }
 assert.ok(!lookup('blackKnightRod').locations.includes('몽환의 섬'));
 assert.ok(lookup('blackKnightSpearTip').locations.includes('몽환의 섬'));
 assert.ok(!lookup('blackKnightSpearTip').locations.includes('에그헤드 해역'));
 assert.ok(!lookup('devilJig').locations.includes('풍차 마을 앞바다'));
 assert.equal(lookup('heraclesRing').locations[0],'백각기사의 침수 성문');
 assert.equal(lookup('tranium').source,'후손들의 섬');
 assert.match(lookup('scholarJig').source,/후손들의 섬 연구소 제작/);
 assert.match(lookup('sapphireGem').detail,/골목길/);
 assert.equal(lookup('sapphireGem').locations[0],'백각기사의 침수 성문');
});
