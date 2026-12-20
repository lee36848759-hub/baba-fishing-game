'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const RPG=runInNewContext(readFileSync(join(__dirname,'../rpg/model.js'),'utf8')+'\n;RPG');
const equipment=['seriOrb','witchHat','witchCloak'];
const materials=['soulEssence','witchFragment'];
function setup(level=150){
 const state=RPG.fresh();
 const cmd=(...args)=>RPG.command(state,...args);
 cmd('create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 const craft=id=>cmd('witchCraft',id);
 return {state,c,cmd,craft};
}

test('Seri requires Lv.150 and validates the complete recipe before spending either material',()=>{
 const {c,craft}=setup(149);
 Object.assign(c.bag,{soulEssence:160,witchFragment:20});
 for(const id of equipment)assert.throws(()=>craft(id),/150/);
 c.xp=RPG.xpForLevel(150);
 for(const id of ['soulEssence','snowHat','__proto__',null,['witchHat']])assert.throws(()=>craft(id));
 assert.deepEqual(materials.map(id=>c.bag[id]),[160,20]);
 for(const [id,part,value] of [['seriOrb','soulEssence',99],['witchHat','witchFragment',9],
  ['witchCloak','soulEssence',29],['witchHat','soulEssence',30.5],['witchCloak','witchFragment','10']]){
  const old=c.bag[part];
  c.bag[part]=value;
  const before={...c.bag};
  assert.throws(()=>craft(id));
  assert.deepEqual({...c.bag},before);
  c.bag[part]=old;
 }
});

test('the orb costs 100 essence with no fragments and each garment consumes 30 essence and 10 fragments',()=>{
 const {c,craft}=setup();
 c.bag.soulEssence=160;
 assert.equal(craft('seriOrb'),'seriOrb');
 assert.equal(c.bag.soulEssence,60);
 c.bag.witchFragment=20;
 for(const [id,remaining] of [['witchHat',[30,10]],['witchCloak',[0,0]]]){
  assert.equal(craft(id),id);
  assert.deepEqual(materials.map(part=>c.bag[part]),remaining);
 }
 for(const id of equipment){
  assert.equal(c.bag[id],1);
  assert.ok(RPG.witchOwned(c,id));
  assert.equal(RPG.goods[id].level,150);
 }
});

test('one copy is shared across the crew even while worn by another hero',()=>{
 const {state,c,cmd,craft}=setup();
 Object.assign(c.bag,{soulEssence:320,witchFragment:40});
 for(const id of equipment){
  craft(id);
  cmd('equip',id,0);
  assert.throws(()=>craft(id),/보유/);
 }
 cmd('create','robin');
 const next=RPG.current(state);
 next.xp=RPG.xpForLevel(150);
 for(const id of equipment){
  assert.ok(RPG.witchOwned(next,id));
  assert.throws(()=>craft(id),/보유/);
  assert.throws(()=>cmd('equip',id,0));
  cmd('transfer',id,{from:'nami',slot:0});
  assert.ok(RPG.equipped(next,id)&&!RPG.equipped(c,id));
  assert.equal(next.bag[id],1);
 }
 assert.deepEqual(materials.map(part=>next.bag[part]),[160,20]);
 assert.ok(RPG.witchSet(next)&&!RPG.witchSet(c));
});

test('witch gear and both ingredients are account-bound and excluded from shops and trade requests',()=>{
 const {state,c,cmd}=setup();
 const catalog=new Set(RPG.requestCatalog().map(item=>item.id));
 for(const id of [...equipment,...materials]){
  c.bag[id]=1;
  assert.equal(RPG.goods[id].bound,true);
  assert.equal(RPG.requestKey(id),null);
  assert.equal(RPG.marketCategory(id),null);
  assert.ok(!catalog.has(id));
  assert.equal(RPG.requestStock(state,id).length,0);
  for(const op of ['buy','sell','papaBuy','papaSell'])assert.throws(()=>cmd(op,id),/상점/);
  assert.equal(c.bag[id],1);
 }
});

test('neither stored nor equipped witch gear can be forged or researched',()=>{
 const {state,c,cmd}=setup();
 c.coins=1000000;
 c.bag.forgeStone=100;
 for(const id of equipment){
  c.bag[id]=1;
  assert.equal(RPG.grantItemKey(id,1),null);
  assert.equal(RPG.grantItemKey(id,7),null);
  for(const slot of ['bag',id==='seriOrb'?'acc0':RPG.goods[id].type]){
   if(slot!=='bag')cmd('equip',id,0);
   for(const list of [RPG.forgeTargets,RPG.labTargets])assert.ok(!list(state).some(item=>item.id===id));
   for(const op of ['forge','enhanceLab'])assert.throws(()=>cmd(op,id,slot),/강화/);
  }
  assert.equal(c.bag[id],1);
 }
 assert.deepEqual([c.coins,c.bag.forgeStone],[1000000,100]);
});

test('the purple set follows both Lv.150 clothing slots and presets, independent of the orb',()=>{
 const {state,c,cmd}=setup(149);
 for(const id of equipment){
  c.bag[id]=1;
  assert.throws(()=>cmd('equip',id,0),/레벨/);
 }
 c.xp=RPG.xpForLevel(150);
 cmd('equip','witchHat');
 assert.equal(RPG.witchSet(c),false);
 cmd('equip','witchCloak');
 assert.equal(RPG.witchSet(c),true);
 cmd('unequip','witchHat');
 assert.equal(RPG.witchSet(c),false);
 cmd('equip','seriOrb',0);
 assert.equal(RPG.witchSet(c),false);
 cmd('equip','witchHat');
 assert.equal(RPG.witchSet(c),true);
 cmd('switchPreset','nami',2);
 assert.equal(RPG.witchSet(c),false);
 cmd('switchPreset','nami',1);
 assert.equal(RPG.witchSet(c),true);
 assert.equal(c.slots[0],'seriOrb');
 c.xp=RPG.xpForLevel(149);
 RPG.poolInventory(state);
 assert.equal(RPG.witchSet(c),false);
 for(const id of equipment){
  assert.ok(!RPG.equipped(c,id));
  assert.equal(c.bag[id],1);
 }
});
