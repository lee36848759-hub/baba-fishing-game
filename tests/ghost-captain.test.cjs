'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const page=read('index.html');
const code=read('rpg/ghost/captain.js')+'\n'+read('rpg/ghost/captain-fog.js');
const {GhostCaptain:G}=runInNewContext(code+'\n;({GhostCaptain})');
const loc='ghostIsland',boss={loc,name:'해적선장',mega:true,boss:true};
const ordinary={loc,name:'첫째',boss:false};
const pair=(a,b)=>Object.freeze({...a,doubleHit:true,secondFish:Object.freeze(b)});

test('only the captain leaves the line, independent of hook order and without changing the catch',()=>{
 for(const fish of [ordinary,{...boss,loc:'sunkenGate'},pair(ordinary,{name:'둘째',ghost:true})]){
  assert.equal(G.count(fish),0);
  assert.equal(G.onLine(fish),fish);
 }
 assert.equal(G.onLine(boss),null);
 for(const fish of [pair(boss,ordinary),pair(ordinary,{name:'해적선장',boss:true})]){
  const snapshot=JSON.stringify(fish);
  assert.equal(G.count(fish),1);
  assert.equal(G.onLine(fish).name,ordinary.name);
  assert.ok(!G.onLine(fish).doubleHit);
  assert.equal(JSON.stringify(fish),snapshot);
 }
 const both=pair(boss,boss);
 assert.equal(G.count(both),2);
 assert.equal(G.onLine(both),null);
});

test('critical reel-in does not lift the captain, and still lifts a partner fish',()=>{
 const scope={GhostCaptain:G,criticalReel:{elapsed:1,duration:1},currentLocation:loc,calmMotion:{matches:false},
  w:390,h:844,smooth01:t=>t,ctx:new Proxy({},{get:()=>()=>{}}),caughtFish:(w,h,item)=>scope.fish=item};
 const draw=runInNewContext(page.slice(page.indexOf('function criticalLineEnd('),page.indexOf('function drawFight('))+';criticalLineEnd',scope);
 const contact={x:175,y:400};
 scope.assignedCatch=boss;
 assert.equal(draw(contact),contact);assert.equal(scope.fish,undefined);
 for(const f of [pair(ordinary,boss),pair(boss,ordinary)]){
  scope.assignedCatch=f;scope.fish=null;
  assert.ok(draw(contact).y<contact.y);
  assert.equal(scope.fish.name,ordinary.name);assert.ok(!scope.fish.doubleHit);
 }
});

test('both captains fit on the deck in narrow and landscape canvases',()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[1080,1080],[1440,720]]){
  for(const [count,paired] of [[1,false],[1,true],[2,false]]){
   const stage=G.layout(w,h,count,paired);
   assert.equal(stage.spots.length,count);
   for(const [x,y,size] of stage.spots){
    assert.ok(x-size*.32>stage.angler&&x+size*.46<w);
    assert.ok(y-size>0&&y<h);
   }
  }
 }
});

test('only captain victories extend the result timer, and reduced motion keeps the usual timing',()=>{
 const scope={GhostCaptain:G,currentLocation:loc,calmMotion:{matches:false},landedCatch:boss,phase:'outcome',
  gateOpen:false,saving:false,openingGate:()=>false,
  resultWon:true,resultAge:0,dt:0,openResult(){scope.open=true}};
 const start=page.indexOf("if(phase==='outcome'){",page.indexOf('function cameraUpdate('));
 const step=runInNewContext('()=>{'+page.slice(start,page.indexOf("if(phase==='fight'",start))+'}',scope);
 for(const [fish,reduced,delay] of [[boss,false,G.duration],[pair(ordinary,boss),false,G.duration],[boss,true,2.25],[ordinary,false,2.25]]){
  scope.landedCatch=fish;scope.calmMotion.matches=reduced;scope.resultAge=0;scope.open=false;
  scope.dt=delay-.01;step();assert.equal(scope.open,false);
  scope.dt=.02;step();assert.equal(scope.open,true);
 }
});

test('mist rises twice, dissipates before the second charge, and uses one texture',()=>{
 let made=0,visible=0;
 const canvas={getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
   putImageData:({data})=>{for(let i=3;i<data.length;i+=4)if(data[i])visible++}})};
 const fog=runInNewContext(code+';CaptainFog',{document:{createElement(){made++;return canvas}}});
 const shots=[],ctx={save(){},restore(){},translate(){},scale(){},drawImage(){shots.push(this.globalAlpha)}};
 function frame(t,running,reduced=false){
  shots.length=0;ctx.globalAlpha=1;
  fog.draw(ctx,390,844,t,running,reduced);
  return shots.some(alpha=>alpha>.1);
 }
 for(let i=0;i<40;i++)assert.ok(!frame(i/10,false));
 assert.equal(made,1);assert.ok(visible>10000);
 for(const start of [4,14.7]){
  assert.ok(!frame(start,true));assert.ok(frame(start+.75,true));
  assert.ok(frame(start+2,false));assert.ok(!frame(start+2.4,false));
 }
 fog.reset();assert.ok(!frame(0,false));frame(4,true,true);assert.ok(frame(4.5,true,true));
 assert.equal(made,1);
});
