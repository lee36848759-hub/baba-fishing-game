'use strict';
// Exercise the real POST handler without network access. mailbox.sql covers the transaction itself.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {randomUUID,webcrypto}=require('node:crypto');
const {stripTypeScriptTypes}=require('node:module');
const vm=require('node:vm');
const source=readFileSync(__dirname+'/../supabase/functions/baba-game-rpg/index.ts','utf8');
const script=new vm.Script(stripTypeScriptTypes(source).replace(/^import .+$/m,'')+'\n;({RPG,openSession,signingKey})');
const member={id:'account-a',nickname:'보낸이'};
const letter={id:13,sender:'account-b',recipient:member.id,sender_name:'친구',recipient_name:member.nickname,
 request_id:randomUUID(),message:'선물',items:[{id:'rodS0',qty:1,wear:[49]}],
 sent_at:'2026-12-17T00:00:00Z',read_at:null,claimed_at:null};
const outgoing={...letter,sender:member.id,recipient:letter.sender,sender_name:member.nickname,recipient_name:'친구'};
const send={op:'send',recipient:'친구',requestId:randomUUID(),body:'선물',items:[{id:'rodS0',qty:1}]};

async function fixture(conflicts=0){
 let handler,revision=7;
 const transfers=[],queries=[],pending=[],key=randomUUID();
 const db={
  async rpc(name,args){
   if(name==='baba_mail_pending'){pending.push(args.m);return {data:true}}
   if(name==='baba_rpg_read'){
    assert.equal(args.m,member.id);
    return {data:{state:structuredClone(state),revision}};
   }
   assert.equal(name,'baba_mail_transfer');
   transfers.push(structuredClone(args));
   if(conflicts-->0){revision++;c.coins++;return {error:{code:'P0001',message:'RPG_CONFLICT'}}}
   return {data:args.claim_id?{...letter,claimed_at:letter.sent_at,read_at:letter.sent_at}:outgoing};
  },
  from(table){
   assert.equal(table,'baba_mail_letters');
   const filter={};queries.push(filter);
   return {
    select(){return this},eq(k,v){filter[k]=v;return this},order(){return this},
    limit(){return {data:[filter.sender?outgoing:letter]}},
    update(patch){filter.patch=patch;return this},is(k,v){filter[k]=v;return this},
    maybeSingle(){return {data:!filter.patch&&filter.id===letter.id?{...letter,read_at:letter.sent_at}:null}}
   };
  }
 };
 const {RPG,openSession,signingKey}=script.runInNewContext({
  Deno:{env:{get:()=>key},serve:fn=>handler=fn},createClient:()=>db,
  crypto:webcrypto,Response,TextEncoder,TextDecoder,atob,btoa,console,
  Date:class extends Date{static now(){return Date.parse(letter.sent_at)}}
 });
 const {sessionToken}=await (await openSession(member,await signingKey())).json();
 const state=RPG.fresh();RPG.command(state,'create','luffy');
 const c=RPG.current(state);
 Object.assign(c.bag,{rodS0:1,a0:2});
 RPG.command(state,'equip','rodS0');
 for(const slot of [0,1])RPG.command(state,'equip','a0',slot);
 c.condition.rod=49;
 RPG.command(state,'switchPreset','luffy',2);
 async function call(payload,status=200){
  const body=JSON.stringify({version:5,action:'mail',xpCurveVersion:RPG.xpCurveVersion,
   expectedHero:'luffy',sessionToken,...payload});
  const res=await handler(new Request('https://example.invalid',{method:'POST',body}));
  const data=await res.json();
  assert.equal(res.status,status,JSON.stringify(data));
  return data;
 }
 return {call,queries,transfers,pending};
}

test('mail needs a valid session and scopes each folder and its pending flag to the caller',async()=>{
 const {call,queries,pending}=await fixture();
 await call({op:'list',box:'inbox',sessionToken:null},401);
 assert.equal(queries.length,0);
 for(const [box,key] of [['inbox','recipient'],['sent','sender']]){
  const data=await call({op:'list',box,memberId:'other',sender:'other',recipient:'other'});
  assert.equal(queries.at(-1)[key],member.id);
  assert.equal(data.hasMail,true);
  assert.equal(pending.at(-1),member.id);
  assert.equal(data.letters[0].peer,'친구');
  for(const k of ['sender','recipient','request_id'])assert.ok(!(k in data.letters[0]));
 }
});

test('read requires the signed recipient for both the unread update and the already-read lookup',async()=>{
 const {call,queries}=await fixture();
 const data=await call({op:'read',mailId:13,recipient:'other'});
 assert.equal(data.letter.readAt,letter.sent_at);
 assert.deepEqual(queries.map(q=>[q.recipient,q.id]),[[member.id,13],[member.id,13]]);
 assert.equal(queries[0].read_at,null);
 assert.deepEqual(Object.keys(queries[0].patch),['read_at']);
 await call({op:'read',mailId:20},404);
});

test('invalid attachment keys, repeated entries and nonpositive or fractional counts are rejected before transfer',async()=>{
 const {call,transfers}=await fixture();
 for(const id of ['invalid-item','j0','constructor'])await call({...send,items:[{id,qty:1}]},400);
 for(const qty of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1])await call({...send,items:[{id:'rodS0',qty}]},400);
 await call({...send,items:send.items.concat(send.items)},400);
 assert.equal(transfers.length,0);
});

test('send retries with fresh server state, keeps original stock for SQL, and prunes only unavailable preset slots',async()=>{
 const {call,transfers}=await fixture(1);
 const items=[...send.items,{id:'a0',qty:1}];
 await call({...send,sender:'other',nickname:'other',rev:31,profile_body:{},items:items.map(i=>({...i,wear:[100]}))});
 assert.deepEqual(transfers.map(t=>t.rev),[7,8]);
 for(const t of transfers){
  assert.equal(t.m,member.id);assert.equal(t.n,member.nickname);
  assert.equal(t.rid,send.requestId);assert.equal(t.target_nick,send.recipient);
  assert.deepEqual(t.parts,items);
  const c=t.profile_body.crew.luffy;
  assert.equal(c.coins,t.rev-7);
  assert.deepEqual(c.wornStock.rodS0,[49]);
  assert.equal(c.bag.rodS0,1);assert.equal(c.bag.a0,2);
  assert.equal(c.equipmentPresets[1].rod,null);
  assert.deepEqual(c.equipmentPresets[1].slots,['a0',null,null,null]);
 }
});

test('claim uses the signed recipient and stored letter, ignoring supplied stock, wear and profile',async()=>{
 const {call,transfers}=await fixture();
 const result=await call({op:'claim',mailId:13,recipient:'other',items:[{id:'a0',qty:900}],profile_body:{},body:'other'});
 assert.equal(transfers.length,1);
 const t=transfers[0];
 assert.equal(t.m,member.id);assert.equal(t.claim_id,13);
 for(const k of ['parts','memo','rid','target_nick'])assert.equal(t[k],null);
 assert.equal(t.profile_body.crew.luffy.bag.a0,2);
 assert.deepEqual(result.letter.items,letter.items);
 assert.ok(result.letter.claimedAt);
});

test('invalid mail, changed heroes and persistent conflicts fail without a false receipt',async()=>{
 const {call,transfers}=await fixture(3);
 await call({...send,items:[],body:'  '},400);
 await call({...send,items:[],body:'a'.repeat(501)},400);
 await call({op:'claim',mailId:0},400);
 await call({...send,expectedHero:'zoro'},409);
 assert.equal(transfers.length,0);
 const data=await call({op:'claim',mailId:13},409);
 assert.equal(data.letter,undefined);
 assert.deepEqual(transfers.map(t=>t.rev),[7,8,9]);
});

test('replies bind the selected nickname to the original incoming letter',async()=>{
 const {call,transfers}=await fixture();
 await call({...send,replyTo:0},400);
 assert.equal(transfers.length,0);
 await call({...send,replyTo:letter.id});
 assert.equal(transfers[0].reply_id,letter.id);
});
