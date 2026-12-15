'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const source=readFileSync(join(__dirname,'../supabase/functions/baba-game-rpg/index.ts'),'utf8');
function section(from,to){
 const start=source.indexOf(from),end=source.indexOf(to,start);
 assert.ok(start>=0&&end>start,from);
 return source.slice(start,end);
}
// Run the bundled rules, catalog, authenticated member lookup and handler. No network client is loaded.
const {RPG,waters,dispatch}=runInNewContext([
 section('const RPG =','import { createClient }'),
 section('const profiles =','function randomFraction('),
 section('const uuid =','const encoder ='),
 'async function dispatch(input,db,verifiedMember,response){ const {action,version}=input,key={};',
 section('const member = version === 4','const url = Deno.env.get'),
 section("if(action==='adminEquipment'||action==='adminJournal'||action==='adminMarkJournal'){","if(action==='setCharacterLevel'){"),
 '}\n;({RPG,waters,dispatch})'
].join('\n'));

const target='member-51',hero='nami',location='descendantsSea',species=waters[location][9];
const requestId='33b2377a-f4d2-4411-a846-ff8d2e935659';
const admin='verified-admin';
const rod='lab_fusionRod_2222_54_127_45_37';
const actions=['adminEquipment','adminJournal','adminMarkJournal'];
const status={caught:[species,waters[location][4]],real:[species],registered:[waters[location][4]],master:false};
function makeProfile(){
 const state=RPG.fresh();
 RPG.command(state,'create',hero);
 const selected=RPG.current(state);
 selected.xp=RPG.xpForLevel(96);
 Object.assign(selected.bag,{[rod]:3,scholarJig:1,reelS1:1,a5:4,lab_guardianRing42:1,
   blackHoodie:1,blackCargoPants:1,tranium:7,forgeStone:9,secretScroll:2,rustRod:1,rustReel:3,unlistedSecret:2,rodS0:0});
 for(const id of [rod,'reelS1','scholarJig','blackHoodie','blackCargoPants'])RPG.command(state,'equip',id);
 for(const [slot,id] of ['a5','lab_guardianRing42','a5'].entries())RPG.command(state,'equip',id,slot);
 selected.condition={rod:33,reel:81};selected.labUpgrade=rod;
 selected.seen={[location+'/'+species]:true,[location+'/notInCatalog']:true,
   [location+'/'+waters[location][8]]:false,['fishing/'+waters[location][6]]:true};
 selected.count=123;
 RPG.command(state,'create','usopp');
 const stock=RPG.current(state);
 stock.xp=RPG.xpForLevel(95);
 stock.seen={[location+'/'+waters[location][7]]:true};
 RPG.command(state,'equip','a5',0);
 stock.wornStock[rod]=[16,64];
 stock.coins=928373;stock.bread={power:7};stock.fish=[{name:'private catch'}];
 return {state,privateData:'hidden profile'};
}

async function call(action,fields={},canResetQuota=true,dbError=null){
 const reads=[],rpcs=[],sessionReads=[];
 const profile=makeProfile();
 const db={
  from(table){
   assert.equal(table,'baba_rpg_profiles');
   return {select(columns){
    assert.equal(columns,'state');
    return {eq(column,value){
     assert.equal(column,'member_id');
     reads.push(value);
     return {maybeSingle:async()=>({data:value===target?structuredClone(profile):null,error:null})};
    }};
   }};
  },
  async rpc(name,args){
   rpcs.push({name,args:structuredClone(args)});
   if(name==='baba_admin_journal_status')return {data:{...structuredClone(status),internal:'private status'},error:null};
   if(name==='baba_admin_journal_mark'){
    const message=dbError||(args.p_target!==target?'MEMBER_NOT_FOUND':!profile.state.crew[args.p_hero]?'CHARACTER_NOT_FOUND':null);
    if(message)return {data:null,error:{message}};
    return {data:{added:1,seenAdded:0,internal:'private receipt'},error:null};
   }
   assert.fail('Unexpected RPC '+name);
  }
 };
 const verifiedMember=async(token,kind)=>{
  sessionReads.push([token,kind]);
  return {id:admin,canResetQuota};
 };
 const response=(body,code=200)=>({code,body:JSON.parse(JSON.stringify(body))});
 const input={action,target,hero,location,mode:'species',species,requestId,version:5,
  sessionToken:'session-token',launchToken:'launch-token',...fields};
 const result=await dispatch(input,db,verifiedMember,response);
 return {...result,reads,rpcs,sessionReads};
}

test('all administrator operations require a verified v5 administrator before any database call',async()=>{
 for(const action of [...actions,'resetAllQuota','adminTripSettings','adminTripTimes','adminTripAppointment','adminBossSettings','adminSetBoss']){
  for(const [version,allowed] of [[4,true],[5,false]]){
   const result=await call(action,{version,member:{id:admin,canResetQuota:true},canResetQuota:true},allowed);
   assert.deepEqual(result.sessionReads,version===4?[['launch-token','launch']]:[['session-token','session']]);
   assert.equal(result.code,403);
   assert.deepEqual(result.body,{error:'ADMIN_REQUIRED'});
   assert.deepEqual(result.reads,[]);assert.deepEqual(result.rpcs,[]);
  }
 }
});

test('all operations require explicit member and character, and journal scope is restricted to known waters',async()=>{
 for(const action of actions){
  const invalid=[{target:undefined},{target:' '},{target:42},{hero:undefined},{hero:'unknown'},{hero:'constructor'},{hero:[hero]}];
  if(action!=='adminEquipment')invalid.push({location:undefined},{location:'unknown'},{location:'constructor'},{location:[location]});
  for(const fields of invalid){
   const result=await call(action,fields);
   assert.equal(result.code,400,action+' '+JSON.stringify(fields));
   assert.deepEqual(result.reads,[]);assert.deepEqual(result.rpcs,[]);
  }
 }
});

test('missing member or character gives 404 without falling back to the active character',async()=>{
 for(const action of actions){
  for(const fields of [{target:'missing'},{hero:'zoro'}]){
   const result=await call(action,fields);
   assert.equal(result.code,404);
   assert.deepEqual(Object.keys(result.body),['error']);
   if(action==='adminMarkJournal'){
    assert.deepEqual(result.reads,[]);
    assert.deepEqual(result.rpcs.map(call=>call.name),['baba_admin_journal_mark']);
   }else{
    assert.deepEqual(result.reads,[fields.target||target]);
    assert.deepEqual(result.rpcs,[]);
   }
  }
 }
});

test('a non-active hero shows their own loadout plus all registered shared bag items, with duplicate slots and wear intact',async()=>{
 const result=await call('adminEquipment',{location:undefined});
 assert.equal(result.code,200);
 assert.deepEqual(result.reads,[target]);assert.deepEqual(result.rpcs,[]);
 const {inventory,...loadout}=result.body;
 assert.deepEqual(loadout,{ok:true,hero,equipped:{
  rod,reel:'reelS1',jig:'scholarJig',shirt:'blackHoodie',pants:'blackCargoPants',
  slots:['a5','lab_guardianRing42','a5',null],condition:{rod:33,reel:81},labUpgrade:rod
 }});
 const expected=[
  ...Object.entries({tranium:7,forgeStone:9,secretScroll:2,rustRod:1,rustReel:3}).map(([id,qty])=>({id,qty,wearers:[],wear:[]})),
  {id:rod,qty:3,wearers:[hero],wear:[16,64]},
  {id:'a5',qty:4,wearers:[hero,hero,'usopp'],wear:[]},
  {id:'j0',qty:2,wearers:['usopp'],wear:[]},
  ...['reelS1','scholarJig','blackHoodie','blackCargoPants','lab_guardianRing42'].map(id=>({id,qty:1,wearers:[hero],wear:[]}))
 ];
 const byId=(a,b)=>a.id.localeCompare(b.id);
 assert.deepEqual(inventory.sort(byId),expected.sort(byId));
 const active=await call('adminEquipment',{hero:'usopp'});
 assert.deepEqual(active.body.equipped,{
  rod:null,reel:null,jig:'j0',shirt:null,pants:null,slots:['a5',null,null,null],condition:{rod:100,reel:100},labUpgrade:null
 });
 assert.deepEqual(active.body.inventory.sort(byId),expected);
});

test('journal combines member results with just the selected character’s real seen flags in the chosen catalog',async()=>{
 const result=await call('adminJournal');
 assert.equal(result.code,200);
 assert.deepEqual(result.reads,[target]);
 assert.deepEqual(result.rpcs,[{name:'baba_admin_journal_status',args:{p_target:target,p_location:location}}]);
 assert.deepEqual(result.body,{ok:true,hero,location,seen:[species],count:123,...status});
 const other=await call('adminJournal',{hero:'usopp'});
 assert.deepEqual(other.body,{ok:true,hero:'usopp',location,seen:[waters[location][7]],count:0,...status});
});

test('registration rejects incomplete, mismatched and ambiguous scopes before invoking the write transaction',async()=>{
 for(const fields of [
  {requestId:undefined},{requestId:'bad-id'},{requestId:[requestId]},
  {mode:undefined},{mode:'all'},{mode:'point',species:undefined},{mode:'point',species},
  {mode:'species',species:null},{species:undefined},{species:''},{species:[species]},
  {species:waters.fishing[0]},{location:'fishing',species}
 ]){
  const result=await call('adminMarkJournal',fields);
  assert.equal(result.code,400,JSON.stringify(fields));
  assert.deepEqual(result.reads,[]);assert.deepEqual(result.rpcs,[]);
 }
});

test('point and single-species registration each submit one atomic RPC with the verified administrator and exact request ID',async()=>{
 for(const [mode,chosen] of [['point',null],['species',species]]){
  const result=await call('adminMarkJournal',{
   mode,species:chosen,admin:'spoofed',memberId:'spoofed',p_admin:'spoofed',member:{id:'spoofed'}
  });
  assert.equal(result.code,200);
  assert.deepEqual(result.sessionReads,[['session-token','session']]);
  assert.deepEqual(result.reads,[]);
  assert.deepEqual(result.rpcs,[{name:'baba_admin_journal_mark',args:{
   p_admin:admin,p_target:target,p_hero:hero,p_location:location,p_species:chosen,p_request:requestId
  }}]);
  assert.deepEqual(result.body,{ok:true,added:1,seenAdded:0});
 }
});

test('registration reports request conflicts and invalid database scopes without leaking the receipt or retrying',async()=>{
 for(const error of ['REQUEST_CONFLICT','INVALID_REQUEST','INVALID_LOCATION','INVALID_SPECIES']){
  const result=await call('adminMarkJournal',{},true,error);
  assert.equal(result.code,error==='REQUEST_CONFLICT'?409:400);
  assert.deepEqual(Object.keys(result.body),['error']);
  assert.equal(result.rpcs.length,1);
  assert.deepEqual(result.reads,[]);
 }
});
