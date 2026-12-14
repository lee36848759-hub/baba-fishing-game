const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../rpg/poseidon/god.js'),'utf8');

// Record the actual canvas commands without relying on native browser libraries.
function context(){
 const stack=[],calls=[];
 const c={calls,globalAlpha:1,
  save(){stack.push(this.globalAlpha)},
  restore(){assert.ok(stack.length>0);this.globalAlpha=stack.pop()},
  check(){assert.equal(stack.length,0);assert.equal(this.globalAlpha,1)}
 };
 for(const op of ['scale','translate','rotate','fillRect','beginPath','moveTo','lineTo','fill',
   'stroke','closePath','ellipse','quadraticCurveTo','bezierCurveTo','drawImage','clip','rect',
   'createRadialGradient','createLinearGradient']){
  c[op]=(...args)=>{
   for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),op);
   calls.push([op,...args.map(x=>typeof x==='object'?x.id:x)]);
   if(op.endsWith('Gradient'))return {addColorStop(){}};
  };
 }
 return c;
}
function fixture(){
 const layers=[],images=[];
 const document={createElement(name){
  assert.equal(name,'canvas');
  const layer=context();layers.push(layer);
  layer.createImageData=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
  layer.putImageData=({data})=>{assert.ok(data.some((byte,i)=>i%4===3&&byte))};
  return {id:'foam',getContext:()=>layer};
 }};
 class Image {
  constructor(){this.id='god';images.push(this)}
  finish(size=1254){this.naturalWidth=this.naturalHeight=size;this.onload()}
 }
 const god=vm.runInNewContext(source+'\nSeaGod',{document,Image});
 const load=async()=>{
  const pending=god.prepare();
  images.at(-1).finish();
  assert.equal(await pending,true);
 };
 function frame(options,t=1,w=390,h=844){
  const c=context();god.draw(c,w,h,t,options);c.check();
  layers.forEach(layer=>layer.check());
  return c.calls;
 }
 return {frame,layers,images,god,load};
}

test('the final encounter loads a single portrait on demand and never draws a placeholder',async()=>{
 const {frame,images,god,layers}=fixture();
 for(const options of [{rise:0},{opacity:0},{rise:-1}])assert.deepEqual(frame(options),[]);
 assert.deepEqual(frame({},0,0,640),[]);
 assert.equal(images.length,0);
 const pending=god.prepare();
 assert.equal(god.prepare(),pending);
 assert.deepEqual(frame({}),[]);
 assert.equal(images.length,1);
 assert.equal(images[0].src,'rpg/poseidon/lord.webp');
 images[0].finish();
 assert.equal(await pending,true);
 assert.equal(await god.prepare(),true);
 for(let t=0;t<=5;t++){
  const surfaced=frame({rise:1},t);
  const art=surfaced.filter(cmd=>cmd[0]==='drawImage'&&cmd[1]==='god');
  assert.deepEqual(art,[['drawImage','god',0,0,1254,1254]]);
  const clip=surfaced.findIndex(cmd=>cmd[0]==='clip');
  assert.ok(clip>=0&&clip<surfaced.indexOf(art[0]));
  assert.ok(surfaced.some(cmd=>cmd[0]==='drawImage'&&cmd[1]==='foam'));
 }
 assert.equal(layers.length,1);
 assert.equal(images.length,1);
 assert.deepEqual(frame({opacity:0}),[]);
});

test('a failed download or corrupt portrait can retry immediately without per-frame requests',async()=>{
 const {frame,images,god,load}=fixture();
 assert.deepEqual(frame({}),[]);
 const pending=god.prepare();
 images[0].onerror();
 assert.equal(await pending,false);
 assert.deepEqual(frame({}),[]);
 assert.equal(images.length,1);
 const retry=god.prepare();
 images[1].finish(0);
 assert.equal(await retry,false);
 await load();
 assert.equal(images.length,3);
 assert.ok(frame({}).length>0);
});

test('the lord emerges at the gate and advances towards a lower waterline on mobile and desktop',async()=>{
 const {frame,load}=fixture();
 await load();
 for(const [w,h,line] of [[390,844,.60],[1280,720,.693]]){
  let previousY=h*.48,previousSize=0;
  for(const rise of [.01,.3,.7,1]){
   const [position,scale]=frame({rise,reduced:true},1,w,h);
   assert.equal(position[0],'translate');
   assert.ok(Math.abs(position[1]-w/2)<w*.06);
   assert.ok(position[2]>previousY);
   assert.equal(scale[0],'scale');
   assert.equal(scale[1],scale[2]);
   assert.ok(scale[1]>previousSize);
   previousY=position[2];previousSize=scale[1];
  }
  assert.ok(Math.abs(previousY/h-line)<.001);
 }
});

test('rush lightning and speaking animate independently, with stable reduced motion',async()=>{
 const {frame,load}=fixture();
 await load();
 const idle=frame({}),thunder=frame({attack:1}),talking=frame({speak:1});
 const strokes=commands=>commands.filter(cmd=>cmd[0]==='stroke').length;
 assert.ok(strokes(thunder)>strokes(idle));
 assert.ok(talking.some(cmd=>cmd[0]==='quadraticCurveTo'));
 assert.ok(!idle.some(cmd=>cmd[0]==='quadraticCurveTo'));
 assert.notDeepEqual(talking,frame({speak:1},1.25));
 const staticFrame=t=>frame({attack:1,speak:1,reduced:true},t);
 assert.deepEqual(staticFrame(1),staticFrame(2.8));
});
