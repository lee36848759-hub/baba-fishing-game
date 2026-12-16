'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=name=>readFileSync(join(__dirname,'../rpg',name+'.js'),'utf8');
const reels=runInNewContext(read('angler-art')+'\nBabaArt.reels',{document:{createElement:()=>({})}});
const source=read('fight-rig')+'\nFightRig';

function draw(key,view,glow=null){
 const bait=key==='reelB2',atlas=reels[key];
 const reel={naturalWidth:atlas?448*atlas.cols:354,naturalHeight:atlas?418:448};
 const seat={naturalWidth:1000,naturalHeight:1200};
 const stack=[],clips=[];
 let depth=0;
 const unmasked=()=>assert.equal(depth,0,'hand, grip and crank must remain outside the reel mask');
 const gradient=()=>({addColorStop(){}});
 const ctx=new Proxy({
  globalAlpha:1,save(){stack.push(depth)},restore(){depth=stack.pop()},clip(){depth++},
  createLinearGradient:gradient,createRadialGradient:gradient,
  drawImage(img){if(img===reel)clips.push(depth);else unmasked()}
 },{get:(o,k)=>o[k]??(()=>{})});
 const rig=runInNewContext(source,{
  window:{matchMedia:()=>({matches:true})},
  BabaArt:{reels,material:img=>img,image:path=>path===atlas?.path?reel:seat},
  GripArt:{rod:unmasked,palm:unmasked,knob:unmasked}
 });
 const gear={reel:key,artKey:key,rank:13,bait,scene:'fishing',img:atlas?{}:reel,reelGlow:glow};
 if(view==='fight')rig.paint(ctx,gear,'robin',[212,188],0);
 else if(view==='cabin')rig.cabinReel(ctx,gear,0,5,60);
 else rig.stageReel(ctx,gear,50,50,-.9,500,1);
 assert.equal(stack.length,0);unmasked();
 assert.ok(clips.length,key+' should be drawn in '+view);
 return clips;
}

test('knight reel hides its mounting plate on both the illuminated silhouette and foreground body',()=>{
 const passes=draw('knightReel','fight','epic');
 assert.equal(passes.length,2);
 assert.ok(passes.every(n=>n>0));
});

for(const view of ['fight','cabin','stage']){
 test(view+' masks spinning mounts on atlas and fallback art only',()=>{
  assert.ok(draw('knightReel',view).every(n=>n>0));
  // The fight fallback additionally hides the baked-in crank behind the moving handle.
  assert.ok(draw('cursedReel',view).every(n=>n>=(view==='fight'?2:1)));
  assert.ok(draw('reelB2',view).every(n=>n===0));
 });
}
