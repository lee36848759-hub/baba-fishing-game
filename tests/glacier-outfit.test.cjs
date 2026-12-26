'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html');
function part(a,b){
 const start=html.indexOf(a),end=html.indexOf(b,start);
 assert.ok(start>=0&&end>start,a);
 return html.slice(start,end);
}
const gear={hat:'snowHat',shirt:'snowShirt',pants:'snowPants',boots:'snowBoots'};
function stage(){
 const idle=()=>{},assets={},captures=[];
 const hero={hero:'luffy',slots:[],...gear};
 const v=vm.createContext({
  BABA:{hero:()=>hero,assets},w:390,h:695,phase:'menu',time:1,castAge:0,resultAge:1,resultWon:false,
  ctx:{save:idle,restore:idle,translate:idle},currentLocation:'glacierRoad',
  document:{body:{dataset:{}},createElement:()=>({})},castMotion:()=>({wind:0,release:0,settle:0}),
  WingArt:{draw:idle},drawRod:idle,paintAngler:idle,landedCatch:null,calmMotion:{matches:true}
 });
 const {RPG,BabaArt,GlacierTailor}=vm.runInContext([read('rpg/model.js'),read('rpg/angler-art.js'),read('rpg/glacier/tailor.js'),
  part('const heroHeights=','const contactPatch='),part('const victoryGrips=','function paintAngler('),
  part('function drawFigure(','function drawStage('),'({RPG,BabaArt,GlacierTailor})'].join('\n'),v);
 for(const id of Object.keys(RPG.heroes))assets[id]={naturalWidth:200,naturalHeight:410,complete:true};
 BabaArt.image=src=>({src,naturalWidth:src.includes('-ready')||src.includes('/front/')?160:640,naturalHeight:360,complete:true});
 BabaArt.material=(img,scene,scale,paint)=>{captures.push({img,scale,paint});return img};
 GlacierTailor.aurora=idle;
 vm.runInContext('shoreView={deckY:580};horizonY=200',v);
 function draw(phase,age=0,finished=false,win=false){
  Object.assign(v,{phase,castAge:age,resultWon:win});
  v.document.body.dataset.result=finished?'yes':'';
  const p=v.anglerPose();v.drawFigure(p);
  return {...p,...captures.pop()};
 }
 return {v,hero,assets,draw,RPG,GlacierTailor};
}
test('all seven heroes keep the full outfit through cast, bite, both outcomes and the return menu',()=>{
 const {hero,assets,draw,RPG,GlacierTailor:T,v}=stage();
 for(const id of Object.keys(RPG.heroes)){
  hero.hero=id;
  const back=draw('menu').paint;
  assert.equal(back,T.coat[id]);
  assert.equal(draw('ready').paint,back);
  const cast=draw('waiting').paint;
  assert.equal(typeof cast,'function');assert.notEqual(cast,back);
  for(const [frame,age] of [0,.26,.53,.9].entries()){
   const p=draw('waiting',age);
   assert.equal(p.frame,frame);assert.equal(p.paint,cast);
  }
  assert.equal(draw('waiting',9).paint,cast);
  assert.equal(draw('bite',9).paint,cast);
  const front=draw('outcome',0,true,true).paint;
  assert.equal(typeof front,'function');assert.notEqual(front,back);assert.notEqual(front,cast);
  assert.equal(draw('menu',0,true,true).paint,front);
  assert.equal(draw('outcome',0,true,false).paint,back);
  assert.equal(draw('menu',0,true,false).paint,back);
  assert.equal(draw('fight').paint,undefined);
  v.currentLocation='fishing';assert.equal(draw('menu').paint,back);
  hero.boots=null;assert.equal(draw('ready').paint,undefined);assert.equal(draw('waiting').paint,undefined);
  hero.boots='snowBoots';assert.equal(draw('ready').paint,back);
  assets[id].complete=false;
  const strip=draw('menu');assert.equal(strip.paint,cast);
  strip.img.complete=false;
  const poster=draw('bite');
  assert.equal(typeof poster.paint,'function');assert.notEqual(poster.paint,cast);
  assert.match(poster.img.src,/-ready\.webp$/);
 }
});
test('switching presets or characters while a white portrait loads discards the stale result',async()=>{
 const pending=[],img={dataset:{}};
 const set=vm.runInNewContext([read('rpg/model.js'),part('function setHeroImage(','function renderContents('),'setHeroImage'].join('\n'),{
  GlacierTailor:{styleFor:vm.runInNewContext(read('rpg/model.js')+'\n'+read('rpg/glacier/tailor.js')+'\nGlacierTailor.styleFor'),portrait:(id,src,face)=>new Promise(resolve=>pending.push({id,src,face,resolve}))}
 });
 const c={hero:'luffy',...gear};
 set(img,c,'base',true);set(img,c,'base',true);assert.equal(pending.length,1);
 c.hat=null;set(img,c,'base',true);assert.equal(img.src,'base');
 pending.shift().resolve('snow');await Promise.resolve();assert.equal(img.src,'base');
 c.hat=gear.hat;set(img,c,'base',true);
 pending.shift().resolve('snow');await Promise.resolve();assert.equal(img.src,'snow');
 c.hero='robin';set(img,c,'robin',true);
 c.hero='nami';set(img,c,'nami',true);
 pending.pop().resolve('nami-snow');await Promise.resolve();
 pending.pop().resolve('robin-snow');await Promise.resolve();
 assert.equal(img.src,'nami-snow');
});

test('the two witch pieces dye every hero on every shore without activating the snow palette',()=>{
 const {hero,assets,draw,RPG,GlacierTailor:T,v}=stage();
 for(const id of Object.keys(RPG.heroes)){
  Object.assign(hero,{hero:id,hat:'witchHat',shirt:'witchCloak'});
  v.currentLocation='witchIsland';
  const back=draw('ready').paint;
  assert.equal(typeof back,'function');
  assert.equal(back,T.witch.coat[id]);
  assert.notEqual(back,T.coat[id]);
  v.currentLocation='fishing';
  assert.equal(draw('menu').paint,back);
  const cast=draw('waiting').paint;
  assert.equal(typeof cast,'function');
  assert.notEqual(cast,back);
  for(const age of [0,.26,.53,.9])assert.equal(draw('waiting',age).paint,cast);
  assert.equal(draw('bite',9).paint,cast);
  assert.equal(draw('outcome',0,true,true).paint,T.witch.front[id]);
  assert.equal(draw('outcome',0,true,false).paint,back);
  assert.equal(draw('fight').paint,undefined);
  assets[id].complete=false;
  draw('menu').img.complete=false;
  const poster=draw('bite');
  assert.equal(poster.paint,T.witch.dyeFor(poster));
  assert.notEqual(poster.paint,cast);
  hero.hat='snowHat';
  assert.equal(draw('ready').paint,undefined);
  hero.hat='witchHat';hero.shirt='snowShirt';
  assert.equal(draw('ready').paint,undefined);
 }
});

test('portraits distinguish snow, violet and undyed faces despite out-of-order loads',async()=>{
 const pending=[],img={dataset:{}};
 const set=vm.runInNewContext([read('rpg/model.js'),part('function setHeroImage(','function renderContents('),'setHeroImage'].join('\n'),{
  GlacierTailor:{styleFor:vm.runInNewContext(read('rpg/model.js')+'\n'+read('rpg/glacier/tailor.js')+'\nGlacierTailor.styleFor'),portrait:(id,src,face,plum)=>new Promise(resolve=>pending.push({plum,resolve}))}
 });
 const c={hero:'nami',...gear};
 set(img,c,'base',true);
 Object.assign(c,{hat:'witchHat',shirt:'witchCloak'});
 set(img,c,'base',true);
 assert.deepEqual(pending.map(p=>p.plum),['snow','witch']);
 pending[1].resolve('violet');pending[0].resolve('white');await Promise.resolve();
 assert.equal(img.src,'violet');
 c.shirt=null;set(img,c,'base',true);
 assert.equal(img.src,'base');
});

test('the same cloth wraps both arms in the locker, each casting cell, and first-person combat',async()=>{
 const images=new Map(),waiting=new Set(),draws=[];
 const art={
  image(src){
   if(!images.has(src)){
    const bytes=fs.readFileSync(path.join(__dirname,'..',src));
    images.set(src,{src,naturalWidth:bytes.readUIntLE(24,3)+1,naturalHeight:bytes.readUIntLE(27,3)+1});
   }
   return images.get(src);
  },
  ready:img=>!waiting.has(img.src)
 };
 const idle=()=>{};
 const pen={canvas:{width:100,height:200},save:idle,restore:idle,clip:idle,rect:idle,translate:idle,
  transform:idle,clearRect:idle,rotate:idle,scale:idle,beginPath:idle,lineTo:idle,arc:idle,closePath:idle,
  // Skip the palette read. The independent sleeve overlay uses actual WebP dimensions.
  getImageData(){throw Error('mock palette')},
  drawImage(img,...args){
   if(!img.src)return;
   assert.ok(args.every(Number.isFinite));
   const [x,y,w,h]=args;
   assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=img.naturalWidth&&y+h<=img.naturalHeight);
   draws.push(img.src);
  }
 };
 const {RPG,t}=vm.runInNewContext([
  read('rpg/model.js'),read('rpg/glacier/tailor.js'),read('rpg/souls/outfit.js'),
  read('rpg/glacier/outfit.js'),'({RPG,t:GlacierTailor})'
 ].join('\n'),{BabaArt:art,Path2D:class{},document:{createElement:()=>({getContext:()=>({drawImage:idle})})}});
 for(const [style,parts] of Object.entries({
  witch:{hat:'witchHat',shirt:'witchCloak'},
  ignion:{hat:'ignionHat',shirt:'ignionShirt',pants:'ignionPants',boots:'ignionBoots'}
 })){
  const src='rpg/hands/sleeves/'+style+'.webp';
  for(const hero of Object.keys(RPG.heroes)){
   const c={hero,...parts},s=t.styleFor(c);
   assert.equal(s,style);
   const body=t.bodyFor(s),hands=t.fightSleeves(c);
   assert.equal(body.sleeves[hero],hands);
   for(const slot of Object.keys(parts)){
    const partial={...c,[slot]:null};
    assert.equal(t.styleFor(partial),null);
    assert.equal(t.fightSleeves(partial),undefined);
   }
   for(const pose of [{front:true},{original:true},{inStrip:true},{}]){
    const p={hero,...pose};
    waiting.add(src);
    const pending=body.dyeFor(p);
    assert.equal(hands.painted,undefined);
    waiting.delete(src);
    const coat=body.dyeFor(p);
    assert.notEqual(coat,pending);
    assert.equal(coat,body.dyeFor(p));
    draws.length=0;coat(pen);
    assert.ok(draws.length>=(p.inStrip?8:2));
    assert.ok(draws.every(url=>url===src));
   }
   draws.length=0;
   pen.canvas={width:941,height:1670};hands.painted(pen);
   assert.ok(draws.length>0&&draws.every(url=>url===src));
  }
 }
});

test('the helm leaves the base body in place with the Poseidon aura and ignores stale results',async()=>{
 const scope={BabaArt:{helmPortrait:async(_,body)=>'helm/'+body}};
 const set=vm.runInNewContext([
  read('rpg/model.js'),read('rpg/glacier/tailor.js'),
  part('function setHeroImage(','function renderContents('),
  "GlacierTailor.portrait=async(hero,src,face,style)=>style+'/'+hero;setHeroImage"
 ].join('\n'),scope);
 const actor={dataset:{}},c={hero:'sanji',hat:'overlordHelm_20_15_70_10_1_20',
  shirt:'poseidonShirt',pants:'poseidonPants',slots:['poseidonManica']};
 set(actor,c,'base',true);
 await new Promise(setImmediate);assert.equal(actor.src,'helm/base');
 set(actor,c,'base',false);
 set(actor,{hero:c.hero},'original',false);
 await new Promise(setImmediate);assert.equal(actor.src,'original');
});
