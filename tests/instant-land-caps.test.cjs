'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','raid/contest-engine'];
const {RPG,DarkTrial,OceanTrial,ContestEngine}=runInNewContext(
 files.map(name=>readFileSync(join(__dirname,'../rpg',name+'.js'),'utf8')).join('\n')+
 '\n;({RPG,DarkTrial,OceanTrial,ContestEngine})');

function angler(wing){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 return Object.assign(RPG.current(state),{xp:RPG.xpForLevel(150),wing,
  rod:'fusionRod_2400_70_150_60_60',reel:'rainbowReel',jig:'scholarJig',shirt:'captainJacket'});
}

test('MAX instant landing uses the highest grade without changing the MAX roll',()=>{
 const normal=angler(null),strike=angler('strike');
 const pair=(a,b)=>({...a,doubleHit:true,secondFish:b});
 for(const [fish,base,boosted] of [
  [{},.70,.85],[{large:true,trophy:true},.70,.85],
  [{champion:true},.60,.75],[{large:true,champion:true},.60,.75],
  [{boss:true},.50,.65],[{boss:true,champion:true},.50,.65],
  [{mega:true},.60,.75],[{boss:true,mega:true,champion:true},.60,.75],
  [{ultra:true},.30,.45],[{boss:true,ultra:true},.30,.45],
  [pair({},{champion:true}),.60,.75],[pair({champion:true},{boss:true}),.50,.65],
  [pair({mega:true},{boss:true}),.60,.75],[pair({boss:true},{ultra:true}),.30,.45]
 ]){
  for(const [hero,cap] of [[normal,base],[strike,boosted]]){
   assert.equal(RPG.instantLandCap(hero,fish),cap,JSON.stringify(fish));
   assert.equal(RPG.fightStats(hero,fish).instantLandChance,cap,JSON.stringify(fish));
  }
  assert.equal(RPG.powerHookMax(normal,fish).chance,RPG.powerHookMax(strike,fish).chance);
 }
});

test('strike doubles the equipment sum before capping, with a separate counter check',()=>{
 const c=Object.assign(angler('strike'),{rod:'deepSeaRod',jig:'j0',shirt:null,slots:['queenMirror_13_27']});
 // 20% rod + 10% reel, with 50% counter guard. Neither the monster's counter
 // chance nor the guard changes the roll that precedes them.
 const boss={loc:'crystalCastle',boss:true};
 assert.equal(RPG.counterChance(boss.loc,true),.50);
 assert.equal(RPG.crystalStats(c).reflectGuard,.50);
 assert.equal(RPG.fightStats(c,boss).instantLandChance,.60);
 assert.equal(RPG.fightStats(c,{...boss,mega:true}).instantLandChance,.75);
 assert.equal(RPG.fightStats(c,{...boss,ultra:true}).instantLandChance,.45);
 c.wing=null;
 assert.equal(RPG.fightStats(c,boss).instantLandChance,.30);
});

// Fixed seeds give an ordinary fish, Ultra, Mega and champion respectively.
for(const [mode,T,seed,base,boosted] of [
 ['dark',DarkTrial,.375,.70,.85],['ocean',OceanTrial,.375,.30,.45],
 ['count',ContestEngine,42,.60,.75],['bingo',ContestEngine,171,.60,.75]
]){
 test(mode+' applies grade caps to new tickets and replays rules 18 with the original caps',()=>{
  for(const wing of [null,'strike']){
   const c=angler(wing);
   const cfg=T.entry?T.entry(c,()=>seed).dark:T.make(mode,seed,0,c);
   assert.equal(cfg.rules,cfg.cupRules?21:T===DarkTrial?23:22);
   const old={...cfg,rules:18};
   if(T===ContestEngine)old.cupRules=5;
   const current=T.create(cfg),legacy=T.create(old);
   assert.deepEqual(current.fish,legacy.fish);
   assert.equal(current.fight.instantLandChance,wing?boosted:base);
   assert.equal(legacy.fight.instantLandChance,wing?1:.85);
   assert.equal(current.seed,legacy.seed);
  }
 });
}

test('Mega bonus scales the sum once before the cap, including bosses and pairs',()=>{
 const c=Object.assign(angler(null),{rod:'deepSeaRod',jig:'j0',shirt:null});
 const chance=f=>RPG.fightStats(c,f).instantLandChance;
 const pair=(a,b)=>({...a,doubleHit:true,secondFish:b});
 const mega={mega:true},ultra={ultra:true};
 for(const f of [mega,{...mega,boss:true},pair(mega,mega),pair({boss:true},mega),pair(mega,{boss:true})]){
  assert.equal(chance(f),.45);
  assert.equal(chance({...f,legacyMegaInstant:true}),.30);
  assert.equal(chance({...f,legacyInstantLand:true}),.30);
 }
 for(const f of [{},{boss:true},{champion:true},pair(mega,ultra),pair(ultra,mega)])assert.equal(chance(f),.30);
 c.rod=null;
 assert.equal(chance(mega),.15);
 c.wing='strike';
 assert.equal(chance(mega),.30);
 assert.equal(chance({...mega,legacyMegaInstant:true}),.20);
 c.reel=null;
 assert.equal(chance(mega),0);
});

test('issued rule 20 games preserve Mega caps in all timed modes without shifting random draws',()=>{
 for(const [mode,T] of [['dark',DarkTrial],['ocean',OceanTrial],['count',ContestEngine],['bingo',ContestEngine]]){
  for(const wing of [null,'strike']){
   const c=angler(wing),cfg=T.entry?T.entry(c,()=>.375).dark:T.make(mode,42,0,c);
   let fresh,old;
   for(let seed=1;seed<=300;seed++){
    const candidate=T.entry?{...cfg,seed}:T.make(mode,seed,0,c);
    fresh=T.create(candidate);
    if(!fresh.fish.mega)continue;
    old=T.create({...candidate,rules:20,...(T===ContestEngine?{cupRules:7}:{})});break;
   }
   assert.ok(old,mode);
   assert.deepEqual(fresh.fish,old.fish);
   assert.equal(fresh.seed,old.seed);
   assert.equal(fresh.fight.instantLandChance,wing?.75:.60,mode);
   assert.equal(old.fight.instantLandChance,wing?.55:.40,mode);
  }
 }
});
