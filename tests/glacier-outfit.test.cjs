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

test('the witch pair adds purple light without changing any pose or painting either hand',()=>{
 const {hero,draw,RPG,GlacierTailor:T,v}=stage();
 const glow=[];
 T.aurora=(ctx,p,time,reduced,witch,santa)=>glow.push([witch,santa]);
 for(const id of Object.keys(RPG.heroes)){
  Object.assign(hero,{hero:id,hat:'witchHat',shirt:'witchCloak'});
  assert.ok(RPG.witchSet(hero));
  assert.equal(T.fightSleeves(hero),undefined);
  for(const scene of ['witchIsland','fishing']){
   v.currentLocation=scene;
   for(const args of [['ready'],['waiting',0],['waiting',.26],['waiting',.53],['waiting',.9],
     ['bite',9],['outcome',0,true,true],['outcome',0,true,false]]){
    assert.equal(draw(...args).paint,undefined);
    assert.deepEqual(glow.pop(),[true,false]);
   }
  }
  for(const slot of ['hat','shirt']){
   const prev=hero[slot];hero[slot]=null;
   assert.equal(draw('ready').paint,undefined);
   assert.equal(glow.length,0);
   hero[slot]=prev;
  }
 }
});

test('stale snow portraits cannot cover the base clothes when the witch pair is equipped',async()=>{
 const pending=[],img={dataset:{}};
 const set=vm.runInNewContext([read('rpg/model.js'),part('function setHeroImage(','function renderContents('),'setHeroImage'].join('\n'),{
  GlacierTailor:{styleFor:vm.runInNewContext(read('rpg/model.js')+'\n'+read('rpg/glacier/tailor.js')+'\nGlacierTailor.styleFor'),portrait:(id,src,face,plum)=>new Promise(resolve=>pending.push({plum,resolve}))}
 });
 const c={hero:'nami',...gear};
 set(img,c,'base',true);
 Object.assign(c,{hat:'witchHat',shirt:'witchCloak'});
 set(img,c,'base',true);
 assert.deepEqual(pending.map(p=>p.plum),['snow']);
 pending[0].resolve('white');await Promise.resolve();
 assert.equal(img.src,'base');
 c.shirt=null;set(img,c,'base',true);
 assert.equal(img.src,'base');
});

test('every ordinary hat and every aura-only set retains the default portrait, body and hands',async()=>{
 const {RPG,t,set}=vm.runInNewContext([
  read('rpg/model.js'),read('rpg/glacier/tailor.js'),part('function setHeroImage(','function renderContents('),
  '({RPG,t:GlacierTailor,set:setHeroImage})'
 ].join('\n'),{BabaArt:{helmPortrait:()=>assert.fail('helm requested')}});
 t.portrait=()=>assert.fail('unrequested costume');
 const plain=[
  ...['snowHat','soulHat','witchHat','ignionHat','captainHat','overlordHelm_20_15_70_10_1_20',
   'forge7_overlordHelm_40_35_130_20_3_40'].map(hat=>({hat})),
  {hat:'witchHat',shirt:'witchCloak'},
  {hat:'ignionHat',shirt:'ignionShirt',pants:'ignionPants',boots:'ignionBoots'},
  {hat:'captainHat',shirt:'captainJacket',boots:'captainBoots'},
  {shirt:'poseidonShirt',pants:'poseidonPants',slots:['poseidonManica']}
 ];
 for(const hero of Object.keys(RPG.heroes)){
  for(const parts of plain){
   const c={hero,...parts};
   assert.equal(t.styleFor(c),null);
   assert.equal(t.bodyFor(t.styleFor(c)),undefined);
   assert.equal(t.fightSleeves(c),undefined);
   for(const face of [true,false]){
    const actor={dataset:{}};
    set(actor,c,'base',face);
    await Promise.resolve();
    assert.equal(actor.src,'base');
   }
  }
 }
});

test('overlord helm never draws over the character or the cast shadow',async()=>{
 const scope={BabaArt:{helmPortrait:async(_,body)=>'helm/'+body}};
 const set=vm.runInNewContext([
  read('rpg/model.js'),read('rpg/glacier/tailor.js'),
  part('function setHeroImage(','function renderContents('),
  "GlacierTailor.portrait=async(hero,src,face,style)=>style+'/'+hero;setHeroImage"
 ].join('\n'),scope);
 const actor={dataset:{}},c={hero:'sanji',hat:'overlordHelm_20_15_70_10_1_20',
  shirt:'poseidonShirt',pants:'poseidonPants',slots:['poseidonManica']};
 set(actor,c,'base',true);
 await new Promise(setImmediate);assert.equal(actor.src,'base');
 set(actor,c,'base',false);
 await new Promise(setImmediate);assert.equal(actor.src,'base');
 const draws=[];
 const paint=vm.runInNewContext(part('function paintAngler(','function castShadow(')+'\npaintAngler',{
  ctx:{drawImage:img=>draws.push(img)},BABA:{hero:()=>c},BabaArt:{drawHelm:()=>assert.fail('helm drawn')}
 });
 const p={img:{naturalHeight:400},frame:0,sourceWidth:200,width:100,height:200,baseline:1};
 paint('body',p);paint('shadow',p,true);
 assert.deepEqual(draws,['body','shadow']);
});
