'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const island='ghostIsland';
const species=read('rpg/ghost/species.js'),model=read('rpg/model.js');
const {RPG:R,waters,profiles}=runInNewContext([model,read('rpg/fish.js'),species,';({RPG,waters,profiles})'].join('\n'));
function expedition(){
 const s=R.fresh();
 R.command(s,'create','nami');
 const c=R.current(s);c.xp=R.xpForLevel(100);
 const roll=(rand,mega=.9,boss)=>R.roll(s,island,waters,profiles,rand,false,()=>mega,boss);
 return {s,c,roll};
}
function shoal(ticket,index=0,rest=.75){
 const values=[.9,ticket,(index+.5)/40];
 return ()=>values.shift()??rest;
}

test('the 81-entry journal, database and actual server draw agree on the full roster',()=>{
 const names=waters[island],edge=read('supabase/functions/baba-game-rpg/index.ts');
 assert.ok(edge.includes(species));assert.ok(edge.includes(model));
 const sql=read('supabase/migrations/20261216082237_ghost_island.sql');
 const roster=sql.split('roster CONSTANT text[] := ARRAY[')[1].split('];')[0];
 assert.deepEqual(Array.from(roster.matchAll(/'([^']+)'/g),m=>m[1]),[...names]);
 assert.equal(new Set(names).size,81);
 const {roll}=expedition();
 for(let i=0;i<40;i++){
  const living=roll(shoal(.5,i)),ghost=roll(shoal(.499999,i));
  assert.equal(living.name,names[i+1]);assert.equal(ghost.name,names[i+41]);
  assert.equal(ghost.name,'유령 '+living.name);
  assert.equal(ghost.kg,living.kg);assert.equal(ghost.cm,living.cm);
  assert.equal(ghost.rushPower,3*living.rushPower);
  assert.ok(living.price>0);assert.ok(!living.gemPouch);
  assert.equal(ghost.price,0);assert.equal(ghost.gemPouch.gems.length,3);
 }
});

test('mega threshold is five times the normal rate, a captain is always mega and gives at most one exclusive',()=>{
 const {roll}=expedition();
 assert.equal(R.ghostMegaChance,R.megaChance*5);assert.equal(R.ghostMegaChance,.30);
 assert.equal(R.ghostUltraChance,R.ultraChance*5);assert.equal(R.ghostUltraChance,.075);
 for(const ticket of [.2,.6]){
  for(const [draw,grade] of [[.299999,'mega'],[.30,'ultra'],[.374999,'ultra'],[.375,'normal']]){
   const fish=roll(shoal(ticket),draw);
   assert.deepEqual([!!fish.mega,!!fish.ultra],[grade==='mega',grade==='ultra']);
  }
 }
 assert.equal(R.captainGearChance,.006);
 for(const [i,id] of R.captainGear.entries()){
  const draw=(i+.5)*R.captainGearChance;
  assert.equal(R.rollCaptainGear(1,()=>draw),id);
  const captain=roll(()=>draw,.99,'해적선장');
  assert.equal(captain.mega,true);assert.equal(captain.ghost,false);
  assert.equal(captain.name,'해적선장');assert.ok(!captain.gemPouch);
  assert.deepEqual([...captain.kingdomDrops].filter(id=>R.captainGear.includes(id)),[id]);
 }
 assert.equal(R.rollCaptainGear(1,()=>.024),undefined);
 assert.equal(R.rollCaptainGear(2,()=>.0479999),'soulNecklace');
 assert.equal(R.rollCaptainGear(2,()=>.048),undefined);
});

test('a 1,000 kg ghost pays 200 coins and three gems with replacement, with no sale or price bonus',()=>{
 const key=waters[island][41],actual=profiles[key];
 try{
  profiles[key]=[100,200,1000,1000];
  for(const [i,id] of Object.keys(R.gemNames).entries()){
   const {roll,s,c}=expedition(); c.pants='blackShorts';
   const reward=roll(shoal(.2,0,(i+.5)/5)),before=c.coins;
   assert.equal(reward.kg,1000);assert.equal(reward.coinBonus,0);
   assert.equal(reward.gemPouch.boneKg,200);assert.equal(reward.gemPouch.coins,200);
   assert.deepEqual([...reward.gemPouch.gems],[id,id,id]);
   R.land(s,reward);assert.equal(c.coins-before,200);assert.equal(c.bag[id],3);
   assert.equal(c.fish.length,0);assert.equal(c.count,1);assert.equal(c.seen[island+'/'+key],true);
  }
 }finally{profiles[key]=actual}
});

test('the two hooks on Ghost Island independently use the 30% Mega and 7.5% Ultra intervals',()=>{
 for(const firstMega of [true,false]){
  const {s,c}=expedition();c.jig='lureJig';
  let draws=0;
  const draw=()=>(draws++===0 ? firstMega : !firstMega) ? .299999 : .30;
  const f=R.roll(s,island,waters,profiles,()=>.05,false,draw);
  assert.ok(f.doubleHit);
  assert.equal(!!f.mega,firstMega);
  assert.equal(!!f.ultra,!firstMega);
  assert.equal(!!f.secondFish.mega,!firstMega);
  assert.equal(!!f.secondFish.ultra,firstMega);
 }
});

test('each ghost on a lure pair pays separately, using its final mega weight and full kg only',()=>{
 const {s,c,roll}=expedition();c.jig='lureJig';
 const f=roll(()=>.05,.001),items=R.landedFish(f);
 assert.equal(items.length,2);let coins=0;
 for(const item of items){
  assert.ok(item.mega&&item.ghost);
  assert.equal(item.gemPouch.boneKg,Math.round(item.kg*100)/500);
  coins+=Math.floor(item.kg/5);
 }
 const before=c.coins,experience=c.xp;
 R.land(s,f);
 assert.equal(c.coins-before,coins);assert.equal(c.bag.diamondGem,6);
 assert.equal(c.fish.length,0);assert.equal(c.count,2);assert.equal(c.xp-experience,10);
});

test('a mixed pair keeps the ordinary fish and pays only for the ghost',()=>{
 const {s,c,roll}=expedition();c.jig='lureJig';
 const f=roll(shoal(.9,2,.05)),before=c.coins;
 assert.equal(f.ghost,false);assert.ok(f.doubleHit&&f.secondFish.ghost);
 R.land(s,f);
 assert.equal(c.fish.length,1);assert.equal(c.fish[0].price,f.price);
 assert.equal(c.coins-before,f.secondFish.gemPouch.coins);assert.equal(c.bag.diamondGem,3);
});

function mixedPair(firstBoss){
 const {c,roll,s}=expedition();
 c.jig='lureJig';
 const pair=rand=>roll(rand,.5,firstBoss?'해적선장':null);
 const draw=i=>firstBoss?.0375:(i===0?.99:.00045);
 let size=0;
 pair(()=>draw(size++));
 function cast(captain,curse,ring){
  // Captain equipment, cursed gear x2, ghost gems x3, Christopher's
  // ring x2 and forge stones x2. A single winning rare needs no tie draw.
  const tail=[captain,...curse,.5,.5,.5,...ring,.90,.90];
  const prefix=size-tail.length;
  let at=0;
  const f=pair(()=>{
   if(at<prefix)return draw(at++);
   assert.ok(tail.length,'unexpected draw');
   return tail.shift();
  });
  assert.equal(tail.length,0);
  assert.ok(f.doubleHit);
  assert.equal(f.boss,firstBoss);
  assert.equal(f.secondFish.boss,!firstBoss);
  const hooks=R.landedFish(f);
  const gear=[f.drop,f.extraDrop,...hooks.flatMap(item=>item.kingdomDrops||[])]
   .filter(id=>id&&R.goods[id].type!=='part');
  assert.equal(gear.length,1);
  for(const item of hooks){
   assert.equal((item.kingdomDrops||[]).includes('forgeStone'),item.boss);
   if(!item.boss)assert.equal(item.gemPouch.gems.length,3);
  }
  R.land(s,f);
  assert.equal(c.bag.forgeStone,1);
  assert.equal(Object.keys(R.gemNames).reduce((n,id)=>n+(c.bag[id]||0),0),3);
  assert.equal(c.bag[gear[0]],1);
  return {gear:gear[0],hooks};
 }
 return {cast,c};
}

test('Lv.100 bonus odds follow the actual hook in a mixed pair, one rare roll at a time',()=>{
 for(const firstBoss of [false,true])for(const [pick,ordinary] of [[.000675,'cursedReel'],[.001125,'cursedRing'],[.00269999,null]]){
  for(const hook of [0,1])for(const curse of [false,true]){
   const rare=[.99,.99],miss=[.99,.99];
   rare[hook]=pick;
   const {cast}=mixedPair(firstBoss);
   const {gear,hooks}=cast(.99,curse?rare:miss,curse?miss:rare);
   const item=hooks[hook],expected=curse?(item.boss?'cursedRod':ordinary):item.boss?'christopherRing':null;
   assert.deepEqual([...(item.kingdomDrops||[])].filter(id=>R.cursedGear.includes(id)||id==='christopherRing'),expected?[expected]:[]);
   assert.equal(gear,expected||(firstBoss?'chefKnife':'a0'));
  }
 }
});

test('a captain exclusive displaces all other equipment on either hook but preserves gems and materials',()=>{
 for(const firstBoss of [false,true]){
  const {cast,c}=mixedPair(firstBoss);
  const {gear}=cast(.001,[0,0],[0,0]);
  assert.equal(gear,'captainHat');
  for(const id of ['a0','chefKnife','cursedRod','christopherRing'])assert.ok(!c.bag[id],id);
 }
});

test('the captain retains the boss bonus on reduced common gear and keeps the pass and discovery caps',()=>{
 const {roll}=expedition();
 for(const pick of [.959999,.96,1-Number.EPSILON]){
  assert.equal(roll(()=>pick,.5,'해적선장').papaPass,true);
 }
 // 0.2% base × 1.25 boss discovery × full retention × 2 global × 2 boss × 1.5 × 0.75.
 for(const [ticket,id] of [[.01125-1e-12,'a0'],[.01125+1e-12,'a1']]){
  const rolls=[.9,.9,.9,ticket];
  assert.equal(roll(()=>rolls.shift()??.9,.5,'해적선장').drop,id);
 }
 for(const bonus of [15,30]){
  const end=.006*15*4;
  assert.equal(R.rollCaptainGear(bonus,()=>end-1e-9),'soulNecklace');
  assert.equal(R.rollCaptainGear(bonus,()=>end),undefined);
 }
});

test('Santa triples each 0.6% captain piece once and leaves the encounter chance unchanged',()=>{
 for(const parts of [[],['santaShirt'],['santaPants'],['santaShirt','santaPants']]){
  const {c,s,roll}=expedition();
  for(const id of parts){c.bag[id]=1;R.command(s,'equip',id)}
  assert.equal(R.bossChance(c,island),.01);
  const rate=.006*(parts.length===2?3:1);
  for(const [i,id] of R.captainGear.entries()){
   for(const delta of [-1e-10,1e-10]){
    const f=roll(()=>(i+1)*rate+delta,.99,'해적선장');
    const drops=[...(f.kingdomDrops||[])].filter(key=>R.captainGear.includes(key));
    const expected=delta<0?id:R.captainGear[i+1];
    assert.deepEqual(drops,expected?[expected]:[]);
   }
  }
 }
});
