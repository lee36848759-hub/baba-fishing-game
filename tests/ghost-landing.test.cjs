'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const edge=readFileSync(join(__dirname,'../supabase/functions/baba-game-rpg/index.ts'),'utf8');
const day='2026-12-16',point='ghostIsland';
const json=value=>JSON.parse(JSON.stringify(value));

// Run the deployed Edge rules and action handlers, including their receipt
// lookups and conflict loop. Replace the authenticated request and SQL boundary.
const rules=edge.slice(0,edge.indexOf('import { createClient }'))+
  edge.slice(edge.indexOf('const profiles ='),edge.indexOf('const resetTime='));
const actions=edge.slice(edge.indexOf("if(['status','port','market'"),edge.indexOf("if (action === 'resetAllQuota')"));
const {RPG,execute}=runInNewContext(rules+`
  ${edge.match(/^const uuid = .+;$/m)[0]}
  const member={id:'angler',nickname:'항해자'};
  const response=(result,status=200)=>({status,...result});
  async function execute(db,input,randomFraction){
    const {action}=input;
    ${actions}
  }
  ;({RPG,execute})`,{day,crypto:{randomUUID}});

function trip({level=100,roll=.75,conflict=false}={}){
 let state=RPG.fresh(),revision=0;
 RPG.command(state,'create','nami');
 Object.assign(RPG.current(state),{xp:RPG.xpForLevel(level),rod:'blackKnightRod',reel:'blackKnightReel'});
 state.staminaDay=day;state.stamina=1;
 const playId=randomUUID(),writes=[],caught=[],receipts=new Map();
 const db={
  from(table){
   assert.ok(['baba_rpg_receipts','baba_masters','baba_admin_boss_encounters'].includes(table),table);
   const q={};
   return {select(){return this},eq(k,v){q[k]=v;return this},maybeSingle(){
    assert.equal(q.member_id,'angler');
    const result=table==='baba_rpg_receipts'&&receipts.get(q.action+q.request_id);
    return {data:result?{result:json(result)}:null};
   }};
  },
  rpc(name,args){
   if(name==='baba_trip_window_start')return {data:new Date(Date.parse(args.p_at)-3600000).toISOString()};
   if(name==='baba_journal_with_dark_times')return {data:{caught:json(caught)}};
   if(name==='baba_rpg_read')return {data:{state:json(state),revision}};
   assert.ok(['baba_rpg_start_with_boss','baba_rpg_commit'].includes(name),name);
   assert.equal(args.rev,revision);assert.equal(args.m,'angler');
   const action=name==='baba_rpg_start_with_boss'?'start':args.op;
   const key=action+args.id;
   assert.ok(!receipts.has(key),'a retry attempted a second write');
   if(action==='start'){
    assert.deepEqual(json(args.body.trips[args.id]),json(args.payload.catch));
   }else if(action==='saveCatch'){
    const ticket=state.trips[args.id];
    assert.ok(ticket);assert.equal(args.body.trips[args.id],undefined);
    if(conflict){conflict=false;revision++;return {error:{message:'RPG_CONFLICT'}}}
    caught.push({location:ticket.loc,species:ticket.name});
   }
   const data=json(args.payload);
   receipts.set(key,data);writes.push(action);revision++;
   state=json(args.body);
   return {data};
  }
 };
 async function call(action,extra={}){
  return json(await execute(db,{action,playId,location:point,expectedHero:'nami',
   xpCurveVersion:RPG.xpCurveVersion,...extra},()=>{
    assert.equal(action,'start','a saved ticket must never be rerolled');
    return roll;
   }));
 }
 return {call,playId,writes,state:()=>state,hero:()=>RPG.current(state)};
}

test('level 99 cannot enter Ghost Island even with stamina, and the level error precedes spending',async()=>{
 const t=trip({level:99});
 for(const stamina of [1,0]){
  t.state().stamina=stamina;
  const before=json(t.state());
  const denied=await t.call('start');
  assert.equal(denied.status,400);assert.match(denied.error,/유령섬.*100/);
  assert.deepEqual(json(t.state()),before);assert.deepEqual(t.writes,[]);
 }
});

test('a level 100 living catch retains its price through sale and old receipt replays',async()=>{
 const t=trip();
 const start=await t.call('start'),fish=start.catch;
 assert.equal(start.status,200);assert.equal(fish.ghost,false);assert.ok(fish.price>0);
 assert.equal(fish.gemPouch,undefined);assert.equal(t.state().stamina,0);
 assert.deepEqual(await t.call('start'),start);
 const saved=await t.call('saveCatch');
 assert.equal(saved.status,200);
 assert.equal(t.hero().fish.length,1);assert.equal(t.hero().fish[0].price,fish.price);
 assert.equal(t.hero().seen[point+'/'+fish.name],true);
 const before=t.hero().coins;
 const sale={op:'sellFish',id:fish.name,slot:0,requestId:randomUUID()};
 const result=await t.call('rpg',sale);
 assert.equal(result.status,200);assert.equal(t.hero().coins-before,fish.price);
 assert.deepEqual(await t.call('rpg',sale),result);
 const replay=await t.call('saveCatch');
 assert.equal(replay.status,200);assert.deepEqual(replay.rpg,result.rpg);
 assert.equal(t.hero().fish.length,0);assert.equal(t.hero().count,1);
 assert.deepEqual(t.writes,['start','saveCatch','rpg']);
});

test('the ghost pouch is granted once on landing, including a conflict and client retries, and cannot be resold',async()=>{
 const t=trip({roll:.25,conflict:true});
 const start=await t.call('start'),fish=start.catch;
 assert.equal(start.status,200);assert.equal(fish.ghost,true);assert.equal(fish.price,0);
 assert.equal(fish.loc,point);assert.equal(t.state().stamina,0);
 const {gems,coins,boneKg}=fish.gemPouch;
 assert.equal(gems.length,3);assert.ok(gems.every(id=>Object.hasOwn(RPG.gemNames,id)));
 assert.ok(boneKg>0&&coins>0&&Number.isSafeInteger(coins));
 assert.deepEqual(await t.call('start'),start);
 const before=json(t.hero());
 assert.equal(before.coins,0);assert.equal(before.fish.length,0);
 assert.equal(before.seen[point+'/'+fish.name],undefined);
 assert.deepEqual((await t.call('journal')).caught,[]);
 // The server's stored encounter wins over client-supplied prices or loot.
 const saved=await t.call('saveCatch',{price:999999,gemPouch:{coins:999999,gems:[]},ghost:false});
 assert.equal(saved.status,200);
 const after=json(t.state()),hero=t.hero();
 assert.equal(hero.seen[point+'/'+fish.name],true);
 assert.equal(hero.count,before.count+1);assert.equal(hero.fish.length,0);
 assert.equal(hero.coins-before.coins,coins);
 const expected={...before.bag};
 for(const id of [...gems,...(fish.kingdomDrops||[])])expected[id]=(expected[id]||0)+1;
 assert.deepEqual(hero.bag,expected);
 assert.deepEqual(await t.call('saveCatch'),saved);
 assert.deepEqual((await t.call('start')).catch,fish);
 const sale=await t.call('rpg',{op:'sellFish',slot:0,id:fish.name,requestId:randomUUID()});
 assert.equal(sale.status,400);
 assert.deepEqual((await t.call('journal')).caught,[{location:point,species:fish.name}]);
 assert.deepEqual(t.writes,['start','saveCatch']);
 assert.deepEqual(t.state(),after);
});

test('a pre-update non-ghost play still settles its originally stored price once',async()=>{
 const t=trip(),ticket={hero:'nami',loc:'fishing',name:'우럭',kg:25,cm:60,price:77};
 t.state().trips[t.playId]=ticket;
 const saved=await t.call('saveCatch');
 assert.equal(saved.status,200);
 assert.deepEqual(await t.call('saveCatch'),saved);
 assert.equal(t.hero().fish.length,1);assert.equal(t.hero().fish[0].price,77);
 assert.equal(t.hero().count,1);assert.deepEqual(t.writes,['saveCatch']);
});
