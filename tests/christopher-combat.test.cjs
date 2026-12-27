'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const {RPG,DarkTrial:T,CrystalCombat}=vm.runInNewContext(
 ['model','fish','dark/species','dark/engine','crystal/combat'].map(id=>read('rpg/'+id+'.js')).join('\n')+'\n;({RPG,DarkTrial,CrystalCombat})');
const html=read('index.html');
const power=new vm.Script(html.slice(html.indexOf('function controlsLocked('),html.indexOf('function drawCriticalStamp('))+
 html.slice(html.indexOf('let criticalReel=null;'),html.indexOf('function sizeLabel('))+'\nusePower()');
function angler(equip=true){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 c.bag.christopherRing=1;
 if(equip)RPG.command(s,'equip','christopherRing',0);
 return c;
}

// Drive the real hook tier, damage, stun and auto-reel logic. At Lv.1 the
// first two random draws determine a hit or miss and the basic 0–15 tier.
function hook(draws,{equip=true,dist=100,mega=false}={}){
 const c=angler(equip);
 const live=vm.createContext({
  RPG,CrystalCombat,castAngler:c,BABA:{hero:()=>c},Math:Object.assign(Object.create(Math),{random:()=>draws.shift()??.99}),
  phase:'fight',fishingPaused:false,charge:10,powerCooldown:()=>8,time:8,fightAge:8,
  assignedCatch:{loc:'fishing',mega},dist,hookedDistance:100,energy:100,fishEndurance:1,
  playerHealth:100,playerMaxHealth:100,stunEnd:0,tension:60,runningFish:true,
  $:()=>({classList:{contains:()=>false}}),fishContact:()=>({x:0,y:0}),
  document:{body:{setAttribute(){},removeAttribute(){}}},missSignal:{},calmMotion:{matches:true},
  stopKingdomBell(){},tone(){},vibrate(){},splash(){},showMiss(){},notice(text){live.message=text},
  activePlayId:'cast',queued:[],queueCatch(id){live.queued.push(id)},finish(won){live.won=won}
 });
 power.runInContext(live);
 return live;
}
test('MAX resolves the ring’s 5% critical roll before stun and awards a single landing',()=>{
 const hit=hook([.99,.99,.05-1e-9,0]);
 assert.deepEqual(hit.queued,['cast']);
 assert.equal(hit.assignedCatch.instantLandSource,'크리스토퍼의 반지');
 assert.equal(hit.energy,0);
 assert.equal(hit.stunEnd,0);
 assert.equal(hit.won,undefined);
 hit.advanceCriticalReel(5.01);
 assert.deepEqual(hit.queued,['cast']);
 assert.equal(hit.won,true);
 assert.equal(hit.dist,0);
});
test('MAX stun rolls separately below 5% and leaves the ordinary 3s stun available on failure',()=>{
 const hit=hook([.99,.99,.05,.05-1e-9]);
 assert.equal(hit.queued.length,0);
 assert.equal(hit.stunEnd-hit.fightAge,5);
 assert.equal(hit.tension,0);
 assert.equal(hit.runningFish,false);
 assert.match(hit.message,/크리스토퍼의 반지/);
 assert.equal(hook([.99,.99,.05,.05,.99]).stunEnd,0);
 const basic=hook([.99,.99,.05,.05,0]);
 assert.equal(basic.stunEnd-basic.fightAge,3);
});
test('misses, tier 14, zero-distance recovery and an unequipped ring cannot trigger its effects',()=>{
 for(const hit of [hook([0,.99,0,0]),hook([.99,14/16,0,0]),hook([.99,.99,0,0],{dist:2}),
   hook([.99,.99,.99,0],{equip:false})]){
  assert.equal(hit.stunEnd,0);
  assert.equal(hit.queued.length,0);
 }
 assert.equal(RPG.fightStats(angler(false)).instantLandChance,0);
});

test('Dark Trial replays the equipped ring from the ticket, including stun expiry and auto-landing',()=>{
 // Two fixed tickets land a MAX at tick 160 with different subsequent rolls.
 function replay(seed,trace,equip=true){
  const c=Object.assign(angler(equip),{xp:RPG.xpForLevel(97),rod:'rodS9High',reel:'reelS9High'});
  const cfg=T.entry(c,()=>seed/2**32).dark;
  c.slots.fill(null);
  return tick=>T.replay(cfg,trace,tick);
 }
 const stunTrace=[[0,1],[22,2],[59,1],[91,2],[128,1],[160,4]];
 const killTrace=[[0,1],[20,2],[61,1],[96,2],[132,1],[160,4]];
 const stunned=replay(1822,stunTrace),critical=replay(29,killTrace);
 assert.equal(stunned(161).hitUntil,160+5*T.rate);
 assert.equal(T.stage(stunned(259)),'stun');
 assert.notEqual(T.stage(stunned(260)),'stun');
 assert.equal(T.stage(critical(161)),'critical');
 assert.equal(critical(260).caught.length,1);
 assert.equal(replay(1822,stunTrace,false)(161).hitUntil,0);
 assert.equal(replay(29,killTrace,false)(161).critical,null);
});

test('Mega MAX lands below the ring’s boosted 7.5% boundary and still misses at the boundary',()=>{
 assert.equal(hook([.99,.99,.074999,.99,.99],{mega:true}).queued.length,1);
 assert.equal(hook([.99,.99,.075,.99,.99],{mega:true}).queued.length,0);
 assert.equal(hook([.99,.99,.074999,.99,.99]).queued.length,0);
});
