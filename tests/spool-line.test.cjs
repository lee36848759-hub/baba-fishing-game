'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const source=read('rpg/spool-line.js')+'\n'+read('rpg/angler-art.js')+'\nBabaArt';
const models=Array.from({length:10},(_,n)=>'reelS'+n);

function setup(){
 const listeners={},encodes=[];
 function canvas(){
  const cells=new Set(),stack=[];
  let x=0;
  const surface={cells,depth:()=>stack.length,getContext:()=>ctx,
   toBlob(cb){encodes.push(()=>cb({}))}};
  function check(...values){
   for(const v of values)if(typeof v==='number')assert.ok(Number.isFinite(v),'finite winding coordinates');
  }
  const gradient=(...args)=>{check(...args);return {addColorStop:check}};
  const ctx=new Proxy({
   canvas:surface,save(){stack.push(x)},restore(){assert.ok(stack.length);x=stack.pop()},
   translate(dx,dy){check(dx,dy);x+=dx},rect:check,
   createLinearGradient:gradient,createRadialGradient:gradient,
   stroke(){cells.add(Math.floor(x/448))}
  },{get:(obj,key)=>obj[key]??check});
  return surface;
 }
 class Image{
  constructor(src,w=245,h=310){
   this.src='https://example.test/game/'+src;this.naturalWidth=w;this.naturalHeight=h;
   this.tagName='IMG';this.isConnected=true;this.complete=true;
  }
  get currentSrc(){return this.src}
 }
 const document={createElement:canvas,addEventListener(type,fn,options){
  if(options===true||options?.capture)listeners[type]=fn;
 }};
 let id=0;
 class BlobURL extends URL{static createObjectURL(){return 'blob:mock/'+(++id)}}
 const art=vm.runInNewContext(source,{document,Image,HTMLImageElement:Image,Path2D:class{rect(){}},URL:BlobURL});
 return {art,Image,load:target=>listeners.load({target}),encodes};
}

test('wound spools cover all bare atlas views and share the scene material cache across frames',()=>{
 const {art,Image}=setup();
 for(const key of [...models,'knightReel','blackKnightReel']){
  const src=new Image(art.reels[key].path,1792,418);
  const body=art.material(src,'fishing',.8);
  // The first two S9 views already include a wound spool.
  assert.deepEqual([...body.cells],key==='reelS9'?[2,3]:[0,1,2,3],key);
  assert.equal(body.depth(),0,key);
  assert.equal(art.material(src,'fishing',.8),body,key);
  const night=art.material(src,'blackSea',.8);
  assert.notEqual(night,body);
  assert.deepEqual(night.cells,body.cells);
 }
});

test('single-view equipment includes the rainbow reel and skips original wound artwork and unrelated sprites',()=>{
 const {art,Image}=setup();
 for(const file of [...models.map(id=>'art/'+id+'.webp'),'art/rainbowReel.webp','kingdom/knightReel.webp','gate/blackKnightReel-shop.svg?v=2']){
  const body=art.material(new Image('rpg/'+file),'windmill');
  assert.deepEqual([...body.cells],[0],file);
 }
 for(const file of ['island/fusionReel.webp','treasures/cursedReel.webp','art/toyS.webp','angles/electric-reel-hd.webp?v=2','art/luffy.webp','rig/rod-seats.webp']){
  const body=art.material(new Image('rpg/'+file),'windmill');
  assert.equal(body.cells.size,0,file);
 }
});

test('the shop reuses one wound thumbnail, preserves the S-grade glow and ignores its own load event',async()=>{
 const {Image,load,encodes}=setup();
 const path='rpg/kingdom/knightReel.webp';
 const normal=new Image(path),epic=new Image(path+'#s-grade');
 load(normal);load(epic);
 assert.equal(encodes.length,1);
 encodes.shift()();
 await new Promise(setImmediate);
 assert.match(normal.src,/^blob:/);
 assert.equal(epic.src,normal.src+'#s-grade');
 load(epic);
 assert.equal(encodes.length,0);
});

test('a delayed thumbnail cannot change the next item in a reused dialog',async()=>{
 const {Image,load,encodes}=setup();
 const img=new Image('rpg/art/reelS4.webp');
 img.isConnected=false;load(img);
 assert.equal(encodes.length,0);
 img.isConnected=true;load(img);
 const next=new Image('rpg/art/toyS.webp').src;
 img.src=next;
 encodes.shift()();
 await new Promise(setImmediate);
 assert.equal(img.src,next);
});
