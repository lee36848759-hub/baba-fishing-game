'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const html=read('index.html');
const snippet=(first,last)=>html.slice(html.indexOf(first),html.indexOf(last,html.indexOf(first)));
const RPG=vm.runInNewContext(read('rpg/model.js')+';RPG');
function fixture(){
 const c={hero:'sanji'},p={hero:'sanji',x:148,width:75,bodyHeight:208,ground:373};
 const calls=[],loads=[],labels=[],stack=[];
 let x=0,y=0;
 const ctx={
  save(){stack.push([x,y])},restore(){[x,y]=stack.pop()},translate(dx,dy){x+=dx;y+=dy},
  transform(){},strokeText(){},fillText(text){labels.push(text)},
  drawImage(img,sx,sy,sw,sh,dx,dy,dw,dh){
   if(img?.path)calls.push({path:img.path,frame:sx/sw,left:x+dx,right:x+dx+dw,top:y+dy,foot:y+dy+dh});
  }
 };
 const BabaArt={lights:{fishing:{dx:.5,dy:.1,opacity:.3}},
  image(path){loads.push(path);return {path,naturalWidth:1024,naturalHeight:256}},
  ready(){return true},silhouette(){return {}},material:img=>img};
 const env=vm.createContext({ctx,RPG,BabaArt,BABA:{hero:()=>c},shoreView:{},anglerPose:()=>p,
  document:{body:{hasAttribute:()=>false}},
  w:390,h:410,phase:'menu',currentLocation:'deep',bungmanSpot:null,time:0,
  calmMotion:{matches:false},resultWon:false,WingArt:{position:()=>p.mockWing},
  castShadow(){},drawFigure(){},contactPatch:{}});
 vm.runInContext(['Math.random=()=>.5;',read('rpg/sail/foredeck.js'),read('rpg/pets/standby.js'),
  snippet('function drawStage(){','const keeperLamp=')].join('\n'),env);
 function draw(t){
  env.time=t;
  const before=calls.length;
  env.drawStage();
  assert.equal(stack.length,0);
  return calls[before];
 }
 return {env,p,c,calls,loads,labels,draw};
}
test('no pet during the cast, combat or a failed trip, and no duplicate image after return',()=>{
 assert.match(html,/src="rpg\/pets\/standby\.js/);
 const {c,env,draw,calls,loads}=fixture();
 draw(0);
 c.pets={owned:{tan:20},active:'tan',food:0};
 for(const phase of ['ready','waiting','bite','fight','outcome']){
  env.phase=phase;
  draw(1);
 }
 assert.equal(loads.length,0);
 env.phase='menu';
 env.BabaArt.ready=()=>false;
 draw(2);
 assert.equal(calls.length,0);
 env.BabaArt.ready=()=>true;
 assert.equal(draw(3).path,'rpg/pets/tan-idle.webp');
 assert.equal(draw(3.05).frame,0);
 assert.equal(loads.length,1);
 c.pets.active=null;
 assert.equal(draw(3.1),undefined);
});
test('all equipped pets stay on the left from the first landing frame through the result',()=>{
 const {p,c,env,draw,loads}=fixture();
 Object.assign(env,{currentLocation:'descendantsSea',resultWon:true,landedCatch:{name:'연꽃제비활치'}});
 p.finished=true;
 for(const id of Object.keys(RPG.pets)){
  c.pets={owned:{[id]:1},active:id,food:0};
  for(const [phase,age] of [['outcome',0],['outcome',.22],['outcome',2],['menu',2.26]]){
   env.phase=phase;p.victory=age>=.22;
   const pet=draw(age);
   assert.equal(pet.path,'rpg/pets/'+id+'-idle.webp');
   assert.ok(pet.left>=0&&pet.right<p.x-p.width/2);
   assert.equal(c.pets.owned[id],1);
  }
 }
 assert.equal(loads.length,Object.keys(RPG.pets).length);
 c.pets.active=null;env.phase='outcome';
 assert.equal(draw(0),undefined);
});
test('all companions use their own three poses, sleep when exhausted and wake without spending the food in the lobby',()=>{
 const {c,env,draw,labels}=fixture();
 for(const id of Object.keys(RPG.pets)){
  env.calmMotion.matches=false;
  c.pets={owned:{[id]:1},active:id,food:0};
  const poses=new Set();
  for(let t=0;t<10;t+=.05){
   const {path,frame}=draw(t);
   assert.equal(path,'rpg/pets/'+id+'-idle.webp');
   poses.add(frame);
  }
  assert.deepEqual(poses,new Set([0,1,2]));
  assert.equal(c.pets.owned[id],1);
  c.pets.owned[id]=0;
  labels.length=0;
  assert.equal(draw(11).frame,3);
  assert.deepEqual(labels,['Z','Z']);
  env.calmMotion.matches=true;
  assert.equal(draw(15).frame,3);
  c.pets.food=1;
  labels.length=0;
  assert.deepEqual(draw(16),draw(19));
  assert.equal(draw(19).frame,0);
  assert.equal(c.pets.food,1);
  assert.equal(labels.length,0);
 }
});
test('the pet stays on the same platform clear of feet, onboard guests and the returned catch',()=>{
 const {p,c,env,draw}=fixture();
 c.pets={owned:{pair:20},active:'pair',food:0};
 for(const [w,h] of [[320,278],[390,414],[390,580],[880,440],[1500,520]]){
  for(const [hero,ratio] of Object.entries({sanji:.32,nami:.464,luffy:.557,zoro:.73,robin:.406,usopp:.725,chopper:.59})){
   const height=Math.min(w*(w/h<.75?.64:.55),h*.7)*(hero==='chopper'?.56:1);
   Object.assign(p,{hero,bodyHeight:height*.94,width:height*.94*ratio,mockWing:{span:1.29*height}});
   for(const scene of ['fishing','rocks','sunkenGate','descendantsSea','deep','crystalGate']){
    const aboard=scene==='deep'||scene==='crystalGate';
    p.ground=h*(aboard?.91:.929);
    for(const guests of [false,true])for(const victory of [false,true]){
     p.victory=victory;
     p.x=w*.5-(victory?0:Math.min(w*.14,height*.214));
     Object.assign(env,{w,h,currentLocation:scene,bungmanSpot:guests?scene:null});
     const {left,right,foot}=draw(2.7);
     assert.ok(left>=0&&right>left&&right<=w);
     assert.ok(foot>=p.ground&&foot<h);
     if(victory||(guests&&aboard))assert.ok(right<p.x-p.width/2);
     else assert.ok(left>p.x+p.width/2);
    }
   }
  }
 }
});

test('Robinson fills the shared deck without cutting off his rod or hiding the pet after a win',()=>{
 const {env,p,c,draw}=fixture();
 const harbor=vm.runInNewContext(read('rpg/harbor/scene.js')+';HarborScene',{
  BabaArt:{image:path=>({path,naturalWidth:560,naturalHeight:648}),ready:()=>true},
  SailingShip:{bow:(_,w,h)=>({ground:h*.91})}
 });
 const noop=()=>{},stack=[];
 let x,right;
 const ctx={save(){stack.push(x)},restore(){x=stack.pop()},scale:noop,rotate:noop,beginPath:noop,ellipse:noop,fill:noop,
  createRadialGradient:()=>({addColorStop:noop}),translate(dx){x+=dx},
  drawImage(img,dx,dy,width){if(img.path.endsWith('/robinson.webp'))right=x+dx+width}};
 Object.assign(c,{hero:'chopper',pets:{owned:{kkul:5},active:'kkul',food:0}});
 for(const [w,h] of [[320,278],[390,414],[508,1180],[926,768]]){
  x=right=0;
  const view=harbor.draw(ctx,w,h,0,{phase:'menu',reduced:true});
  assert.ok(view.captain.size>=1.5*view.anglerHeight);
  assert.ok(view.captain.top>=75&&right<=w&&right>view.captain.x);
  Object.assign(env,{w,h,currentLocation:'tradeHarbor',shoreView:view});
  Object.assign(p,{hero:c.hero,x:view.stanceX,bodyHeight:view.anglerHeight*.56,
   width:view.anglerHeight*.36,ground:view.deckY,mockWing:{span:view.stanceX*1.55}});
  for(const finished of [false,true]){
   p.finished=p.victory=finished;
   const pet=draw(1);
   assert.ok(pet&&pet.left>=0&&pet.right-pet.left>30);
   assert.ok(finished?pet.right<p.x:pet.right<view.captain.x);
  }
 }
});

test('a winged angler squeezed left by one or two ghost captains still has room for a pet',()=>{
 const {p,c,env,draw}=fixture();
 const captain=vm.runInNewContext(read('rpg/ghost/captain.js')+';GhostCaptain');
 Object.assign(env,{GhostCaptain:{...captain,draw(){}},phase:'outcome',resultWon:true,currentLocation:'ghostIsland',
  w:412,h:758,resultAge:1});
 c.pets={owned:{bokgil:5},active:'bokgil',food:0};
 for(const [hero,width,span] of [['chopper',116,190],['zoro',142,235],['usopp',140,240]]){
  Object.assign(p,{hero,width,bodyHeight:hero==='chopper'?145:260,finished:true,victory:true,ground:689,mockWing:{span}});
  for(const doubleHit of [true,false]){
   env.landedCatch={loc:'ghostIsland',boss:true,doubleHit,secondFish:{boss:true}};
   const pet=draw(1);
   assert.ok(pet&&pet.left>=0&&pet.right<p.x&&pet.right-pet.left>40,hero);
  }
 }
});
