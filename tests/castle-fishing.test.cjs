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
test('whale crystals are equally likely at every discovery bonus and guards use separate odds',()=>{
 for(const bonus of [1,15,300]){
  const counts={};
  for(let n=0;n<10000;n++){
   const key=RPG.rollCastleDrop({},bonus,()=>n/10000);counts[key]=(counts[key]??0)+1;
  }
  assert.deepEqual(counts,{whiteQuartz:2500,blackQuartz:2500,amethyst:2500,roseQuartz:2500});
  for(const [name,id] of [['라울','raulRing'],['뮤즈','museNecklace']]){
   const n=Math.min(15,bonus)*.006;
   const draws=[n-1e-8,0]; // Roll the item and its counter stat separately.
   assert.equal(RPG.rollCastleDrop({boss:true,name},bonus,()=>draws.shift()),id+'_5');
   assert.equal(draws.length,0);
   assert.equal(RPG.rollCastleDrop({boss:true,name},bonus,()=>n),null);
  }
 }
});
test('each whale saves two independent crystals with a 50% chance of a third',()=>{
 let total=0;
 setup().fish(()=>{total++;return .9});
 const types=['whiteQuartz','blackQuartz','amethyst','roseQuartz'];
 for(const i of types.keys()){
  for(const [extra,count] of [[.5-1e-10,3],[.5,2]]){
   const {s,c,fish}=setup();
   // The control whale rolls two crystals, then curse, ring and forge stone.
   const prefix=total-6;
   // Sample the lower edge of every colour interval in every slot.
   const indices=[i,(i+1)%4,(i+2)%4].slice(0,count);
   const [pick,...more]=indices.map(n=>n/4);
   const tail=[pick,extra,...more,.99,.99,.99];
   let index=0;
   const f=fish(()=>index++<prefix?.9:tail.shift());
   assert.equal(tail.length,0);
   const expected=indices.map(n=>types[n]);
   assert.deepEqual([...f.kingdomDrops],expected);
   RPG.land(s,JSON.parse(JSON.stringify(f)));
   for(const key of new Set(expected))assert.equal(c.bag[key],expected.filter(item=>item===key).length);
  }
 }
});
test('double whales can give six crystals, guard pairs never mix with whales and grant one exclusive at most',()=>{
 const {s,c,fish}=setup();c.jig='lureJig';
 const f=fish(()=>0);
 assert.equal(f.doubleHit,true);
 for(const item of RPG.landedFish(f))assert.ok(!item.boss&&item.kingdomDrops.filter(id=>id==='whiteQuartz').length===3);
 RPG.land(s,f);assert.equal(c.bag.whiteQuartz,6);assert.ok(!s.crystalCastleUnlocked);
 for(const position of [0,.999]){
  const rolls=[0,.55,position];const g=fish(()=>rolls.shift()??.00001);
  assert.equal(g.name,position===0?'뮤즈':'라울');
  assert.notEqual(g.name,g.secondFish.name);
  for(const item of RPG.landedFish(g))assert.ok(item.boss&&item.mega&&item.counterChance===.5);
  const prev=c.bag.raulRing_5??0;
  assert.throws(()=>RPG.land(s,{...g,doubleHit:false}),/문지기/);
  assert.equal(c.bag.raulRing_5??0,prev);
  RPG.land(s,g);assert.equal(s.crystalCastleUnlocked,true);
  assert.equal(c.bag.raulRing_5,prev+1);assert.equal(c.bag.museNecklace_5,undefined);
 }
});
test('shared server rules and catalog include the client code and quest flag',()=>{
 const server=read('supabase/functions/baba-game-rpg/index.ts');
 for(const f of ['rpg/castle/species.js','rpg/model.js','rpg/auction-catalog.js'])assert.ok(server.includes(read(f).trim()),f);
 assert.ok(server.includes('crystalCastleUnlocked:state.crystalCastleUnlocked===true'));
});

test('one mutually exclusive court draw, exactly 0.6% per piece before discovery, either guard first',()=>{
 for(const first of ['라울','뮤즈'])for(const santa of [false,true]){
  const fresh=()=>{const data=setup();if(santa){data.c.shirt='santaShirt';data.c.pants='santaPants'}return data};
  const rate=.006*(santa?3:1);
  const rewards=['raulRing','museNecklace','queenMirror'];
  for(const [i,kind] of rewards.entries())for(const edge of [i*rate,(i+1)*rate-1e-10]){
   const {s,c,fish}=fresh(),f=fish(()=>edge,first);
   const equipment=[f.drop,f.extraDrop,...RPG.landedFish(f).flatMap(k=>k.kingdomDrops??[])]
    .filter(id=>id&&RPG.goods[id].type!=='part');
   assert.equal(equipment.length,1);
   assert.equal(RPG.goods[equipment[0]].art,kind);
   const before=c.bag[equipment[0]]||0;
   assert.throws(()=>RPG.land(s,{...f,doubleHit:false}),/문지기/);
   assert.equal(c.bag[equipment[0]]||0,before);
   RPG.land(s,f);
   assert.equal(c.bag[equipment[0]],before+1);
  }
  const after=fresh().fish(()=>3*rate,first);
  assert.ok(!RPG.landedFish(after).flatMap(f=>f.kingdomDrops??[]).some(id=>rewards.includes(RPG.goods[id].art)));
 }
});

test('the mirror stores both rolls, enforces level and one slot, and adds a fixed 50% counter guard',()=>{
 const {s,c}=setup(114);
 for(let h=10;h<=30;h++)for(let d=10;d<=30;d++){
  const id='queenMirror_'+h+'_'+d,item=RPG.goods[id];
  assert.equal(item.mirrorHealth,h);assert.equal(item.find,d);
  assert.equal(item.reflectGuard,.5);assert.equal(item.level,115);
  assert.equal(RPG.requestKey(id),'want_queenMirror');
  assert.equal(RPG.marketCategory(id),'acc');
 }
 for(const bad of ['','_09_10','_31_11','_30_31','_10','_10_10_10','_10_2.5']){
  assert.equal(RPG.goods['queenMirror'+bad],undefined);
 }
 const id='queenMirror_10_30',max='forge7_lab_queenMirror_30_10';
 c.bag[id]=c.bag[max]=1;
 assert.throws(()=>RPG.command(s,'equip',id,0));
 c.xp=RPG.xpForLevel(115);
 const hp=RPG.stats(c).maxHealth;
 RPG.command(s,'equip',id,0);
 assert.equal(RPG.stats(c).maxHealth,Math.round(hp*1.1));
 assert.equal(RPG.treasureFactors(c).kingdomFind,1.30);
 assert.equal(RPG.crystalStats(c).reflectGuard,.5);
 assert.throws(()=>RPG.command(s,'equip',max,1),/1개/);
 RPG.command(s,'equip',max,0);
 assert.equal(RPG.stats(c).maxHealth,Math.round(hp*1.54));
 assert.equal(RPG.treasureFactors(c).kingdomFind,1.18);
 assert.equal(RPG.crystalStats(c).reflectGuard,.5);
 c.slots[1]='crystalTiara_15';
 assert.equal(RPG.crystalStats(c).reflectGuard,.65);
 c.xp=RPG.xpForLevel(114);RPG.poolInventory(s);
 assert.equal(c.slots[0],null);
 assert.equal(c.bag[max],1);
});
