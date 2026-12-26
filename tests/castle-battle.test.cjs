'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const page=read('index.html');
function part(a,b){
 const i=page.indexOf(a),j=page.indexOf(b,i);
 assert.ok(i>=0&&j>i,a);
 return page.slice(i,j);
}
const engine=new vm.Script([
 read('rpg/model.js'),read('rpg/crystal/combat.js'),read('rpg/castle/battle.js'),read('rpg/boss-skills.js'),
 part('function hookSecondKnight(){','function pouchResult('),
 part('function useSoulDrain(){','function syncFightButtons(){'),
 part('function controlsLocked(){','function drawCriticalStamp('),
 part('let criticalReel=null;','function sizeLabel('),
 part('function escapeReason(','function fishContact('),
 part('async function cast(){','function poly('),
 ';globalThis.rules={RPG,CastleBattle,CrystalCombat}'
].join('\n'));
const opponent=name=>({name,boss:true,mega:true,champion:true,kg:860,cm:203,score:8800,
 counterChance:.50,rushPower:1.5,megaPressure:1,burstDuration:12});
const ticket=name=>({...opponent(name),loc:'crystalCastle',hero:'nami',doubleHit:true,
 secondFish:opponent(name==='라울'?'뮤즈':'라울')});
async function fight(name='라울',trip){
 const nodes={},pendingSaves=new Set(),saved=[],rolls=[];
 const idle=()=>{},body={dataset:{},setAttribute:idle,removeAttribute:idle};
 const hero=trip?.hero??{hero:'nami',xp:30000,stats:[40,40,20,10],slots:[null,null,null,null],
  rod:'deepSeaRod',reel:'electricReel',jig:'j0',bag:{},condition:{rod:100,reel:100}};
 const assignedCatch=trip?.pair??ticket(name),speciesData={라울:{max:1000,power:4},뮤즈:{max:1000,power:4}};
 const live=vm.createContext({
  $:id=>nodes[id]??={hidden:true,classList:{contains:()=>false},style:{}},document:{body},
  BABA:{hero:()=>hero},Math:Object.assign(Object.create(Math),{random:()=>rolls.shift()??.99}),
  crypto:{randomUUID:()=>'wear'},gameApi:async action=>{assert.equal(action,'rpg')},
  activePlayId:'both',assignedCatch,currentLocation:'crystalCastle',speciesData,phase:'waiting',
  kingdomFish:{},lighthouseFish:{},fishPattern:()=>({frequency:2}),fishStyle:()=>'',getCatchImage:idle,
  time:6,fightAge:0,msgTime:0,fishingPaused:false,fishMotion:0,splashes:[],holdingReel:false,holdingDrag:false,
  cameraUpdate:idle,powerCooldown:()=>7,anglerStrength:()=>1,fishContact:()=>({x:10,y:10}),
  fightWearNotice:()=>'',fightVibration:idle,tone:idle,notice:idle,vibrate:idle,splash:idle,showMiss:idle,
  stopKingdomBell:idle,stopReelSounds:idle,missSignal:{hidden:true},calmMotion:{matches:true},
  powerPressUntil:0,powerKick:0,afterglowCharge:0,afterglowHero:null,resultReason:'',
  queueCatch:id=>pendingSaves.add(id),flushSaves:()=>saved.push(...pendingSaves),pendingSaves,
  renderSave:idle,victorySprite:idle,records:{},saving:false,localStorage:{setItem:idle},
  recordValue:r=>r.kg,officialRecordsKey:'test'
 });
 engine.runInContext(live);
 live.bite();
 await live.cast();
 live.fightAge=4;
 return {live,nodes,pendingSaves,saved,rolls,hero,assignedCatch};
}

test('castle counters roll once at 50% for any whale, double catch or knight, then check equipment',async()=>{
 const {live:v,hero}=await fight(),{CrystalCombat}=v.rules;
 const whale={name:'수정뿔고래',loc:'crystalCastle',boss:false};
 for(const f of [whale,{...whale,doubleHit:true,secondFish:whale},v.assignedCatch]){
  let draws=0;
  assert.equal(CrystalCombat.counter(f,hero,()=>{draws++;return .4999}),'reflect');
  assert.equal(draws,1);
  assert.equal(CrystalCombat.counter(f,hero,()=>.5),null);
  hero.slots[0]='crystalTiara_5';
  const rolls=[.4999,.0499,.4999,.05];
  assert.equal(CrystalCombat.counter(f,hero,()=>rolls.shift()),'guard');
  assert.equal(CrystalCombat.counter(f,hero,()=>rolls.shift()),'reflect');
  assert.equal(rolls.length,0);
  hero.slots[0]=null;
 }
});
test('both gates for aid are inclusive and a later trigger cannot repeat the cry',async()=>{
 for(const [health,remaining] of [[20,170],[90,44]]){
  const {live:v}=await fight(),{CastleBattle}=v.rules,f=v.assignedCatch;
  CastleBattle.summon(f,8,20.01,44.01,220);assert.equal(f.knights.calledAt,null);
  CastleBattle.summon(f,9,health,remaining,220);
  CastleBattle.summon(f,10,0);assert.equal(f.knights.calledAt,9);
  const node={hidden:true};CastleBattle.banner(node,f.knights,10);
  assert.equal(node.hidden,false);assert.match(node.textContent,/라울.*도와줘, 뮤즈!/);
  CastleBattle.banner(node,f.knights,12);assert.equal(node.hidden,true);
 }
});
for(const name of ['라울','뮤즈']){
 test(name+' calls while stunned, then landing switches targets without a save or second ticket',async()=>{
  const {live:v,pendingSaves,saved,assignedCatch:pair}=await fight(name),first=v.assignedCatch;
  assert.equal(v.fishEndurance,1);assert.equal(first.doubleHit,false);
  assert.throws(()=>v.rules.CastleBattle.complete(first));
  first.soulAttempts=1;first.soulBoost=true;first.soulResults=[true];first.electricResetAt=1;
  v.stunFish(5,'스턴');
  assert.equal(first.knights.calledAt,v.time);
  assert.equal(v.stunEnd,9);
  v.fishingPaused=true;v.update(10);v.fishingPaused=false;
  assert.equal(first.knights.calledAt,v.time);
  v.dist=.1;v.holdingReel=true;v.playerHealth=50;v.update(.05);
  const second=v.assignedCatch;
  assert.equal(v.phase,'fight');assert.equal(v.activePlayId,'both');
  assert.equal(v.fish.name,pair.secondFish.name);assert.equal(second.name,pair.secondFish.name);
  assert.equal(second.knights.stage,2);assert.equal(second.knights.calledAt,first.knights.calledAt);
  assert.equal(v.stunEnd,0);assert.equal(v.energy,100);assert.equal(v.fightAge,0);
  assert.ok(v.playerHealth<50);assert.equal(second.healthKit,first.healthKit);
  assert.equal(second.soulAttempts,1);assert.equal(second.soulBoost,true);assert.deepEqual(second.soulResults,[true]);
  assert.ok(second.electricResetAt!=null);assert.equal(pendingSaves.size,0);assert.deepEqual(saved,[]);
  v.fightAge=4;v.stunFish(5,'스턴');v.dist=.1;v.holdingReel=true;v.update(.05);
  assert.equal(v.phase,'outcome');assert.equal(v.resultWon,true);
  assert.equal(v.landedCatch.name,name);assert.equal(v.landedCatch.secondFish.name,pair.secondFish.name);
  assert.deepEqual(Object.keys(v.records).sort(),['라울','뮤즈']);
  v.finish(true);assert.deepEqual(saved,['both']);
 });
}
test('an instant first kill cannot queue either reward, and losing the second voids the pair',async()=>{
 const {live:v,pendingSaves,saved,rolls}=await fight('뮤즈');
 v.assignedCatch.healthKit.maxReady=true;v.charge=7;rolls.push(0,.8);v.usePower();
 assert.equal(v.energy,0);assert.equal(v.assignedCatch.knights.calledAt,v.time);
 assert.equal(pendingSaves.size,0);assert.deepEqual(saved,[]);
 v.advanceCriticalReel(5.1);
 assert.equal(v.phase,'fight');assert.equal(v.assignedCatch.name,'라울');
 assert.equal(v.assignedCatch.instantLandSource,undefined);assert.equal(v.energy,100);
 v.finish(false);assert.equal(v.resultWon,false);assert.equal(v.landedCatch,null);
 assert.equal(pendingSaves.size,0);assert.deepEqual(saved,[]);
});
test('two independent criticals settle the pair once, while a reflected instant kill settles neither',async()=>{
 for(const reflect of [true,false]){
  const {live:v,pendingSaves,saved,rolls}=await fight();
  for(const stage of [1,2]){
   v.fightAge=4;v.assignedCatch.healthKit.maxReady=true;v.charge=7;
   rolls.push(0,reflect&&stage===2?.2:.85);v.usePower();
   if(stage===2&&reflect)break;
   assert.equal(pendingSaves.size,stage===1?0:1);
   v.advanceCriticalReel(5.01);
  }
  assert.equal(v.phase,'outcome');assert.equal(v.resultWon,!reflect);
  if(reflect)assert.match(v.resultReason,/반사/);
  else assert.match(v.landedCatch.instantLandSource,/라울.*뮤즈/);
  assert.deepEqual(saved,reflect?[]:['both']);
 }
});

for(const loc of ['crystalGate','crystalCastle']){
 test(loc+' guarded stun leaves both sides free, including passive jig stuns',async()=>{
  const {live:v,hero,rolls,pendingSaves}=await fight();
  if(loc==='crystalGate')v.assignedCatch={loc,name:'유리 고래',boss:true,mega:true};
  hero.slots[0]=loc==='crystalGate'?'crystalTiara_8':'raulRing_5';
  v.runningFish=true;v.holdingDrag=true;v.tension=52;
  // Trigger the actual passive opening rush, its counter and a successful guard.
  v.assignedCatch.devil=v.assignedCatch.firstStun=true;
  rolls.push(.2,.01);v.update(.02);
  assert.equal(v.assignedCatch.guardedEffect,'stun');assert.equal(v.stunEnd,0);
  assert.equal(v.controlsLocked(),false);assert.equal(v.runningFish,true);
  assert.ok(v.tension>0);assert.equal(v.holdingDrag,true);
  assert.equal(pendingSaves.size,0);assert.equal(v.phase,'fight');
  if(loc==='crystalCastle')assert.equal(v.assignedCatch.knights.calledAt,null);
  // A later hit for which no counter activates still stuns the target.
  rolls.push(.9);v.stunFish(5,'파워후킹');
  assert.equal(v.stunEnd,v.fightAge+5);assert.equal(v.controlsLocked(),false);
 });
 test(loc+' guarding death cancels instant landing as well as reflected failure, retaining the ordinary MAX pull',async()=>{
  const {live:v,hero,rolls,pendingSaves,saved}=await fight();
  if(loc==='crystalGate')v.assignedCatch={loc,name:'유리 고래',boss:true,mega:true,healthKit:v.assignedCatch.healthKit};
  hero.slots[0]=loc==='crystalGate'?'crystalTiara_15':'museNecklace_11';
  const before=v.dist;
  v.assignedCatch.healthKit.maxReady=true;v.charge=7;
  rolls.push(0,.2,.01);v.usePower();
  assert.equal(v.assignedCatch.guardedEffect,'death');
  assert.equal(v.assignedCatch.instantLandSource,undefined);
  assert.equal(v.controlsLocked(),false);assert.equal(v.stunEnd,0);
  assert.equal(vm.runInContext('criticalReel',v),null);
  assert.equal(v.phase,'fight');assert.ok(v.dist>0&&v.dist<before);
  assert.equal(v.charge,0);assert.equal(pendingSaves.size,0);assert.deepEqual(saved,[]);
  if(loc==='crystalCastle')assert.equal(v.assignedCatch.knights.calledAt,null);
 });
}

test('one actual castle ticket plays through both rush schedules with reel and drag and settles only once',async()=>{
 const {RPG,waters,profiles}=vm.runInNewContext([
  read('rpg/model.js'),read('rpg/fish.js'),read('rpg/castle/species.js'),';({RPG,waters,profiles})'
 ].join('\n'));
 const account=RPG.fresh();RPG.command(account,'create','nami');
 account.crystalGateUnlocked=true;
 const hero=RPG.current(account);
 Object.assign(hero,{xp:RPG.xpForLevel(111),stats:[35,45,10,20],rod:'royalrod_2200_55_100_30_6',
  reel:'fusionReel_250_70_50_60_60',condition:{rod:100,reel:100}});
 const pair=RPG.roll(account,'crystalCastle',waters,profiles,()=>.6,false,()=>.5,'뮤즈');
 const {live:v,saved}=await fight(pair.name,{pair,hero});
 const rushed=new Set();
 for(let i=0;i<8000&&v.phase==='fight';i++){
  const rush=RPG.megaRush(v.assignedCatch,v.fightAge).inRush;
  if(rush)rushed.add(v.assignedCatch.name);
  v.holdingDrag=rush?v.tension>26:v.tension>65;
  v.holdingReel=!v.holdingDrag;
  if(v.fightAge>=3)v.charge=Math.min(7,v.charge+.05);
  if(v.charge>=7)v.usePower();
  if(v.assignedCatch.knights.stage===1)assert.equal(saved.length,0);
  v.update(.05);
 }
 assert.equal(v.resultWon,true,JSON.stringify({distance:v.dist,reason:v.resultReason}));
 assert.deepEqual([...rushed],['뮤즈','라울']);
 assert.deepEqual(saved,['both']);
 RPG.land(account,v.landedCatch);assert.equal(account.crystalCastleUnlocked,true);
});

// Keep the line away from escape and snap thresholds while the real fight clock runs.
function advance(v,frames){
 for(let i=0;i<frames;i++){
  v.tension=35;v.dist=100;
  v.update(.05);
 }
 assert.equal(v.phase,'fight');
}
function close(actual,expected){assert.ok(Math.abs(actual-expected)<1e-6,actual+' vs '+expected)}

for(const [name,doubleHit] of [['라울',false],['뮤즈',true]]){
 test(name+' launches once on an unstunned rush, dealing 20% extra over three active seconds',async()=>{
  const {live:v}=await fight(name);
  // A non-boss ticket with the same rush schedule isolates the ordinary HP drain.
  const pair={...ticket(name),boss:false,doubleHit};
  if(!doubleHit)delete pair.secondFish;
  const {live:ordinary}=await fight(name,{pair});
  const extra=()=>ordinary.playerHealth-v.playerHealth;
  const step=n=>{advance(v,n);advance(ordinary,n)};
  for(const x of [v,ordinary])x.stunFish(.25,'스턴');
  const run=v.assignedCatch.knights;
  step(4);assert.ok(!run.weapon);
  step(2);assert.equal(run.weapon.name,name);
  const launch=run.weapon.launchedAt;
  step(13);assert.equal(run.weapon.damage,null);close(extra(),0);
  v.fishingPaused=true;v.update(10);v.fishingPaused=false;
  assert.equal(run.weapon.launchedAt,launch);assert.equal(run.weapon.damage,null);
  step(4);
  const age=run.weapon.damage.age;
  close(age,v.time-launch-.8);
  step(30);close(extra(),v.playerMaxHealth*(age+1.5)*.2/3);
  const hp=v.playerHealth;
  v.fishingPaused=true;v.update(10);v.fishingPaused=false;v.update(0);
  close(v.playerHealth,hp);
  step(32);assert.equal(run.weapon,null);close(extra(),v.playerMaxHealth*.2);
  // A second burst by the same guard must not fire again.
  v.fightAge=ordinary.fightAge=16.8;
  step(20);assert.equal(v.runningFish,true);assert.equal(run.weapon,null);
  close(extra(),v.playerMaxHealth*.2);
  assert.ok(!ordinary.assignedCatch.knights);
 });
 test(name+' projectile survives an early handoff and the other guard gets a fresh attack',async()=>{
  const {live:v,saved}=await fight(name);
  advance(v,1);
  v.finish(true);
  const second=v.assignedCatch;
  assert.equal(second.knights.stage,2);
  advance(v,20);
  assert.equal(second.knights.weapon.name,name);
  assert.ok(second.knights.weapon.damage.age>0);
  advance(v,58);assert.equal(second.knights.weapon,null);
  advance(v,4);assert.equal(second.knights.weapon.name,second.name);
  assert.equal(second.knights.weapon.damage,null);
  assert.deepEqual(saved,[]);
 });
}

test('an instant kill cancels the active weapon before the automatic retrieval',async()=>{
 const {live:v,rolls,saved}=await fight();
 advance(v,21);assert.ok(v.assignedCatch.knights.weapon.damage.age>0);
 v.assignedCatch.healthKit.maxReady=true;v.charge=7;rolls.push(0,.8);v.usePower();
 assert.equal(v.assignedCatch.knights.weapon,null);
 const hp=v.playerHealth;
 v.advanceCriticalReel(5.1);
 assert.equal(v.assignedCatch.knights.stage,2);
 advance(v,20);close(v.playerHealth,hp);assert.deepEqual(saved,[]);
});

let canvas;
try{canvas=require('@napi-rs/canvas')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
test('weapons and cracks render on both sides, stay fixed and clear after three seconds',{skip:!canvas},()=>{
 const {CastleWeapon,CastleBattle}=vm.runInNewContext(
  ['boss-skills','castle/battle','castle/weapon'].map(file=>read('rpg/'+file+'.js')).join('\n')+
  '\n;({CastleWeapon,CastleBattle})',{
   document:{createElement:()=>canvas.createCanvas(1,1)},Path2D:canvas.Path2D,
   Math:Object.assign(Object.create(Math),{random:()=>assert.fail('cosmetic frame used a game roll')})
  });
 for(const [w,h,reduced] of [[360,780,false],[844,390,true]]){
  const surface=canvas.createCanvas(w,h),ctx=surface.getContext('2d');
  for(const name of ['라울','뮤즈']){
   const f=CastleBattle.begin(ticket(name),0),run=f.knights;
   CastleBattle.launch(f,0);
   function frame(time){
    ctx.clearRect(0,0,w,h);
    CastleBattle.advanceWeapon(run,time);
    if(run.weapon)CastleWeapon.draw(ctx,w,h,time,run.weapon,reduced);
    assert.equal(ctx.globalAlpha,1);
    return ctx.getImageData(0,0,w,h).data;
   }
   assert.ok(frame(.52).some(Boolean));
   const pixels=frame(1.7),x=Math.round(w/2+(name==='라울'?-1:1)*Math.min(w,h)*.115);
   const center=4*(Math.round(h*.47)*w+x);
   assert.ok(pixels.slice(center-32,center+32).some(Boolean));
   assert.deepEqual(frame(3.2),pixels);
   assert.ok(frame(3.7).some(Boolean));
   assert.ok(!frame(3.81).some(Boolean));
  }
 }
});

test('MAX against a Mega boss uses its lower cap before the existing counter and guard rolls',async()=>{
 for(const [wing,cap] of [[null,.40],['strike',.55]]){
  for(const roll of [cap-1e-8,cap]){
   const hero={hero:'nami',xp:30000,stats:[40,40,20,10],slots:['queenMirror_13_27',null,null,null],
    wing,rod:'fusionRod_2400_70_150_60_60',reel:'rainbowReel',jig:'scholarJig',condition:{rod:100,reel:100}};
   const {live:v,rolls}=await fight('라울',{hero});
   v.assignedCatch.healthKit.maxReady=true;v.charge=7;
   const start=v.dist;
   // At the boundary the roll must fail, so no counter can cancel the effect.
   rolls.push(roll,.2,.01);
   v.usePower();
   assert.equal(v.assignedCatch.guardedEffect,roll<cap?'death':undefined);
   assert.equal(v.assignedCatch.instantLandSource,undefined);
   assert.ok(v.dist<start);
   assert.equal(v.phase,'fight');
  }
 }
});
