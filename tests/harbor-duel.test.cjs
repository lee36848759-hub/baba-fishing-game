'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const modules=['model','fish','harbor/species','harbor/duel'].map(name=>read('rpg/'+name+'.js'));
const {RPG,waters,profiles,HarborDuel:D}=vm.runInNewContext(modules.join('\n')+';({RPG,waters,profiles,HarborDuel})');
const location='tradeHarbor';
function profile(model=RPG){
 const s=model.fresh();
 model.command(s,'create','nami');
 const c=model.current(s);
 c.xp=model.xpForLevel(183);return s;
}
const fixed=n=>()=>n;
function chain(...values){return ()=>{assert.ok(values.length,'unexpected random decision');return values.shift()}}
function draw(s,a=.5,b=.5){
 return RPG.roll(s,location,waters,profiles,fixed(a),false,fixed(b));
}

test('only 20 distinct marine entries, no humans, no early entry even with forced boss',()=>{
 const s=profile(),c=RPG.current(s);
 assert.equal(waters[location].length,20);
 assert.equal(new Set(waters[location]).size,20);
 c.xp--;assert.throws(()=>draw(s),/183/);c.xp++;
 assert.throws(()=>RPG.roll(s,location,waters,profiles,fixed(.4),false,fixed(.4),'미스터 로빈슨'));
 for(let i=0;i<20;i++){
  const ticket=draw(s,(i+.5)/20);
  assert.equal(ticket.name,waters[location][i]);
  assert.notEqual(ticket.name,ticket.secondFish.name);
  assert.ok(ticket.doubleHit&&ticket.champion&&ticket.secondFish.mega);
  assert.equal(ticket.sailorTime,20);
  assert.equal(ticket.secondFish.sailorTime,40);
  assert.equal(ticket.loc,location);
  const stages=[1,2,3,4].map(i=>D.round(ticket,i));
  assert.ok(stages.every(f=>!f.doubleHit&&!f.secondFish&&f.loc===location));
  assert.equal(stages[2].champion,false);
  assert.equal(stages[3].champion,true);
  assert.deepEqual(stages.slice(2).map(f=>f.name),['세 번째 선원','미스터 로빈슨']);
  assert.ok(stages.slice(2).every(f=>!waters[location].includes(f.name)));
 }
});
test('only Robinson trades one second of rush for recovery, preserving skill timing and rush power',()=>{
 const ticket=draw(profile());
 for(const [stage,seconds,rest,power] of [[3,6.4,5,2],[4,12.5,6,3.84*.9]]){
  const opponent=D.round(ticket,stage);
  assert.equal(opponent.burstDuration,seconds);
  assert.equal(opponent.rushRest,rest);
  assert.equal(opponent.burstDuration+opponent.rushRest,stage===4?18.5:11.4);
  assert.equal(opponent.rushPower,power);
  assert.equal(opponent.sailorTime,undefined);
 }
 for(const [stage,fish] of [[1,ticket],[2,ticket.secondFish]]){
  const round=D.round(ticket,stage);
  assert.equal(round.burstDuration,fish.burstDuration);
  assert.equal(round.rushRest,fish.rushRest);
  assert.equal(round.rushPower,fish.rushPower);
 }
});
test('rush grades and strict race target checks, at most one prize per race',()=>{
 for(const grade of [0,.059999,.06,.074999,.075,.5,.999]){
  const ticket=draw(profile(),.4,grade),second=ticket.secondFish;
  assert.equal(!!ticket.ultra,grade>=.06&&grade<.075);
  assert.equal(!!ticket.mega,grade<.06);
  assert.equal(!!second.ultra,!!ticket.ultra);
  assert.ok(RPG.harborQualified(ticket,1)&&RPG.harborQualified(second,2));
  assert.ok(!RPG.harborQualified({champion:true},2));
  assert.ok(!RPG.harborQualified({champion:false},1));
  for(const f of [ticket,second]){
   assert.equal(D.rivalProgress(f,0),0);
   assert.ok(D.rivalProgress(f,f.sailorTime-.001)<1);
   assert.equal(D.rivalProgress(f,f.sailorTime),1);
  }
 }
});
test('all six race grade pairs earn both duel rewards once and still record just two fish',()=>{
 for(const [first,xp1] of [[.5,2],[.01,5],[.065,10]]){
  for(const [second,xp2] of [[.01,5],[.065,10]]){
   const s=profile(),c=RPG.current(s),before=c.xp;
   const f=draw(s,.5,first);
   f.secondFish=draw(profile(),.5,second).secondFish;
   assert.equal(RPG.catchXp(f),xp1);
   assert.equal(RPG.catchXp(f.secondFish),xp2);
   f.harbor={stage:4,since:Date.now()-10000};
   RPG.land(s,f,fixed(.5));
   assert.equal(c.xp-before,xp1+xp2+1+3);
   assert.equal(c.count,2);
   assert.throws(()=>RPG.land(s,f,fixed(.5)),/로빈슨/);
   assert.equal(c.xp-before,xp1+xp2+1+3);
  }
 }
});
test('the pet shares duel XP while only the two fish advance the fishing book',()=>{
 const s=profile(),c=RPG.current(s),before=c.xp;
 c.pets={active:'kkul',owned:{kkul:1},food:0};
 c.slots[0]='a6';c.bag.a6=1;c.book=3;
 const f=draw(s);
 f.harbor={stage:4,since:Date.now()-10000};
 RPG.land(s,f,fixed(.5));
 assert.equal(c.book,5);
 assert.equal(c.xp-before,2+5+1+3+1);
 assert.equal(f.harbor.xp,c.xp-before);
 assert.equal(RPG.petProgress(c,'kkul').xp,c.xp-before);
});
test('only the captain can cast; each pull rolls once, then guard uses actual equipped odds',()=>{
 const s=profile(),c=RPG.current(s),ticket=draw(s),foe=D.round(ticket,4);
 assert.equal(D.skill(D.round(ticket,3),1,c,chain()),null);
 assert.equal(D.skill(foe,0,c,chain(.01)).blocked,false);
 assert.equal(D.skill(foe,0,c,chain()),null);
 assert.equal(D.skill(foe,1,c,chain(.25)),null);
 const guards=Object.keys(RPG.goods).filter(id=>RPG.goods[id].art==='crystalTiara'&&RPG.goods[id].reflectGuard===.05&&!RPG.goods[id].baseId);
 assert.ok(guards.length);c.bag[guards[0]]=1;RPG.command(s,'equip',guards[0],0);
 assert.equal(RPG.crystalStats(c).reflectGuard,.05);
 let rush=2;
 for(const [x,name] of [[0,'데스'],[.0499,'데스'],[.05,'스턴'],[.249,'스턴']]){
  for(const g of [.04999,.05,.9]){
   const skill=D.skill(foe,rush++,c,chain(x,g));
   assert.equal(skill.name,name);assert.equal(skill.blocked,g<.05);
  }
 }
 c.hat='witchHat';
 const p=RPG.crystalStats(c).reflectGuard;
 assert.equal(p,.15);
 assert.ok(D.skill(foe,rush++,c,chain(.08,p-.0001)).blocked);
 assert.ok(!D.skill(foe,rush++,c,chain(.03,p)).blocked);
});
test('captain counter needs a continuous one second hold and never stacks',()=>{
 const f={};
 assert.equal(D.brace(f,1,true,.8),false);
 D.brace(f,1,false,.01);
 assert.equal(D.brace(f,1,true,.6),false);
 assert.equal(D.brace(f,1,true,.4),true);
 assert.equal(D.brace(f,2,true,1),false);
 assert.equal(D.counter(f),1.5);
 assert.equal(D.counter(f),1);
 assert.equal(D.brace(f,2,true,1),false);
 assert.equal(D.brace(f,3,true,1),true);
});

const edge=read('supabase/functions/baba-game-rpg/index.ts');
const rules=edge.slice(0,edge.indexOf('import { createClient }'))+
 edge.slice(edge.indexOf('const profiles ='),edge.indexOf('const resetTime='));
const actions=edge.slice(edge.indexOf("if(['status','port','market'"),edge.indexOf("if(action==='journal')"));
test('actual edge code enforces sequential checkpoints, one ticket, one pair of gifts, no duplicate credit',async()=>{
 let now=Date.now(),revision=0;
 const {RPG:M,execute,selectableBosses}=vm.runInNewContext(rules+'\n'+edge.match(/^const uuid = .+;$/m)[0]+
  "\n const member={id:'test-harbor',nickname:'test'},response=value=>value;async function execute(db,input,randomFraction){const {action}=input;"+
  actions+'};({RPG,execute,selectableBosses})',{day:'2026-12-21',crypto:globalThis.crypto,Date:class extends Date{static now(){return now}}});
 assert.ok(edge.includes(modules[0]));assert.ok(edge.includes(modules[2].split('function registerHarborFish')[0]));
 assert.ok(!selectableBosses.tradeHarbor);
 let s=profile(M);s.staminaDay='2026-12-21';s.stamina=4;
 const receipts=new Map();
 const db={
  from(table){const q={};return {select(){return this},eq(k,v){q[k]=v;return this},maybeSingle(){
   const result=table==='baba_rpg_receipts'&&receipts.get(q.action+q.request_id);
   return {data:result?{result}:null};
  }}},
  rpc(name,args){
   if(name==='baba_trip_window_start')return {data:new Date(Date.parse(args.p_at)-3600000).toISOString()};
   if(name==='baba_rpg_read')return {data:{state:structuredClone(s),revision}};
   assert.equal(args.rev,revision);
   const key=(name==='baba_rpg_start_with_boss'?'start':args.op)+args.id;
   assert.ok(!receipts.has(key));
   const data=structuredClone(args.payload);receipts.set(key,data);s=structuredClone(args.body);revision++;
   return {data};
  }
 };
 const beltRate=.40*.75;
 assert.equal(M.harborBeltChance,beltRate);
 for(const [i,p] of [beltRate,beltRate-1e-8].entries()){
  const before=M.current(s).xp;
  const playId=crypto.randomUUID();
  const call=(action,extra={})=>execute(db,{action,location,expectedHero:'nami',xpCurveVersion:M.xpCurveVersion,playId,...extra},fixed(action==='saveCatch'?p:.5));
  const claim=()=>({op:'harborClaim',requestId:crypto.randomUUID()});
  if(i===0)assert.ok((await call('rpg',claim())).error);
  const start=await call('start');assert.ok(start.catch.secondFish.mega);
  assert.equal(s.stamina,3-i);
  const advance=(stage,elapsed=8000)=>({op:'harborAdvance',requestId:crypto.randomUUID(),id:playId,slot:{stage,elapsed}});
  assert.ok((await call('saveCatch')).error);
  assert.ok((await call('rpg',advance(2))).error);
  assert.ok((await call('rpg',advance(1))).error);
  for(let n=1;n<=3;n++){
   now+=50000;
   const cutoff=n===1?20000:n===2?40000:null;
   if(cutoff!==null){
    assert.ok((await call('rpg',advance(n,cutoff))).error);
    assert.ok((await call('rpg',advance(n,50000))).error);
   }
   const input=advance(n,cutoff===null?8000:cutoff-1);
   assert.ok((await call('rpg',input)).ok);
   assert.ok((await call('rpg',input)).ok);
   assert.equal(s.trips[playId].harbor.stage,n+1);
   assert.equal(M.current(s).count,i*2);
   assert.ok((await call('saveCatch')).error);
   assert.equal(M.current(s).xp,before);
  }
  now+=10000;
  const settled=await call('saveCatch');
  assert.ok(settled.ok);assert.equal(settled.harborXp,11);
  assert.equal(M.current(s).xp-before,11);
  const retry=await call('saveCatch');
  assert.ok(retry.ok);assert.equal(retry.harborXp,11);
  if(i===0){
   assert.equal(settled.rpg.harborGiftPending,true);
   assert.equal(retry.rpg.harborGiftPending,true);
   assert.equal(M.canFinishJourney(M.current(s)),false);
   assert.ok(!M.current(s).bag.robinsonMap&&!M.current(s).bag.robinsonCompass);
   const request=claim();
   const given=await call('rpg',request);
   assert.equal(given.crafted,'harborGifts');
   assert.equal(given.rpg.harborGiftPending,false);
   assert.equal((await call('rpg',request)).crafted,'harborGifts');
  }
  assert.equal(s.harborGiftPending,undefined);
  assert.ok(!(await call('rpg',claim())).crafted);
  const c=M.current(s);
  assert.equal(c.xp-before,11);
  assert.ok(M.canFinishJourney(c));
  assert.equal(c.bag.robinsonMap,1);assert.equal(c.bag.robinsonCompass,1);
  assert.equal(c.bag.robinsonBelt||0,i);assert.equal(c.count,(i+1)*2);
  assert.ok(c.fish.every(f=>waters.tradeHarbor.includes(f.name)));assert.equal(c.fish.length,(i+1)*2);
 }
});

test('unclaimed gifts survive a second win, reload and a crew switch before the first conversation',()=>{
 let state=profile();
 for(let i=0;i<2;i++){
  const f=draw(state);
  f.harbor={stage:4,since:Date.now()-10000};
  RPG.land(state,f,fixed(.5));
  assert.equal(state.harborGiftPending,true);
  assert.equal(RPG.canFinishJourney(RPG.current(state)),false);
  state=JSON.parse(JSON.stringify(state));
 }
 RPG.command(state,'create','robin');
 assert.equal(RPG.command(state,'harborClaim'),'harborGifts');
 assert.ok(RPG.canFinishJourney(RPG.current(state)));
 RPG.command(state,'select','nami');
 assert.equal(RPG.command(state,'harborClaim'),undefined);
 assert.ok(RPG.canFinishJourney(RPG.current(state)));
 assert.equal(RPG.current(state).bag.robinsonMap,1);
 assert.equal(RPG.current(state).bag.robinsonCompass,1);
});
