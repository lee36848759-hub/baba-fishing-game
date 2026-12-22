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
const option=/^([+−]?)(\d+(?:\.\d{1,4})?)(%p?|초| HP)?$/;
const stackable=new Set([
 'a0','a1','a2','a3','a4','a5','a6','bladeNecklace','ruby','cursedRing','metalNecklace','biscuitPouch','nectar',
 'worldMap','threeBelt','medicineCase','ancientBook','crewDiary','chefKnife','strawHat'
]);

test('all accessory rolls keep the same row order and units from stock through +7, with or without research',()=>{
 const items=Object.entries(RPG.goods).filter(([,item])=>item.type==='acc'&&!item.fixedOptions);
 assert.ok(items.length>=87);
 for(const [id,item] of items){
  const stock=rows(id),labels=Object.keys(stock);
  assert.ok(labels.length>0,id);
  if(item.owner)assert.ok(labels.every(label=>label.includes(RPG.heroes[item.owner][0])),id);
  for(const prefix of ['','lab_']){
   const initial=rows(prefix+id);
   for(let stage=0;stage<=7;stage++){
    const key=(stage?'forge'+stage+'_':'')+prefix+id;
    const pairs=forgeAccessoryStats(key);
    assert.deepEqual(Array.from(pairs,([label])=>label),labels,key);
    const bonus=stage===7?.5:stage*.04;
    const rate=1+bonus*(stackable.has(id)?.5:1);
    for(const [label,value] of pairs){
     if(item.art==='robinsonBelt'&&label==='선장의 반격 회수 거리'){
      assert.equal(value,'+50%',key);continue;
     }
     if(item.art==='crystalBrooch'&&label==='기절 시간'){
      assert.equal(value,'5~10초',key);continue;
     }
     if(item.reflectGuard&&label==='카운터 무효 확률'){
      assert.equal(value,(id===item.art?10:Number(id.split('_')[1]))+'%',key);continue;
     }
     if(item.art==='museNecklace'&&label==='파워후킹 재사용 시간'){
      assert.equal(value,'−2초',key);continue;
     }
     const parts=option.exec(initial[label]);
     assert.ok(parts,key+' '+label+' '+initial[label]);
     const [,sign,base,unit='']=parts;
     let scaled=Number(base)*rate;
     if(label.endsWith('기절 시간')||(id==='cursedRing'&&label==='최대 체력'))scaled=Number(option.exec(stock[label])[2]);
     else if(id==='eclipseRing'&&['돌진 장력 증가량','드랙 방출 거리'].includes(label))scaled=Math.min(45,scaled);
     else if(label==='MAX 즉사 확률'||label==='루피 · MAX 즉사')scaled=Number(base)+Math.min(Number(base),10)*(rate-1);
     else if(label.endsWith('회복 확률')||label==='최대 체력 대비 회복'){
      scaled=Number(base)+Math.min(Number(base)*.5,10)*(rate-1)*2;
     }
     const expected=Number(scaled.toFixed(4));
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
 assert.deepEqual(rows('forge1_poseidonManica'),{'릴링 장력 증가량':'−20.8%','파워후킹 거리':'+20.8%'});
 assert.deepEqual(rows('forge7_lab_eclipseRing'),{'돌진 장력 증가량':'−45%','드랙 방출 거리':'−45%','로드 버티기':'+27%'});
 assert.deepEqual(rows('forge3_predatorNecklace'),{'릴링 파워':'+22.4%','릴링 미스':'−22.4%','30% 이하 추가 릴링':'+33.6%'});
 assert.deepEqual(rows('forge6_ancientRoyalCrown'),{'10초마다 회복':'+6.2 HP','로드 버티기':'+12.4%','릴링':'+24.8%'});
});

test('rolled options and proc rates use the physical item, preserving uncapped relative bonuses',()=>{
 assert.equal(rows('forge1_guardianRing47')['파워후킹 MAX 확률 보너스'],'+48.88%');
 assert.equal(rows('forge3_lab_ambrosia43')['보물 발견'],'+57.792%');
 const belt=rows('forge7_lab_knightBelt9');
 assert.equal(belt['파워후킹 MAX 확률 보너스'],'+180%');
 assert.equal(belt['MAX 기절 확률'],'90%');
 assert.equal(belt['기절 시간'],'9초');
 assert.equal(rows('forge1_lab_bladeNecklace')['MAX 기절 확률'],'+12.24%p');
 assert.equal(rows('forge1_lab_ruby')['MAX 기절 확률'],'12.24%');
});

test('capped effects in the forge preview agree with individual item tooltips',()=>{
 const belt='forge7_lab_knightBelt9',nectar='forge7_lab_nectar',hebe='forge7_hebeBlessing';
 assert.equal(rows(belt)['기절 시간'],'9초');
 assert.match(RPG.accessoryEffect(belt),/90% 확률로 9초 스턴/);
 assert.equal(rows(nectar)['체력 50%↓ 회복 확률'],'65%');
 assert.match(rows(nectar)['최대 체력 대비 회복'],/^\+?41%$/);
 assert.match(RPG.accessoryEffect(nectar),/65% 확률로 최대 체력의 41% 회복/);
 assert.equal(rows(hebe)['체력 30%↓ 회복 확률'],'60%');
 assert.match(rows(hebe)['최대 체력 대비 회복'],/^\+?60%$/);
 assert.match(RPG.accessoryEffect(hebe),/60% 확률로 최대 체력의 60% 회복/);
 assert.equal(rows('forge7_lab_blackKnightSpearTip')['루피 · MAX 즉사'],'23%');
});

test('conditional bonuses and fractional healing, stamina and XP remain visible per item',()=>{
 const spear=rows('forge1_blackKnightSpearTip');
 assert.equal(spear['MAX 기절 확률'],'10.4%');
 assert.equal(spear['루피 · MAX 기절'],'15.6%');
 assert.equal(rows('forge6_keeperScale')['우솝 · 기본 능력치'],'+24.8%');
 const medicine=rows('forge1_lab_medicineCase');
 assert.equal(medicine['쵸파 · 10초마다 회복'],'+3.672 HP');
 assert.equal(medicine['쵸파 · 출조 5회당 스태미나'],'+1.224');
 assert.equal(medicine['쵸파 · 보스 등장 확률'],'+61.2%');
 assert.equal(rows('forge1_a6')['5마리당 경험치'],'+1.02');
});
