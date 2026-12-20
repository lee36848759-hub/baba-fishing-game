'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../rpg/angler-art.js'),'utf8');
function harness(){
 const work=[],counts={read:0,write:0};
 const width=25,height=285;
 const img={naturalWidth:width,naturalHeight:height,complete:true,pixels:new Uint8ClampedArray(width*height*4)};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  img.pixels.set([234,154,103,x<2?0:x===2?125:255],(y*width+x)*4);
 }
 function createElement(){
  const canvas={},ctx={
   drawImage(source){canvas.data=source.pixels?.slice()||source.data.slice()},
   getImageData(){counts.read++;return {data:canvas.data.slice()}},
   putImageData(p){counts.write++;canvas.data=p.data},
   clearRect(){},save(){},restore(){},fillRect(){},createLinearGradient(){return {addColorStop(){}}}
  };
  canvas.getContext=()=>ctx;
  return canvas;
 }
 const art=vm.runInNewContext(code+'\nBabaArt',{document:{createElement},requestIdleCallback:fn=>work.push(fn)});
 const paint=(point,style='hands')=>art.material(img,point,.9,undefined,style);
 const warm=point=>art.prime(img,point,.9,undefined,'hands');
 return {art,paint,warm,img,counts,work};
}

test('paint changes with the water and sun, preserving transparent margins and partial coverage',()=>{
 const {art,paint,img}=harness();
 const day=paint('kuwaIsland'),ice=paint('glacierRoad'),moon=paint('ghostIsland');
 for(const out of [day,ice,moon]){
  for(let i=3;i<img.pixels.length;i+=4)assert.equal(out.data[i],img.pixels[i]);
 }
 const i=4*(16*25+12);
 assert.ok(day.data[i]>ice.data[i]&&ice.data[i]>moon.data[i]);
 assert.ok(day.data[i]-day.data[i+2]>moon.data[i]-moon.data[i+2]);
 assert.notEqual(art.tackleColor('#e7bb62','kuwaIsland'),art.tackleColor('#e7bb62','ghostIsland'));
 // Procedural rod colours and an opaque patch of the same gear use the same palette.
 const sample=paint('glacierRoad','tackle').data.slice(i,i+3);
 assert.equal('#'+Buffer.from(sample).toString('hex'),art.tackleColor('#ea9a67','glacierRoad'));
});
test('fast bite and fully prelit sprites agree without any per-frame pixel passes',()=>{
 const baseline=harness().paint('kuwaIsland');
 for(const batches of [0,1,2,7]){
  const {paint,warm,work,counts}=harness();
  warm('kuwaIsland');
  for(let i=0;i<batches&&work.length;i++)work.shift()();
  const first=paint('kuwaIsland');
  assert.deepEqual(first.data,baseline.data);
  while(work.length)work.shift()();
  for(let i=0;i<100;i++)assert.equal(paint('kuwaIsland'),first);
  assert.deepEqual(counts,{read:1,write:1});
 }
});
test('a late preload cannot replace the active point, and ordinary scene artwork bypasses cel shading',()=>{
 const {paint,warm,work,counts}=harness();
 warm('glacierRoad');
 const current=paint('ghostIsland');
 while(work.length)work.shift()();
 assert.equal(paint('ghostIsland'),current);
 paint('cabin');paint('kuwaIsland','');
 assert.deepEqual(counts,{read:1,write:1});
});
