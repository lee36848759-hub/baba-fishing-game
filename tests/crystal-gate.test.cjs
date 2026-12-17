'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const model=read('rpg/model.js'),species=read('rpg/crystal/species.js');
const {RPG,waters,profiles,CrystalCombat,GlassWhale,crystalFishPortrait}=vm.runInNewContext([
 model,read('rpg/fish.js'),species,read('rpg/crystal/combat.js'),read('rpg/crystal/whale.js'),
 read('rpg/crystal/fish-art.js'),';({RPG,waters,profiles,CrystalCombat,GlassWhale,crystalFishPortrait})'
].join('\n'));
const gate='crystalGate',whale='유리 고래';
function setup(level=105){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(level);
 const draw=(boss=null,rand=()=>.6)=>RPG.roll(s,gate,waters,profiles,rand,false,()=>.7,boss);
 return {s,c,draw};
}
const sequence=(...values)=>()=>values.shift()??.6;
test('chapter 2 starts at 105 with sixty distinct champions and one whale',()=>{
 assert.throws(()=>setup(104).draw(),/105/);
 const names=waters[gate];
 assert.equal(names.length,61);assert.equal(new Set(names).size,61);assert.equal(names[0],whale);
 const paths=new Set();
 for(let i=0;i<60;i++){
  const f=setup().draw(null,sequence(.6,(i+.5)/60));
  assert.equal(f.name,names[i+1]);assert.ok(f.champion&&!f.boss&&f.rushPower>=1.25);
  assert.ok(f.kg>0&&f.cm>0);assert.equal(f.counterChance,.3);
  paths.add(crystalFishPortrait(i));
 }
 const boss=setup().draw(whale);
 assert.ok(boss.champion&&boss.boss&&boss.rushPower>=1.5&&!boss.overload);
 assert.equal(boss.counterChance,.5);paths.add(crystalFishPortrait(60));assert.equal(paths.size,61);
 for(const pose of crystalFishPortrait.poses)assert.ok(pose.every(Number.isFinite));
 const backend=read('supabase/functions/baba-game-rpg/index.ts');
 assert.ok(backend.includes(species)&&backend.includes(model));
 const sql=read('supabase/migrations/20261217014409_crystal_gate.sql');
 assert.deepEqual([...sql.split('ARRAY[')[1].split('];')[0].matchAll(/'([^']+)'/g)].map(m=>m[1]),[...names]);
});
test('only landing the whale opens the gate, including the second hook',()=>{
 // Exercise the next point without adding a made-up destination to the game.
 const gateRules=vm.runInNewContext(model.replace('crystalGate:105','crystalGate:105,afterGate:110')+';RPG');
 for(const doubleHit of [false,true]){
  const {s,c,draw}=setup();
  c.seen[gate+'/'+whale]=true;
  const boss=draw(whale);
  RPG.land(s,draw());
  assert.match(gateRules.crystalGateLock(s,'afterGate'),/유리 고래/);
  assert.equal(gateRules.crystalGateLock(s,gate),'');
  RPG.land(s,doubleHit?{...draw(),doubleHit:true,secondFish:boss}:boss);
  const restored=JSON.parse(JSON.stringify(s));
  assert.equal(restored.crystalGateUnlocked,true);
  assert.equal(gateRules.crystalGateLock(restored,'afterGate'),'');
 }
});
test('one counter per skill and one conditional tiara roll',()=>{
 const {c,draw}=setup(),fish=draw(),boss=draw(whale);
 const roll=(f,...args)=>CrystalCombat.counter(f,c,sequence(...args));
 assert.equal(roll(fish,.29999),'reflect');assert.equal(roll(fish,.30),null);
 assert.equal(roll(boss,.49999),'reflect');assert.equal(roll(boss,.50),null);
 assert.equal(roll({...fish,doubleHit:true,secondFish:boss},.45),'reflect');
 assert.equal(roll({...fish,loc:'ghostIsland'},0),null);
 c.slots=['crystalTiara','crystalBrooch_100',null,null];
 assert.equal(roll(boss,.1,.4999),'guard');assert.equal(roll(fish,.1,.50),'reflect');
 const stats=RPG.fightStats(c,fish);
 assert.equal(stats.broochStunChance,.10);assert.equal(stats.instantLandChance,.10);
 assert.equal(RPG.encounterBonuses(c,false,false).treasure,3);
 assert.equal(RPG.goods.crystalTiara.maxBoost,50);
 assert.equal(RPG.goods.crystalBrooch.level,100);
 c.slots=['forge7_crystalTiara','forge7_crystalBrooch_100',null,null];
 assert.ok(RPG.crystalStats(c).reflectGuard>.50);
 assert.ok(RPG.fightStats(c,fish).broochStunChance>.10);
 assert.match(RPG.accessoryEffect(c.slots[1]),/5~10초/);
});
test('the whale surfaces at random, then blocks sight for three fight seconds',()=>{
 const f=setup().draw(whale);
 const at=(t,stun=false)=>GlassWhale.frame(f,t,stun,()=>0);
 assert.equal(at(0),null);assert.equal(at(4.99),null);assert.equal(at(5,true),null);
 assert.ok(at(6).rising);assert.ok(at(7.849).rising);
 assert.ok(at(7.851).dark);assert.ok(at(10.849).dark);
 assert.equal(at(10.851),null);assert.ok(at(21).rising);
});
