'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../rpg/nasr/scene.js'),'utf8');

function scene(){
 const bow={naturalWidth:1672,naturalHeight:941};
 const paint={fillRect(){},createLinearGradient:()=>({addColorStop(){}})};
 const document={createElement:()=>({getContext:()=>({...paint,drawImage(){}})})};
 const BabaArt={image:url=>url.endsWith('/bow.webp')?bow:null,ready:Boolean};
 const api=vm.runInNewContext(code+';NasrScene',{document,BabaArt});
 // Map source pixels through the actual canvas transforms, including the roll.
 const stack=[],layers=[];
 let project=(x,y)=>[x,y];
 function transform(a,b,c,d,e,f){
  const parent=project;
  project=(x,y)=>parent(a*x+c*y+e,b*x+d*y+f);
 }
 const ctx={...paint,transform,
  save(){stack.push(project)},restore(){project=stack.pop()},
  translate(x,y){transform(1,0,0,1,x,y)},
  rotate(t){const c=Math.cos(t),s=Math.sin(t);transform(c,s,-s,c,0,0)},
  drawImage(img,...args){
   if(args.length===4)args.unshift(0,0,img.width,img.height);
   const [sx,sy,sw,sh,x,y,w,h]=args,screen=project;
   layers.push({img,at:(u,v)=>screen(x+(u-sx)*w/sw,y+(v-sy)*h/sh)});
  }
 };
 return (w,h,t,opts={})=>{
  layers.length=0;
  const view=api.draw(ctx,w,h,t,opts);
  assert.equal(stack.length,0);
  const ship=layers.filter(l=>l.img===bow);
  return {view,rig:ship[0],floor:ship.at(-1),flag:layers.find(l=>l.img!==bow)};
 };
}

test('the foreground planks overlap both ends of the control panel throughout the swell',()=>{
 const frame=scene();
 for(const [w,h] of [[320,607],[390,572],[1024,768],[844,307]]){
  for(let i=0;i<=600;i++){
   const {floor}=frame(w,h,i/10);
   const [left,y1]=floor.at(0,941),[right,y2]=floor.at(1672,941);
   assert.ok(left<0&&right>w&&Math.min(y1,y2)>h+1,`${w}×${h} at ${i/10}s`);
  }
 }
});

test('the same pennant stays pinned to the port shroud and rolls with it',()=>{
 const frame=scene(),cloth=frame(390,572,0).flag.img;
 for(const [w,h] of [[390,572],[844,307]])for(const fight of [false,true]){
  const still=frame(w,h,3,{fight,reduced:true});
  assert.equal(still.view.tilt,0);
  assert.equal(still.view.lift,0);
  const length=still.flag.at(400,104)[0]-still.flag.at(0,104)[0];
  for(const t of [0,.7,1.92,2.24,3.6,8.1]){
   const {rig,flag}=frame(w,h,t,{fight});
   assert.equal(flag.img,cloth);
   const [x,y]=rig.at(77,348),[fx,fy]=flag.at(0,104);
   assert.ok(Math.hypot(fx-x,fy-y)<1e-6,'flag root left the rope');
   const [rx,ry]=rig.at(177,348),[tx,ty]=flag.at(400,104);
   assert.ok(Math.abs(Math.hypot(tx-x,ty-y)-length)<1e-6);
   assert.ok(Math.abs(Math.atan2(ty-y,tx-x)-Math.atan2(ry-y,rx-x))<1e-6);
  }
 }
});
