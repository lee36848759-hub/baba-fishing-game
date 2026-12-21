'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path));
const source=read('rpg/fight-rig.js').toString();
function rig(image=path=>({path}),ready=()=>true){
 return vm.runInNewContext(source+';FightRig',{
  window:{matchMedia:()=>({matches:true})},
  performance:{now:()=>500},
  BabaArt:{image,material:art=>art,ready}
 });
}

test('the obsidian blank stays on the royal guides through the bend, independently of the inventory icon',()=>{
 const loads=[];
 const r=rig(path=>{loads.push(path);return {path,width:1500,height:167,naturalWidth:1500}});
 const art=r.royalRodImage('obsidianRod');
 assert.equal(art,r.royalRodImage('obsidianRod'));
 assert.deepEqual(loads,['rpg/volcano/shaft.webp']);
 assert.notEqual(art,r.royalRodImage('crystalRod'));
 assert.equal(r.royalFieldArt({rodImage:art,scene:'volcanoIsland'}),art);
 const calls=[],points=[];
 const pen={save(){},restore(){},rotate(rad){assert.ok(Number.isFinite(rad))},
  translate(x,y){points.push({x,y})},drawImage(...args){calls.push(args)}};
 const nodes=[r.spinJoint];
 for(let i=1;i<=28;i++){
  const p=nodes.at(-1),a=-2.28-2.1*(i/28)**1.42;
  nodes.push({x:p.x+7*Math.cos(a),y:p.y+7*Math.sin(a)});
 }
 r.royalFlex(pen,art,nodes,r.royalRodFit.blank,r.royalRodFit.spinHeight);
 assert.deepEqual(points,nodes.slice(1));
 assert.equal(calls.length,nodes.length-1);
 let end=art.width*r.royalRodFit.blank;
 for(const [image,x,,width] of calls){
  assert.equal(image,art);
  assert.ok(Math.abs(x+width-end)<1e-6);
  end=x;
 }
 assert.equal(end,0);
});

function trace(draw){
 const plumes=[],colors=[],lights=[];
 let depth=0,shaft=false;
 const pen={
  globalAlpha:1,save(){depth++},restore(){depth--},getTransform:()=>({b:0,d:1}),
  createRadialGradient:()=>({addColorStop(at,color){colors.push(color)}}),scale(){},rotate(){},fillRect(){},
  translate(x,y){if(!shaft)lights.push([x,y])},drawImage(img,...args){
   if(img.path!=='rpg/volcano/fire-plumes.webp'){shaft=true;return}
   assert.equal(shaft,false,'fire belongs behind the rod');
   const [x,y,w,h]=args;
   assert.ok(args.every(Number.isFinite));
   assert.ok(x>=0&&y>=0&&x+w<=960&&y+h<=672);
   assert.ok(x%96===0&&y%112===0&&w===96&&h===112);
   plumes.push(args);
  },
  moveTo(){},lineTo(){},beginPath(){},closePath(){},stroke(){},ellipse(){},
  fill(){colors.push(this.fillStyle)}
 };
 draw(pen);
 assert.equal(depth,0);
 return {plumes,colors,lights};
}

test('fire is independent of S grade and forge glow on the cast and first-person rigs',()=>{
 const r=rig(path=>({path,width:1500,height:167,naturalWidth:1500}));
 const rodImage=r.royalRodImage('obsidianRod');
 const nodes=[r.spinJoint,{x:154,y:130},{x:71,y:116},{x:59,y:190}];
 for(const [sGradeRod,forgeRod] of [[false,false],[true,false],[false,true]]){
  for(const obsidian of [false,true]){
   const field=trace(c=>r.royalStage(c,rodImage,80,260,257,31,43,11,14,360,1,sGradeRod,forgeRod,obsidian));
   const fight=trace(c=>r.fightRodAura(c,{obsidian,rodImage,sGradeRod,forgeRod},nodes));
   for(const frame of [field,fight]){
    assert.equal(frame.plumes.length>0,obsidian);
    if(obsidian)assert.ok(new Set(frame.colors).size>=4);
   }
  }
 }
});

test('fire follows the bent shaft, loops without frame history and remains visible with reduced motion',()=>{
 const r=rig();
 const path=[{x:120,y:220},{x:120,y:220},{x:120,y:100},{x:240,y:100}];
 const at=seconds=>trace(c=>r.rodFlames(c,{x:0,y:220},path,14,seconds));
 const still=at(0);
 assert.ok(still.plumes.length);
 for(const [x,y] of [[0,220],[120,220],[120,160],[120,100],[240,100]]){
  assert.ok(still.lights.some(([u,v])=>Math.hypot(x-u,y-v)<12));
 }
 assert.deepEqual(at(1),still);
 r.reducedMotion.matches=false;
 assert.notDeepEqual(at(.5).plumes,still.plumes);
 assert.deepEqual(at(),at(.5));
 assert.deepEqual(at(2.5),still);
 assert.equal(trace(c=>r.rodFlames(c,path[0],[path[0]],14)).plumes.length,0);
});

test('a cold atlas keeps the shaft glow, then draws all plumes using one decoded image',()=>{
 let ready=false,loads=0;
 const r=rig(path=>{loads++;return {path}},()=>ready);
 const frame=()=>trace(c=>r.rodFlames(c,{x:1,y:12},[{x:310,y:200}],17,1.5));
 const cold=frame();
 assert.equal(cold.plumes.length,0);assert.ok(cold.lights.length>=24);
 ready=true;
 const hot=frame();
 assert.equal(hot.plumes.length,24);assert.equal(loads,1);
 assert.equal(new Set(hot.plumes.map(a=>a[0]+','+a[1])).size,24);
 const sheet=read('rpg/volcano/fire-plumes.webp');
 assert.equal(sheet.toString('ascii',0,4),'RIFF');
 assert.equal(sheet.toString('ascii',12,16),'VP8X');
 assert.equal(sheet.readUIntLE(24,3)+1,960);assert.equal(sheet.readUIntLE(27,3)+1,672);
 assert.ok(read('rpg/volcano/blazingRod.webp').includes(Buffer.from('ANMF')));
 assert.ok(!read('rpg/volcano/blazingRodStill.webp').includes(Buffer.from('ANMF')));
});

test('the obsidian rod art has a transparent square icon and a continuous centered shaft',async()=>{
 const files=['obsidianRod','shaft'].map(name=>read('rpg/volcano/'+name+'.webp'));
 for(const bytes of files)assert.equal(bytes.toString('ascii',8,12),'WEBP');
 let canvas;
 try{canvas=require('@napi-rs/canvas')}catch(error){if(error.code==='MODULE_NOT_FOUND')return;throw error}
 const [icon,shaft]=await Promise.all(files.map(bytes=>canvas.loadImage(bytes)));
 assert.equal(icon.width,icon.height);
 const pen=canvas.createCanvas(shaft.width,shaft.height).getContext('2d');
 pen.drawImage(shaft,0,0);
 const b=pen.getImageData(0,0,shaft.width,shaft.height).data;
 assert.equal(b[3],0);
 for(let x=2;x<shaft.width*.99;x++){
  const alpha=b[(Math.floor(shaft.height/2)*shaft.width+x)*4+3];
  assert.ok(alpha>128,'gap in the rod at '+x);
 }
});
