'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const {RPG,forgeAccessoryStats}=runInNewContext(
 read('rpg/model.js')+'\n'+read('rpg/port/shops.js')+'\n;({RPG,forgeAccessoryStats})');
const rows=id=>Object.fromEntries(forgeAccessoryStats(id));

test('all accessory rolls keep the same row order and units from stock through +7, with or without research',()=>{
 const items=Object.entries(RPG.goods).filter(([,item])=>item.type==='acc');
 assert.ok(items.length>=87);
 for(const [id,item] of items){
  const labels=Object.keys(rows(id));
  assert.ok(labels.length>0,id);
  if(item.owner)assert.ok(labels.every(label=>label.includes(RPG.heroes[item.owner][0])),id);
  for(const prefix of ['','lab_']){
   const initial=rows(prefix+id);
   for(let stage=0;stage<=7;stage++){
    const key=(stage?'forge'+stage+'_':'')+prefix+id;
    const pairs=forgeAccessoryStats(key);
    assert.deepEqual(Array.from(pairs,([label])=>label),labels,key);
    const rate=stage===7?1.5:1+stage*.05;
    for(const [label,value] of pairs){
     const parts=/^([+−]?)(\d+(?:\.\d{1,4})?)(%p?|초| HP)?$/.exec(initial[label]);
     assert.ok(parts,key+' '+label+' '+initial[label]);
     const [,sign,base,unit='']=parts;
     const expected=Number((Number(base)*rate).toFixed(4));
     assert.equal(value,sign+expected+unit,key+' '+label);
     assert.ok(expected>0,key);
     if(!sign&&unit==='%')assert.ok(expected<=100,key+' '+label);
    }
   }
  }
 }
 for(const id of ['forge1_rodS1','forge6_lab_electricReel','j0','forge8_ruby',null]){
  assert.equal(forgeAccessoryStats(id).length,0);
 }
});

test('distance and tension show opposite signs and fixed cooldowns are absent',()=>{
 assert.deepEqual(rows('poseidonManica'),{'릴링 장력 증가량':'−20%','파워후킹 거리':'+20%'});
 assert.deepEqual(rows('forge1_poseidonManica'),{'릴링 장력 증가량':'−21%','파워후킹 거리':'+21%'});
 assert.deepEqual(rows('forge7_lab_eclipseRing'),{'돌진 장력 증가량':'−54%','드랙 방출 거리':'−54%','로드 버티기':'+27%'});
 assert.deepEqual(rows('forge3_predatorNecklace'),{'릴링 파워':'+23%','릴링 미스':'−23%','30% 이하 추가 릴링':'+34.5%'});
 assert.deepEqual(rows('forge6_ancientRoyalCrown'),{'10초마다 회복':'+6.5 HP','로드 버티기':'+13%','릴링':'+26%'});
});

test('rolled options and proc rates use the physical item, preserving uncapped relative bonuses',()=>{
 assert.equal(rows('forge1_guardianRing47')['파워후킹 MAX 확률'],'+49.35%');
 assert.equal(rows('forge3_lab_ambrosia43')['보물 발견'],'+59.34%');
 const belt=rows('forge7_lab_knightBelt9');
 assert.equal(belt['파워후킹 MAX 확률'],'+180%');
 assert.equal(belt['MAX 기절 확률'],'90%');
 assert.equal(belt['기절 시간'],'16.2초');
 assert.equal(rows('forge1_lab_bladeNecklace')['MAX 기절 확률'],'+12.6%p');
 assert.equal(rows('forge1_lab_ruby')['MAX 기절 확률'],'12.6%');
});

test('conditional bonuses and fractional healing, stamina and XP remain visible per item',()=>{
 const spear=rows('forge1_blackKnightSpearTip');
 assert.equal(spear['MAX 기절 확률'],'10.5%');
 assert.equal(spear['루피 · MAX 기절'],'15.75%');
 assert.equal(rows('forge6_keeperScale')['우솝 · 기본 능력치'],'+26%');
 const medicine=rows('forge1_lab_medicineCase');
 assert.equal(medicine['쵸파 · 10초마다 회복'],'+3.78 HP');
 assert.equal(medicine['쵸파 · 출조 5회당 스태미나'],'+1.26');
 assert.equal(medicine['쵸파 · 보스 등장 확률'],'+63%');
 assert.equal(rows('forge1_a6')['5마리당 경험치'],'+1.05');
});
