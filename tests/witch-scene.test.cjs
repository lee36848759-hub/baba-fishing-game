'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),vm=require('node:vm'),{join}=require('node:path');
const source=readFileSync(join(__dirname,'../rpg/witch/scene.js'),'utf8');
function fixture(){
 const image={naturalWidth:941,naturalHeight:1672},loads=[],stack=[],calls=[];
 const c={
  globalCompositeOperation:'source-over',globalAlpha:1,
  save(){stack.push([this.globalAlpha,this.globalCompositeOperation]);},
  restore(){[this.globalAlpha,this.globalCompositeOperation]=stack.pop();},
  createLinearGradient(){return {addColorStop(){}};},
  createRadialGradient(){return {addColorStop(){}};}
 };
 for(const key of ['drawImage','fillRect','fill','beginPath','ellipse','translate','scale','clip','rect']){
  c[key]=(...args)=>{
   for(const value of args)if(typeof value==='number')assert.ok(Number.isFinite(value));
   calls.push([key,...args]);
  };
 }
 const scene=vm.runInNewContext(source+';WitchScene',{
  BabaArt:{image(path){loads.push(path);return image;},ready:()=>!!image.complete},
  document:{createElement(){return {getContext:()=>({...c})};}},
  Math:Object.assign(Object.create(Math),{random(){assert.fail('animation consumed a fishing roll');}}),
  SailingShip:{bow(ctx,w,h,key,fight){
   assert.equal(ctx.globalAlpha,1);assert.equal(ctx.globalCompositeOperation,'source-over');
   calls.push(['bow',key,fight]);
   return {ground:.91*h};
  }}
 });
 function draw(w,h,time,options){
  calls.length=0;
  const view=scene.draw(c,w,h,time,options);
  assert.equal(stack.length,0);
  assert.deepEqual(calls.at(-1),['bow','witchIsland',!!options.fight]);
  return {view,calls:[...calls]};
 }
 return {scene,image,loads,draw};
}
test('the village and ship stay anchored while the image loads and the camera changes',()=>{
 const {scene,image,loads,draw}=fixture();
 scene.preload();assert.equal(scene.ready(),false);
 const pending=draw(390,844,0,{});
 assert.ok(pending.calls.some(([op])=>op==='fillRect'));
 image.complete=true;
 for(const [w,h] of [[390,844],[432,768],[390,414],[844,390]]){
  for(const fight of [false,true]){
   const {view}=draw(w,h,2,{fight});
   assert.ok(view.horizon>h*.41&&view.horizon<h*.44);
   assert.ok(view.castY>view.horizon&&view.castY<view.deckY);
   assert.equal(view.deckY,h*.91);
   assert.ok((140-view.sx)*view.fit>0&&(334-view.sx)*view.fit<w);
   assert.ok((76-view.sy)*view.fit>0);
  }
 }
 assert.deepEqual(loads,['rpg/witch/island.webp']);
});
test('only the water ripples, and reduced motion freezes the spirits and reflections',()=>{
 const {draw,image}=fixture();image.complete=true;
 const frame=(t,reduced)=>draw(390,844,t,{reduced}).calls;
 const waves=frame(1,false).filter(([op,img,...args])=>op==='drawImage'&&img===image&&args.length===8);
 assert.ok(waves.length&&waves.every(call=>call[3]>716));
 assert.notDeepEqual(frame(1,false),frame(8,false));
 assert.deepEqual(frame(1,true),frame(8,true));
});
