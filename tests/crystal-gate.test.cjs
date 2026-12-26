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
test('crystal champions and the glass whale use the same 6% Mega and 1.5% Ultra intervals',()=>{
 for(const boss of [null,whale]){
  for(const draw of [.059999,.06,.074999,.075]){
   const {s}=setup();
   const f=RPG.roll(s,gate,waters,profiles,()=>.6,false,()=>draw,boss);
   assert.equal(f.boss,!!boss);
   assert.equal(!!f.mega,draw<.06);
   assert.equal(!!f.ultra,draw>=.06&&draw<.075);
   assert.equal(f.counterChance,boss?.5:.3);
  }
 }
});
test('every glass portrait, jewel and gate layer has a painted game asset',()=>{
 const art=Array.from({length:61},(_,i)=>crystalFishPortrait(i).split('?')[0]);
 assert.equal(new Set(art).size,61);
 for(const id of [...RPG.crystalGear,'gate','gate-closed','whale-seal'])art.push('rpg/crystal/'+id+'.webp');
 for(const file of art){
  const bytes=fs.readFileSync(path.join(__dirname,'..',file));
  assert.equal(bytes.toString('ascii',8,12),'WEBP',file);
 }
});
test('sunlight crosses the open walls cyclically and stops in reduced motion',()=>{
 const noop=()=>{}, gradient=()=>({addColorStop:noop});
 const surface=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noop});
 const sea=vm.runInNewContext(read('rpg/crystal/sea.js')+';CrystalGateSea',{
  document:{createElement:()=>({getContext:()=>surface})},Path2D:class{rect(){}},
  BabaArt:{image:()=>({}),ready:()=>true}
 });
 function render(time,reduced=false){
  const positions=[];
  const ctx=Object.create(surface);
  ctx.transform=()=>{};
  ctx.translate=(x,y)=>positions.push([x,y]);
  sea.draw(ctx,960,540,time,{fight:true,reduced},1);
  return positions;
 }
 const first=render(1),later=render(2);
 assert.ok(first.at(-1)[0]<later.at(-1)[0]);
 assert.deepEqual(first,render(1+sea.sunPeriod));
 assert.deepEqual(render(1,true),render(2,true));
 assert.ok(render(1,true).length<first.length);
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
 assert.equal(roll(boss,.1,.0999),'guard');assert.equal(roll(fish,.1,.10),'reflect');
 const stats=RPG.fightStats(c,fish);
 assert.equal(stats.broochStunChance,.10);assert.equal(stats.instantLandChance,.10);
 assert.equal(RPG.encounterBonuses(c,false,false).treasure,3);
 assert.equal(RPG.goods.crystalTiara.maxBoost,50);
 assert.equal(RPG.goods.crystalBrooch.level,100);
 c.slots=['forge7_crystalTiara','forge7_crystalBrooch_100',null,null];
 assert.equal(RPG.crystalStats(c).reflectGuard,.10);
 c.slots[0]='forge7_lab_crystalTiara_15';
 assert.equal(roll(fish,.2999,.14999),'guard');assert.equal(roll(fish,.3),null);
 assert.equal(roll(boss,.4999,.15),'reflect');assert.equal(roll(boss,.5),null);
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
