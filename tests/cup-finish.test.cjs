'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const script=readFileSync(join(__dirname,'..','rpg','raid','cup-finish.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const endpoint='https://example.test/baba-contest';
const signal={end:132500,settleAt:144500,now:132700};

function watcher(getSession=async()=>'ticket'){
 const calls=[],results=[],timers=new Map(),events=new Map();
 let seq=0;
 const document={
  hidden:false,
  addEventListener(name,func){events.set(name,func)},
  removeEventListener(name,func){if(events.get(name)===func)events.delete(name)}
 };
 const watch=vm.runInNewContext(script+';watchCupFinish',{
  window:document,document,AbortController,
  fetch:(url,options)=>new Promise((resolve,reject)=>calls.push({url,options,resolve,reject})),
  setTimeout(fn,delay){timers.set(++seq,{fn,delay});return seq},
  clearTimeout(id){timers.delete(id)}
 });
 const cancel=watch({id:'room-1',onFinish:value=>results.push(value),endpoint,getSession});
 return {
  calls,results,cancel,
  visible(value){document.hidden=!value;events.get('visibilitychange')?.()},
  online(){events.get('online')?.()},
  async reply(data,status=200,call=calls.at(-1)){
   call.resolve({ok:status===200,status,json:async()=>data});
   await flush();
  },
  delay(){
   assert.equal(timers.size,1);
   return timers.values().next().value.delay;
  },
  async tick(){
   assert.equal(timers.size,1);
   const [id,timer]=timers.entries().next().value;
   timers.delete(id);timer.fn();await flush();
  },
  idle(){assert.equal(timers.size,0);assert.equal(events.size,0)}
 };
}

test('one authenticated request stays open until renewal, then reports one finish and cleans up',async()=>{
 let n=0;
 const w=watcher(async()=>'ticket-'+(++n));
 assert.equal(typeof w.cancel,'function');
 await flush();
 assert.equal(w.calls.length,1);
 const {url,options}=w.calls[0];
 assert.equal(url,endpoint);
 assert.equal(options.method,'POST');
 assert.equal(options.headers['Content-Type'],'application/json');
 assert.deepEqual(JSON.parse(options.body),{action:'contest',version:5,op:'watch',id:'room-1',sessionToken:'ticket-1'});
 assert.equal(w.delay(),118000);
 await w.reply({ok:true,signal:null});
 assert.deepEqual(w.results,[]);
 assert.equal(w.delay(),0);
 await w.tick();
 assert.equal(w.calls.length,2);
 assert.equal(JSON.parse(w.calls[1].options.body).sessionToken,'ticket-2');
 await w.reply({ok:true,signal});
 w.online();w.visible(true);w.cancel();
 w.idle();
 assert.deepEqual(w.results,[signal]);
 assert.equal(w.calls.length,2);
});

test('cancel handles outstanding authentication, fetch and delayed completions',async()=>{
 let login;
 const pending=watcher(()=>new Promise(resolve=>login=resolve));
 pending.cancel();login('ticket');await flush();
 assert.equal(pending.calls.length,0);
 pending.idle();
 const w=watcher();await flush();
 w.cancel();w.cancel();
 assert.ok(w.calls[0].options.signal.aborted);
 await w.reply({ok:true,signal});
 assert.deepEqual(w.results,[]);
 w.idle();
});

test('closed room and unauthorized responses stop without retry',async()=>{
 for(const [data,status] of [[{ok:true,signal:null,closed:true},200],[null,401],[null,403]]){
  const w=watcher();await flush();
  await w.reply(data,status);
  w.idle();
  assert.deepEqual(w.results,[]);
 }
});

test('server errors, network failure and timeout retry with a capped backoff',async()=>{
 const w=watcher();await flush();
 await w.tick();
 assert.equal(w.calls[0].options.signal.aborted,true);
 for(let i=0;i<6;i++){
  const cap=Math.min(4000,500*2**i);
  assert.ok(w.delay()>=cap/2&&w.delay()<=cap);
  await w.tick();
  assert.equal(w.delay(),118000);
  if(i===5)break;
  if(i%2)await w.reply(null,503);
  else{w.calls.at(-1).reject(Error('offline'));await flush()}
 }
 await w.reply({ok:true,signal});
 assert.deepEqual(w.results,[signal]);
 w.idle();
});

test('a hidden tab can receive a finish, and returning replaces a suspended connection',async()=>{
 const hidden=watcher();await flush();hidden.visible(false);
 assert.equal(hidden.calls[0].options.signal.aborted,false);
 await hidden.reply({ok:true,signal});
 assert.deepEqual(hidden.results,[signal]);
 hidden.idle();
 const w=watcher();await flush();
 w.visible(false);w.visible(true);await flush();
 assert.equal(w.calls.length,2);
 assert.ok(w.calls[0].options.signal.aborted);
 await w.reply({ok:true,signal},200,w.calls[0]);
 assert.deepEqual(w.results,[]);
 w.calls[1].reject(Error('offline'));await flush();
 w.online();await flush();
 assert.equal(w.calls.length,3);
 assert.equal(w.delay(),118000);
 await w.reply({ok:true,signal});
 assert.deepEqual(w.results,[signal]);
 w.idle();
});
