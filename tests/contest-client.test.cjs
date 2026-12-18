'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const load=file=>readFileSync(join(__dirname,'..','rpg',file+'.js'),'utf8');
const E=vm.runInNewContext(['model','fish','dark/species','dark/engine','raid/contest-engine'].map(load).join('\n')+';ContestEngine');
const clone=value=>JSON.parse(JSON.stringify(value));
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('the only raid button opens the four-player contest, with no paused raid entry',()=>{
 const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
 const buttons=html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g).filter(b=>b.includes('레이드'));
 assert.equal(buttons.length,1);
 assert.match(buttons[0],/id="contestOpen"[^>]*>⚓ 4인 레이드/);
 assert.match(html,/entry:\$\('contestOpen'\)/);
 assert.doesNotMatch(html,/raidOpen|3인 레이드|rpg\/raid\/raid\.(js|css)/);
});

function client(engine=E){
 let ms=0,seq=0,callbacks,screen='',message='',game,seat=0;
 const calls=[],timers=new Map(),frames=new Map(),events={},entry={hidden:true,disabled:true};
 const document={hidden:false,addEventListener:(event,fn)=>events[event]=fn};
 const context={
  ContestEngine:engine,document,window:document,performance:{now:()=>ms},
  setTimeout(fn,delay){timers.set(++seq,{fn,delay});return seq},
  clearTimeout(key){timers.delete(key)},
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq},
  cancelAnimationFrame(key){frames.delete(key)},
  createContestView(hooks){
   callbacks=hooks;
   return {open(){},choose(){screen='menu';message=''},hide(){screen='hidden'},status(s){message=s},
    render(r,g){screen=r.state;seat=r.seat;game=g}};
  }
 };
 const request=payload=>new Promise((resolve,reject)=>calls.push({payload:clone(payload),resolve,reject}));
 vm.runInNewContext(load('raid/contest')+';setupContest',context)({entry,request,hero:()=>({hero:'nami'})});
 function frame(delta){
  ms+=delta;
  const list=[...frames.values()];
  frames.clear();
  for(const fn of list)fn(ms);
 }
 function poll(){
  assert.equal(timers.size,1,'exactly one sync timer');
  const [id,timer]=timers.entries().next().value;
  timers.delete(id);timer.fn();
  return calls.at(-1).payload;
 }
 async function answer(room,extras={}){
  calls.at(-1).resolve({ok:true,now:ms+50000,room,...extras});await flush();
 }
 return {calls,entry,callbacks,frame,poll,answer,timers,frames,
  visible(value){document.hidden=!value;events.visibilitychange()},
  get game(){return game},get screen(){return screen},get message(){return message},get seat(){return seat}};
}
function match(fields={}){
 return {id:'a',seat:2,state:'playing',mode:'count',start:50000,end:170000,
  config:E.make('count',29,2),ack:0,players:[],...fields};
}
test('duplicate joins coalesce, a queued leave waits for the running poll, and the dialog reopens cleanly',async()=>{
 const c=client();
 assert.ok(!c.entry.hidden&&!c.entry.disabled);
 c.entry.onclick();c.callbacks.join('bingo');c.callbacks.join('bingo');
 assert.deepEqual(c.calls.map(x=>x.payload),[{op:'resume'}]);
 await c.answer(null);
 assert.deepEqual(c.calls[1].payload,{op:'join',mode:'bingo'});
 const waiting=match({state:'waiting',mode:'bingo',config:null,start:null,end:null});
 await c.answer(waiting);
 assert.equal(c.screen,'waiting');
 assert.deepEqual(c.poll(),{op:'sync',id:'a'});
 c.callbacks.leave();
 assert.equal(c.calls.length,3);
 await c.answer(waiting);
 assert.deepEqual(c.calls[3].payload,{op:'leave',id:'a'});
 await c.answer(null);
 assert.equal(c.screen,'menu');assert.equal(c.timers.size,0);
 c.callbacks.close();c.entry.onclick();
 await c.answer(null,{message:'출조권이 부족합니다.'});
 assert.match(c.message,/출조권/);assert.equal(c.screen,'menu');
});
test('countdown blocks early controls and the ack preserves all local input during a round trip',async()=>{
 const c=client(),r=match({start:51000,end:171000});
 c.entry.onclick();await c.answer(r);
 c.callbacks.control('reel',true);
 c.frame(1000);
 assert.equal(c.game.t,0);
 c.frame(50);
 assert.equal(c.game.mode,0);
 c.callbacks.control('reel',true);c.frame(150);
 c.callbacks.control('drag',true);c.frame(100);
 c.callbacks.control('drag',false);c.frame(50);
 assert.deepEqual(c.poll(),{op:'sync',id:'a',from:0,to:7,trace:[[1,1],[4,2],[6,1]]});
 c.callbacks.control('reel',false);c.frame(100);
 const verified=E.create(r.config);
 for(const bits of [0,1,1,1,2,2,1])E.step(verified,bits);
 await c.answer({...r,ack:7},{snapshot:clone(verified)});
 assert.ok(c.game.t>=9);assert.equal(c.game.mode,0);
 const next=c.poll();
 assert.equal(next.from,7);assert.deepEqual(next.trace,[[7,0]]);
 await c.answer({...r,state:'done'});
 assert.equal(c.screen,'done');assert.equal(c.timers.size,0);assert.equal(c.frames.size,0);
 c.callbacks.leave();assert.equal(c.screen,'menu');
});
test('lost updates retry without fabricating input, and sleeping releases all controls',async()=>{
 const c=client(),r=match();
 c.entry.onclick();await c.answer(r);
 c.callbacks.control('reel',true);c.frame(500);
 const first=c.poll();
 c.calls.at(-1).reject(Error('일시적 오류'));await flush();
 assert.match(c.message,/다시 연결/);
 assert.deepEqual(c.poll(),first);
 await c.answer({...r,ack:10});
 c.visible(false);c.frame(11000);
 assert.equal(c.game.t,10);
 c.visible(true);assert.equal(c.game.t,10);
 const p=c.poll();
 assert.equal(p.from,10);assert.ok(p.to>=230);assert.deepEqual(p.trace,[]);
 const verified=E.create(r.config);
 while(verified.t<p.to)E.step(verified,verified.t<10?1:0);
 await c.answer({...r,ack:p.to},{snapshot:clone(verified)});
 c.frame(100);
 assert.equal(c.game.mode,0);assert.ok(c.game.t>=p.to);
});
test('the 120-second deadline sends a last update and stops on the settled standings',async()=>{
 const c=client(),r=match({start:-69900,end:50100,ack:2398});
 const g=E.create(r.config);
 while(g.t<r.ack)E.step(g,0);
 c.entry.onclick();await c.answer(r,{snapshot:clone(g)});
 c.frame(120);
 assert.equal(c.game.t,2400);assert.equal(c.timers.values().next().value.delay,0);
 assert.equal(c.poll().to,2400);
 await c.answer({...r,ack:2400});
 assert.equal(c.timers.values().next().value.delay,450);
 c.poll();await c.answer({...r,state:'done',ack:2400});
 assert.equal(c.screen,'done');assert.equal(c.game,null);
 c.callbacks.close();assert.equal(c.screen,'hidden');
});
test('three completed bingo lines trigger an immediate delivery instead of waiting for the next periodic poll',async()=>{
 const c=client(),r=match({mode:'bingo',config:E.make('bingo',9,2),end:650000});
 const g=E.create(r.config);
 let before;
 while(g.t<g.config.ticks&&g.completedAt==null){
  if(g.distance<5||g.critical)before=clone(g);
  const bits=['warning','rush'].includes(E.stage(g))?2:1;
  E.step(g,bits);
 }
 assert.ok(g.completedAt&&before);
 r.ack=before.t;r.start=50000-50*before.t;
 c.entry.onclick();await c.answer(r,{snapshot:before});
 c.callbacks.control('reel',true);c.frame(50);
 assert.equal(c.game.completedAt,g.completedAt);
 assert.equal(c.timers.values().next().value.delay,0);
 assert.equal(c.poll().to,g.completedAt);
});
test('when a join response is lost the client recovers the seat without another debit request',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(null);c.callbacks.join('count');
 c.calls.at(-1).reject(Error('응답 지연'));await flush();
 assert.deepEqual(c.calls.map(x=>x.payload.op),['resume','join','resume']);
 await c.answer(match());
 assert.equal(c.screen,'playing');assert.equal(c.seat,2);
 assert.equal(c.calls.length,3);
});
