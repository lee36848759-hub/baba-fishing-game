'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html');
const code=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const sea=read('rpg/sail/foredeck.js')+'\n'+read('rpg/points/coast.js');
const idle=()=>{};
function stage(){
 const bg={complete:true,naturalWidth:1672,width:1672,height:941},draws=[];
 const stack=[];
 let transform=[];
 const ctx={
  save(){stack.push(transform.slice())},restore(){transform=stack.pop()},
  translate(...args){transform.push(['move',...args])},rotate(a){transform.push(['roll',a])},
  scale(...args){transform.push(['scale',...args])},beginPath:idle,moveTo:idle,quadraticCurveTo:idle,
  stroke:idle,fill:idle,ellipse:idle,
  drawImage(img,...args){draws.push({img,args,transform:transform.slice()})}
 };
 const v=vm.createContext({
  ctx,sceneImage:()=>bg,isKeeperFight:()=>false,currentLocation:'deep',w:1440,h:810,
  phase:'ready',time:0,calmMotion:{matches:false},motion:{camX:4,camY:3,camZoom:.021,camRoll:.017},
  Path2D:class{constructor(p){assert.match(p,/^M/)}},
  document:{createElement:()=>{
   const canvas={},layer={canvas,translate:idle,stroke:idle,fill(){canvas.masked=true},
    drawImage(){canvas.isolated=this.globalCompositeOperation==='source-in'}};
   canvas.getContext=()=>layer;
   return canvas;
  }}
 });
 const paint=vm.runInContext(sea+'\n'+code('function sceneryBackground(){','let bungmanPeriod')+
  '\n(t)=>{time=t;ctx.save();'+code('const cinematic=phase===','if(firstPerson&&fightPoint===')+
  'sceneryBackground();ctx.restore();return shoreView}',v);
 return {v,bg,render(t){
  draws.length=0;
  const view=paint(t);
  assert.equal(stack.length,0);
  return {view,back:draws.filter(d=>!d.transform.length),moving:draws.filter(d=>d.transform.length)};
 }};
}

test('Deep keeps a fixed sky and water while each distant ship rolls as one isolated image',()=>{
 const {v,bg,render}=stage();
 for(const phase of ['ready','waiting','bite','fight','outcome']){
  v.phase=phase;
  const a=render(.75),b=render(5.6);
  assert.equal(a.view.deckSway,true);
  assert.equal(a.view.sx,b.view.sx);
  assert.equal(a.view.horizon,b.view.horizon);
  assert.equal(a.back[0].img,bg);
  assert.deepEqual(a.back,b.back);
  assert.equal(a.moving.length,3);
  a.moving.forEach(({img,transform},i)=>{
   assert.ok(img.masked&&img.isolated);
   assert.equal(img,b.moving[i].img);
   assert.notDeepEqual(transform,b.moving[i].transform);
  });
 }
 v.calmMotion.matches=true;
 const still=render(3);
 assert.ok(!still.view.deckSway);assert.equal(still.moving.length,0);
 v.calmMotion.matches=false;v.phase='ready';v.currentLocation='mystery';v.w=390;v.h=844;
 assert.notEqual(render(.75).view.sx,render(5.6).view.sx);
});

test('rolling Deep bow covers the top sail and bottom corners in portrait and landscape',()=>{
 const {CoastalScene,SailingShip}=vm.runInNewContext(sea+'\n({CoastalScene,SailingShip})');
 for(const [w,h] of [[320,760],[390,844],[600,618],[1366,768],[915,412]]){
  for(const fight of [false,true]){
   const box=SailingShip.layout(w,h,fight);
   for(let step=0;step<720;step++){
    const moves=[];
    CoastalScene.deck({translate:(x,y)=>moves.push([x,y]),rotate:a=>moves.push(a),scale:(x,y)=>moves.push([x,y])},w,h,step/30,fight);
    const [[x,y],angle,[sx,sy],[dx,dy]]=moves;
    const cos=Math.cos(angle),sin=Math.sin(angle);
    for(const u of [0,w])for(const v of fight?[h]:[0,h]){
     const localX=((u-x)*cos+(v-y)*sin)/sx-dx;
     const localY=((v-y)*cos-(u-x)*sin)/sy-dy;
     assert.ok(localX>=box.x&&localX<=box.x+box.width);
     assert.ok(localY>=(fight?box.y:0)&&localY<=box.y+box.height);
    }
   }
  }
 }
});
