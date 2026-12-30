'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const point='poseidonSea',day='2026-12-14';
const client=runInNewContext(['model','fish','poseidon/species','poseidon/chain']
  .map(file=>read('rpg/'+file+'.js')).join('\n')+'\n;({RPG,waters,profiles,PoseidonChain})');
const edge=read('supabase/functions/baba-game-rpg/index.ts');
const rules=edge.slice(0,edge.indexOf('import { createClient }'))+
  edge.slice(edge.indexOf('const profiles ='),edge.indexOf('const resetTime='));
const actions=edge.slice(edge.indexOf("if(['status','port','market'"),edge.indexOf("if(action==='journal')"));
const {RPG,execute,waters,profiles,selectableBosses}=runInNewContext(rules+`
  ${edge.match(/^const uuid = .+;$/m)[0]}
  const member={id:'test-player',nickname:'테스트'},response=value=>value;
  async function execute(db,input,randomFraction){
    const {action}=input;
    ${actions}
  }
  ;({RPG,execute,waters,profiles,selectableBosses})`,{day,crypto:globalThis.crypto});

function player(level){
  const s=RPG.fresh();
  RPG.command(s,'create','nami');
  Object.assign(RPG.current(s),{xp:RPG.xpForLevel(level),rod:'blackKnightRod',reel:'blackKnightReel',
    jig:'lureJig',meal:{id:'flatfish',left:5}});
  s.staminaDay=day;s.stamina=1;
  return s;
}

// Exercise the actual Edge handler. Only the database boundary is mocked.
// The separate rollback-only SQL fixture checks the real transactional rules.
function fixture({level=99,roll=.3,stamina=1,conflict=false}={}){
  let s=player(level),rev=0;
  s.stamina=stamina;
  const receipts=new Map(),writes=[],first=crypto.randomUUID();
  const db={
    from(table){
      const q={};
      return {select(){return this},eq(k,v){q[k]=v;return this},maybeSingle(){
        const result=table==='baba_rpg_receipts'&&receipts.get(q.action+q.request_id);
        return {data:result?{result}:null};
      }};
    },
    rpc(name,args){
      if(name==='baba_trip_window_start')return {data:new Date(Date.parse(args.p_at)-3600000).toISOString()};
      if(name==='baba_rpg_read')return {data:{state:structuredClone(s),revision:rev}};
      assert.equal(args.rev,rev);
      assert.equal(args.m,'test-player');
      const action=name==='baba_rpg_start_with_boss'?'start':'saveCatch';
      // The original start RPC rejects old saveCatch IDs and Black Road follow-up tickets.
      if(action==='start'&&(s.trips[args.id]?.roadPlayId||receipts.has('saveCatch'+args.id)))
        return {error:{message:'INVALID_PLAY'}};
      if(action==='saveCatch'){
        const ticket=s.trips[args.id];
        assert.equal(name,ticket.loc===point?'baba_poseidon_land':'baba_rpg_commit');
        if(ticket.loc===point){
          const {body,payload}=JSON.parse(JSON.stringify(args));
          assert.equal(payload.landedDrop??null,ticket.drop??null);
          if(ticket.stage<3){
            const queued=body.trips[payload.nextPlayId];
            assert.deepEqual(queued,{...ticket.nextFight,poseidonPlayId:first});
            const {nextFight,...publicFish}=queued;
            assert.deepEqual(payload.nextFight,publicFish);
          }
        }
        if(conflict){conflict=false;rev++;return {error:{message:'RPG_CONFLICT'}}}
      }
      const data=JSON.parse(JSON.stringify(args.payload));
      assert.ok(!receipts.has(action+args.id),'receipt replay attempted a second write');
      receipts.set(action+args.id,data);
      writes.push(action);
      s=JSON.parse(JSON.stringify(args.body));
      rev++;
      return {data};
    }
  };
  const call=(action,playId=first,extra={})=>execute(db,{action,playId,location:point,
    expectedHero:'nami',xpCurveVersion:RPG.xpCurveVersion,...extra},()=>roll);
  return {first,call,writes,state:()=>s,hero:()=>RPG.current(s)};
}

test('all 60 journal names can appear as champions, never as a double catch or as Poseidon',()=>{
  const names=[...client.waters[point]];
  assert.equal(new Set(names).size,60);
  assert.deepEqual(names,[...waters[point]]);
  for(const name of names){
    assert.deepEqual([...client.profiles[name]],[...profiles[name]]);
    assert.doesNotMatch(name,/포세이돈/);
  }
  const found=new Set(),s=player(99);
  assert.equal(RPG.bossChance(RPG.current(s),point),0);
  assert.ok(!Object.hasOwn(selectableBosses,point));
  let seed=719;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(let i=0;i<250;i++){
    RPG.current(s).condition={rod:100,reel:100};
    const first=RPG.roll(s,point,waters,profiles,random);
    const chain=[first,first.nextFight,first.nextFight.nextFight];
    assert.equal(new Set(chain.map(f=>f.name)).size,3);
    assert.equal(chain[2].nextFight,undefined);
    for(const [index,f] of chain.entries()){
      assert.equal(f.loc,point);assert.equal(f.stage,index+1);
      assert.ok(f.champion&&!f.boss&&!f.doubleHit&&!f.secondFish);
      assert.equal(RPG.catchXp(f),f.ultra?10:f.mega?5:2);
      found.add(f.name);
    }
  }
  assert.deepEqual(found,new Set(names));
});

test('device play refuses malformed continuations before awarding any fish',()=>{
  const s=player(99),id=crypto.randomUUID();
  const roll=()=>.3;
  const draw=()=>client.RPG.roll(s,point,client.waters,client.profiles,roll);
  for(const breakChain of [
    f=>{delete f.nextFight},
    f=>{f.nextFight.stage=3},
    f=>{f.nextFight.hero='other'},
    f=>{f.doubleHit=true}
  ]){
    const ticket=draw();breakChain(ticket);
    s.trips[id]=ticket;
    const before=JSON.stringify(s);
    assert.throws(()=>client.PoseidonChain.land(s,id,()=>crypto.randomUUID()),/INVALID_OR_EXPIRED_PLAY/);
    assert.equal(JSON.stringify(s),before);
  }
});

test('Lv.98 is rejected without any spending or persistent change',async()=>{
  const t=fixture({level:98}),before=JSON.stringify(t.state());
  assert.match((await t.call('start')).error,/99/);
  assert.equal(JSON.stringify(t.state()),before);
  assert.deepEqual(t.writes,[]);
});

for(const [grade,roll,xp] of [['champion',.3,2],['mega',.001,5]]){
  test('one '+grade+' chain spends once and unlocks Poseidon only after three distinct saved fish',async()=>{
    const t=fixture({roll,conflict:true}),startXp=t.hero().xp;
    const start=await t.call('start');
    assert.equal(start.ok,true);
    assert.equal(t.state().stamina,0);
    assert.equal(t.hero().meal.left,4);
    assert.equal(t.hero().count,0);
    assert.equal('trips' in start.rpg,false);
    assert.equal((await t.call('start')).catch.name,start.catch.name);
    let id=t.first,fish=start.catch,reel=99;
    const caught=[],ids=new Set();
    for(let stage=1;stage<=3;stage++){
      assert.ok(id&&!ids.has(id));ids.add(id);
      assert.equal(fish.stage,stage);
      assert.equal(fish.loc,point);
      assert.equal(fish.champion,true);
      assert.equal(Boolean(fish.mega),grade==='mega');
      assert.ok(!fish.doubleHit&&!fish.secondFish&&!fish.boss);
      assert.equal(fish.nextFight,undefined);
      assert.equal(fish.name,t.state().trips[id].name);
      if(stage>1)assert.equal(fish.poseidonPlayId,t.first);
      assert.ok(!t.hero().poseidonEncountered);
      assert.ok(!caught.includes(fish.name));
      caught.push(fish.name);
      const result=await t.call('saveCatch',id,{poseidonStage:3,poseidonComplete:true});
      assert.equal(result.ok,true);
      assert.equal(result.poseidonStage,stage);
      assert.equal('trips' in result.rpg,false);
      assert.equal(t.state().trips[id],undefined);
      assert.equal(t.hero().xp,startXp+stage*xp);
      assert.equal(t.hero().count,stage);
      assert.deepEqual(t.hero().fish.map(f=>f.name),caught);
      assert.deepEqual(t.hero().seen,Object.fromEntries(caught.map(n=>[point+'/'+n,true])));
      assert.equal(t.state().stamina,0);
      assert.equal(t.hero().meal.left,4);
      reel-=Math.min(10,Math.ceil(fish.cm/100));
      assert.equal(t.hero().condition.reel,reel);
      const before=structuredClone(t.state()),retry=await t.call('saveCatch',id);
      assert.deepEqual(t.state(),before);
      assert.equal(retry.nextPlayId,result.nextPlayId);
      if(stage<3){
        assert.ok(!result.poseidonComplete);
        id=result.nextPlayId;fish=result.nextFight;
        assert.deepEqual(Object.keys(t.state().trips),[id]);
      }else{
        assert.equal(result.poseidonComplete,true);
        assert.equal(t.hero().poseidonEncountered,true);
        assert.ok(!result.nextPlayId&&!result.nextFight);
        assert.deepEqual(t.state().trips,{});
      }
    }
    assert.equal((await t.call('saveCatch',crypto.randomUUID())).error,'INVALID_OR_EXPIRED_PLAY');
    assert.deepEqual(t.writes,['start','saveCatch','saveCatch','saveCatch']);
  });
}

test('a pending next battle cannot be spent as a fresh cast or replaced with a different point',async()=>{
  const t=fixture({stamina:10});
  await t.call('start');
  const second=await t.call('saveCatch');
  const snapshot=structuredClone(t.state());
  for(const location of [point,'fishing']){
    assert.ok((await t.call('start',second.nextPlayId,{location})).error);
    assert.deepEqual(t.state(),snapshot);
  }
  assert.equal(t.hero().fish.length,1);
  assert.ok(!t.hero().poseidonEncountered);
  assert.deepEqual(t.writes,['start','saveCatch']);
  assert.equal((await t.call('saveCatch',second.nextPlayId)).poseidonStage,2);
  const after=structuredClone(t.state());
  assert.ok((await t.call('start',second.nextPlayId)).error);
  assert.deepEqual(t.state(),after);
});

test('ordinary catches and the old Black Road two-stage trip retain their own handlers',async()=>{
  for(const location of ['fishing','blackRoad']){
    const t=fixture();
    if(location==='blackRoad')t.state().blackRoadUnlocked=true;
    const start=await t.call('start',t.first,{location});
    assert.equal(start.catch.loc,location);
    const first=await t.call('saveCatch',t.first,{location});
    assert.equal(first.poseidonStage,undefined);
    if(location==='blackRoad'){
      assert.equal(first.nextFight.roadPlayId,t.first);
      assert.equal(first.nextFight.boss,true);
      await t.call('saveCatch',first.nextPlayId,{location});
    }else assert.ok(!first.nextPlayId);
    assert.equal(t.hero().count,location==='blackRoad'?2:1);
    assert.ok(!t.hero().poseidonEncountered);
  }
});
