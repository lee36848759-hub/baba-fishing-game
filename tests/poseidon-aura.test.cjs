'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=name=>readFileSync(join(__dirname,'..',name),'utf8');
const source=read('rpg/poseidon/aura.js'),html=read('index.html');

function fixture(blocked=false){
 const layers=[],samples=[];
 function context(){
  const calls=[],stack=[],c={calls,globalAlpha:.8,
   save(){stack.push(this.globalAlpha)},
   restore(){assert.ok(stack.length);this.globalAlpha=stack.pop()},
   check(){assert.equal(stack.length,0);assert.equal(this.globalAlpha,.8)},
   createRadialGradient(){return {addColorStop(){}}},
   createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
   putImageData(img){this.rgba=img.data},
   getImageData(x,y,w,h){
    if(blocked)throw Error('canvas read unavailable');
    const image=this.createImageData(w,h);
    // A small opaque rectangle with generous transparent space around it.
    for(let j=72;j<177;j++)for(let i=48;i<108;i++)image.data[4*(w*j+i)+3]=255;
    samples.push(this);return image;
   }
  };
  for(const op of ['translate','scale','rotate','drawImage','fillRect']){
   c[op]=(...args)=>{
    for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a));
    calls.push([op,...args.map(a=>a?.id??a),c.globalAlpha]);
   };
  }
  return c;
 }
 const document={createElement(tag){
  assert.equal(tag,'canvas');
  const c=context(),tile={id:layers.length,getContext:()=>c};
  c.tile=tile;layers.push(c);return tile;
 }};
 const aura=runInNewContext(source+'\nPoseidonAura',{document});
 function draw(...args){
  const ctx=context();aura.draw(ctx,87,15,...args);ctx.check();return ctx.calls;
 }
 return {draw,layers,samples};
}

test('the halo follows the exact pose cell, samples it once and preserves the canvas state',()=>{
 const {draw,layers,samples}=fixture();
 const strip={id:'strip',naturalWidth:640,naturalHeight:320,complete:true};
 const frame=(t,reduce=false,cell=2,w=150)=>draw(w,w*2,t,reduce,.75,strip,cell,160);
 const start=frame(1);
 assert.deepEqual(start[0],['translate',87,15,.8]);
 assert.ok(start[1][0]==='drawImage'&&start[1].at(-1)<=.8*.75);
 const tile=samples[0];
 assert.deepEqual(tile.calls[0].slice(1,6),['strip',320,0,160,320]);
 const at=x=>tile.rgba.slice(4*(100*tile.tile.width+x),4*(100*tile.tile.width+x)+4);
 const [r,g,b,a]=at(43);
 assert.ok(g>r&&g>b&&a>128,'saturated emerald just outside the silhouette');
 assert.ok(at(47)[3]>at(34)[3]);
 assert.equal(at(0)[3],0);
 const count=layers.length;
 assert.notDeepEqual(frame(2),start);
 assert.deepEqual(frame(1,true),frame(19,true));
 frame(3,false,2,320);
 assert.equal(samples.length,1);
 assert.equal(layers.length,count);
 frame(1,false,3);
 assert.equal(samples.length,2);
 assert.equal(samples[1].calls[0][2],480);
 assert.deepEqual(frame(1),start);
});

test('first-person and unavailable sprite masks use a soft glow with cached wisps and motes',()=>{
 const {draw,layers}=fixture(true);
 assert.deepEqual(draw(0,216,1),[]);
 assert.deepEqual(draw(100,216,1,false,0),[]);
 assert.equal(layers.length,0);
 const still=draw(100,216,1,true,.5);
 assert.ok(still.some(c=>c[0]==='fillRect'));
 assert.ok(still.some(c=>c[0]==='drawImage'));
 assert.deepEqual(draw(100,216,9,true,.5),still);
 const img={naturalWidth:100,naturalHeight:216};
 assert.deepEqual(draw(100,216,1,true,.5,img),still);
 const count=layers.length;
 assert.notDeepEqual(draw(100,216,2,false,.5,img),still);
 assert.equal(layers.length,count);
});

test('only the visible angler wearing all three pieces glows underneath the body in every stage pose',()=>{
 const RPG=runInNewContext(read('rpg/model.js')+'\nRPG');
 const draw=html.slice(html.indexOf('function drawFigure('),html.indexOf('function drawStage('));
 const c={hero:'one',shirt:'poseidonShirt',pants:'poseidonPants',slots:['poseidonManica']};
 const p={hero:'one',x:160,ground:510,lift:17,baseline:.91,width:152,height:340,sourceWidth:160,frame:2,img:{}};
 const events=[],scope={
  RPG,BABA:{hero:()=>c},ctx:{save(){},restore(){},translate(x,y){events.push([x,y])}},
  time:1.8,calmMotion:{matches:true},currentLocation:'fishing',
  WingArt:{draw(ctx,wing,scene,mode){events.push(mode)}},
  PoseidonAura:{draw(ctx,...args){events.push(args)}},
  drawRod(){events.push('rod')},BabaArt:{material:img=>img},paintAngler(){events.push('body')},
  resultWon:false,landedCatch:null
 };
 const render=runInNewContext(draw+'\ndrawFigure',scope);
 for(const phase of ['menu','ready','waiting','bite','outcome','victory']){
  events.length=0;
  scope.phase=phase;p.victory=scope.resultWon=phase==='victory';p.finished=p.victory||phase==='outcome';
  render(p);
  assert.deepEqual(events[0],[p.x,p.ground-p.lift]);
  assert.deepEqual(events[2],[0,-p.height*p.baseline,p.width,p.height,scope.time,true,1,p.img,p.frame,p.sourceWidth]);
  assert.ok(events.indexOf('body')>2);
 }
 for(const change of [{hero:'other'},{shirt:null},{pants:null},{slots:[]}]){
  const original={...c};Object.assign(c,change);
  events.length=0;render(p);
  assert.deepEqual(events.slice(1),['back','body','mantle']);
  Object.assign(c,original);
 }
});
