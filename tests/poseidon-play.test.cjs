'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
function code(a,b){
  const start=html.indexOf(a),end=html.indexOf(b,start);
  assert.ok(start>=0&&end>start,a);
  return html.slice(start,end);
}
const logic=[
  read('rpg/model.js'),read('rpg/fish-labels.js'),read('rpg/poseidon/play.js'),
  code('function escapeRank(s){','function kstMonth(){'),
  code('function fightWearNotice(', 'let megaWarning='),
  code('function escapeReason(', 'function fishContact('),
  code('function controlsLocked(){','function counterSkill('),
  code('async function flushSaves(){','// One cast. Fish-specific timers'),
  code('function templeCaught(','function gemResult('),
  code('function openResult(){','function showFinalResult(){'),
  code('function recordValue(r){','function updateRecords(){'),
  code('async function cast(){','function poly('),
  code('let criticalReel=null;','function sizeLabel(')
].join('\n');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const names=['백옥참돔','물결관줄돔','진주꽃감성돔'];
const fish=stage=>({name:names[stage-1],stage,kg:21,cm:160,score:3700,loc:'poseidonSea',
  champion:true,hero:'nami',castReel:'electricReel',mega:stage===2});

function trip(){
  const nodes={},sounds=[],saves=[],menus=[],pendingSaves=new Set();
  const kit={elapsed:18,next10:20,next15:30,hebeAttemptsLeft:0,maxReady:true};
  const hero={hero:'nami',stats:[20,30,10,25],slots:[null,null,null,null],xp:20000,
    rod:'electricRod',reel:'electricReel',jig:'fullMoonJig',bag:{}};
  const live=vm.createContext({
    $:id=>nodes[id]??={style:{},hidden:true,textContent:'',classList:{contains:()=>false,add(){}}},
    document:{body:{dataset:{}},hidden:false},boardScroller:{scrollTop:150},
    BABA:{hero:()=>hero,shopState:()=>({}),showNextTreasure(){},notifyTreasure(){}},
    openingGate:()=>false,saving:false,needsLogin:false,saveState:'',pendingSaves,memoryOnly:new Set(),memberId:'player',
    records:{},localStorage:{setItem(){}},officialRecordsKey:'test',roadStage:{open:false},
    loadPending(){},renderSave(){},refreshTreasureNews(){},refreshRank(){},victorySprite(){},
    queueCatch:id=>pendingSaves.add(id),forgetPending:id=>pendingSaves.delete(id),
    gameApi:async(action,{playId})=>{
      if(action!=='saveCatch')throw Error(action);
      saves.push(playId);
      if(live.offline)throw Error('연결 실패');
      const stage=Number(playId);
      if(stage===3)live.BABA.hero().poseidonEncountered=true;
      return stage===3?{poseidonStage:3,poseidonComplete:true}:
        {poseidonStage:stage,nextPlayId:String(stage+1),nextFight:{...fish(stage+1),hero:live.BABA.hero().hero}};
    },
    currentLocation:'poseidonSea',phase:'fight',fightAge:22,time:25,holdingReel:true,holdingDrag:false,
    templeRun:{catches:[],receipt:null,carry:null,scene:null},templeDeparted:false,
    activePlayId:'1',assignedCatch:{...fish(1),healthKit:kit},fish:{name:names[0]},
    playerHealth:76.5,playerMaxHealth:125,charge:6.4,tension:73.5,energy:0,
    resultAge:0,resultReason:'',vibrationFocused:true,fishingPaused:false,
    msgTime:0,bitePulse:0,splashes:[],lighthouseFish:{},kingdomFish:{},
    speciesData:Object.fromEntries(names.map(n=>[n,{max:60,power:3}])),
    fishStyle:()=>'',fishPattern:()=>({frequency:1}),getCatchImage(){},fishContact:()=>({x:1,y:1}),fightVibration(){},
    cameraUpdate(){},stopKingdomBell(){},stopReelSounds(){},tone:k=>sounds.push(k),vibrate(){},
    notice(){},splash(){},tickHealthGear(){},spendFightHealth(){},anglerStrength:()=>1,powerCooldown:()=>5,
    showMenu:(title,copy)=>{menus.push({title,copy});live.phase='menu'},
    showFinalResult:()=>{live.phase='menu'}
  });
  vm.runInContext(logic,live);
  async function land(){
    live.finish(true);
    await tick();
    live.openResult();
    if(live.phase==='waiting')live.update(.86);
  }
  return {live,nodes,kit,sounds,menus,saves,land};
}

test('the next two bites hook automatically and preserve health, tension, status clocks, charge and electric use',async()=>{
  const {live:v,kit,land,saves}=trip();
  v.assignedCatch.electricResetAt=0;
  for(const stage of [2,3]){
    const before=[v.playerHealth,v.playerMaxHealth,v.tension,v.charge];
    await land();
    assert.equal(v.assignedCatch.stage,stage);
    assert.equal(v.phase,'fight');
    assert.deepEqual([v.playerHealth,v.playerMaxHealth,v.tension,v.charge],before);
    assert.equal(v.assignedCatch.healthKit,kit);
    assert.equal(v.assignedCatch.electricResetAt,0);
    assert.equal(v.energy,100);
    assert.equal(v.fightAge,0);
    v.tension=51;v.charge=2;v.playerHealth=30;kit.elapsed+=7;
  }
  assert.deepEqual(saves,['1','2']);
  v.finish(false);
  assert.equal(v.templeRun,null);
  assert.match(v.resultReason,/2마리/);
  v.openResult();assert.equal(v.phase,'menu');
  assert.deepEqual(saves,['1','2']);
});

test('the three Poseidon fights share one witch rewind and one separate electric reset',async()=>{
  const {live:v,land,saves}=trip();
  Object.assign(v.BABA.hero(),{hat:'witchHat',shirt:'witchCloak',xp:vm.runInContext('RPG.xpForLevel(150)',v)});
  v.bite();await v.cast();
  const kit=v.assignedCatch.healthKit;
  function exceed(){
    v.fightAge=4;v.holdingDrag=v.holdingReel=false;v.tension=100;
    v.update(.05);
  }
  exceed();
  assert.equal(v.tension,30);assert.equal(kit.rewindUsed,true);
  assert.equal(v.assignedCatch.rewindUntil,v.fightAge+2);
  assert.equal(v.assignedCatch.electricResetAt,undefined);
  await land();
  assert.equal(v.assignedCatch.stage,2);assert.equal(v.assignedCatch.healthKit,kit);
  assert.equal(v.assignedCatch.rewindUntil,undefined);
  exceed();
  assert.equal(v.tension,0);
  const electricAt=v.assignedCatch.electricResetAt;
  assert.equal(electricAt,v.fightAge);
  await land();
  assert.equal(v.assignedCatch.stage,3);assert.equal(v.assignedCatch.healthKit,kit);
  assert.equal(v.assignedCatch.electricResetAt,electricAt);
  exceed();
  assert.equal(v.phase,'outcome');assert.equal(v.templeRun,null);
  assert.deepEqual(saves,['1','2']);
});

test('save failures and hidden tabs cannot skip the wait for a valid third receipt',async()=>{
  const {live:v,land,nodes,saves}=trip();
  await land();await land();
  v.offline=true;await land();
  assert.equal(v.phase,'outcome');assert.equal(v.templeRun.scene,null);
  assert.equal(nodes.templeRetry.hidden,false);
  v.offline=false;v.document.hidden=true;
  nodes.templeRetry.onclick();await tick();v.openResult();
  assert.equal(v.phase,'outcome');assert.equal(v.templeRun.scene,null);
  v.document.hidden=false;v.openResult();
  assert.equal(v.assignedCatch.divine,true);
  assert.equal(v.activePlayId,null);
  assert.equal(v.templeRun.catches.length,3);
  assert.deepEqual(saves,['1','2','3','3']);
});

for(const control of ['drag','reel','power']){
  test('first charge breaks the line despite an unused electric reset and '+control+', followed by all lines and the departure',async()=>{
    const {live:v,nodes,sounds,menus,saves,land}=trip();
    await land();await land();await land();
    assert.equal(v.assignedCatch.divine,true);
    assert.equal(v.assignedCatch.healthKit.maxReady,true);
    assert.equal(v.assignedCatch.electricResetAt,undefined);
    assert.equal(v.activePlayId,null);
    v.finish(true);assert.equal(v.phase,'fight');
    const parts=[],words=[];
    for(let i=0;i<600&&v.phase==='fight';i++){
      v.holdingDrag=control==='drag';v.holdingReel=control==='reel';
      if(control==='power'){v.charge=9;v.usePower()}
      v.update(.05);
      if(!v.templeRun)break;
      const scene=v.templeRun.scene;
      if(scene.part!==parts.at(-1)){
        parts.push(scene.part);
        if(scene.part==='rush'){
          const at=v.fightAge;
          v.fishingPaused=true;v.update(60);v.fishingPaused=false;
          assert.equal(v.fightAge,at);
        }
      }
      if(scene.part==='snap'){
        assert.equal(v.tension,110);
        assert.equal(nodes.templeVoice.hidden,false);
        assert.match(nodes.templeWords.textContent,/줄이 터졌다/);
      }
      if(scene.part==='speech'){
        assert.equal(nodes.templeSpeaker.textContent,'포세이돈');
        assert.equal(nodes.templeVoice.hidden,false);
        assert.equal(scene.rise,1);
        assert.equal(scene.opacity,1);
        if(words.at(-1)!==nodes.templeWords.textContent)words.push(nodes.templeWords.textContent);
      }
    }
    assert.deepEqual(parts,['rise','fight','rush','snap','speech','depart']);
    assert.deepEqual(words,['크크크… 어리석은 인간들이여.','감히 바다의 신을 낚으려 했느냐?','줄만 끊어진 걸 다행으로 여겨라.']);
    assert.equal(sounds.filter(s=>s==='snap').length,1);
    assert.deepEqual(saves,['1','2','3']);
    assert.equal(v.phase,'menu');
    assert.equal(v.templeRun,null);assert.equal(v.assignedCatch,null);
    assert.equal(v.templeDeparted,true);
    assert.equal(nodes.templeVoice.hidden,true);
    assert.equal(menus.length,1);
    assert.match(menus[0].copy,/3마리.*경험치 \+9/);
    assert.doesNotMatch(menus[0].copy,/항해일지|마지막 기록/);
    for(const name of names)assert.ok(menus[0].copy.includes(name));
  });
}

test('only a prior clear by this hero skips the finale, after all three catches are saved',async()=>{
  const {live:v,nodes,land,menus,saves,sounds}=trip();
  const layers=[];
  let treasures=0;
  v.BABA.showNextTreasure=()=>treasures++;
  v.$('location').value='poseidonSea';
  Object.assign(v,{
    phase:'menu',startNavigation:0,pendingCast:null,quotaRemaining:3,
    FightRig:{prepareGear(){}},gearArt(){},anglerSprites(){},syncHarborMusic(){},updateSpot(){},
    setTimeout,clearTimeout,
    PoseidonSea:{async prepare(){layers.push('sea');return true}},
    SeaGod:{async prepare(){layers.push('lord');return true}}
  });
  vm.runInContext(code('async function start(){','async function cast(){'),v);
  async function enter(){
    await v.start();
    assert.equal(v.phase,'ready');
    v.phase='fight';v.activePlayId='1';v.assignedCatch={...fish(1),hero:v.BABA.hero().hero};
  }
  await enter();
  await land();await land();await land();
  assert.equal(v.BABA.hero().poseidonEncountered,true);
  assert.equal(v.assignedCatch.divine,true);
  v.update(20.5);
  assert.equal(v.phase,'menu');

  await enter();
  assert.deepEqual(layers,['sea','lord','sea']);
  await land();await land();
  assert.equal(v.assignedCatch.stage,3);
  v.offline=true;await land();
  assert.equal(v.phase,'outcome');
  assert.equal(menus.length,1);
  assert.equal(nodes.templeRetry.hidden,false);
  v.offline=false;nodes.templeRetry.onclick();await tick();
  const soundCount=sounds.length;
  v.openResult();
  assert.equal(sounds.length,soundCount);
  assert.equal(v.phase,'menu');
  assert.equal(v.templeRun,null);
  assert.equal(v.assignedCatch,null);
  assert.equal(v.document.body.dataset.divine,undefined);
  assert.equal(nodes.templeStage.hidden,true);
  assert.equal(nodes.templeVoice.hidden,true);
  assert.equal(treasures,2);
  assert.equal(menus.length,2);
  assert.deepEqual(menus[1],menus[0]);
  assert.deepEqual(saves,['1','2','3','1','2','3','3']);

  const other={...v.BABA.hero(),hero:'robin',poseidonEncountered:false};
  v.BABA.hero=()=>other;
  await enter();
  assert.deepEqual(layers,['sea','lord','sea','sea','lord']);
  await land();await land();await land();
  assert.equal(v.assignedCatch.divine,true);
});

test('the temple waits for both illustrated layers before casting and ignores stale navigation',async()=>{
  const snippet=code('async function start(){','async function cast(){');
  const checks=[],failures=[],nodes={location:{value:'poseidonSea'},start:{textContent:'낚시 시작'}};
  const RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
  const hero={hero:'nami',xp:RPG.xpForLevel(99)};
  let ready=false;
  const api=vm.runInNewContext(snippet+'\n;({start,phase:()=>phase})',{
    $:id=>nodes[id]??={classList:{add(){}},textContent:''},BABA:{hero:()=>hero,shopState:()=>({})},
    RPG,phase:'menu',startNavigation:0,boardScroller:{scrollTop:31},
    needsLogin:false,FightRig:{prepareGear(){}},gearArt(){},anglerSprites(){},victorySprite(){},
    saving:false,pendingCast:null,pendingSaves:new Set(),quotaRemaining:1,notice(){},syncHarborMusic(){},
    renderSave(){},updateSpot(){},document:{body:{dataset:{}}},
    showStartProblem:(...args)=>failures.push(args),setTimeout,clearTimeout,
    PoseidonSea:{async prepare(){checks.push('sea');return true}},
    SeaGod:{async prepare(){checks.push('lord');return ready}}
  });
  await api.start();
  assert.deepEqual(checks,['sea','lord']);
  assert.equal(api.phase(),'menu');
  assert.match(failures[0][0],/불러오지/);
  ready=true;
  const pending=api.start();nodes.location.value='rocks';await pending;
  assert.equal(api.phase(),'menu');
  assert.equal(nodes.start.textContent,'낚시 시작');
  nodes.location.value='poseidonSea';await api.start();
  assert.equal(api.phase(),'ready');
  assert.equal(failures.length,1);
});
