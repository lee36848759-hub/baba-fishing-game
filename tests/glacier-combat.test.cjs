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
const {RPG,waters,profiles,glacierBosses,glacierSpecies,scientistSpecies,volcanoSpecies,Heartbeat,GlacierCombat,DarkTrial,ContestEngine}=vm.runInNewContext(
 ['rpg/model.js','rpg/fish.js','rpg/scientist/species.js','rpg/volcano/species.js','rpg/scientist/heartbeat.js','rpg/glacier/species.js','rpg/glacier/combat.js','rpg/dark/species.js','rpg/dark/engine.js','rpg/raid/contest-engine.js'].map(read).join('\n')+'\n;({RPG,waters,profiles,glacierBosses,glacierSpecies,scientistSpecies,volcanoSpecies,Heartbeat,GlacierCombat,DarkTrial,ContestEngine})'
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
async function fight(name,gear={},seed=42,location='glacierRoad'){
 const rand=random(seed);
 const s=RPG.fresh();RPG.command(s,'create','luffy');
 const hero=RPG.current(s);
 Object.assign(hero,{xp:RPG.xpForLevel(123),stats:[40,60,0,22],rod:'rodS13High',reel:'reelS13High',jig:'j2',wing:'harmony',...gear});
 const assignedCatch=RPG.roll(s,location,waters,profiles,rand,false,rand,name);
 const speciesData=Object.fromEntries([...glacierBosses,...glacierSpecies,...scientistSpecies,...volcanoSpecies].map(o=>[o.name,{...o,max:profiles[o.name][3]}]));
 const nodes={},idle=()=>{},vibrations=[];
 const live=vm.createContext({
  RPG,GlacierCombat,Heartbeat,$:id=>nodes[id]??={hidden:true,classList:{contains:()=>false},style:{}},
  document:{body:{setAttribute:idle,removeAttribute:idle}},queueCatch:idle,
  BABA:{hero:()=>hero},Math:Object.assign(Object.create(Math),{random:rand}),
  crypto:{randomUUID:()=>'wear'},gameApi:async action=>{assert.equal(action,'rpg')},
  activePlayId:'ice',assignedCatch,currentLocation:location,speciesData,phase:'waiting',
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
 test(title+' shows the 3-minute deadline independently of the '+seconds+'-second frost ramp',async()=>{
  const {live,kit:{winter}}=await fight(name);
  assert.equal(live.assignedCatch.boss,!!name);
  if(!name)assert.equal(live.assignedCatch.champion,true);
  assert.equal(winter.duration,seconds);
  const nodes={freezeGauge:{hidden:true,toggleAttribute(k,v){this[k]=v}},freezeFill:{style:{}},freezeReadout:{},glacierCall:{hidden:true}};
  for(const [age,pct,loss,suffix] of [[0,0,0,'3:00'],[seconds/4,25,15,name?'2:45':'2:53'],
   [seconds/2,50,30,name?'2:30':'2:45'],[seconds*.8,80,48,name?'2:12':'2:36'],
   [seconds,100,60,name?'2:00':'2:30'],[179.99,100,60,'0:01'],[180,100,60,'0:00']]){
   GlacierCombat.chill(winter,age);
   GlacierCombat.readout(id=>nodes[id],winter,age);
   assert.equal(nodes.freezeReadout.textContent,(pct===100?'❄ 빙결 ':'❄ 한기 ')+pct+'% · 능력치 −'+loss+'% · '+suffix+' 남음');
   assert.equal(nodes.glacierCall.hidden?null:nodes.glacierCall.textContent,
    age===0?'추위로 능력치 감소':age===seconds?'빙결 · 능력치 −60%':null);
   assert.equal(nodes.freezeFill.style.width,pct+'%');
   assert.equal(nodes.freezeGauge['data-warning'],pct>=80);
   assert.equal(nodes.freezeGauge['data-frozen'],pct===100);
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
 test(title+' fails exactly 180 active seconds from hooking, releasing controls without a catch',async()=>{
  const {live:v,kit}=await fight(name);
  const messages=[];
  Object.assign(v,{pendingSaves:new Set(),saving:false,renderSave(){},queueCatch(){assert.fail('no reward on timeout')},
   showMenu:(...args)=>messages.push(args)});
  v.document.body.dataset={};v.BABA.showNextTreasure=()=>{};
  vm.runInContext(part('function finish(win,lossCue=', 'function pouchResult(')+part('function showFinalResult(){','let currentLocation='),v);
  v.stunEnd=400;v.dist*=.8;v.holdingDrag=true;
  for(let i=0;i<3599;i++)v.update(.05);
  approx(v.fightAge,179.95);approx(kit.winter.ability,.4);
  v.fishingPaused=true;v.update(500);v.fishingPaused=false;
  v.update(.04);approx(v.fightAge,179.99);
  assert.equal(v.phase,'fight');assert.equal(v.holdingDrag,true);
  v.update(.01);
  assert.equal(v.phase,'outcome');assert.equal(v.resultWon,false);
  assert.equal(v.resultReason,GlacierCombat.failure);
  assert.equal(v.holdingDrag,false);assert.equal(v.landedCatch,null);assert.equal(v.activePlayId,null);
  v.showFinalResult();assert.deepEqual(messages,[['빙하의 길 · 시간 초과','파이팅 시작 후 3분 안에 물고기를 낚지 못했습니다.']]);
 });
 test(title+' automatic reel finishes a MAX kill confirmed before full frost or timeout',async()=>{
  for(const age of [seconds-.04,179.96]){
   const {live:v}=await fight(name);
   v.fightAge=age;
   v.beginCriticalReel();
   for(let t=0;t<120&&v.phase==='fight';t++)v.update(.05);
   assert.equal(v.won,true);
  }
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
   v.stunEnd=400;v.fightAge=179.99;v.update(.05);
   assert.equal(v.phase,count===4?'fight':'outcome');
   assert.equal(v.resultReason,count===4?'':GlacierCombat.failure);
  }
 });
}
test('other waters never freeze',()=>{
 const elsewhere=GlacierCombat.begin({},'deep',0);
 assert.equal(GlacierCombat.chill(elsewhere,130),false);
 assert.equal(GlacierCombat.expired(elsewhere,300),false);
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
 const handlers=new Map(),listen=id=>(event,handler)=>handlers.set(id+':'+event,handler);
 v.window={PointerEvent:class{},addEventListener:listen('window')};
 const capture=id=>{v.captured=id};
 v.gameActions={setPointerCapture:capture};
 for(const id of ['reel','drag','power','soulDrain']){
  const button=v.$(id);
  Object.assign(button,{addEventListener:listen(id),setPointerCapture:capture,contains:node=>node===button});
  button.classList=new Set();
  button.classList.remove=button.classList.delete;
  button.classList.contains=button.classList.has;
 }
 v.$('power').style={setProperty(k,value){this[k]=value},getPropertyValue(k){return this[k]}};
 v.fightAge=10;v.charge=v.powerCooldown();v.Math.random=()=>.8;
 v.last=100;v.resumeFramePending=false;v.performance={now:()=>v.now??v.last};
 const controls=vm.runInContext(part('function syncPowerButton(','let reelNext=')+
  part('function advanceTo(t){','const rankSpecies=Object.keys(speciesData)')+
  part('function bindFightInput(advance){',"$('rankMonth').addEventListener")+';syncPowerButton();fightInput',v);
 const send=(id,event,pointerId,detail=1,props={})=>handlers.get(id+':'+event)({
  pointerId,button:0,detail,buttons:0,timeStamp:v.last,preventDefault(){},...props
 });
 return {controls,down:(id,n,props)=>send(id,'pointerdown',n,1,props),
   up:(n,props)=>send('window','pointerup',n,1,props),send};
}
for(const name of [null,'범고래','흰긴수염고래']){
 test((name||'champion')+' rejects overlapped mouse clicks and never replays a released power tap',async()=>{
  const {live:v}=await fight(name);
  const {down,up,send}=bindControls(v);
  const start=v.dist;
  down('reel',1);down('drag',2);down('power',3);
  assert.equal(v.captured,1);assert.equal(v.holdingReel,true);assert.equal(v.holdingDrag,false);
  assert.equal(v.$('powerValue').textContent,'릴 놓고 사용');
  assert.equal(v.$('power').disabled,false);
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

const primary={pointerType:'touch',isPrimary:true};
const second={pointerType:'touch',isPrimary:false};
for(const name of [null,'범고래','흰긴수염고래']){
 test((name||'champion')+' transfers drag to reel and a charged hook on lift, even between frames',async()=>{
  const {live:v}=await fight(name);
  const {down,up,send}=bindControls(v);
  v.now=155;v.fightAge=5;v.tension=35;
  down('drag',1,{...primary,timeStamp:101});
  down('reel',2,{...second,timeStamp:104});
  assert.equal(v.holdingDrag,true);assert.equal(v.holdingReel,false);
  assert.equal(v.$('reel').classList.has('inputNext'),true);
  const tension=v.tension;
  up(1,{...primary,timeStamp:109});
  assert.ok(v.tension<tension);assert.equal(v.holdingDrag,false);assert.equal(v.holdingReel,true);
  assert.equal(v.$('reel').classList.has('inputNext'),false);
  send('window','lostpointercapture',1,1,{target:v.$('drag')});
  const distance=v.dist;
  down('drag',3,{...second,timeStamp:110});
  up(2,{...second,timeStamp:120});
  assert.equal(v.holdingReel,false);assert.equal(v.holdingDrag,true);
  assert.ok(v.dist<distance);assert.equal(v.charge,v.powerCooldown());
  const afterReel=v.dist;
  down('power',4,{...second,timeStamp:121});
  assert.equal(v.$('powerValue').textContent,'드랙 떼면 발동');
  assert.equal(v.charge,v.powerCooldown());
  up(3,{...second,timeStamp:124});
  assert.equal(v.holdingDrag,false);assert.equal(v.holdingReel,false);
  assert.equal(v.charge,0);assert.ok(v.dist<afterReel);
  const afterPower=v.dist;up(4,{...second,timeStamp:128});send('power','click',4);
  assert.equal(v.dist,afterPower);approx(v.fightAge,5.024);
 });
}
test('drag can resume immediately after a hook even if the next finger lands before the hook lifts',async()=>{
 const {live:v}=await fight('범고래');
 const {down,up,send}=bindControls(v);
 v.now=165;v.fightAge=5;v.tension=42;
 down('drag',1,{...primary,timeStamp:101});
 down('power',2,{...second,timeStamp:107});
 up(1,{...primary,timeStamp:110});
 assert.equal(v.charge,0);
 down('drag',3,{...second,timeStamp:115});
 assert.equal(v.holdingDrag,false);
 up(2,{...second,timeStamp:118});
 assert.equal(v.holdingDrag,true);
 assert.equal(v.$('drag').classList.has('inputNext'),false);
 send('window','lostpointercapture',2,1,{target:v.gameActions});
 const high=v.tension;
 up(3,{...second,timeStamp:145});
 assert.ok(v.tension<high);
 assert.equal(v.holdingDrag,false);
 assert.ok(v.charge<v.powerCooldown());
});
test('a hook hands off via touchend and never starts a cancelled or interrupted hold',async()=>{
 for(const stop of ['touchend','early','cancel','stun','pause']){
  const {live:v}=await fight(null);
  const {down,up,send}=bindControls(v);
  const a={identifier:91,target:v.$('power')},b={identifier:95,target:v.$('drag')};
  const touch=(type,changedTouches,touches)=>send('window',type,undefined,1,{type,touches,changedTouches});
  down('power',1,primary);touch('touchstart',[a],[a]);
  down('drag',2,second);touch('touchstart',[b],[a,b]);
  if(stop==='early')touch('touchend',[b],[a]);
  if(stop==='stun')v.assignedCatch.chaosUntil=v.fightAge+1;
  if(stop==='pause')v.fishingPaused=true;
  touch(stop==='cancel'?'touchcancel':'touchend',[a],stop==='early'?[]:[b]);
  assert.equal(v.holdingDrag,stop==='touchend',stop);
  assert.equal(v.$('drag').classList.has('inputNext'),false);
  up(1,primary);up(2,second);
  assert.equal(v.holdingDrag,false);
 }
});
test('no handoff on a released finger, cancel, capture loss, interruption, or unavailable hook',async()=>{
 for(const event of ['pointerup','pointercancel','lostpointercapture','blur','pagehide','cooldown','pause','stun']){
  const {live:v}=await fight('범고래');
  const {down,up,send}=bindControls(v);
  down('drag',1,primary);
  if(event==='cooldown')v.charge=0;
  down('power',2,second);
  if(event==='cooldown')v.charge=v.powerCooldown();
  else if(event==='pause')v.fishingPaused=true;
  else if(event==='stun')v.assignedCatch.chaosUntil=v.fightAge+1;
  else send('window',event,event==='pointerup'?2:1);
  up(1,primary);up(2,second);
  assert.equal(v.charge,v.powerCooldown(),event);
  assert.equal(v.holdingDrag,false);assert.equal(v.$('power').classList.has('inputNext'),false);
 }
});
test('a late release does not extend the first button or skip the next input at the same timestamp',async()=>{
 const {live:v}=await fight('범고래');
 const {down,up}=bindControls(v);
 v.fightAge=5;v.tension=25;v.now=145;
 down('reel',1,{...primary,timeStamp:101});up(1,{...primary,timeStamp:109});
 const high=v.tension;
 down('drag',2,{...primary,timeStamp:109});up(2,{...primary,timeStamp:130});
 assert.ok(v.tension<high);assert.equal(v.last,130);
 down('drag',3,{...primary,timeStamp:130});v.now=240;
 up(3,{...primary,timeStamp:130});
 assert.equal(v.last,130);approx(v.fightAge,5.030);
 down('power',4,{...primary,timeStamp:131});
 assert.equal(v.charge,0);assert.equal(v.last,131);
});
test('a touch pair delivered after a frame uses only the actual hold time, within the frame budget',async()=>{
 const {live:v}=await fight('범고래');
 const {down,up}=bindControls(v);
 v.fightAge=5;v.tension=25;v.last=116;v.now=130;
 down('drag',1,{...primary,timeStamp:101});up(1,{...primary,timeStamp:109});
 assert.ok(v.tension<25);assert.equal(v.last,124);
 const before=v.dist;
 down('reel',2,{...primary,timeStamp:110});up(2,{...primary,timeStamp:119});
 assert.ok(v.dist<before);assert.equal(v.last,130);
 v.advanceTo(130);approx(v.fightAge,5.014);
});
test('touchend can take over for missing pointerup while keeping the correct second finger',async()=>{
 const {live:v}=await fight('범고래');
 const {down,send}=bindControls(v);
 const first={identifier:35,target:v.$('drag')},other={identifier:44,target:v.$('power')};
 const touch=(type,changedTouches,touches)=>send('window',type,undefined,1,{type,touches,changedTouches});
 down('drag',3,primary);touch('touchstart',[first],[first]);
 down('power',4,second);touch('touchstart',[other],[first,other]);
 touch('touchend',[first],[other]);
 assert.equal(v.holdingDrag,false);assert.equal(v.charge,0);
 touch('touchend',[other],[]);
 down('reel',5,primary);assert.equal(v.holdingReel,true);
});
test('a quick reel and drag between renders both reach the fight without double counting time',async()=>{
 const {live:v}=await fight('범고래');
 const {down,up}=bindControls(v);
 v.fightAge=5;v.stunEnd=0;v.tension=45;v.now=130;
 const begin=v.dist;
 down('reel',7,{...primary,timeStamp:101});
 up(7,{...primary,timeStamp:109});
 assert.ok(v.dist<begin);assert.equal(v.holdingReel,false);
 down('drag',8,{...primary,timeStamp:111});
 const high=v.tension;
 up(8,{...primary,timeStamp:121});
 assert.ok(v.tension<high);assert.equal(v.holdingDrag,false);
 approx(v.fightAge,5.021);
 v.advanceTo(110);v.advanceTo(130);approx(v.fightAge,5.030);
 assert.equal(v.last,130);
});
test('a missed release cannot block a fresh primary touch, reused pointer or new power tap',async()=>{
 const {live:v}=await fight('흰긴수염고래');
 const {down,up,send}=bindControls(v);
 v.$('reel').setPointerCapture=()=>{throw Error('capture unavailable')};
 down('reel',1,primary);down('drag',2,second);
 assert.equal(v.holdingReel,true);assert.equal(v.holdingDrag,false);
 assert.equal(v.$('drag').classList.has('inputPressed'),false);
 up(2,second);assert.equal(v.holdingReel,true);
 // Pointer 1 ended outside the app with no end or cancel.
 down('drag',3,primary);
 assert.equal(v.holdingReel,false);assert.equal(v.holdingDrag,true);
 up(1,primary);assert.equal(v.holdingDrag,true);
 down('reel',3,primary);
 assert.equal(v.holdingReel,true);assert.equal(v.holdingDrag,false);
 down('drag',3,primary);
 send('window','lostpointercapture',3,1,{target:v.$('reel')});
 assert.equal(v.holdingDrag,true);
 assert.equal(v.$('power').disabled,false);
 down('power',4,primary);
 assert.equal(v.charge,0);assert.equal(v.holdingDrag,false);
 down('reel',5,primary);assert.equal(v.holdingReel,true);
 up(5,primary);assert.equal(v.holdingReel,false);
});
test('the touch fallback releases the initiating finger only and never invents an action',async()=>{
 const {live:v}=await fight('범고래');
 const {down,send,controls}=bindControls(v);
 const finger={identifier:87,target:v.$('reel')},other={identifier:92,target:v.$('drag')};
 const touch=(event,changedTouches,touches)=>send('window',event,undefined,1,{touches,changedTouches});
 down('reel',11,primary);
 touch('touchstart',[finger],[finger]);
 send('window','pointermove',11,1,{...primary,buttons:0});
 down('drag',12,second);
 touch('touchstart',[other],[finger,other]);
 touch('touchend',[other],[finger]);
 assert.equal(v.holdingReel,true);
 touch('touchend',[finger],[other]);
 assert.equal(v.holdingReel,false);assert.equal(v.holdingDrag,false);
 down('drag',17,primary);touch('touchcancel',[other],[]);
 assert.equal(v.holdingDrag,false);
 controls.press('reel','KeyA');
 down('drag',21,primary);touch('touchend',[other],[]);
 assert.equal(v.holdingReel,true);assert.equal(v.holdingDrag,false);
 controls.release('KeyA');
 down('drag',1,{pointerType:'mouse',isPrimary:true});
 send('window','pointermove',1,1,{pointerType:'mouse',buttons:0});
 assert.equal(v.holdingDrag,false);
});
test('rapid alternation survives dropped releases without allowing a second finger to take over',async()=>{
 const {live:v}=await fight('범고래');
 const {down,up,send}=bindControls(v);
 for(let i=0;i<1000;i++){
  const id=i%4+1,action=i%2?'reel':'drag';
  down(action,id,primary);
  down(i%2?'drag':'reel',9,second);
  assert.equal(v.holdingReel,action==='reel');
  assert.equal(v.holdingDrag,action==='drag');
  up(9,second);
  if(i%5===0)continue;
  if(i%3===0)send('window','pointercancel',id);else up(id,primary);
  assert.equal(v.holdingReel,false);assert.equal(v.holdingDrag,false);
 }
 assert.equal(v.charge,v.powerCooldown());
});

test('Lv.160 island boss is Ultra only and landable with shop tackle before crafting the reel',async()=>{
 const gear={xp:RPG.xpForLevel(160),stats:[60,60,0,39],rod:'rodS17High',reel:'reelS17High',
  hat:'captainHat',shirt:'whiteTee',slots:['ancientRoyalCrown','poseidonManica','museNecklace',null]};
 const {live:v,hero}=await fight('포식왕 모비돈',gear,45005,'scientistIsland');
 assert.equal(RPG.level(hero),160);
 assert.equal(RPG.goods[hero.reel].level,160);
 assert.equal(v.assignedCatch.ultra,true);
 assert.ok(!v.assignedCatch.mega&&!v.assignedCatch.champion);
 const [won,age,reason]=play(v);
 assert.equal(won,true,reason);
 assert.ok(age>5&&age<120);
 assert.equal(v.assignedCatch.instantLandSource,undefined);
});

test('Mobidon reel in a live fight waits for the end of the rush and boosts only three successful turns',async()=>{
 const gear={xp:RPG.xpForLevel(160),stats:[60,60,0,39],rod:'rodS17High',reel:RPG.rollEpic('mobidonReel',()=>.5)};
 const {live:v,kit}=await fight('포식왕 모비돈',gear,42,'scientistIsland');
 v.fightAge=4.01;v.dist*=.7;v.holdingDrag=true;
 for(let i=0;i<21;i++)v.update(.05);
 assert.equal(kit.heartbeat.charge,1);
 assert.equal(kit.heartbeat.turns,0);
 v.fightAge=4+v.assignedCatch.burstDuration-.01;v.holdingDrag=false;v.update(.02);
 assert.equal(kit.heartbeat.turns,3);
 v.holdingReel=true;v.Math.random=()=>0;v.update(.001);
 assert.equal(kit.heartbeat.turns,3);
 v.Math.random=()=>.99;
 const turns=[];
 for(let i=0;i<4;i++){
  v.time+=.5;v.tension=25;
  const d=v.dist;v.update(0);
  turns.push([d-v.dist,v.tension-25]);
  assert.equal(kit.heartbeat.turns,Math.max(2-i,0));
 }
 const [recovery,tension]=turns.pop();
 assert.ok(recovery>0&&tension>0);
 for(const [distance,load] of turns){
  approx(distance,recovery*1.2);approx(load,tension*.7);
 }
});

test('Lv.175 Ignion is a solo Ultra boss and can be landed with Lv.170 shop gear before unlocking the smith',async()=>{
 const gear={xp:RPG.xpForLevel(175),stats:[67,67,0,40],rod:'rodS18High',reel:'reelS18High',
  hat:'captainHat',shirt:'whiteTee',slots:['ancientRoyalCrown','poseidonManica','museNecklace',null]};
 const {live:v,hero}=await fight('화산왕 이그니온',gear,45005,'volcanoIsland');
 assert.equal(RPG.level(hero),175);
 assert.equal(RPG.goods[hero.rod].level,170);
 assert.equal(RPG.goods[hero.reel].level,170);
 assert.equal(v.assignedCatch.ultra,true);
 assert.ok(!v.assignedCatch.secondFish&&!v.assignedCatch.mega&&!v.assignedCatch.champion);
 const [won,age,reason]=play(v);
 assert.equal(won,true,reason);
 assert.ok(age>5&&age<120);
 assert.equal(v.assignedCatch.instantLandSource,undefined);
});

test('desktop mouse clicks shorter than one clock resolution are sampled once with no extra time',async()=>{
 const {live:v}=await fight('범고래');
 const {down,up,send}=bindControls(v);
 const mouse={pointerType:'mouse',isPrimary:true};
 v.fightAge=5;v.tension=45;
 const start=v.dist;
 down('reel',1,mouse);up(1,mouse);send('reel','click',1,1,mouse);
 assert.equal(v.holdingReel,false);
 v.advanceTo(120);
 assert.ok(v.dist<start,'first click completed one turn');
 const high=v.tension;
 down('drag',1,mouse);up(1,mouse);send('drag','click',1,1,mouse);
 v.advanceTo(140);
 assert.ok(v.tension<high,'first click removed tension');
 assert.equal(v.holdingDrag,false);
 approx(v.fightAge,5.04);
 down('power',1,mouse);up(1,mouse);
 assert.equal(v.charge,0);
 v.charge=v.powerCooldown();
 send('power','click',1,1,mouse);
 assert.equal(v.charge,v.powerCooldown(),'compatibility click did not repeat the hook');
});
test('desktop mouse cancellation, pause, and an immediate control switch cancel unprocessed taps',async()=>{
 for(const end of ['blur','pointercancel','lostpointercapture','pause','fish','switch']){
  const {live:v}=await fight('범고래');
  const {down,up,send}=bindControls(v),mouse={pointerType:'mouse',isPrimary:true};
  v.fightAge=5;v.tension=45;
  const start=v.dist;
  down('reel',1,mouse);
  if(end==='pointercancel'||end==='lostpointercapture')send('window',end,1,1,mouse);
  else up(1,mouse);
  if(end==='blur')send('window','blur',1);
  if(end==='pause')v.fishingPaused=true;
  if(end==='fish')v.assignedCatch={...v.assignedCatch};
  if(end==='switch')down('drag',1,mouse);
  v.advanceTo(120);
  if(end==='switch')up(1,mouse);
  v.fishingPaused=false;v.advanceTo(145);
  assert.ok(v.dist>=start,end);
  assert.equal(v.holdingReel,false);
  assert.equal(v.holdingDrag,false);
 }
});
test('desktop click-only activation works with no extra trigger after pointerdown',async()=>{
 const {live:v}=await fight('범고래');
 const {send}=bindControls(v);
 v.fightAge=5;v.tension=45;
 const start=v.dist;
 send('reel','click',1,0);v.advanceTo(120);
 assert.ok(v.dist<start);
 const high=v.tension;
 send('drag','click',1,0);v.advanceTo(140);
 assert.ok(v.tension<high);
 send('power','click',1,0);
 assert.equal(v.charge,0);
});
test('overlapping keys switch on the first press and resume only a still held continuous key',async()=>{
 const {live:v}=await fight('범고래');
 const {controls,send}=bindControls(v);
 const key=(id,code)=>controls.press(id,code,{timeStamp:v.last});
 const up=code=>controls.release(code,v.last);
 assert.ok(key('reel','Space'));assert.ok(v.holdingReel);
 assert.ok(key('drag','KeyD'));assert.ok(v.holdingDrag&&!v.holdingReel);
 assert.equal(v.$('powerValue').textContent,'사용 가능');
 assert.ok(key('power','KeyF'));assert.equal(v.charge,0);
 assert.ok(!v.holdingReel&&!v.holdingDrag);
 up('KeyF');assert.ok(v.holdingDrag&&!v.holdingReel);
 assert.equal(key('power','KeyF'),false);up('KeyF');
 assert.ok(v.holdingDrag);
 up('KeyD');assert.ok(v.holdingReel&&!v.holdingDrag);
 assert.ok(key('drag','KeyD'));up('Space');up('KeyD');
 assert.ok(!v.holdingReel&&!v.holdingDrag);
 assert.ok(key('reel','KeyA'));assert.ok(key('drag','KeyB'));
 send('window','blur',0);up('KeyB');
 assert.ok(!v.holdingReel&&!v.holdingDrag);
});
test('a short keyboard tap is sampled once and releasing the power key never fires another hook',async()=>{
 const {live:v}=await fight('범고래');
 const {controls}=bindControls(v);
 const start=v.dist;
 controls.press('reel','Space',{timeStamp:100});controls.release('Space',100);
 v.advanceTo(120);assert.ok(v.dist<start);
 controls.press('power','KeyF',{timeStamp:120});assert.equal(v.charge,0);
 controls.press('drag','KeyD',{timeStamp:120});v.charge=v.powerCooldown();
 controls.release('KeyD',120);controls.release('KeyF',120);
 assert.equal(v.charge,v.powerCooldown());
});
