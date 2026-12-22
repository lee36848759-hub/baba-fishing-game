'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html');
const code=['rpg/sail/foredeck.js','rpg/points/coast.js','rpg/points/rocks.js'].map(read)
 .concat(html.slice(html.indexOf('function scenery(){'),html.indexOf('let bungmanPeriod='))).join('\n');

function scene(){
 const log=[],tiles=[];
 let depth=0;
 const img=(width,height)=>({width,height,naturalWidth:width,naturalHeight:height,complete:true});
 const bg={fishing:img(1777,885),rocks:img(1782,882),deep:img(1672,941),windmill:img(1672,941),kingdom:img(1672,941)};
 const fish=img(400,100),deck=img(1672,941);
 const ctx={
  save(){depth++},restore(){assert.ok(--depth>=0)},
  createLinearGradient:()=>({addColorStop(){}}),
  ...Object.fromEntries('drawImage scale translate rotate fillRect beginPath moveTo lineTo rect ellipse arc fill stroke clip closePath quadraticCurveTo bezierCurveTo'
   .split(' ').map(name=>[name,(...args)=>{log.push([name,...args])}]))
 };
 const sandbox=vm.createContext({ctx,sceneImage:k=>bg[k],calmMotion:{matches:false},
  smooth01:x=>Math.min(1,Math.max(0,x)),isKeeperFight:()=>false,
  document:{createElement(){const tile={getContext:()=>ctx};tiles.push(tile);return tile}},
  BabaArt:{image:url=>url.includes('bow.webp')?deck:fish,material:i=>i,ready:Boolean}
 });
 vm.runInContext('Math.random=()=>{throw Error("scene consumed a gameplay random draw")};\n'+code,sandbox);
 function frame(point,time=2,phase='menu',reduced=false,w=412,h=772){
  Object.assign(sandbox,{currentLocation:point,w,h,phase,time,calmMotion:{matches:reduced}});
  log.length=0;sandbox.scenery();
  assert.equal(depth,0);
  for(const call of log)for(const n of call)if(typeof n==='number')assert.ok(Number.isFinite(n));
  return log.slice();
 }
 return {frame,fish,deck,tiles};
}

test('shoals swim below the waterline, clear of the pier, in both camera crops',()=>{
 const {frame}=scene();
 for(const [w,h] of [[390,740],[914,329],[1366,768]]){
  const positions=t=>frame('fishing',t,'ready',false,w,h).filter(([op])=>op==='translate');
  const start=positions(0);
  assert.equal(start.length,14);
  for(const t of [1,3,7,10,17]){
   const current=positions(t);
   assert.notDeepEqual(current,start);
   for(const [,x,y] of current)assert.ok(x>0&&x<w&&y>h*.47&&y<h*.73);
  }
 }
});

test('the wild fish leaps intermittently, with spray on impact and only swells during a bite or fight',()=>{
 const {frame,fish,tiles}=scene();
 const jumps=calls=>calls.some(([,image])=>image===fish);
 assert.ok(jumps(frame('rocks',2)));
 assert.ok(frame('rocks',2.55).some(([op])=>op==='ellipse'));
 assert.ok(!jumps(frame('rocks',4)));
 for(const phase of ['bite','fight']){
  const calls=frame('rocks',2,phase);
  assert.ok(!jumps(calls));
  assert.ok(calls.some(([,image])=>tiles.includes(image)));
 }
});

test('only deep water rocks the deck, with a smaller roll while fighting',()=>{
 const {frame,deck}=scene();
 const heel=(time,phase)=>frame('deep',time,phase).filter(([op])=>op==='rotate').at(-1)[1];
 assert.notEqual(heel(1,'menu'),heel(3,'menu'));
 assert.ok(Math.abs(heel(1,'fight'))<Math.abs(heel(1,'menu')));
 assert.ok(frame('deep',1).some(([,image])=>image===deck));
 assert.ok(!frame('kingdom',1).some(([op])=>op==='rotate'));
});

test('the four sails share one turning axis and reuse their artwork on resize',()=>{
 const {frame,tiles}=scene();
 const first=frame('windmill',0);
 const count=tiles.length;
 const angle=calls=>calls.find(([op])=>op==='rotate')[1];
 const next=frame('windmill',1,'fight',false,844,390);
 assert.ok(angle(next)>angle(first));
 assert.equal(next.filter(([op,a])=>op==='rotate'&&a===Math.PI/2).length,4);
 assert.equal(tiles.length,count);
});

test('reduced motion omits all extra animations without allocating sprite layers',()=>{
 const {frame,tiles,fish}=scene();
 for(const point of ['fishing','rocks','deep','windmill']){
  const calls=frame(point,2,'ready',true);
  assert.ok(!calls.some(([op,image])=>op==='rotate'||op==='bezierCurveTo'||image===fish));
 }
 assert.equal(tiles.length,0);
});
