'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const html=read('index.html');
function section(from,to){
 const start=html.indexOf(from),end=html.indexOf(to,start+1);
 assert.ok(start>=0&&end>start);
 return html.slice(start,end);
}
const src=['model','fish','dark/species','dark/engine','raid/contest-engine','angler-art','glacier/tailor','grip-art','fight-rig','raid/cup-camera']
 .map(name=>read('rpg/'+name+'.js')).concat(
 section('function spring(','let rushIndex'),
 section('const afterglowBeacon=','function powerCooldown('),
 section('let equippedView;','function drawFigure(')
 ).join('\n');
function camera(clock,reduced=false){
 let now=100;
 const pictures=[];
 const context=new Proxy({
  globalAlpha:1,
  drawImage(img,...args){if(img.src)pictures.push(img.src);check(...args)},
  getTransform(){return {a:1,b:0,c:0,d:1}},
  getImageData(){throw Error('no pixels')},
  createLinearGradient:()=>({addColorStop(){}}),
  createRadialGradient:()=>({addColorStop(){}})
 },{get:(obj,key)=>obj[key]??check});
 function check(...args){
  for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x),'invalid drawing coordinate');
 }
 const canvas={clientWidth:390,clientHeight:550,getContext:()=>context};
 // Retain the source across the rig's cached, tinted canvas textures.
 function offscreen(){
  const surface={},pen=Object.create(context);
  pen.canvas=surface;
  pen.drawImage=(img,...args)=>{surface.src??=img.src;check(...args)};
  surface.getContext=()=>pen;
  return surface;
 }
 const env={document:{createElement:offscreen},window:{devicePixelRatio:3,matchMedia:()=>({matches:false})},calmMotion:{matches:reduced},
  performance:{now:clock||(()=>now+=50)},Path2D:class {},BABA:{assets:{}},
  Image:class {complete=true;naturalWidth=1024;naturalHeight=1536}};
 const {draw,E,heroes}=vm.runInNewContext(src+'\n;({draw:createCupPainter({fishingGear,animateRodMotion,paintFirstPerson,calmMotion}),E:ContestEngine,heroes:Object.keys(RPG.heroes)})',env);
 return {draw,E,heroes,canvas,pictures};
}
for(const mode of ['bingo','count'])test(mode+' draws the Cup arena and equipped first-person grip without changing replays',()=>{
 const {draw,E,heroes,canvas,pictures}=camera();
 for(const hero of heroes){
  const angler={...E.make(mode,11,0).angler,hero};
  const g=E.create(E.make(mode,11,0,angler));
  pictures.length=0;
  for(const key of [1,2,4]){
   E.step(g,key);
   const before=JSON.stringify(g);
   draw(canvas,g);
   assert.equal(JSON.stringify(g),before);
  }
  assert.ok(pictures.includes('rpg/raid/baba-cup.webp'));
  assert.ok(pictures.some(src=>src.includes('/'+(hero==='chopper'?'chopper-hooves':hero)+'.webp')),hero);
  assert.ok(pictures.some(src=>src.includes('reelS9')),hero);
  assert.equal(canvas.width,780);
  assert.equal(canvas.height,1100);
 }
});
test('Cup draws both wrists from the match outfit and replaces them on a new match with the same tackle',()=>{
 const {draw,E,canvas,pictures}=camera();
 const angler={...E.make('count',11,0).angler,hero:'usopp',hat:'snowHat',shirt:'snowShirt',pants:'snowPants',boots:'snowBoots'};
 for(const mode of ['count','bingo']){
  const snow=E.make(mode,11,0,angler);
  angler.hat=null;
  const plain=E.make(mode,11,0,angler);
  angler.hat='snowHat';
  for(const [snapshot,sheet] of [[snow,'snow-usopp'],[plain,'usopp']]){
   const game=E.create(snapshot),before=JSON.stringify(game);
   pictures.length=0;
   draw(canvas,game);
   const grips=pictures.filter(src=>src.startsWith('rpg/hands/painted/'));
   assert.ok(grips.length>=2);
   assert.ok(grips.every(src=>src==='rpg/hands/painted/'+sheet+'.webp'));
   assert.equal(JSON.stringify(game),before);
  }
 }
});
test('the Cup camera draws near 60 fps across refresh rates while retaining reduced motion',()=>{
 for(const [hz,reduced] of [[60,false],[90,false],[120,false],[120,true]]){
  let now=100;
  const {draw,E,canvas,pictures}=camera(()=>now,reduced);
  const g=E.create(E.make('count',11,0)),before=JSON.stringify(g);
  for(let i=0;i<hz;i++){
   now=100+i*1000/hz+Math.sin(i)*.7;
   draw(canvas,g);
  }
  const frames=pictures.filter(src=>src==='rpg/raid/baba-cup.webp').length;
  assert.ok(reduced?frames>0&&frames<=16:frames>=59&&frames<=61,hz+' Hz '+frames+' frames');
  assert.equal(JSON.stringify(g),before);
 }
});
test('the arena image is bundled and both paths resolve to the same file',()=>{
 const css=read('rpg/raid/contest.css');
 assert.match(css,/url\(baba-cup\.webp\)/);
 // The optional soul button uses the same necklace as a regular fight.
 for(const [,url] of css.matchAll(/url\(([^)]+)\)/g)){
  assert.ok(['baba-cup.webp','../ghost/soulNecklace.webp'].includes(url),url);
  assert.ok(fs.existsSync(path.join(__dirname,'../rpg/raid',url)));
 }
 assert.equal(fs.readFileSync(path.join(__dirname,'../rpg/raid/baba-cup.webp')).toString('ascii',8,12),'WEBP');
 assert.match(html,/drawFishing:createCupPainter\(/);
});
