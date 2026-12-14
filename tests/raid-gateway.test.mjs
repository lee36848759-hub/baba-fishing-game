import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeStore, makeChannel } from '../supabase/functions/baba-raid/bridge.mjs';
import { createCoordinator } from '../supabase/functions/baba-raid/coordinator.mjs';
const root=new URL('../supabase/functions/baba-raid/',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');

test('maintenance is enforced by the deployed handler even for a stale client',async()=>{
  const code=read('index.ts');
  const getHandler=new Function('cors','response',
    code.slice(code.indexOf('const maintenance'),code.indexOf('Deno.serve(')).replace('export async','async')+
    '\nreturn handleRaid');
  const origin='https://lee36848759-hub.github.io';
  const handle=getHandler({'Access-Control-Allow-Origin':origin},(body,status)=>({status,body}));
  for (const method of ['GET','POST']) {
    const reply=await handle({headers:new Headers({origin,...(method==='GET'?{upgrade:'websocket'}:{})}),method});
    assert.equal(reply.status,409);
    assert.match(reply.body.error,/점검/);
  }
  const game=read('../baba-game-rpg/index.ts');
  assert.ok(!game.includes('baba_black_raid') && !game.includes('Deno.upgradeWebSocket'));
  const html=read('../../../index.html');
  assert.match(html,/const raidPaused=true/);
  assert.match(html,/payload\.action==='raid'\?RAID_API:GAME_API/);
});
test('worker snapshots and membership checks use only service RPCs',async()=>{
  const requests=[];
  const db={rpc:(name,args)=>({abortSignal(signal){assert.ok(!signal.aborted);requests.push([name,args]);return {data:{status:'ok'}};}})};
  const storage=makeStore(db);
  await storage.claim('room','member','worker');
  await storage.save('room','worker',7,13,{stage:2});
  assert.deepEqual(requests,[
    ['baba_raid_claim',{p_room:'room',p_member:'member',p_worker:'worker'}],
    ['baba_raid_save',{p_room:'room',p_worker:'worker',p_epoch:7,p_seq:13,p_game:{stage:2}}]
  ]);
});
test('worker relay uses private room-specific channels and fails closed',async()=>{
  const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign']);
  const topics=[],frames=[],replies=[];
  let close=0,failures=0;
  const db={
    channel(topic,opts) {
      topics.push(topic);
      assert.equal(opts.config.private,true);
      assert.equal(opts.config.broadcast.self,false);
      return {
        state:'joined',on(type,{event},callback){assert.equal(event,'raid');this.callback=callback;},
        async send(frame){frames.push(frame);this.callback(frame);return 'ok';},
        subscribe(cb){cb('SUBSCRIBED');this.change=cb;}
      };
    }, async removeChannel(ch){close++;ch.change('CLOSED');}
  };
  for(const name of ['one','two','one']){
    const bus=await makeChannel(db,async()=>key)(name,f=>replies.push(f),()=>failures++);
    await bus.send({kind:'test'});bus.close();bus.close();
    await assert.rejects(bus.send({kind:'test'}));
  }
  assert.equal(topics[0],topics[2]);assert.notEqual(topics[1],topics[2]);
  assert.equal(replies.length,3);assert.equal(frames.length,3);assert.equal(close,3);assert.equal(failures,0);
});
test('an unseated or expired socket cannot start a coordinator or trigger polling',async()=>{
  let lookups=0;
  const coordinator=createCoordinator({store:{async claim(){lookups++;return {status:'invalid'}}},
    channel:()=>{throw Error('no channel expected')}});
  const denied=[];
  for(const expires of [0,Date.now()/1000+60]){
    const peer={readyState:1,send(){},close(code){denied.push(code)}};
    await coordinator.attach(peer,{id:'x',memberId:'m',expires});
  }
  assert.deepEqual(denied,[4001,4003]);assert.equal(lookups,1);
  coordinator.shutdown();
});
