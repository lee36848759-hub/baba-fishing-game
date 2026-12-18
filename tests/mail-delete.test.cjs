'use strict';
// Run the real signed POST path against a local stub. No account state is read or saved.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {randomUUID,webcrypto}=require('node:crypto');
const {stripTypeScriptTypes}=require('node:module');
const vm=require('node:vm');
const source=readFileSync(__dirname+'/../supabase/functions/baba-game-rpg/index.ts','utf8');
const script=new vm.Script(stripTypeScriptTypes(source).replace(/^import .+$/m,'')+'\n;({openSession,signingKey})');
const member={id:'account-a',nickname:'내 우편함',canResetQuota:false};
const fakeOwner={m:'other',sender:'other',recipient:'other',memberId:'other'};

async function fixture(outcome='deleted',pending=false){
 let handler;
 const key=randomUUID(),calls=[],queries=[];
 const db={
  async rpc(name,args){
   calls.push([name,structuredClone(args)]);
   if(name==='baba_mail_delete')return {data:outcome};
   if(name==='baba_mail_pending')return {data:pending};
   assert.fail('Unexpected profile or transfer RPC '+name);
  },
  from(table){
   assert.equal(table,'baba_mail_letters');
   const query={eq:{},is:{}};
   queries.push(query);
   return {
    select(){return this},order(){return this},
    eq(k,v){query.eq[k]=v;return this},is(k,v){query.is[k]=v;return this},
    lt(k,v){query.before=[k,v];return this},
    update(patch){query.patch=structuredClone(patch);return this},
    limit(){return {data:[]}},
    // An invisible message misses both the unread update and the fallback.
    maybeSingle(){return {data:null}}
   };
  }
 };
 const {openSession,signingKey}=script.runInNewContext({
  Deno:{env:{get:()=>key},serve:fn=>handler=fn},createClient:()=>db,
  crypto:webcrypto,Response,TextEncoder,TextDecoder,atob,btoa,console
 });
 const {sessionToken}=await (await openSession(member,await signingKey())).json();
 async function call(packet,status=200){
  const body=JSON.stringify({version:5,action:'mail',sessionToken,...fakeOwner,...packet});
  const result=await handler(new Request('https://example.invalid',{method:'POST',body}));
  const data=await result.json();
  assert.equal(result.status,status,JSON.stringify(data));
  return data;
 }
 return {call,calls,queries};
}

test('delete scopes a single letter to the signed owner and refreshes only the mailbox badge',async()=>{
 for(const box of ['inbox','sent']){
  const pending=box==='sent';
  const {call,calls,queries}=await fixture('deleted',pending);
  const result=await call({op:'delete',mailId:13,box,letter_id:99,mail_box:'other',profile_body:{},coins:500});
  assert.equal(result.ok,true);
  assert.equal(result.hasMail,pending);
  assert.equal(result.rpg,undefined);
  assert.deepEqual(calls,[
   ['baba_mail_delete',{m:member.id,letter_id:13,mail_box:box}],
   ['baba_mail_pending',{m:member.id}]
  ]);
  assert.deepEqual(queries,[]);
 }
});

test('delete rejects a missing session, invalid folder and invalid integer IDs before touching mail',async()=>{
 const {call,calls,queries}=await fixture();
 const packet={op:'delete',box:'inbox',mailId:13};
 await call({...packet,sessionToken:null},401);
 for(const box of [undefined,null,'','all','sender','Inbox'])await call({...packet,box},400);
 for(const mailId of [undefined,null,'13',0,-1,1.2,Number.MAX_SAFE_INTEGER+1])await call({...packet,mailId},400);
 assert.deepEqual(calls,[]);
 assert.deepEqual(queries,[]);
});

test('unclaimed rewards conflict and absent or inaccessible mail returns not found',async()=>{
 for(const [outcome,status] of [['pending',409],['missing',404]]){
  const {call,calls,queries}=await fixture(outcome);
  const data=await call({op:'delete',mailId:13,box:'inbox',items:[],coins:0,claimed_at:'now'},status);
  assert.ok(data.error);
  assert.deepEqual(calls[0],['baba_mail_delete',{m:member.id,letter_id:13,mail_box:'inbox'}]);
  assert.deepEqual(queries,[]);
 }
});

test('each folder filters its own deletion timestamp while paging, independently of the other folder',async()=>{
 const {call,queries}=await fixture();
 for(const [box,owner] of [['inbox','recipient'],['sent','sender']]){
  await call({op:'list',box,before:50});
  const q=queries.at(-1);
  assert.equal(q.eq[owner],member.id);
  assert.deepEqual(q.is,{[owner+'_deleted_at']:null});
  assert.deepEqual(q.before,['id',50]);
 }
});

test('a hidden inbox entry cannot be marked as read or fetched through the fallback lookup',async()=>{
 const {call,queries}=await fixture();
 await call({op:'read',mailId:13},404);
 assert.equal(queries.length,2);
 for(const q of queries)assert.deepEqual(q.eq,{recipient:member.id,id:13});
 assert.deepEqual(Object.keys(queries[0].patch),['read_at']);
 assert.deepEqual(queries[0].is,{read_at:null,recipient_deleted_at:null});
 assert.deepEqual(queries[1].is,{recipient_deleted_at:null});
 assert.equal(queries[1].patch,undefined);
});
