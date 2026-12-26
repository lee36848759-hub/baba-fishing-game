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
 assert.deepEqual([...R.captainGear].map(id=>R.goods[id].type),['hat','shirt','boots','acc']);
 for(const id of R.captainGear){
  const item=R.goods[id];
  assert.equal(item.level,100);
  assert.ok(item.epic&&item.treasure&&R.newsItem(id));
  assert.ok(!R.soldInShop(item));
  assert.equal(R.requestKey(id),id);
  assert.equal(R.marketCategory(id),id===soul?'acc':'gear');
  assert.throws(()=>cmd('equip',id,0),/레벨/);
 }
 cmd('equip','whiteTee');cmd('equip','brownShorts');
 assert.equal(c.shirt,'whiteTee');assert.equal(c.pants,'brownShorts');
 assert.ok(!c.hat&&!c.boots&&!c.shirt2);
 c.xp=R.xpForLevel(100);
 cmd('equip',hat);cmd('equip',jacket);cmd('equip',boots);cmd('equip',soul,2);
 assert.deepEqual([c.hat,c.shirt,c.pants,c.boots],[hat,jacket,'brownShorts',boots]);
 for(const id of R.captainGear){
  assert.equal(R.wearers(s,id).length,1);
  assert.equal(R.requestStock(s,id).length,0);
  assert.throws(()=>cmd('papaSell',id),/착용/);
 }
 c.bag[soul]=2;
 assert.throws(()=>cmd('equip',soul,1),/1개/);
 assert.throws(()=>cmd('equip','whiteTee',2),/위치/);
 c.xp=R.xpForLevel(99);
 R.poolInventory(s);
 assert.ok(!c.hat&&!c.shirt&&!c.shirt2&&!c.boots&&!c.slots[2]);
 assert.equal(c.pants,'brownShorts');
 for(const id of R.captainGear)assert.equal(c.bag[id],id===soul?2:1);
});

test('level 100 unlocks hat and boots alongside one top and pants, in either equip order',()=>{
 for(const order of [[hat,jacket],[jacket,hat]]){
  const {c,cmd}=fixture();
  const base=R.stats(c),fight=R.fightStats(c),limit=R.rodLimit(c);
  cmd('equip','brownShorts');cmd('equip',order[0]);
  const hatFirst=order[0]===hat;
  assert.equal(R.stats(c).maxHealth,Math.round(base.maxHealth*(hatFirst?1.2:1)));
  near(R.stats(c).wind,base.wind*(hatFirst?1.2:1));
  near(R.rodLimit(c),limit*(hatFirst?1:1.2));
  near(R.fightStats(c).instantLandChance,hatFirst?0:.2);
  cmd('equip',order[1]);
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
  assert.deepEqual([c.hat,c.shirt,c.pants,c.boots],[hat,jacket,'brownShorts',boots]);
  assert.equal(R.treasureFactors(c).kingdomFind,2);
  c.wing='wisdom';
  assert.equal(R.treasureFactors(c).kingdomFind,3);
  for(const id of [hat,jacket,boots]){
   cmd('unequip',id);
   assert.equal(R.captainSet(c),false);
   assert.equal(R.powerHookMax(c).bonus,id===jacket?0:100);
   cmd('equip',id);
   assert.ok(R.captainSet(c));
  }
 }
});

test('old shirt and shirt2 migrate to the proper slots without changing ownership or stacking effects',()=>{
 for(const [shirt,shirt2] of [[hat,jacket],[jacket,hat],[hat,'whiteTee'],['whiteTee',hat]]){
  const {s,c}=fixture();
  const top=shirt===hat?shirt2:shirt;
  Object.assign(c,{shirt,shirt2,pants:'brownShorts',boots});
  const inventory={...c.bag};
  R.normalizeClothing(c);
  assert.deepEqual([c.hat,c.shirt,c.pants,c.boots],[hat,top,'brownShorts',boots]);
  assert.ok(!c.shirt2);
  assert.equal(R.captainSet(c),top===jacket);
  assert.equal(R.powerHookMax(c).bonus,top===jacket?150:0);
  assert.equal(R.powerHookCooldown(c),top==='whiteTee'?7:8);
  R.poolInventory(s);
  assert.deepEqual({...c.bag},inventory);
  for(const id of [hat,top,'brownShorts',boots])assert.equal(R.wearers(s,id).length,1);
 }
});

test('old saves below level 100 keep the usable top and pants and release locked garments',()=>{
 const {s,c}=fixture(99);
 Object.assign(c,{shirt:hat,shirt2:'whiteTee',pants:'brownShorts',boots});
 const saved={...c.bag};
 R.poolInventory(s);
 assert.equal(c.shirt,'whiteTee');assert.equal(c.pants,'brownShorts');
 assert.ok(!c.hat&&!c.boots&&!c.shirt2);
 assert.deepEqual({...c.bag},saved);
 assert.equal(R.captainSetCount(c),0);
 for(const id of [hat,boots])assert.equal(R.wearers(s,id).length,0);
});

test('a second ordinary top returns to inventory, including inactive crew saves',()=>{
 const {s,c,cmd}=fixture();
 Object.assign(c,{shirt:'whiteTee',shirt2:'blackTee',pants:'brownShorts'});
 const saved={...c.bag};
 cmd('create','usopp');
 const owner=R.current(s);
 assert.deepEqual({...owner.bag},{...saved,j0:saved.j0+1});
 assert.equal(c.shirt,'whiteTee');assert.ok(!c.hat&&!c.shirt2);
 assert.equal(R.wearers(s,'blackTee').length,0);
 assert.equal(R.wearers(s,'whiteTee').length,1);
 assert.equal(R.powerHookCooldown(c),7);
 near(R.rodLimit(c),R.rodLimit({...c,shirt:null})*1.1);
 near(R.fightStats(c).hookMax,R.fightStats({...c,shirt:null}).hookMax);
 cmd('equip','blackTee');
 assert.equal(owner.shirt,'blackTee');
 assert.equal(c.shirt,'whiteTee');
});

test('new and legacy equip commands replace the top instead of stacking two shirts',()=>{
 for(const lv of [99,100]){
  const {s,c,cmd}=fixture(lv);
  if(lv===100){cmd('equip',hat);cmd('equip',boots)}
  cmd('equip','brownShorts');
  const limit=R.rodLimit(c),hook=R.fightStats(c).hookMax;
  cmd('equip','whiteTee');
  assert.equal(R.powerHookCooldown(c),7);
  cmd('equip','blackTee',1);
  assert.equal(c.shirt,'blackTee');assert.ok(!c.shirt2);
  assert.equal(R.powerHookCooldown(c),8);
  near(R.fightStats(c).hookMax,hook*1.1);
  near(R.rodLimit(c),limit*1.1);
  assert.equal(R.wearers(s,'whiteTee').length,0);
  assert.equal(c.bag.whiteTee,1);
  cmd('equip','blackTee');
  assert.equal(R.wearers(s,'blackTee').length,1);
  if(lv===100){
   cmd('equip',jacket,1);cmd('equip',jacket);cmd('equip',hat);
   assert.equal(R.wearers(s,jacket).length,1);assert.equal(R.wearers(s,hat).length,1);
   assert.ok(!c.shirt2);assert.equal(R.powerHookMax(c).bonus,150);
   cmd('equip','whiteTee');
   assert.equal(R.captainSet(c),false);
   assert.equal(R.powerHookMax(c).bonus,0);
   assert.equal(R.fightStats(c).instantLandChance,0);
   assert.equal(c.hat,hat);assert.equal(c.boots,boots);
  }
  assert.equal(c.pants,'brownShorts');
 }
});

test('the captain hat coexists with older clothing sets but two different tops cannot both grant a set',()=>{
 const {c,cmd}=fixture();
 Object.assign(c.bag,{blackHoodie:1,blackCargoPants:1,poseidonPants:1,poseidonManica:1});
 cmd('equip',hat);cmd('equip',boots);cmd('equip','blackHoodie');cmd('equip','blackCargoPants');
 assert.equal(R.healthEquipment(c).heal10,15);
 cmd('equip','poseidonShirt');cmd('equip','poseidonPants');cmd('equip','poseidonManica',0);
 assert.equal(R.poseidonSet(c),true);assert.equal(R.captainSet(c),false);
 assert.equal(R.healthEquipment(c).heal10,10);
 cmd('equip',jacket);
 assert.equal(R.captainSet(c),true);assert.equal(R.poseidonSet(c),false);
 assert.equal(R.healthEquipment(c).poseidonGuard,false);
 assert.equal(c.pants,'poseidonPants');
});

test('transferring an item across shared inventory frees only its clothing slot',()=>{
 const {c,s,cmd}=fixture();
 cmd('equip',hat);cmd('equip',jacket);cmd('equip',boots);cmd('equip','brownShorts');
 cmd('create','usopp');const other=R.current(s);
 other.xp=R.xpForLevel(100);
 cmd('equip','whiteTee');
 for(const id of [jacket,boots,hat]){
  assert.throws(()=>cmd('equip',id),/착용/);
  cmd('transfer',id,{from:'nami',slot:1});
  assert.equal(R.wearers(s,id)[0],other);
  assert.ok(!R.equipped(c,id));
  assert.equal(other.bag[id],1);
 }
 assert.equal(c.pants,'brownShorts');
 assert.equal(R.wearers(s,'whiteTee').length,0);
 assert.ok(!other.shirt2);
 assert.deepEqual([other.hat,other.shirt,other.boots],[hat,jacket,boots]);
 const restored=JSON.parse(JSON.stringify(s));
 R.poolInventory(restored);
 assert.ok(R.captainSet(restored.crew.usopp));
 assert.equal(restored.crew.nami.pants,'brownShorts');
});

test('only a successful drain with the necklace equipped fixes MAX at one half',()=>{
 const {s,c,cmd}=fixture();
 assert.equal(R.powerHookMax(c,{soulBoost:true}).chance,R.powerHookMax(c).chance);
 cmd('equip',soul,0);
 assert.ok(R.hasSoulNecklace(c));
 for(const active of [false,true]){
  const max=R.powerHookMax(c,{soulBoost:active});
  assert.equal(max.bonus,0);
  near(max.chance,active?.50:.0625);
  const rolls=[0,.2];
  assert.equal(R.hookTier(c,false,()=>rolls.shift(),false,false,active),active?15:0);
 }
 c.rod='afterglowRod';c.slots=[soul,...Array(3).fill('forge7_lab_bladeNecklace')];
 cmd('equip',jacket);
 // Mega base plus afterglow, jacket and three enhanced 75% charms.
 near(R.powerHookMax(c,{mega:true}).chance,.0375*(1+1+1+3*.75));
 near(R.powerHookMax(c,{mega:true}).cap,.30);
 near(R.powerHookMax(c,{mega:true,soulBoost:true}).chance,.50);
 assert.match(R.accessoryEffect(soul),/체력 70% 이하.*자동 시전.*최대 2회.*성공 확률 50%.*MAX 확률 50% 고정/);
 assert.doesNotMatch(R.accessoryEffect(soul),/500%/);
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
