const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const waters={dreamIsland:['keeper','fish'],fishing:['boss','fish']};
const profiles={keeper:[120,180,40,120],boss:[120,180,40,120],fish:[100,150,.1,.15]};
const src=['rpg/model.js','rpg/dark/species.js','rpg/dark/engine.js'].map(read).join('\n');
const {RPG,DarkTrial}=vm.runInNewContext(src+'\n;({RPG,DarkTrial})',{waters,profiles});
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-9,`${value} != ${expected}`);
function setup(hp,equipment={}){
 const s=RPG.fresh();
 RPG.command(s,'create','luffy');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(110);
 c.condition={rod:hp,reel:100};
 for(const [slot,id] of Object.entries(equipment)){c.bag[id]=1;c[slot]=id}
 const cast=(loc='fishing')=>s.trips.cast=RPG.roll(s,loc,waters,profiles,()=>.5);
 return {s,c,cast};
}

test('starter rods scale continuously from full at 50 to half at zero, including old saves',()=>{
 const {c}=setup(100);
 const full=RPG.rodLimit(c);
 for(const [hp,rate] of [[100,1],[51,1],[50,1],[49,.99],[25,.75],[1,.51],[0,.5],[-10,.5]]){
  c.condition.rod=hp;
  near(RPG.rodPerformance(c),rate);
  near(RPG.rodLimit(c),full*rate);
 }
 delete c.condition;
 assert.equal(RPG.rodPerformance(c),1);
 assert.equal(RPG.rodLimit(c),full);
});

test('only rod contributions to hook, MAX, instant landing and limit scale after forging',()=>{
 for(const rod of ['deepSeaRod','forge6_deepSeaRod','electricRod']){
  const reel=rod==='electricRod'?'electricReel':'rainbowReel';
  const {c}=setup(100,{rod,reel,jig:'poseidonShard'});
  c.stats[0]=11;
  const fish={champion:true};
  const values=a=>[RPG.stats(a).hook,RPG.powerHookMax(a,fish).bonus,RPG.fightStats(a,fish).instantLandChance];
  const base=values({...c,rod:null}),full=values(c),limit=RPG.rodLimit(c),stats=RPG.stats(c);
  c.condition.rod=25;
  near(RPG.rodLimit(c),limit*.75);
  values(c).forEach((v,i)=>near(v,base[i]+(full[i]-base[i])*.75));
  assert.equal(RPG.stats(c).wind,stats.wind);
  assert.equal(RPG.stats(c).maxHealth,stats.maxHealth);
 }
});

test('zero durability halves cursed rod discovery only, leaving the curse and other gear intact',()=>{
 const {c}=setup(100,{rod:'cursedRod',reel:'cursedReel',jig:'rainbowJig'});
 const health=RPG.stats(c).maxHealth;
 c.condition.rod=0;
 near(RPG.treasureFactors(c).kingdomFind,1.05*1.10);
 assert.equal(RPG.treasureFactors(c).jigFind,1.5);
 assert.equal(RPG.stats(c).maxHealth,health);
});

test('depleted rods and reels block new casts before costs, except for the unlimited staff',()=>{
 for(const equipment of [{},{rod:'deepSeaRod',reel:'rainbowReel'},{rod:'electricRod',reel:'electricReel'}]){
  for(const [rod,reel,label] of [[0,100,'로드'],[1,0,'릴'],[0,0,'로드와 릴'],[-2,1,'로드']]){
   const {s,c,cast}=setup(rod,equipment);
   c.condition.reel=reel;
   const before=JSON.stringify(s);
   assert.match(RPG.fishingLock(c),new RegExp(label+' 내구도가 0'));
   for(const point of ['fishing','dreamIsland','darkSea'])assert.throws(()=>cast(point),/내구도가 0/);
   assert.equal(JSON.stringify(s),before);
  }
 }
 const staff=setup(0,{rod:'forge3_lab_staffUpper',reel:'forge3_staffLower'});
 staff.c.condition.reel=0;
 assert.equal(RPG.rodPerformance(staff.c),1);
 assert.doesNotThrow(()=>staff.cast());
});

test('last durability point permits exactly one new cast until repair',()=>{
 const {s,c,cast}=setup(1);
 const fish=cast();
 assert.equal(fish.castRodCondition,1);
 assert.equal(c.condition.rod,0);
 assert.throws(()=>cast(),/로드 내구도/);
 RPG.land(s,fish);
 const row=RPG.repairRows(s).find(r=>r.id==='starterRod');
 RPG.command(s,'repair',row.id,row.slot);
 assert.equal(cast().castRodCondition,100);
});

test('local casts reject depleted gear before spending stamina or Kuwa jigs and allow receipt retries',()=>{
 const html=read('index.html');
 const handlers=html.slice(html.indexOf('function medals(c){'),html.indexOf('async function request(action,p,remote){'));
 const {runLocalOp,RPG:game}=vm.runInNewContext([
  read('rpg/model.js'),read('rpg/fish.js'),read('rpg/kuwa/species.js'),handlers,'({runLocalOp,RPG})'
 ].join('\n'),{store:'test',day:()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10)});
 for(const location of ['fishing','kuwaIsland']){
  const state=game.fresh();
  game.command(state,'create','nami');
  const hero=game.current(state);
  hero.xp=game.xpForLevel(150);
  hero.condition={rod:1,reel:30};
  hero.bag.kuwaJig=2;
  let saved=JSON.stringify(state);
  const storage={getItem:()=>saved,setItem:(_,v)=>{saved=v}};
  const start=playId=>runLocalOp('start',{location,playId},storage,'test');
  const first=start('last');
  assert.equal(first.catch.castRodCondition,1);
  assert.equal(first.rpg.used,location==='kuwaIsland'?0:1);
  assert.equal(first.stamina,location==='kuwaIsland'?20:19);
  assert.equal(game.current(first.rpg).bag.kuwaJig,location==='kuwaIsland'?1:2);
  const snapshot=saved;
  assert.throws(()=>start('new'),/로드 내구도가 0/);
  assert.equal(saved,snapshot);
  assert.equal(start('last').catch.name,first.catch.name);
  assert.equal(saved,snapshot);
 }
});

test('cast snapshots precede wear, champion damage stops at zero and shorts can recover it',()=>{
 const {s,c,cast}=setup(2,{rod:'deepSeaRod',pants:'brownShorts'});
 const f=cast('dreamIsland');
 assert.ok(f.rodDamage>1);
 assert.equal(c.condition.rod,1);
 RPG.command(s,'fightWear','cast');
 assert.equal(c.condition.rod,0);
 RPG.land(s,f);
 assert.equal(c.condition.rod,1);
 const row=RPG.repairRows(s).find(r=>r.id===c.rod);
 c.coins=row.cost;
 RPG.command(s,'repair',row.id,row.slot);
 assert.equal(RPG.rodPerformance(c),1);
 assert.equal(f.castRodCondition,2);
});

test('delayed champion wear stops at zero on stored rods and unequipped starter rods',()=>{
 for(const starter of [true,false]){
  const {s,c,cast}=setup(2,starter?{}:{rod:'deepSeaRod'});
  cast('dreamIsland');
  if(starter){c.bag.deepSeaRod=1;RPG.command(s,'equip','deepSeaRod')}
  else RPG.command(s,'starter','rod');
  RPG.command(s,'fightWear','cast');
  assert.equal(starter?c.starterCondition.rod:c.wornStock.deepSeaRod[0],0);
  assert.equal(RPG.rodPerformance(c),1);
 }
});

test('Dark Trial freezes pre-cast performance and replays old tickets without condition',()=>{
 const {c,cast}=setup(25,{rod:'deepSeaRod',reel:'rainbowReel'});
 const limit=RPG.rodLimit(c),maxChance=RPG.powerHookMax(c).chance;
 const {dark}=cast('darkSea');
 c.condition.rod=100;
 assert.equal(dark.angler.condition.rod,25);
 assert.equal(dark.limit,limit);
 assert.equal(dark.maxChance,maxChance);
 const legacy=cast('darkSea').dark;
 const expected=DarkTrial.replay(legacy,[],120);
 delete legacy.angler.condition;
 assert.equal(RPG.rodPerformance(legacy.angler),1);
 assert.deepEqual(DarkTrial.replay(legacy,[],120),expected);
});

test('worn rods reduce power hook distance, stun chance and afterglow bonuses without changing duration',()=>{
 const {c}=setup(100,{rod:'forge5_royalrodv2_2100_50_80_40_8'});
 const full=RPG.stats(c).hook,chance=RPG.fightStats(c).rodStunChance;
 assert.ok(chance>0);
 assert.equal(RPG.rodHookRatio(c),1);
 c.condition.rod=0;
 near(RPG.fightStats(c).rodStunChance,chance/2);
 near(RPG.rodHookRatio(c),RPG.stats(c).hook/full);
 assert.equal(RPG.goods[c.rod].stunSeconds,8);
 c.rod='afterglowRod';
 const glow=RPG.rodAfterglow(c);
 near(glow.doubleChance,.25);
 near(glow.chargedRecovery,1.15);
});

test('Dark Trial reports only actual champion wear when the cast used the last point',()=>{
 const {c,s,cast}=setup(1);
 cast('darkSea');
 const result=DarkTrial.settle(s,'cast',[],false,()=>.5);
 assert.ok(result.championWear>0);
 assert.equal(result.rodWear,0);
 assert.equal(c.condition.reel,99-result.championWear);
 assert.equal(c.condition.rod,0);
});
