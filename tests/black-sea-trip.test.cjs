const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const source = path => readFileSync(join(__dirname,'..',path),'utf8');
const model = source('rpg/model.js'), fish = source('rpg/fish.js');
const edge = source('supabase/functions/baba-game-rpg/index.ts');
const actions = edge.slice(edge.indexOf("if(['status','port','market','rpg','start','saveCatch','darkFinish'].includes(action))"), edge.indexOf("if(action==='journal')"));
const {RPG, execute} = runInNewContext(model+'\n'+fish+`
  const day = '2026-12-13', member = {id:'local-test', nickname:'바다'};
  const response = value => value;
  const uuid = /^[0-9a-f-]{36}$/;
  async function execute(db, input, randomFraction) { const {action}=input; ${actions} }
  ;({RPG,execute})`, {crypto:globalThis.crypto});

function setup(level, randomFraction = () => .3, overrides = {}){
  let state=RPG.fresh(), revision=0;
  RPG.command(state,'create','nami');
  const hero=RPG.current(state);
  hero.xp=RPG.xpForLevel(level);
  hero.rod='blackKnightRod';hero.reel='blackKnightReel';
  state.staminaDay='2026-12-13';state.stamina=1;
  const receipts=new Map(), writes=[];
  const db={
    from(table){
      const where={};
      return {select(){return this},eq(key,value){where[key]=value;return this},
        maybeSingle(){
          const result=table==='baba_rpg_receipts'&&receipts.get(where.action+where.request_id);
          return {data:result?{result}:table==='baba_admin_boss_encounters'?overrides[where.location]??null:null};
        }};
    },
    rpc(name,args){
      if(name==='baba_rpg_read')return {data:{state:structuredClone(state),revision}};
      const action=name==='baba_rpg_start_with_boss'?'start':args.op;
      assert.equal(name,action==='start'?'baba_rpg_start_with_boss':'baba_rpg_commit');
      if(action==='start')assert.equal(args.p_setting,overrides[args.payload.catch.loc]?.setting_id??null);
      assert.equal(args.rev,revision++);
      const data=structuredClone(args.payload);
      receipts.set(action+args.id,data);writes.push(action);
      state=structuredClone(args.body);
      return {data};
    }
  };
  return {writes, state:()=>state, call:(action,playId,location='blackRoad')=>execute(db,{action,playId,location,expectedHero:'nami'},randomFraction)};
}

test('live handlers keep the boss private until landing and replay both receipts without paying twice',async()=>{
  assert.ok(edge.includes(model.trim())&&edge.includes(fish.trim()));
  const {call,state,writes}=setup(85);
  const first=crypto.randomUUID(), xp=RPG.current(state()).xp;
  const start=await call('start',first);
  assert.equal(start.catch.boss,false);
  assert.equal(start.catch.champion,true);
  assert.equal('nextFight' in start.catch,false);
  assert.equal('secondFish' in start.catch,false);
  assert.equal('trips' in start.rpg,false);
  assert.equal(state().stamina,0);
  const hidden=state().trips[first].nextFight;
  assert.equal(hidden.boss,true);
  assert.equal(hidden.champion,true);
  assert.equal((await call('start',first)).catch.name,start.catch.name);
  const saved=await call('saveCatch',first);
  assert.equal(saved.nextFight.name,hidden.name);
  assert.equal(saved.nextFight.roadPlayId,first);
  assert.equal((await call('saveCatch',first)).nextPlayId,saved.nextPlayId);
  assert.equal(state().trips[first],undefined);
  assert.equal(RPG.current(state()).xp,xp+2);
  const boss=await call('saveCatch',saved.nextPlayId);
  assert.equal(boss.roadPlayId,first);
  assert.equal((await call('saveCatch',saved.nextPlayId)).roadPlayId,first);
  assert.equal(RPG.current(state()).xp,xp+5);
  assert.equal(state().stamina,0);
  assert.equal(Object.keys(state().trips).length,0);
  assert.deepEqual(writes,['start','saveCatch','saveCatch']);
});

test('a two-mega crossing persists both tiers and pays each five-XP catch once',async()=>{
  const {call,state,writes}=setup(85,()=>.001);
  const id=crypto.randomUUID(),xp=RPG.current(state()).xp;
  const start=await call('start',id);
  assert.equal(start.catch.mega,true);
  assert.equal(start.catch.champion,true);
  assert.equal(start.catch.boss,false);
  const stage=await call('saveCatch',id);
  assert.equal(stage.nextFight.mega,true);
  assert.equal(stage.nextFight.boss,true);
  assert.equal((await call('saveCatch',id)).nextPlayId,stage.nextPlayId);
  assert.equal(RPG.current(state()).xp,xp+5);
  await call('saveCatch',stage.nextPlayId);
  await call('saveCatch',stage.nextPlayId);
  assert.equal(RPG.current(state()).xp,xp+10);
  assert.deepEqual(writes,['start','saveCatch','saveCatch']);
});

test('underlevel requests leave the last stamina and gear untouched',async()=>{
  for(const [location,level] of [['blackRoad',84],['blackSea',89]]){
    const {call,state,writes}=setup(level);
    const before=JSON.stringify(state());
    assert.match((await call('start',crypto.randomUUID(),location)).error,/입장/);
    assert.equal(JSON.stringify(state()),before);
    assert.equal(writes.length,0);
  }
});

test('a scheduled boss uses the same fight and receipt flow at its point',async()=>{
  const setupOptions={scylla:{species:'글라우코스',setting_id:crypto.randomUUID()}};
  const {call}=setup(85,()=>.3,setupOptions);
  const start=await call('start',crypto.randomUUID(),'scylla');
  assert.equal(start.catch.name,'글라우코스');
  assert.equal(start.catch.boss,true);
});

test('a scheduled Black Road boss keeps its second-stage identity and stays hidden until landing',async()=>{
  const setupOptions={blackRoad:{species:'글라우코스',setting_id:crypto.randomUUID()}};
  const {call}=setup(85,()=>.3,setupOptions);
  const id=crypto.randomUUID();
  const start=await call('start',id);
  assert.equal(start.catch.boss,false);
  assert.equal('nextFight' in start.catch,false);
  const landed=await call('saveCatch',id);
  assert.equal(landed.nextFight.name,'글라우코스');
  assert.equal(landed.nextFight.boss,true);
});
