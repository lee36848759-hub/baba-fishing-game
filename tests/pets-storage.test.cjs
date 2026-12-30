'use strict';
// Run the Edge handler with disposable profiles, simulated RPCs and no network.
const fs=require('node:fs'), vm=require('node:vm'), crypto=require('node:crypto');
const {stripTypeScriptTypes}=require('node:module');
const assert=require('node:assert/strict'),test=require('node:test');
const read=path=>fs.readFileSync(__dirname+'/../'+path,'utf8');
let source=read('supabase/functions/baba-game-rpg/index.ts');
const model=read('rpg/model.js');
assert.ok(source.includes(model.trim()),'Edge bundle needs synchronization with rpg/model.js');
const code=stripTypeScriptTypes(source.replace(/^import .*$/m,''));
const uuid=()=>crypto.randomUUID(),copy=v=>JSON.parse(JSON.stringify(v));
const all=['kkoko','pair','geumju','tan','bbaggu','daol','kkul','bokgil'];
const expected=ids=>Object.fromEntries(ids.map(k=>[k,20]));
const hero='sanji', alt='nami';
const member={id:'pet-fixture',nickname:'Test',canResetQuota:false};
function fixture({coins=1000000,level=1,bread=0,pets,gear,draw=.5}={}){
 let record, revision=1, commits=0, count=0, conflicts=0, deny=null, api, RPG, DarkTrial;
 const receipts=new Map(), writeCalls=[];
 const db={
  from(table){
   const filters={};
   return {
    count:0, select(){return this},gte(){return this},lt(){return this},eq(k,v){filters[k]=v;return this},
    neq(key,value){
     // The stamina query excludes casts paid for with Kuwa jigs.
     assert.deepEqual([table,key,value],['baba_game_plays_v3','location','kuwaIsland']);
     return this;
    },
    maybeSingle(){
     assert.equal(filters.member_id,member.id);
     if(table==='baba_rpg_receipts')return {data:receipts.get(filters.action+'/'+filters.request_id)||null};
     if(table==='baba_admin_boss_encounters'||table==='baba_masters')return {data:null};
     throw Error('Unexpected mock table '+table);
    },
   };
  },
  async rpc(name,args){
   if(name==='baba_trip_window_start')return {data:new Date(Date.parse(args.p_at)-3600000).toISOString()};
   if(name==='baba_rpg_read'){
    assert.equal(args.m,member.id);
    return {data:{revision,state:JSON.parse(record)}};
   }
   if(name==='baba_rpg_member_quota')return {data:{remaining:Math.max(0,20-count)}};
   const a=copy(args); assert.equal(a.m,member.id);
   const action={baba_rpg_start_with_boss:'start',baba_rpg_commit:a.op,baba_poseidon_land:'saveCatch',baba_dark_finish:'darkFinish'}[name];
   assert.ok(action,'Unexpected mock RPC '+name);
   const key=action+'/'+a.id;
   writeCalls.push({action,id:a.id,revision:a.rev});
   if(receipts.has(key))return {data:copy(receipts.get(key).result)};
   if(deny)return {error:{message:deny}};
   if(conflicts>0){
    --conflicts;
    // A successful other action touched a different field. Retries must preserve this.
    const state=JSON.parse(record);state.pendingCoins=(state.pendingCoins||0)+13;
    record=JSON.stringify(state); revision++;
   }
   if(a.rev!==revision)return {error:{message:'RPG_CONFLICT'}};
   if(action==='start')count++;
   const result=(action==='rpg'&&!a.payload.crafted)?{}:a.payload;
   record=JSON.stringify(a.body);revision++;commits++;
   receipts.set(key,{result:copy(result)});
   return {data:copy(result)};
  }
 };
 function reload(){
  const context={
   Deno:{serve:f=>{api=f},env:{get:()=> 'no-network'}},createClient:()=>db,
   member,draw,crypto:crypto.webcrypto,TextEncoder,TextDecoder,structuredClone,Request,Response,console
  };
  ({RPG,DarkTrial}=vm.runInNewContext(code+`
    signingKey=async()=>null;
    verifiedMember=async token=>{if(token!=='ok')throw Error('GAME_SESSION_EXPIRED');return member};
    randomFraction=()=>draw;
    ({RPG,DarkTrial})`,context));
 }
 reload();
 let state=RPG.fresh();RPG.command(state,'create',hero);
 const c=RPG.current(state);c.coins=coins;c.xp=RPG.xpForLevel(level);
 if(gear)Object.assign(c,gear);
 if(bread)c.bread={plain:bread};
 if(pets)c.pets=pets;
 record=JSON.stringify(state);
 const profile=()=>JSON.parse(record);
 async function call(action,extra={},status=200){
  const payload={action,version:5,xpCurveVersion:RPG.xpCurveVersion,sessionToken:'ok',expectedHero:profile().active,...extra};
  const resp=await api(new Request('https://offline.invalid',{method:'POST',body:JSON.stringify(payload)}));
  const body=await resp.json();
  assert.equal(resp.status,status,action+' '+(extra.op||'')+' '+(extra.id||'')+' '+JSON.stringify(body).slice(0,255));
  return body;
 }
 const command=(op,id,slot=1,extra={},status=200)=>call('rpg',{requestId:uuid(),op,id,slot,...extra},status);
 const start=(extra={},status=200)=>call('start',{playId:uuid(),location:'fishing',...extra},status);
 const status=()=>call('status');
 const info=result=>{
  const who=RPG.current(result?.rpg||profile());
  const {active,owned,food}=RPG.petState(who);
  return {active:active??null,owned:copy(owned),food,coins:who.coins};
 };
 const recheck=async()=>{
  reload();const s=await status();
  assert.deepEqual(info(s), info(), 'fresh session and saved profile diverged');
  return info(s);
 };
 return {get RPG(){return RPG},get DarkTrial(){return DarkTrial},get commits(){return commits},get rev(){return revision},writeCalls,call,start,status,command,info,reload,recheck,profile,
  conflict:n=>{conflicts=n},deny:reason=>{deny=reason}};
}
const progress=(f,id,state=f.profile())=>f.RPG.petProgress(f.RPG.current(state),id);
test('last charge credits both hooks and book XP to the original pet once across switches and retries',async()=>{
 const gear={jig:'lureJig',book:4,slots:['a6',null,null,null]};
 const f=fixture({level:105,draw:.08,gear,pets:{active:'pair',owned:{pair:1,bokgil:20},food:0}});
 const playId=uuid(),before=f.profile().crew[hero].xp;
 const {catch:ticket}=await f.start({playId});
 assert.equal(ticket.doubleHit,true);
 for(const fish of [ticket,ticket.secondFish])assert.deepEqual([fish.pet,fish.petLevel],['pair',1]);
 assert.equal(f.info().owned.pair,0);
 assert.equal(progress(f,'pair').xp,0);
 await f.command('create',alt);
 await f.command('equipPet','bokgil');
 const commits=f.commits;
 f.conflict(1);
 await f.call('saveCatch',{playId,pet:'bokgil',xp:9999,petLevel:200});
 f.reload();
 await f.call('saveCatch',{playId});
 assert.equal(f.commits,commits+1);
 const {rpg}=await f.status();
 assert.equal(rpg.crew[hero].xp-before,3,'two normal fish plus a fifth-catch book reward');
 assert.equal(rpg.crew[alt].xp,0);
 assert.equal(progress(f,'pair',rpg).xp,3);
 assert.equal(progress(f,'bokgil',rpg).xp,0);
 await f.command('select',hero);
 assert.equal(progress(f,'pair').xp,3);
 assert.deepEqual(f.info().owned,{pair:0,bokgil:20});
});
test('feeding after launch only enables XP for the next cast',async()=>{
 const f=fixture({pets:{active:'tan',owned:{tan:0},food:0}});
 const sleeping=await f.start();
 assert.equal(sleeping.catch.pet,null);
 await f.command('buyPetFood','petFood',1);
 await f.call('saveCatch',{playId:sleeping.playId});
 assert.equal(progress(f,'tan').xp,0);
 const fed=await f.start();
 assert.equal(fed.catch.pet,'tan');
 assert.equal(f.info().food,0);assert.equal(f.info().owned.tan,4);
 await f.call('saveCatch',{playId:fed.playId});
 assert.equal(progress(f,'tan').xp,f.RPG.catchXp(fed.catch));
 assert.equal(progress(f,'tan').level,2);
});
test('Poseidon awards XP per landed stage while preserving one charge and the opening buff',async()=>{
 const gear={rod:'deepSeaRod',reel:'rainbowReel'};
 const f=fixture({level:105,gear,pets:{active:'daol',owned:{daol:2},food:0}});
 const before=f.profile().crew[hero].xp;
 let {playId,catch:ticket}=await f.start({location:'poseidonSea'});
 for(let stage=1;stage<=3;stage++){
  assert.deepEqual([ticket.stage,ticket.pet,ticket.petLevel],[stage,'daol',1]);
  const landed=await f.call('saveCatch',{playId});
  const retry=await f.call('saveCatch',{playId});
  assert.equal(retry.nextPlayId,landed.nextPlayId);
  const delta=f.profile().crew[hero].xp-before;
  assert.equal(delta,stage*2);assert.equal(progress(f,'daol').xp,delta);
  assert.equal(f.info().owned.daol,1);
  playId=landed.nextPlayId;ticket=landed.nextFight;
 }
 const pet=progress(f,'daol');
 assert.ok(pet.level>1);
 assert.equal(pet.bonus,(1+4*(pet.level-1)/199)/100);
 assert.equal((await f.start()).catch.petLevel,pet.level);
});
test('Dark Sea pays the timed XP reward once on success, never on abandonment, even at the pet level cap',async()=>{
 const cap=fixture().RPG.xpForLevel(200);
 const gear={rod:'deepSeaRod',reel:'rainbowReel',stats:[40,55,0,9]};
 const f=fixture({level:105,gear,pets:{active:'kkul',owned:{kkul:2},food:0,xp:{kkul:cap-1}}});
 const T=f.DarkTrial,options={location:'darkSea',darkRules:T.rules},before=f.profile().crew[hero].xp;
 const abandoned=await f.start(options);
 await f.call('darkFinish',{playId:abandoned.playId,abandoned:true,trace:[],endTick:0});
 assert.equal(progress(f,'kkul').xp,cap-1);
 const {playId,catch:ticket}=await f.start(options);
 const g=T.create(ticket.dark),trace=[];
 assert.equal(g.config.angler.tripPetLevel,199);
 while(g.t<T.ticks){
  let bits=['warning','rush'].includes(T.stage(g))?2:1;
  if(!g.wait&&g.charge>=ticket.dark.cooldown)bits|=4;
  if(bits!==g.mode)trace.push([g.t,bits]);
  T.step(g,bits);
 }
 assert.ok(g.caught.length>=T.target);
 const expected=Math.max(...g.caught.map(f.RPG.catchXp));
 await f.command('unequipPet','kkul');
 for(let i=0;i<2;i++){
  const result=await f.call('darkFinish',{playId,trace,abandoned:false});
  assert.equal(result.completed,true);assert.equal(result.xp,expected);
 }
 assert.equal(f.profile().crew[hero].xp-before,expected);
 const pet=progress(f,'kkul');
 assert.deepEqual([pet.xp,pet.level,pet.maxed,pet.bonus],[cap-1+expected,200,true,.05]);
});
test('old profile and bad purchases: permissions, malformed quantities, account funds, stale hero, unowned pet',async()=>{
 const f=fixture({coins:99999});
 const before=f.profile();
 assert.equal((await f.status()).rpg.active,hero);
 assert.equal(typeof f.RPG.petState,'function','awaiting integrated pet model');
 assert.deepEqual(f.info(),{owned:{},active:null,food:0,coins:99999});
 await f.command('buyPet','kkoko',1,{sessionToken:'invalid'},401);
 await f.command('buyPet','kkoko',1,{requestId:'invalid'},400);
 await f.command('buyPet','kkoko',1,{expectedHero:alt},409);
 await f.command('buyPet','kkoko',1,{price:0,coins:9999999,state:{crew:{sanji:{coins:9999999}}}},400);
 await f.command('equipPet','kkoko',1,{},400);
 await f.command('buyPetFood','petFood',100000,{},400);
 for(const amount of [0,-3,3.5,'4',null,2**53,{},[]])await f.command('buyPetFood','petFood',amount,{},400);
 for(const key of ['unknown','constructor','__proto__',null,['kkoko']])await f.command('buyPet',key,1,{},400);
 assert.equal(f.commits,0);assert.deepEqual(f.profile(),before);
 await f.command('buyPetFood','petFood',1666);
 assert.deepEqual(await f.recheck(),{owned:{},active:null,food:1666,coins:39});
 await f.command('buyPetFood','petFood',1,{},400);
 assert.equal(f.commits,1);
});
test('all 8 companions and shared food survive storage, session restarts, hero and gear-preset changes',async()=>{
 const f=fixture();
 assert.equal(f.RPG.petPrice,100000);assert.equal(f.RPG.petFoodPrice,60);
 assert.equal(f.RPG.breads.plain[1]*2,f.RPG.petFoodPrice);
 assert.deepEqual(Object.keys(f.RPG.pets).sort(),[...all].sort());
 const receipt=uuid();
 const food=await f.command('buyPetFood','petFood',15,{requestId:receipt,price:1});
 assert.equal(f.info(food).coins,999100);assert.equal(f.info(food).food,15);
 for(const [i,id] of all.entries()){
  const requestId=uuid(),result=await f.command('buyPet',id,1,{requestId,price:1});
  const expectedCoins=999100-(i+1)*100000;
  const stock=expected(all.slice(0,i+1));
  const fresh=await f.recheck();
  assert.deepEqual(fresh.owned,stock);assert.equal(fresh.food,15);
  assert.equal(fresh.active,all[i-1]??null,'purchase must not replace the equipped pet');
  assert.equal(fresh.coins,expectedCoins);assert.deepEqual(f.info(result),fresh);
  const done=f.commits;await f.command('buyPet',id,1,{requestId});
  assert.equal(f.commits,done);assert.deepEqual(f.info(),fresh);
  await f.command('buyPet',id,1,{},400);
  assert.equal(f.commits,done);assert.deepEqual(f.info(),fresh);
  if(fresh.active!==id)await f.command('equipPet',id);
  assert.deepEqual(await f.recheck(),{active:id,owned:stock,food:15,coins:expectedCoins});
  if(i===2){
   await f.command('create',alt);
   assert.equal(f.profile().active,alt);
   assert.deepEqual(await f.recheck(),{active:id,owned:stock,food:15,coins:expectedCoins});
   await f.command('buyPet','tan',1,{expectedHero:hero},409);
   await f.command('buyPetFood','petFood',15,{expectedHero:hero,requestId:receipt});
   assert.deepEqual(f.info(),{active:id,owned:stock,food:15,coins:expectedCoins});
  }
 }
 const full={active:'bokgil',owned:expected(all),food:15,coins:199100};
 assert.deepEqual(await f.recheck(),full);
 for(const next of [hero,alt,hero]){
  await f.command('select',next);assert.equal(f.profile().active,next);
  assert.deepEqual(await f.recheck(),full);
  for(const slot of [2,1]){
   await f.command('switchPreset',next,slot);
   assert.deepEqual(await f.recheck(),full);
  }
 }
 for(const id of all){
  await f.command('equipPet',id);
  assert.deepEqual(await f.recheck(),{...full,active:id});
 }
 await f.command('unequipPet','bokgil');
 assert.deepEqual(await f.recheck(),{...full,active:null});
 assert.equal(f.RPG.readyPet(f.RPG.current(f.profile()))??null,null);
});
test('optimistic conflict/retry, concurrent purchases and exactly-once receipt for food',async()=>{
 const f=fixture();
 f.conflict(1);
 const petReq=uuid();
 await f.command('buyPet','tan',1,{requestId:petReq});
 assert.deepEqual(f.writeCalls.map(o=>[o.revision,o.id]),[[1,petReq],[2,petReq]]);
 assert.equal(f.info().coins,900013);assert.equal(f.commits,1);
 const requestId=uuid();
 await Promise.all([f.command('buyPetFood','petFood',10,{requestId}),f.command('buyPetFood','petFood',10,{requestId})]);
 assert.equal(f.commits,2);assert.equal(f.info().food,10);assert.equal(f.info().coins,899413);
 await Promise.all([f.command('buyPet','daol'),f.command('buyPet','kkul')]);
 assert.equal(f.commits,4);
 const snapshot=await f.recheck();
 assert.deepEqual(snapshot.owned,expected(['tan','daol','kkul']));
 assert.equal(snapshot.coins,699413);assert.equal(snapshot.food,10);
 f.conflict(3);
 const id=uuid();
 await f.command('buyPet','geumju',1,{requestId:id},409);
 assert.equal(f.commits,4);
 assert.equal(f.info(await f.status()).coins,699452);
 await f.command('buyPet','geumju',1,{requestId:id});
 assert.equal(f.commits,5);
 const after=await f.recheck();
 assert.equal(after.coins,599452);assert.equal(after.food,10);
 assert.deepEqual(after.owned,expected(['tan','daol','kkul','geumju']));
});
test('start and save retries, depletion, last-charge effect, sleep, auto-feed, and only the equipped companion spends energy',async()=>{
 const f=fixture({bread:3});
 await f.command('buyPet','pair');await f.command('buyPet','bbaggu');
 if(f.info().active!=='pair')await f.command('equipPet','pair');
 const initial=await f.recheck();
 f.deny('DAILY_LIMIT_REACHED');
 await f.start({},409);f.deny(null);
 await f.start({location:'nope'},400);
 assert.deepEqual(await f.recheck(),initial);
 const playId=uuid();
 f.conflict(1);
 const launch=await f.start({playId});
 assert.equal(launch.catch.pet,'pair');assert.equal(f.info().owned.pair,19);
 const after=f.info(), done=f.commits;
 const retry=await f.start({playId});assert.deepEqual(launch.catch,retry.catch);
 assert.deepEqual(f.info(),after);assert.equal(f.commits,done);
 await f.call('saveCatch',{playId});await f.call('saveCatch',{playId});
 assert.deepEqual(await f.recheck(),after);assert.equal(f.commits,done+1);
 for(let i=2;i<=20;i++){
  const result=await f.start();
  assert.equal(result.catch.pet,'pair','last usable stamina also grants the bonus');
  assert.deepEqual(f.info().owned,{pair:20-i,bbaggu:20});
 }
 assert.equal(f.RPG.readyPet(f.RPG.current(f.profile()))??null,null);
 assert.equal((await f.start()).catch.pet??null,null);
 assert.equal(f.info().active,'pair');assert.equal(f.info().owned.pair,0);
 await f.command('buyPetFood','petFood',2);
 assert.equal(f.RPG.readyPet(f.RPG.current(f.profile())),'pair');
 const foodCast=uuid();
 const fed=await f.start({playId:foodCast});
 assert.equal(fed.catch.pet,'pair');await f.start({playId:foodCast});
 assert.equal(f.info().food,1);assert.equal(f.info().owned.pair,4);
 await f.command('equipPet','bbaggu');
 assert.equal((await f.start()).catch.pet,'bbaggu');
 assert.deepEqual(f.info().owned,{pair:4,bbaggu:19});assert.equal(f.info().food,1);
 await f.command('unequipPet','bbaggu');
 const unequipped=f.info();
 assert.equal((await f.start()).catch.pet??null,null);
 assert.deepEqual(await f.recheck(),unequipped);
 assert.equal(f.RPG.current(f.profile()).bread.plain,2,'player bread and pet food are separate');
});
for(const location of ['fishing','darkSea']){
 test('복길이 raises the MAX cap on the final charge and replay, sleeps until fed on '+location,async()=>{
  const f=fixture({level:105,draw:location==='darkSea'?1/2**32:.5,pets:{active:'bokgil',owned:{...expected(all),bokgil:1},food:0}});
  function checkMax(expectedCap,fish){
   const {cap,chance}=f.RPG.powerHookMax(f.RPG.current(f.profile()),fish);
   assert.equal(cap,expectedCap);
   assert.equal(chance,1/16);
  }
  checkMax(.41);
  const options={location,darkRules:f.DarkTrial.rules,playId:uuid()};
  const {catch:ticket}=await f.start(options);
  assert.equal(ticket.pet,'bokgil');
  checkMax(.41,ticket);
  const saved=await f.recheck();
  assert.deepEqual(saved.owned,{...expected(all),bokgil:0});
  checkMax(.40);
  const asleep=(await f.start({...options,playId:uuid()})).catch;
  assert.equal(asleep.pet,null);
  checkMax(.40,asleep);
  await f.command('buyPetFood','petFood',1);
  checkMax(.41);
  checkMax(.40,asleep); // Feeding cannot upgrade an earlier cast.
  const fed=(await f.start({...options,playId:uuid()})).catch;
  assert.equal(fed.pet,'bokgil');
  checkMax(.41,fed);
  assert.equal(f.info().owned.bokgil,4);
  await f.command('unequipPet','bokgil');
  f.reload();
  const replay=(await f.start(options)).catch;
  assert.deepEqual(replay,ticket);
  checkMax(.40);
  checkMax(.41,replay);
  if(location==='darkSea'){
   for(const [fish,maximum] of [[replay,.41],[asleep,.40],[fed,.41]]){
    const g=f.DarkTrial.create(fish.dark);
    assert.equal(g.config.maxChance,1/16);
    assert.equal(f.RPG.powerHookMax(g.config.angler).cap,maximum);
   }
  }
  assert.deepEqual((await f.recheck()).owned,{...expected(all),bokgil:4});
 });
}
test('one companion charge for a three-stage boss chain, replay and subsequent hero switch',async()=>{
 const f=fixture({level:105});
 await f.command('buyPet','daol');
 if(f.info().active!=='daol')await f.command('equipPet','daol');
 const playId=uuid();
 await f.start({location:'poseidonSea',playId});
 await f.start({location:'poseidonSea',playId});
 const first=f.profile().trips[playId];
 assert.deepEqual([first.pet,first.nextFight.pet,first.nextFight.nextFight.pet],Array(3).fill('daol'));
 assert.equal(f.info().owned.daol,19);
 await f.command('create',alt);
 assert.deepEqual((await f.recheck()).owned,{daol:19});
 await f.command('select',hero);
 assert.deepEqual((await f.recheck()).owned,{daol:19});
});
test('ordinary starts freeze each companion, stale unequip is rejected and repeated starts keep the original pet',async()=>{
 const f=fixture({level:105});
 for(const id of all){
  await f.command('buyPet',id);
  await f.command('equipPet',id);
  const active=f.RPG.current(f.profile()),bare={...active,pets:null};
  assert.equal(f.RPG.bossChance(active,'fishing'),f.RPG.bossChance(bare,'fishing'));
  assert.deepEqual(f.RPG.encounterBonuses(active),f.RPG.encounterBonuses(bare));
  const playId=uuid();
  const got=await f.start({playId});
  assert.equal(got.catch.pet,id);
  assert.equal(f.profile().trips[playId].pet,id);
  await f.command('unequipPet',id);
  await f.command('unequipPet',id,1,{},400);
  f.reload();
  assert.equal((await f.start({playId})).catch.pet,id);
  const saved=f.profile().trips[playId],c=f.RPG.current(f.profile());
  const neutral={...saved,pet:null};
  const stats=f.RPG.fightStats(c,saved),base=f.RPG.fightStats(c,neutral);
  assert.equal(stats.reel,base.reel);
  assert.equal(stats.line,base.line);
  assert.equal(f.RPG.stats(c,saved).maxHealth,f.RPG.stats(c,neutral).maxHealth);
  assert.equal(f.RPG.healthEquipment(c,saved).heal10,0);
  assert.equal(f.RPG.powerHookMax(c,saved).chance,1/16);
  assert.equal(f.RPG.powerHookMax(c,saved).cap,.41);
  assert.equal(f.RPG.powerHookMax(c,neutral).cap,.40);
 }
 assert.deepEqual((await f.recheck()).owned,Object.fromEntries(all.map(id=>[id,19])));
});
test('last-charge Dark Sea tickets freeze the capped MAX chance even after the pet sleeps',async()=>{
 const gear={rod:'forge7_deepSeaRod',reel:'forge7_rainbowReel',jig:'fullMoonJig',
  shirt:'captainJacket',hat:'captainHat',boots:'captainBoots',slots:Array(4).fill('forge7_bladeNecklace')};
 const f=fixture({level:105,gear,pets:{active:'bokgil',owned:{bokgil:1},food:0}});
 const options={location:'darkSea',darkRules:f.DarkTrial.rules,playId:uuid()};
 const ticket=(await f.start(options)).catch;
 assert.equal(ticket.dark.maxChance,.41);
 assert.equal(f.info().owned.bokgil,0);
 const next=(await f.start({...options,playId:uuid()})).catch;
 assert.equal(next.dark.maxChance,.40);
 f.reload();
 const replay=(await f.start(options)).catch;
 assert.deepEqual(replay,ticket);
 const {angler}=f.DarkTrial.create(replay.dark).config;
 assert.equal(f.RPG.powerHookMax(angler).chance,.41);
 // On a Mega the same loadout falls short of the cap, so only the ceiling moves.
 const mega=f.RPG.powerHookMax(angler,{mega:true});
 const asleep=f.RPG.powerHookMax(next.dark.angler,{mega:true});
 assert.equal(mega.cap,.31);
 assert.equal(asleep.cap,.30);
 assert.ok(mega.chance>0&&mega.chance<asleep.cap);
 assert.equal(mega.chance,asleep.chance);
});
test('timed Dark Sea replay keeps cast companion with the account free to equip a different one',async()=>{
 const f=fixture({level:105});
 const cast=async()=>{
  const playId=uuid();
  const started=await f.start({location:'darkSea',darkRules:f.DarkTrial.rules,playId});
  const again=await f.start({location:'darkSea',darkRules:f.DarkTrial.rules,playId});
  assert.deepEqual(started.catch,again.catch);
  return playId;
 };
 const old=await cast(), base=f.DarkTrial.create(f.profile().trips[old].dark);
 for(const id of all){
  await f.command('buyPet',id);
  await f.command('equipPet',id);
  const key=await cast();
  await f.command('unequipPet',id);
  const fresh=await f.recheck();
  assert.equal(fresh.owned[id],19);
  const ticket=f.profile().trips[key],g=f.DarkTrial.create(ticket.dark);
  assert.equal(g.config.angler.tripPet,id);
  assert.equal(g.config.maxChance,base.config.maxChance);
  assert.equal(f.RPG.powerHookMax(base.config.angler).cap,.40);
  assert.equal(f.RPG.powerHookMax(g.config.angler).cap,.41);
  assert.equal(f.RPG.powerHookMax(g.config.angler).chance,g.config.maxChance);
  assert.equal(g.speed,base.speed);
  assert.equal(g.fight.line,base.fight.line);
  assert.equal(g.maxHealth,base.maxHealth);
  assert.equal(g.kit.heal10,base.kit.heal10);
  assert.equal(g.config.find,base.config.find);
  assert.equal(g.config.largeChance,base.config.largeChance);
 }
});
