'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const page=read('index.html');
function part(a,b){
 const i=page.indexOf(a),j=page.indexOf(b,i);
 assert.ok(i>=0&&j>i,a);
 return page.slice(i,j);
}
const game=new vm.Script([
 ...['model','fish','glacier/combat','castle/battle','crystal/combat','ghost/captain','gate/white-horn','boss-skills'].map(file=>read('rpg/'+file+'.js')),
 'Object.assign(globalThis,{RPG,GlacierCombat,CastleBattle,GhostCaptain})',
 part('function hasGlassWhale(', 'function openingGate('),
 part('function controlsLocked(){','function drawCriticalStamp('),
 part('let criticalReel=null;','function sizeLabel('),
 part('function escapeReason(','function fishContact('),
 part('function syncGhostFight(){','function syncFightButtons('),
 part('function lightningFeedback(','function drawSeahorseBolt('),
 part('function isKeeperFight(){','let keeperOptics'),
 part('async function cast(){','function poly(')
].join('\n'));
async function fight(witchSource,name,extra={}){
 const assignedCatch={loc:'witchIsland',witchSource,name,boss:true,kg:30,cm:100,score:100,...extra};
 const speciesData=Object.fromEntries([name,extra.secondFish?.name].map(n=>[n,{power:1,max:100}]));
 const nodes={},idle=()=>{},caption={};
 const v=vm.createContext({
  $:id=>nodes[id]??={hidden:true,style:{},querySelector:()=>caption},caption,assignedCatch,speciesData,
  Math:Object.assign(Object.create(Math),{random:()=>.01}),currentLocation:'witchIsland',phase:'waiting',
  time:5,fightAge:0,msgTime:0,fishingPaused:false,fishMotion:0,splashes:[],holdingReel:false,holdingDrag:false,
  fishPattern:()=>({frequency:2}),fishStyle:idle,getCatchImage:idle,cameraUpdate:idle,fishContact:()=>({x:0,y:0}),
  fightWearNotice:()=>'',fightVibration:idle,tone:idle,notice:idle,vibrate:idle,splash:idle,stopReelSounds:idle,
  powerPressUntil:0,powerKick:0,afterglowCharge:0,afterglowHero:null,resultReason:'',missSignal:{hidden:true},
  BabaArt:{image:idle},CaptainFog:{reset(){v.fog=true}},syncKingdomBell(){v.bell=true},playThunder(){v.thunder=true},
  finish(win){v.phase='outcome';v.won=win}
 });
 game.runInContext(v);
 const s=v.RPG.fresh();v.RPG.command(s,'create','luffy');
 const hero=v.RPG.current(s);
 Object.assign(hero,{xp:v.RPG.xpForLevel(150),rod:'rodS13High',reel:'reelS13High',jig:'j2'});
 v.BABA={hero:()=>hero};
 v.bite();await v.cast();
 assert.equal(v.currentLocation,'witchIsland');
 assert.equal(v.assignedCatch.loc,'witchIsland');
 return v;
}
test('the summoned ice whale retains its freeze clock and boss failure',async()=>{
 const v=await fight('glacierRoad','범고래');
 assert.equal(v.hookedDistance,115);
 assert.equal(v.assignedCatch.healthKit.winter.exposed,true);
 v.fightAge=60;v.update(.05);
 assert.equal(v.assignedCatch.healthKit.winter.loss,.6);
 assert.equal(v.phase,'fight');
 v.fightAge=180;v.update(.05);
 assert.equal(v.won,false);
 assert.equal(v.resultReason,v.GlacierCombat.failure);
});
test('the summoned captain appears on the island and never hangs from the rod',async()=>{
 const v=await fight('ghostIsland','해적선장',{mega:true});
 v.syncGhostFight();
 assert.equal(v.fog,true);
 assert.equal(v.GhostCaptain.onLine(v.assignedCatch),null);
 assert.match(v.caption.textContent,/마녀의 섬/);
});
test('the summoned glass whale can reflect but cannot open the gate',async()=>{
 const v=await fight('crystalGate','유리 고래');
 assert.ok(v.hasGlassWhale(v.assignedCatch,v.assignedCatch.witchSource));
 assert.equal(v.hasGlassWhale(v.assignedCatch),false);
 assert.ok(v.counterSkill('stun',5));
 assert.equal(v.assignedCatch.chaosUntil,5);
});
test('both castle knights fight on one Witch Island ticket',async()=>{
 const v=await fight('crystalCastle','라울',{doubleHit:true,secondFish:{name:'뮤즈',boss:true}});
 assert.equal(v.assignedCatch.knights.stage,1);
 assert.ok(v.counterSkill('stun',5));
 const second=v.CastleBattle.next(v.assignedCatch,v.time,6);
 assert.equal(second.name,'뮤즈');
 assert.equal(second.witchSource,'crystalCastle');
 assert.equal(second.loc,'witchIsland');
 assert.equal(v.CastleBattle.complete(second).loc,'witchIsland');
});
test('the keeper, bell, whale, eel and seahorse trigger their native skills',async()=>{
 const keeper=await fight('lighthouse','등대지기 대왕곰치');
 keeper.fightAge=3;keeper.dist=28;keeper.update(.05);
 assert.ok(keeper.isKeeperFight()&&keeper.runningFish&&keeper.lighthouseSurgeEnd>6);
 const bell=await fight('kingdom','왕좌의 백철갑상어');
 bell.fightAge=3;bell.update(.05);
 assert.ok(bell.bell);
 const gate=await fight('sunkenGate','성문지기 백각일각고래');
 gate.fightAge=9;gate.update(.05);
 assert.ok(gate.runningFish&&gate.fish.impactDamage);
 const eel=await fight('fishing','대왕뱀장어');
 eel.fightAge=4;eel.update(.05);
 assert.equal(eel.fish.eelShock.age,0);
 const horse=await fight('blackSea','검은 해마');
 horse.fightAge=4;horse.update(.05);horse.update(.25);
 assert.ok(horse.thunder);
});
