'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../rpg/glacier/scene.js'),'utf8');

const halfOpacity=.54+.30*.5;
function setup(Worker){
 let clock=0;
 const layers=[],overlays=[];
 function createElement(){
  const canvas={};
  const ctx=new Proxy({canvas,draws:0,crystals:0},{
   get(obj,key){return obj[key]??(()=>{obj.draws++;if(key==='ellipse')obj.crystals++;return ctx})}
  });
  layers.push(ctx);
  canvas.getContext=()=>ctx;
  return canvas;
 }
 const context=vm.createContext({
  document:{createElement,currentScript:{src:'rpg/glacier/scene.js'}},devicePixelRatio:3,performance:{now:()=>clock},
  Worker,OffscreenCanvas:class{},
  BabaArt:{image:path=>({path}),ready:img=>img.path.includes('voyage')}
 });
 const scene=vm.runInContext(source+';GlacierScene',context);
 const screen={save(){},restore(){},drawImage(img,...rect){overlays.push({img,rect,alpha:this.globalAlpha})}};
 function warm(){scene.draw(screen,390,701,0,{warmFrost:true,fightHeight:844})}
 function frost(w=390,h=844,progress=.5){clock+=16;scene.frost(screen,w,h,progress);return overlays.at(-1)}
 return {warm,frost,layers,overlays};
}

test('warmup spreads the original frost pattern over short slices before the first fight',()=>{
 const {warm,frost,layers}=setup();
 const costs=[];
 for(let i=0;i<40;i++){
  const before=layers[0]?.draws||0;
  warm();costs.push(layers[0].draws-before);
 }
 const total=layers[0].draws;
 assert.equal(layers[0].crystals,1040);
 assert.ok(Math.max(...costs)<total/10);
 const first=frost();
 assert.equal(first.alpha,halfOpacity);
 const count=layers.length;
 for(let i=0;i<60;i++)assert.equal(frost().img,first.img);
 assert.equal(layers.length,count);
 assert.equal(layers[0].draws,total);
});

test('casting prepares the full fight viewport off-thread and reuses the transferred sheet',()=>{
 const jobs=[];
 class Worker{
  constructor(url){assert.equal(url,'rpg/glacier/scene.js');jobs.push(this)}
  postMessage(args){this.args=args}
  terminate(){this.done=true}
 }
 const {warm,frost,layers}=setup(Worker);
 warm();warm();assert.equal(jobs.length,1);
 assert.equal(layers.length,0);assert.equal(jobs[0].args.h,844);
 const env=vm.createContext({
  OffscreenCanvas:class{
   getContext(){return new Proxy({canvas:this},{get:(o,k)=>o[k]??(()=>({addColorStop(){}}))})}
   transferToImageBitmap(){return {width:this.width,height:this.height}}
  },
  postMessage(sheet,transfers){
   assert.equal(sheet,transfers[0]);assert.equal(sheet.height,1180);
   jobs[0].onmessage({data:sheet});
  }
 });
 vm.runInContext('const WorkerGlobalScope=Object;\n'+source,env);
 env.onmessage({data:jobs[0].args});
 assert.equal(jobs[0].done,true);assert.equal(frost().alpha,halfOpacity);
 assert.equal(jobs.length,1);assert.equal(layers.length,2);
});

test('if a WebView blocks the worker the sliced texture still finishes',()=>{
 let job;
 class Worker{constructor(){job=this}postMessage(){}terminate(){}}
 const {warm,frost}=setup(Worker);
 warm();job.onerror({preventDefault(){}});
 for(let i=0;i<40;i++)warm();
 assert.equal(frost().alpha,halfOpacity);
});

test('cold fights fade in the finished sheet and rotation preserves frost during the next build',()=>{
 const {frost,overlays}=setup();
 const rim=frost(390,844,0);
 assert.ok(rim.alpha>0);
 let first=rim;
 for(let i=0;i<40&&first.img===rim.img;i++)first=frost();
 assert.notEqual(first.img,rim.img);
 assert.ok(first.alpha>0&&first.alpha<halfOpacity);
 for(let i=0;i<12;i++)frost();
 const interim=frost(844,390);
 assert.equal(interim.img,first.img);
 assert.equal(interim.alpha,halfOpacity);
 assert.deepEqual(interim.rect,[0,0,844,390]);
 for(let i=0;i<40;i++)frost(844,390);
 assert.notEqual(overlays.at(-1).img,first.img);
 assert.equal(overlays.at(-1).alpha,halfOpacity);
});

test('a slow worker cannot leave a blank first frame, and the fallback rim is reused',()=>{
 class Worker{postMessage(){} terminate(){}}
 const {frost,layers}=setup(Worker);
 const start=frost(390,844,0);
 assert.ok(start.alpha>0);
 assert.deepEqual(start.rect,[0,0,390,844]);
 const next=frost(390,844,1/60);
 assert.equal(next.img,start.img);
 assert.ok(next.alpha>start.alpha);
 assert.equal(layers.length,1);
});

test('the lens follows the freeze gauge, from a visible rim to translucent ice at the center',()=>{
 const page=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.match(page,/if\(winter\?\.exposed\)GlacierScene\.frost\(ctx,w,h,winter\.ratio,/);
 const {warm,frost,layers}=setup();
 for(let i=0;i<40;i++)warm();
 const edge=frost(390,844,0),cut=layers[1];
 assert.ok(edge.alpha>0);
 assert.equal(cut.globalAlpha,1);
 const middle=frost(390,844,.5);
 assert.ok(middle.alpha>edge.alpha);
 assert.equal(cut.globalAlpha,1);
 const full=frost(390,844,1);
 assert.ok(full.alpha>middle.alpha&&full.alpha<1);
 assert.ok(cut.globalAlpha>0&&cut.globalAlpha<1);
 const cost=cut.draws;
 assert.equal(frost(390,844,1).alpha,full.alpha);
 assert.equal(cut.draws,cost);
 assert.equal(frost(390,844,0).alpha,edge.alpha);
 assert.equal(cut.globalAlpha,1);
});
