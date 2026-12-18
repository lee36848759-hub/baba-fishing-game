'use strict';
// Exercise the real POST handler without network access. mailbox.sql covers the transaction itself.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHmac,randomUUID,webcrypto}=require('node:crypto');
const {stripTypeScriptTypes}=require('node:module');
const vm=require('node:vm');
const source=readFileSync(__dirname+'/../supabase/functions/baba-game-rpg/index.ts','utf8');
const script=new vm.Script(stripTypeScriptTypes(source).replace(/^import .+$/m,'')+'\n;({RPG,openSession,signingKey})');
const member={id:'account-a',nickname:'보낸이'};
const letter={id:13,sender:'account-b',recipient:member.id,sender_name:'친구',recipient_name:member.nickname,
 request_id:randomUUID(),message:'선물',items:[{id:'rodS0',qty:1,wear:[49]}],broadcast_id:null,coins:0,
 sent_at:'2026-12-17T00:00:00Z',read_at:null,claimed_at:null};
const outgoing={...letter,sender:member.id,recipient:letter.sender,sender_name:member.nickname,recipient_name:'친구'};
const send={op:'send',recipient:'친구',requestId:randomUUID(),body:'선물',items:[{id:'rodS0',qty:1}]};
const audience={total:63,roster:'a'.repeat(64)};
const preview={action:'adminMail',op:'preview'};
const broadcast={action:'adminMail',op:'send',requestId:randomUUID(),roster:audience.roster,
 body:'  공지  ',coins:1500,items:[{id:'rodS0',forgeLevel:7,qty:2}]};

async function fixture(conflicts=0,{admin=false,inbox=letter}={}){
 let handler,revision=7;
 const transfers=[],queries=[],pending=[],previews=[],broadcasts=[],key=randomUUID();
 const db={
  async rpc(name,args){
   if(name==='baba_mail_audience'){previews.push(args);return {data:audience}}
   if(name==='baba_mail_broadcast'){
    const replayed=broadcasts.some(x=>x.p_request===args.p_request);
    broadcasts.push(structuredClone(args));
    if(args.p_roster!==audience.roster)return {error:{code:'P0001',message:'ROSTER_CHANGED'}};
    return {data:{total:audience.total,replayed}};
   }
   if(name==='baba_mail_pending'){pending.push(args.m);return {data:true}}
   if(name==='baba_rpg_read'){
    assert.equal(args.m,member.id);
    return {data:{state:structuredClone(state),revision}};
   }
   assert.equal(name,'baba_mail_transfer');
   transfers.push(structuredClone(args));
   if(conflicts-->0){revision++;c.coins++;return {error:{code:'P0001',message:'RPG_CONFLICT'}}}
   return {data:args.claim_id?{...inbox,claimed_at:inbox.sent_at,read_at:inbox.sent_at}:
     {...outgoing,message:args.memo,coins:args.p_coins,items:args.parts}};
  },
  from(table){
   assert.equal(table,'baba_mail_letters');
   const filter={};queries.push(filter);
   return {
    select(fields){filter.fields=fields.split(',');return this},eq(k,v){filter[k]=v;return this},order(){return this},
    limit(){return {data:[filter.sender?outgoing:inbox]}},
    update(patch){filter.patch=patch;return this},is(k,v){filter[k]=v;return this},
    maybeSingle(){return {data:!filter.patch&&filter.id===inbox.id?{...inbox,read_at:inbox.sent_at}:null}}
   };
  }
 };
 const {RPG,openSession,signingKey}=script.runInNewContext({
  Deno:{env:{get:()=>key},serve:fn=>handler=fn},createClient:()=>db,
  crypto:webcrypto,Response,TextEncoder,TextDecoder,atob,btoa,console,
  Date:class extends Date{static now(){return Date.parse(letter.sent_at)}}
 });
 const {sessionToken}=await (await openSession({...member,canResetQuota:admin},await signingKey())).json();
 // A valid legacy launch must still fail the version-five admin check.
 function legacyLaunch(){
  const iat=Date.parse(letter.sent_at)/1000;
  const unsigned=[{alg:'HS256',typ:'JWT'},{iss:'team-baba-gas',aud:'baba-game',sub:member.id,
   status:'active',canResetQuota:admin,iat,exp:iat+60}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.');
  return unsigned+'.'+createHmac('sha256',key).update(unsigned).digest('base64url');
 }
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
 return {call,queries,transfers,pending,previews,broadcasts,legacyLaunch};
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

test('private gifts pass a debit amount with the verified account, independently of items and message',async()=>{
 const {call,transfers,broadcasts}=await fixture(1);
 const data=await call({...send,body:'',items:[],coins:1500,memberId:'other',sender:'other',
  profile_body:{crew:{luffy:{coins:99999}}}});
 assert.equal(data.letter.coins,1500);
 assert.equal(data.letter.notice,false);
 assert.equal(transfers.length,2);
 for(const t of transfers){
  assert.equal(t.rid,send.requestId);
  assert.equal(t.m,member.id);
  assert.equal(t.profile_body.crew.luffy.coins,t.rev-7);
  assert.equal(t.p_coins,1500);
  assert.deepEqual(t.parts,[]);
 }
 const mixed=await call({...send,requestId:randomUUID(),coins:2147483647,replyTo:letter.id});
 assert.equal(mixed.letter.coins,2147483647);
 assert.equal(transfers.at(-1).reply_id,letter.id);
 assert.deepEqual(transfers.at(-1).parts,send.items);
 await call({...send,requestId:randomUUID()});
 assert.equal(transfers.at(-1).p_coins,0);
 assert.equal(broadcasts.length,0);
});

test('invalid coin values and empty gifts are rejected before the database call',async()=>{
 const {call,transfers}=await fixture();
 for(const coins of [-1,0.01,2147483648,Number.MAX_SAFE_INTEGER+1,'15',null,true,{},[]]){
  await call({...send,coins},400);
 }
 await call({...send,body:' ',items:[],coins:0},400);
 assert.equal(transfers.length,0);
});

test('only a signed version-five administrator may preview or broadcast, private mail cannot flag notices',async()=>{
 const user=await fixture(),admin=await fixture(0,{admin:true});
 for(const op of [preview,broadcast]){
  await user.call({...op,sessionToken:null},401);
  await user.call({...op,canResetQuota:true,admin:true},403);
  await admin.call({...op,version:4,launchToken:admin.legacyLaunch()},403);
 }
 for(const override of [{notice:true,coins:1},{broadcast_id:randomUUID(),coins:1500,items:[],body:''},{notice:true}]){
  await user.call({...send,...override},400);
 }
 for(const ctx of [user,admin]){
  assert.equal(ctx.broadcasts.length+ctx.previews.length+ctx.transfers.length,0);
 }
});

test('admin preview and broadcast use the game roster, signed sender and validated rewards, preserving retry receipts',async()=>{
 const {call,previews,broadcasts,transfers}=await fixture(0,{admin:true});
 const result=await call(preview);
 assert.equal(result.total,audience.total);
 assert.equal(result.roster,audience.roster);
 assert.equal(previews.length,1);
 assert.equal(Object.keys(previews[0]??{}).length,0);
 assert.equal(broadcasts.length,0);
 const payload={...broadcast,admin:'fake',target:'other',total:1,
  items:[{...broadcast.items[0],wear:[1]},{id:'rodS0',forgeLevel:0,qty:1}]};
 for(const replayed of [false,true]){
  const receipt=await call(payload);
  assert.equal(receipt.total,audience.total);
  assert.equal(receipt.replayed,replayed);
  assert.deepEqual(broadcasts.at(-1),{p_admin:member.id,p_request:broadcast.requestId,p_roster:audience.roster,
   p_message:'공지',p_coins:broadcast.coins,p_items:[{id:'forge7_rodS0',qty:2,wear:[]},{id:'rodS0',qty:1,wear:[]}]});
 }
 assert.equal(transfers.length,0);
 const changed=await call({...broadcast,requestId:randomUUID(),roster:'b'.repeat(64)},409);
 assert.equal(changed.error,'ROSTER_CHANGED');
});

test('notices support text only, coins only, or five types of items without a message',async()=>{
 const {call,broadcasts}=await fixture(0,{admin:true});
 const items=['forgeStone','rubyGem','rodS0','reelS0','a0'].map(id=>({id,qty:1,forgeLevel:0}));
 for(const data of [{body:'공'.repeat(500),coins:0,items:[]},{body:'',coins:2147483647,items:[]},{body:'',coins:0,items}]){
  await call({...broadcast,...data,requestId:randomUUID()});
  const sent=broadcasts.at(-1);
  assert.equal(sent.p_message,data.body);
  assert.equal(sent.p_coins,data.coins);
  assert.deepEqual(sent.p_items,data.items.map(({id,qty})=>({id,qty,wear:[]})));
 }
});

test('malformed or empty broadcasts never reach the grant operation',async()=>{
 const {call,broadcasts}=await fixture(0,{admin:true});
 const item=broadcast.items[0];
 for(const invalid of [
  {requestId:'bad'},{roster:''},{roster:'A'.repeat(64)},{roster:'z'.repeat(64)},
  {body:'   ',items:[],coins:0},{body:'공'.repeat(501)},{body:'a\0b'},{items:{}},
  {items:[item,item]},{items:Array.from({length:6},(_,i)=>({...item,forgeLevel:i}))},
  ...[-1,0.5,'123',2147483648].map(coins=>({coins})),
  ...[0,-1,1.2,'3',2147483648].map(qty=>({items:[{...item,qty}]})),
  ...[-1,1.5,'2',8].map(forgeLevel=>({items:[{...item,forgeLevel}]})),
  ...['j0','missing','constructor','lab_rodS0','forge1_rodS0'].map(id=>({items:[{...item,id,forgeLevel:0}]})),
  {items:[{...item,id:'forgeStone'}]}
 ])await call({...broadcast,...invalid},400);
 assert.equal(broadcasts.length,0);
});

test('notice metadata and coins come from stored mail for list, read and claim and never expose internal identifiers',async()=>{
 const inbox={...letter,broadcast_id:randomUUID(),coins:1500,items:[],sender_name:'관리자'};
 const {call,queries,transfers}=await fixture(0,{inbox});
 const list=await call({op:'list',box:'inbox'});
 const read=await call({op:'read',mailId:inbox.id});
 const claimed=await call({op:'claim',mailId:inbox.id,coins:9000});
 for(const q of queries)for(const k of ['coins','broadcast_id'])assert.ok(q.fields.includes(k));
 for(const row of [list.letters[0],read.letter,claimed.letter]){
  assert.equal(row.notice,true);
  assert.equal(row.coins,inbox.coins);
  for(const k of ['sender','recipient','request_id','broadcast_id'])assert.ok(!(k in row));
 }
 assert.ok(claimed.letter.claimedAt);
 assert.equal(transfers[0].claim_id,inbox.id);
 assert.equal(transfers[0].p_coins,0);
 assert.equal(transfers[0].profile_body.crew.luffy.coins,0);
 assert.ok(!('coins' in transfers[0]));
});

// Exercise the real panel's controls and transitions with a scripted mail transport.
async function mailboxPanel(letters,more=false){
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.scrollTop=0;this.disabled=false}
  setAttribute(key,value){this[key]=value}
  removeAttribute(key){delete this[key]}
  addEventListener(){}
  showModal(){this.open=true}
  append(...items){for(const item of items){if(typeof item!=='string')item.parent=this;this.children.push(item)}}
  prepend(item){if(typeof item!=='string')item.parent=this;this.children.unshift(item)}
  replaceChildren(...items){for(const item of this.children)if(item.parent)delete item.parent;this.children=[];this.append(...items)}
  get isConnected(){return this.tag==='body'||!!this.parent?.isConnected}
  nodes(){return [this,...this.children.flatMap(item=>typeof item==='string'?[]:item.nodes())]}
  querySelectorAll(selector){
   assert.equal(selector,'button:enabled');
   return this.nodes().filter(item=>item.tag==='button'&&!item.disabled);
  }
  click(){return this.onclick()}
 }
 const document={body:new Element('body'),createElement:tag=>new Element(tag)};
 const requests=[],prompts=[],badges=[],answers=[],responses=[{letters,more,hasMail:true}];
 const BabaDialog={picker(){},confirm(...args){prompts.push(args);return answers.shift()}};
 const BABA={shopImage:()=>'',gearEffect:()=>'',shopState:()=>({}),hero:()=>({bag:{}}),
  async api(action,payload){
   assert.equal(action,'mail');requests.push(structuredClone(payload));
   const response=responses.shift();
   if(response instanceof Error)throw response;
   return structuredClone(response);
  }};
 const setup=vm.runInNewContext(readFileSync(__dirname+'/../rpg/mail/panel.js','utf8')+'\n;setupBabaMailbox',
  {document,BabaDialog,clearTimeout,setTimeout:fn=>fn(),crypto:webcrypto});
 const panel=setup({BABA,RPG:{goods:{}},canUse:()=>true,onIndicator:flag=>badges.push(flag)});
 await panel.open();
 const find=predicate=>document.body.nodes().find(predicate);
 const get=id=>find(node=>node.id===id),row=id=>find(node=>Number(node.dataset.mailId)===id);
 const region=find(node=>node.className==='mailPanel');
 return {get,row,region,requests,prompts,badges,answers,responses};
}
const uiLetter=(id,fields={})=>({id,peer:'친구',body:'안녕하세요',sentAt:letter.sent_at,readAt:letter.sent_at,
 items:[],coins:0,claimedAt:null,...fields});

test('Mailbox confirms one deletion, preserves detail on cancel or error, and updates badge and empty state on retry',async()=>{
 const {get,row,region,requests,prompts,badges,answers,responses}=await mailboxPanel([uiLetter(8,{readAt:null})]);
 responses.push({letter:uiLetter(8),hasMail:true},new Error('삭제 실패'),{ok:true,hasMail:false});
 answers.push(false,true,true);
 await row(8).click();
 const remove=get('mailDelete');
 await remove.click();
 assert.deepEqual(requests.map(r=>r.op),['list','read']);
 assert.equal(get('mailDelete'),remove);
 await remove.click();
 assert.equal(get('mailStatus').textContent,'삭제 실패');
 assert.equal(remove.disabled,false);
 assert.equal(get('babaMailbox').dataset.view,'detail');
 await Promise.all([remove.click(),remove.click()]);
 await remove.click();
 assert.equal(prompts.length,3);
 assert.equal(prompts[0][2],'삭제');
 assert.equal(requests.length,4);
 assert.deepEqual(requests.at(-1),{op:'delete',mailId:8,box:'inbox'});
 assert.equal(badges.at(-1),false);
 assert.equal(get('babaMailbox').dataset.view,'list');
 assert.equal(region.children[0].textContent,'받은 우편이 없습니다.');
});

test('Inbox deletion waits for claim, including coin-only notices and equipment-only mail',async()=>{
 for(const gift of [{coins:750,notice:true},{items:letter.items}]){
  const mail=uiLetter(7,gift);
  const {get,row,requests,prompts,answers,responses}=await mailboxPanel([mail]);
  await row(7).click();
  assert.equal(get('mailDelete').disabled,true);
  assert.match(get(get('mailDelete')['aria-describedby']).textContent,/모두 받은 뒤/);
  await get('mailDelete').click();
  assert.equal(prompts.length,0);
  responses.push({letter:{...mail,claimedAt:mail.sentAt},hasMail:false},{ok:true,hasMail:false});
  await get('mailClaim').click();
  assert.equal(get('mailDelete').disabled,false);
  assert.equal(get('mailDeleteNote'),undefined);
  answers.push(true);
  await get('mailDelete').click();
  assert.deepEqual(requests.slice(1),[{op:'claim',mailId:7},{op:'delete',mailId:7,box:'inbox'}]);
 }
});

test('Sent deletion permits unclaimed gifts, keeps loaded rows and updates the pagination cursor',async()=>{
 const {get,row,region,requests,prompts,answers,responses}=await mailboxPanel([]);
 responses.push({letters:[uiLetter(9),uiLetter(8,{coins:3,items:letter.items,readAt:null})],more:true,hasMail:true},
  {ok:true,hasMail:true},{letters:[uiLetter(7)],more:false,hasMail:true});
 await get('mailSent').click();
 region.scrollTop=42;
 await row(8).click();
 assert.equal(get('mailClaim'),undefined);
 answers.push(true);
 await get('mailDelete').click();
 assert.match(prompts[0][1],/상대방.*첨부 보상.*유지/);
 assert.deepEqual(requests.at(-1),{op:'delete',mailId:8,box:'sent'});
 assert.equal(region.scrollTop,42);
 assert.ok(row(9));assert.equal(row(8),undefined);
 await get('mailMore').click();
 assert.deepEqual(requests.at(-1),{op:'list',box:'sent',before:9});
 assert.ok(row(9)&&row(7));assert.equal(get('mailMore'),undefined);
});

test('Deleting the only visible row loads older mail and deleting a fresh reply reloads the sent folder',async()=>{
 const {get,row,requests,answers,responses}=await mailboxPanel([uiLetter(9)],true);
 answers.push(true,true);
 responses.push({ok:true,hasMail:false},{letters:[uiLetter(5)],hasMail:false},
  {letter:uiLetter(10),hasMail:false},{ok:true,hasMail:false},{letters:[uiLetter(6)],hasMail:false});
 await row(9).click();await get('mailDelete').click();
 assert.deepEqual(requests.at(-1),{op:'list',box:'inbox'});
 await row(5).click();await get('mailReply').click();
 const body=get('mailBody');body.value='반갑습니다';body.oninput();
 await get('mailReview').click();await get('mailSend').click();
 await get('mailDelete').click();
 assert.deepEqual(requests.slice(-2),[{op:'delete',mailId:10,box:'sent'},{op:'list',box:'sent'}]);
 assert.ok(row(6));assert.equal(row(10),undefined);
});
