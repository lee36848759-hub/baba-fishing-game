'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file));
const html=read('index.html').toString();
const code=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const logic=[
 read('rpg/angler-art.js'),read('rpg/poseidon/play.js'),
 code('const heroHeights=','const contactPatch='),
 code('function castMotion()','function animateCamera('),
 code('const victoryGrips=','function paintAngler('),
 code('function scenery()','let bungmanPeriod='),'BabaArt'
].join('\n');

function scene(){
 const images=new Map(),draws=[],curves=[];
 function image(path){
  if(!images.has(path)){
   const b=read(path);
   assert.equal(b.toString('ascii',12,16),'VP8X',path);
   images.set(path,{complete:true,naturalWidth:b.readUIntLE(24,3)+1,naturalHeight:b.readUIntLE(27,3)+1});
  }
  return images.get(path);
 }
 const ctx={drawImage:(...args)=>draws.push(args),bezierCurveTo:(...args)=>curves.push(args),
  createLinearGradient:()=>({addColorStop(){}}),save(){},restore(){},beginPath(){},moveTo(){},
  lineTo(){},closePath(){},fill(){},clip(){},fillRect(){}};
 const s=vm.createContext({ctx,draws,curves,currentLocation:'poseidonSea',w:390,h:844,
  document:{createElement:()=>({}),body:{dataset:{}}},phase:'ready',time:0,calmMotion:{matches:true},
  templeRun:null,templeDeparted:false,fish:null,PoseidonSea:{draw(){}},BABA:{hero:()=>({hero:s.hero}),assets:{}}});
 const art=vm.runInContext(logic,s);
 s.deck=image('assets/newsea/boat-deck.webp');
 art.image=image;art.material=img=>img;
 s.heroes=Object.keys(art.poses);
 for(const hero of s.heroes)s.BABA.assets[hero]=image('rpg/art/'+hero+'.webp');
 return s;
}

test('a full-width floor is visible during decode and both decks stay out of first-person fights',()=>{
 const s=scene();
 for(const ready of [false,true]){
  s.deck.complete=ready;s.phase='fight';s.scenery();
  assert.equal(s.draws.length+s.curves.length,0);
  s.phase='ready';s.scenery();
  if(!ready){
   assert.equal(s.draws.length,0);
   const [,y1,,y2,x,y3]=s.curves.at(-1);
   assert.equal(x,s.w);
   assert.ok(Math.max(y1,y2,y3)<s.h*.88);
  }else assert.equal(s.draws[0][0],s.deck);
  s.curves.length=s.draws.length=0;
 }
});

test('centered gunwale and timber floor support all seven anglers through the cast and victory hop',()=>{
 const s=scene();
 assert.equal(s.heroes.length,7);
 // Conservative first timber row in successive 80px bands from the center of the 1120×724 deck.
 const timber=[268,276,288,302,360,435,510];
 for(const [w,h] of [[320,1200],[390,844],[768,1024],[1280,720],[844,390],[3440,900]]){
  Object.assign(s,{w,h,phase:'ready'});s.scenery();
  const [img,x,y,dw,dh]=s.draws.pop();
  assert.equal(img,s.deck);
  assert.ok(dw>=w&&Math.abs(x+dw/2-w/2)<.001&&y+dh>=h);
  assert.ok(Math.abs(y+dh*185/724-h*.73)<.001);
  for(const hero of s.heroes)for(const [phase,castAge=0,resultAge=0] of [
   ['menu'],['ready'],['waiting',.1],['waiting',.3],['waiting',.6],['waiting',.69],
   ['bite',2],['outcome',0,.52],['outcome',0,2]
  ]){
   Object.assign(s,{hero,phase,castAge,resultAge,resultWon:phase==='outcome'});
   const p=s.anglerPose();
   if(phase==='ready')assert.ok(Math.abs(p.ground-h*.91)<.001);
   for(const [u,v] of p.feet){
    const col=((p.x+(u-.5)*p.width-x)/dw-.5)*1120;
    const floor=y+dh*timber[Math.floor(Math.abs(col)/80)]/724;
    const sole=p.ground-p.lift+p.height*(v-p.baseline);
    assert.ok(sole>floor&&sole<h,hero+' '+phase+' '+w+'×'+h);
   }
  }
 }
});
