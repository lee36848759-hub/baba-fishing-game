'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const model=read('rpg/model.js'),edge=read('supabase/functions/baba-game-rpg/index.ts');
const RPG=runInNewContext(model+'\nRPG');
function profile(lv=100){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(lv);
 return {s,c};
}
for(const id of Object.keys(RPG.wings))test('four exclusive, repeatable choices from '+id,()=>{
 const {s,c}=profile();RPG.command(s,'chooseWing',id);
 const inventory=JSON.stringify(c.bag);let last=id;
 for(const k of [...Object.keys(RPG.wings),id]){
  if(last===k){assert.throws(()=>RPG.command(s,'switchWing',k,'on:'+last));continue}
  RPG.command(s,'switchWing',k,'on:'+last);last=k;
  const reload=JSON.parse(JSON.stringify(s));RPG.poolInventory(reload);
  const ref=profile();RPG.command(ref.s,'chooseWing',k);
  for(const fn of ['stats','treasureFactors','fightStats'])assert.deepEqual(RPG[fn](RPG.current(reload)),RPG[fn](ref.c));
  assert.equal(inventory,JSON.stringify(c.bag));assert.equal(RPG.activeWing(c),k)
 }
 RPG.command(s,'unequipWing',c.hero);
 assert.equal(RPG.activeWing(c),null);
 assert.throws(()=>RPG.command(s,'switchWing','strength','on:'+last));
 RPG.command(s,'switchWing','wisdom','off:'+last);assert.equal(c.storedWing,undefined);
 assert.equal(RPG.activeWing(c),'wisdom');
 for(const bad of [null,'fake','__proto__',{},[]])assert.throws(()=>RPG.command(s,'switchWing',bad,'on:wisdom'));
});
test('locked and not yet chosen',()=>{
 const {c,s}=profile(99);c.wing='strike';assert.throws(()=>RPG.command(s,'switchWing','strength','on:strike'));
 delete c.wing;c.xp=RPG.xpForLevel(100);assert.throws(()=>RPG.command(s,'switchWing','strength',null));
});
test('Edge session, retry and conflict',async()=>{
 let api,rev=0;const receipts=new Map(),{s}=profile();RPG.command(s,'chooseWing','harmony');
 let record=JSON.stringify(s);
 const db={from(name){if(name==='baba_masters')return {select(){return this},eq(){return {data:[]}}};
 assert.equal(name,'baba_rpg_receipts');
 return {select(){return this},eq(k,x){if(k==='member_id')assert.equal(x,'member');if(k==='request_id')this.r=x;return this},maybeSingle(){return {data:receipts.get(this.r)??null}}}},
 async rpc(n,a){
 if(n==='baba_rpg_read')return {data:{state:JSON.parse(record),revision:rev}};
 assert.equal(n,'baba_rpg_commit');assert.equal(a.m,'member');if(a.rev!==rev)return {error:{message:'RPG_CONFLICT'}};
 rev++;record=JSON.stringify(a.body);receipts.set(a.id,{result:{}});return {data:{}}}};
 const code=stripTypeScriptTypes(edge.replace(/^import .*$/m,''));
 runInNewContext(code+";signingKey=async()=>null;verifiedMember=async()=>({id:'member',nickname:'QA'});",{Deno:{serve:h=>api=h,env:{get:()=>'stub'}},createClient:()=>db,Date,TextEncoder,TextDecoder,Response,Request,crypto,console});
 async function invoke(id,requestId,expectedHero='nami'){
 const r=await api(new Request('https://offline.invalid',{method:'POST',body:JSON.stringify({version:5,sessionToken:'mock',action:'rpg',requestId,expectedHero,op:'switchWing',id,slot:'on:harmony',memberId:'other',xpCurveVersion:RPG.xpCurveVersion})}));
 return r.status}
 const uuid=crypto.randomUUID();assert.equal(await invoke('strike',uuid,'zoro'),409);
 const codes=await Promise.all([invoke('strike',uuid),invoke('wisdom',crypto.randomUUID())]);
 assert.deepEqual(codes,[200,400]);assert.equal(await invoke('strike',uuid),200);assert.equal(rev,1);assert.equal(JSON.parse(record).crew.nami.wing,'strike')
});
