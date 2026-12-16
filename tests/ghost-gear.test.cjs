'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=f=>readFileSync(join(__dirname,'..',f),'utf8');
const R=runInNewContext(['model','fish','dark/species','dark/engine']
  .map(name=>read('rpg/'+name+'.js')).join('\n')+'\n;RPG');
const [hat,jacket,boots,soul]=['captainHat','captainJacket','captainBoots','soulNecklace'];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);
function fixture(lv=100){
 const s=R.fresh(),cmd=(...args)=>R.command(s,...args);
 cmd('create','nami');
 const c=R.current(s);c.xp=R.xpForLevel(lv);
 for(const id of [...R.captainGear,'brownShorts','blackTee','whiteTee','poseidonShirt'])c.bag[id]=1;
 return {s,c,cmd};
}
test('new equipment is level 100, tradable, and cannot be bought from an NPC',()=>{
 const {s,c,cmd}=fixture(99);
 assert.deepEqual([...R.captainGear],[hat,jacket,boots,soul]);
 for(const id of R.captainGear){
  const item=R.goods[id];
  assert.equal(item.level,100);
  assert.ok(item.epic&&item.treasure&&R.newsItem(id));
  assert.ok(!R.soldInShop(item));
  assert.equal(R.requestKey(id),id);
  assert.equal(R.marketCategory(id),id===soul?'acc':'gear');
  assert.throws(()=>cmd('equip',id,0),/레벨/);
 }
 cmd('equip','whiteTee');
 assert.throws(()=>cmd('equip','blackTee',1),/100/);
 cmd('unequip','whiteTee');
 c.xp=R.xpForLevel(100);
 cmd('equip',hat);cmd('equip',jacket);cmd('equip',boots);cmd('equip',soul,2);
 assert.equal(c.shirt,hat);assert.equal(c.shirt2,jacket);
 for(const id of R.captainGear){
  assert.equal(R.wearers(s,id).length,1);
  assert.equal(R.requestStock(s,id).length,0);
  assert.throws(()=>cmd('papaSell',id),/착용/);
 }
 c.bag[soul]=2;
 assert.throws(()=>cmd('equip',soul,1),/1개/);
 assert.throws(()=>cmd('equip',hat,1),/한 벌/);
 assert.throws(()=>cmd('equip','whiteTee',2),/위치/);
 c.xp=R.xpForLevel(99);
 R.poolInventory(s);
 assert.ok(!c.shirt&&!c.shirt2&&!c.boots&&!c.slots[2]);
 for(const id of R.captainGear)assert.equal(c.bag[id],id===soul?2:1);
});

test('four clothing slots work in either order, with the set bonus only for all three pieces',()=>{
 for(const order of [[hat,jacket],[jacket,hat]]){
  const {c,cmd}=fixture();
  const base=R.stats(c),fight=R.fightStats(c),limit=R.rodLimit(c);
  cmd('equip','brownShorts');cmd('equip',order[0],0);cmd('equip',order[1],1);
  assert.equal(R.stats(c).maxHealth,Math.round(base.maxHealth*1.2));
  near(R.stats(c).wind,base.wind*1.2);
  near(R.fightStats(c).reelMiss,fight.reelMiss*.8);
  near(R.rodLimit(c),limit*1.2);
  near(R.fightStats(c).instantLandChance,.2);
  assert.equal(R.powerHookMax(c).bonus,100);
  assert.equal(R.captainSetCount(c),2);
  cmd('equip',boots);
  assert.ok(R.captainSet(c));
  assert.equal(R.powerHookMax(c).bonus,150);
  assert.equal(c.pants,'brownShorts');
  assert.equal(R.treasureFactors(c).kingdomFind,2);
  c.wing='wisdom';
  assert.equal(R.treasureFactors(c).kingdomFind,4);
  for(const id of [hat,jacket,boots]){
   cmd('unequip',id);
   assert.equal(R.powerHookMax(c).bonus,id===jacket?0:100);
   cmd('equip',id,order.indexOf(id)===1?1:0);
   assert.ok(R.captainSet(c));
  }
 }
});

test('legacy upper clothing effects and sets are independent of their position',()=>{
 const {c}=fixture();
 for(const id of ['blackHoodie','whiteTee','blackTee','poseidonShirt']){
  const stats=(shirt,shirt2)=>{
   const h={...c,shirt,shirt2,pants:id==='blackHoodie'?'blackCargoPants':'poseidonPants',slots:['poseidonManica']};
   return [R.stats(h),R.fightStats(h),R.healthEquipment(h),R.powerHookCooldown(h),R.poseidonSet(h),R.rodLimit(h)];
  };
  assert.deepEqual(stats(id,null),stats(null,id));
  assert.deepEqual(stats(id,hat),stats(hat,id));
 }
});
test('transferring the second top or boots frees only the original slot across shared inventory',()=>{
 const {c,s,cmd}=fixture();
 cmd('equip',hat,0);cmd('equip',jacket,1);cmd('equip',boots);
 cmd('create','usopp');const other=R.current(s);
 other.xp=R.xpForLevel(100);
 for(const id of [jacket,boots]){
  assert.throws(()=>cmd('equip',id,1),/착용/);
  cmd('transfer',id,{from:'nami',slot:1});
  assert.equal(R.wearers(s,id)[0],other);
  assert.ok(!R.equipped(c,id));
  assert.equal(other.bag[id],1);
 }
 assert.equal(c.shirt,hat);assert.equal(other.shirt2,jacket);assert.equal(other.boots,boots);
 const restored=JSON.parse(JSON.stringify(s));
 R.poolInventory(restored);
 assert.equal(restored.crew.usopp.shirt2,jacket);
 assert.equal(restored.crew.usopp.boots,boots);
});

test('soul bonus requires the equipped necklace and applies once above the normal cap',()=>{
 const {s,c,cmd}=fixture();
 assert.equal(R.powerHookMax(c,{soulBoost:true}).chance,R.powerHookMax(c).chance);
 cmd('equip',soul,0);
 assert.ok(R.hasSoulNecklace(c));
 for(const active of [false,true]){
  const max=R.powerHookMax(c,{soulBoost:active});
  assert.equal(max.bonus,active?500:0);
  near(max.chance,active?.375:.0625);
  const rolls=[0,.2];
  assert.equal(R.hookTier(c,false,()=>rolls.shift(),false,false,active),active?15:0);
 }
 c.rod='afterglowRod';c.slots=[soul,...Array(3).fill('forge7_lab_bladeNecklace')];
 cmd('equip',jacket);
 near(R.powerHookMax(c,{mega:true}).chance,.30);
 near(R.powerHookMax(c,{mega:true,soulBoost:true}).chance,.30+500/1600);
 assert.ok(!R.labTargets(s).some(t=>t.id===soul));
 assert.ok(!R.forgeTargets(s).some(t=>t.id===soul));
 cmd('clear',null,0);
 assert.ok(!R.hasSoulNecklace(c));
});
test('the boots double Dark Sea loot and cursed-gear chances exactly once',()=>{
 const {s,c,cmd}=fixture();
 cmd('equip',boots);
 const roll=runInNewContext(['model','fish','dark/species','dark/engine']
   .map(name=>read('rpg/'+name+'.js')).join('\n')+"\n;s=>RPG.roll(s,'darkSea',waters,profiles,()=>.5)");
 const f=roll(s);
 assert.equal(f.dark.find,2);
 assert.equal(f.dark.cursedFind,2);
});
