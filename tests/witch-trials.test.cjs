'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','raid/contest-engine'];
const {RPG,DarkTrial,OceanTrial,ContestEngine}=runInNewContext(
 files.map(name=>readFileSync(join(__dirname,'../rpg',name+'.js'),'utf8')).join('\n')+
 '\n;({RPG,DarkTrial,OceanTrial,ContestEngine})');

const set={hat:'witchHat',shirt:'witchCloak'};
const electric={rod:'electricRod',reel:'electricReel'};
function ticket(mode,gear={}){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=Object.assign(RPG.current(state),{xp:RPG.xpForLevel(150),stats:[52,58,0,39],
  rod:'deepSeaRod',reel:'rainbowReel',jig:'j0',...set,...gear});
 const T=mode==='ocean'?OceanTrial:mode==='dark'?DarkTrial:ContestEngine;
 const config=T===ContestEngine?T.make(mode,42,1,c):T.entry(c,()=>.25).dark;
 return {T,config};
}
function clearTurn(g){
 g.fight.reelMiss=0;
 g.overload=g.needsDrag=g.reelMiss=false;
}

test('a witch pair triggers only above 100%, once per fish before the electric reel, in every timed course',()=>{
 for(const mode of ['dark','ocean','count','bingo']){
  const {T,config}=ticket(mode,electric),g=T.create(config);
  assert.equal(config.rules,config.cupRules?21:T===DarkTrial?23:22);
  clearTurn(g);
  const justBelow=100-5.3*g.fight.tension/T.rate;
  g.tension=justBelow;
  T.step(g,1);
  assert.equal(g.tension,100);assert.equal(g.rewindUsed,false);assert.equal(g.reset,false);
  T.step(g,1);
  assert.equal(g.flash.key,'rewind');assert.equal(g.tension,30);assert.equal(g.rewindUsed,true);
  assert.equal(g.reset,false);assert.equal(g.hitUntil,0);
  g.tension=justBelow;
  T.step(g,1);
  assert.equal(g.tension,100);assert.equal(g.reset,false);
  T.step(g,1);
  assert.equal(g.flash.key,'electric');assert.equal(g.tension,0);assert.equal(g.reset,true);
  g.tension=100;
  T.step(g,1);
  assert.equal(g.missed,1);assert.equal(T.stage(g),'next');
  while(g.wait)T.step(g,0);
  assert.equal(g.wave,2);assert.equal(g.rewindUsed,false);assert.equal(g.rewindUntil,0);
  assert.equal(g.reset,false);
 }
});

test('rewind freezes the fish for exactly 40 following ticks with ordinary reel speed, drag and no stun',()=>{
 const {T,config}=ticket('ocean'),g=T.create(config);
 clearTurn(g);
 g.t=g.rush;g.until=g.t+60;g.tension=99.99;
 T.step(g,0);
 assert.equal(g.tension,30);assert.equal(g.rewindUntil,g.t+2*T.rate);
 const still=g.distance,energy=g.energy;
 for(let n=0;n<40;n++){
  assert.equal(T.stage(g),'reel');assert.equal(g.hitUntil,0);
  T.step(g,0);
  assert.equal(g.distance,still);assert.equal(g.energy,energy);assert.equal(g.tension,30);
 }
 assert.equal(T.stage(g),'rush');
 T.step(g,0);assert.ok(g.distance>still);assert.ok(g.tension>30);
 const reel=T.create(config);
 clearTurn(reel);
 reel.tension=100;T.step(reel,1);
 const before=reel.distance;
 T.step(reel,1);
 assert.ok(Math.abs(before-reel.distance-reel.speed/T.rate)<1e-9);
 assert.ok(reel.tension>30);
 T.step(reel,2);assert.ok(reel.tension<30);
});

test('one witch item grants no rewind and paired targets share one charge even when landed early',()=>{
 for(const gear of [{shirt:null},{hat:null}]){
  const {T,config}=ticket('dark',gear),g=T.create(config);
  clearTurn(g);g.tension=100;T.step(g,1);
  assert.equal(g.missed,1);assert.equal(g.rewindUsed,false);
 }
 const {T,config}=ticket('dark'),g=T.create(config);
 clearTurn(g);
 g.fish.secondFish={...g.fish};g.fish.doubleHit=true;
 g.tension=100;T.step(g,1);assert.equal(g.tension,30);
 g.distance=.001;T.step(g,1);assert.equal(g.caught.length,2);
 while(g.wait)T.step(g,0);
 assert.equal(g.rewindUsed,false);assert.equal(g.rewindUntil,0);
});

test('rule 14 replays keep cosmetic witch clothing and original combat stats without changing the ticket',()=>{
 for(const mode of ['dark','ocean','count','bingo']){
  const {T,config}=ticket(mode,{hat:null,shirt:null});
  config.rules=14;
  const plain=T.create(structuredClone(config));
  Object.assign(config.angler,set);
  const snapshot=structuredClone(config);
  const g=T.create(config);
  assert.equal(g.config.angler.legacyWitch,true);
  assert.equal(g.config.angler.hat,'witchHat');
  assert.equal(g.fight.reel,plain.fight.reel);
  assert.equal(g.fight.keeperMaxRecovery,plain.fight.keeperMaxRecovery);
  assert.equal(g.speed,plain.speed);
  assert.equal(RPG.rodLimit(g.config.angler),RPG.rodLimit(plain.config.angler)*1.1);
  assert.deepEqual(structuredClone(config),snapshot);
  clearTurn(g);g.tension=100;T.step(g,1);assert.equal(g.missed,1);
 }
});

test('fixed-step replay consumes no new controls or random draws for a rewind',()=>{
 for(const mode of ['dark','ocean']){
  const {T,config}=ticket(mode),g=T.create(config);
  while(g.t<T.ticks&&!g.rewindUsed)T.step(g,0);
  assert.equal(g.rewindUsed,true);
  assert.equal(g.tension,30);
  const until=g.rewindUntil;
  while(g.t<until)T.step(g,0);
  const replayed=T.replay(structuredClone(config),[],until);
  assert.deepEqual(structuredClone(g),structuredClone(replayed));
 }
});
