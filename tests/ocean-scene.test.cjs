'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),vm=require('node:vm'),{join}=require('node:path');
const source=readFileSync(join(__dirname,'../rpg/ocean/scene.js'),'utf8');

function fixture(){
 const loads=[],calls=[],stack=[];
 const c={globalAlpha:1,globalCompositeOperation:'source-over',
  save(){stack.push([this.globalAlpha,this.globalCompositeOperation]);},
  restore(){[this.globalAlpha,this.globalCompositeOperation]=stack.pop();},
  createRadialGradient(){return {addColorStop(){}};},
  createLinearGradient(){return {addColorStop(){}};}
 };
 for(const key of ['drawImage','fillRect','fill','stroke','beginPath','moveTo','lineTo',
                   'quadraticCurveTo','ellipse','translate','rotate','scale','clip']){
  c[key]=(...args)=>{
   for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x),key);
   calls.push([key,...args]);
  };
 }
 const BabaArt={image(url){
  loads.push(url);
  const sea=url.endsWith('/sea.webp');
  return {url,naturalWidth:sea?941:512,naturalHeight:sea?1672:240};
 },ready:image=>!!image?.complete};
 const SailingShip={bow(ctx,w,h,key,fight){
  assert.equal(ctx,c);assert.equal(ctx.globalCompositeOperation,'source-over');assert.equal(ctx.globalAlpha,1);
  calls.push(['bow',key,fight]);return {ground:h*.91};
 }};
 const scene=vm.runInNewContext(source+'\nOceanScene',{BabaArt,SailingShip});
 function frame(w,h,t,opts){
  assert.equal(stack.length,0);calls.length=0;
  const view=scene.draw(c,w,h,t,opts);
  assert.equal(stack.length,0);
  assert.deepEqual(calls.at(-1),['bow','oceanLight',!!opts.fight]);
  return {view,calls:[...calls]};
 }
 return {scene,frame,loads,load(){BabaArt.ready=()=>true;}};
}

test('the ocean keeps Polaris, the water and the cast in frame in both cameras',()=>{
 const {scene,frame,loads,load}=fixture();
 scene.preload();assert.equal(scene.ready(),false);
 const before=frame(390,844,0,{});
 assert.ok(before.calls.some(([key])=>key==='fillRect'));
 load();assert.equal(scene.ready(),true);
 for(const [w,h] of [[390,844],[430,764],[680,680],[844,390]])for(const fight of [true,false]){
  const {view,calls}=frame(w,h,0,{fight});
  const [sky,water]=calls.filter(([key,img])=>key==='drawImage'&&img.url.endsWith('/sea.webp'));
  assert.ok(sky[3]<view.ih*.14&&water[3]+water[5]>view.ih*.475);
  assert.equal(water[4],view.iw);
  assert.equal(view.deckY,.91*h);
  assert.ok(view.horizon<view.castY&&view.castY<.677*h);
  assert.ok(view.castX>0&&view.castX<w);
 }
 assert.equal(loads.length,new Set(loads).size);
});

test('light waves add spray without shifting the bow or the cast, reduced motion freezes all effects',()=>{
 const {frame,load}=fixture();load();
 const render=(t,wave=false,reduced=false)=>frame(390,740,t,{fight:true,wave,reduced});
 const start=render(0),next=render(.25),wave=render(.25,true);
 assert.deepEqual(start.view,wave.view);
 const positions=frame=>frame.calls.filter(([key])=>key==='translate').map(([,x,y])=>[x,y]);
 assert.notDeepEqual(positions(start),positions(next));
 const spray=frame=>frame.calls.filter(([key])=>key==='ellipse').length;
 assert.ok(spray(wave)>spray(next));
 for(const on of [true,false])assert.deepEqual(render(1,on,true),render(4,on,true));
});

test('the tuna and sailfish leap on the approach and stay submerged during the fight',()=>{
 const {frame,load}=fixture();load();
 const width=430;
 function leaps(t,fight=false){
  const {calls}=frame(width,770,t,{fight});
  const fish={};
  for(let i=0;i<calls.length;i++){
   const [key,img,sx,,,,,,length]=calls[i];
   // Only the two large, articulated bodies span more than a third of
   // the viewport. Their smaller tail pieces pivot around a separate joint.
   if(key!=='drawImage'||!img.url.includes('/fish/')||!(sx>0&&length>width/3))continue;
   const [,x,y]=calls[i-3],[,direction]=calls[i-2],[,angle]=calls[i-1];
   assert.equal(calls[i-4][0],'clip');
   fish[img.url.slice(-8,-5)]={x,y,direction,angle};
  }
  return fish;
 }
 const start=leaps(0),rising=leaps(.16),falling=leaps(.63);
 assert.ok(start['001'].x<width*.3&&start['027'].x>width*.7);
 for(const id of ['001','027']){
  const dir=id==='001'?1:-1;
  assert.equal(start[id].direction,dir);
  assert.ok(dir*(falling[id].x-start[id].x)>0);
  assert.ok(rising[id].y<start[id].y&&falling[id].y>rising[id].y);
  assert.ok(start[id].angle<0&&falling[id].angle>0);
 }
 assert.deepEqual(leaps(1.84),{});
 assert.deepEqual(Object.keys(leaps(2.35)),['001']);
 assert.ok(leaps(3.71)['027']);
 for(const t of [0,.16,.63,2.35,3.71])assert.deepEqual(leaps(t,true),{});
});

test('both schools keep swimming below the surface during the fight',()=>{
 const {frame,load}=fixture();load();
 function positions(t){
  const {calls}=frame(390,844,t,{fight:true});
  const shoal=[],deep=[];
  let point;
  for(const [key,img,sx,sy,sw] of calls){
   if(key==='translate')point=[img,sx];
   if(key!=='drawImage'||!img.url.includes('/fish/'))continue;
   if(sx===0)continue; // Tail piece
   if(point[1]>844*.635)deep.push(point);
   else if(sx<0||sw<512)shoal.push(point);
  }
  return {shoal,deep};
 }
 const first=positions(0),later=positions(.23);
 for(const key of ['shoal','deep']){
  assert.ok(first[key].length>=(key==='shoal'?12:3));
  for(const [x,y] of first[key])assert.equal(later[key].some(([a,b])=>a===x&&b===y),false);
 }
});
