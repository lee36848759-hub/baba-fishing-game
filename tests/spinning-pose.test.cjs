'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const page=read('index.html');
const rig=read('rpg/fight-rig.js');
function section(a,b){
 const start=page.indexOf(a),end=page.indexOf(b,start);
 assert.ok(start>=0&&end>start);
 return page.slice(start,end);
}
test('reel seat is at the right hand while the crank and left wrist share an orbit',()=>{
 const gradient=()=>({addColorStop(){}});
 let crank,depth=0;
 const calls={save(){depth++},restore(){depth--},createLinearGradient:gradient,createRadialGradient:gradient};
 const ctx=new Proxy(calls,{get:(o,k)=>o[k]??(()=>{})});
 const FightRig=vm.runInNewContext(rig+'\nFightRig',{
  window:{matchMedia:()=>({matches:false})},BabaArt:{image:()=>({}),reels:{}},
  GripArt:{rod(){},knob(ctx,hero,at,width,flip){assert.equal(flip,false);crank=at}}
 });
 const points=[];
 for(let i=0;i<=32;i++){
  FightRig.paint(ctx,{rod:'rodS0',reel:'reelS0',artKey:'reelS0',bait:false,rank:1},'nami',[180,150],i*Math.PI/16,.35);
  assert.equal(depth,0);
  const [x,y]=crank.map((v,i)=>v-FightRig.seat[i]);
  points.push([x*Math.cos(.35)-y*Math.sin(.35),x*Math.sin(.35)+y*Math.cos(.35)]);
 }
 const range=k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]));
 assert.ok(points.every(([x,y])=>x<-68&&y>0));
 assert.ok(range(0)>36&&range(1)>56);
 for(let i=0;i<2;i++)assert.ok(Math.abs(points.at(-1)[i]-points[0][i])<1e-6);
});
test('reeling animates the crank and easing stops it while drag lets line out',()=>{
 const advance=vm.runInNewContext(section('function spring(', 'function metalStroke(')+'\nanimateRodMotion',{calmMotion:{matches:false}});
 const p={age:0,crank:0,spool:0};
 const run=(drag,reel,gear={})=>{
  for(let i=0;i<60;i++)advance(p,1/60,i/60,gear,50,.8,drag,reel,false,0,.25);
 };
 run(false,true);assert.ok(Math.abs(p.crank)>1);
 run(true,false);assert.ok(p.rpm<.0001&&p.slip>1);
 const stopped=p.crank;
 run(false,true,{reel:'electricReel'});
 assert.ok(Math.abs(p.crank-stopped)<1e-6);
});
