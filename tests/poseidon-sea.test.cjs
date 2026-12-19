'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'../rpg/poseidon/sea.js'),'utf8');

function load(Image){
 const layers=[];
 function context(record=false){
  const stack=[];
  function pixels(width,height){
   return {width,height,data:new Uint8ClampedArray(width*height*4)};
  }
  const ctx={
   calls:[],uploads:0,globalAlpha:1,depth:()=>stack.length,
   save(){stack.push(this.globalAlpha)},
   restore(){assert.ok(stack.length);this.globalAlpha=stack.pop()},
   createLinearGradient:()=>({addColorStop(){}}),
   createRadialGradient:()=>({addColorStop(){}}),
   createImageData:pixels,getImageData:(_x,_y,w,h)=>pixels(w,h),
   putImageData(img){this.last=img.data.slice();this.uploads++}
  };
  for(const key of ['drawImage','beginPath','moveTo','lineTo','arc','quadraticCurveTo',
    'ellipse','stroke','fill','closePath','fillRect','translate','scale','rotate']){
   ctx[key]=(...args)=>{
    for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a));
    if(record)ctx.calls.push([key,...args.filter(v=>typeof v==='number'),typeof ctx.fillStyle==='string'?ctx.fillStyle:null,ctx.globalAlpha]);
   };
  }
  return ctx;
 }
 const document={createElement(tag){
  assert.equal(tag,'canvas');
  const layer=context();layers.push(layer);
  return {getContext:()=>layer};
 }};
 const sea=runInNewContext(source+'\nPoseidonSea',{document,Image});
 return {draw:sea.draw,prepare:sea.prepare,layers,context:()=>context(true)};
}

class Storm {
 naturalWidth=1672;
 naturalHeight=941;
 set src(path){this.onload()}
}

test('the storm loads once on demand, keeps the entrance centered and hides the gaze after the third catch',async()=>{
 const paths=[];
 const {prepare,draw,context}=load(class extends Storm {
  set src(path){paths.push(path);this.onload()}
 });
 assert.deepEqual(paths,[]);
 const promise=prepare();
 assert.equal(prepare(),promise);
 assert.equal(await promise,true);
 for(const [w,h] of [[390,844],[1136,640],[844,390]]){
  const c=context(),horizon=h*.48;
  draw(c,w,h,.5,{reduced:true});
  const images=c.calls.filter(([k])=>k==='drawImage');
  assert.equal(images.length,2);
  const [,left,top,sw,sh,x,y,width,height]=images[0];
  const scale=w/sw;
  assert.ok(left>=0&&left+sw<=1672&&top>=0&&top+sh<=941);
  assert.deepEqual([x,y,width],[0,0,w]);
  assert.ok(height>=horizon);
  assert.equal(left+sw/2,850);
  assert.ok(Math.abs(top+horizon/scale-500)<1e-6);
  assert.equal(images[1][2],500);
  assert.equal(images[1][6],horizon);
  const eyeY=(418-top)*scale;
  assert.ok(eyeY>h*.25&&eyeY<horizon);
  assert.ok(c.calls.some(([name,x,y])=>name==='translate'&&x===w/2&&Math.abs(y-145*scale*.86-eyeY)<1e-6));
  assert.equal(c.calls.filter(([name,fill])=>name==='fill'&&fill==='#ff331a').length,2);
  const empty=context();draw(empty,w,h,.5,{eyes:0,reduced:true});
  assert.equal(empty.calls.filter(([name])=>name==='fill').length,0);
  assert.equal(c.depth(),0);
 }
 assert.deepEqual(paths,['rpg/poseidon/storm.webp']);
});

test('storm reflections use a bounded cache and stop with the weather in reduced motion',async()=>{
 const {prepare,draw,context,layers}=load(Storm);
 assert.equal(await prepare(),true);
 function frame(t,opts){
  const c=context();draw(c,900,516,t,opts);
  assert.equal(c.depth(),0);
  return c.calls;
 }
 const start=frame(.501),count=layers.length,pool=layers[0],initial=pool.last;
 assert.ok(initial.length<64000*4);
 assert.ok(start.some(([name])=>name==='stroke'));
 frame(.502);
 assert.equal(pool.uploads,1);
 frame(.502,{eyes:0});
 assert.notDeepEqual(pool.last,initial,'the red reflection disappears immediately');
 const before=pool.last;
 frame(.71,{eyes:0});
 assert.notDeepEqual(pool.last,before);
 const uploads=pool.uploads,still=frame(1,{reduced:true});
 assert.deepEqual(frame(3.8,{reduced:true}),still);
 assert.ok(!still.some(([name])=>name==='stroke'));
 assert.equal(pool.uploads,uploads);
 assert.equal(layers.length,count);
});

test('an unavailable storm keeps the original gate until an explicit retry succeeds',async()=>{
 let attempts=0;
 const {prepare,draw,context}=load(class extends Storm {
  set src(path){if(++attempts===1)this.onerror();else this.onload()}
 });
 assert.equal(await prepare(),false);
 const fallback=context();
 draw(fallback,145,216,.1);
 draw(fallback,145,216,.2);
 assert.equal(attempts,1);
 assert.ok(fallback.calls.some(([name,x,y])=>name==='drawImage'&&x===0&&y===216*.48));
 assert.equal(await prepare(),true);
 assert.equal(attempts,2);
 const ready=context();draw(ready,145,216,.3);
 assert.ok(ready.calls.some(([name,x,y])=>name==='drawImage'&&y===500));
 assert.equal(await load().prepare(),false);
});

test('gate, waterline and glowing eyes align in both orientations and no eye is baked into the island',()=>{
 const {draw,layers,context}=load();
 for(const [w,h] of [[160,319],[321,162]]){
  const first=context();
  draw(first,w,h,1,{eyes:1});
  assert.ok(first.calls.some(([name,x,y])=>name==='drawImage'&&x===0&&y===h*.48));
  const eyes=c=>c.calls.filter(call=>call[0]==='fill'&&call[1]==='#ff331a');
  assert.equal(eyes(first).length,2);
  const unit=Math.min(h/920,w/580);
  assert.ok(first.calls.some(([key,x,y])=>key==='translate'&&x===35&&y===-145));
  assert.ok(.48*h-145*unit>.25*h);
  const pool=layers.find(l=>l.last&&l.last.length===Math.ceil(w*1.1*.67)*Math.ceil(h*.52*1.1)*4);
  const reflected=pool.last;
  const clear=context(),count=layers.length;
  draw(clear,w,h,1,{eyes:0});
  assert.equal(eyes(clear).length,0);
  assert.equal(layers.length,count);
  assert.notDeepEqual(pool.last,reflected,'the crimson reflection clears immediately');
  for(const layer of [first,clear,...layers])assert.equal(layer.depth(),0);
 }
});

test('the sea changes over time, reuses the same buffers and honors reduced motion',()=>{
 const {draw,layers,context}=load(),w=164,h=218;
 const frame=(t,opts)=>{const c=context();draw(c,w,h,t,opts);return c.calls};
 frame(.05);
 const count=layers.length,pool=layers[1],initial=pool.last;
 frame(.051);
 assert.equal(pool.uploads,1);
 frame(.8);
 assert.notDeepEqual(pool.last,initial);
 const still=frame(1,{reduced:true}),uploads=pool.uploads;
 assert.deepEqual(frame(4.87,{reduced:true}),still);
 assert.equal(pool.uploads,uploads);
 assert.equal(layers.length,count);
 const empty=context();draw(empty,w,0,1);
 assert.equal(empty.calls.length,0);
});

test('the fight darkens only the water below the line, before storm reflections, and never paints the landing portrait',async()=>{
 const story=readFileSync(join(__dirname,'../rpg/poseidon/play.js'),'utf8');
 const portrait={naturalWidth:480},shadow={};
 for(const background of [Storm,undefined]){
  const sea=load(background);
  await sea.prepare();
  let finale=0;
  const play=runInNewContext(story+'\nPoseidonStory',{PoseidonSea:sea,SeaGod:{draw(){finale++}}});
  for(const [w,h,near,rush,still] of [[390,844,0,false,false],[844,390,1,true,false],[360,720,.8,true,true]]){
   const c=sea.context(),draws=[],point={x:w/2,y:h*.6};
   const swim={image:portrait,shadow,point,progress:near,rush,jaw:.96};
   let top,clipped=false;
   c.rect=(_,y)=>{top=y};
   c.clip=()=>{clipped=true};
   c.drawImage=img=>{
    assert.notEqual(img,portrait);
    if(img===shadow){
     assert.ok(clipped&&top>=point.y);
     assert.equal(c.globalCompositeOperation,'multiply');
     assert.ok(c.globalAlpha>0&&c.globalAlpha<.3);
    }
    draws.push(img);
   };
   play.draw(c,w,h,1,still,null,swim);
   assert.equal(draws.filter(img=>img===shadow).length,1);
   if(background&&!still)assert.ok(draws.indexOf(shadow)<draws.length-1);
   assert.equal(c.depth(),0);
   draws.length=0;
   play.draw(c,w,h,1,still,play.frame(1),swim);
   assert.ok(!draws.includes(shadow));
  }
  assert.equal(finale,3);
 }
});
