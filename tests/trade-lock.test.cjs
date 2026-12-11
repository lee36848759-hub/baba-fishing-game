const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const RPG = vm.runInNewContext(source('rpg/model.js') + '\nRPG');

function profile() {
  const s=RPG.fresh();
  RPG.command(s,'create','nami');
  return s;
}

test('trade locks survive character changes and protect only the selected epic variant', () => {
  const s=profile(), first=RPG.rollEpic('royalrod',()=>.95), second=RPG.rollEpic('royalrod',()=>.96);
  const c=RPG.current(s);
  Object.assign(c.bag,{[first]:3,[second]:1});
  RPG.command(s,'setTradeLock',first,true);
  RPG.command(s,'create','luffy');
  const restored=JSON.parse(JSON.stringify(s)), hero=RPG.current(restored);
  hero.xp=RPG.xpForLevel(70);
  RPG.command(restored,'equip',first);
  assert.equal(hero.rod,first);
  assert.deepEqual(Array.from(RPG.requestStock(restored,'want_rod_S'),row=>row.id),[second]);
  for(const op of ['sell','papaSell'])assert.throws(()=>RPG.command(restored,op,first,2),/거래 잠금/);
  assert.equal(hero.bag[first],3);
  RPG.command(restored,'setTradeLock',first,false);
  RPG.command(restored,'papaSell',first,2);
  assert.equal(hero.bag[first],1);
});

test('gem, pass and legacy equipment sales honor the same account locks',()=>{
  const s=profile(), c=RPG.current(s);
  c.bag.rubyGem=3;c.papaPasses=2;c.bag.ancientrod0=1;
  for(const id of ['rubyGem','papaPass','ancientrod1'])RPG.command(s,'setTradeLock',id,true);
  assert.throws(()=>RPG.command(s,'sellGem','rubyGem',2),/거래 잠금/);
  assert.throws(()=>RPG.command(s,'papaSell','ancientrod2',1),/거래 잠금/);
  assert.throws(()=>RPG.portTrade(s,'sellPass','',1,'2026-12-12'),/거래 잠금/);
  assert.equal(c.bag.rubyGem,3);assert.equal(c.papaPasses,2);assert.equal(c.coins,0);
  RPG.command(s,'setTradeLock','papaPass',false);
  RPG.portTrade(s,'sellPass','',1,'2026-12-12');
  assert.equal(c.coins,50);
});

test('market sales recheck locks after a revision conflict and honor receipts for completed requests',async()=>{
  const edge=source('supabase/functions/baba-game-rpg/index.ts');
  const start=edge.indexOf('for(let attempt=0;attempt<3;attempt++){',edge.indexOf('const matchKey='));
  const end=edge.indexOf('\n        }\n        const keys=',start);
  assert(start>0&&end>start);
  for(const op of ['post','fulfill'])for(const acknowledged of [false,true]){
    let reads=0,calls=0;
    const s=profile();RPG.current(s).bag.rubyGem=2;
    const read=async()=>{
      if(reads++)RPG.command(s,'setTradeLock','rubyGem',true);
      return {state:s,revision:reads};
    };
    const receipt={select(){return this},eq(){return this},async maybeSingle(){return {data:acknowledged?{}:null}}};
    const db={from:()=>receipt,rpc:async()=>{calls++;return {error:{message:'RPG_CONFLICT'}}}};
    const ctx={RPG,op,read,db,response:(body,status)=>({body,status}),item:'rubyGem',requestId:'request',member:{id:'m'},posting:op==='post',
      reverse:op==='fulfill',listing:'listing',matchKey:'rubyGem',input:{qty:1,price:20}};
    const result=await vm.runInNewContext('(async()=>{'+edge.slice(start,end)+'})()',ctx);
    assert.equal(calls,1);
    assert.equal(reads,2);
    if(acknowledged)assert.equal(result,undefined);
    else assert.equal(result.status,409);
  }
});
