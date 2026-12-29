'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','kuwa/species','glacier/species','dark/species','dark/engine','poseidon/species','poseidon/chain'];
const {RPG,waters,profiles,DarkTrial}=runInNewContext(files.map(path=>
 readFileSync(join(__dirname,'../rpg',path+'.js'),'utf8')).join('\n')+'\n;({RPG,waters,profiles,DarkTrial})');
const loc='kuwaIsland',pool=waters[loc];
function setup(level=130){
 const state=RPG.fresh();
 const cmd=(...args)=>RPG.command(state,...args);
 cmd('create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 const cast=(rand=()=>.5,spot=loc,boss=null,grade=()=>.5)=>RPG.roll(state,spot,waters,profiles,rand,false,grade,boss);
 return {state,c,cast,cmd};
}
test('all 50 species including slot zero are ordinary fish and level is the only story gate',()=>{
 const low=setup(129);
 low.c.bag.kuwaJig=1;
 assert.throws(()=>low.cast(),/130/);
 assert.throws(()=>RPG.spendKuwaJig(low.state),/130/);
 assert.equal(low.c.bag.kuwaJig,1);
 assert.equal(new Set(pool).size,50);
 assert.equal(pool.length,50);
 for(const [i,name] of pool.entries()){
  const {state,c,cast}=setup();
  assert.equal(RPG.crystalGateLock(state,loc),'');
  assert.equal(RPG.bossChance(c,loc),0);
  assert.throws(()=>cast(undefined,loc,name),/보스/);
  const rolls=[0,(i+.5)/pool.length]; // Zero boss draw, select the species, then use neutral rolls.
  const f=cast(()=>rolls.shift()??.5);
  assert.equal(f.name,name);
  assert.ok(f.kg>0&&f.cm>0&&!f.boss&&!f.champion&&!f.mega&&!f.ultra);
  assert.equal(RPG.catchXp(f),1);
  RPG.land(state,f);
  assert.ok(c.seen[loc+'/'+name]);
 }
});
test('Kuwa uses the 20% champion check only for large or trophy fish',()=>{
 const {cast}=setup();
 for(const [large,trophy,champion,expected] of [
  [.5,.5,0,false],[.05,.5,.199999,true],[.05,.5,.20,false],[.5,.001,.199999,true],[.5,.001,.20,false]
 ]){
  const rolls=[0,.5,large,trophy,.5,champion];
  const f=cast(()=>rolls.shift()??.5);
  assert.equal(f.boss,false);
  assert.equal(f.champion,expected);
 }
});
test('Kuwa rolls Mega at 6% and Ultra at 1.5%, with the pendant doubling each grade reward',()=>{
 for(const [draw,grade,xp] of [[0,'mega',5],[.059999,'mega',5],[.06,'ultra',10],[.074999,'ultra',10],[.075,'normal',1],[.5,'champion',2]]){
  for(const factor of [1,2]){
   const {state,c,cast}=setup();
   if(factor===2)c.slots[0]='kuwaPendant';
   const before=c.xp;
   const f=cast(()=>grade==='champion'?.05:.5,loc,null,()=>draw);
   assert.equal(f.boss,false);
   assert.equal(!!f.mega,grade==='mega');
   assert.equal(!!f.ultra,grade==='ultra');
   assert.equal(f.champion,grade==='champion');
   assert.equal(f.price,RPG.fishPrice(f,factor));
   assert.equal(RPG.catchXp(f),xp*factor);
   c.slots.fill(null);
   RPG.land(state,JSON.parse(JSON.stringify(f)));
   assert.equal(c.xp-before,xp*factor);
  }
 }
});
test('a Kuwa double hit rolls the rush grade on the lead fish only',()=>{
 const {state,c,cast}=setup();
 c.jig='kuwaTreasure';c.slots=['kuwaPendant',null,null,null];
 const before=c.xp,f=cast(()=>.29,loc,null,()=>.065);
 assert.ok(f.doubleHit&&f.ultra);
 assert.ok(!f.secondFish.boss&&!f.secondFish.mega&&!f.secondFish.ultra);
 RPG.land(state,f);
 assert.equal(c.xp-before,22);
 assert.equal(c.count,2);
});
test('five fruits make exactly two casts, without stamina, gear or permanent treasure deductions',()=>{
 const {state,c,cmd,cast}=setup();
 state.stamina=0;c.bag.kuwaTreasure=1;
 cmd('equip','kuwaTreasure',0);
 assert.throws(()=>RPG.spendKuwaJig(state),/쿠와 지그/);
 c.bag.kuwaFruit=5;
 assert.equal(cmd('kuwaExchange','kuwaJig'),'kuwaJig');
 assert.equal(c.bag.kuwaFruit,0);
 assert.equal(RPG.spendKuwaJig(state),1);
 cast(); // Missed fish: no land() and no refund.
 assert.equal(RPG.spendKuwaJig(state),0);
 RPG.land(state,cast());
 assert.throws(()=>RPG.spendKuwaJig(state),/쿠와 지그/);
 assert.equal(state.stamina,0);
 assert.equal(c.jig,'kuwaTreasure');
 assert.equal(c.bag.kuwaTreasure,1);
 assert.equal(c.slots[0],null);
 c.bag.kuwaFruit=100;cmd('kuwaExchange','kuwaJig',20);
 assert.equal(c.bag.kuwaJig,40);
 assert.equal(c.bag.kuwaFruit,0);
});
test('exchanges validate every input before spending and mark each individual crafter once',()=>{
 const {state,c,cmd}=setup(129);
 c.bag.kuwaFruit=200;
 const exchange=(id='kuwaPendant',n)=>cmd('kuwaExchange',id,n);
 assert.throws(()=>exchange(),/130/);
 c.xp=RPG.xpForLevel(130);
 for(const invalid of [0,-1,1.5,'1',NaN,Infinity,Number.MAX_SAFE_INTEGER,41])assert.throws(()=>exchange('kuwaJig',invalid));
 for(const id of ['kuwaTreasure','kuwaFruit','__proto__',null])assert.throws(()=>exchange(id));
 assert.throws(()=>exchange('kuwaPendant',2));
 c.bag.kuwaJig=Number.MAX_SAFE_INTEGER;
 assert.throws(()=>exchange('kuwaJig'));
 assert.equal(c.bag.kuwaFruit,200);
 assert.equal(exchange(),'kuwaPendant');
 assert.throws(()=>exchange(),/한 번/);
 assert.equal(c.bag.kuwaFruit,100);
 cmd('create','robin');
 const second=RPG.current(state);
 second.xp=RPG.xpForLevel(130);
 exchange();
 assert.equal(second.bag.kuwaPendant,2);
 assert.equal(second.bag.kuwaFruit,0);
 cmd('select','nami');
 assert.throws(()=>exchange(),/한 번/);
});
test('account-bound seed lures, fruit and upgraded pendants cannot be sold, mailed or requested',()=>{
 const {state,c,cmd}=setup();
 const ids=['kuwaFruit','kuwaJig','kuwaPendant','lab_kuwaPendant','forge7_lab_kuwaPendant'];
 const catalog=RPG.requestCatalog().map(item=>item.id);
 for(const id of ids){
  c.bag[id]=1;
  assert.equal(RPG.requestKey(id),null);
  assert.equal(RPG.marketCategory(id),null);
  assert.ok(!catalog.includes(id));
  assert.equal(RPG.requestStock(state,id).length,0);
  for(const op of ['buy','sell','papaSell','papaBuy'])assert.throws(()=>cmd(op,id));
  assert.equal(c.bag[id],1);
 }
 for(const id of ['kuwaTreasure']){
  c.bag[id]=1;
  assert.equal(RPG.requestKey(id),id);
  assert.equal(RPG.marketCategory(id),'gear');
  assert.equal(RPG.requestStock(state,id).length,1);
 }
});
test('only the pendant can be upgraded alongside the permanent jig',()=>{
 const {c,cmd,cast,state}=setup();
 c.bag.kuwaTreasure=1;cmd('equip','kuwaTreasure');
 for(const [i,id] of RPG.kuwaAccessories.entries()){
  assert.ok(RPG.goods[id].epic);
  c.bag[id]=2;c.bag['forge7_'+id]=1;
  cmd('equip',id,i);
  assert.throws(()=>cmd('equip',id,3),/1개/);
  assert.throws(()=>cmd('equip','forge7_'+id,3),/1개/);
 }
 assert.equal(RPG.fishSaleRate(c,loc),2.2);
 assert.equal(RPG.fishSaleRate(c,'glacierRoad'),1.2);
 assert.equal(RPG.doubleHitChance(c),.30);
 for(const [i,id] of RPG.kuwaAccessories.entries())cmd('equip','forge7_'+id,i);
 assert.equal(RPG.fishSaleRate(c,loc),2.7);
 assert.equal(RPG.fishSaleRate(c,'glacierRoad'),1.2);
 assert.equal(RPG.doubleHitChance(c),.30);
 assert.equal(RPG.catchXp(cast()),2);
 assert.equal(RPG.catchXp(cast(undefined,'glacierRoad')),2);
 c.xp=RPG.xpForLevel(129);RPG.poolInventory(state);
 assert.ok(c.slots.every(id=>!id));
});
test('paired catch, book and pet settle using the issued ticket even after a loadout change',()=>{
 const {state,c,cast}=setup();
 c.jig='kuwaTreasure';c.slots=['kuwaPendant',null,'a6',null];
 c.pets={active:'kkul',owned:{kkul:1},food:0};c.book=4;
 const xp=c.xp,f=cast(()=>.29);
 assert.ok(f.doubleHit);
 assert.equal(RPG.hitStrengthMultiplier(f.doubleHit),1.5);
 for(const item of RPG.landedFish(f)){
  assert.equal(item.price,RPG.fishPrice(item,2.2));
  assert.equal(RPG.catchXp(item),2);
 }
 c.slots.fill(null);
 RPG.land(state,JSON.parse(JSON.stringify(f)));
 assert.equal(c.xp-xp,6);assert.equal(c.book,6);
 assert.equal(c.pets.xp.kkul,6);
 assert.equal(c.count,2);
});
test('baseline 0.075% is an independent roll per Kuwa fish, with 15x discovery cap and common loot',()=>{
 for(const [gear,rate] of [[{},.00075],[{boots:'captainBoots'},.0015],
  [{boots:'captainBoots',wing:'wisdom',jig:'rainbowJig',slots:['keeperScale','whaleEye','metalNecklace','a2']},.01125]]){
  const {c,cast}=setup();Object.assign(c,gear);
  assert.ok(!cast(()=>rate).kingdomDrops?.includes('kuwaTreasure'));
  assert.ok(cast(()=>rate-1e-8).kingdomDrops.includes('kuwaTreasure'));
 }
 const {state,c,cast}=setup();
 c.jig='lureJig';
 const f=cast(()=>0);
 assert.equal(f.drop,'a0');
 assert.ok(f.doubleHit);
 assert.equal(c.bag.kuwaTreasure,undefined);
 RPG.land(state,f);
 assert.equal(c.bag.kuwaTreasure,2);
 assert.equal(c.bag.christopherRing,2);
 assert.equal(c.bag.forgeStone,2);
 assert.equal(c.bag.a0,1);
});
test('one exclusive jig draw, original solo-only encounters preserved, all eligible points benefit',()=>{
 const {c,cast}=setup();
 c.jig='kuwaTreasure';c.slots=[null,'kuwaPendant'];
 assert.equal(cast(()=>.3).doubleHit,false);
 c.jig='lureJig';
 assert.equal(RPG.doubleHitChance(c),.1);
 c.jig='kuwaTreasure';
 assert.equal(cast(()=>.29999).doubleHit,true);
 assert.equal(cast(()=>.4).doubleHit,false);
 assert.equal(cast(()=>.29,'fishing').doubleHit,true);
 assert.equal(cast(()=>.29,'glacierRoad','범고래').doubleHit,false);
 assert.equal(cast(()=>.29,'poseidonSea').doubleHit,false);
 const forced=cast(()=>.5,'scylla','스킬라');
 assert.equal(forced.coinBagCoins,1200);
 const {dark}=cast(()=>.29,'darkSea');
 assert.equal(dark.price,1.2);
 let pairs=0;
 for(let i=0;i<500;i++)if(DarkTrial.create({...dark,seed:i*3010403>>>0}).fish.doubleHit)pairs++;
 assert.ok(pairs>110&&pairs<190,'double hits in timed trial '+pairs);
});
test('Kuwa permanent jig migration is idempotent and leaves occupied jigs and unrelated inventory intact',()=>{
 for(const prior of ['lureJig',null,'kuwaTreasure']){
  const {state,c,cmd}=setup();
  const old='forge6_kuwaTreasure';
  Object.assign(c.bag,{[old]:1,kuwaJig:152,kuwaPendant:1,lureJig:1});
  c.slots=[old,'kuwaPendant',null,null];c.jig=prior;
  c.equipmentPresets={1:{jig:prior,slots:c.slots.slice()},2:{jig:null,slots:c.slots.slice()}};
  state.tradeLocks={[old]:true};
  for(let i=0;i<2;i++){
   RPG.poolInventory(state);
   assert.equal(c.jig,prior||'kuwaTreasure');
   assert.equal(c.bag.kuwaTreasure,1);assert.equal(c.bag.kuwaJig,152);
   assert.equal(c.bag[old],undefined);assert.equal(state.tradeLocks.kuwaTreasure,true);
   assert.equal(c.slots[0],null);assert.equal(c.slots[1],'kuwaPendant');
   assert.equal(c.equipmentPresets[1].slots[0],null);
   assert.equal(c.equipmentPresets[1].jig,c.jig);
   assert.equal(c.equipmentPresets[2].jig,'kuwaTreasure');
   assert.equal(c.equipmentPresets[2].slots[1],'kuwaPendant');
   assert.equal(RPG.doubleHitChance(c),prior==='lureJig'?.1:.3);
  }
  cmd('equip','kuwaTreasure');
  assert.equal(RPG.doubleHitChance(c),.3);assert.equal(RPG.fishSaleRate(c,'fishing'),1.2);
  assert.equal(RPG.goods.kuwaTreasure.type,'jig');
  assert.equal(RPG.goods[old],undefined);
  assert.ok(!RPG.forgeTargets(state).some(t=>t.id==='kuwaTreasure'));
  assert.throws(()=>cmd('forge','kuwaTreasure',null));
  cmd('unequip','kuwaTreasure');assert.equal(c.jig,null);
  assert.equal(RPG.fishSaleRate(c,'fishing'),1);assert.equal(RPG.doubleHitChance(c),0);
 }
});
