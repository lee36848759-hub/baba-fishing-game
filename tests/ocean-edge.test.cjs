'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {runInNewContext,Script}=require('node:vm');
const {join}=require('node:path');
const read=file=>require('node:fs').readFileSync(join(__dirname,'..',file),'utf8');
const edge=read('supabase/functions/baba-game-rpg/index.ts');
const rules=edge.slice(0,edge.indexOf('import { createClient }'))+
 edge.slice(edge.indexOf('const profiles ='),edge.indexOf('const resetTime='));
const handler=edge.slice(edge.indexOf("if(action==='oceanRank')"),edge.indexOf("if(action==='journal')"));
const day='2026-12-20';
const {RPG,DarkTrial,T,execute,selectableBosses}=runInNewContext(rules+`
 const member={id:'fixture',nickname:'fixture'},response=data=>data,uuid=/^[0-9a-f-]{36}$/;
 async function execute(db,input,randomFraction){
  const action=input.action;
  ${handler}
 }
 ;({RPG,DarkTrial,T:OceanTrial,execute,selectableBosses})
`,{day,crypto:globalThis.crypto});

function fixture(level=140,draw=.375,gear={},smithHammerMisses=0){
 let state=RPG.fresh(),revision=0;
 RPG.command(state,'create','nami');
 const player=RPG.current(state);
 Object.assign(player,{xp:RPG.xpForLevel(level),stats:[52,58,0,29],rod:'deepSeaRod',reel:'rainbowReel',jig:'scholarJig',...gear});
 state.staminaDay=day;state.stamina=1;
 if(smithHammerMisses)state.smithHammerMisses=smithHammerMisses;
 const id=crypto.randomUUID(),receipts=new Map(),commits=[];
 const db={
  from(table){
   const where={};
   return {select(){return this},eq(k,v){where[k]=v;return this},maybeSingle(){
    const result=table==='baba_rpg_receipts'&&receipts.get(where.action+where.request_id);
    return {data:result?{result}:null};
   }};
  },
  rpc(name,args){
   if(name==='baba_trip_window_start')return {data:new Date(Date.parse(args.p_at)-3600000).toISOString()};
   if(name==='baba_rpg_read')return {data:{state:structuredClone(state),revision}};
   if(name==='baba_ocean_rank'){
    assert.equal(args.p_member,'fixture');
    return {data:{month:'2026-12',best:125.98,rank:8,rows:[]}};
   }
   const action={baba_rpg_start_with_boss:'start',baba_ocean_finish:'oceanFinish',baba_rpg_commit:args.op}[name];
   if(name==='baba_rpg_commit')assert.ok(['saveCatch','rpg'].includes(args.op));
   assert.ok(action,name);assert.equal(args.m,'fixture');
   if(action!=='rpg')assert.equal(args.id,id);
   assert.equal(args.rev,revision++);
   state=structuredClone(args.body);
   const data=structuredClone(args.payload);
   if(action==='oceanFinish')data.best=Math.max(125.98,data.totalWeight);
   receipts.set(action+args.id,data);commits.push({name,...structuredClone(args)});
   return {data};
  }
 };
 const call=(action,extra={})=>execute(db,{action,playId:id,location:'oceanLight',expectedHero:'nami',
  xpCurveVersion:RPG.xpCurveVersion,darkRules:extra.location==='darkSea'?DarkTrial.rules:T.rules,...extra},()=>draw);
 return {call,commits};
}
test('the same Ocean rules ship to browser, solo replay and the contest inventory',()=>{
 const page=read('index.html'),contest=read('supabase/functions/baba-contest/rules.generated.ts');
 for(const name of ['model','dark/engine','ocean/species','ocean/trial']){
  const contents=read('rpg/'+name+'.js').trim();
  assert.ok(edge.includes(contents)&&contest.includes(contents),name);
 }
 assert.equal(selectableBosses.oceanLight,undefined);
 assert.match(page,/value="oceanLight">대양을 가르는 빛 ★+ · Lv\.140/);
 assert.ok(page.includes("darkPoint.open('oceanLight')"));
 assert.match(page,/낚시도서 착용 시 성공 1회당 2마리만 누적/);
 assert.match(read('rpg/gate/logbook.js'),/90초간 도전.*출조 성공 시 2마리만 누적/);
 for(const block of page.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(block[1].trim())new Script(block[1]);
});
test('rank reads and rejected starts for an outdated client or Lv139 never take a ticket',async()=>{
 const low=fixture(139);
 assert.match((await low.call('start')).error,/140/);
 assert.equal((await low.call('oceanRank')).rank,8);
 assert.equal(low.commits.length,0);
 const high=fixture();
 assert.match((await high.call('start',{darkRules:0})).error,/새로고침/);
 assert.equal(high.commits.length,0);
});

test('Santa coins use both worn pieces at cast time and settle once even if clothing changes',async()=>{
 const location='fishing',shirt='santaShirt',pants='santaPants';
 for(const pieces of [[],[shirt],[pants],[shirt,pants]]){
  const {call,commits}=fixture(1,.375,{rod:null,reel:null,jig:'j0',stats:[0,0,0,0],
   bag:{j0:1,[shirt]:1,[pants]:1}});
  const dress=(op,id)=>call('rpg',{op,id,requestId:crypto.randomUUID()});
  for(const id of pieces)assert.ok((await dress('equip',id)).ok);
  const first=await call('start',{location,shirt,pants});
  const c=RPG.current(first.rpg),fish=first.catch;
  assert.equal(RPG.rodLimit(c),RPG.rodLimit({...c,shirt:null,pants:null}));
  assert.equal(c.coins,0);
  const expected=pieces.length===2?Math.floor(RPG.fishPrice(fish)/5):0;
  assert.equal(fish.coinBonus,expected);
  if(pieces.length===2)assert.ok((await dress('unequip',shirt)).ok);
  else for(const id of [shirt,pants])if(!pieces.includes(id))assert.ok((await dress('equip',id)).ok);
  for(let i=0;i<2;i++){
   const result=await call('saveCatch',{location,coinBonus:99999});
   const after=RPG.current(result.rpg);
   assert.equal(after.coins,expected);
   assert.equal(after.fish[0].price,fish.price);
   assert.equal(after.bag[shirt],1);
   assert.equal(after.bag[pants],1);
  }
  assert.equal(commits.filter(v=>v.op==='saveCatch').length,1);
 }
});

function playOcean(config){
 const g=T.create(config),trace=[];
 let paired=false;
 while(g.t<T.ticks){
  let bits=T.stage(g)==='rush'?2:1;
  if(!g.wait&&g.charge>=g.config.cooldown)bits|=4;
  if(bits!==g.mode)trace.push([g.t,bits]);
  const count=g.caught.length;
  T.step(g,bits);
  if(g.caught.length-count===2)paired=true;
 }
 return {g,trace,paired};
}

test('ocean replay pays the Santa bonus for every verified fish, including paired catches',async()=>{
 const {call,commits}=fixture(140,.25,{shirt:'santaShirt',pants:'santaPants',
  bag:{santaShirt:1,santaPants:1},jig:'lureJig',slots:['metalNecklace',null,null,null]});
 const first=await call('start'),{g,trace,paired}=playOcean(first.catch.dark);
 assert.ok(paired&&g.caught.length>=5);
 const expected=g.caught.reduce((sum,f)=>{
  const price=RPG.fishPrice(f,g.config.price);
  return sum+Math.floor(price*.05)+Math.floor(price/5);
 },0);
 for(let i=0;i<2;i++){
  const result=await call('oceanFinish',{trace,abandoned:false,endTick:T.ticks,coins:99999});
  assert.equal(RPG.current(result.rpg).coins,expected);
 }
 assert.equal(commits.length,2);
});

test('server replays the full 90 seconds exactly once, including paired catches, and ignores client totals',async()=>{
 const {call,commits}=fixture(140,.375,{slots:['a6',null,null,null],book:4});
 const entry=await call('start');
 assert.equal(entry.oceanBest,125.98);
 assert.equal(entry.catch.loc,'oceanLight');
 assert.equal((await call('start')).catch.dark.seed,entry.catch.dark.seed);
 assert.equal((await call('saveCatch')).error,'INVALID_OR_EXPIRED_PLAY');
 assert.equal((await call('darkFinish',{abandoned:false,trace:[]})).error,'INVALID_OR_EXPIRED_PLAY');
 const finish=extra=>call('oceanFinish',{abandoned:false,endTick:T.ticks,trace:[],...extra});
 assert.equal((await finish({endTick:T.ticks-1})).error,'INVALID_DARK_INPUT');
 assert.equal((await finish({trace:[[-1,3]]})).error,'INVALID_DARK_INPUT');
 const {g,trace}=playOcean(entry.catch.dark);
 assert.ok(g.caught.length>=5);
 const r=await finish({trace,totalWeight:999999,xp:999,count:123,book:999,bookXp:999});
 assert.equal(r.count,g.caught.length);assert.equal(r.totalWeight,T.weight(g.caught));
 assert.equal(r.oceanBest,r.totalWeight);assert.equal(r.xp,T.rewardXp(g.caught)+1);
 assert.equal(r.bookXp,1);
 assert.equal(commits.at(-1).body.crew.nami.book,6);
 assert.equal((await finish({trace})).oceanBest,r.totalWeight);
 assert.deepEqual(commits.map(v=>v.name),['baba_rpg_start_with_boss','baba_ocean_finish']);
});

test('level previews cannot start a paid trip through an old client or bypass the story gate',async()=>{
 const page=read('index.html');
 const points=Array.from(page.matchAll(/<option value="(\w+)">[^<]+★[^<]*?Lv\.(\d+)/g),
  ([,key,level])=>[key,Number(level)]);
 assert.deepEqual(points.map(([key])=>key),Array.from(page.matchAll(/<select id="location"[^>]*>([\s\S]*?)<\/select>/g))
  .flatMap(([,options])=>Array.from(options.matchAll(/<option value="(\w+)"/g),m=>m[1])));
 for(const [point,level] of [['scientistIsland',160],['volcanoIsland',175],['tradeHarbor',183]])
  assert.equal(new Map(points).get(point),level);
 for(const [location,level] of points){
  if(level===1)continue;
  const {call,commits}=fixture(level-1);
  const r=await call('start',{location});
  assert.ok(r.error?.includes('Lv.'+level),location+' / '+r.error);
  assert.equal(commits.length,0);
 }
 for(const [location,reason] of [['blackRoad',/몽환섬지기/],['crystalCastle',/유리 고래/]]){
  const {call,commits}=fixture();
  assert.match((await call('start',{location})).error,reason);
  assert.equal(commits.length,0);
 }
});

test('the six month boards use the signed-in member and reject unknown games',async()=>{
 const expected=['darkSix','darkCount','cupBingo','cupCount','ocean','kuwa'];
 const calls=[];
 const db={rpc(name,args){
  assert.equal(name,'baba_mini_rank');assert.equal(args.p_member,'fixture');
  calls.push(args.p_event);return {data:{month:'2026-12',rank:1}};
 }};
 for(const event of expected){
  const reply=await execute(db,{action:'miniRank',event,member:'other'});
  assert.equal(reply.rank,1);
 }
 assert.equal((await execute(db,{action:'miniRank',event:'invalid'})).error,'INVALID_EVENT');
 assert.deepEqual(calls,expected);
});

test('the server assigns the fifth fruit shot time from a replay, ignores client claims and reuses receipts',async()=>{
 const flight=runInNewContext(read('rpg/kuwa/flight.js')+'\nKuwaFlight');
 const seed=crypto.randomUUID(),startId=crypto.randomUUID(),id=crypto.randomUUID(),shots=[];
 for(let t=400;t<30000;t+=515){
  const status=flight.evaluate(seed,shots);
  if(status.success)break;
  const b=flight.frame(seed,t,status).find(b=>b.fruit&&b.x>.15&&b.x<.85);
  if(b)shots.push({x:b.x,y:b.y,t});
 }
 assert.equal(shots.length,5);
 let state=RPG.fresh();RPG.command(state,'create','nami');
 Object.assign(RPG.current(state),{xp:RPG.xpForLevel(130),kuwaRun:{id:startId,seed,at:Date.now()-shots.at(-1).t-1000}});
 let awarded=0,receipt;
 const db={
  from(name){return {select(){return this},eq(){return this},maybeSingle(){return {data:receipt?{result:receipt}:null}}}},
  rpc(name,args){
   if(name==='baba_trip_window_start')return {data:new Date(Date.parse(args.p_at)-3600000).toISOString()};
   if(name==='baba_rpg_read')return {data:{state:structuredClone(state),revision:1+awarded}};
   assert.equal(name,'baba_kuwa_finish');assert.equal(args.p_run,startId);assert.equal(args.id,id);
   assert.equal(args.p_ms,shots.at(-1).t);assert.notEqual(args.p_ms,1);
   assert.equal(args.payload.crafted,'kuwaFruit');
   state=args.body;awarded++;
   return {data:receipt=structuredClone(args.payload)};
  }
 };
 const finish=()=>execute(db,{action:'rpg',op:'kuwaFinish',expectedHero:state.active,requestId:id,
  runId:startId,shots,ms:1,p_ms:1,xpCurveVersion:RPG.xpCurveVersion},()=>.5);
 assert.equal((await finish()).crafted,'kuwaFruit');assert.equal((await finish()).crafted,'kuwaFruit');
 assert.equal(RPG.current(state).bag.kuwaFruit,5);assert.equal(awarded,1);
});

test('production solo handler issues one reusable witch boss ticket at level 150 without the castle unlock',async()=>{
 const {call,commits}=fixture(150);
 const packet=await call('start',{location:'witchIsland'});
 assert.equal(selectableBosses.witchIsland.length,19);
 assert.ok(selectableBosses.witchIsland.includes(packet.catch.name));
 assert.equal(packet.catch.loc,'witchIsland');assert.equal(packet.catch.boss,true);
 assert.ok(packet.catch.witchSource);assert.ok(packet.catch.witchEssence>0);
 assert.equal(packet.catch.witchFragment,1);
 assert.equal((await call('start',{location:'witchIsland'})).catch.name,packet.catch.name);
 assert.equal(commits.length,1);
});

test('the solo and contest bundles share the 61 scientist specimens and only Mobidon is selectable',()=>{
 const species=read('rpg/scientist/species.js').trim();
 const contest=read('supabase/functions/baba-contest/rules.generated.ts');
 assert.ok(edge.includes(species));
 assert.ok(contest.includes(species));
 const names=runInNewContext(species+'\nwaters.scientistIsland',{waters:{},profiles:{}});
 assert.equal(names.length,61);
 assert.deepEqual([...selectableBosses.scientistIsland],['포식왕 모비돈']);
});

test('Lv.160 starts a Mega specimen and the server ignores client claims of an Ultra and a heart',async()=>{
 const {call,commits}=fixture(160);
 const location='scientistIsland';
 const entry=await call('start',{location,boss:'포식왕 모비돈',ultra:true});
 assert.equal(entry.catch.loc,location);
 assert.equal(entry.catch.boss,false);
 assert.ok(entry.catch.mega&&!entry.catch.ultra);
 const result=await call('saveCatch',{location,kingdomDrops:['machineHeart']});
 assert.ok(!result.kingdomDrops.includes('machineHeart'));
 assert.equal(commits.length,2);
 const hero=RPG.current(commits[1].body);
 assert.equal(hero.seen[location+'/'+entry.catch.name],true);
 assert.equal(hero.bag.machineHeart,undefined);
});

test('a solo Ultra Mobidon ticket survives retries and pays its heart only once upon landing',async()=>{
 const {call,commits}=fixture(160,.001);
 const location='scientistIsland';
 const entry=await call('start',{location});
 assert.equal(entry.catch.loc,location);
 assert.equal(entry.catch.name,'포식왕 모비돈');
 assert.ok(entry.catch.boss&&entry.catch.ultra&&!entry.catch.doubleHit);
 assert.ok(entry.catch.kingdomDrops.includes('machineHeart'));
 assert.deepEqual((await call('start',{location})).catch,entry.catch);
 assert.equal(commits.length,1);
 assert.equal(RPG.current(commits[0].body).bag.machineHeart,undefined);
 const landed=await call('saveCatch',{location});
 assert.equal(landed.kingdomDrops.filter(id=>id==='machineHeart').length,1);
 assert.deepEqual((await call('saveCatch',{location})).kingdomDrops,landed.kingdomDrops);
 assert.deepEqual(commits.map(row=>row.name),['baba_rpg_start_with_boss','baba_rpg_commit']);
 const hero=RPG.current(commits[1].body);
 assert.equal(hero.bag.machineHeart,1);
 assert.equal(hero.seen[location+'/포식왕 모비돈'],true);
});

test('solo and contest bundles share 61 volcano species and only Ignion is selectable',()=>{
 const species=read('rpg/volcano/species.js').trim();
 assert.ok(edge.includes(species));
 assert.ok(read('supabase/functions/baba-contest/rules.generated.ts').includes(species));
 const names=runInNewContext(species+'\nwaters.volcanoIsland',{waters:{},profiles:{}});
 assert.equal(names.length,61);
 assert.deepEqual([...selectableBosses.volcanoIsland],['화산왕 이그니온']);
});

test('a Lv.175 Ultra Ignion awards its scale, three obsidian and a rolled hammer only on the first landing',async()=>{
 const {call,commits}=fixture(175,.001);
 const location='volcanoIsland';
 const entry=await call('start',{location});
 assert.equal(entry.catch.loc,location);
 assert.equal(entry.catch.name,'화산왕 이그니온');
 assert.equal(entry.rpg.fireFairyRescued,false);
 assert.ok(entry.catch.boss&&entry.catch.ultra&&!entry.catch.doubleHit);
 assert.deepEqual((await call('start',{location})).catch,entry.catch);
 const landed=await call('saveCatch',{location});
 assert.deepEqual((await call('saveCatch',{location})).kingdomDrops,landed.kingdomDrops);
 assert.deepEqual(commits.map(row=>row.name),['baba_rpg_start_with_boss','baba_rpg_commit']);
 const hero=RPG.current(commits[1].body);
 for(const [id,count] of [['smithHammer',1],['obsidian',3],['ignionScale',1]]){
  assert.equal(RPG.current(commits[0].body).bag[id],undefined);
  assert.equal(landed.kingdomDrops.filter(v=>v===id).length,count);
  assert.equal(hero.bag[id],count);
 }
 assert.equal(landed.rpg.smithHammerMisses,0);
 assert.equal(landed.rpg.fireFairyRescued,true);
 assert.equal(commits[1].body.fireFairyRescued,true);
 assert.equal(hero.seen[location+'/화산왕 이그니온'],true);
});

test('server rolls obsidian before the smith unlocks, ignores claimed loot and counts completed trips once',async()=>{
 const location='volcanoIsland';
 for(const [draw,misses,ore,hammer] of [[.5,0,0,0],[.499999,0,1,0],[.06,0,1,0],[.059999,0,1,1],[.5,59,0,1]]){
  const {call,commits}=fixture(175,draw,{},misses);
  const entry=await call('start',{location,boss:'화산왕 이그니온',ultra:true});
  assert.equal(entry.catch.loc,location);
  // The .06 hammer boundary also starts the new Ultra interval.
  assert.ok(!entry.catch.boss);
  assert.equal(!!entry.catch.mega,draw!==.06);
  assert.equal(!!entry.catch.ultra,draw===.06);
  assert.equal(entry.rpg.smithHammerMisses,misses);
  const landed=await call('saveCatch',{location,fireFairyRescued:true,kingdomDrops:['smithHammer','obsidian','ignionScale'],smithHammerMisses:59});
  const retry=await call('saveCatch',{location});
  assert.equal(landed.rpg.smithHammerMisses,hammer?0:misses+1);
  assert.equal(retry.rpg.smithHammerMisses,landed.rpg.smithHammerMisses);
  assert.equal(retry.rpg.fireFairyRescued,false);
  assert.equal(commits.length,2);
  for(const [id,count] of [['smithHammer',hammer],['obsidian',ore],['ignionScale',0]]){
   assert.equal(landed.kingdomDrops.filter(v=>v===id).length,count);
   assert.equal(RPG.current(retry.rpg).bag[id]??0,count);
  }
 }
});

test('smith checks the saved hammer and charges once per rod, outfit or enhancement despite retries',async()=>{
 const craft={op:'volcanoCraft',id:'obsidianRod',requestId:crypto.randomUUID()};
 const stock={coins:300000,bag:{obsidian:20,ignionScale:2,forgeStone:1}};
 const locked=fixture(175,.375,stock);
 assert.match((await locked.call('rpg',{...craft,bag:{smithHammer:1}})).error,/망치/);
 assert.equal(locked.commits.length,0);
 const {call,commits}=fixture(175,.375,{...stock,bag:{...stock.bag,smithHammer:1}});
 const rod=RPG.rollEpic('obsidianRod',()=>.375);
 assert.equal((await call('rpg',craft)).crafted,rod);
 const replay=await call('rpg',{...craft,id:'ignionHat'});
 assert.equal(replay.crafted,rod);
 const owner=RPG.current(replay.rpg);
 assert.equal(owner.bag[rod],1);assert.equal(owner.bag.obsidian,0);assert.equal(owner.coins,100000);
 assert.match((await call('rpg',{...craft,requestId:crypto.randomUUID(),obsidian:20})).error,/흑요석 20개/);
 const hat={...craft,id:'ignionHat',requestId:crypto.randomUUID()};
 assert.equal((await call('rpg',hat)).crafted,'ignionHat');
 assert.equal((await call('rpg',hat)).crafted,'ignionHat');
 assert.equal(commits.length,2);
 assert.ok((await call('rpg',{op:'equip',id:rod,requestId:crypto.randomUUID()})).ok);
 const upgrade={op:'forge',slot:'rod',id:rod,requestId:crypto.randomUUID()};
 const {forge}=await call('rpg',upgrade);
 assert.equal(forge.outcome,'success');
 assert.equal(forge.newId,'forge1_'+rod);
 const retry=await call('rpg',upgrade);
 assert.deepEqual(retry.forge,forge);
 assert.equal(commits.length,4);
 const hero=RPG.current(retry.rpg);
 assert.equal(hero.rod,forge.newId);assert.equal(hero.bag.forgeStone,0);
 assert.equal(hero.coins,100000-forge.cost);assert.equal(hero.bag.smithHammer,1);
 assert.equal(hero.bag.ignionHat,1);assert.equal(hero.bag.ignionScale,0);
});
