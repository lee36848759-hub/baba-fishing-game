'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p));
const painted=file=>{
 const data=read(file.split('?')[0]);
 assert.equal(data.toString('ascii',8,12),'WEBP',file);
 assert.equal(data.readUInt32LE(4)+8,data.length,file);
 if(!file.includes('dawn')&&!file.includes('voyage')){
  assert.equal(data.toString('ascii',12,16),'VP8X');
  assert.ok(data[20]&16,'missing alpha: '+file);
 }
 return {file,complete:true,naturalWidth:1024,naturalHeight:1024,width:1024,height:1024};
};

test('The frozen deck is confined to Glacier Road across standby, fighting and travel',()=>{
 const loads=[],draws=[];
 const BabaArt={ready:i=>i.complete,material:i=>i,image:file=>{
  loads.push(file);
  return file.includes('/sail/')?{file,naturalWidth:1672,naturalHeight:941,complete:true}:painted(file);
 }};
 const ship=vm.runInNewContext(read('rpg/sail/foredeck.js')+';SailingShip',{BabaArt});
 for(const [w,h] of [[390,396],[390,830],[894,396]]){
  for(const point of ['crystalCastle','glacierRoad','glacierRoad','deep']){
   for(const fight of [false,true]){
    draws.length=0;
    const deck=ship.bow({drawImage:(img,...args)=>draws.push([img.file,...args])},w,h,point,fight);
    assert.equal(draws.length,fight?1:3);
    assert.equal(deck.ground,.91*h);
    for(const [file,...values] of draws){
     assert.equal(file.split('?')[0],point==='glacierRoad'?'rpg/glacier/bow.webp':'rpg/sail/bow.webp');
     assert.ok(values.every(Number.isFinite));
    }
   }
  }
 }
 assert.equal(loads.length,2);
});

test('Three skiffs and drifting ice replace the still only after their sprites decode',()=>{
 const paths=[],boats=[],drift=[];
 let loaded=false,depth=0;
 const ctx={
  drawImage(img,...a){
   if(!img.file)return;
   paths.push(img.file);assert.ok(a.every(Number.isFinite));
   if(/boat/.test(img.file))boats.push(img.file);
  },
  save(){depth++},restore(){depth--},translate(x,y){drift.push([x,y])},
  scale(){},rotate(){},ellipse(){},beginPath(){},moveTo(){},quadraticCurveTo(){},
  lineTo(){},closePath(){},fill(){},stroke(){}
 };
 const document={createElement:()=>({getContext(){return {canvas:this,drawImage(){},scale(){}}}})};
 const BabaArt={image:painted,ready:i=>loaded||i.file.includes('voyage')};
 const scene=vm.runInNewContext(read('rpg/glacier/scene.js')+';GlacierScene',{document,BabaArt});
 scene.draw(ctx,390,830,4);
 assert.deepEqual(paths,['rpg/glacier/voyage.webp']);
 loaded=true;
 const frame=(time,reduced)=>{
  drift.length=paths.length=boats.length=0;
  assert.equal(scene.draw(ctx,390,830,time,{reduced}),830*.425);
  assert.equal(depth,0);
  assert.equal(boats.length,3);
  assert.equal(new Set(boats).size,3);
  assert.ok(paths.includes('rpg/glacier/dawn.webp'));
  assert.ok(paths.includes('rpg/glacier/ice1.webp'));
  return drift.slice();
 };
 assert.notDeepEqual(frame(1,false),frame(8,false));
 assert.deepEqual(frame(1,true),frame(8,true));
});
