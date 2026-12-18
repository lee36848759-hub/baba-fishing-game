import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {contestWorker} from '../supabase/functions/baba-contest/worker.mjs';
import {makeFinishSignals} from '../supabase/functions/baba-contest/finish.mjs';

const pause=()=>new Promise(resolve=>setImmediate(resolve));
const read=path=>readFileSync(new URL('../rpg/'+path+'.js',import.meta.url),'utf8');
const {RPG,E}=vm.runInNewContext(['model','fish','dark/species','dark/engine','raid/contest-engine'].map(read).join('\n')+';({RPG,E:ContestEngine})');

function bus(){
 const clients=new Set(),sent=[];
 let clock={end:606000,now:6000,settleAt:615000,ended:false};
 const db={
  async rpc(fn,args){
   assert.equal(fn,'baba_cup_finish_signal');
   return {data:args.p_member==='outsider'?null:{...clock}};
  },
  channel(topic,opts){
   assert.equal(opts.config.private,true);
   const client={
    topic,
    on(type,{event},fn){assert.equal(type,'broadcast');assert.equal(event,'finish');this.fire=fn;return this},
    subscribe(fn){clients.add(client);queueMicrotask(()=>fn('SUBSCRIBED'))}
   };
   return client;
  },
  async removeChannel(ch){clients.delete(ch)}
 };
 function listeners(opts={}){
  return makeFinishSignals(db,'https://example.invalid','test-key',{send:async(url,body)=>{
   const [msg]=JSON.parse(body.body).messages;
   sent.push(msg);assert.equal(msg.private,true);
   for(const ch of clients)if(ch.topic===msg.topic)ch.fire(msg);
   return {ok:true};
  },holdMs:1250,backupMs:900,...opts});
 }
 return {listeners,clients,clock,sent};
}

test('one verified bingo closes all three listeners across workers without sending a score',async()=>{
 const {listeners,clients,clock,sent}=bus();
 const first=listeners(),second=listeners(),third=listeners();
 const team=['one','two','three','four'];
 const waits=[first,second,third].map((channel,k)=>channel.watch('room',team[k+1]));
 await pause();
 assert.equal(clients.size,3);
 const kit=E.make('bingo',0,0),seed=732;
 const row={id:'room',mode:'bingo',state:'playing',start:6000,kit,seed,players:team.map((name,seat)=>({name,seat}))};
 const submitted=new Set();
 const play=contestWorker(RPG,E,id=>first.announce(id));
 const db={async rpc(fn,{p_member,p_op,p_args}){
  assert.equal(fn,'baba_contest');
  const seat=team.indexOf(p_member);
  if(p_op==='submit'){
   assert.ok(!submitted.has(seat));
   assert.ok(p_args.to<=Math.floor((clock.end-row.start)/50));
   submitted.add(seat);
   if(seat===0){
    assert.ok(p_args.score.lines>=3);
    clock.end=row.start+p_args.score.completedAt*50;
    clock.settleAt=clock.now+12000;clock.ended=true;
   }
  }
  return {data:{...row,...clock,seat,submitted:submitted.has(seat),accepted:p_op==='submit'}};
 }};
 const submit=(seat,trace)=>play(db,{id:team[seat]},{op:'submit',id:'room',trace});
 const g=E.create(E.reseed(kit,seed,0)),trace=[];
 while(g.completedAt==null&&g.t<g.config.ticks){
  const mask=['warning','rush'].includes(E.stage(g))?2:1;
  if(g.mode!==mask)trace.push([g.t,mask]);
  E.step(g,mask);
 }
 assert.ok(g.completedAt);
 clock.now=row.start+1000;
 await submit(0,[]);
 assert.equal(sent.length,0);
 clock.now=row.start+g.t*50;
 const receipt=await submit(0,trace);
 assert.equal(receipt.room.submitted,true);
 const signals=await Promise.all(waits);
 assert.equal(sent.length,1);
 assert.deepEqual(sent[0].payload,{ended:true});
 await Promise.all(signals.map(async({signal},i)=>{
  assert.deepEqual(signal,{end:clock.end,now:clock.now,settleAt:clock.settleAt});
  const output=await submit(i+1,[[0,1],[g.t+2,2]]);
  assert.equal(output.room.submitted,true);
  for(const p of output.room.players)assert.deepEqual(Object.keys(p).sort(),['name','seat']);
 }));
 assert.equal(submitted.size,4);
 assert.equal(sent.length,1);
 assert.equal(clients.size,0);
 const recovered=await second.watch('room',team[1]);
 assert.equal(recovered.signal.end,clock.end);
 assert.equal(clients.size,0);
});

test('outsiders, cancelled listeners, timeouts and dropped broadcasts',async()=>{
 const {listeners,clock,clients}=bus();
 const s=listeners({holdMs:250,backupMs:15});
 assert.equal((await s.watch('r','outsider')).closed,true);
 const controller=new AbortController();
 const a=s.watch('r','one',controller.signal),b=s.watch('r','two');
 await pause();assert.equal(clients.size,1);
 controller.abort();assert.equal((await a).signal,null);
 assert.equal(clients.size,1);
 clock.ended=true;
 assert.ok((await b).signal);assert.equal(clients.size,0);
 clock.ended=false;
 const waiting=listeners({holdMs:10});
 assert.equal((await waiting.watch('r','one')).signal,null);
 assert.equal(clients.size,0);
});
