'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','ghost/species','crystal/species','castle/species','glacier/species','witch/species'];
const {RPG,waters,profiles}=runInNewContext(files.map(path=>
 readFileSync(join(__dirname,'../rpg',path+'.js'),'utf8')).join('\n')+'\n;({RPG,waters,profiles})');
const loc='witchIsland',pool=waters[loc];
const fixed=value=>()=>value;
function setup(level=150){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 const cast=(boss,rand=fixed(.5),grade=fixed(.5),point=loc)=>RPG.roll(state,point,waters,profiles,rand,false,grade,boss);
 return {state,c,cast};
}

test('Lv.150 orb draws all 19 original bosses uniformly and rejects ordinary fish before charging wear',()=>{
 const early=setup(149);
 assert.throws(()=>early.cast(),/150/);
 const {cast,c}=setup();
 const condition=JSON.stringify(c.condition);
 assert.throws(()=>cast('우럭'),/보스/);
 assert.equal(JSON.stringify(c.condition),condition);
 const sources=RPG.witchBossSources(waters);
 assert.equal(pool.length,19);
 assert.equal(new Set(pool).size,19);
 c.jig='lureJig';
 c.slots[0]='kuwaTreasure';
 c.slots[1]='a3';
 for(const [i,name] of pool.entries()){
  c.seen[loc+'/'+name]=true;
  const source=sources[name];
  assert.ok(![loc,'blackRoad'].includes(source));
  assert.ok(waters[source].slice(0,['scylla','crystalCastle','glacierRoad'].includes(source)?2:1).includes(name));
  let first=true;
  const f=cast(null,()=>first?(first=false,(i+.5)/19):0);
  assert.deepEqual([f.loc,f.name,f.witchSource,f.boss],[loc,name,source,true]);
  assert.equal(f.doubleHit,source==='crystalCastle');
  assert.ok(!f.nextFight);
 }
});

test('orb bosses use the island counter but retain native size, rush and fixed or random grades',()=>{
 const {cast,state}=setup();
 state.crystalGateUnlocked=true;
 for(const name of pool){
  const f=cast(name),native=cast(name,undefined,undefined,f.witchSource);
  assert.equal(f.counterChance,.50,name);
  assert.equal(native.counterChance,['crystalGate','crystalCastle','glacierRoad'].includes(f.witchSource)?.50:undefined,name);
  for(const key of ['kg','cm','champion','mega','ultra','burstDuration','rushPower','glacierPeak','coinBag']){
   assert.equal(f[key],native[key],name+' '+key);
  }
  if(f.witchSource==='glacierRoad'){
   const age=3+RPG.megaRush(f,3).secondEnd+4;
   assert.equal(RPG.megaRush(f,age).rushNumber,0);
  }
 }
 const knight=setup();
 Object.assign(knight.c,{rod:'blackKnightRod',reel:'blackKnightReel'});
 const horse=knight.cast('검은 해마');
 const normal=RPG.fightStats(knight.c,{...horse,witchSource:null}).hookMax;
 assert.ok(Math.abs(RPG.fightStats(knight.c,horse).hookMax-1.3*normal)<1e-9);
});

test('essence follows the highest grade and the guaranteed clothing fragment settles only on landing',()=>{
 for(const [grade,draw,essence] of [[.025,.60,1],[.025,.10,2],[.019999,.60,3],[.02,.599999,5],[.024999,.999999,5]]){
  const {state,c,cast}=setup();
  const f=cast('대왕뱀장어',fixed(draw),fixed(grade));
  assert.equal(RPG.witchFragmentChance,1);
  assert.deepEqual([f.witchEssence,f.witchFragment],[essence,1]);
  assert.equal(c.bag.soulEssence||0,0);
  assert.equal(c.bag.witchFragment||0,0);
  RPG.land(state,JSON.parse(JSON.stringify(f)));
  assert.deepEqual([c.bag.soulEssence,c.bag.witchFragment||0],[essence,1]);
 }
});

test('both guards are mandatory but award a single set of materials and no original story unlocks',()=>{
 for(const [first,second] of [['라울','뮤즈'],['뮤즈','라울']]){
  const {state,c,cast}=setup();
  const f=cast(first,fixed(.25));
  assert.equal(f.secondFish.name,second);
  assert.ok(f.mega&&f.secondFish.mega);
  assert.throws(()=>RPG.land(state,{...f,doubleHit:false,secondFish:null}),/문지기/);
  assert.equal(c.bag.soulEssence||0,0);
  RPG.land(state,f);
  assert.deepEqual([c.bag.soulEssence,c.bag.witchFragment],[3,1]);
  assert.equal(c.count,2);
  assert.ok(!state.crystalCastleUnlocked);
  for(const name of ['몽환섬지기','유리 고래','심연의 장갑상어'])RPG.land(state,cast(name));
  assert.ok(!state.crystalGateUnlocked&&!state.blackRoadUnlocked&&!RPG.hasDreamKeeperEntry(state));
  assert.ok(c.fish.at(-1).metal);
  for(const name of [first,second,'몽환섬지기','유리 고래','심연의 장갑상어']){
   assert.ok(c.seen[loc+'/'+name]);
   assert.ok(!c.seen[RPG.witchBossSources(waters)[name]+'/'+name]);
  }
 }
});

test('the orb guarantees both Lv.123 whale materials and the Lv.80 horn',()=>{
 for(const [name,id] of [['성문지기 백각일각고래','whiteHorn'],['범고래','whaleLeather'],['흰긴수염고래','whaleBaleen']]){
  for(const draw of [.499999,.5,.999999]){
   const {state,c,cast}=setup();
   const f=cast(name,fixed(draw));
   RPG.land(state,f);
   assert.equal(c.bag[id],1);
   RPG.land(state,cast(name,fixed(.8),undefined,f.witchSource));
   assert.equal(c.bag[id],2);
   assert.equal(c.bag.soulEssence,f.witchEssence);
  }
 }
});

test('orb gear is no longer discarded after its native loot roll',()=>{
 for(const [name,id] of [['스킬라','ruby'],['해적선장',RPG.captainGear[0]],['유리 고래',RPG.rollCrystalGear(1,fixed(0))]]){
  for(const draw of [.499999,.5,.999999]){
   const {state,c,cast}=setup();
   let afterGrade=false;
   const f=cast(name,()=>afterGrade?draw:0,()=>{afterGrade=true;return .5});
   RPG.land(state,f);
   assert.equal(c.bag[id],1,id);
  }
 }
});

test('the orb keeps the 0.8% captain rate and prioritizes the exclusive over a ring',()=>{
 const {cast}=setup();
 for(const point of [loc,'ghostIsland']){
  const rate=.008;
  const drops=draw=>cast('해적선장',fixed(draw),fixed(.5),point).kingdomDrops||[];
  const pieces=draw=>[...drops(draw)].filter(id=>RPG.captainGear.includes(id));
  assert.deepEqual(pieces(rate-1e-9),['captainHat']);
  assert.deepEqual(pieces(rate),['captainJacket']);
  assert.deepEqual(pieces(4*rate),[]);
  assert.ok(!drops(.0036-1e-10).includes('christopherRing'));
  // No captain or curse roll here. Target just the ring before the stone.
  let count=0;cast('해적선장',()=>{count++;return .9},fixed(.5),point);
  for(const delta of [-1e-10,1e-10]){
   let i=0;
   const ticket=cast('해적선장',()=>++i===count-1?.0036+delta:.9,fixed(.5),point);
   assert.equal(!!ticket.kingdomDrops?.includes('christopherRing'),delta<0);
  }
 }
});

test('the orb and native glass whale both give each item a 0.8% base rate',()=>{
 const {cast}=setup();
 for(const point of [loc,'crystalGate']){
  const rate=.008;
  const pieces=draw=>[...(cast('유리 고래',fixed(draw),fixed(.5),point).kingdomDrops||[])]
   .filter(id=>RPG.crystalGear.includes(id.split('_')[0]));
  assert.deepEqual(pieces(rate-1e-9),['crystalTiara_5']);
  assert.deepEqual(pieces(rate),['crystalBrooch']);
  assert.deepEqual(pieces(2*rate),[]);
 }
});
