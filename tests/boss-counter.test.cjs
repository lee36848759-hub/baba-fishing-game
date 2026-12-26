'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const js=['model','fish','crystal/combat','ghost/species','crystal/species','castle/species','glacier/species','witch/species','scientist/species','volcano/species','harbor/species','harbor/duel'].map(n=>read('rpg/'+n+'.js')).join('\n');
const {RPG,waters,profiles,CrystalCombat,HarborDuel}=vm.runInNewContext(js+';({RPG,waters,profiles,CrystalCombat,HarborDuel})');
function setup(){
 const s=RPG.fresh();RPG.command(s,'create','nami');
 const hero=RPG.current(s);
 hero.xp=RPG.xpForLevel(200);s.crystalGateUnlocked=true;
 const cast=(loc,boss=null)=>RPG.roll(s,loc,waters,profiles,()=>.5,false,()=>.5,boss);
 return {hero,cast};
}
const sequence=(...values)=>()=>{assert.ok(values.length,'unexpected extra roll');return values.shift()};
test('only the encounter point sets the boss threshold, never the player level or summon origin',()=>{
 const {cast,hero}=setup();
 const fight=(f,...draws)=>CrystalCombat.counter(f,hero,sequence(...draws));
 for(const loc of ['fishing','blackSea','blackRoad','poseidonSea','ghostIsland']){
  assert.equal(fight({loc,boss:true}),null);
 }
 for(const [loc,bosses] of Object.entries({
  crystalGate:waters.crystalGate.slice(0,1),crystalCastle:waters.crystalCastle.slice(0,2),
  glacierRoad:waters.glacierRoad.slice(0,2),witchIsland:waters.witchIsland,
  scientistIsland:waters.scientistIsland.slice(0,1),volcanoIsland:waters.volcanoIsland.slice(0,1)
 })){
  assert.ok(bosses.length);
  for(const name of bosses){
   const f=cast(loc,name);
   assert.equal(f.counterChance,.50,name);
   assert.equal(fight(f,.499999),'reflect',name);
   assert.equal(fight(f,.50),null,name);
  }
 }
 assert.equal(fight(cast('ghostIsland',waters.ghostIsland[0])),null);
 assert.equal(fight(cast('witchIsland',waters.ghostIsland[0]),.25),'reflect');
});
test('ordinary fish preserve their previous rules and a double takes one counter roll',()=>{
 const {hero}=setup();
 const fight=(f,...draws)=>CrystalCombat.counter(f,hero,sequence(...draws));
 for(const loc of ['glacierRoad','kuwaIsland','oceanLight','scientistIsland','volcanoIsland','tradeHarbor']){
  assert.equal(fight({loc,boss:false,ultra:true}),null);
 }
 assert.equal(fight({loc:'crystalGate'},.2999),'reflect');
 assert.equal(fight({loc:'crystalGate'},.30),null);
 assert.equal(fight({loc:'crystalCastle'},.4999),'reflect');
 const double={loc:'crystalGate',doubleHit:true,secondFish:{boss:true}};
 assert.equal(fight(double,.49),'reflect');
 assert.equal(fight(double,.5),null);
});
test('only Robinson counters in the harbor and equipment checks its actual chance after reflection',()=>{
 const {hero,cast}=setup(),ticket=cast('tradeHarbor');
 for(let stage=1;stage<=3;stage++)assert.equal(CrystalCombat.counter(HarborDuel.round(ticket,stage),hero,sequence()),null);
 const boss=HarborDuel.round(ticket,4);
 hero.slots[0]='crystalTiara_5';
 assert.equal(CrystalCombat.counter(boss,hero,sequence(.50)),null);
 assert.equal(CrystalCombat.counter(boss,hero,sequence(.499,.0499)),'guard');
 assert.equal(CrystalCombat.counter(boss,hero,sequence(.499,.05)),'reflect');
 assert.equal(HarborDuel.skill(boss,0,hero,sequence(.02,.05)).blocked,false);
 assert.equal(HarborDuel.skill(boss,0,hero,sequence()),null);
});
test('real combat applies reflected stun with drag held and a death reflection ends the fight',()=>{
 const {hero,cast}=setup();
 const html=read('index.html'),source=html.slice(html.indexOf('function controlsLocked(){'),html.indexOf('function drawCriticalStamp('));
 const idle=()=>{};
 const context=vm.createContext({RPG,BABA:{hero:()=>hero},castAngler:hero,assignedCatch:cast('volcanoIsland',waters.volcanoIsland[0]),phase:'fight',
  time:12,fightAge:7,holdingDrag:true,holdingReel:false,missSignal:{},powerPressUntil:0,stunStampUntil:0,maxHookUntil:0,doubleMaxUntil:0,
  Math:Object.assign(Object.create(Math),{random:sequence(.2,.2,.3,.049)}),vibrate:idle,stopReelSounds:idle,
  resultReason:'',finish(won){context.won=won;context.phase='outcome'}});
 vm.runInContext(read('rpg/crystal/combat.js')+'\n'+source,context);
 context.stunFish(5,'test');
 assert.ok(context.controlsLocked());assert.equal(context.holdingDrag,false);
 assert.equal(context.assignedCatch.chaosUntil,12);
 context.fightAge=12;assert.equal(context.controlsLocked(),false);
 assert.ok(context.counterSkill('death'));assert.equal(context.won,false);assert.equal(context.resultReason,CrystalCombat.failure);
 context.phase='fight';hero.slots[0]='crystalTiara_5';
 assert.ok(context.counterSkill('death'));assert.equal(context.phase,'fight');assert.equal(context.assignedCatch.guardedEffect,'death');
});
