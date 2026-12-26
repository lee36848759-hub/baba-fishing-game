'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const RPG=runInNewContext(readFileSync(join(__dirname,'../rpg/model.js'),'utf8')+'\n;RPG');
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' ≠ '+expected);
function hero(){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(150);
 return c;
}
const suit={hat:'witchHat',shirt:'witchCloak'};

test('the witch hat scales MAX odds and distance, health and additive counter protection',()=>{
 const c=hero(),hat={...c,hat:suit.hat};
 assert.equal(RPG.stats(hat).maxHealth,Math.round(1.2*RPG.stats(c).maxHealth));
 assert.equal(RPG.crystalStats(hat).reflectGuard,.10);
 assert.equal(RPG.crystalStats({...hat,slots:['crystalTiara_15']}).reflectGuard,.25);
 const other={...hat,slots:['orcaTooth','keeperFang','keeperScale']};
 near(RPG.fightStats(other).keeperMaxRecovery,1.35*1.30*1.20);
 const plain=RPG.fightStats(c),boosted=RPG.fightStats(hat);
 near(boosted.keeperMaxRecovery,1.20);
 for(const key of ['hookMin','hookMax','reel','rushTension','tension','instantLandChance']){
  assert.equal(boosted[key],plain[key],key);
 }
 const combined={...hat,rod:'deepSeaRod',reel:'rainbowReel'};
 assert.equal(RPG.powerHookMax(combined).bonus,100+30+70);
 near(RPG.powerHookMax(combined,{ultra:true}).chance,.075);
});

test('witch cloak improves rod limit and reel recovery only, for every tackle type',()=>{
 for(const [rod,reel] of [[null,null],['electricRod','electricReel'],['staffUpper','staffLower'],
  ['forge7_deepSeaRod','forge7_rainbowReel']]){
  const c={...hero(),rod,reel,slots:['oceanCompass','whaleWing']};
  const cloak={...c,shirt:suit.shirt};
  const plain=RPG.fightStats(c),boosted=RPG.fightStats(cloak);
  near(RPG.rodLimit(cloak),1.25*RPG.rodLimit(c));
  near(boosted.reel,1.15*plain.reel);
  near(RPG.stats(cloak).wind,RPG.stats(c).wind);
  for(const key of ['rushTension','rush','tension','holdTension','keeperMaxRecovery','rushBlockSeconds']){
   assert.equal(boosted[key],plain[key],key);
  }
  near(boosted.rushTension,.64);
  assert.equal(RPG.powerHookCooldown(cloak),RPG.powerHookCooldown(c));
  assert.equal(RPG.powerHookMax(cloak).bonus,RPG.powerHookMax(c).bonus);
 }
});

test('two garments lift the ceiling by 2 percentage points without adding flat MAX chance',()=>{
 const c=hero(),pair={...c,...suit};
 for(const [fish,base,cap] of [[{},.0625,.4],[{boss:true},.05,.35],[{mega:true},.0375,.30],[{ultra:true},.025,.25]]){
  for(const one of [{...c,hat:suit.hat},{...c,shirt:suit.shirt}]){
   assert.equal(RPG.powerHookMax(one,fish).cap,cap);
  }
  const roll=RPG.powerHookMax(pair,fish);
  near(roll.cap,cap+.02);near(roll.chance,base*1.70);
  const withPet={...fish,pet:'kkoko',petLevel:200};
  near(RPG.powerHookMax(pair,withPet).cap,cap+.07);
  const stacked={...pair,slots:['soulNecklace','forge7_orcaTooth','forge7_guardianRing60','forge7_knightBelt9'],
   rod:'forge7_crystalRod_2700_80_180_60_60_15'};
  const maxed=RPG.powerHookMax(stacked,{...withPet,soulBoost:true});
  near(RPG.powerHookMax(stacked,{...withPet,soulBoost:true},17).chance,cap+.07);
  near(RPG.powerHookMax(stacked,withPet).cap,cap+.07);
  near(maxed.chance,.5);
 }
 assert.equal(RPG.powerHookMax(pair,{ultra:true,pet:'kkoko',petLevel:200}).cap,.32);
 assert.equal(RPG.powerHookCooldown(pair),8);
});

test('legacy timed snapshots keep the generic shirt limit and no witch combat effects',()=>{
 const c=hero(),old={...c,...suit,legacyWitch:true};
 assert.ok(RPG.witchSet(old));
 near(RPG.rodLimit(old),1.10*RPG.rodLimit(c));
 assert.deepEqual(RPG.stats(old),RPG.stats(c));
 assert.deepEqual(RPG.fightStats(old),RPG.fightStats(c));
 assert.deepEqual(RPG.crystalStats(old),RPG.crystalStats(c));
 assert.deepEqual(RPG.powerHookMax(old),RPG.powerHookMax(c));
 const active={...c,...suit};
 assert.deepEqual(RPG.powerHookMax(active,{},14),RPG.powerHookMax(c,{},14));
 assert.deepEqual(RPG.powerHookMax(active,{},15),RPG.powerHookMax(active));
});
