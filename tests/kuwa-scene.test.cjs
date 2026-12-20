'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../rpg/kuwa',name),'utf8');

function coast(fallback=false){
 const art={
  image:url=>({currentSrc:fallback&&url.endsWith('/cove.webp')?'rpg/kuwa/island.webp':url,
   naturalWidth:url.endsWith('/flock.webp')?768:941,naturalHeight:1672}),
  ready:image=>!!image
 };
 const scene=vm.runInNewContext(read('scene.js')+'\nKuwaScene',{BabaArt:art});
 return (t,options={},w=390,h=740)=>{
  const birds=[],stack=[];
  let pos={};
  const ctx={
   globalAlpha:1,save(){stack.push(pos);pos={...pos}},restore(){pos=stack.pop()},
   translate(x,y){pos.x=x;pos.y=y},scale(x){pos.mirror=x<0},rotate(){},
   beginPath(){},ellipse(){},fill(){},
   drawImage(image,sx,sy,sw,sh,x,y,size){
    if(image.currentSrc.endsWith('/flock.webp'))birds.push({...pos,size,frame:sx/sw,row:sy/sh});
   }
  };
  const view=scene.draw(ctx,w,h,t,options);
  assert.equal(stack.length,0);
  return {view,birds};
 };
}

test('the two pairs cross the cove, flap and glide without moving the pier or cast target',()=>{
 const render=coast();
 for(const fight of [false,true]){
  const start=render(0,{fight}),frames=new Set();
  assert.equal(start.birds.length,4);
  assert.deepEqual(start.birds.map(b=>b.row).sort(),[0,0,1,1]);
  const next=render(.2,{fight});
  assert.deepEqual(next.view,start.view);
  start.birds.forEach((b,i)=>assert.equal(next.birds[i].x>b.x,!!b.mirror));
  for(let i=0;i<360;i++){
   const {birds,view}=render(i/20,{fight});
   assert.ok(birds.length>=2&&birds.length<=4);
   for(const b of birds){
    frames.add(b.frame);
    assert.ok(b.y>b.size/2&&b.y+b.size/2<view.horizon);
   }
  }
  assert.deepEqual([...frames].sort(),[0,1,2,3]);
 }
});

test('reduced motion keeps the flock still and the original backup scenery never doubles the birds',()=>{
 const render=coast();
 assert.deepEqual(render(0,{reduced:true}),render(17,{reduced:true}));
 assert.equal(coast(true)(1).birds.length,0);
});

test('the elder tracks an adult on the pier and idle frames do not rewrite the layout',()=>{
 const writes=[],nodes={};
 function element(){
  return {setAttribute(){},append(){},before(){},addEventListener(){},
   style:{setProperty:(key,value)=>writes.push([key,value])}};
 }
 const document={body:element(),createElement:element,getElementById:id=>nodes[id]??=element()};
 const village=vm.runInNewContext(read('village.js')+'\nKuwaVillage',{document});
 const sync=village.setup({});
 sync.place(218.268,518.11);
 sync.place(218.268,518.11);
 assert.deepEqual(writes,[['--elder-size','214px'],['--elder-ground','518px']]);
 sync.place(132,290);
 assert.deepEqual(writes.slice(2),[['--elder-size','129px'],['--elder-ground','290px']]);
});
