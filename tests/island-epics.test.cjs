'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const RPG=vm.runInNewContext(read('rpg/model.js')+'\n;RPG');
const families=[
 ['fusionRod','forgeFusionRod','rod',['rushLimit','hookBonus','maxBoost','find','instantKill'],[2100,50,80,40,30],[2400,70,150,60,60]],
 ['fusionReel','forgeFusionReel','reel',['value','wind','miss','find','boss'],[200,40,30,40,40],[250,70,50,60,60]]
];
const materials={diamondGem:20,emeraldGem:20,rubyGem:20,tungstenGem:20,sapphireGem:20,tranium:20};
function setup(level=90){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const hero=RPG.current(state);
 hero.xp=RPG.xpForLevel(level);
 hero.coins=50000;
 Object.assign(hero.bag,materials);
 return {state,hero};
}

test('only the level 95 lab command crafts island gear, with no charge for obsolete shop requests',()=>{
 for(const [kind,legacy] of [...families,['scholarJig','forgeScholarJig']]){
  for(const level of [94,95]){
   const {state}=setup(level),before=JSON.stringify(state);
   assert.throws(()=>RPG.command(state,legacy),/후손들의 섬 연구소/);
   if(level===94)assert.throws(()=>RPG.command(state,'forgeLab',kind),/95/);
   else for(const bad of ['royalrod','knight','fusionRod_2400_70_150_60_60',null,undefined])
    assert.throws(()=>RPG.command(state,'forgeLab',bad),/장비/);
   assert.equal(JSON.stringify(state),before);
  }
 }
});

test('each fusion recipe consumes 6 × 20 materials and 50,000 coins once; no scroll, base item, or horn is required',()=>{
 assert.deepEqual({...RPG.fusionRecipe},materials);
 assert.equal(RPG.fusionForgeCost,50000);
 for(const [kind,,type] of families){
  const {state,hero}=setup(95);
  const key=RPG.command(state,'forgeLab',kind);
  assert.ok(key.startsWith(kind+'_'));
  assert.equal(hero.coins,0);assert.equal(hero.bag[key],1);
  for(const id of Object.keys(materials))assert.equal(hero.bag[id],0);
  assert.equal(RPG.goods[key].type,type);assert.equal(RPG.goods[key].style,'S');
  assert.equal(RPG.goods[key].level,90);assert.equal(RPG.goods[key].art,kind);
  assert.equal(RPG.soldInShop(RPG.goods[key]),false);
  hero.xp=RPG.xpForLevel(89);
  assert.throws(()=>RPG.command(state,'equip',key),/레벨/);
  hero.xp=RPG.xpForLevel(90);RPG.command(state,'equip',key);
  assert.equal(hero[type],key);
  const restored=JSON.parse(JSON.stringify(state));RPG.poolInventory(restored);
  assert.equal(RPG.current(restored)[type],key);
  assert.equal(RPG.goods[key].effect.split(' · ').length,5);
 }
});

test('a shortage in each material or the wallet leaves all stock unchanged',()=>{
 for(const [kind] of families)for(const missing of [...Object.keys(materials),'coins']){
  const {state,hero}=setup(95);
  if(missing==='coins')hero.coins--;else hero.bag[missing]--;
  const before=JSON.stringify(state);
  assert.throws(()=>RPG.command(state,'forgeLab',kind),missing==='coins'?/50,000/:/트라니륨/);
  assert.equal(JSON.stringify(state),before);
 }
});

test('all five rolled fields use inclusive ranges and reject malformed stock keys',()=>{
 for(const [kind,,,fields,low,high] of families){
  for(const [random,values] of [[0,low],[1-Number.EPSILON,high]]){
   const key=RPG.rollEpic(kind,()=>random);
   assert.equal(key,[kind,...values].join('_'));
   assert.deepEqual(fields.map(field=>RPG.goods[key][field]),values);
  }
  for(const [i,field] of fields.entries()){
   for(const value of [low[i]-1,high[i]+1,'0'+low[i],low[i]+.25,'NaN']){
    const values=low.slice();values[i]=value;
    const key=[kind,...values].join('_');
    assert.equal(RPG.goods[key],undefined);
    assert.equal(RPG.requestKey(key),null);
   }
   for(let value=low[i];value<=high[i];value++){
    const values=low.slice();values[i]=value;
    const key=[kind,...values].join('_');
    assert.equal(RPG.goods[key][field],value);
   }
  }
 }
});

test('grade boundaries are 40, 60, 80; listings and requests do not confuse old and fusion epics of equal grade',()=>{
 for(const [kind,,type,,low,high] of families){
  const {state,hero}=setup();
  const catalog=RPG.requestCatalog();
  for(const [i,grade] of [...'CBAS'].entries()){
   const values=i===0?low:low.map((v,j)=>j<=i?high[j]:v);
   const key=[kind,...values].join('_'),g=RPG.goods[key];
   assert.equal(g.grade,grade);
   const request=RPG.requestKey(key);
   assert.equal(request,'want_'+kind+'_'+grade);
   assert.equal(RPG.marketCategory(request),'gear');
   assert.equal(catalog.filter(x=>x.id===request).length,1);
   if(i>0){
    const lesser=values.slice();lesser[0]--;
    assert.equal(RPG.goods[[kind,...lesser].join('_')].grade,'CBAS'[i-1]);
   }
   hero.bag[key]=1;
   assert.equal(RPG.requestStock(state,request).at(0).id,key);
   assert.equal(RPG.requestStock(state,'want_'+type+'_'+grade).length,0);
   RPG.command(state,'setTradeLock',key,true);
   assert.equal(RPG.requestStock(state,request).length,0);
  }
 }
});

test('scholar jig uses the same six materials and fee, restricted to Lv95 crafting, with Lv90 equipping',()=>{
 const jig=RPG.goods.scholarJig;
 assert.equal(jig.type,'jig');assert.equal(jig.level,90);assert.equal(jig.art,'scholarJig');
 assert.equal(RPG.soldInShop(jig),false);
 assert.deepEqual([jig.maxBoost,jig.wind,jig.instantKill],[50,10,20]);
 const {state,hero}=setup(94);
 hero.papaPasses=1;
 const before=JSON.stringify(state);
 for(const store of ['buy','papaBuy'])assert.throws(()=>RPG.command(state,store,'scholarJig'));
 assert.throws(()=>RPG.command(state,'forgeLab','scholarJig'),/95/);
 assert.equal(JSON.stringify(state),before);
 hero.xp=RPG.xpForLevel(95);
 hero.bag.tranium=19;
 assert.throws(()=>RPG.command(state,'forgeLab','scholarJig'),/트라니륨/);
 assert.equal(hero.coins,50000);
 hero.bag.tranium=20;
 assert.equal(RPG.command(state,'forgeLab','scholarJig'),'scholarJig');
 assert.equal(hero.coins,0);assert.equal(hero.bag.scholarJig,1);
 for(const part of Object.keys(materials))assert.equal(hero.bag[part],0);
 hero.xp=RPG.xpForLevel(89);
 assert.throws(()=>RPG.command(state,'equip','scholarJig'),/레벨/);
 hero.xp=RPG.xpForLevel(90);
 RPG.command(state,'equip','scholarJig');
 assert.equal(hero.jig,'scholarJig');
});

test('only successful scholar crafting spends a personal use, even with shared stock or a separate lab upgrade',()=>{
 const {state,hero}=setup(95);
 hero.labUpgrade='lab_rodS0';
 hero.bag.scholarJig=1; // An item received from another player does not count.
 hero.coins--;
 assert.throws(()=>RPG.command(state,'forgeLab','scholarJig'),/50,000/);
 assert.equal(hero.scholarJigCrafted,undefined);
 hero.coins++;
 assert.equal(RPG.command(state,'forgeLab','scholarJig'),'scholarJig');
 assert.equal(hero.scholarJigCrafted,true);
 assert.equal(hero.labUpgrade,'lab_rodS0');
 assert.equal(hero.bag.scholarJig,2);
 RPG.command(state,'papaSell','scholarJig',2);
 assert.equal(hero.bag.scholarJig,0);
 const restored=JSON.parse(JSON.stringify(state));
 RPG.poolInventory(restored);
 const first=RPG.current(restored);
 const restock=c=>{c.coins=50000;Object.assign(c.bag,materials)};
 const reject=()=>{
  const before=JSON.stringify(restored);
  assert.throws(()=>RPG.command(restored,'forgeLab','scholarJig'),/캐릭터당 한 번/);
  assert.equal(JSON.stringify(restored),before);
 };
 restock(first);
 reject();
 for(const [kind] of families){
  restock(first);
  assert.ok(RPG.command(restored,'forgeLab',kind).startsWith(kind+'_'));
 }
 RPG.command(restored,'create','robin');
 const second=RPG.current(restored);
 second.xp=RPG.xpForLevel(95);
 restock(second);
 assert.equal(RPG.command(restored,'forgeLab','scholarJig'),'scholarJig');
 assert.equal(second.scholarJigCrafted,true);
 assert.equal(second.labUpgrade,undefined);
 restock(second);
 reject();
 RPG.command(restored,'select','nami');
 assert.equal(first.bag.scholarJig,1);
 reject();
});

test('administrator option order matches the five actual stock rolls',()=>{
 const page=read('index.html');
 const from=page.indexOf('const epicStatLabels='),to=page.indexOf('function renderEpicFields()',from);
 assert.ok(from>=0&&to>from);
 const fields=[];
 const {selectedEpicKey,epicStatLabels}=vm.runInNewContext(page.slice(from,to)+';({selectedEpicKey,epicStatLabels})',
   {RPG,epicFields:{querySelectorAll:()=>fields}});
 for(const [kind,,,,low,high] of families){
  const labels=Array.from(epicStatLabels[kind]);
  assert.equal(labels.length,5);
  assert.match(labels[0],kind==='fusionRod'?/버티기/:/회수량/);
  assert.match(labels[4],kind==='fusionRod'?/즉사/:/보스/);
  for(const values of [low,high]){
   fields.splice(0,fields.length,...values.map(value=>({value:String(value)})));
   const key=selectedEpicKey(kind);
   assert.equal(key,[kind,...values].join('_'));
   assert.equal(RPG.newsItem(key),true);
   assert.ok(Object.hasOwn(RPG.goods,key));
  }
 }
});

test('a lab-enhanced epic can be directly listed but cannot satisfy a non-upgraded family request',()=>{
 const {state,hero}=setup(95);
 for(const [kind] of families){
  const regular=RPG.rollEpic(kind,()=>.99),upgraded='lab_'+regular;
  const request=RPG.requestKey(regular);
  assert.equal(RPG.goods[upgraded].baseId,regular);
  assert.equal(RPG.requestKey(upgraded),upgraded);
  assert.equal(RPG.marketCategory(upgraded),'gear');
  assert.ok(!RPG.requestCatalog().some(item=>item.id===upgraded));
  hero.bag[upgraded]=1;
  assert.equal(RPG.requestStock(state,request).length,0);
  hero.bag[regular]=1;
  assert.deepEqual([...RPG.requestStock(state,request)].map(item=>item.id),[regular]);
 }
});

const epicRollFields={
 royalrod:['rushLimit','hookBonus','maxBoost','find','stunSeconds'],
 knight:['wind','miss','value','find','boss'],
 fusionRod:['rushLimit','hookBonus','maxBoost','find','instantKill'],
 fusionReel:['value','wind','miss','find','boss']
};
for(const [kind,fields] of Object.entries(epicRollFields)){
 test(kind+' retains its original grade after enhancement and reload, even when A stats would score S',()=>{
  const recipe=RPG.epicEquipment[kind];
  for(const [grade,roll] of [['C',.3],['B',.5],['A',.7],['S',.9]]){
   const {state,hero}=setup(95);
   const id=RPG.rollEpic(kind,()=>roll),original=RPG.goods[id];
   assert.equal(original.grade,grade);
   hero.bag[id]=1;
   RPG.command(state,'equip',id);
   const key=RPG.command(state,'enhanceLab',id,original.type);
   assert.equal(key,'lab_'+id);
   if(grade==='A'){
    // Even a conservative re-score with each improved stat rounded down and capped would award S.
    const capped=fields.map((field,i)=>Math.min(recipe.ranges[i][1],Math.floor(RPG.goods[key][field])));
    const hypothetical=[recipe.keyPrefix||kind,...capped].join('_');
    assert.equal(RPG.goods[hypothetical].grade,'S',hypothetical);
   }
   function check(saved){
    const character=RPG.current(saved),equipped=character[original.type];
    assert.equal(equipped,key);
    assert.equal(character.bag[key],1);
    const enhanced=RPG.goods[equipped];
    assert.equal(enhanced.baseId,id);
    assert.equal(enhanced.grade,grade);
    assert.equal(enhanced.name,recipe.name+' ['+grade+'등급] [강화 +20%]');
    for(const field of fields)assert.equal(enhanced[field],field==='stunSeconds'?original[field]:original[field]*12/10,field);
    assert.equal(RPG.requestKey(equipped),key);
    assert.equal(RPG.requestKey(enhanced.baseId),'want_'+(kind.startsWith('fusion')?kind:original.type)+'_'+grade);
   }
   check(state);
   const reloaded=JSON.parse(JSON.stringify(state));
   RPG.poolInventory(reloaded);
   check(reloaded);
  }
 });
}
