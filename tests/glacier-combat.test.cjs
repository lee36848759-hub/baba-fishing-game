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
const {RPG,waters,profiles,glacierBosses,glacierSpecies,GlacierCombat,DarkTrial,ContestEngine}=vm.runInNewContext(
 ['rpg/model.js','rpg/fish.js','rpg/glacier/species.js','rpg/glacier/combat.js','rpg/dark/species.js','rpg/dark/engine.js','rpg/raid/contest-engine.js'].map(read).join('\n')+'\n;({RPG,waters,profiles,glacierBosses,glacierSpecies,GlacierCombat,DarkTrial,ContestEngine})'
);
const game=new vm.Script([
 part('function controlsLocked(){','function drawCriticalStamp('),
 part('let criticalReel=null;','function sizeLabel('),
 part('function escapeReason(','function fishContact('),
 part('async function cast(){','function poly(')
].join('\n'));
const set={hat:'snowHat',shirt:'snowShirt',pants:'snowPants',boots:'snowBoots'};
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
function random(seed){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}
async function fight(name,gear={},seed=42){
 const rand=random(seed);
 const s=RPG.fresh();RPG.command(s,'create','luffy');
 const hero=RPG.current(s);
 Object.assign(hero,{xp:RPG.xpForLevel(123),stats:[40,60,0,22],rod:'rodS13High',reel:'reelS13High',jig:'j2',wing:'harmony',...gear});
 const assignedCatch=RPG.roll(s,'glacierRoad',waters,profiles,rand,false,rand,name);
 const speciesData=Object.fromEntries([...glacierBosses,...glacierSpecies].map(o=>[o.name,{...o,max:profiles[o.name][3]}]));
 const nodes={},idle=()=>{},vibrations=[];
 const live=vm.createContext({
  RPG,GlacierCombat,$:id=>nodes[id]??={hidden:true,classList:{contains:()=>false},style:{}},
  document:{body:{setAttribute:idle,removeAttribute:idle}},queueCatch:idle,
  BABA:{hero:()=>hero},Math:Object.assign(Object.create(Math),{random:rand}),
  crypto:{randomUUID:()=>'wear'},gameApi:async action=>{assert.equal(action,'rpg')},
  activePlayId:'ice',assignedCatch,currentLocation:'glacierRoad',speciesData,phase:'waiting',
  kingdomFish:{},lighthouseFish:{},fishPattern:()=>({frequency:2}),fishStyle:()=>'',getCatchImage:idle,
  time:6,fightAge:0,msgTime:0,fishingPaused:false,fishMotion:0,splashes:[],holdingReel:false,holdingDrag:false,
  cameraUpdate(dt){if(live.fightAge>=3)live.charge=Math.min(live.powerCooldown(),live.charge+dt)},
  powerCooldown:()=>RPG.powerHookCooldown(hero),fishContact:()=>({x:10,y:10}),
  fightWearNotice:()=>'',fightVibration:idle,tone:idle,notice:idle,vibrate:(p,src)=>vibrations.push(src),splash:idle,showMiss:idle,
  stopKingdomBell:idle,stopReelSounds:idle,missSignal:{hidden:true},calmMotion:{matches:true},
  powerPressUntil:0,powerKick:0,afterglowCharge:0,afterglowHero:null,resultReason:'',
  finish(win){live.phase='outcome';live.won=win}
 });
 game.runInContext(live);
 live.bite();await live.cast();
 return {live,hero,vibrations,kit:live.assignedCatch.healthKit};
}
function play(v){
 while(v.phase==='fight'&&v.fightAge<GlacierCombat.duration+5){
  const rush=RPG.megaRush(v.assignedCatch,v.fightAge)?.inRush??v.runningFish;
  const stunned=v.fightAge<v.stunEnd;
  v.holdingDrag=!stunned&&v.tension>(rush?29:68);
  v.holdingReel=!v.holdingDrag;
  if(v.charge>=v.powerCooldown())v.usePower();
  v.update(.05);
 }
 return [v.won,v.fightAge,v.resultReason,v.dist];
}

for(const name of ['범고래','흰긴수염고래']){
 test(name+' reaches the new deadline on the original shop loadout, while a full snow suit prevents freezing',async()=>{
  const basic={shirt:'whiteTee',slots:['ancientRoyalCrown','poseidonManica','heraclesRing',null]};
  const cold=await fight(name,basic,45005);
  const [won,age,reason]=play(cold.live);
  assert.equal(won,false);
  approx(age,30);
  assert.equal(reason,GlacierCombat.failure);
  const warm=await fight(name,{...basic,...set},45005);
  assert.equal(play(warm.live)[0],true);
  assert.equal(warm.kit.winter.ratio,0);
 });
 test(name+' can be landed at Lv.123 without snow gear, forging, a MAX kill or an admin character',async()=>{
  const {live,hero}=await fight(name,{shirt:'whiteTee',hat:'captainHat',reel:RPG.rollEpic('crystalReel',()=>.89),
   slots:['ancientRoyalCrown','poseidonManica','museNecklace',null]},45005);
  assert.equal(RPG.level(hero),123);
  assert.equal(RPG.goods[hero.rod].level,120);
  assert.equal(RPG.goods[hero.reel].level,111);
  assert.equal(RPG.snowCount(hero),0);
  assert.equal(live.assignedCatch.ultra,true);
  assert.equal(live.assignedCatch.name,name);
  assert.ok(!live.assignedCatch.secondFish);
  assert.equal(live.assignedCatch.secondBurstDuration,3);
  const [won,age,reason]=play(live);
  assert.equal(won,true,reason);
  assert.ok(age<30&&age>10);
  assert.equal(live.assignedCatch.instantLandSource,undefined);
 });
}
test('the countdown, loss of ability and warning share the same 30-second clock',()=>{
 const winter=GlacierCombat.begin({},'glacierRoad',0);
 const nodes={freezeGauge:{hidden:true,toggleAttribute(k,v){this[k]=v}},freezeFill:{style:{}},freezeReadout:{},glacierCall:{}};
 assert.equal(GlacierCombat.duration,30);
 for(const [age,pct,remain] of [[0,0,30],[7.5,25,23],[15,50,15],[24,80,6],[29.99,99,1]]){
  GlacierCombat.chill(winter,age);
  GlacierCombat.readout(id=>nodes[id],winter,age,false);
  assert.equal(nodes.freezeReadout.textContent,'❄ 결빙 '+pct+'% · 능력치 −'+pct+'% · '+remain+'초');
  assert.equal(nodes.freezeFill.style.width,pct+'%');
  assert.equal(nodes.freezeGauge['data-warning'],age>=24);
  approx(winter.ability,1-age/30);
 }
 assert.match(GlacierCombat.failure,/30초/);
});
test('frost follows the simulation clock, warns once at 80%, expires before any further actions and resets',async()=>{
 const {live:v,kit,vibrations}=await fight('범고래');
 assert.equal(kit.winter.ability,1);
 v.fightAge=14.95;v.stunEnd=99;v.update(.05);
 approx(kit.winter.ability,.5);
 v.fishingPaused=true;v.update(500);
 approx(v.fightAge,15);approx(kit.winter.ratio,.5);
 v.fishingPaused=false;v.fightAge=23.98;v.update(.01);
 assert.equal(vibrations.filter(src=>src==='freeze').length,0);
 v.update(.02);v.update(.05);
 assert.equal(vibrations.filter(src=>src==='freeze').length,1);
 v.fightAge=29.95;v.holdingReel=v.holdingDrag=true;
 const distance=v.dist;
 v.update(.05);
 assert.equal(v.won,false);assert.equal(v.resultReason,GlacierCombat.failure);
 assert.equal(v.holdingReel,false);assert.equal(v.holdingDrag,false);
 v.charge=20;v.usePower();assert.equal(v.dist,distance);
 const fresh=await fight('흰긴수염고래');
 assert.equal(fresh.kit.winter.ratio,0);
 assert.equal(fresh.live.fightAge,0);
});
test('a confirmed MAX kill before the deadline finishes its automatic reel even when the animation crosses 30s',async()=>{
 const {live:v}=await fight('흰긴수염고래');
 v.fightAge=29.96;
 v.beginCriticalReel();
 for(let t=0;t<120&&v.phase==='fight';t++)v.update(.05);
 assert.equal(v.won,true);
});
test('four pieces block frost while three do not, even with a held input',async()=>{
 for(const [count,gear] of [[3,{...set,boots:null}],[4,set]]){
  const {live:v,kit}=await fight('범고래',gear);
  v.fightAge=29.98;v.stunEnd=99;v.holdingReel=true;v.update(.05);
  assert.equal(kit.winter.immune,count===4);
  assert.equal(v.phase,count===4?'fight':'outcome');
  assert.equal(kit.winter.ability,count===4?1:0);
 }
 const elsewhere=GlacierCombat.begin({},'deep',0);
 assert.equal(GlacierCombat.chill(elsewhere,130),false);
 assert.equal(elsewhere.ability,1);
});
test('at 50% frost the final winding distance and hook distance each halve exactly once',async()=>{
 const results=[];
 for(const age of [0,15]){
  const {live:v,kit}=await fight('범고래');
  v.fightAge=15;v.stunEnd=99;v.holdingReel=true;v.Math.random=()=>.75;
  kit.winter.exposed=age>0;
  v.update(0);
  const before=v.dist;
  v.charge=20;v.Math.random=()=>.8;
  v.usePower();
  results.push([v.lastReelRecovery,before-v.dist]);
 }
 assert.ok(results[0][0]>0&&results[0][1]>0);
 approx(results[1][0],results[0][0]*.5);
 approx(results[1][1],results[0][1]*.5);
});
test('weaker holding limit triggers pressure, and a hit near the hook threshold becomes a miss',async()=>{
 const {live:v,kit}=await fight('범고래');
 assert.equal(GlacierCombat.pressure(kit.winter,1000,700),1);
 v.fightAge=15;v.stunEnd=99;v.update(0);
 assert.equal(GlacierCombat.pressure(kit.winter,1000,700),1.35);
 v.charge=10;v.Math.random=()=>.25;
 const before=v.dist;
 v.usePower();
 assert.equal(v.dist,before);
});
test('snow clothes reduce effort, heal once at 50%, protect only the first rush and boost the next five seconds',async()=>{
 const {live:v,kit}=await fight('범고래',set);
 v.playerHealth=v.playerMaxHealth=100;v.spendFightHealth(1);
 approx(v.playerHealth,100-1.54*.9);
 v.playerHealth=51;v.spendFightHealth(1);
 approx(v.playerHealth,81-1.54*.9);
 v.playerHealth=51;v.spendFightHealth(1);
 approx(v.playerHealth,51-1.54*.9);
 const w=kit.winter;
 assert.equal(GlacierCombat.rush(w,3,false),1);
 assert.equal(GlacierCombat.rush(w,4,true),.7);
 assert.equal(GlacierCombat.rush(w,5,true),.7);
 assert.equal(GlacierCombat.rush(w,7,false),1);
 assert.equal(w.boostUntil,12);
 assert.equal(GlacierCombat.rush(w,7.7,true),1);
 v.stunEnd=99;v.fightAge=15;v.holdingReel=true;v.Math.random=()=>.7;
 v.time=10;v.update(0);
 const distance=v.lastReelRecovery;
 v.time=15;v.update(0);
 assert.ok(distance>0);approx(distance,1.3*v.lastReelRecovery);
});
test('timed Dark Sea and both Cup modes use the same winter gear snapshots and reproducible input replay',async()=>{
 const {hero}=await fight('범고래',set);
 for(const mode of ['dark','bingo','count']){
  const engine=mode==='dark'?DarkTrial:ContestEngine;
  const config=mode==='dark'?DarkTrial.entry(hero,()=>.5,{}).dark:ContestEngine.make(mode,11,1,hero);
  const g=engine.create(config);
  assert.equal(g.kit.snowRecovery,true);assert.equal(g.kit.snowSaver,true);
  g.t=g.rush;g.health=.5001*g.maxHealth;
  engine.step(g,2);
  assert.ok(g.health>.79*g.maxHealth);
  assert.equal(g.kit.snowRecovery,false);
  assert.ok(g.kit.snowRush);
  g.t=g.until;engine.step(g,0);
  assert.equal(g.kit.snowSpent,true);
  assert.equal(g.kit.snowUntil,g.t-1+5*DarkTrial.rate);
  const a=engine.create(config),b=engine.create(JSON.parse(JSON.stringify(config)));
  for(let i=0;i<500;i++){
   const bits=engine.stage(a)==='rush'?2:1;
   engine.step(a,bits);engine.step(b,bits);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));
 }
});
