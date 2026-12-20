'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const page=read('index.html');
function part(from,to){
 const start=page.indexOf(from),end=page.indexOf(to,start);
 assert.ok(start>=0&&end>start,from);
 return page.slice(start,end);
}
const script=new vm.Script([
 read('rpg/model.js'),read('rpg/admin/test-play.js'),read('rpg/poseidon/play.js'),
 part('function templeCaught(', "$('templeRetry').onclick"),
 part('function paintFightMeters(', 'function poly('),
 part('async function start(){','async function cast(){'),
 'globalThis.profile=createAdminTestProfile(RPG);globalThis.hero=RPG.current(profile);'
].join('\n'));

function lobby(testPlay){
 const nodes={},layers=[],menus=[],calls=[],noop=()=>{};
 const v=vm.createContext({
  $:id=>nodes[id]??={style:{},classList:{add:noop},textContent:''},
  BABA:{testPlay,hero:()=>v.hero,shopState:()=>v.profile,showNextTreasure:noop},
  document:{body:{dataset:{}},hidden:false},boardScroller:{scrollTop:0},setTimeout,clearTimeout,
  phase:'menu',startNavigation:0,saving:false,needsLogin:false,pendingCast:null,quotaRemaining:3,
  pendingSaves:new Set(),records:{},fishingPaused:false,vibrationFocused:true,holdingReel:false,holdingDrag:false,
  FightRig:{prepareGear:noop},gearArt:noop,anglerSprites:noop,victorySprite:noop,
  syncHarborMusic:noop,updateSpot:noop,renderSave:noop,notice:noop,stopReelSounds:noop,tone:noop,vibrate:noop,
  tickHealthGear:noop,gameApi:action=>calls.push(action),queueCatch:id=>calls.push(id),cast:()=>calls.push('cast'),
  PoseidonSea:{async prepare(){layers.push('sea');return true}},
  SeaGod:{async prepare(){layers.push('god');return true}},
  showMenu(title,body){menus.push(title+' '+body);v.phase='menu'}
 });
 script.runInContext(v);
 v.$('location').value='poseidonSea';
 return {v,layers,menus,calls};
}

test('admin Poseidon preview runs the finale even after a prior clear, with no trip or landing',async()=>{
 const {v,layers,menus,calls}=lobby({bossAt:spot=>spot==='poseidonSea'?'포세이돈':null});
 v.hero.poseidonEncountered=true;
 const before=JSON.stringify(v.profile);
 await v.start();
 assert.deepEqual(layers,['sea','god']);
 assert.equal(v.phase,'fight');
 assert.equal(v.templeRun.preview,true);
 assert.equal(v.templeRun.catches.length,0);
 assert.equal(v.assignedCatch.divine,true);
 assert.equal(v.activePlayId,null);
 const parts=new Set();
 for(let i=0;i<250&&v.phase==='fight';i++){
  parts.add(v.templeRun.scene.part);
  v.templeFrame(.1);
  if(v.templeRun?.scene.part==='snap'){
   assert.equal(v.$('tensionText').textContent,'110%');
   assert.equal(v.$('tensionBar').style.transform,'scaleX(1)');
   assert.equal(v.$('tensionBar').style.transitionDuration,'0s');
  }
 }
 assert.deepEqual([...parts],['rise','fight','rush','snap','speech','depart']);
 assert.equal(v.phase,'menu');
 assert.equal(v.templeRun,null);
 assert.equal(menus.length,1);
 assert.doesNotMatch(menus[0],/3마리 저장|경험치 \+/);
 assert.deepEqual(calls,[]);
 assert.equal(v.quotaRemaining,3);
 assert.equal(v.pendingSaves.size,0);
 assert.deepEqual(v.records,{});
 assert.equal(JSON.stringify(v.profile),before);
});

test('ordinary Poseidon trips still wait for a cast, including the unforced test mode',async()=>{
 for(const mode of [null,{bossAt:()=>null}]){
  const {v,calls}=lobby(mode);
  await v.start();
  assert.equal(v.phase,'ready');
  assert.equal(v.templeRun.scene,null);
  assert.ok(!v.templeRun.preview);
  assert.equal(v.assignedCatch,null);
  assert.deepEqual(calls,[]);
 }
});
