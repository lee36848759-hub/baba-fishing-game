const {readFileSync}=require('node:fs');
const {stripTypeScriptTypes}=require('node:module');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const source=p=>readFileSync(__dirname+'/../'+p,'utf8');
const code=source('supabase/functions/baba-game-rpg/index.ts');
const runtime=stripTypeScriptTypes(code.replace(/^import .*$/m,''));
const lot=crypto.randomUUID(),requestId=crypto.randomUUID();
const valid={op:'auctionBid',price:500000,listing:lot,expectedHero:'sanji',requestId};
function game(){
 let route,state,revision=2;
 const calls=[];
 const db={
  async rpc(name,args){
   calls.push([name,args]);
   if(name==='baba_rpg_read')return {data:{revision,state:structuredClone(state)}};
   if(name==='baba_auction_bid'){
    if(revision===2){revision++;return {error:{code:'P0001',message:'RPG_CONFLICT'}}}
    if(args.p_expected!=='sanji')return {error:{code:'P0001',message:'RPG_HERO_CHANGED'}};
    state.crew.sanji.coins-=args.p_price;revision++;
    return {error:null};
   }
   if(name==='baba_auction_board')return {data:{side:'auction',listings:[args.p_candidate]}};
   throw Error(name);
  }
 };
 const context={Deno:{serve:fn=>{route=fn},env:{get:()=> 'auction-test-only'}},createClient:()=>db,
  TextEncoder,TextDecoder,Request,Response,crypto,console,structuredClone};
 const {RPG}=vm.runInNewContext(runtime+`
 signingKey=async()=>null;
 verifiedMember=async token=>{if(token!=='valid')throw Error('GAME_SESSION_EXPIRED');return {id:'member-test',nickname:'항해자'}};
 randomFraction=()=>0;
 ({RPG})`,context);
 state=RPG.fresh();RPG.command(state,'create','sanji');state.crew.sanji.coins=600000;
 async function call(body,status=200){
  const response=await route(new Request('https://example.invalid/test',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({version:5,sessionToken:'valid',action:'market',...body})}));
  const result=await response.json();
  assert.equal(response.status,status,JSON.stringify(result).slice(0,160));
  return result;
 }
 return {call,calls};
}
test('deployed game contains exactly the tested auction rules',()=>{
 assert.ok(code.includes(source('rpg/auction-catalog.js').trim()));
 assert.ok(code.includes(source('rpg/model.js').trim()));
});
test('only an authenticated v5 player can open or bid and new listings cannot be supplied by players',async()=>{
 const {call,calls}=game();
 await call({op:'auctionList',sessionToken:'no'},401);
 await call({...valid,version:4,launchToken:'valid'},409);
 for(const extra of [{price:-1},{price:2.5},{price:'25000'},{price:0},{requestId:'x'},{listing:'x'},{price:2**53},{expectedHero:null}]){
  await call({...valid,...extra},400);
 }
 await call({op:'auctionPost'},400);
 assert.equal(calls.length,0);
 const resp=await call({op:'auctionList',p_member:'someone',item:'captainBoots',startPrice:1,p_candidate:{item:'item'}});
 const [[fn,args]]=calls;
 assert.equal(fn,'baba_auction_board');
 assert.equal(args.p_member,'member-test');
 assert.equal(args.p_candidate.item,'ancientrod0');
 assert.equal(resp.listings[0].startPrice,93750);
});
test('a revision conflict rereads the profile with the same request id and ignores caller-supplied state',async()=>{
 const {call,calls}=game();
 const result=await call({...valid,p_body:{coins:99},p_member:'other',state:{},p_nick:'other',revision:999});
 const attempts=calls.filter(([name])=>name==='baba_auction_bid').map(([,args])=>args);
 assert.equal(attempts.length,2);
 for(const [i,row] of attempts.entries()){
  assert.equal(row.p_price,valid.price);assert.equal(row.p_lot,lot);
  assert.equal(row.p_revision,i+2);assert.equal(row.p_request,requestId);assert.equal(row.p_expected,'sanji');
  assert.equal(row.p_body.crew.sanji.coins,600000);assert.equal(row.p_nick,'항해자');assert.equal(row.p_member,'member-test');
 }
 assert.equal(result.revision,4);assert.equal(result.rpg.crew.sanji.coins,100000);
 assert.equal(result.side,'auction');
});
