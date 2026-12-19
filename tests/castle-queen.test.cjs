'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html');
const camera=html.slice(html.indexOf('function cameraUpdate(dt)'),html.indexOf('let reelNext='));
const lines=['여기는 허락된 자만 들어올 수 있습니다…','우리 기사들이…','일단 들어오세요.'];

function game({cleared=false,admin=false,reduced=false}={}){
 const noop=()=>{},nodes=new Map(),state={crystalCastleUnlocked:cleared};
 const el=key=>{
  if(!nodes.has(key))nodes.set(key,{hidden:true,dataset:{},append:noop,addEventListener:noop,
   replaceChildren:noop,focus:noop,hasAttribute:()=>false,showModal(){this.open=true},close(){this.open=false},
   querySelector:sel=>el(sel[0]==='#'?sel.slice(1):key+sel)});
  return nodes.get(key);
 };
 el('location').value='crystalCastle';el('body').dataset.phase='outcome';
 const BABA={shopState:()=>state,testPlay:admin?{}:null};
 const v=vm.createContext({BABA,document:{body:el('body'),getElementById:el,createElement:el,
  querySelector:()=>null,addEventListener:noop},window:{dispatchEvent:noop},Event:class{},
  MutationObserver:class{constructor(fn){v.checkWelcome=fn}observe(){}},queueMicrotask:fn=>fn(),
  RPG:{crystalRecipes:{}},CastleScene:{queenReady:()=>true},phase:'outcome',resultAge:0,resultWon:true,
  currentLocation:'crystalCastle',landedCatch:{loc:'crystalCastle',boss:true},calmMotion:{matches:reduced},
  castAge:0,criticalReel:null,updateAfterglow:noop,animateTackle:noop,animateCamera:noop,powerKick:0,
  gateOpen:true,openingGate:()=>false,results:0,openResult(){v.results++;v.phase='menu'}
 });
 vm.runInContext(read('rpg/castle/court.js')+'\n'+camera+'\nBABA.syncCrystalCourt=setupCrystalCourt({BABA,RPG})',v);
 const sync=BABA.syncCrystalCourt;
 return {v,el,state,sync,button:el('queenGreeting'),words:el('queenGreetingstrong')};
}

test('first victory introduces the queen, then the existing audience opens only on the menu',()=>{
 const {v,el,state,sync,button,words}=game();
 sync.beginLanding();
 state.crystalCastleUnlocked=true;sync(true);
 v.cameraUpdate(2);assert.ok(button.hidden);
 v.cameraUpdate(.1);assert.equal(words.textContent,lines[0]);
 v.cameraUpdate(3.21);assert.equal(words.textContent,lines[1]);
 v.cameraUpdate(1.91);assert.equal(words.textContent,lines[2]);
 assert.equal(v.results,0);assert.ok(!el('crystalCourt').open);
 v.cameraUpdate(2.21);assert.ok(button.hidden);assert.equal(v.results,1);
 el('body').dataset.phase='menu';v.checkWelcome();
 assert.ok(el('crystalCourt').open);assert.match(el('courtSpeech').textContent,/^어서 오세요/);
 el('courtReplay').onclick();
 for(const text of lines){assert.equal(el('courtSpeech').textContent,text);el('courtNext').onclick()}
 assert.match(el('courtSpeech').textContent,/^어서 오세요/);
 sync.beginLanding();assert.equal(sync.introduceQueen,false);
});

test('an unlocked account skips the introduction across sessions, with one preview per admin session',()=>{
 for(let i=0;i<2;i++){
  const live=game({cleared:true});
  live.sync.beginLanding();live.v.cameraUpdate(2.3);
  assert.equal(live.v.results,1);assert.ok(live.button.hidden);
  const {v,sync,button,words}=game({cleared:true,admin:true,reduced:true});
  sync.beginLanding();v.cameraUpdate(.5);
  for(const text of lines){
   assert.equal(button.hidden,false);assert.equal(words.textContent,text);
   button.onclick();v.cameraUpdate(.02);
  }
  assert.ok(button.hidden);assert.equal(v.results,1);
  sync.beginLanding();assert.equal(sync.introduceQueen,false);
 }
});

test('losses and normal landings do not greet the party or consume the first visit',()=>{
 for(const win of [false,true]){
  const {v,sync,button}=game();
  v.resultWon=win;v.landedCatch=win?{loc:'crystalCastle',boss:false}:null;
  v.cameraUpdate(2.3);assert.equal(v.results,1);assert.ok(button.hidden);
  sync.beginLanding();assert.equal(sync.introduceQueen,true);
 }
});
