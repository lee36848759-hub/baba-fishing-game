const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'rpg/model.js'),'utf8');
const RPG=vm.runInNewContext(source+'\nRPG');
const json=x=>JSON.parse(JSON.stringify(x));
const setup=()=>{
 const s=RPG.fresh();RPG.command(s,'create','luffy');
 const c=RPG.current(s);c.xp=RPG.xpForLevel(105);
 const rod=Object.keys(RPG.goods).find(id=>RPG.goods[id].type==='rod'&&!RPG.goods[id].set&&RPG.goods[id].level<95);
 const reel=Object.keys(RPG.goods).find(id=>RPG.goods[id].type==='reel'&&!RPG.goods[id].set&&RPG.goods[id].level<95);
 const acc='cursedRing';
 Object.assign(c.bag,{[rod]:1,[reel]:1,[acc]:2});
 return {s,c,rod,reel,acc};
};
test('two saved configurations round-trip exact inventory IDs and preserve durability',()=>{
 const {s,c,rod,reel,acc}=setup();
 RPG.command(s,'equip',rod);RPG.command(s,'equip',reel);
 RPG.command(s,'equip',acc,0);RPG.command(s,'equip',acc,1);
 c.condition.rod=42;
 RPG.command(s,'grams',null,1);
 RPG.command(s,'saveEquipmentPreset','luffy',1);
 RPG.command(s,'starter','rod');RPG.command(s,'starter','reel');
 RPG.command(s,'clear',null,0);RPG.command(s,'grams',null,-1);
 RPG.command(s,'saveEquipmentPreset','luffy',2);
 const frozen=json(c.equipmentPresets);
 RPG.command(s,'applyEquipmentPreset','luffy',1);
 assert.equal(c.rod,rod);assert.equal(c.reel,reel);assert.equal(c.condition.rod,42);
 assert.equal(c.slots[0],acc);assert.equal(c.slots[1],acc);assert.equal(c.grams,1);
 assert.ok(RPG.presetMatches(c,c.equipmentPresets[1]));
 RPG.command(s,'applyEquipmentPreset','luffy',2);
 assert.equal(c.rod,null);assert.equal(c.slots[0],null);assert.equal(c.grams,-1);
 assert.deepEqual(json(c.equipmentPresets),frozen);
 assert.equal(c.bag[rod],1);assert.equal(c.bag[acc],2);
});
test('unavailable or duplicate restricted item rejects entire swap',()=>{
 const {s,c,rod,acc}=setup();
 RPG.command(s,'equip',rod);RPG.command(s,'equip',acc,0);
 RPG.command(s,'saveEquipmentPreset','luffy',1);
 RPG.command(s,'starter','rod');RPG.command(s,'clear',null,0);
 c.bag[rod]=0;
 const previous=json(s);
 assert.throws(()=>RPG.command(s,'applyEquipmentPreset','luffy',1),/보유 수량/);
 assert.deepEqual(json(s),previous);
 assert.throws(()=>RPG.command(s,'saveEquipmentPreset','luffy',3));
 assert.throws(()=>RPG.command(s,'saveEquipmentPreset','zoro',1));
});
test('other character equipment cannot be stolen and presets are character-specific',()=>{
 const {s,c,rod}=setup();
 RPG.command(s,'equip',rod);RPG.command(s,'saveEquipmentPreset','luffy',1);
 RPG.command(s,'starter','rod');RPG.command(s,'create','zoro');
 const z=RPG.current(s);z.xp=RPG.xpForLevel(105);RPG.command(s,'equip',rod);
 assert.equal(z.equipmentPresets,undefined);
 RPG.command(s,'select','luffy');
 assert.throws(()=>RPG.command(s,'applyEquipmentPreset','luffy',1),/다른 캐릭터/);
 assert.equal(c.rod,null);assert.equal(z.rod,rod);
});
test('matched staff set is restored with exact keys and ordinary gear reappears on removal',()=>{
 const {s,c,rod,reel}=setup();
 RPG.command(s,'equip',rod);RPG.command(s,'equip',reel);
 RPG.command(s,'saveEquipmentPreset','luffy',1);
 const [upper,lower]=RPG.tackleSets.staff;Object.assign(c.bag,{[upper]:1,[lower]:1});
 RPG.command(s,'staffOn');RPG.command(s,'saveEquipmentPreset','luffy',2);
 RPG.command(s,'applyEquipmentPreset','luffy',1);
 RPG.command(s,'applyEquipmentPreset','luffy',2);
 assert.ok(RPG.isStaff(c));
 assert.equal(c.rod,upper);assert.equal(c.reel,lower);
 RPG.command(s,'staffOff');assert.equal(c.rod,rod);assert.equal(c.reel,reel);
});
test('client and deployed server model use identical rules',()=>{
 const server=fs.readFileSync(path.join(root,'supabase/functions/baba-game-rpg/index.ts'),'utf8');
 assert.ok(server.includes(source));
});

const selectPreset=(s,n)=>RPG.command(s,'switchPreset',s.active,n);
test('first switch keeps the entire legacy outfit and reload keeps later edits',()=>{
 const {s,c,rod,reel,acc}=setup();
 c.wing='harmony';c.coins=15000;
 const outfit=[rod,reel,'j1','captainHat','captainJacket','poseidonPants','captainBoots'];
 for(const id of outfit){c.bag[id]=1;RPG.command(s,'equip',id)}
 for(const [i,id] of [acc,acc,'keeperFang','keeperScale'].entries()){
  c.bag[id]??=1;RPG.command(s,'equip',id,i);
 }
 c.condition={rod:47,reel:68};
 const stock=json(c.bag),first=json(c);
 assert.equal(RPG.activePreset(c),1);
 selectPreset(s,2);
 assert.equal(c.rod,null);assert.equal(c.reel,null);assert.equal(c.jig,'j0');
 assert.deepEqual(json(c.slots),[null,null,null,null]);
 for(const type of ['hat','shirt','pants','boots'])assert.equal(c[type],null);
 RPG.command(s,'equip',reel);RPG.command(s,'equip',acc,3);
 c.condition.reel=61;
 const reloaded=json(s);RPG.poolInventory(reloaded);
 const hero=RPG.current(reloaded);
 assert.equal(RPG.activePreset(hero),2);
 for(let i=0;i<5;i++){
  selectPreset(reloaded,1);
  for(const type of ['rod','reel','jig','hat','shirt','pants','boots','slots','bag','coins','wing'])
   assert.deepEqual(json(hero[type]),first[type]);
  assert.deepEqual(json(hero.condition),{rod:47,reel:61});
  selectPreset(reloaded,2);
  assert.equal(hero.rod,null);assert.equal(hero.reel,reel);
  assert.deepEqual(json(hero.slots),[null,null,null,acc]);
  assert.deepEqual(json(hero.bag),stock);
  assert.equal(RPG.wearers(reloaded,acc).length,1);
 }
});
test('equal outfits have one selection, invalid or repeated commands preserve it',()=>{
 const {s,c}=setup();
 selectPreset(s,2);
 assert.equal(RPG.activePreset(c),2);
 const prev=json(s);
 selectPreset(s,2);
 for(const slot of [0,3,'2',null])assert.throws(()=>selectPreset(s,slot));
 assert.throws(()=>RPG.command(s,'switchPreset','nami',1));
 assert.deepEqual(json(s),prev);
 selectPreset(s,1);assert.equal(RPG.activePreset(c),1);
});
test('saved outfits are independent per character and cannot borrow worn items silently',()=>{
 const {s,c,rod}=setup();
 RPG.command(s,'equip',rod);selectPreset(s,2);
 RPG.command(s,'create','zoro');
 const second=RPG.current(s);second.xp=c.xp;
 assert.equal(RPG.activePreset(second),1);
 RPG.command(s,'equip',rod);
 RPG.command(s,'select','luffy');
 const prev=json(s);
 assert.throws(()=>selectPreset(s,1),/다른 캐릭터/);
 assert.deepEqual(json(s),prev);
 RPG.command(s,'select','zoro');selectPreset(s,2);
 RPG.command(s,'select','luffy');selectPreset(s,1);
 assert.equal(c.rod,rod);assert.equal(second.rod,null);
 assert.equal(RPG.activePreset(second),2);
});
test('selling, listing or losing a copy clears only the affected slots',()=>{
 const {s,c,rod,acc}=setup();
 RPG.command(s,'equip',rod);
 RPG.command(s,'equip',acc,0);RPG.command(s,'equip',acc,1);selectPreset(s,2);
 RPG.command(s,'sell',acc,1);
 assert.deepEqual(json(c.equipmentPresets[1].slots),[acc,null,null,null]);
 RPG.pruneEquipmentPresets(s,rod,0);
 assert.equal(c.bag[rod],1);
 c.bag[rod]--;
 assert.equal(c.equipmentPresets[1].rod,null);
 selectPreset(s,1);
 assert.equal(c.rod,null);assert.equal(c.slots[0],acc);
 selectPreset(s,2);
 delete c.bag[acc];RPG.poolInventory(s);selectPreset(s,1);
 assert.equal(c.slots[0],null);
});
test('paired sets retain their own previous gear and cannot load a single half',()=>{
 const {s,c,rod,reel}=setup();
 for(const id of [rod,reel])RPG.command(s,'equip',id);
 for(const id of [...RPG.tackleSets.staff,...RPG.tackleSets.electric])c.bag[id]=1;
 RPG.command(s,'staffOn');selectPreset(s,2);
 RPG.command(s,'electricOn');selectPreset(s,1);
 assert.ok(RPG.isStaff(c));RPG.command(s,'staffOff');
 assert.equal(c.rod,rod);assert.equal(c.reel,reel);
 selectPreset(s,2);assert.ok(RPG.isElectric(c));RPG.command(s,'electricOff');
 assert.equal(c.rod,null);assert.equal(c.reel,null);
 RPG.command(s,'electricOn');selectPreset(s,1);RPG.command(s,'sell','electricRod',1);
 selectPreset(s,2);
 assert.equal(c.rod,null);assert.equal(c.reel,null);assert.ok(RPG.tackleReady(c));
});
test('forge, research and destruction follow real stock keys, never item copies',()=>{
 const {s,c,rod}=setup();
 c.coins=1000000;c.bag.forgeStone=100;
 RPG.command(s,'equip',rod);c.condition.rod=53;
 selectPreset(s,2);RPG.command(s,'equip',rod);
 const forged=RPG.command(s,'forge',rod,'rod',()=>0).newId;
 selectPreset(s,1);assert.equal(c.rod,forged);assert.equal(c.condition.rod,53);
 const lab=RPG.command(s,'enhanceLab',forged,'rod');
 selectPreset(s,2);assert.equal(c.rod,lab);assert.equal(c.condition.rod,53);
 while(RPG.forgeLevel(c.rod)<6)RPG.command(s,'forge',c.rod,'rod',()=>0);
 const broken=RPG.command(s,'forge',c.rod,'rod',()=>.99);
 assert.equal(broken.outcome,'destroyed');assert.equal(c.rod,null);
 selectPreset(s,1);assert.equal(c.rod,null);assert.equal(c.bag[broken.id],0);
});
test('reload identifies the previous manual selection before the first edit',()=>{
 const {s,c,rod}=setup();
 RPG.command(s,'saveEquipmentPreset',c.hero,1);
 RPG.command(s,'equip',rod);RPG.command(s,'saveEquipmentPreset',c.hero,2);
 RPG.poolInventory(s);
 assert.equal(RPG.activePreset(c),2);
 RPG.command(s,'grams',null,1);assert.equal(RPG.activePreset(c),2);
 selectPreset(s,1);assert.equal(c.rod,null);assert.equal(c.grams,0);
 selectPreset(s,2);assert.equal(c.rod,rod);assert.equal(c.grams,1);
});
