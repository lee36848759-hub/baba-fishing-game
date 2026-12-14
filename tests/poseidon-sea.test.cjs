'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'../rpg/poseidon/sea.js'),'utf8');

function load(){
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
 const sea=runInNewContext(source+'\nPoseidonSea',{document});
 return {draw:sea.draw,layers,context:()=>context(true)};
}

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
