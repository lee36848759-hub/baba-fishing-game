'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../rpg/raid/raid.js'),'utf8');
const vm=require('node:vm');

function game(t=100,extra={}){
 const party=['red','green','blue'].map(n=>({n,seen:t,act:'hold',cycle:-1,hp:90,vital:100,
  damage:0,guard:0,help:0,ten:2,score:0,down:0,mark:-1,items:[]}));
 return {id:'room',me:0,phase:'fight',t,go:100,end:1300,stage:1,hp:300,max:300,
  rush:0,stun:0,target:-1,fish:'fish',boss:'boss',party,...extra};
}

function runtime(){
 let clock=0,seq=0;
 const tasks=new Map(),sockets=[],seen=[],lost=[],stops=[],ended=[];
 const math=Object.create(Math);math.random=()=>.5;
 class Socket{
  constructor(url){this.url=url;this.sent=[];this.readyState=0;sockets.push(this)}
  open(){this.readyState=1;this.onopen()}
  close(){this.readyState=3}
  emit(data){this.onmessage({data:JSON.stringify(data)})}
  disconnect(code=1006){this.readyState=3;this.onclose({code})}
  send(payload){assert.equal(this.readyState,1);this.sent.push(JSON.parse(payload))}
 }
 const timer=(fn,delay)=>{tasks.set(++seq,{at:clock+delay,fn});return seq};
 const step=async ms=>{
  const end=clock+ms;
  await new Promise(setImmediate);
  while(true){
   const job=[...tasks].sort((a,b)=>a[1].at-b[1].at)[0];
   if(!job||job[1].at>end)break;
   clock=job[1].at;tasks.delete(job[0]);job[1].fn();await new Promise(setImmediate);
  }
  clock=end;
 };
 const env={performance:{now:()=>clock},crypto:require('node:crypto').webcrypto,Math:math,
   setTimeout:timer,clearTimeout:n=>tasks.delete(n),WebSocket:Socket};
 vm.runInNewContext(source,env);
 const settings={session:async()=>'fixture',endpoint:'https://game.invalid/baba-raid',
  onState:g=>seen.push(g),onLost:()=>lost.push(clock),onStop:m=>stops.push(m),onEnded:()=>ended.push(clock)};
 const conn=env.createRaidLink(settings);
 const start=async()=>{conn.start('room');await step(0);sockets.at(-1).open();return sockets.at(-1)};
 return {env,settings,conn,step,start,sockets,seen,lost,stops,ended,tasks};
}

test('a single authenticated handshake, pushed frames, immediate actions and only idle heartbeats',async()=>{
 const r=runtime(),ws=await r.start();
 assert.equal(ws.url,'wss://game.invalid/baba-raid');
 assert.deepEqual(ws.sent,[{op:'join',id:'room',sessionToken:'fixture'}]);
 ws.emit({type:'wait'});await r.step(5000);
 assert.equal(ws.sent.length,1);
 ws.emit(game());assert.ok(r.conn.live());
 for(let i=1;i<=12;i++){await r.step(250);ws.emit(game(100+i))}
 assert.equal(ws.sent.length,5); // join, initial hold, and 3 heartbeats in 3s.
 assert.equal(r.seen.length,13);
 r.conn.action('reel');r.conn.action('reel');r.conn.action('drag');r.conn.action('hold');
 assert.deepEqual(ws.sent.slice(5).map(x=>x.act),['reel','drag','hold']);
 assert.ok(ws.sent.slice(1).every(x=>x.op==='input'&&!('sessionToken' in x)));
 r.conn.stop();assert.equal(r.tasks.size,0);
});

test('hook requests reuse a single ID until acknowledged, expired, or the stage/cycle changes',async()=>{
 const r=runtime(),ws=await r.start();
 ws.emit(game(99));assert.equal(r.conn.hook(),false);
 ws.emit(game(144));assert.equal(r.conn.hook(),true);assert.equal(r.conn.hook(),false);
 const packet=ws.sent.at(-1);
 assert.match(packet.hook,/^[0-9a-f-]{36}$/);assert.equal(packet.stage,1);assert.equal(packet.cycle,0);
 await r.step(800);assert.deepEqual(ws.sent.at(-1),packet);
 ws.emit(game(148,{ack:packet.hook}));r.conn.action('reel');assert.equal(ws.sent.at(-1).hook,null);
 ws.emit(game(159));assert.ok(r.conn.hook());
 ws.emit(game(160));r.conn.action('drag');assert.equal(ws.sent.at(-1).hook,null);
 assert.ok(r.conn.hook());assert.equal(ws.sent.at(-1).cycle,1);
 ws.emit(game(161,{stage:2,go:170}));assert.equal(ws.sent.at(-1).act,'hold');assert.equal(ws.sent.at(-1).hook,null);
 ws.emit(game(171,{stage:2,go:170}));assert.ok(r.conn.hook());
 await r.step(1800);r.conn.action('drag');assert.equal(ws.sent.at(-1).hook,null);
});

test('eliminated players only receive state, including after reconnect',async()=>{
 const r=runtime(),ws=await r.start();ws.emit(game());r.conn.action('reel');
 const n=ws.sent.length;
 for(let i=1;i<=30;i++){
  const g=game(100+i);g.party[0].down=1;
  ws.emit(g);r.conn.action('drag');assert.equal(r.conn.hook(),false);await r.step(250);
 }
 assert.equal(ws.sent.length,n);assert.equal(r.lost.length,0);
 ws.disconnect();await r.step(350);
 const again=r.sockets[1];again.open();again.emit(r.seen.at(-1));await r.step(1000);
 assert.equal(again.sent.length,1);
});

test('stale streams use bounded backoff and cannot replay a stale key, hook or socket callback',async()=>{
 const r=runtime(),ws=await r.start(),stale=ws.onmessage;
 ws.emit(game());r.conn.action('reel');r.conn.hook();
 await r.step(3000);assert.deepEqual(r.lost,[3000]);assert.equal(ws.readyState,3);
 for(const delay of [350,700,1400,2800,4800,4800]){
  const n=r.sockets.length;await r.step(delay-1);assert.equal(r.sockets.length,n);
  await r.step(1);assert.equal(r.sockets.length,n+1);
  const next=r.sockets.at(-1);next.open();next.emit(game(120));
  assert.deepEqual(next.sent.at(-1),{op:'input',act:'hold',hook:null});next.disconnect();
 }
 stale({data:JSON.stringify(game(140,{phase:'win'}))});assert.equal(r.seen.at(-1).t,120);
 r.conn.stop();await r.step(20000);assert.equal(r.tasks.size,0);
});

test('invalid, expired, maintenance and completed rooms never retry indefinitely',async()=>{
 for(const signal of [4001,4003,4004,'closed','ended']){
  const r=runtime(),ws=await r.start();
  if(typeof signal==='number')ws.disconnect(signal);else ws.emit({type:signal});
  await r.step(24000);assert.equal(r.sockets.length,1);assert.equal(r.tasks.size,0);
  assert.equal(signal==='ended'?r.ended.length:r.stops.length,1);
 }
});

test('an authoritative result stops transport and stale frames cannot rewind the same epoch',async()=>{
 const r=runtime(),ws=await r.start();
 ws.emit(game(199,{epoch:'A',stage:2}));
 ws.emit(game(198,{epoch:'A',stage:2}));
 ws.emit(game(200,{epoch:'A',stage:1}));
 ws.emit(game(210,{epoch:'A',stage:2,id:'other'}));
 assert.equal(r.seen.length,1);
 ws.emit(game(196,{epoch:'B',stage:2}));
 assert.equal(r.seen.at(-1).t,196);
 ws.emit(game(200,{epoch:'B',stage:2,phase:'win'}));
 await r.step(15000);assert.equal(r.seen.at(-1).phase,'win');
 assert.equal(ws.readyState,3);assert.equal(r.sockets.length,1);assert.equal(r.tasks.size,0);
});

test('late credential responses cannot reconnect closed rooms',async()=>{
 const r=runtime();let finish;
 const link=r.env.createRaidLink({...r.settings,session:()=>new Promise(resolve=>{finish=resolve})});
 link.start('cancelled');link.stop();finish('fixture');await r.step(10000);
 assert.equal(r.sockets.length,0);assert.equal(r.tasks.size,0);
});

// Exercise the actual UI callbacks as well, without a network or a player account.
function dialog(r){
 const buttons={},fields={},events={},docEvents={},winEvents={},http=[];
 class Element{
  constructor(){this.dataset={};this.style={};this.classList={remove(){},toggle(){},contains(){return false}}}
  setAttribute(){}
  set innerHTML(html){
   for(const [,key] of html.matchAll(/data-el="(\w+)"/g)){
    fields[key]=new Element();fields[key].dataset.el=key;
   }
   for(const [,key] of html.matchAll(/data-do="(\w+)"/g)){
    buttons[key]=new Element();buttons[key].dataset.do=key;
   }
  }
  querySelectorAll(){return Object.values(fields)}
  querySelector(q){return buttons[q.split('"')[1]]||{}}
  addEventListener(n,fn){events[n]=fn}
  showModal(){this.open=true}
  close(){this.open=false}
  append(){}
  replaceChildren(){}
  getContext(){return {}}
 }
 const open=new Element(),dlg=new Element(),doc={
  hidden:false,body:new Element(),createElement:tag=>tag==='dialog'?dlg:new Element(),
  getElementById:()=>open,addEventListener:(n,f)=>docEvents[n]=f
 };
 Object.assign(r.env,{document:doc,window:{},addEventListener:(n,f)=>winEvents[n]=f,
  confirm:()=>true,requestAnimationFrame:()=>1,cancelAnimationFrame(){}});
 r.env.setupBlackRoadRaid({...r.settings,api:async(action,body)=>{
  assert.equal(action,'raid');http.push(body.op);
  return {raid:http.length===1?game():game(222,{phase:'loss'})};
 },tone(){},vibrate(){},fishImage(){},refresh(){},bindings:{reel:'KeyA'}});
 return {open,dlg,doc,docEvents,winEvents,http,buttons,fields,events};
}

test('live dialog never uses HTTP fight fallback and hidden tabs release controls before disconnecting',async()=>{
 const r=runtime(),d=dialog(r);
 d.open.onclick();await r.step(0);await r.step(0);
 assert.deepEqual(d.http,['poll']);const ws=r.sockets[0];ws.open();ws.emit(game());
 d.winEvents.keydown({code:'KeyA',preventDefault(){}});assert.equal(ws.sent.at(-1).act,'reel');
 d.doc.hidden=true;d.docEvents.visibilitychange();assert.equal(ws.sent.at(-1).act,'hold');
 await r.step(30000);assert.equal(r.sockets.length,1);assert.equal(ws.readyState,3);
 d.doc.hidden=false;d.docEvents.visibilitychange();await r.step(0);
 const ws2=r.sockets[1];ws2.open();ws2.emit(game(211));ws2.disconnect();
 await r.step(350);const ws3=r.sockets[2];ws3.open();ws3.emit(game(215));
 assert.deepEqual(d.http,['poll']);ws3.emit({type:'ended'});await r.step(10000);
 assert.deepEqual(d.http,['poll','poll']);assert.equal(d.dlg.dataset.view,'result');
 assert.equal(r.tasks.size,0);
});
