'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),{runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const scripts=['model','fish','canal/species','harbor/duel','dark/species','dark/engine','ocean/species','ocean/trial'];
const {RPG,waters,profiles,HarborDuel,DarkTrial,OceanTrial}=runInNewContext(
 scripts.map(name=>read('rpg/'+name+'.js')).join('\n')+';({RPG,waters,profiles,HarborDuel,DarkTrial,OceanTrial})');
const html=read('index.html'),loc='knightCanal',boss='거대 바다뱀';
function part(start,end){
 const i=html.indexOf(start),j=html.indexOf(end,i);
 assert.ok(i>=0&&j>i,start);return html.slice(i,j);
}
const fixed=n=>()=>n;
function fixture(){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);c.xp=RPG.xpForLevel(188);
 const cast=(roll=.5,grade=.5,forced=null)=>RPG.roll(s,loc,waters,profiles,fixed(roll),false,fixed(grade),forced);
 return {s,c,cast};
}
const item=kind=>RPG.rollCanalItem(kind,fixed(.5));
function near(value,want){assert.ok(Math.abs(value-want)<1e-8,value+' ≠ '+want)}

test('Lv.188 canal opens without harbor prerequisites, with 30 Mega+ species and a 3% solo boss',()=>{
 const {c,cast}=fixture();
 assert.equal(waters[loc][0],boss);
 assert.equal(new Set(waters[loc]).size,31);
 c.xp--;assert.throws(()=>cast(.5,.5,boss),/188/);c.xp++;
 assert.equal(RPG.bossChance(c,loc),.03);
 assert.throws(()=>cast(.5,.5,waters[loc][1]),/쉼터/);
 assert.equal(cast(.03).boss,false);
 assert.equal(cast(.02999).name,boss);
 assert.ok(cast(.5,.5).mega);
 assert.ok(cast(.5,.022).ultra);
 c.slots[0]='kuwaTreasure';
 const pair=cast(.1);
 assert.ok(pair.doubleHit&&pair.mega&&pair.secondFish.mega&&!pair.secondFish.boss);
 const f=cast(.1,0,boss);
 assert.ok(f.serpent&&f.ultra&&!f.mega&&!f.doubleHit&&!f.overload&&!f.needsDrag);
 assert.equal(f.counterChance,.5);
 const captain=HarborDuel.round(f,4);
 near(f.rushPower,1.1*captain.rushPower);
 near(f.megaPower,5.8*1.35+.95*RPG.fightStats(c,captain).load);
 near(f.endurance,1.2*(captain.endurance??1));
 for(const [age,active] of [[3.99,false],[4,true],[17.99,true],[18,false],[18.71,true],[25.69,true],[25.71,false]])
  assert.equal(RPG.megaRush(f,age).inRush,active);
});

// Run the live combat functions with a controlled clock and draws, without
// booting account, network, animation or audio services.
function battle(gear={},rolls=[]){
 const {c,cast}=fixture(),f=cast(.5,.5,boss);
 Object.assign(c,gear);
 f.healthKit=RPG.healthEquipment(c);
 const ctx={RPG,HarborDuel,assignedCatch:f,castAngler:c,phase:'fight',fightAge:4,time:5,
  Math:Object.assign(Object.create(Math),{random(){assert.ok(rolls.length,'unexpected random draw');return rolls.shift()}}),
  holdingReel:false,holdingDrag:false,fightInput:new Set(),tone(){},vibrate(){},stopReelSounds(){},
  resultReason:'',finish(win){assert.equal(win,false);ctx.lost=true},notice(msg){ctx.msg=msg},
  BABA:{hero:()=>c},playerMaxHealth:100,playerHealth:100,energy:100,fishEndurance:f.endurance,
  charge:1,powerCooldown:()=>1,fishingPaused:false,criticalReel:null,hookedDistance:185,dist:185,
  $:()=>({classList:{contains:()=>false}}),anglerStrength:()=>1,fishContact:()=>({x:0,y:0}),splash(){}};
 runInNewContext(part('function controlsLocked()','function stunFish(')+
  part('function usePower()','function tickHealthGear('),ctx);
 ctx.attack=n=>ctx.serpentAttack(f,n);
 return ctx;
}
test('each charge rolls once for 6% death, 15% coil and 79% plain rush, with no natural stun',()=>{
 const totals={death:0,coil:0,plain:0};
 const a=battle({},Array.from({length:100},(_,n)=>n/100));
 for(let i=0;i<100;i++){
  a.fightAge=4+i*20;a.lost=false;
  a.holdingDrag=true;a.fightInput.add('drag');
  a.attack(i);a.attack(i);
  assert.equal(a.controlsLocked(),false);
  assert.equal(a.holdingDrag,!a.lost);
  assert.equal(a.fightInput.has('drag'),!a.lost);
  const result=a.lost?'death':a.assignedCatch.coilUntil>a.fightAge?'coil':'plain';
  assert.equal(result,i<6?'death':i<21?'coil':'plain');
  totals[result]++;
 }
 assert.deepEqual(totals,{death:6,coil:15,plain:79});
 const guarded=battle({hat:item('overlordHelm')},[.059,0]);
 guarded.holdingDrag=true;guarded.attack(0);
 assert.equal(guarded.assignedCatch.guardedEffect,'serpentDeath');
 assert.ok(guarded.holdingDrag&&!guarded.lost&&!guarded.controlsLocked());
});

test('drag works before, during and across both charges, including a reel handoff',()=>{
 const a=battle({},[.18,.25]),nodes={};
 function target(){
  const classes=new Set(),events={};
  return {disabled:false,hidden:true,classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),
    toggle:(k,on)=>on?classes.add(k):classes.delete(k)},addEventListener:(name,fn)=>events[name]=fn,
   send:(name,id)=>events[name]({button:0,pointerType:'touch',pointerId:id,timeStamp:a.fightAge*1000,preventDefault(){}})};
 }
 Object.assign(a,{$:id=>nodes[id]??=target(),window:target(),CrystalCombat:{display(){}},calmMotion:{matches:false},
   gameActions:target(),syncPowerButton(){},powerPressUntil:0,lastPulse:0});
 runInNewContext(part('function bindFightInput(advance)','const fightInput=bindFightInput(')+
  part('function syncFightButtons(){','// A MAX instant kill'),a);
 a.fightInput=a.bindFightInput(()=>a.fightAge*1000);
 const down=(name,id)=>a.$(name).send('pointerdown',id),up=id=>a.window.send('pointerup',id);
 const check=held=>{
  a.syncFightButtons();assert.equal(a.$('drag').disabled,false);
  assert.equal(a.holdingDrag,held);assert.equal(a.$('drag').classList.contains('inputPressed'),held);
 };
 a.fightAge=3.99;down('drag',1);check(true);
 a.fightAge=4;a.attack(0);check(true);assert.equal(a.assignedCatch.coilUntil,9);
 a.fightAge=4.2;up(1);check(false);down('drag',2);check(true);
 a.window.send('pointercancel',2);check(false);
 a.fightAge=18.69;down('reel',3);down('drag',4);assert.ok(a.holdingReel);
 a.fightAge=18.71;a.attack(1);up(3);check(true);assert.ok(!a.holdingReel);
 up(4);check(false);
});

test('one shed per fight still clears binding or a reflected stun, never death',()=>{
 const gear={slots:[item('serpentBelt')]},a=battle(gear,[.15,.18,.19]);
 a.attack(0);assert.equal(a.assignedCatch.shedUntil,8);assert.equal(a.assignedCatch.coilUntil,0);
 a.fightAge=7;a.attack(1);assert.equal(a.assignedCatch.coilUntil,0);
 a.fightAge=8;a.attack(2);assert.equal(a.assignedCatch.coilUntil,13);assert.ok(!a.controlsLocked());
 const b=battle(gear,[0,.99]);
 assert.ok(b.attack(0)&&b.lost);
 const d=battle(gear);d.CrystalCombat={counter:()=>true};
 assert.ok(d.counterSkill('stun',3));assert.equal(d.assignedCatch.shedUntil,8);assert.ok(!d.controlsLocked());
});
test('pearl heals only on the first 30% crossing, MAX strike doubles recovery',()=>{
 const pearl=battle({slots:[item('pearlNecklace')]});
 pearl.spendFightHealth(0,70);near(pearl.playerHealth,70);
 pearl.spendFightHealth(0,40);near(pearl.playerHealth,30);
 function max(roll){
  const a=battle({slots:[item('ancientKnightRing')]},[roll,.99]);
  a.assignedCatch.healthKit.maxReady=true;
  a.usePower();return a.hookedDistance-a.dist;
 }
 near(max(.09),2*max(.1));
});

test('coil halves winding and increases only positive tension, helm weakens the first charge only',()=>{
 const source=part('const opening=rushNumber===0','tickHealthGear(Math.min');
 function run({bound=false,drag=false,winding=false,opening=false,cycle=1}={}){
  const a=battle({},[.99]),f=a.assignedCatch;
  f.coilUntil=bound?9:0;
  if(opening)f.healthKit.canal={firstRush:.30};
  Object.assign(a,{c:a.castAngler,p:f.megaPower,fight:RPG.fightStats(a.castAngler,f),
   runningFish:!winding,holdingDrag:drag,holdingReel:winding,winding,snow:null,winter:null,
   island:false,underIce:false,stunned:false,frozen:false,iceLoad:1,wave:.5,fishStrength:1,
   surgeStrength:.77,dt:.01,reelNext:0,tension:20,burst:14,cycle,rushNumber:0,lastSurge:false});
  runInNewContext(source,a);
  return {tension:a.tension-20,wind:a.lastReelRecovery,payout:a.dist-a.hookedDistance};
 }
 near(run({bound:true}).tension,run().tension*1.3);
 near(run({bound:true,winding:true}).wind,run({winding:true}).wind*.5);
 near(run({bound:true,drag:true}).tension,run({drag:true}).tension);
 near(run({opening:true}).payout,run().payout*.7);
 near(run({opening:true,cycle:16}).payout,run().payout);
});

for(const trial of [DarkTrial,OceanTrial]){
 test('timed '+trial.duration+'s equipment snapshots replay deterministically without consuming the source kit',()=>{
  const {c}=fixture();
  c.slots=[item('pearlNecklace'),item('ancientKnightRing')];
  c.hat=item('overlordHelm');
  const config=trial.entry(c,fixed(.375)).dark;
  c.slots=[];c.hat=null;
  const g=trial.create(config),trace=[];
  assert.equal(g.kit.canal.firstRush,.3);
  while(g.t<trial.ticks){
   let buttons=trial.stage(g)==='rush'?2:1;
   if(!g.wait&&g.charge>=config.cooldown)buttons|=4;
   if(buttons!==g.mode)trace.push([g.t,buttons]);
   trial.step(g,buttons);
  }
  const replay=trial.replay(config,trace);
  assert.ok(g.caught.length>0);
  assert.deepEqual(replay.caught,g.caught);
  assert.equal(trial.create(config).kit.canal.blessing,.4);
 });
}
