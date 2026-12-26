'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html');
const gear={hat:'ignionHat',shirt:'ignionShirt',pants:'ignionPants',boots:'ignionBoots'};
function section(first,last){
 const start=html.indexOf(first),end=html.indexOf(last,start);
 assert.ok(start>=0&&end>start,first);
 return html.slice(start,end);
}
function stage(){
 const idle=()=>{},glows=[],paint=[],c={hero:'luffy',wing:'strike',xp:1e10,...gear};
 const ctx={save:idle,restore:idle,translate:idle,rotate:idle,drawImage:idle,setTransform:idle,clearRect:idle};
 const v=vm.createContext({
  BABA:{hero:()=>c,assets:{}},ctx,time:1,phase:'ready',currentLocation:'volcanoIsland',calmMotion:{matches:true},
  paintAngler:idle,drawRod:idle,landedCatch:null,
  FightRig:{rodFinish:idle,royalRodImage:idle,reelGlow:idle,equipmentColor:idle},
  BabaArt:{image:src=>({src,naturalWidth:260,naturalHeight:780}),ready:()=>true,
   material(img,scene,strength,dye){if(dye)paint.push(dye);return img}},
  CaptainAura:{draw(...args){glows.push(args)}},Image:class{width=280;height=146}
 });
 const {RPG,WingArt,GlacierTailor}=vm.runInContext([
  read('rpg/model.js'),read('rpg/glacier/tailor.js'),read('rpg/wings/art.js'),
  section('let equippedView;','function drawStage('),
  '({RPG,WingArt,GlacierTailor})'
 ].join('\n'),v);
 function draw(p){
  paint.length=glows.length=0;
  v.drawFigure({hero:c.hero,x:120,ground:280,lift:0,baseline:1,width:100,height:210,img:{},...p});
  return paint[0];
 }
 return {c,v,draw,RPG,WingArt,ignion:GlacierTailor.ignion,glows};
}
test('four Ignion pieces select the same wardrobe for standby, cast, landing and first-person grips',()=>{
 const {c,v,draw,RPG,ignion}=stage();
 for(const hero of Object.keys(RPG.heroes)){
  c.hero=hero;v.phase='ready';
  assert.equal(draw({original:true}),ignion.coat[hero]);
  v.phase='waiting';
  for(let frame=0;frame<4;frame++){
   const cell={inStrip:true,frame,sourceWidth:170};
   assert.equal(draw(cell),ignion.dyeFor({...cell,hero}));
  }
  assert.equal(draw({}),ignion.dyeFor({hero}));
  v.phase='outcome';
  assert.equal(draw({front:true,victory:true}),ignion.front[hero]);
  const sleeves=v.gearArt().sleeves;
  assert.equal(sleeves,ignion.sleeves[hero]);
  assert.ok(!sleeves.snow);
  for(const key of ['grip','staff','painted','support'])assert.equal(typeof sleeves[key],'function');
 }
});
test('the red contour covers both the sprite and the feather tips, and turns off with any missing piece',()=>{
 const {c,draw,glows,v,WingArt}=stage();
 const img={},wing={id:'strike',img:{width:280,height:146},span:240,height:135,dx:0,dy:-160,roll:0,turn:0};
 for(const front of [true,false]){
  wing.front=front;draw({img,wing,front,original:true});
  assert.equal(glows.length,2);
  assert.equal(glows[0][8],wing.img);assert.equal(glows[0][3],wing.span);
  assert.equal(glows[1][8],img);
 }
 function cabin(){
  glows.length=0;
  WingArt.cabin({getContext:()=>v.ctx},c,{complete:true,naturalWidth:225,naturalHeight:450},
   {left:50,right:200,bottom:350,width:150,height:300},{left:0,top:0,width:500,height:400,bottom:400},
   {left:300,top:0},1,()=>{});
 }
 cabin();assert.equal(glows.length,1);assert.equal(glows[0][6],true);
 for(const slot of Object.keys(gear)){
  c[slot]=null;
  assert.equal(draw({wing,original:true}),undefined);
  assert.equal(glows.length,0);assert.equal(v.gearArt().sleeves,undefined);
  cabin();assert.equal(glows.length,0);
  c[slot]=gear[slot];
 }
});
test('Ignion replaces only the two forearms below the palms with its own scales',()=>{
 const {v}=stage(),regions=[],clears=[],drawn=[];
 v.gearArt().sleeves.painted({
  canvas:{width:941,height:1670},save(){},restore(){},beginPath(){},clip(){},transform(){},
  rect(x,y,w,h){regions.push([x,y,w,h])},
  clearRect(x,y,w){clears.push([x,y,w])},
  drawImage(img,sx,sy,sw,sh,dx,dy,dw,dh){
   assert.equal(img.src,'rpg/hands/sleeves/ignion.webp');
   assert.ok(sw>0&&sh>0&&dw>0&&dh>0);
   drawn.push(regions.length);
  }
 });
 assert.deepEqual(regions,[[0,0,470,1670],[470,0,471,1670]]);
 assert.deepEqual(clears.map(([x,,w])=>[x,w]),[[0,470],[470,471]]);
 assert.ok(clears.every(([,y])=>y>=300&&y<420),'palms must survive, original cuffs must not');
 assert.deepEqual([...new Set(drawn)],[1,2]);
});
test('the locker and crew pictures discard stale Ignion portraits after an outfit change',async()=>{
 const pending=[],img={dataset:{}},c={hero:'nami',...gear};
 const set=vm.runInNewContext([read('rpg/model.js'),section('function setHeroImage(','function renderContents('),'setHeroImage'].join('\n'),{
  GlacierTailor:{styleFor:vm.runInNewContext(read('rpg/model.js')+'\n'+read('rpg/glacier/tailor.js')+'\nGlacierTailor.styleFor'),portrait:(id,src,face,style)=>new Promise(resolve=>pending.push({face,style,resolve}))}
 });
 set(img,c,'base',true);set(img,c,'base',false);
 assert.deepEqual(pending.map(p=>[p.face,p.style]),[[true,'ignion'],[false,'ignion']]);
 pending[1].resolve('red-back');await Promise.resolve();
 assert.equal(img.src,'red-back');
 c.boots=null;set(img,c,'base',false);
 pending[0].resolve('red-face');await Promise.resolve();
 assert.equal(img.src,'base');
});

test('the first saved rescue joins the treasure queue one time even on a retried receipt, independently of clothing',async()=>{
 const nodes={},events={},messages=[];
 const $=key=>nodes[key]??={};
 const dialog=$('catchTreasure');
 Object.assign(dialog,{
  querySelector:$,addEventListener(name,fn){events[name]=fn},
  toggleAttribute(key,on){this[key]=on},removeAttribute(key){delete this[key]},
  showModal(){this.open=true;messages.push($('catchTreasureTitle').textContent)},
  close(){this.open=false;events.close()}
 });
 const noop=()=>{},pendingSaves=new Set(['win']),state={fireFairyRescued:false};
 const api=vm.runInNewContext(section(" const treasureDialog=$('catchTreasure')",' let breadEffectsOpen=')+
  section('async function flushSaves(){','// One cast. Fish-specific timers')+
  '\nconst BABA={shopState:()=>state,notifyFairy,notifyTreasure,showNextTreasure};({flushSaves,showNextTreasure})',{
  $,state,memberId:'angler',needsLogin:false,saving:false,saveState:'',criticalReel:false,loadPending:noop,pendingSaves,
  forgetPending:id=>pendingSaves.delete(id),memoryOnly:new Set(),landedCatch:{playId:'win',loc:'volcanoIsland',boss:true},
  roadStage:{open:false},phase:'outcome',openingGate:()=>false,GhostCaptain:{count:()=>0},
  renderSave:noop,refreshTreasureNews:noop,refreshRank:noop,refreshJournal:noop,
  RPG:{newsItem:()=>false},gameApi:async action=>{
   assert.equal(action,'saveCatch');state.fireFairyRescued=true;
   return {rpg:{...state},kingdomDrops:['ignionScale']};
  }
 });
 await api.flushSaves();
 assert.equal(pendingSaves.size,0);
 assert.equal(dialog['data-rescue'],true);
 assert.equal($('button').textContent,'함께 떠나자!');
 assert.equal($('img').src,'rpg/volcano/ignionScale.webp');
 assert.match($('catchTreasureEffect').textContent,/등불 속.*다 갖춰 입으면/);
 assert.match($('catchTreasureEffect').textContent,/너희랑 같이/);
 assert.ok(dialog.open);$('button').onclick();
 for(const id of ['win','next-boss']){
  pendingSaves.add(id);await api.flushSaves();api.showNextTreasure();
  assert.equal(pendingSaves.size,0);assert.ok(!dialog.open);
 }
 assert.deepEqual(messages,['불의 요정을 구했다!']);
});

test('the crafted icon stays alight from C +0 to S +7 without changing crystal or the unmade sample',()=>{
 const {RPG}=stage(),assets={blazingRod:{src:'blazingRod.webp'},crystalRod:{src:'crystalRod.webp'}};
 const thumbnail=vm.runInNewContext(section(' function thumbnail(id,g){','  if(g.baseId)return thumbnail')+'}\nthumbnail',{RPG,assets});
 for(const x of [0,.4,.65,1-Number.EPSILON]){
  const rod=RPG.rollEpic('obsidianRod',()=>x),key=RPG.grantItemKey(rod,7);
  assert.match(thumbnail(rod,RPG.goods[rod]),/^blazingRod(Glow)?$/);
  assert.equal(thumbnail(key,RPG.goods[key]),'blazingRod');
 }
 assert.equal(thumbnail('obsidianRod',{art:'obsidianRod'}),'obsidianRod');
 assert.equal(thumbnail('crystalRod',{art:'crystalRod',grade:'A'}),'crystalRod');
});

test('the full-set fairy follows the angler on deck, stays off fight controls and returns after landing',()=>{
 const noop=()=>{},draws=[],body=new Set(),hero={hero:'robin',x:157,ground:329,lift:0,bodyHeight:167};
 const art={createRadialGradient:()=>({addColorStop:noop}),fillRect:noop,drawImage:noop};
 let wing={dx:-5},locate,loaded=false;
 const v=vm.createContext({
  ctx:{save:noop,restore:noop,rotate:noop,translate(x,y){locate={x,y}},
       drawImage(tile,x,y,w,h){assert.equal(w,h);draws.push({...locate,w})}},
  document:{body:{hasAttribute:k=>body.has(k)},createElement:()=>({getContext:()=>art})},
  BabaArt:{image:src=>({src}),ready:img=>loaded&&img.src.endsWith('fairy.webp')},
  BABA:{hero:()=>hero},anglerPose:()=>hero,castShadow:noop,drawFigure:noop,
  WingArt:{position:()=>wing},StandbyPets:{draw:noop},heroHeights:{robin:1.034,chopper:.56},
  phase:'menu',currentLocation:'volcanoIsland',w:355,h:361,time:0,shoreView:{},bungmanSpot:'',contactPatch:0,
  calmMotion:{matches:true}
 });
 const draw=vm.runInContext(read('rpg/volcano/forge.js')+'\n'+section('function drawStage(){','const keeperLamp=')+'\ndrawStage',v);
 loaded=true;draw();assert.equal(draws.length,0);
 loaded=false;body.add('data-fire-fairy');draw();assert.equal(draws.length,0);
 loaded=true;draw();const first=draws.at(-1);
 assert.ok(first.x>hero.x+22&&first.x<hero.x+53);
 assert.ok(first.y<hero.ground-hero.bodyHeight&&first.y>hero.ground-hero.bodyHeight-40);
 v.phase='ready';v.currentLocation='scientistIsland';v.w=412;hero.x+=35;hero.lift=10;
 v.time=3;draw();const next=draws.at(-1);
 assert.equal(next.x-first.x,35);assert.equal(next.y-first.y,-10);
 body.clear();draw();assert.equal(draws.length,2);
 body.add('data-fire-fairy');
 wing=null;v.phase='waiting';hero.hero='chopper';hero.bodyHeight=92;
 draw();assert.ok(draws.at(-1).x>hero.x&&draws.at(-1).x<hero.x+45);
 // The live camera calls drawStage only outside a first-person fight.
 const frame=section('function draw(){','// Fishing pause freezes simulation time');
 assert.match(frame,/const firstPerson=phase==='fight'/);
 const camera=frame.slice(frame.indexOf('if(firstPerson){',frame.indexOf('scenery();')),frame.indexOf('ctx.restore();drawCameraCut()'));
 const paint=vm.runInContext('(firstPerson)=>{'+camera+'}',Object.assign(v,{
  fightPoint:'volcanoIsland',drawFight:noop,shockAge:null,glassFrame:null,whaleFrame:null,
  drawStunStamp:noop,drawKeeperLight:noop,drawBungman:noop,criticalReel:null,
  bellSignalUntil:0,maxHookUntil:0
 }));
 v.phase='fight';paint(true);assert.equal(draws.length,3);
 v.phase='outcome';v.resultWon=true;v.landedCatch={loc:'volcanoIsland'};
 paint(false);assert.equal(draws.length,4);
 body.clear();paint(false);assert.equal(draws.length,4);
 const css=read('rpg/volcano/forge.css');
 assert.match(css,/body\[data-fire-fairy\]:not\(\[data-phase=fight\]\) #rpgPanel\[data-section=bag\] \.roomActor::after/);
 assert.doesNotMatch(css,/#gameTools::before/);
});
