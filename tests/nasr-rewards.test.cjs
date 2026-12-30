'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const model=read('rpg/model.js'),species=read('rpg/nasr/species.js');
const {RPG,waters,profiles,AuctionCatalog}=vm.runInNewContext([model,read('rpg/fish.js'),species,read('rpg/auction-catalog.js'),
 '({RPG,waters,profiles,AuctionCatalog})'].join('\n'));
const point='nasrSea',boss='심해의 폭군 자하크',gift='nasrNecklace';
function hero(s,id,lv=191){
 RPG.command(s,'create',id);
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(lv);
 return c;
}
function reload(s){
 const copy=JSON.parse(JSON.stringify(s));
 RPG.poolInventory(copy);
 return copy;
}
function draw(s,first=.5,rest=.5,force=null){
 let i=0;
 return RPG.roll(s,point,waters,profiles,()=>i++?rest:first,false,()=>0,force);
}
function noDrops(f){
 for(const item of RPG.landedFish(f)){
  assert.ok(!item.kingdomDrops?.length&&!item.drop&&!item.extraDrop&&!item.gemPouch&&!item.papaPass);
  assert.ok(item.price>0&&item.cm>0&&item.kg>0);
 }
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);

test('server and browser use the same Lv.191 roster, quest and equipment rules',()=>{
 const edge=read('supabase/functions/baba-game-rpg/index.ts');
 assert.ok(edge.includes(model.trim()));
 assert.ok(edge.includes(species.trim()));
 const {selectableBosses}=vm.runInNewContext(edge.slice(0,edge.indexOf('import { createClient }'))+
  edge.slice(edge.indexOf('const profiles ='),edge.indexOf('const resetTime='))+';({selectableBosses})');
 assert.deepEqual(Array.from(selectableBosses[point]),[boss]);
});

test('Lv.191 opens 50 champions even at the lowest grade draw, no common or global loot on either hook',()=>{
 const s=RPG.fresh(),c=hero(s,'nami',190);
 assert.throws(()=>draw(s),/Lv.191/);
 c.xp=RPG.xpForLevel(191);
 assert.equal(RPG.pointLevelLock(c,point),'');
 assert.equal(waters[point].length,51);
 assert.equal(RPG.forgeStoneChance(point),0);
 assert.equal(RPG.christopherRingChance(point,100),0);
 assert.equal(RPG.rollCursedGear(point,100,()=>0),undefined);
 for(const [i,name] of waters[point].slice(1).entries()){
  const f=draw(s,.03,(i+.5)/50);
  assert.equal(f.name,name);
  assert.ok(f.champion&&!f.boss&&!f.ultra&&!f.mega&&!f.zahhak);
  noDrops(f);
 }
 c.jig='lureJig';c.bag.lureJig=1;
 const pair=draw(s,.03,0);
 assert.ok(pair.doubleHit&&pair.champion&&pair.secondFish.champion);
 assert.ok(!pair.secondFish.boss&&!pair.secondFish.mega&&!pair.secondFish.ultra);
 noDrops(pair);
 const bag=JSON.stringify(c.bag);
 RPG.land(s,pair);
 assert.equal(c.nasrQuest,undefined);
 assert.equal(JSON.stringify(c.bag),bag);
 assert.equal(c.fish.length,2);
});

test('Zahhak takes the solo Ultra slot at 3%, scales with lure bonuses and stays within 48–80 metres',()=>{
 const s=RPG.fresh(),c=hero(s,'nami');
 near(RPG.bossChance(c,point),.03);
 c.jig='jBoss';
 near(RPG.bossChance(c,point),.039);
 c.jig='lureJig';c.bag.lureJig=1;
 assert.throws(()=>draw(s,.5,.5,waters[point][1]),/보스/);
 for(const [value,cm] of [[0,4800],[.999999,8000]]){
  const f=draw(s,.029999,value);
  assert.equal(f.name,boss);
  assert.ok(f.boss&&f.zahhak&&f.ultra&&f.large&&f.giantBoss);
  assert.ok(!f.champion&&!f.mega&&!f.overload&&!f.doubleHit&&!f.secondFish);
  assert.equal(f.cm,cm);
  assert.equal(f.counterChance,.5);
  near(f.rushPower,3.456*1.1*1.15);
  near(f.endurance,1.2*1.25);
  noDrops(f);
 }
 assert.equal(draw(s,.5,.5,boss).name,boss);
 assert.equal(c.nasrQuest,undefined);
});

test('only a landed boss gives the angler a durable claim, payment checks the entire balance and cannot repeat',()=>{
 let s=RPG.fresh(),c=hero(s,'nami');
 const claim=()=>RPG.command(s,'claimNasr','nami');
 c.seen[point+'/'+boss]=true;
 const f=draw(s,0,0);
 assert.throws(claim,/자하크/);
 hero(s,'luffy');
 RPG.land(s,f);
 assert.equal(c.nasrQuest,'pending');
 assert.equal(RPG.current(s).nasrQuest,undefined);
 assert.equal(RPG.current(s).bag[gift],undefined);
 assert.throws(claim);
 assert.throws(()=>RPG.command(s,'claimNasr','luffy'));
 s=reload(s);RPG.command(s,'select','nami');c=RPG.current(s);
 assert.equal(c.coins,0);
 assert.equal(c.nasrQuest,'pending');
 RPG.land(s,draw(s,0));
 assert.equal(c.bag[gift],undefined);
 c.coins=2147483647-20000000+1;
 assert.throws(claim,/한도/);
 assert.equal(c.nasrQuest,'pending');
 assert.equal(c.bag[gift],undefined);
 c.coins--;
 assert.equal(claim(),gift);
 assert.equal(c.coins,2147483647);
 assert.equal(c.bag[gift],1);
 assert.equal(c.nasrQuest,'claimed');
 s=reload(s);c=RPG.current(s);
 RPG.land(s,draw(s,0));
 assert.throws(claim,/이미/);
 assert.equal(c.bag[gift],1);
 assert.equal(c.coins,2147483647);
});

test('the gift follows its own hero, including their inactive equipment presets and save migration',()=>{
 let s=RPG.fresh();
 const cmd=(...args)=>RPG.command(s,...args);
 hero(s,'nami');
 RPG.land(s,draw(s,0));cmd('claimNasr','nami');
 cmd('equip',gift,0);
 cmd('switchPreset','nami',2);
 assert.ok(!RPG.hasNasrNecklace(RPG.current(s)));
 const other=hero(s,'luffy');
 // Legacy shared inventory and stale preset references cannot confer ownership.
 other.bag[gift]=10;other.slots[2]=gift;
 cmd('saveEquipmentPreset','luffy',1);
 s.pendingBag={[gift]:1};
 s=reload(s);
 const luffy=RPG.current(s);
 assert.equal(luffy.bag[gift],undefined);
 assert.ok(!RPG.hasNasrNecklace(luffy));
 assert.equal(luffy.equipmentPresets[1].slots[2],null);
 assert.throws(()=>cmd('equip',gift,2));
 assert.throws(()=>cmd('transfer',gift,{from:'nami',slot:2}));
 assert.equal(s.crew.nami.equipmentPresets[1].slots[0],gift);
 cmd('select','nami');cmd('switchPreset','nami',1);
 assert.ok(RPG.hasNasrNecklace(RPG.current(s)));
 cmd('select','luffy');
 assert.equal(luffy.bag[gift],undefined);
 assert.throws(()=>cmd('transfer',gift,{from:'nami',slot:1}));
 RPG.land(s,draw(s,0));cmd('claimNasr','luffy');cmd('equip',gift,1);
 assert.equal(luffy.coins,40000000);
 for(const name of ['nami','luffy']){
  s=reload(s);cmd('select',name);
  const c=RPG.current(s);
  assert.equal(c.bag[gift],1);
  assert.equal(RPG.wearers(s,gift).length,1);
  assert.equal(RPG.wearers(s,gift)[0],c);
  assert.ok(Object.values(s.crew).every(RPG.hasNasrNecklace));
  assert.throws(()=>cmd('equip',gift,3));
  assert.throws(()=>cmd('claimNasr',name));
 }
});

test('fixed personal gift cannot be granted, upgraded, sold, transferred or listed',()=>{
 const s=RPG.fresh(),c=hero(s,'nami');
 RPG.land(s,draw(s,0));RPG.command(s,'claimNasr','nami');
 const item=RPG.goods[gift];
 assert.equal(item.name,'알라의 보살핌');
 assert.ok(item.bound&&item.fixedOptions);
 assert.equal(RPG.accessoryEffect(gift),item.effect);
 assert.equal(RPG.grantItemKey(gift),null);
 assert.equal(RPG.grantItemKey(gift,1),null);
 assert.equal(AuctionCatalog.quote(gift),null);
 assert.equal(RPG.marketCategory(gift),null);
 assert.equal(RPG.requestKey(gift),null);
 assert.ok(!Object.hasOwn(RPG.goods,'lab_'+gift));
 assert.ok(!Object.hasOwn(RPG.goods,'forge1_'+gift));
 for(const op of ['sell','buy','papaBuy','papaSell','delete','forge','enhanceLab','transfer','setTradeLock'])
  assert.throws(()=>RPG.command(s,op,gift,1),op);
 assert.equal(c.bag[gift],1);
 assert.equal(c.coins,20000000);
});

test('equipping the necklace boosts HP, MAX recovery and cap and grants one guard per fight',()=>{
 const s=RPG.fresh(),c=hero(s,'nami');
 RPG.land(s,draw(s,0));RPG.command(s,'claimNasr','nami');
 const stats=RPG.stats(c),fight=RPG.fightStats(c),power=RPG.powerHookMax(c,{ultra:true});
 RPG.command(s,'equip',gift,0);
 assert.equal(RPG.stats(c).maxHealth,Math.round(stats.maxHealth*1.3));
 near(RPG.fightStats(c).keeperMaxRecovery,fight.keeperMaxRecovery*1.3);
 near(RPG.powerHookMax(c,{ultra:true}).cap,power.cap+.02);
 near(RPG.crystalStats(c).reflectGuard,.15);
 const first=RPG.healthEquipment(c);
 assert.ok(first.nasrGrace);
 first.nasrGrace=false;
 assert.ok(RPG.healthEquipment(c).nasrGrace);
 RPG.command(s,'clear',null,0);
 assert.ok(!RPG.healthEquipment(c).nasrGrace);
 assert.equal(RPG.stats(c).maxHealth,stats.maxHealth);
});

test('Edge retries return the same receipt and cannot create a claim from a client-provided catch',async()=>{
 const edge=read('supabase/functions/baba-game-rpg/index.ts');
 const handler=edge.slice(edge.indexOf("if(action==='oceanRank')"),edge.indexOf("if(action==='journal')"));
 const execute=vm.runInNewContext(`
  const member={id:'fixture',nickname:'fixture'},response=data=>data,uuid=/^[0-9a-f-]{36}$/;
  (async function execute(db,input,randomFraction){
   const action=input.action;
   ${handler}
  })
 `,{RPG,waters,profiles,day:'2026-12-22',crypto:globalThis.crypto});
 let state=RPG.fresh(),revision=0;
 hero(state,'nami');state.staminaDay='2026-12-22';state.stamina=2;
 const receipts=new Map();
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
   const op={baba_rpg_start_with_boss:'start',baba_rpg_commit:args.op}[name];
   assert.ok(op,name);
   if(args.rev!==revision)return {error:{message:'RPG_CONFLICT'}};
   revision++;
   state=structuredClone(args.body);
   receipts.set(op+args.id,structuredClone(args.payload));
   return {data:args.payload};
  }
 };
 const call=(action,input,draw=.5)=>execute(db,{action,expectedHero:'nami',location:point,
  xpCurveVersion:RPG.xpCurveVersion,...input},()=>draw);
 const claim=(requestId=crypto.randomUUID(),expectedHero='nami')=>
  call('rpg',{op:'claimNasr',id:'nami',requestId,expectedHero});
 const ordinary=crypto.randomUUID(),playId=crypto.randomUUID();
 assert.ok((await call('start',{playId:ordinary})).catch.champion);
 await call('saveCatch',{playId:ordinary,catch:draw(state,0),nasrQuest:'pending'});
 assert.match((await claim()).error,/자하크/);
 assert.ok((await call('start',{playId},0)).catch.zahhak);
 assert.match((await claim()).error,/자하크/);
 const landed=await call('saveCatch',{playId});
 assert.equal(landed.rpg.crew.nami.nasrQuest,'pending');
 assert.equal((await claim(crypto.randomUUID(),'zoro')).error,'RPG_HERO_CHANGED');
 const requestId=crypto.randomUUID();
 const both=await Promise.all([claim(requestId),claim()]);
 assert.equal(both.filter(r=>r.crafted===gift).length,1);
 assert.match(both.find(r=>r.error).error,/이미/);
 const replay=await claim(requestId);
 assert.equal(replay.crafted,gift);
 assert.equal(replay.rpg.crew.nami.coins,20000000);
 assert.equal(replay.rpg.crew.nami.bag[gift],1);
 await call('saveCatch',{playId});
 assert.match((await claim()).error,/이미/);
 assert.equal(revision,5);
});

test('Cup replay retains the necklace recovery and cap from the frozen loadout without the live quest record',()=>{
 const generated=read('supabase/functions/baba-contest/rules.generated.ts');
 const server=vm.runInNewContext(generated.slice(0,generated.indexOf('const cors ='))+
  generated.slice(generated.indexOf('const ContestEngine='),generated.indexOf('export { RPG,'))+
  ';({RPG,ContestEngine})');
 const s=RPG.fresh(),c=hero(s,'nami');
 RPG.land(s,draw(s,0));RPG.command(s,'claimNasr','nami');RPG.command(s,'equip',gift,0);
 for(const mode of ['bingo','count']){
  const kit=server.ContestEngine.make(mode,123,1,c);
  assert.equal(kit.angler.nasrQuest,undefined);
  assert.equal(kit.angler.slots[0],gift);
  assert.equal(kit.maxHealth,RPG.stats(c).maxHealth);
  near(server.ContestEngine.create(kit).fight.keeperMaxRecovery,1.30);
  near(server.RPG.powerHookMax(kit.angler,{ultra:true}).cap,.27);
 }
});
