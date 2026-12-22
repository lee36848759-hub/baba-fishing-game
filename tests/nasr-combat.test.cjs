'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html'),script=['model','fish','nasr/species','harbor/duel','crystal/combat','nasr/combat']
 .map(file=>read('rpg/'+file+'.js')).join('\n');
function part(start,end){
 const i=html.indexOf(start),j=html.indexOf(end,i);
 assert.ok(i>=0&&j>i,start);
 return html.slice(i,j);
}
const logic=part('function controlsLocked(){','function stunFish(')+part('function captainAttack(','function finish(')+
 part('const fishHealthLossMultiplier=','function tickHealthGear(');
function fight(rolls=[],necklace=false){
 const ctx=vm.createContext({Math:Object.assign(Object.create(Math),{random(){
   assert.ok(rolls.length,'unexpected random draw');return rolls.shift();
  }}),time:4,fightAge:4,energy:100,phase:'fight',resultReason:'',holdingReel:false,holdingDrag:true,
  fightInput:new Set(['drag']),missSignal:{},harborRun:{},$:()=>({toggleAttribute(){}}),
  tone(){},vibrate(){},notice(){},stopReelSounds(){},finish(win){assert.equal(win,false);ctx.phase='outcome'}});
 const {RPG,waters,profiles,NasrCombat}=vm.runInContext(script+'\n'+logic+'\n;({RPG,waters,profiles,NasrCombat})',ctx);
 const save=RPG.fresh();RPG.command(save,'create','nami');
 const c=RPG.current(save);c.xp=RPG.xpForLevel(191);
 const roll=()=>RPG.roll(save,'nasrSea',waters,profiles,()=>0,false,()=>0);
 if(necklace){
  RPG.land(save,roll());
  RPG.command(save,'claimNasr','nami');
  RPG.command(save,'equip','nasrNecklace',0);
 }
 const f=roll();f.healthKit=RPG.healthEquipment(c);
 const max=RPG.stats(c,f).maxHealth;
 Object.assign(ctx,{castAngler:c,BABA:{hero:()=>c},assignedCatch:f,playerMaxHealth:max,playerHealth:max,fishEndurance:f.endurance});
 return {ctx,c,f,RPG,NasrCombat};
}
const near=(actual,want)=>assert.ok(Math.abs(actual-want)<1e-8,actual+' ≠ '+want);
test('Zahhak draws once per charge, never from an animation frame or for a champion',()=>{
 const {NasrCombat,c,f}=fight();
 const unexpected=()=>assert.fail('unexpected draw');
 assert.equal(NasrCombat.attack({},0,4,100,c,unexpected),null);
 for(const hp of [51,30.01,30]){
  const counts={ink:0,bind:0,slam:0,sink:0,null:0};
  f.diveUntil=0;
  for(let i=0;i<100;i++){
   const age=20*i+4,skill=NasrCombat.attack(f,i,age,hp,c,()=>i/100);
   counts[skill]++;
   assert.equal(NasrCombat.attack(f,i,age+1,hp,c,unexpected),null);
  }
  assert.deepEqual(counts,{ink:20,bind:15,slam:10,sink:hp<=30?8:0,null:hp<=30?47:55});
 }
});
test('each charge builds for half a second and the dive doubles the eased force only once',()=>{
 const {ctx,f,NasrCombat}=fight([.9,.9]);
 const base=f.rushPower;
 for(const [charge,age] of [[0,4],[1,18.7],[2,29.5]]){
  ctx.fightAge=age;
  if(charge===1)ctx.energy=50;
  ctx.zahhakAttack(f,charge);
  const peak=charge===1?1.2:.6;
  near(NasrCombat.rushFactor(f,age),peak*.2);
  ctx.fightAge+=.25;
  ctx.zahhakAttack(f,charge);
  near(NasrCombat.rushFactor(f,ctx.fightAge),peak*.6);
  near(NasrCombat.rushFactor(f,age+.5),peak);
  near(NasrCombat.rushFactor(f,age+6),.6);
  near(f.rushPower,base);
 }
});
test('crossing half health triggers one six-second dive on the next charge, even after a large hit',()=>{
 const {ctx,f,NasrCombat}=fight([.1,.35]);
 ctx.zahhakAttack(f,0);
 assert.equal(f.inkUntil,8);
 assert.match(NasrCombat.status(f,7.7),/1초/);
 assert.equal(NasrCombat.status(f,8),'');
 ctx.fightAge=10;ctx.energy=50;ctx.zahhakAttack(f,0);
 assert.equal(f.diveUntil,undefined);
 ctx.fightAge=18.71;ctx.zahhakAttack(f,1);
 near(f.diveUntil,24.71);
 ctx.fightAge=30;ctx.energy=10;ctx.zahhakAttack(f,2);
 near(f.diveUntil,24.71);
 near(ctx.playerHealth,ctx.playerMaxHealth*.8);
 near(f.slamUntil,31.4);
 assert.equal(ctx.controlsLocked(),false);
 assert.ok(ctx.fightInput.has('drag')&&ctx.holdingDrag);
 const low=fight([]);low.ctx.energy=1;
 assert.equal(low.ctx.zahhakAttack(low.f,0),false);assert.equal(low.f.diveUntil,10);
});
test('binding preserves drag, reduces winding by 70%, raises positive tension by 30% and respects shed',()=>{
 const source=part('const opening=rushNumber===0','tickHealthGear(Math.min');
 function step({dive=false,bind=false,winding=false,drag=false,elapsed=0}={}){
  const {ctx,f,c,RPG}=fight([bind?.2:.53,.99]);
  if(dive)ctx.energy=50;
  ctx.zahhakAttack(f,0);
  ctx.fightAge+=elapsed;
  if(bind)assert.equal(f.coilUntil,9);
  Object.assign(ctx,{c,p:f.megaPower,fight:RPG.fightStats(c,f),runningFish:!winding,holdingDrag:drag,
   holdingReel:winding,winding,snow:null,winter:null,island:false,underIce:false,stunned:false,frozen:false,
   wave:.5,iceLoad:1,fishStrength:1,surgeStrength:.77,dt:.01,reelNext:0,tension:20,dist:185,burst:14,
   cycle:1,rushNumber:0,lastSurge:false,anglerStrength:()=>1});
  vm.runInContext(source,ctx);
  return {tension:ctx.tension-20,wind:ctx.lastReelRecovery,payout:ctx.dist-185};
 }
 const {f:boss}=fight();
 near(step({elapsed:1}).tension,.01*(20+8*boss.megaPower)*boss.rushPower*.6);
 near(step().tension,step({elapsed:1}).tension*.2);
 near(step().payout,step({elapsed:1}).payout*.2);
 near(step({drag:true}).tension,step({drag:true,elapsed:1}).tension);
 near(step({bind:true}).tension,step().tension*1.3);
 near(step({bind:true,winding:true}).wind,step({winding:true}).wind*.3);
 near(step({bind:true,drag:true}).tension,step({drag:true}).tension);
 near(step({dive:true}).payout,step().payout*2);
 near(step({dive:true}).tension,step().tension*2);
 const {ctx,f}=fight([.34]);f.healthKit.canal={shedSeconds:4};ctx.zahhakAttack(f,0);
 assert.equal(f.shedUntil,8);assert.equal(f.coilUntil,0);assert.ok(ctx.holdingDrag);
});
for(const skill of ['sink','reflect','serpent','captain']){
 test(skill+' checks the 15% gear guard before consuming the one-use necklace and preserving held input',()=>{
  const hit=skill==='sink'?.45:0;
  const {ctx,f,NasrCombat}=fight([hit,.149,hit,.15,hit,.15],true);
  ctx.energy=30;f.diveUntil=1;f.harborStage=skill==='captain'?4:undefined;
  const attack=i=>{
   if(skill==='reflect')ctx.counterSkill('death');
   else if(skill==='sink')ctx.zahhakAttack(f,i);
   else ctx[skill+'Attack'](f,i);
  };
  const max=ctx.playerMaxHealth;ctx.playerHealth=max*.45;
  attack(0);
  assert.equal(ctx.phase,'fight');assert.ok(f.healthKit.nasrGrace);near(ctx.playerHealth,max*.45);
  if(skill==='sink')assert.match(NasrCombat.status(f,ctx.fightAge),/침몰 방어/);
  ctx.fightAge=20;attack(1);
  assert.equal(ctx.phase,'fight');assert.equal(f.healthKit.nasrGrace,false);near(ctx.playerHealth,max*.75);
  assert.ok(ctx.holdingDrag&&ctx.fightInput.has('drag'));assert.equal(f.graceUntil,22);
  ctx.fightAge=30;attack(2);
  assert.equal(ctx.phase,'outcome');assert.equal(ctx.holdingDrag,false);
  if(skill==='sink'){assert.equal(ctx.resultReason,NasrCombat.failure);assert.equal(ctx.fightInput.size,0);}
 });
}
test('grace never overheals or stops a non-lethal reflected stun',()=>{
 const {ctx,f}=fight([0,.99],true);
 ctx.counterSkill('stun',4);
 assert.ok(f.healthKit.nasrGrace&&ctx.controlsLocked());
 assert.ok(ctx.nasrGrace(f));assert.equal(ctx.playerHealth,ctx.playerMaxHealth);
 assert.equal(ctx.nasrGrace(f),false);
});

test('six arms rise at sea, two grip the deck, and paused frames reuse the same painted arms without extra rolls',()=>{
 const {ctx,f,NasrCombat}=fight();
 const calls=[],sprites=[];
 const paint=new Proxy({},{
  get(target,key){
   if(key==='drawImage')return (...args)=>calls.push(args);
   if(key==='createLinearGradient'||key==='createRadialGradient')return ()=>({addColorStop(){}});
   return ()=>{};
  }
 });
 ctx.document={createElement(tag){
  assert.equal(tag,'canvas');
  const sprite={getContext:()=>paint};sprites.push(sprite);return sprite;
 }};
 const frame=(age,reduced=false)=>{
  calls.length=0;
  const args=[paint,390,840,{railY:704,horizon:320},f,age,reduced];
  NasrCombat.surface(...args);
  NasrCombat.overlay(...args);
  return calls.slice();
 };
 const first=frame(2.5);
 assert.equal(first.length,8);
 assert.equal(sprites.length,4);
 assert.deepEqual(first,frame(2.5));
 assert.equal(frame(2.5,true).length,8);
 assert.equal(frame(4.5).length,0);
 f.coilUntil=11;
 assert.equal(frame(8).length,2);
 assert.equal(frame(11).length,0);
 assert.equal(sprites.length,4);
});

test('an unguarded reflection consumes the same grace that would prevent sinking',()=>{
 const {ctx,f,NasrCombat}=fight([0,.95,.46,.95],true);
 ctx.energy=25;f.diveUntil=1;
 ctx.playerHealth=ctx.playerMaxHealth*.4;
 ctx.counterSkill('death');
 assert.equal(ctx.phase,'fight');
 near(ctx.playerHealth,ctx.playerMaxHealth*.7);
 ctx.fightAge=21;
 ctx.zahhakAttack(f,2);
 assert.equal(ctx.phase,'outcome');
 assert.equal(ctx.resultReason,NasrCombat.failure);
});
