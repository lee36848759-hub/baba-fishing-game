'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const page=read('index.html');
const {RPG,kingdomFish}=vm.runInNewContext(read('rpg/model.js')+'\n'+read('rpg/fish.js')+'\n;({RPG,kingdomFish})');
function slice(a,b){
 const from=page.indexOf(a),to=page.indexOf(b,from);
 assert.ok(from>=0&&to>from,a);
 return page.slice(from,to);
}
const logic=[
 slice('function escapeReason(', 'function fishContact('),
 slice('function stunFish(seconds,source){','function drawCriticalStamp('),
 slice('function useSoulDrain(){','function syncFightButtons(){'),
 slice('let criticalReel=null;', 'function sizeLabel('),
 slice('async function cast(){','function poly(')
].join('\n');
function fight({ghost=false,mega=false,boss=false,equipped=true,rolls=[]}={}){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const hero=RPG.current(state);
 hero.xp=RPG.xpForLevel(100);
 if(equipped)hero.slots[0]='soulNecklace';
 const nodes={};
 const $=id=>nodes[id]??={
  hidden:true,disabled:true,textContent:'',style:{},classList:{contains:()=>false},
  flags:new Set(),hasAttribute(key){return this.flags.has(key)},
  toggleAttribute(key,active){if(active)this.flags.add(key);else this.flags.delete(key)}
 };
 const f={name:boss?'해적선장':'유령섬 물고기',loc:'ghostIsland',kg:60,cm:120,boss,ghost,rushPower:ghost?3:1,
  mega,megaPower:5,megaPressure:1,burstDuration:mega?10:2,soulAttempts:equipped?2:undefined};
 const noop=()=>{};
 const v=vm.createContext({
  RPG,kingdomFish,BABA:{hero:()=>hero},$,Math:Object.assign(Object.create(Math),{random:()=>rolls.shift()??.95}),
  document:{body:{setAttribute:noop}},calmMotion:{matches:true},activePlayId:'one',
  phase:'fight',fishingPaused:false,currentLocation:'ghostIsland',time:12,fightAge:4.25,
  assignedCatch:f,fish:{name:f.name,power:3,pattern:{frequency:2.5}},
  playerMaxHealth:180,playerHealth:45,energy:60,fishEndurance:1,dist:180,hookedDistance:220,tension:20,
  holdingReel:false,holdingDrag:false,runningFish:false,reelNext:0,lastReelRecovery:0,fishMotion:0,
  bitePulse:0,splashes:[],stunEnd:0,stunStampUntil:0,holdStunRush:-1,rushIndex:-1,
  megaWarning:'',surgeStrength:0,msgTime:0,zeroLanding:null,zeroTension:null,lighthouseSurgeEnd:null,
  charge:8,powerCooldown:()=>8,powerPressUntil:0,doubleMaxUntil:0,maxHookUntil:0,powerKick:0,bellSignalUntil:0,
  lastPulse:0,peakCleared:false,missSignal:{},fishContact:()=>({x:0,y:0}),
  cameraUpdate:noop,notice:noop,vibrate:noop,tone:noop,splash:noop,fightVibration:noop,showMiss:noop,
  stopKingdomBell:noop,queueCatch:noop,finish:()=>assert.fail('unexpected finish')
 });
 vm.runInContext(logic,v);
 return {v,hero,f,$};
}

test('both mega charges and ordinary ghost rushes triple pull and applied tension, preserving calm phases',()=>{
 for(const [mega,age,running] of [[false,4.25,true],[false,6.5,false],[true,4.25,true],[true,14.2,false],[true,15,true]]){
  for(const hold of ['idle','drag','reel']){
   const samples=[false,true].map(ghost=>{
    const {v}=fight({ghost,mega});
    v.fightAge=age;
    v.holdingDrag=hold==='drag';v.holdingReel=hold==='reel';
    v.update(.05);
    assert.equal(v.runningFish,running);
    return {tension:v.tension-20,pull:v.dist-180+v.lastReelRecovery};
   });
   const [normal,ghost]=samples;
   assert.ok(Math.abs(ghost.pull-normal.pull*(running?3:1))<1e-9);
   assert.ok(Math.abs(ghost.tension-normal.tension*(running&&hold!=='drag'?3:1))<1e-9);
  }
 }
 const {v}=fight({ghost:true});
 v.stunEnd=9;v.update(.05);
 assert.equal(v.dist,180);assert.equal(v.runningFish,false);
});

test('the soul skill transfers equal percentage points, consumes failed attempts and rejects duplicate clicks',()=>{
 const rolls=[.49999,.5,0],{v,f,$}=fight({rolls});
 v.useSoulDrain();
 assert.equal(v.energy,30);
 assert.equal(v.playerHealth,99); // 25% -> 55% of 180.
 assert.equal(f.soulAttempts,1);assert.equal(f.soulBoost,true);
 assert.match($('soulCount').textContent,/500%.*1\/2/);
 v.useSoulDrain();
 assert.equal(rolls.length,2);
 v.fightAge+=1;
 v.useSoulDrain();
 assert.equal(f.soulAttempts,0);assert.equal(f.soulBoost,true);
 assert.equal(v.energy,30);assert.equal(v.playerHealth,99);
 assert.match($('soulResult').textContent,/실패/);
 v.fightAge+=2;v.useSoulDrain();v.syncGhostFight();
 assert.equal(rolls.length,1);
 assert.equal($('soulDrain').disabled,true);assert.equal($('soulResult').hidden,true);
});

test('two successful uses rehalve the remaining gauge, cap healing and apply the MAX bonus once in the real hook',()=>{
 const {v,f,hero}=fight({rolls:[0,0,.95,.51,.2,.9]});
 v.playerHealth=145;
 v.useSoulDrain();
 v.fightAge+=1;v.useSoulDrain();
 assert.equal(v.energy,15);assert.equal(v.playerHealth,180);
 const after=RPG.powerHookMax(hero,f),before=RPG.powerHookMax(hero,{...f,soulBoost:false});
 assert.equal(after.bonus-before.bonus,500);
 v.usePower();
 assert.ok(v.maxHookUntil>v.time);
});

test('the captain arrives during preparation; inaccessible states do not consume the necklace',async()=>{
 const {v,f,$}=fight({boss:true,mega:true});
 delete f.soulAttempts;
 v.phase='bite';await v.cast();
 assert.equal(f.soulAttempts,2);
 v.syncGhostFight();
 assert.equal($('captainArrival').hidden,false);assert.equal($('soulDrain').disabled,true);
 v.useSoulDrain();
 v.fightAge=3;v.syncGhostFight();assert.equal($('captainArrival').hidden,true);
 v.fishingPaused=true;v.useSoulDrain();v.fishingPaused=false;
 v.phase='outcome';v.useSoulDrain();v.phase='fight';
 v.energy=0;v.useSoulDrain();v.energy=100;
 f.divine=true;v.useSoulDrain();f.divine=false;
 v.beginCriticalReel();v.useSoulDrain();v.syncGhostFight();
 assert.equal(f.soulAttempts,2);assert.equal($('soulDrain').hidden,true);
 const unarmed=fight({equipped:false});
 unarmed.v.syncGhostFight();assert.equal(unarmed.$('soulDrain').hidden,true);
});

test('the jacket in the shirt slot can deliver a named MAX critical alongside the captain hat',()=>{
 const {v,f,hero}=fight({rolls:[.95,.999,.199]});
 hero.hat='captainHat';hero.shirt='captainJacket';
 v.usePower();
 assert.equal(f.instantLandSource,'선장의 자켓');assert.equal(v.energy,0);
});
