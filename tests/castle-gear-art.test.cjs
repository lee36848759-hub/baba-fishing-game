'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const file=id=>path.join(__dirname,'..',id);
const read=id=>fs.readFileSync(file(id),'utf8');
const html=read('index.html'),RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const accessories=['raulRing','museNecklace'],gems=['whiteQuartz','blackQuartz','amethyst','roseQuartz'];
const artwork=[...accessories,...gems,'crystalRod','crystalReel','crystalShaft'];
test('castle inventory and field art ship as transparent WebPs',()=>{
 for(const key of artwork){
  const bytes=fs.readFileSync(file('rpg/castle/'+key+'.webp'));
  assert.equal(bytes.toString('ascii',8,12),'WEBP',key);
  assert.equal(bytes.readUInt32LE(4)+8,bytes.length,key);
  assert.equal(bytes[20]&0x10,0x10,key);
  if(key==='crystalReel'){
   assert.equal(bytes.readUIntLE(24,3)+1,550);
   assert.equal(bytes.readUIntLE(27,3)+1,550);
  }
 }
});
let canvas;
try{canvas=require('@napi-rs/canvas')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
test('crank, gear and wound spool move together with fixed foot on the crystal rod',{skip:!canvas},async()=>{
 const images={};
 for(const id of ['crystalReel','crystalShaft']){
  const key='rpg/castle/'+id+'.webp';
  images[key]=await canvas.loadImage(file(key));
 }
 const reel=images['rpg/castle/crystalReel.webp'];
 const surface=canvas.createCanvas(800,660),ctx=surface.getContext('2d');
 const hand=[];
 const {rig,gear}=vm.runInNewContext(read('rpg/glacier/tailor.js')+'\n'+read('rpg/fight-rig.js')+
  html.slice(html.indexOf('let equippedView;'),html.indexOf('function drawFigure('))+
  '\n;({rig:FightRig,gear:fishingGear({rod:RPG.rollEpic("crystalRod",()=>.5),reel:RPG.rollEpic("crystalReel",()=>.5)},"crystalCastle")})',{
   RPG,window:{matchMedia:()=>({matches:false})},
   document:{createElement:()=>canvas.createCanvas(1,1)},
   GripArt:{rod(){},knob(ctx,hero,center){hand.push(center)}},
   BabaArt:{reels:{},material:x=>x,image:key=>images[key],lights:{crystalCastle:{ambient:'#c9ddff',strength:.21}}},
   BABA:{assets:{crystalReel:reel}}
  });
 assert.equal(gear.img,reel);
 assert.equal(gear.rodImage,images['rpg/castle/crystalShaft.webp']);
 const angle=Math.atan2(.76,.65);
 function frame(phase){
  ctx.clearRect(0,0,800,660);
  ctx.save();ctx.translate(400,100);ctx.scale(2,2);ctx.rotate(-angle);ctx.translate(-rig.seat[0],-rig.seat[1]);
  rig.paint(ctx,gear,'nami',[100,15],phase);ctx.restore();
  function region(x,y,w,h){return ctx.getImageData(x,y,w,h).data}
  return {gear:region(455,218,42,32),spool:region(212,200,60,84),neck:region(372,136,72,70)};
 }
 const one=frame(0),two=frame(2.5),three=frame(0);
 assert.deepEqual(one,three);
 assert.deepEqual(one.neck,two.neck);
 assert.notDeepEqual(one.gear,two.gear);
 assert.notDeepEqual(one.spool,two.spool);
 assert.notDeepEqual(hand[0],hand[1]);
});
