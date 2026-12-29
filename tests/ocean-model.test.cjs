'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const loc='oceanLight',id='oceanCompass';
const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','crystal/species','port/sources','port/shops'];
const {RPG,waters,profiles,blackRoadSources,shopSourceCatalog,forgeAccessoryStats}=runInNewContext(files.map(path=>
 readFileSync(join(__dirname,'../rpg',path+'.js'),'utf8')).join('\n')+
 '\n;({RPG,waters,profiles,blackRoadSources,shopSourceCatalog,forgeAccessoryStats})',{fishDisplayName:n=>n});
function setup(level=140){
 const state=RPG.fresh(),cmd=(...args)=>RPG.command(state,...args);
 cmd('create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 const cast=boss=>{
  let draws=0;
  const result=RPG.roll(state,loc,waters,profiles,()=>{draws++;return .5},true,undefined,boss);
  assert.equal(draws,1,'entry draws the replay seed only');
  return result;
 };
 return {state,c,cmd,cast};
}

test('Ocean Light requires level 140, allows no boss and needs no castle clear',()=>{
 const {state,c,cast}=setup(139);
 assert.throws(()=>cast(),/140/);
 c.xp=RPG.xpForLevel(140);
 assert.equal(RPG.crystalGateLock(state,loc),'');
 assert.equal(RPG.bossChance(c,loc),0);
 assert.throws(()=>cast('참다랑어'),/보스/);
 assert.equal(c.condition,undefined);
 assert.equal(cast().loc,loc);
});

test('one timed entry snapshots sale, book and other bonuses before charging trip resources exactly once',()=>{
 const {c,cast}=setup();
 c.jig='kuwaTreasure';c.slots=[null,'kuwaPendant','lab_a6',id];
 c.buffs={luck:2};
 c.condition={rod:45,reel:80};
 c.pets={active:'kkul',owned:{kkul:1},food:0};
 c.meal={id:'herring',left:2};
 const f=cast();
 assert.equal(f.dark.angler.condition.rod,45);
 assert.equal(f.dark.context.meal,'herring');
 assert.equal(f.dark.find,1.2);
 assert.equal(f.luckyBread,true);
 assert.equal(f.dark.largeChance,RPG.encounterBonuses(c,true,true).largeChance);
 assert.equal(f.dark.price,1.2);
 assert.equal(f.book,1.2);
 assert.equal(f.pet,'kkul');
 assert.equal(c.condition.rod,44);
 assert.equal(c.condition.reel,79);
 assert.equal(c.meal.left,1);
 assert.equal(c.buffs.luck,1);
 assert.equal(c.pets.owned.kkul,0);
 assert.equal(c.slots[3],id);
});

test('landing Ocean Light fish credits inventory and leaves grade, book and pet XP for trial settlement',()=>{
 const {state,c}=setup();
 c.book=4;
 c.pets={active:'kkul',owned:{kkul:1},food:0};
 const before=c.xp;
 const fish={hero:c.hero,loc,name:'참다랑어',kg:250,cm:230,price:500,book:1,pet:'kkul',champion:true};
 RPG.land(state,{...fish,ultra:true,kingdomDrops:[id]});
 assert.equal(c.bag[id],1);
 assert.equal(c.fish.length,1);
 assert.equal(c.count,1);
 assert.equal(c.seen[loc+'/'+fish.name],true);
 assert.equal(c.xp,before);
 assert.equal(c.book,4);
 assert.equal(c.pets.xp?.kkul,undefined);
 RPG.land(state,{...fish,loc:'fishing'});
 assert.equal(c.xp-before,3);
 assert.equal(c.book,5);
 assert.equal(c.pets.xp.kkul,3);
});

test('the timed common accessory draw keeps the entire candidate interval and caps discovery at 15x',()=>{
 const draw=(find,...rolls)=>Array.from(RPG.rollOceanLoot({find},()=>rolls.shift()));
 assert.deepEqual(draw(1,.00199,.50),['a0']);
 assert.deepEqual(draw(1,.002-1e-12,.75-Number.EPSILON),['a0']);
 assert.deepEqual(draw(1,.002-1e-12,.75),[]);
 assert.deepEqual(draw(1,.002,0),['a1']);
 assert.deepEqual(draw(1,.0047,0),['worldMap']);
 assert.deepEqual(draw(1,.8,0),[]);
 assert.deepEqual(draw(2,.003,0),['a0']);
 assert.deepEqual(draw(100,.031,0),['a1']);
});

test('the compass follows epic trade, research, forge, grant, level and single-copy rules',()=>{
 const {state,c,cmd}=setup(139),upgraded='forge7_lab_'+id;
 assert.ok(RPG.goods[id].epic&&RPG.newsItem(id));
 assert.equal(RPG.grantItemKey(id,7),'forge7_'+id);
 for(const key of [id,upgraded]){
  c.bag[key]=2;
  assert.equal(RPG.marketCategory(key),'acc');
  assert.equal(RPG.requestKey(key),key);
  assert.ok(RPG.requestStock(state,key).length);
  assert.throws(()=>cmd('equip',key,0),/장착 레벨/);
 }
 c.xp=RPG.xpForLevel(140);
 assert.ok(RPG.labTargets(state).some(row=>row.id===id));
 assert.ok(RPG.forgeTargets(state).some(row=>row.id===id));
 cmd('equip',id,0);
 assert.throws(()=>cmd('equip',id,1),/1개/);
 assert.throws(()=>cmd('equip',upgraded,1),/1개/);
 cmd('equip',upgraded,0);
 c.xp=RPG.xpForLevel(139);
 RPG.poolInventory(state);
 assert.equal(c.slots[0],null);
 assert.equal(c.bag[upgraded],2);
});

test('the compass boosts winding and retrieval and reduces rush tension across tackle and points',()=>{
 const {c}=setup();
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
 for(const [rod,reel] of [[null,null],['electricRod','electricReel'],['staffUpper','staffLower']]){
  Object.assign(c,{rod,reel});
  for(const point of [loc,'fishing','darkSea']){
   const fish={loc:point,kg:180,cm:220};
   const fight=RPG.fightStats(c,fish),stats=RPG.stats(c,fish);
   for(const [key,rate] of [[id,1],['lab_'+id,1.2],['forge7_lab_'+id,1.8]]){
    const equipped={...c,slots:[key]};
    const updated=RPG.fightStats(equipped,fish);
    close(RPG.stats(equipped,fish).wind/stats.wind,1+.25*rate);
    close(updated.reel/fight.reel,1+.20*rate);
    close(updated.rushTension/fight.rushTension,1-.20*rate);
    assert.equal(updated.tension,fight.tension);
    assert.ok(RPG.accessoryEffect(key).includes('릴링 +'+25*rate+'%'));
   }
  }
 }
});

test('shop hints and forge comparisons reflect actual trial loot and upgraded effects',()=>{
 const name='대양을 가르는 빛',key='forge7_lab_'+id;
 const {lookup}=shopSourceCatalog({RPG,waters,blackRoadSources,locationNames:{[loc]:name},gearEffect:id=>RPG.goods[id]?.effect||''});
 assert.equal(lookup(key).source,name);
 assert.match(lookup(key).detail,/90초.*5마리.*Lv\.140/);
 assert.deepEqual(Array.from(forgeAccessoryStats(key),row=>row[1]),['+45%','+36%','−36%']);
 for(const item of ['a0','worldMap','christopherRing','forgeStone','cursedRod'])
  assert.ok(lookup(item).locations.includes(name));
 for(const item of ['ancientrod0','rustReel','eclipseRing'])
  assert.ok(!lookup(item).locations.includes(name));
});
