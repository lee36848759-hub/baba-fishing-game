const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const fx=vm.runInNewContext(read('rpg/gate/white-horn.js')+'\nWhiteHorn');
const whale='성문지기 백각일각고래';
const html=read('index.html');

test('only the white horn whale gets the effect, in gate and Black Road battles',()=>{
 const fish=vm.runInNewContext(read('rpg/fish.js')+'\n;({waters,blackRoadBosses})');
 assert.equal(fish.waters.sunkenGate[0],whale);
 assert.ok(fish.blackRoadBosses.includes(whale));
 assert.ok(fx.isWhale({name:whale}));
 assert.ok(!fx.isWhale({name:'검은 해마',boss:true}));
 assert.ok(!fx.isWhale({name:'몽환섬지기',boss:true}));
 assert.ok(html.includes('WhiteHorn.isWhale(assignedCatch)'));
 const horn=html.indexOf('rpg/gate/white-horn.js');
 assert.ok(horn>=0);
 // The Black Road client is optional while the three-person raid is paused.
 for(const client of ['rpg/raid/raid.js','rpg/raid/contest.js']){
  if(html.includes(client))assert.ok(horn<html.indexOf(client));
 }
 const draw=html.slice(html.indexOf('function draw(){'),html.indexOf('// Fishing pause freezes'));
 assert.ok(draw.indexOf('WhiteHorn.surface')>draw.indexOf('scenery();'));
 assert.ok(draw.indexOf('WhiteHorn.surface')<draw.indexOf('drawFight('));
 assert.ok(draw.indexOf('WhiteHorn.lens')>draw.indexOf('drawCameraCut();'));
});
test('horn is visible before both charges, water starts on impact and expires at exactly 3 s of fight time',()=>{
 for(const burst of [4.5,12]){
  const fxState=fx.track();
  const step=(cycle,running,stunned=false)=>{
   fxState.solo(3+cycle,cycle,burst,0,true,running,stunned);
   return fxState.frame(3+cycle);
  };
  assert.equal(step(0,false),null);
  assert.equal(step(.6,false).rise,.6);
  assert.equal(step(.95,false).age,Infinity);
  assert.equal(step(1,true).age,0);
  assert.equal(step(1.5,true).age,.5);
  assert.equal(step(1.5,true).age,.5);
  assert.ok(step(3.99,true).age<3);
  assert.equal(step(4,true),null);
  assert.ok(step(1.35+burst,false).rise>.49);
  assert.equal(step(1.7+burst,true).age,0);
  assert.ok(step(3.55+burst,false).age<3);
  assert.equal(step(5+burst,false),null);
 }
});
test('a cancelled charge causes no splash, resuming a stunned charge never starts a second splash',()=>{
 const a=fx.track();
 a.solo(3.7,.7,4,0,true,false,false);
 a.solo(4,1,4,0,true,false,true);
 assert.equal(a.frame(4),null);
 a.solo(4.5,1.5,4,0,true,true,false);
 a.solo(5,2,4,0,true,false,true);
 a.solo(6,3,4,0,true,true,false);
 assert.equal(a.frame(6).age,1.5);
 assert.equal(a.frame(7.5),null);
 a.reset();assert.equal(a.frame(3),null);
});
test('a raid previews the next wave but needs server confirmation before splashing',()=>{
 const a=fx.track();
 const game={id:'party',stage:1,boss:whale,t:57,next:60,rush:0,wave:0,stun:0};
 a.raid(game,9);assert.equal(a.frame(9,game),null);
 game.stage=2;a.raid(game,10);
 assert.ok(a.frame(10.25,game,10).rise>.5);
 assert.equal(a.frame(10.25,game,10).age,Infinity);
 Object.assign(game,{t:60,next:110,rush:74,wave:1});
 a.raid(game,11);a.raid(game,11.8);
 assert.equal(a.frame(12,game).age,1);
 assert.equal(a.frame(14,game),null);
 Object.assign(game,{t:110,next:160,rush:125,wave:2});
 a.raid(game,23.5);assert.equal(a.frame(23.5,game).age,0);
 game.boss='검은 해마';assert.equal(a.frame(23.6,game),null);
});
test('water rendering balances the drawing state and ignores expired frames',()=>{
 let calls=0,depth=0;
 const c=new Proxy({save(){depth++},restore(){depth--},canvas:null,createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},
 {get:(obj,key)=>key in obj?obj[key]:(...args)=>{calls++;for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),key)}});
 for(const [w,h] of [[360,780],[840,380],[294,160]]){
  for(const f of [{rise:.69,age:Infinity},{rise:0,age:0},{rise:0,age:.15},{rise:0,age:1.8}]){
   const before=calls;
   fx.surface(c,w,h,{x:w/2,y:h*.6},{...f,seed:1});fx.lens(c,w,h,{...f,seed:1});
   assert.equal(depth,0);assert.ok(calls>before);
  }
  const before=calls;
  fx.lens(c,w,h,{rise:0,age:3});assert.equal(calls,before);
 }
});
