'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=name=>readFileSync(join(__dirname,'..',name),'utf8');
const page=read('index.html'),edge=read('supabase/functions/baba-game-rpg/index.ts');
const model=read('rpg/model.js');
const slice=(source,start,end)=>{
 const i=source.indexOf(start),j=source.indexOf(end,i+1);
 assert.ok(i>=0&&j>i,start);return source.slice(i,j);
};
function seed(id,random) {
 const RPG=runInNewContext(model+'\nRPG',{Math:Object.assign(Object.create(Math),{random})});
 const s=RPG.fresh();
 RPG.command(s,'create','usopp');
 const c=RPG.current(s);
 c.coins=310000;c.bag[id]=1;c.bag.forgeStone=7;
 return {RPG,s};
}
const request=(id,acceptLoss)=>({op:'forge',id,slot:'bag',requestId:'6fa5ff05-8d62-4573-b409-431097b1087b',expectedHero:'usopp',acceptLoss});
function device(RPG,s){
 let save=JSON.stringify(s);
 const localStorage={getItem:()=>save,setItem:(_,value)=>{save=value}};
 const send=p=>runInNewContext(slice(page,'function localOp(action,p){','// Keep the last level seen')+"\nlocalOp('rpg',p)",{RPG,localStorage,p,store:'test'});
 return {send,localStorage};
}

test('device retry survives a reload, charges once, checks hero and requires explicit risk consent',()=>{
 const id='forge6_rodS0', {RPG,s}=seed(id,()=>0);
 const {send,localStorage}=device(RPG,s);
 assert.throws(()=>send(request(id)),/파괴/);
 assert.throws(()=>send({...request(id,true),expectedHero:'nami'}),/캐릭터/);
 assert.equal(localStorage.getItem(),JSON.stringify(s));
 const first=send(request(id,true)),again=send(request(id,true));
 assert.equal(first.forge.newId,'forge7_rodS0');
 assert.equal(JSON.stringify(first.forge),JSON.stringify(again.forge));
 assert.equal(RPG.current(again.rpg).coins,210000);
 assert.equal(RPG.current(again.rpg).bag.forgeStone,0);
 assert.equal(RPG.current(again.rpg).bag.forge7_rodS0,1);
});

const sale=()=>({...request('forgeStone'),op:'sellForgeStone',slot:7});
test('device stone sale is credited only once when the same request is replayed after reload',()=>{
 const {RPG,s}=seed('rodS0',()=>assert.fail('sale should not draw'));
 const {send}=device(RPG,s);
 for(let i=0;i<2;i++){
  const c=RPG.current(send(sale()).rpg);
  assert.equal(c.coins,313500);
  assert.equal(c.bag.forgeStone,0);
 }
});

// Run the edge request handler against the actual text-only receipt contract.
function server(id,rolls,stones=7,gear={}) {
 const {RPG,s}=seed(id,()=>assert.fail('use server randomness'));
 Object.assign(RPG.current(s),gear);
 RPG.current(s).bag.forgeStone=stones;
 let saved=s,revision=0,result;
 const db={
  from(name){
   assert.equal(name,'baba_rpg_receipts');
   return {select(){return this},eq(){return this},maybeSingle(){return {data:result?{result}:null}}};
  },
  rpc(name,args){
   assert.equal(name,'baba_rpg_commit');
   assert.equal(args.rev,revision);
   assert.equal(args.op,'rpg');
   result={};
   if('crafted' in args.payload){
    assert.equal(typeof args.payload.crafted,'string');
    result.crafted=args.payload.crafted;
   }
   saved=structuredClone(args.body);revision++;
   return {data:result};
  },
 };
 const body=slice(edge,"const id=(action==='rpg'||action==='port')?input.requestId:input.playId;","\n    }\n    if(action==='journal')");
 return runInNewContext('(async input=>{'+body+'\n})',{
  RPG,db,action:'rpg',uuid:/^[a-f\d-]{36}$/,member:{id:'test',nickname:'test'},
  read:async()=>({state:structuredClone(saved),revision}),
  view:({state,revision})=>({coins:RPG.current(state).coins,bag:RPG.current(state).bag,revision}),
  response:(body,status=200)=>({...body,status}),
  randomFraction:()=>{assert.ok(rolls.length,'already rolled');return rolls.shift()},
 });
}
test('old biscuit pouch quotes cannot silently pay less than the displayed price',async()=>{
 for(const op of ['sell','papaSell']){
  const id='biscuitPouch',call=server(id,[]),job={...request(id),op,slot:1};
  for(const unitPrice of [undefined,20000]){
   const stale=await call({...job,unitPrice});
   assert.equal(stale.status,400);
   assert.match(stale.error,/매입가/);
  }
  const result=await call({...job,unitPrice:10000});
  assert.equal(result.coins,320000);
  assert.equal(result.bag[id],0);
  assert.equal(result.revision,1);
 }
});

test('the server rejects stale repair quotes, charges the displayed price once and rejects missing quotes for paid repairs',async()=>{
 const id='forge7_lab_rainbowReel';
 const call=server(id,[],0,{reel:id,condition:{reel:50}});
 const job={...request(id),op:'repair',slot:'usopp'};
 for(const repairCost of [undefined,175,315,1838,3308,3310,7089]){
  const stale=await call({...job,repairCost});
  assert.equal(stale.status,400);
  assert.match(stale.error,/수리비/);
 }
 const paid={...job,repairCost:3309};
 const result=await call(paid);
 assert.equal(result.coins,310000-3309);assert.equal(result.revision,1);
 assert.deepEqual(await call(paid),result);
 const plain=server('rainbowReel',[],0,{reel:'rainbowReel',condition:{reel:50}});
 assert.equal((await plain({...job,id:'rainbowReel'})).status,400);
 assert.equal((await plain({...job,id:'rainbowReel',repairCost:175})).status,400);
 assert.equal((await plain({...job,id:'rainbowReel',repairCost:3938})).status,400);
 assert.equal((await plain({...job,id:'rainbowReel',repairCost:1838})).coins,310000-1838);
});

test('online commit and replay return the same result for success, failure and loss, including after equipment disappears',async()=>{
 const id='forge6_rodS0';
 for(const [outcome,rolls] of [['success',[.09999]],['fail',[.1]],['destroyed',[.8]]]){
  const call=server(id,rolls);
  assert.equal((await call(request(id,'yes'))).status,400);
  assert.equal((await call({...request(id,true),expectedHero:'nami'})).status,409);
  const first=await call(request(id,true)),replay=await call(request(id,true));
  assert.equal(first.status,200);assert.equal(first.forge.outcome,outcome);
  assert.equal(first.coins,210000);assert.equal(first.revision,1);
  assert.equal(first.bag.forgeStone,0);assert.equal(first.forge.stones,7);
  assert.equal(first.bag[id]||0,outcome==='fail'?1:0);
  assert.equal(first.bag.forge7_rodS0||0,outcome==='success'?1:0);
  assert.equal(rolls.length,0);
  assert.deepEqual(replay,first);
 }
});

test('the server enforces actual material costs and replays stone sales without double payment',async()=>{
 const id='forge6_rodS0',call=server(id,[],6);
 const short=await call({...request(id,true),stones:0,cost:0});
 assert.equal(short.status,400);
 assert.match(short.error,/강화석 7개/);
 const saleRequest={...sale(),slot:4,price:999999};
 const sold=await call(saleRequest);
 assert.equal(sold.status,200);assert.equal(sold.revision,1);
 assert.equal(sold.bag[id],1);assert.equal(sold.bag.forgeStone,2);
 assert.equal(sold.coins,312000);
 assert.deepEqual(await call(saleRequest),sold);
});

test('market categories keep all forged accessory variants out of the rod and reel listings',()=>{
 const {RPG}=seed('ruby',()=>0);
 const keys=runInNewContext(slice(edge,'const keys=group=>catalog.filter','const [page,profile]')+"\nkeys('acc')",{RPG,catalog:RPG.requestCatalog(),side:'sale'});
 for(let n=1;n<=7;n++)for(const tag of ['', 'lab_']){
  assert.ok(keys.includes('forge'+n+'_'+tag+'ruby'));
  assert.ok(!keys.includes('forge'+n+'_'+tag+'rodS0'));
 }
});
