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
const {RPG,T,execute,selectableBosses}=runInNewContext(rules+`
 const member={id:'fixture',nickname:'fixture'},response=data=>data,uuid=/^[0-9a-f-]{36}$/;
 async function execute(db,input,randomFraction){
  const action=input.action;
  ${handler}
 }
 ;({RPG,T:OceanTrial,execute,selectableBosses})
`,{day,crypto:globalThis.crypto});

function fixture(level=140){
 let state=RPG.fresh(),revision=0;
 RPG.command(state,'create','nami');
 const player=RPG.current(state);
 Object.assign(player,{xp:RPG.xpForLevel(level),stats:[52,58,0,29],rod:'deepSeaRod',reel:'rainbowReel',jig:'scholarJig'});
 state.staminaDay=day;state.stamina=1;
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
   if(name==='baba_rpg_read')return {data:{state:structuredClone(state),revision}};
   if(name==='baba_ocean_rank'){
    assert.equal(args.p_member,'fixture');
    return {data:{month:'2026-12',best:125.98,rank:8,rows:[]}};
   }
   const action={baba_rpg_start_with_boss:'start',baba_ocean_finish:'oceanFinish'}[name];
   assert.ok(action,name);assert.equal(args.id,id);assert.equal(args.m,'fixture');
   assert.equal(args.rev,revision++);
   state=structuredClone(args.body);
   const data=structuredClone(args.payload);
   if(action==='oceanFinish')data.best=Math.max(125.98,data.totalWeight);
   receipts.set(action+id,data);commits.push({name,...structuredClone(args)});
   return {data};
  }
 };
 const call=(action,extra={})=>execute(db,{action,playId:id,location:'oceanLight',expectedHero:'nami',
  xpCurveVersion:RPG.xpCurveVersion,darkRules:T.rules,...extra},()=>.375);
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
test('server replays the full 90 seconds exactly once, including paired catches, and ignores client totals',async()=>{
 const {call,commits}=fixture();
 const entry=await call('start');
 assert.equal(entry.oceanBest,125.98);
 assert.equal(entry.catch.loc,'oceanLight');
 assert.equal((await call('start')).catch.dark.seed,entry.catch.dark.seed);
 assert.equal((await call('saveCatch')).error,'INVALID_OR_EXPIRED_PLAY');
 assert.equal((await call('darkFinish',{abandoned:false,trace:[]})).error,'INVALID_OR_EXPIRED_PLAY');
 const finish=extra=>call('oceanFinish',{abandoned:false,endTick:T.ticks,trace:[],...extra});
 assert.equal((await finish({endTick:T.ticks-1})).error,'INVALID_DARK_INPUT');
 assert.equal((await finish({trace:[[-1,3]]})).error,'INVALID_DARK_INPUT');
 const g=T.create(entry.catch.dark),trace=[];
 while(g.t<T.ticks){
  let bits=['warning','rush'].includes(T.stage(g))?2:1;
  if(!g.wait&&g.charge>=g.config.cooldown)bits|=4;
  if(bits!==g.mode)trace.push([g.t,bits]);
  T.step(g,bits);
 }
 assert.ok(g.caught.length>=5);
 const r=await finish({trace,totalWeight:999999,xp:999,count:123});
 assert.equal(r.count,g.caught.length);assert.equal(r.totalWeight,T.weight(g.caught));
 assert.equal(r.oceanBest,r.totalWeight);assert.equal(r.xp,T.rewardXp(g.caught));
 assert.equal((await finish({trace})).oceanBest,r.totalWeight);
 assert.deepEqual(commits.map(v=>v.name),['baba_rpg_start_with_boss','baba_ocean_finish']);
});
