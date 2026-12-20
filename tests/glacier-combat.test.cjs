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
 while(v.phase==='fight'&&v.fightAge<120){
  const rush=RPG.megaRush(v.assignedCatch,v.fightAge)?.inRush??v.runningFish;
  const stunned=v.fightAge<v.stunEnd;
  if(v.charge>=v.powerCooldown()){v.holdingReel=v.holdingDrag=false;v.usePower()}
  v.holdingDrag=!stunned&&v.tension>(rush?29:68);
  v.holdingReel=!v.holdingDrag;
  v.update(.05);
 }
 return [v.won,v.fightAge,v.resultReason,v.dist];
}

for(const name of ['범고래','흰긴수염고래']){
 test(name+' can be landed with shop gear under the longer boss clock, and the full suit prevents frost',async()=>{
  const basic={shirt:'whiteTee',slots:['ancientRoyalCrown','poseidonManica','heraclesRing',null]};
  const cold=await fight(name,basic,45005);
  const [won,age,reason]=play(cold.live);
  assert.equal(cold.kit.winter.duration,60);
  assert.equal(RPG.snowCount(cold.hero),0);
  assert.equal(won,true,reason);
  assert.ok(age>10&&age<60);
  assert.equal(cold.live.assignedCatch.instantLandSource,undefined);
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
  assert.ok(age<60&&age>10);
  assert.equal(live.assignedCatch.instantLandSource,undefined);
 });
}
for(const [name,seconds] of [[null,30],['범고래',60],['흰긴수염고래',60]]){
 const title=name||'normal champion';
 test(title+' countdown, loss of ability and warning share a '+seconds+'-second clock',async()=>{
  const {live,kit:{winter}}=await fight(name);
  assert.equal(live.assignedCatch.boss,!!name);
  if(!name)assert.equal(live.assignedCatch.champion,true);
  assert.equal(winter.duration,seconds);
  const nodes={freezeGauge:{hidden:true,toggleAttribute(k,v){this[k]=v}},freezeFill:{style:{}},freezeReadout:{},glacierCall:{}};
  for(const [age,pct,loss] of [[0,0,0],[seconds/4,25,15],[seconds/2,50,30],[seconds*.8,80,48],[seconds,100,60],[seconds*4,100,60]]){
   GlacierCombat.chill(winter,age);
   GlacierCombat.readout(id=>nodes[id],winter,age);
   const suffix=age>=seconds?'조작 가능':Math.ceil(seconds-age)+'초';
   assert.equal(nodes.freezeReadout.textContent,'❄ 결빙 '+pct+'% · 능력치 −'+loss+'% · '+suffix);
   assert.equal(nodes.freezeFill.style.width,pct+'%');
   assert.equal(nodes.freezeGauge['data-warning'],pct>=80);
   approx(winter.ratio,pct/100);
   approx(winter.loss,loss/100);
   approx(winter.ability,1-loss/100);
  }
 });
 test(title+' pauses, warns once at 80%, retains control at full frost and starts fresh next fight',async()=>{
  const {live:v,kit,vibrations}=await fight(name);
  const {down,up}=bindControls(v);
  assert.equal(kit.winter.ability,1);
  // Keep the fish stunned and partly landed so unrelated escape rules do not fire.
  v.dist*=.8;v.stunEnd=300;
  v.fightAge=seconds/2-.05;v.update(.05);
  assert.equal(v.phase,'fight');
  approx(kit.winter.ability,.7);
  v.fishingPaused=true;v.update(500);
  approx(v.fightAge,seconds/2);approx(kit.winter.ratio,.5);
  v.fishingPaused=false;v.fightAge=seconds*.8-.02;v.update(.01);
  assert.equal(vibrations.filter(src=>src==='freeze').length,0);
  v.update(.02);v.update(.05);
  assert.equal(vibrations.filter(src=>src==='freeze').length,1);
  v.fightAge=seconds-.05;down('reel',1);
  const distance=v.dist;
  v.update(.05);
  assert.equal(v.phase,'fight');
  assert.equal(v.holdingReel,true);assert.ok(v.dist<distance);
  assert.equal(kit.winter.ratio,1);
  approx(kit.winter.ability,.4);
  up(1);down('drag',2);v.fightAge=seconds*2;v.update(.05);
  assert.equal(v.phase,'fight');assert.equal(v.holdingDrag,true);
  assert.equal(kit.winter.ratio,1);approx(kit.winter.ability,.4);
  assert.equal(vibrations.filter(src=>src==='freeze').length,1);
  up(2);
  const before=v.dist;
  down('power',3);up(3);
  assert.equal(v.charge,0);assert.ok(v.dist<before);
  assert.equal(v.resultReason,'');
  v.dist=.1;v.time+=.5;down('reel',4);v.update(.05);up(4);
  assert.equal(v.won,true);
  const fresh=await fight(name?null:'흰긴수염고래');
  assert.equal(fresh.kit.winter.ratio,0);
  assert.equal(fresh.kit.winter.duration,name?30:60);
  assert.equal(fresh.live.fightAge,0);
 });
 test(title+' automatic reel finishes a MAX kill confirmed just before full frost',async()=>{
  const {live:v}=await fight(name);
  v.fightAge=seconds-.04;
  v.beginCriticalReel();
  for(let t=0;t<120&&v.phase==='fight';t++)v.update(.05);
  assert.equal(v.won,true);
 });
 test(title+' four pieces block frost while three do not, even with a held input',async()=>{
  for(const [count,gear] of [[3,{...set,boots:null}],[4,set]]){
   const {live:v,kit}=await fight(name,gear);
   v.fightAge=seconds-.02;v.stunEnd=99;v.holdingReel=true;v.update(.05);
   assert.equal(kit.winter.immune,count===4);
   assert.equal(v.phase,'fight');
   assert.equal(kit.winter.ratio,count===4?0:1);
   approx(kit.winter.loss,count===4?0:.6);
   approx(kit.winter.ability,count===4?1:.4);
  }
 });
}
test('other waters never freeze',()=>{
 const elsewhere=GlacierCombat.begin({},'deep',0);
 assert.equal(GlacierCombat.chill(elsewhere,130),false);
 assert.equal(elsewhere.ability,1);
});
for(const [age,multiplier] of [[30,.7],[60,.4],[120,.4]]){
test('winding and power hook distance scale once at '+age+'s into a boss fight',async()=>{
 const results=[];
 for(const exposed of [false,true]){
  const {live:v,kit}=await fight('범고래');
  v.fightAge=age;v.stunEnd=300;v.holdingReel=true;v.Math.random=()=>.75;
  kit.winter.exposed=exposed;
  v.update(0);
  const before=v.dist;
  v.holdingReel=false;v.charge=20;v.Math.random=()=>.8;
  v.usePower();
  results.push([v.lastReelRecovery,before-v.dist]);
 }
 assert.ok(results[0][0]>0&&results[0][1]>0);
 approx(results[1][0],results[0][0]*multiplier);
 approx(results[1][1],results[0][1]*multiplier);
});
}
test('weaker holding limit triggers pressure, and a hit near the hook threshold becomes a miss',async()=>{
 const {live:v,kit}=await fight('범고래');
 assert.equal(GlacierCombat.pressure(kit.winter,1000,700),1);
 v.fightAge=30;v.stunEnd=99;v.update(0);
 assert.equal(GlacierCombat.pressure(kit.winter,1000,700),1);
 v.fightAge=60;v.update(0);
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

function bindControls(v){
 const handlers=new Map();
 const listen=id=>(event,handler)=>handlers.set(id+':'+event,handler);
 v.window={PointerEvent:class{},addEventListener:listen('window')};
 v.gameActions={setPointerCapture(id){v.captured=id}};
 for(const id of ['reel','drag','power','soulDrain'])v.$(id).addEventListener=listen(id);
 v.$('power').style.setProperty=()=>{};
 v.fightAge=10;v.charge=v.powerCooldown();v.Math.random=()=>.8;
 const controls=vm.runInContext(part('function syncPowerButton(','let reelNext=')+
  part('function bindFightInput(){','const fightInput=bindFightInput();')+';syncPowerButton();bindFightInput()',v);
 const send=(id,event,pointerId,detail=1)=>handlers.get(id+':'+event)({pointerId,button:0,detail,buttons:0,preventDefault(){}});
 return {controls,down:(id,n)=>send(id,'pointerdown',n),up:n=>send('window','pointerup',n),send};
}
for(const name of [null,'범고래','흰긴수염고래']){
 test((name||'champion')+' only allows a fresh power tap after releasing the first control',async()=>{
  const {live:v}=await fight(name);
  const {down,up,send}=bindControls(v);
  const start=v.dist;
  down('reel',1);down('drag',2);down('power',3);
  assert.equal(v.captured,1);assert.equal(v.holdingReel,true);assert.equal(v.holdingDrag,false);
  assert.equal(v.$('powerValue').textContent,'릴 놓고 사용');
  assert.equal(v.$('power').disabled,true);
  up(2);assert.equal(v.holdingReel,true);
  up(1);up(3);send('power','click',3);
  assert.equal(v.dist,start);assert.equal(v.charge,v.powerCooldown());
  assert.equal(v.$('power').disabled,false);
  down('drag',4);down('power',5);up(5);
  assert.equal(v.$('powerValue').textContent,'드랙 놓고 사용');
  assert.equal(v.holdingDrag,true);assert.equal(v.charge,v.powerCooldown());
  up(4);assert.equal(v.$('powerValue').textContent,'사용 가능');
  down('power',6);
  assert.equal(v.captured,6);assert.equal(v.charge,0);assert.ok(v.dist<start);
  down('reel',7);assert.equal(v.holdingReel,false);
  up(6);up(7);assert.equal(v.holdingReel,false);
  v.charge=v.powerCooldown();send('power','click',6);
  assert.equal(v.charge,v.powerCooldown());
 });
}
test('lost contact, keyboard overlap and interruption do not leave a stuck button or queue a power hook',async()=>{
 const {live:v}=await fight('범고래');
 const {controls,down,send}=bindControls(v);
 for(const event of ['pointercancel','lostpointercapture','pointermove','blur','pagehide']){
  down('drag',11);assert.equal(v.holdingDrag,true);
  assert.equal(controls.press('power','KeyD'),false);
  controls.release('KeyD');assert.equal(v.holdingDrag,true);
  send('window',event,11);assert.equal(v.holdingDrag,false);
 }
 assert.equal(controls.press('reel','KeyA'),true);
 down('power',12);controls.release('KeyA');
 assert.equal(v.charge,v.powerCooldown());
 v.fishingPaused=true;down('power',13);v.fishingPaused=false;
 v.assignedCatch.chaosUntil=11;down('power',14);v.assignedCatch.chaosUntil=0;
 assert.equal(v.charge,v.powerCooldown());
 v.charge=0;down('power',15);v.charge=v.powerCooldown();
 assert.equal(controls.press('power','KeyD'),true);assert.equal(v.charge,0);
 controls.release('KeyD');
});
