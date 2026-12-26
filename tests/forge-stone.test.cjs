'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=p=>require('node:fs').readFileSync(__dirname+'/../'+p,'utf8');
const {RPG,waters,profiles,PoseidonChain}=vm.runInNewContext(
 ['model','fish','dark/species','dark/engine','poseidon/species','poseidon/chain'].map(p=>read('rpg/'+p+'.js')).join('\n')+';({RPG,waters,profiles,PoseidonChain})');
const previousRates={kingdom:.588,lighthouse:.588,sunkenGate:.70416,dreamIsland:1,blackSea:.70416,descendantsSea:.94572};
const stones=f=>(f.kingdomDrops||[]).filter(k=>k==='forgeStone').length;
function cast(loc,finish=[],jig='j0',opening=0){
 const s=RPG.fresh();RPG.command(s,'create','nami');const c=RPG.current(s);
 if(loc!=='fishing')c.xp=RPG.xpForLevel(100);
 c.jig=jig;s.blackRoadUnlocked=true;
 let draws=0;
 const roll=rand=>RPG.roll(s,loc,waters,profiles,rand,false,()=>.999);
 const preview=roll(()=>{draws++;return opening});
 const table=Array(draws-finish.length).fill(opening).concat(finish);
 const f=roll(()=>table.shift());
 assert.equal(table.length,0);assert.equal(f.name,preview.name);
 assert.equal(c.bag.forgeStone,undefined);
 return {s,c,f};
}
test('forge stone rates rise 50% once from the pre-update rates and cap at 100%',()=>{
 for(const loc of Object.keys(waters)){
  if(loc==='blackRoad')continue;
  const threshold=Math.min(1,(previousRates[loc]??.588)*1.5);
  assert.equal(RPG.forgeStoneChance(loc),threshold,loc);
  if(loc==='darkSea')continue;
  for(const n of threshold===1?[1]:[0,1]){
   const {f,c,s}=cast(loc,Array(loc==='poseidonSea'?3:1).fill(threshold-n*1e-9),'j0',.02);
   assert.equal(f.boss,false,loc);
   assert.equal(stones(f),n,loc);
   if(loc==='fishing')assert.equal(RPG.level(c),1);
   RPG.land(s,structuredClone(f));assert.equal(c.bag.forgeStone??0,n,loc);
  }
 }
});
test('boss scaling still guarantees exactly one stone per hook',()=>{
 for(const loc of ['fishing','rocks','deep','windmill','mystery','scylla','egghead','kingdom','lighthouse','sunkenGate','dreamIsland','blackSea']){
  const {s,c,f}=cast(loc,[1-Number.EPSILON,1-Number.EPSILON],'lureJig');
  assert.ok(f.doubleHit&&f.boss&&f.secondFish.boss,loc);
  assert.equal(stones(f),1,loc);assert.equal(stones(f.secondFish),1,loc);
  RPG.land(s,f);assert.equal(c.bag.forgeStone,2,loc);
 }
});
test('a stone can drop on either or both fish without replacing either three-gem reward',()=>{
 for(const values of [[0,.99],[.99,0],[0,0],[.99,.99]]){
  const {s,c,f}=cast('kingdom',values,'lureJig',.02);
  assert.equal(f.doubleHit,true);
  assert.ok(!f.boss&&!f.secondFish.boss);
  const pair=[f,f.secondFish];
  for(let i=0;i<2;i++)assert.equal(stones(pair[i]),Number(values[i]===0));
  RPG.land(s,f);
  assert.equal(c.bag.forgeStone??0,values.filter(x=>!x).length);
  assert.equal(c.bag.diamondGem,6);
 }
 assert.equal(RPG.newsItem('forgeStone'),false);
});
test('crossing and temple only credit completed stages, never the next fish',()=>{
 const road=cast('blackRoad',[0,0]);
 assert.equal(stones(road.f),1);assert.equal(stones(road.f.nextFight),1);
 RPG.land(road.s,road.f);assert.equal(road.c.bag.forgeStone,1);
 const {s,f,c}=cast('poseidonSea',[0,.99,0]);s.trips.t1=f;
 for(const i of [1,2,3]){
  PoseidonChain.land(s,'t'+i,()=> 't'+(i+1));assert.equal(c.bag.forgeStone,i===3?2:1);
  assert.throws(()=>PoseidonChain.land(s,'t'+i,()=>''),/INVALID_OR_EXPIRED_PLAY/);
 }
});
