'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../rpg',name+'.js'),'utf8');
let now=Date.UTC(2026,0,1);
class Clock extends Date{static now(){return now}}
const {RPG,waters,profiles,DarkTrial,OceanTrial,ContestEngine}=vm.runInNewContext(
 ['model','fish','fish-labels','dark/species','dark/engine','poseidon/species','poseidon/chain',
  'ghost/species','crystal/species','castle/species','glacier/species','kuwa/species','ocean/species',
  'ocean/trial','witch/species','scientist/species','volcano/species','harbor/species','canal/species',
  'nasr/species','souls/species','raid/contest-engine'].map(read).join('\n')+
 '\n;({RPG,waters,profiles,DarkTrial,OceanTrial,ContestEngine})',{Date:Clock});
const sky='lostSouls',home='homecoming';
const fixed=x=>()=>x;
function setup(lv=199,hero='luffy'){
 const s=RPG.fresh();
 RPG.command(s,'create',hero);
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(lv);c.wing='strike';c.nasrQuest='claimed';
 const cast=(loc=sky,draw=.5,boss=null,selected=null,pools=waters)=>
  RPG.roll(s,loc,pools,profiles,typeof draw==='function'?draw:fixed(draw),false,fixed(.5),boss,selected);
 return {s,c,cast};
}
function visit(cast,source,draw=.5){
 const first=[.5,.5];
 return cast(home,()=>first.shift()??draw,null,null,{[source]:waters[source],homecoming:waters.homecoming});
}

test('the 60 winged species require Lv.195, Nasr and wings and are always non-boss Ultra catches',()=>{
 const {s,c,cast}=setup(194);
 assert.throws(()=>cast(),/Lv\.195/);
 c.xp=RPG.xpForLevel(195);c.nasrQuest='pending';
 assert.throws(()=>cast(),/나스르/);
 c.nasrQuest='claimed';delete c.wing;
 assert.throws(()=>cast(),/날개/);
 c.wing='harmony';
 assert.equal(RPG.bossChance(c,sky),0);
 assert.throws(()=>cast(sky,.5,waters[sky][0]),/보스/);
 assert.equal(waters[sky].length,60);
 assert.equal(new Set(waters[sky]).size,60);
 for(const [i,name] of waters[sky].entries()){
  c.condition={rod:100,reel:100};
  const f=cast(sky,(i+.5)/60);
  assert.equal(f.name,name);
  assert.ok(f.ultra&&!f.boss&&!f.champion&&!f.mega&&f.price>0&&f.kg>0);
  assert.equal(RPG.catchXp(f),10);
  RPG.land(s,f);assert.ok(c.seen[sky+'/'+name]);
 }
 c.jig='lureJig';c.condition={rod:100,reel:100};
 for(const grade of [0,.02,.99]){
  const f=RPG.roll(s,sky,waters,profiles,fixed(0),false,fixed(grade));
  assert.ok(f.doubleHit);
  for(const fish of RPG.landedFish(f))assert.ok(fish.ultra&&!fish.boss&&!fish.mega);
 }
});

test('only the first successful personal rosary landing pays, and Michael needs the map and compass',()=>{
 const {s,c,cast}=setup(198);
 c.jig='lureJig';c.wing='wisdom';
 assert.equal(!!cast(sky,.02).angelRosary,false);
 const first=cast(sky,.019999),late=cast(sky,0);
 assert.ok(first.angelRosary&&late.angelRosary&&!c.soulQuest);
 assert.throws(()=>RPG.command(s,'returnRosary'),/묵주/);
 RPG.land(s,first);
 assert.equal(first.kingdomDrops.filter(id=>id==='angelRosary').length,1);
 assert.equal(c.soulQuest,'pending');assert.ok(!c.bag.angelRosary);
 assert.ok(!cast(sky,0).angelRosary);
 c.bag.robinsonMap=1;
 assert.throws(()=>RPG.command(s,'returnRosary'),/나침반/);
 c.bag.robinsonCompass=1;
 assert.throws(()=>RPG.command(s,'returnRosary','nami'),/캐릭터/);
 c.xp=RPG.xpForLevel(199);
 assert.throws(()=>cast(home),/묵주/);
 RPG.command(s,'returnRosary',c.hero);
 assert.ok(RPG.canFinishJourney(c));
 RPG.land(s,late);
 assert.ok(!late.kingdomDrops.includes('angelRosary'));
 assert.equal(c.soulQuest,'claimed');
 assert.throws(()=>RPG.command(s,'returnRosary'),/묵주/);
 c.xp=RPG.xpForLevel(198);
 assert.throws(()=>cast(home),/Lv\.199/);
 c.xp=RPG.xpForLevel(199);
 assert.equal(cast(home).loc,home);
 RPG.command(s,'create','nami');
 assert.ok(!RPG.current(s).soulQuest&&!RPG.current(s).bag.angelRosary);
});

test('each hook rolls one bound piece, only all four change the appearance, and they outperform Captain gear',()=>{
 const {s,c,cast}=setup(195);
 c.jig='lureJig';
 assert.equal(RPG.soulRules.pieceChance,.0015);
 for(const [i,id] of RPG.soulGear.entries()){
  const f=cast(sky,(i+.5)*RPG.soulRules.pieceChance);
  for(const fish of RPG.landedFish(f)){
   assert.deepEqual([...(fish.kingdomDrops||[])].filter(x=>RPG.soulGear.includes(x)),[id]);
  }
  RPG.land(s,f);assert.equal(c.bag[id],2);
  assert.equal(RPG.requestKey(id),null);assert.equal(RPG.grantItemKey(id,1),null);
 }
 assert.ok(!cast(sky,.006).kingdomDrops?.some(id=>RPG.soulGear.includes(id)));
 delete c.wing;c.jig='j0';c.condition={rod:100,reel:100};
 const base=RPG.rodLimit(c),health=RPG.stats(c).maxHealth;
 const captain={...c};
 for(const id of RPG.captainGear)captain[RPG.goods[id].type]=id;
 assert.ok(RPG.captainSet(captain));
 for(const id of RPG.soulGear){
  assert.equal(RPG.soulForm(c),null);
  RPG.command(s,'equip',id);
 }
 for(const hero of Object.keys(RPG.heroes)){
  assert.equal(RPG.soulForm({...c,hero}),['nami','robin'].includes(hero)?'ivory':'guardian');
 }
 assert.equal(RPG.rodLimit(c),base*1.4);
 assert.equal(RPG.stats(c).maxHealth,Math.round(health*1.3));
 assert.ok(RPG.stats(c).wind>RPG.stats(captain).wind);
 assert.ok(RPG.powerHookMax(c).bonus>RPG.powerHookMax(captain).bonus);
 assert.equal(RPG.powerHookMax(c,{ultra:true}).cap,.29);
 assert.equal(RPG.fightStats(c,{}).instantLandChance,.25);
 assert.equal(RPG.fightStats(c,{}).dragDistance,.7);
 assert.equal(RPG.treasureFactors(c).bootFind,2.2);
 c.xp=RPG.xpForLevel(194);RPG.normalizeClothing(c);
 assert.ok(!RPG.soulForm(c));
 assert.throws(()=>RPG.command(s,'equip','soulHat'));
});

test('Homecoming uses each native school, preserves its point journal and settles one trip',()=>{
 const {s,c,cast}=setup();
 c.soulQuest='claimed';
 assert.equal(RPG.bossChance(c,home),.03);
 assert.equal(Object.keys(waters).length,29);
 const schools=Object.keys(waters).filter(key=>!['blackRoad','witchIsland'].includes(key));
 const unique=new Set(schools.flatMap(key=>waters[key]));
 assert.deepEqual(new Set(waters.homecoming),unique);
 assert.equal(waters.homecoming.length,unique.size);
 for(const source of schools){
  c.condition={rod:100,reel:100};
  const f=visit(cast,source);
  assert.equal(f.loc,home);assert.equal(f.homeSource,source);assert.equal(f.witchSource,source);
  assert.ok(!f.boss&&!f.dark&&!f.nextFight&&!f.harbor);
  assert.ok(waters[source].includes(f.name),source);
  const before=c.xp;
  RPG.land(s,JSON.parse(JSON.stringify(f)));
  assert.ok(c.seen[source+'/'+f.name]&&!c.seen[home+'/'+f.name]);
  assert.equal(c.xp-before,RPG.catchXp(f));
 }
 c.jig='lureJig';
 const pair=visit(cast,sky,.00375);
 assert.ok(pair.doubleHit&&pair.ultra&&pair.secondFish.ultra&&!pair.angelRosary);
 RPG.land(s,pair);
 assert.equal(c.bag.soulPants,2);
 assert.ok(c.seen[sky+'/'+pair.secondFish.name]);
 assert.ok(c.bag.moonScale);
 // Opening Ocean pair with a ring draw between ordinary and boss odds.
 const rolls=[.99,.5,.18];
 const ocean=cast(home,()=>rolls.shift()??.0006,null,null,{homecoming:waters.homecoming,oceanLight:waters.oceanLight});
 assert.ok(ocean.doubleHit);
 for(const item of RPG.landedFish(ocean)){
  assert.equal(item.boss,false);
  assert.ok(item.kingdomDrops.includes('oceanCompass')&&!item.kingdomDrops.includes('christopherRing'));
 }
});

test('all native bosses including the guard pair can be drawn naturally and keep their native loot',()=>{
 const {s,c,cast}=setup();
 c.soulQuest='claimed';
 const bosses=RPG.homeBosses();
 assert.deepEqual(new Set(bosses),new Set([...waters.witchIsland,...['scientistIsland','volcanoIsland','knightCanal','nasrSea'].map(k=>waters[k][0])]));
 assert.equal(bosses.length,23);
 for(const [i,name] of bosses.entries()){
  c.condition={rod:100,reel:100};
  const draws=[.029999,(i+.5)/bosses.length];
  const f=cast(home,()=>draws.shift()??.5);
  assert.ok(f.boss&&!f.starSummon);assert.equal(f.name,name);
  assert.ok(waters[f.homeSource].includes(name));
  RPG.land(s,f);assert.ok(c.seen[f.homeSource+'/'+name]);
  if(f.homeSource==='crystalCastle'){
   assert.ok(f.doubleHit&&f.secondFish.boss);
   assert.notEqual(name,f.secondFish.name);
  }
 }
 assert.ok(!c.summonDay&&!s.crystalCastleUnlocked);
 assert.equal(c.bag.serpentLeather,1);assert.equal(c.bag.whiteHorn,1);
 assert.equal(c.bag.machineHeart,1);
 assert.equal(c.bag.obsidian,3);assert.equal(c.bag.ignionScale,1);
 for(const draw of [.239999,.24]){
  c.condition={rod:100,reel:100};
  const f=cast(home,draw,waters.volcanoIsland[0]);
  assert.equal(f.kingdomDrops.filter(id=>id==='smithHammer').length,+(draw<.24));
 }
 for(const [draw,id] of [[.00599999,'captainHat'],[.006,'captainJacket'],[.02399999,'soulNecklace'],[.024,null]]){
  const f=cast(home,draw,waters.ghostIsland[0]);
  assert.equal(f.homeSource,'ghostIsland');
  assert.deepEqual([...(f.kingdomDrops||[])].filter(k=>RPG.captainGear.includes(k)),id?[id]:[]);
 }
 assert.ok(!cast(home,.03).boss);
});

test('the 0.6% exclusive base rate precedes Santa in native waters, Witch Island and Homecoming',()=>{
 // The castle pair shares one draw, regardless of which guard appears first.
 const court=['raulRing','museNecklace','queenMirror'];
 for(const [source,boss,catalog] of [
  ['ghostIsland','해적선장',RPG.captainGear],
  ['crystalGate','유리 고래',RPG.crystalGear],
  ['crystalCastle','라울',court],
  ['crystalCastle','뮤즈',court],
  ['glacierRoad','범고래',['orcaTooth']],
  ['glacierRoad','흰긴수염고래',['whaleWing']]
 ])for(const point of [source,'witchIsland',home])for(const santa of [false,true]){
  const {s,c,cast}=setup();
  c.soulQuest='claimed';s.crystalGateUnlocked=true;
  if(santa)for(const id of ['santaShirt','santaPants']){c.bag[id]=1;RPG.command(s,'equip',id)}
  const rate=.006*(santa?3:1);
  const items=source==='crystalCastle'&&point!==source?court.slice(0,2):catalog;
  for(const [i,id] of items.entries())for(const delta of [-1e-10,1e-10]){
   const f=cast(point,(i+1)*rate+delta,boss);
   const gear=[f.drop,f.extraDrop,...RPG.landedFish(f).flatMap(item=>item.kingdomDrops||[])]
    .filter(key=>key&&RPG.goods[key].type!=='part');
   assert.ok(gear.length<=1,[point,boss,santa,id,delta,gear].join(' '));
   const drops=gear.map(key=>key.split('_')[0]).filter(key=>catalog.includes(key));
   const expected=delta<0?id:items[i+1];
   assert.deepEqual(drops,expected?[expected]:[],[point,boss,santa,id,delta].join(' '));
  }
 }
});

test('full account journal and hero Lv.200 together unlock one independent, reversible master slot',()=>{
 const {s,c}=setup();
 for(const [key,names] of Object.entries(waters))for(const name of names)c.seen[key+'/'+name]=true;
 assert.equal(RPG.isMaster(c),false);
 c.journalComplete=true;assert.equal(RPG.isMaster(c),false);
 delete c.journalComplete;c.xp=RPG.xpForLevel(200);
 assert.ok(RPG.isMaster(c));
 const missing='witchIsland/'+waters.witchIsland[0];
 delete c.seen[missing];c.seen[home+'/'+waters.witchIsland[0]]=true;
 assert.equal(RPG.isMaster(c),false);
 c.seen[missing]=true;c.journalComplete=false;
 assert.equal(RPG.isMaster(c),false);
 assert.throws(()=>RPG.command(s,'equipSeal'),/도감/);
 const base=RPG.rodLimit(c),health=RPG.stats(c).maxHealth,slots=[...c.slots];
 c.seen={};c.journalComplete=true;
 assert.ok(RPG.isMaster(c)&&RPG.hasPolarSeal(c));
 assert.equal(RPG.rodLimit(c),base*1.3);assert.equal(RPG.stats(c).maxHealth,Math.round(health*1.3));
 assert.equal(RPG.powerHookMax(c,{ultra:true}).cap,.28);
 assert.equal(RPG.powerHookMax(c).bonus,100);
 assert.equal(RPG.treasureFactors(c).kingdomFind,2);
 RPG.command(s,'unequipSeal',c.hero);
 assert.ok(RPG.isMaster(c)&&!RPG.hasPolarSeal(c));
 assert.equal(RPG.rodLimit(c),base);
 RPG.command(s,'equipSeal',c.hero);RPG.command(s,'equipSeal',c.hero);
 assert.deepEqual([...c.slots],slots);
 assert.ok(RPG.hasPolarSeal(c)&&!c.bag.polarSeal);
 for(const id of ['angelRosary','polarSeal']){
  assert.equal(RPG.requestKey(id),null);
  assert.equal(RPG.grantItemKey(id),null);
  assert.equal(RPG.soldInShop(RPG.goods[id]),false);
  assert.throws(()=>RPG.command(s,'buy',id));
  assert.throws(()=>RPG.command(s,'sell',id));
 }
});

test('star summons require an equipped seal, consume the day even during Bungman and reset at KST midnight',()=>{
 const {c,s,cast}=setup(200),boss=waters.nasrSea[0];
 c.soulQuest='claimed';
 assert.throws(()=>cast(home,.5,null,boss),/증표/);
 c.journalComplete=true;
 RPG.command(s,'unequipSeal');
 assert.throws(()=>cast(home,.5,null,boss),/증표/);
 RPG.command(s,'equipSeal');
 assert.throws(()=>cast(sky,.5,null,boss),/집으로/);
 assert.throws(()=>cast(home,.5,null,waters[sky][0]),/보스/);
 assert.throws(()=>cast(home,.5,boss,boss));
 assert.ok(!c.summonDay);
 const before=now;
 try{
  while(RPG.bungmanLocation(now)!==home&&now-before<366*86400000)now+=3600000;
  assert.equal(RPG.bungmanLocation(now),home);
  assert.ok(cast(home).bungman);
  const f=cast(home,.5,null,boss);
  assert.ok(f.starSummon&&f.boss&&!f.bungman&&f.zahhak);
  assert.equal(f.name,boss);assert.equal(RPG.canSummon(c),false);
  assert.throws(()=>cast(home,.5,null,boss),/이미/);
  const midnight=Date.parse(c.summonDay+'T00:00:00+09:00')+86400000;
  assert.equal(RPG.canSummon(c,midnight-1),false);
  assert.equal(RPG.canSummon(c,midnight),true);
  now=midnight;
  assert.ok(cast(home,.5,null,boss).starSummon);
 }finally{now=before}
});

test('timed seas and cup matches freeze the seal and clothes without copying journal discoveries',()=>{
 for(const [mode,engine] of [['dark',DarkTrial],['ocean',OceanTrial],['bingo',ContestEngine],['count',ContestEngine]]){
  const {c}=setup(200);
  for(const id of RPG.soulGear)c[RPG.goods[id].type]=id;
  c.journalComplete=true;
  for(const worn of [true,false]){
   c.masterSlot=worn?'polarSeal':'off';
   const config=engine===ContestEngine?engine.make(mode,18,0,c):engine.entry(c,fixed(.375)).dark;
   c.masterSlot=worn?'off':'polarSeal';
   const replay=engine.create(JSON.parse(JSON.stringify(config)));
   const saved=replay.config.angler;
   assert.ok(RPG.soulSet(saved)&&!saved.seen);
   assert.equal(RPG.hasPolarSeal(saved),worn);
   assert.ok(Math.abs(RPG.powerHookMax(saved,{ultra:true}).cap-(worn?.32:.29))<1e-10);
   assert.equal(config.maxChance,RPG.powerHookMax(saved).chance);
   assert.equal(config.limit,RPG.rodLimit(saved));
   assert.equal(config.maxHealth,RPG.stats(saved).maxHealth);
   if(engine!==ContestEngine)assert.equal(config.find,worn?4.4:2.2);
   assert.equal(replay.kit.heal10,20);assert.equal(replay.fight.dragDistance,.7);
  }
 }
});
