const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const location='crystalCastle';
const {RPG,waters,profiles,castleWhalePortrait}=vm.runInNewContext(['rpg/model.js','rpg/fish.js','rpg/castle/species.js','rpg/castle/whales.js']
 .map(read).join('\n')+'\n;({RPG,waters,profiles,castleWhalePortrait})');
function setup(lv=111,opened=true){
 const s=RPG.fresh();RPG.command(s,'create','nami');const c=RPG.current(s);
 c.xp=RPG.xpForLevel(lv);s.crystalGateUnlocked=opened;
 return {s,c,fish:(random=()=>.6,force)=>RPG.roll(s,location,waters,profiles,random,false,()=>.5,force)};
}
test('castle point enforces both locks and all 30 whales can be landed before seeing a guard',()=>{
 assert.throws(()=>setup(110).fish(),/111/);
 assert.throws(()=>setup(111,false).fish(),/유리 고래/);
 const names=waters[location];assert.equal(new Set(names).size,32);
 const migration=read('supabase/migrations/20261220002000_crystal_castle.sql');
 const list=[...migration.split('ARRAY[')[1].split('];')[0].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 assert.deepEqual(list,[...names]);
 for(let i=0;i<30;i++){
  let rolls=[(i+.5)/30];const {fish}=setup();
  const f=fish(()=>rolls.shift()??.6);
  assert.equal(f.name,names[i+2]);assert.ok(!f.boss&&f.champion&&f.cm>0&&f.kg>0&&!f.overload);
  assert.equal(f.counterChance,.5);
  assert.equal(fs.readFileSync(path.join(__dirname,'..',castleWhalePortrait(i).split('?')[0])).toString('ascii',8,12),'WEBP');
 }
});
test('whale drop cutoffs and independent per-guard treasure probability use the approved rates',()=>{
 for(const bonus of [1,15,300]){
  const counts={};
  for(let n=0;n<10000;n++){
   const key=RPG.rollCastleDrop({},bonus,()=>n/10000);counts[key]=(counts[key]??0)+1;
  }
  assert.deepEqual(counts,{whiteQuartz:4000,blackQuartz:2000,amethyst:2000,roseQuartz:2000});
  for(const [name,id] of [['라울','raulRing'],['뮤즈','museNecklace']]){
   const n=Math.min(15,bonus)*.008;
   const draws=[n-1e-8,0]; // Roll the item and its counter stat separately.
   assert.equal(RPG.rollCastleDrop({boss:true,name},bonus,()=>draws.shift()),id+'_5');
   assert.equal(draws.length,0);
   assert.equal(RPG.rollCastleDrop({boss:true,name},bonus,()=>n),null);
  }
 }
});
test('double whales give two crystals, guard pairs never mix with whales and both drops settle together',()=>{
 const {s,c,fish}=setup();c.jig='lureJig';
 const f=fish(()=>0);
 assert.equal(f.doubleHit,true);
 for(const item of RPG.landedFish(f))assert.ok(!item.boss&&item.kingdomDrops.includes('whiteQuartz'));
 RPG.land(s,f);assert.equal(c.bag.whiteQuartz,2);assert.ok(!s.crystalCastleUnlocked);
 for(const position of [0,.999]){
  const rolls=[0,.55,position];const g=fish(()=>rolls.shift()??.00001);
  assert.equal(g.name,position===0?'뮤즈':'라울');
  assert.notEqual(g.name,g.secondFish.name);
  for(const item of RPG.landedFish(g))assert.ok(item.boss&&item.mega&&item.counterChance===.5);
  const prev=c.bag.raulRing_5??0;
  assert.throws(()=>RPG.land(s,{...g,doubleHit:false}),/문지기/);
  assert.equal(c.bag.raulRing_5??0,prev);
  RPG.land(s,g);assert.equal(s.crystalCastleUnlocked,true);
  assert.equal(c.bag.raulRing_5,prev+1);assert.equal(c.bag.museNecklace_5,prev+1);
 }
});
test('shared server rules and catalog include the client code and quest flag',()=>{
 const server=read('supabase/functions/baba-game-rpg/index.ts');
 for(const f of ['rpg/castle/species.js','rpg/model.js','rpg/auction-catalog.js'])assert.ok(server.includes(read(f).trim()),f);
 assert.ok(server.includes('crystalCastleUnlocked:state.crystalCastleUnlocked===true'));
});
