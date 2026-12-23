'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const RPG=runInNewContext(read('rpg/model.js')+'\nRPG');
const xp=RPG.xpForLevel;
const v8=lv=>RPG.legacyDisplayXp(xp(lv),8);

test('the two bands meet their rounded budgets with a rising transition from 99 through 105',()=>{
 assert.equal(v8(101),7076);
 assert.equal(v8(200),83650);
 assert.equal(xp(101),Math.round(7076*.85));
 assert.equal(xp(200)-xp(101),Math.round((83650-7076)*.80));
 for(let lv=1;lv<200;lv++){
  const old=v8(lv+1)-v8(lv),cost=xp(lv+1)-xp(lv);
  assert.ok(cost>0&&cost<=old);
  if(lv>=99&&lv<=105)assert.equal(cost,376+(lv-99));
  else assert.ok(Math.abs(cost-old*(lv<=100?.85:.8))<2,'Lv.'+lv);
 }
});

test('v8 keeps active and resting balances, grants the new levels once and preserves the cap',()=>{
 const state=RPG.fresh();
 RPG.command(state,'create','luffy');
 RPG.command(state,'create','nami');
 const {nami,luffy}=state.crew;
 state.xpCurveVersion=8;
 luffy.xp=6620;
 nami.xp=83650+3;
 nami.pets={owned:{tan:2,kkul:0},active:'tan',food:0,xp:{tan:6620,kkul:83653}};
 for(let pass=0;pass<2;pass++){
  RPG.poolInventory(state);
  assert.equal(state.xpCurveVersion,9);
  assert.equal(luffy.xp,6620);
  assert.equal(RPG.level(luffy),102);
  assert.equal(RPG.petLevel(nami,'tan'),102);
  assert.equal(RPG.petProgress(nami,'tan').earned,227);
  assert.equal(RPG.petProgress(nami,'tan').xp,6620);
  assert.equal(nami.xp,83653);
  assert.equal(RPG.level(nami),200);
  assert.equal(RPG.petProgress(nami,'kkul').xp,83653);
  assert.equal(RPG.petLevel(nami,'kkul'),200);
 }
});

test('old and new timed tickets keep the issued level, wing and seal without rewriting profile XP',()=>{
 const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','raid/contest-engine'];
 const {DarkTrial,OceanTrial,ContestEngine}=runInNewContext(
  files.map(id=>read('rpg/'+id+'.js')).join('\n')+'\n;({DarkTrial,OceanTrial,ContestEngine})');
 for(const [mode,engine] of [['dark',DarkTrial],['ocean',OceanTrial],['count',ContestEngine],['bingo',ContestEngine]]){
  for(const lv of [30,97,99,100,101,140,199,200]){
   const state=RPG.fresh();
   RPG.command(state,'create','nami');
   const total=xp(lv)+(lv===200?13:0);
   const hero=Object.assign(RPG.current(state),{xp:total,wing:'harmony',journalComplete:true});
   const config=engine.entry?engine.entry(hero,()=>.5).dark:engine.make(mode,123,0,hero);
   assert.equal(hero.xp,total);
   assert.equal(config.angler.xp,v8(lv)+(lv===200?13:0));
   const current=engine.create(config);
   const old=JSON.parse(JSON.stringify(config));
   delete old.angler.trialXpVersion;
   const replay=engine.create(old);
   assert.equal(old.angler.trialXpVersion,undefined);
   assert.equal(RPG.level(replay.config.angler),lv);
   assert.equal(RPG.activeWing(replay.config.angler),lv>=100?'harmony':null);
   assert.equal(RPG.hasPolarSeal(replay.config.angler),lv===200);
   for(let i=0;i<80;i++){
    engine.step(current,i%10<8?1:2);
    engine.step(replay,i%10<8?1:2);
   }
   assert.equal(replay.distance,current.distance);
   assert.equal(replay.caught.length,current.caught.length);
  }
 }
});
