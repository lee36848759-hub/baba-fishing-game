import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {contestWorker} from '../supabase/functions/baba-contest/worker.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const browser=['model','fish','dark/species','dark/engine','raid/contest-engine'].map(k=>read('rpg/'+k+'.js')).join('\n');
const {RPG,ContestEngine:B}=vm.runInNewContext(browser+';({RPG,ContestEngine})');
const source=read('supabase/functions/baba-game-rpg/index.ts');
const built=source.slice(0,source.indexOf('import { createClient }'))+
 source.slice(source.indexOf('const profiles ='),source.indexOf('const selectableBosses='))+read('rpg/raid/contest-engine.js');
const server=vm.runInNewContext(built+';({RPG,ContestEngine})');
const request=contestWorker(server.RPG,server.ContestEngine);
const roomId='cafe1234-0000-4000-8000-000000000000';
test('rankings use only the signed member and do not accept a score or join a room',async()=>{
 const member={id:'verified'};
 const input={op:'ranks',member_id:'other',rank:1,count:1000,ticks:1};
 const rankings={bingo:{top:[],mine:null},count:{top:[],mine:null}};
 const calls=[];
 const db={async rpc(name,args){calls.push([name,args]);return {data:rankings}}};
 assert.deepEqual(await request(db,member,input),{ok:true,rankings});
 assert.deepEqual(calls,[['baba_cup_rankings',{p_member:'verified'}]]);
 await assert.rejects(request({rpc:async()=>({error:{}})},member,input),/CONTEST_RANKINGS/);
});
test('lobby snapshots allow selecting a room, without exposing secrets, chat or scores',async()=>{
 const member={id:'verified'},input={op:'matches',member_id:'other',id:'room',mode:'bingo'};
 const seat={name:'청새치',seat:0,mine:true,state:'playing'};
 const game={id:roomId,mode:'count',title:'즐거운 낚시',locked:true,hostSeat:0,state:'playing',start:8000,end:128000};
 const data={now:9000,rooms:[{...game,seed:31,password_hash:'secret',messages:[{text:'hi'}],
  players:[{...seat,member_id:'secret',kit:{},rank:1,count:2}]}]};
 const calls=[];
 const db={async rpc(name,args){calls.push([name,args]);return {data}}};
 assert.deepEqual(await request(db,member,input),{ok:true,now:9000,rooms:[{...game,players:[seat]}]});
 assert.deepEqual(calls,[['baba_cup_matches',{p_member:'verified'}]]);
 await assert.rejects(request({rpc:async()=>({error:{}})},member,input),/CONTEST_MATCHES/);
});
const copy=value=>JSON.parse(JSON.stringify(value));
function client(mode,seat){
 const member={id:'test-'+seat,nickname:'조사'+seat};
 const state=RPG.fresh();
 RPG.command(state,'create',['luffy','nami','zoro','chopper'][seat]);
 const player=RPG.current(state);
 player.xp=RPG.xpForLevel([1,30,70,105][seat]);
 if(seat>0)for(const item of ['rod','reel']){const id=item+['','S5','S7','S9High'][seat];player.bag[id]=1;RPG.command(state,'equip',id)}
 const row={id:roomId,mode,seat,seed:4294967290,start:6000,end:6000+(mode==='count'?120000:600000),
  state:'playing',ack:999,snapshot:{t:999},now:6000,submitted:false,
  players:Array.from({length:4},(_,i)=>({seat:i,name:'조사'+i,count:77,coins:999,marked:['fake'],rank:i+1}))};
 row.settleAt=row.end+6000;
 const ops=[],submissions=[],args=[];
 const db={
  from(name){assert.equal(name,'baba_rpg_profiles');return this},
  select(){return this},eq(field,id){assert.equal(id,member.id);return this},
  maybeSingle:async()=>({data:{state:copy(state),revision:1}}),
  async rpc(name,{p_op,p_member,p_room,p_args}){
   ops.push(p_op);args.push(p_args);
   assert.equal(name,'baba_contest');assert.equal(p_member,member.id);
   assert.equal(p_room,['create','resume'].includes(p_op)?null:roomId);
   if(p_op==='join'||p_op==='create'){
    row.kit=p_args.kit;
    assert.equal(row.kit.angler.hero,player.hero);
    assert.equal(row.kit.angler.rod,player.rod);
   }else if(p_op==='submit'){
    assert.deepEqual(Object.keys(p_args).sort(),['events','played','score','to']);
    submissions.push(copy(p_args));
    row.submitted=true;
   }else if(!['start','chat','leave'].includes(p_op)){
    assert.ok(['read','resume','leave'].includes(p_op));
    assert.deepEqual(p_args,{});
   }
   return {data:copy(row)};
  }
 };
 const send=input=>request(db,member,input);
 return {state,player,row,ops,args,submissions,send,join:()=>send({op:'join',id:roomId,batch:1,cupRules:B.cupRules,mode,kit:{coins:1e7},seat:99}),
  submit:trace=>send({op:'submit',id:roomId,trace,coins:1e9,score:{count:999},from:999,to:999,played:true})};
}
test('joining the cup uses the discounted level without rewriting an existing v5 XP balance',async()=>{
 const {state,player,row,args,join}=client('count',3);
 state.xpCurveVersion=5;
 player.xp=7961;
 await join();
 assert.equal(player.xp,7961);
 assert.equal(row.kit.angler.xp,RPG.legacyDisplayXp(player.xp,8));
 assert.equal(RPG.level(row.kit.angler),106);
 assert.equal(Object.hasOwn(args[0],'xp'),false);
});
test('both cup modes require working tackle before creating or joining a room',async()=>{
 for(const mode of ['bingo','count']){
  const {player,ops,send,join}=client(mode,1);
  for(const condition of [{rod:0,reel:1},{rod:1,reel:0}]){
   player.condition=condition;
   await assert.rejects(join(),/내구도가 0/);
   await assert.rejects(send({op:'create',mode,title:'낚시',batch:1,cupRules:B.cupRules}),/내구도가 0/);
  }
  assert.deepEqual(ops,[]);
  player.condition={rod:1,reel:1};
  await join();
  assert.deepEqual(ops,['join']);
 }
});
test('create, join, start, chat and waiting departure send only the intended fields',async()=>{
 const {row,ops,args,send}=client('bingo',1);
 const message={id:8,seat:1,name:'조사1',text:'안녕하세요',mine:true};
 Object.assign(row,{title:'바바 방',hostSeat:0,locked:true,state:'waiting',password_hash:'secret',
  messages:[{...message,member_id:'secret',password:'secret'}]});
 const admission={mode:'bingo',batch:1,cupRules:B.cupRules,id:roomId,seat:3,hostSeat:2,name:'fake',hero:'luffy',kit:{},title:' 바바 방 '.normalize('NFD')};
 const {room}=await send({...admission,op:'create',password:' 암호🔑 '.normalize('NFD')});
 assert.equal(args[0].name,'조사1');assert.equal(args[0].hero,'nami');
 assert.equal(args[0].title,'바바 방');assert.equal(args[0].password,'암호🔑');
 assert.ok(!('seat' in args[0])&&!('hostSeat' in args[0]));
 assert.equal(room.title,row.title);assert.equal(room.hostSeat,0);assert.equal(room.locked,true);
 assert.deepEqual(room.messages,[message]);assert.ok(!JSON.stringify(room).includes('secret'));
 await send({...admission,op:'join'});
 assert.equal(args[1].password,'');assert.ok(!('title' in args[1]));
 await send({id:roomId,op:'chat',seat:3,name:'spoof',text:'  안녕하세요 '.normalize('NFD')});
 assert.deepEqual(args[2],{text:message.text});
 assert.match((await send({id:roomId,op:'start',hostSeat:1})).message,/참가 조건/);
 assert.deepEqual(args[3],{});
 row.state='playing';
 const started=await send({op:'start',id:roomId,start:123,charge:0});
 assert.deepEqual(args[4],{});assert.equal(started.room.start,row.start);assert.equal(started.room.messages,undefined);
 await send({op:'leave',waiting:true,id:roomId});assert.deepEqual(args[5],{waiting:true});
 await send({op:'leave',waiting:'true',id:roomId});assert.deepEqual(args[6],{});
 assert.deepEqual(ops,['create','join','chat','start','start','leave','leave']);
});
test('rejects invalid room fields before RPC, including stale automatic admission',async()=>{
 const {ops,send}=client('count',2);
 const packet={op:'create',batch:1,cupRules:B.cupRules,mode:'count',title:'방 이름'};
 await assert.rejects(send({...packet,op:'join'}),/새로고침/);
 await assert.rejects(send({...packet,mode:'other'}),/방 정보/);
 for(const title of [null,'  ','가'.repeat(25),'방\n제목','\u0000','\ud800',{}])
  await assert.rejects(send({...packet,title}),/방 제목/);
 for(const password of [null,'가'.repeat(17),'pass\tword',1234,{}])
  await assert.rejects(send({...packet,password}),/비밀번호/);
 for(const text of [undefined,'  ','x\u2028y','💬'.repeat(121),false,{}])
  await assert.rejects(send({op:'chat',id:roomId,text}),/메시지/);
 assert.deepEqual(ops,[]);
});
test('room decisions use server errors and never disclose database details',async()=>{
 const {send,row}=client('count',0);
 for(const [code,reason] of Object.entries({PASSWORD:/비밀번호/,FULL:/모두/,CLOSED:/종료/,HOST:/방장/,NEED_FOUR:/네 명/,
  INVALID:/입력/,RATE:/잠시/,CHAT_RATE:/메시지/,TICKETS:/출조권/,PROFILE_CHANGED:/캐릭터/,UPDATE_REQUIRED:/새로고침/,
  ALREADY_JOINED:/이미/,UNKNOWN:/^Error: CONTEST_STORAGE$/})){
  row.error='CONTEST_'+code;
  await assert.rejects(send({op:'start',id:roomId}),reason);
 }
});
function play(config){
 const g=B.create(config),trace=[],events=[];
 while(g.t<config.ticks&&g.completedAt==null){
  let bits=['rush','warning'].includes(B.stage(g))?2:1;
  if(g.charge>=g.config.cooldown&&!g.wait)bits|=4;
  if(bits!==g.mode)trace.push([g.t,bits]);
  const total=g.caught.length;
  B.step(g,bits);
  if(g.caught.length!==total)events.push({...B.score(g),coins:B.coins(g)});
 }
 return {g,trace,events:copy(events)};
}
for(const mode of ['count','bingo'])test(mode+' four complete browser runs match one final replay per angler',async()=>{
 const runs=await Promise.all(Array.from({length:4},async(_,seat)=>{
  const {row,join,submit,submissions}=client(mode,seat);
  const {room}=await join();
  assert.equal(room.submitted,false);
  assert.equal(room.settleAt,row.settleAt);
  const {g,trace,events}=play(room.config);
  assert.ok(events.length>1);
  if(mode==='bingo')assert.ok(B.score(g).lines>=3&&g.completedAt===g.t);
  else assert.equal(g.t,2400);
  row.now=row.start+g.t*50-1;
  assert.equal((await submit(trace)).room.submitted,false);
  assert.equal(submissions.length,0);
  row.now++;
  assert.equal((await submit(trace)).room.submitted,true);
  assert.deepEqual(submissions,[{to:g.t,played:true,score:events.at(-1),events}]);
  assert.equal((await submit([])).room.submitted,true);
  assert.equal(submissions.length,1);
  return g;
 }));
 if(mode==='bingo')assert.equal(new Set(runs.map(g=>g.config.board.join('/'))).size,4);
});
test('bingo late submission is scored only through the rival finish tick',async()=>{
 const {row,join,submit,submissions}=client('bingo',1);
 const {trace,events}=play((await join()).room.config);
 const to=events[1].lastCatch;
 row.end=row.start+to*50;
 row.now=row.end+1500;
 assert.ok(trace.some(([tick])=>tick>to));
 await submit(trace);
 assert.deepEqual(submissions,[{to,played:true,score:events[1],events:events.slice(0,2)}]);
});
test('sync is read-only, scores and checkpoints are private until settlement',async()=>{
 const {row,join,send,ops}=client('bingo',0);
 row.state='waiting';
 const names=row.players.map(({seat,name})=>({seat,name}));
 assert.deepEqual((await join()).room.players,names);
 row.state='playing';
 for(const op of ['sync','resume']){
  const reply=await send({id:roomId,op,trace:[[0,3]],count:99,coins:1e9,submitted:true});
  assert.deepEqual(reply.room.players,names);
  assert.equal(reply.room.submitted,false);
  assert.equal(reply.snapshot,undefined);assert.equal(reply.room.snapshot,undefined);
  assert.equal(reply.room.ack,undefined);
 }
 row.state='done';
 const results=copy(row.players);
 row.players[0].member_id='secret';
 assert.deepEqual((await send({op:'sync',id:roomId})).room.players,results);
 assert.deepEqual(ops,['join','read','resume','read']);
});
test('reject legacy join and invalid full controls, including controls after a shortened cutoff',async()=>{
 const {row,join,send,submit,submissions}=client('bingo',0);
 for(const batch of [undefined,'1',true,0])await assert.rejects(send({op:'join',id:roomId,mode:'bingo',batch,cupRules:B.cupRules}),/새로고침/);
 for(const cupRules of [undefined,1,2,3,4,5,6,7,'8',9])await assert.rejects(send({op:'join',id:roomId,mode:'bingo',batch:1,cupRules}),/새로고침/);
 await join();
 row.end=row.now=row.start+50;
 for(const trace of [undefined,null,{},[null],[[0]],[[0,1,2]],[[0,1],[0,4]],[[2,1],[1,0]],
  [[-1,1]],[[.5,1]],[[12000,1]],[[0,1],[2,3]],[[0,16]],[[0,-1]],[[0,'1']],[[0,1.5]],[[0,8]],
  new Array(12001).fill([0,0])])await assert.rejects(submit(trace),/기록/);
 assert.equal(submissions.length,0);
 await submit([[1,1]]);
 assert.deepEqual(submissions,[{to:1,played:false,events:[],score:{count:0,lines:0,marked:[],completedAt:null,lastCatch:0,coins:0}}]);
});
test('only legacy seats with the necklace can submit bit 3, including after a shortened cutoff',async()=>{
 for(const mode of ['count','bingo'])for(const legacy of [false,true])for(const soul of [false,true]){
  const {row,join,submit,submissions,player,state}=client(mode,3);
  if(soul){player.bag.soulNecklace=1;RPG.command(state,'equip','soulNecklace',0)}
  await join();
  assert.equal(row.kit.rules,21);
  assert.equal(row.kit.cupRules,8);
  if(legacy){row.kit.rules=17;row.kit.cupRules=4}
  row.end=row.now=row.start+50;
  const trace=[];
  for(let bits=0;bits<=15;bits++){
   if((bits&3)===3||((!legacy||!soul)&&(bits&8))){
    await assert.rejects(submit([[0,bits]]),/기록/);
    await assert.rejects(submit([[2,bits]]),/기록/);
   }else trace.push([bits,bits]);
  }
  assert.equal(submissions.length,0);
  assert.equal((await submit(trace)).room.submitted,true);
  assert.equal(submissions.length,1);
 }
});
test('abandoned count submits no catches and stale clocks cannot drive unbounded replay',async()=>{
 const {row,join,submit,submissions}=client('count',0);
 await join();
 row.now=row.end+1;
 row.kit.ticks=12000;
 await assert.rejects(submit([]),/기록/);
 row.kit.ticks=2400;
 await submit([]);
 assert.deepEqual(submissions,[{to:2400,played:false,events:[],score:{count:0,lines:0,marked:[],completedAt:null,lastCatch:0,coins:0}}]);
});
