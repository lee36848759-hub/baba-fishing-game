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

test('the only competition button opens BABA Cup, with no legacy raid entry',()=>{
 const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
 const buttons=html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g).filter(b=>b.includes('바바컵')||b.includes('레이드'));
 assert.equal(buttons.length,1);
 assert.match(buttons[0],/id="contestOpen"[^>]*>🏆 바바컵/);
 assert.match(html,/entry:\$\('contestOpen'\)/);
 assert.doesNotMatch(html,/cupHome|raidOpen|레이드|rpg\/raid\/raid\.(js|css)/);
 assert.doesNotMatch(load('raid/contest-view'),/레이드/);
});

function client(storage=new Map()){
 let ms=0,seq=0,callbacks,screen='',message='',game,seat=0;
 const watches=[],calls=[],timers=new Map(),frames=new Map(),events={},entry={hidden:true,disabled:true};
 const document={hidden:false,addEventListener:(event,fn)=>events[event]=fn};
 const context={
  ContestEngine:E,document,window:document,performance:{now:()=>ms},
  sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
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
 vm.runInNewContext(load('raid/contest')+';setupContest',context)({entry,request,hero:()=>({hero:'nami'}),
  watch(id,onFinish){const w={id,onFinish,off:false};watches.push(w);return ()=>w.off=true}
 });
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
 return {calls,entry,callbacks,frame,poll,answer,timers,frames,watches,storage,
  visible(value){document.hidden=!value;events.visibilitychange()},
  get game(){return game},get screen(){return screen},get message(){return message},get seat(){return seat}};
}
function match(fields={}){
 return {id:'a',seat:2,state:'playing',mode:'count',start:50000,end:170000,
  config:E.make('count',29,2),submitted:false,settleAt:182000,players:[],...fields};
}
test('reading the two Cup boards does not join a match or poll',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(null);
 const ranks={bingo:{top:[],mine:null},count:{top:[],mine:{rank:11,count:5}}};
 const pending=c.callbacks.rankings();
 assert.deepEqual(c.calls.map(x=>x.payload),[{op:'resume'},{op:'ranks'}]);
 await c.answer(null,{rankings:ranks});
 assert.deepEqual(await pending,ranks);
 assert.equal(c.timers.size,0);
 assert.equal(c.frames.size,0);
});
test('duplicate joins coalesce, a queued leave waits for the running poll, and the dialog reopens cleanly',async()=>{
 const c=client();
 assert.ok(!c.entry.hidden&&!c.entry.disabled);
 c.entry.onclick();
 const options={id:'a',mode:'bingo',password:'1234'};
 const joined=c.callbacks.join(options);assert.equal(joined,c.callbacks.join(options));
 assert.deepEqual(c.calls.map(x=>x.payload),[{op:'resume'}]);
 await c.answer(null);
 assert.deepEqual(c.calls[1].payload,{op:'join',...options,batch:1,cupRules:5});
 const waiting=match({state:'waiting',mode:'bingo',config:null,start:null,end:null});
 await c.answer(waiting);await joined;
 assert.equal(c.storage.size,0);
 assert.equal(c.screen,'waiting');
 assert.deepEqual(c.poll(),{op:'sync',id:'a'});
 c.callbacks.leave();
 assert.equal(c.calls.length,3);
 await c.answer(waiting);
 assert.deepEqual(c.calls[3].payload,{op:'leave',id:'a',waiting:true});
 await c.answer(null);
 assert.equal(c.screen,'menu');assert.equal(c.timers.size,0);
 c.callbacks.close();c.entry.onclick();
 await c.answer(null,{message:'출조권이 부족합니다.'});
 assert.match(c.message,/출조권/);assert.equal(c.screen,'menu');
});
test('when a join response is lost the client recovers the seat without another debit request',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(null);c.callbacks.join({id:'a',mode:'count'});
 c.calls.at(-1).reject(Error('응답 지연'));await flush();
 assert.deepEqual(c.calls.map(x=>x.payload.op),['resume','join','resume']);
 await c.answer(match());
 assert.equal(c.screen,'playing');assert.equal(c.seat,2);
 assert.equal(c.calls.length,3);
});

function lobby(size=4,extra={}){
 return {id:'a',state:'waiting',title:'바바컵 첫 대전',locked:true,mode:'count',config:null,seat:0,hostSeat:0,messages:[],
  players:Array.from({length:size},(_,seat)=>({seat,name:'멤버'+seat})),...extra};
}
test('creating a full room still waits for a host start and never persists a password',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(null);
 const options={mode:'count',title:'바바컵 첫 대전',password:'우리방'};
 const created=c.callbacks.create(options);
 assert.equal(c.callbacks.create(options),created);
 assert.deepEqual(c.calls.at(-1).payload,{op:'create',...options,batch:1,cupRules:5});
 await c.answer(lobby(1));await created;
 await assert.rejects(c.callbacks.start(),/4명/);
 assert.equal(c.calls.length,2);
 assert.deepEqual(c.poll(),{op:'sync',id:'a'});
 await c.answer(lobby());
 assert.equal(c.screen,'waiting');assert.equal(c.game,null);
 assert.equal(c.storage.size,0);
 const started=c.callbacks.start();assert.equal(c.callbacks.start(),started);
 assert.deepEqual(c.calls.at(-1).payload,{op:'start',id:'a'});
 await c.answer(match());await started;
 assert.equal(c.screen,'playing');
 assert.equal(c.calls.length,4);
 await assert.rejects(c.callbacks.chat('안녕하세요'),/대기/);
 assert.equal(c.calls.length,4);
});
test('a known bad password is surfaced immediately without an extra admission or a saved seat',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(null);
 const join=c.callbacks.join({mode:'count',id:'a',password:'비밀'});
 c.calls.at(-1).reject(Object.assign(Error('비밀번호가 다릅니다.'),{code:'비밀번호가 다릅니다.'}));
 await assert.rejects(join,/비밀번호/);
 assert.match(c.message,/비밀번호/);
 assert.equal(c.screen,'menu');assert.equal(c.calls.length,2);assert.equal(c.storage.size,0);
 const retry=c.callbacks.join({mode:'count',id:'a',password:'다시'});
 await c.answer(lobby());await retry;
 assert.equal(c.screen,'waiting');
});
test('waiting chat queues behind a heartbeat, checks host succession and never retries messages',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(lobby(4,{hostSeat:2}));
 await assert.rejects(c.callbacks.start(),/방장/);
 c.poll();
 const chat=c.callbacks.chat('반갑습니다!');
 assert.equal(c.calls.length,2);
 await c.answer(lobby());
 assert.deepEqual(c.calls.at(-1).payload,{op:'chat',id:'a',text:'반갑습니다!'});
 c.calls.at(-1).reject(Error('메시지 전송 실패'));
 await assert.rejects(chat,/전송 실패/);
 assert.equal(c.storage.size,0);
 assert.deepEqual(c.poll(),{op:'sync',id:'a'});
 const start=c.callbacks.start();
 const rejected=assert.rejects(start,/4명/);
 await c.answer(lobby(3));await rejected;
 assert.equal(c.calls.length,4);
 const greeting=c.callbacks.chat('안녕!');
 await c.answer(lobby(4,{messages:[{id:1,seat:0,name:'멤버0',text:'안녕!',mine:true}]}));
 await greeting;
 assert.equal(c.screen,'waiting');
 const again=c.callbacks.start();
 assert.deepEqual(c.calls.at(-1).payload,{op:'start',id:'a'});
 const failure=assert.rejects(again,/참가 조건/);
 await c.answer(lobby(3),{message:'참가 조건을 다시 확인해 주세요.'});await failure;
 assert.match(c.message,/참가 조건/);
 assert.equal(c.screen,'waiting');
});
test('returning to a waiting seat asks immediately whether the host has started',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(lobby());
 c.visible(false);
 assert.equal(c.timers.size,0);
 c.frame(8000);c.visible(true);
 assert.deepEqual(c.calls.at(-1).payload,{op:'sync',id:'a'});
 await c.answer(match({seat:0}));
 assert.equal(c.screen,'playing');
 assert.equal(c.game.t,160);
});

test('a lost start response recovers via resume, with no second start request',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(lobby());
 const started=c.callbacks.start();
 c.calls.at(-1).reject(Object.assign(Error('일시 오류'),{code:'NETWORK'}));await flush();
 assert.deepEqual(c.calls.map(x=>x.payload.op),['resume','start','resume']);
 await c.answer(match({seat:0}));await started;
 assert.equal(c.screen,'playing');assert.equal(c.calls.length,3);
});
test('waiting cancellation cannot forfeit a match racing a sync or a leave',async()=>{
 for(const poll of [false,true]){
  const c=client();
  c.entry.onclick();await c.answer(lobby());
  if(poll)c.poll();
  const left=c.callbacks.leave();
  if(!poll)assert.deepEqual(c.calls.at(-1).payload,{op:'leave',id:'a',waiting:true});
  await c.answer(match({seat:0}));await left;
  assert.equal(c.screen,'playing');assert.equal(c.calls.length,2);
  c.callbacks.control('reel',true);c.frame(100);
  assert.equal(c.game.mode,1);
 }
});

test('Cup 5 rejects stale manual soul controls without interrupting an active hold or adding a pulse to the replay',async()=>{
 const c=client(),r=match();
 r.config.angler.slots[0]='soulNecklace';
 c.entry.onclick();await c.answer(r);
 c.callbacks.control('drag',true);
 assert.equal(c.callbacks.control('soul',true),false);
 c.frame(100);
 assert.equal(c.game.mode,2);assert.equal(c.game.soul.attempts,2);
 c.callbacks.control('drag',false);c.frame(119900);
 assert.deepEqual(c.calls.at(-1).payload,{op:'submit',id:r.id,trace:[[0,2],[2,0]]});
});
test('countdown blocks controls and 120 seconds of fishing send no progress before a single trace',async()=>{
 const c=client(),r=match({start:51000,end:171000,settleAt:183000});
 c.entry.onclick();await c.answer(r);
 c.callbacks.control('reel',true);
 c.frame(1000);assert.equal(c.game.t,0);
 c.frame(50);assert.equal(c.game.mode,0);
 c.callbacks.control('reel',true);c.frame(150);
 c.callbacks.control('drag',true);c.frame(100);
 c.callbacks.control('drag',false);c.frame(50);
 c.callbacks.control('reel',false);
 c.frame(119649);
 assert.deepEqual(c.calls.map(x=>x.payload.op),['resume']);
 assert.equal(c.watches.length,0);
 c.frame(1);
 assert.equal(c.game.t,2400);
 assert.deepEqual(c.calls[1].payload,{op:'submit',id:r.id,trace:[[1,1],[4,2],[6,1],[7,0]]});
 await c.answer({...r,submitted:true});
 assert.equal(c.storage.size,0);
 assert.ok(c.timers.values().next().value.delay>=12000);
 c.frame(12100);assert.equal(c.calls.length,2);
 assert.deepEqual(c.poll(),{op:'sync',id:r.id});
 await c.answer({...r,state:'done'});
 assert.equal(c.screen,'done');assert.equal(c.timers.size,0);assert.equal(c.frames.size,0);
 c.callbacks.close();assert.equal(c.screen,'hidden');
});

test('a late verified bingo finish freezes inputs and resends identical data after packet loss or skew',async()=>{
 const c=client(),r=match({mode:'bingo',config:E.make('bingo',9,2),end:650000,settleAt:662000});
 c.entry.onclick();await c.answer(r);
 assert.equal(c.watches.length,1);
 const watch=c.watches[0];assert.equal(watch.id,r.id);
 c.callbacks.control('reel',true);c.frame(500);
 c.callbacks.control('drag',true);c.frame(500);
 assert.equal(c.calls.length,1);
 watch.onFinish({end:50400,settleAt:62000,now:51000});
 const first=c.calls[1].payload;
 assert.deepEqual(first,{op:'submit',id:r.id,trace:[[0,1],[10,2]]});
 assert.equal(watch.off,true);assert.equal(c.game.t,20);
 watch.onFinish({end:50400,settleAt:62000,now:51000});
 c.callbacks.control('drag',false);c.frame(200);
 assert.equal(c.calls.length,2);assert.equal(c.game.t,20);
 c.calls[1].reject(Error('일시적 오류'));await flush();
 assert.match(c.message,/다시 연결/);
 assert.deepEqual(c.poll(),first);
 await c.answer({...r,end:50400,settleAt:62000,submitted:false});
 assert.deepEqual(c.poll(),first);
 await c.answer({...r,end:50400,settleAt:62000,submitted:true});
 assert.ok(c.timers.values().next().value.delay>=10000);
 assert.equal(c.game.t,20);
});

test('refresh restores only the matching seat and catches up with neutral controls',async()=>{
 const c=client(),r=match();
 c.entry.onclick();await c.answer(r);
 c.callbacks.control('reel',true);c.frame(500);
 c.visible(false);c.frame(11000);assert.equal(c.game.t,10);
 c.visible(true);
 assert.equal(c.game.mode,0);assert.equal(c.game.t,230);
 assert.equal(c.calls.length,1);assert.equal(c.storage.size,1);
 const duplicate=client(c.storage);duplicate.frame(11500);
 duplicate.entry.onclick();await duplicate.answer(r);
 assert.equal(duplicate.game.t,230);
 assert.deepEqual(clone(duplicate.game),clone(c.game));
 duplicate.frame(108500);
 assert.deepEqual(duplicate.calls[1].payload.trace,[[0,1],[10,0]]);
 const other=client(c.storage);other.frame(120000);
 other.entry.onclick();await other.answer({...r,seat:1});
 assert.deepEqual(other.poll().trace,[]);
});

test('bingo submits instantly on three lines and releases the finish channel',async()=>{
 const c=client(),r=match({mode:'bingo',config:E.make('bingo',9,2),end:650000,settleAt:662000});
 c.entry.onclick();await c.answer(r);
 c.callbacks.control('reel',true);
 while(!c.game.completedAt&&c.game.t<r.config.ticks){
  c.callbacks.control('drag',['warning','rush'].includes(E.stage(c.game)));
  c.frame(50);
 }
 assert.ok(c.game.completedAt&&c.game.completedAt<r.config.ticks);
 assert.equal(c.watches[0].off,true);assert.equal(c.calls.length,2);
 assert.equal(c.calls[1].payload.op,'submit');
 const data=c.calls[1].payload.trace;
 const g=E.create(r.config);
 let i=0;
 while(g.t<c.game.completedAt)E.step(g,data[i]?.[0]===g.t?data[i++][1]:g.mode);
 assert.equal(g.completedAt,c.game.completedAt);
});

test('a returning submitted seat schedules the final result without replaying or claiming again',async()=>{
 const c=client();
 c.entry.onclick();await c.answer(match({mode:'bingo',submitted:true,config:null,end:49000,settleAt:53000}));
 assert.equal(c.watches.length,0);assert.equal(c.game,null);
 c.callbacks.control('reel',true);c.frame(3100);
 assert.deepEqual(c.poll(),{op:'sync',id:'a'});
 await c.answer(match({state:'done'}));
 assert.equal(c.calls.length,2);
});

test('while hidden the hard deadline still submits the full trace, and leaving cancels the watch',async()=>{
 const r=match({mode:'bingo',config:E.make('bingo',9,2),end:650000,settleAt:662000});
 const c=client();
 c.entry.onclick();await c.answer(r);
 c.callbacks.control('reel',true);c.frame(100);c.visible(false);c.frame(600000);
 assert.deepEqual(c.poll(),{op:'submit',id:r.id,trace:[[0,1],[2,0]]});
 assert.equal(c.watches[0].off,true);
 const d=client();d.entry.onclick();await d.answer(r);
 d.callbacks.leave();await d.answer(null);
 d.watches[0].onFinish({end:50000,settleAt:62000,now:51000});
 assert.equal(d.watches[0].off,true);
 assert.deepEqual(d.calls.map(x=>x.payload.op),['resume','leave']);
});
