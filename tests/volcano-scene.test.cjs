'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),vm=require('node:vm'),{join}=require('node:path');
const source=readFileSync(join(__dirname,'../rpg/volcano/scene.js'),'utf8');

function fixture(){
 const island={naturalWidth:1122,naturalHeight:1402},loads=[],tiles=[],stack=[],calls=[];
 const c={
  globalAlpha:1,globalCompositeOperation:'source-over',
  save(){stack.push([this.globalAlpha,this.globalCompositeOperation]);},
  restore(){[this.globalAlpha,this.globalCompositeOperation]=stack.pop();},
  createLinearGradient(){return {addColorStop(){}};}
 };
 for(const key of ['drawImage','fillRect','fill','beginPath','ellipse','arc','translate','scale','clip','rect']){
  c[key]=(...args)=>{
   for(const value of args)if(typeof value==='number')assert.ok(Number.isFinite(value));
   calls.push([key,...args]);
  };
 }
 const scene=vm.runInNewContext(source+';VolcanoScene',{
  BabaArt:{image(path){loads.push(path);return island;},ready:()=>!!island.complete},
  document:{createElement(){const tile={getContext:()=>({...c})};tiles.push(tile);return tile;}},
  Math:Object.assign(Object.create(Math),{random(){assert.fail('animation consumed a fishing roll');}}),
  SailingShip:{bow(ctx,w,h,key,fight){
   assert.equal(ctx.globalAlpha,1);assert.equal(ctx.globalCompositeOperation,'source-over');
   calls.push(['bow',key,fight]);
   return {ground:.91*h};
  }}
 });
 function draw(w,h,t,options={}){
  calls.length=0;
  const view=scene.draw(c,w,h,t,options);
  assert.equal(stack.length,0);
  assert.equal(calls.filter(([op])=>op==='bow').length,1);
  assert.deepEqual(calls.at(-1),['bow','volcanoIsland',!!options.fight]);
  assert.equal(calls.some(([op])=>op==='clip'),!!options.fight);
  return {view,calls:[...calls]};
 }
 return {scene,island,loads,tiles,draw};
}
test('the cast remains over water on load, in battle and in the landing view',()=>{
 const {scene,island,loads,tiles,draw}=fixture();
 scene.preload();assert.equal(scene.ready(),false);
 const pending=draw(390,690,0,{hud:true});
 assert.ok(pending.calls.some(([op])=>op==='fillRect'));
 island.complete=true;
 assert.equal(scene.ready(),true);
 assert.deepEqual(draw(390,690,1,{hud:true}).view,pending.view);
 for(const [w,h] of [[390,690],[390,844],[390,413],[844,390]]){
  for(const options of [{hud:true},{fight:true},{}]){
   const {view}=draw(w,h,2,options);
   assert.ok(view.horizon>h*.45&&view.horizon<h*.48);
   assert.ok(view.castY>view.horizon&&view.castY<view.deckY);
   assert.equal(view.deckY,h*.91);
   if(w/h<.6&&options.hud){
    const craterX=(560-view.sx)*view.fit;
    assert.ok(craterX>.66*w&&craterX<.74*w);
   }
  }
 }
 assert.deepEqual(loads,['rpg/volcano/island.webp']);
 assert.equal(tiles.length,2,'the wide view reuses the sky and sea on both sides');
});
test('waves stay below the pier and reduced motion stops both waves and embers',()=>{
 const {draw,island}=fixture();island.complete=true;
 const frame=(t,reduced)=>draw(390,844,t,{reduced}).calls;
 const animated=frame(1,false);
 const waves=animated.filter(call=>call[0]==='drawImage'&&call[1]===island&&call[5]<10);
 assert.ok(waves.length&&waves.every(call=>call[3]>562));
 assert.ok(animated.some(([op])=>op==='arc'));
 assert.notDeepEqual(animated,frame(8,false));
 const still=frame(1,true);
 assert.equal(still.filter(([op])=>op==='drawImage').length,1);
 assert.ok(!still.some(([op])=>op==='arc'));
 assert.deepEqual(still,frame(8,true));
});
