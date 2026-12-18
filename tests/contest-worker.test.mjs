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
const copy=value=>JSON.parse(JSON.stringify(value));
function client(mode,seat){
 const member={id:'test-'+seat,nickname:'조사'+seat};
 const state=RPG.fresh();
 RPG.command(state,'create',['luffy','nami','zoro','chopper'][seat]);
 const player=RPG.current(state);
 player.xp=RPG.xpForLevel([1,30,70,105][seat]);
 if(seat>0)for(const item of ['rod','reel']){const id=item+['','S5','S7','S9High'][seat];player.bag[id]=1;RPG.command(state,'equip',id)}
 const row={id:'room',mode,seat,seed:4294967290,players:[],start:6000,end:6000+(mode==='count'?120000:600000),
  state:'playing',ack:0,now:6000};
 const events=[];
 const db={
  from(name){assert.equal(name,'baba_rpg_profiles');return this},
  select(){return this},eq(field,id){assert.equal(id,member.id);return this},
  maybeSingle:async()=>({data:{state:copy(state),revision:1}}),
  async rpc(name,{p_op,p_member,p_args}){
   assert.equal(name,'baba_contest');assert.equal(p_member,member.id);
   if(p_op==='join'){
    row.kit=p_args.kit;
    assert.equal(row.kit.angler.hero,player.hero);
    assert.equal(row.kit.angler.rod,player.rod);
   }
   if(p_op==='save'){
    assert.equal(p_args.from,row.ack);assert.ok(p_args.to<=Math.floor((row.now-row.start)/50));
    row.ack=p_args.to;row.snapshot=copy(p_args.checkpoint);
    events.push(...p_args.events);
    row.players=[{seat,...copy(p_args.score)}];
    return {data:{...copy(row),snapshot:null,accepted:true}};
   }
   return {data:copy(row)};
  }
 };
 return {row,events,send:input=>request(db,member,input),join:()=>request(db,member,{op:'join',mode,kit:{coins:1e7},seat:99})};
}
for(const mode of ['count','bingo'])test(mode+' four browser traces match the worker through JSON checkpoint restores',async()=>{
 const players=Array.from({length:4},(_,seat)=>client(mode,seat));
 const runs=await Promise.all(players.map(async user=>{
  let reply=await user.join();
  const g=B.create(reply.room.config);
  assert.equal('seed' in reply.room,false);
  while(g.t<g.config.ticks&&g.completedAt==null){
   const trace=[],from=g.t;
   for(let i=0;i<23&&g.t<g.config.ticks&&g.completedAt==null;i++){
    let bits=['rush','warning'].includes(B.stage(g))?2:1;
    if(g.charge>=g.config.cooldown&&!g.wait)bits|=4;
    if(bits!==g.mode)trace.push([g.t,bits]);
    B.step(g,bits);
   }
   user.row.now=user.row.start+g.t*50;
   reply=await user.send({op:'sync',id:'room',from,to:g.t,trace,count:999,coins:1e9,xp:99});
   assert.equal(reply.room.ack,g.t);
   assert.equal(reply.room.players[0].count,g.caught.length);
   assert.equal(reply.room.players[0].coins,B.coins(g));
   assert.equal(reply.room.players[0].xp,undefined);
  }
  const resumed=await user.send({op:'resume'});
  assert.deepEqual(resumed.snapshot,copy(g));
  assert.ok(g.caught.length>0);assert.equal(user.events.at(-1).coins,B.coins(g));
  if(mode==='bingo')assert.ok(B.score(g).lines>=3);
  else assert.equal(g.t,2400);
  return g;
 }));
 if(mode==='bingo')assert.equal(new Set(runs.map(g=>g.config.board.join('/'))).size,4);
});
test('forged scores, future ticks, stale packets and held buttons during suspension are not trusted',async()=>{
 const {row,send,join}=client('count',0);
 await join();
 row.now+=1000;
 const input={id:'room',op:'sync',from:0,to:2400,count:99,coins:1e8,trace:[[0,1]]};
 const response=await send(input);
 assert.equal(response.room.ack,20);assert.equal(response.snapshot.t,20);
 assert.equal(row.players[0].count,0);assert.equal(row.players[0].coins,0);
 row.now+=500;
 const retry=await send(input);
 assert.equal(retry.snapshot.t,20);
 await assert.rejects(send({...input,from:20,trace:[[20,1],[20,4]]}));
 await assert.rejects(send({...input,from:20,trace:[[20,3]]}));
 row.now+=8000;
 const recovered=await send({...input,from:20,trace:[]});
 assert.equal(recovered.snapshot.mode,0);assert.equal(recovered.snapshot.t,190);
});
