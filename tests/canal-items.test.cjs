'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const load=()=>vm.runInNewContext(['model','fish','canal/species','auction-catalog']
 .map(file=>fs.readFileSync(path.join(__dirname,'../rpg',file+'.js'),'utf8')).join('\n')+
 ';({RPG,waters,profiles,AuctionCatalog})');
const {RPG,waters,profiles,AuctionCatalog}=load();
const kinds=['serpentBelt','pearlNecklace','ancientKnightRing','overlordHelm'];
const min=['serpentBelt_20_15_15_10_2','pearlNecklace_20_10_30_30','ancientKnightRing_15_70_20_10_5','overlordHelm_20_15_70_10_1_20'];
const max=['serpentBelt_40_35_35_20_5','pearlNecklace_40_20_70_50','ancientKnightRing_35_130_40_20_15','overlordHelm_40_35_130_20_3_40'];
const fixed=n=>()=>n;
function setup(lv=188){
 const s=RPG.fresh(),cmd=(...args)=>RPG.command(s,...args);
 cmd('create','nami');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(lv);
 return {s,c,cmd};
}
function draw(s,value,boss=false){
 let roll=0;
 return RPG.roll(s,'knightCanal',waters,profiles,()=>roll++?value:.5,false,fixed(.5),boss?'거대 바다뱀':null);
}
const canalLoot=item=>Array.from(item.kingdomDrops||[]).filter(id=>RPG.goods[id]?.canalKind);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);

test('canal gear rolls independent fields, validates every saved option and survives a fresh model',()=>{
 const reloaded=load().RPG;
 kinds.forEach((kind,i)=>{
  const spec=RPG.canalItems[kind];
  assert.equal(RPG.rollCanalItem(kind,fixed(0)),min[i]);
  assert.equal(RPG.rollCanalItem(kind,fixed(.99999)),max[i]);
  let j=0;
  const mixed=RPG.rollCanalItem(kind,()=>j++%2?.99999:0);
  assert.equal(mixed,[kind,...spec.ranges.map((pair,index)=>pair[index%2])].join('_'));
  assert.equal(j,spec.ranges.length);
  assert.ok(spec.options.includes('~'));
  const g=RPG.goods[mixed];
  assert.equal(g.level,188);assert.equal(g.art,kind);
  assert.equal(g.type,i===3?'hat':'acc');
  assert.ok(g.epic&&g.treasure);
  assert.equal(RPG.accessoryEffect(mixed),g.effect);
  assert.equal(reloaded.goods[mixed].effect,g.effect);
  const invalid=[kind,mixed+'_1',mixed.slice(0,mixed.lastIndexOf('_')),mixed.replace('_','_0'),
   'forge8_'+mixed,'lab_lab_'+mixed,'lab_forge2_'+mixed,'forge2_forge3_'+mixed];
  spec.ranges.forEach(([lo,hi],index)=>{
   for(const n of [lo-1,hi+1]){
    const parts=mixed.split('_');parts[index+1]=n;
    invalid.push(parts.join('_'));
   }
  });
  for(const id of invalid){
   assert.equal(Object.hasOwn(RPG.goods,id),false,id);
   assert.equal(RPG.requestKey(id),null,id);
   assert.equal(RPG.grantItemKey(id),null,id);
  }
 });
 assert.throws(()=>RPG.rollCanalItem('serpentLeather'));
});

test('ordinary canal hooks have three independent final chances, including both fish of a double hit',()=>{
 const {s,c}=setup();
 for(const [value,count] of [[.0015,0],[.001499,1],[.001,1],[.000999,2],[.0005,2],[.000499,3]]){
  const ticket=draw(s,value);
  assert.ok(!ticket.boss);
  assert.deepEqual(canalLoot(ticket),min.slice(1,1+count));
  assert.ok(!ticket.kingdomDrops?.includes('serpentLeather'));
 }
 c.slots[0]=max[1];
 assert.deepEqual(canalLoot(draw(s,.0016)),min.slice(1,3));
 c.slots[0]=null;
 c.jig='lureJig';c.bag.lureJig=1;
 const ticket=draw(s,0);
 assert.ok(ticket.doubleHit);
 assert.deepEqual(canalLoot(ticket),min.slice(1));
 assert.deepEqual(canalLoot(ticket.secondFish),min.slice(1));
 for(const id of min)assert.equal(c.bag[id],undefined);
 RPG.land(s,JSON.parse(JSON.stringify(ticket)),()=>assert.fail('loot rerolled at landing'));
 assert.equal(s.canalUnlocked,undefined);
 for(const id of min.slice(1))assert.equal(c.bag[id],2);
});

test('only landing the boss opens the gate, and each success grants exactly one bound scrap',()=>{
 const {s,c,cmd}=setup();
 const ticket=draw(s,0,true);
 assert.equal(ticket.name,'거대 바다뱀');
 assert.ok(ticket.boss&&ticket.ultra&&!ticket.doubleHit);
 assert.deepEqual(canalLoot(ticket),[]);
 assert.equal(s.canalUnlocked,undefined);
 assert.equal(c.bag.serpentLeather,undefined);
 RPG.land(s,ticket);
 assert.equal(s.canalUnlocked,true);
 assert.equal(c.bag.serpentLeather,1);
 RPG.land(s,draw(s,.99999,true));
 assert.equal(c.bag.serpentLeather,2);
 assert.equal(RPG.requestKey('serpentLeather'),null);
 assert.equal(RPG.marketCategory('serpentLeather'),null);
 assert.throws(()=>cmd('sell','serpentLeather',1));
 cmd('create','robin');
 assert.equal(RPG.current(s).bag.serpentLeather,2);
 assert.equal(s.canalUnlocked,true);
});

test('Zod validates all inputs before a repeatable craft, charging five scraps and 100,000 coins',()=>{
 const {s,c,cmd}=setup(187);
 const craft=n=>cmd('canalCraft','serpentBelt',null,fixed(n));
 c.coins=200000;c.bag.serpentLeather=10;
 assert.throws(()=>craft(0),/188/);
 c.xp=RPG.xpForLevel(188);
 for(const wrong of ['pearlNecklace',min[0],null])assert.throws(()=>cmd('canalCraft',wrong));
 assert.equal(c.coins,200000);assert.equal(c.bag.serpentLeather,10);
 s.canalUnlocked=true;
 assert.equal(craft(0),min[0]);
 assert.equal(c.bag.serpentLeather,5);assert.equal(c.coins,100000);
 c.coins--;
 assert.throws(()=>craft(0),/코인/);
 assert.equal(c.bag.serpentLeather,5);c.coins++;
 assert.equal(craft(.99999),max[0]);
 assert.equal(c.bag[min[0]],1);assert.equal(c.bag[max[0]],1);
 assert.equal(c.bag.serpentLeather,0);assert.equal(c.coins,0);
 assert.throws(()=>craft(0),/가죽조각/);
 assert.equal(s.canalUnlocked,true);
});

test('level and one-per-kind guards survive different rolls, upgrades, transfer and presets',()=>{
 const {s,c,cmd}=setup(187);
 min.forEach((id,i)=>{
  c.bag[id]=1;
  assert.throws(()=>cmd('equip',id,i),/레벨/);
 });
 c.xp=RPG.xpForLevel(188);
 min.forEach((id,i)=>cmd('equip',id,i));
 assert.equal(c.hat,min[3]);assert.equal(c.slots[3],null);
 max.slice(0,3).forEach(id=>{
  const key='forge3_lab_'+id;
  c.bag[key]=1;
  assert.throws(()=>cmd('equip',key,3),/1개/);
 });
 cmd('create','robin');
 const next=RPG.current(s);next.xp=RPG.xpForLevel(188);
 cmd('transfer',min[0],{from:c.hero,slot:1});
 cmd('transfer',min[3],{from:c.hero});
 assert.equal(c.hat,null);assert.equal(c.slots[0],null);
 assert.equal(next.hat,min[3]);assert.equal(next.slots[1],min[0]);
 cmd('saveEquipmentPreset',next.hero,2);
 next.xp--;RPG.poolInventory(s);
 assert.equal(next.hat,null);assert.equal(next.slots[1],null);
 assert.equal(next.equipmentPresets[2].hat,null);assert.equal(next.equipmentPresets[2].slots[1],null);
 assert.equal(next.bag[min[3]],1);
});

test('stat totals, counter guards, discovery, health kit and active effects use the actual rolls',()=>{
 const {c}=setup();
 const stats=RPG.stats(c),limit=RPG.rodLimit(c);
 assert.deepEqual({...RPG.canalEffects(c)},{shedSeconds:0,blessing:0,strike:0,firstRush:0});
 function equip(keys){
  c.slots=keys.slice(0,3);c.hat=keys[3];
  return RPG.canalEffects(c);
 }
 assert.deepEqual({...equip(min)},{shedSeconds:2,blessing:.30,strike:.05,firstRush:.20});
 const kit=equip(max);
 assert.deepEqual({...kit},{shedSeconds:5,blessing:.50,strike:.15,firstRush:.40});
 assert.deepEqual(RPG.healthEquipment(c).canal,kit);
 assert.equal(RPG.healthEquipment(c).heal10,20);
 near(RPG.crystalStats(c).reflectGuard,1-.8**3);
 near(RPG.encounterBonuses(c).bonus,1.7);
 near(RPG.rodLimit(c),limit*1.4);
 const worn=RPG.stats(c),fight=RPG.fightStats(c);
 near(worn.hook,stats.hook+.35);near(worn.wind,stats.wind*1.35);
 assert.equal(worn.maxHealth,Math.round(stats.maxHealth*1.4*1.4));
 near(fight.keeperMaxRecovery,1.4);near(fight.rushTension,.65);near(fight.dragDistance,.65);
 const power=RPG.powerHookMax(c,{ultra:true});
 assert.equal(power.bonus,260);near(power.cap,.28);
 const improved=equip(max.map(id=>'forge7_lab_'+id));
 assert.deepEqual({...improved},{shedSeconds:5,blessing:.70,strike:.27,firstRush:.72});
 assert.equal(RPG.powerHookMax(c,{ultra:true}).cap,power.cap);
 near(RPG.crystalStats(c).reflectGuard,1-.8**3);
 assert.equal(RPG.healthEquipment(c).heal10,36);
});

test('admin grants, news, mail, trade, forge and research preserve the exact item including the hat',()=>{
 max.forEach((id,i)=>{
  const {s,c,cmd}=setup();
  const slot=i===3?'hat':'acc'+i,category=i===3?'gear':'acc';
  assert.equal(RPG.grantItemKey(id,7),'forge7_'+id);
  assert.equal(RPG.marketCategory(id),category);
  assert.equal(RPG.canAnnounceItem(id),true);
  assert.equal(AuctionCatalog.quote(id),null);
  assert.equal(RPG.soldInShop(RPG.goods[id]),false);
  c.bag[id]=1;c.bag.forgeStone=30;c.coins=1000000;
  assert.throws(()=>cmd('buy',id));
  const match=RPG.requestKey(id);
  assert.equal(match,'want_'+kinds[i]);
  assert.equal(RPG.requestKey(min[i]),match);
  assert.equal(RPG.marketCategory(match),category);
  const listing=RPG.requestCatalog().find(g=>g.id===match);
  assert.equal(listing.name,RPG.goods[id].name);
  assert.equal(listing.artId,min[i]);
  assert.ok(listing.description.includes(RPG.canalItems[kinds[i]].options));
  assert.equal(RPG.requestStock(s,match)[0].id,id);
  cmd('equip',id,i);
  assert.equal(RPG.requestStock(s,match).length,0);
  assert.equal(RPG.forgeTargets(s).find(row=>row.id===id).slot,slot);
  const upgraded=cmd('forge',id,slot,fixed(0)).newId;
  assert.equal(upgraded,'forge1_'+id);
  const lab=cmd('enhanceLab',upgraded,slot);
  assert.equal(lab,'forge1_lab_'+id);
  assert.equal(RPG.requestKey(lab),lab);
  assert.equal(RPG.marketCategory(lab),category);
  assert.equal(RPG.baseId(lab),id);
  assert.equal(RPG.goods[lab].art,kinds[i]);
  assert.equal(RPG.goods[lab].enhancementRate,1.248);
  assert.equal(i===3?c.hat:c.slots[i],lab);
  assert.equal(c.bag[lab],1);assert.equal(c.bag[id],0);
  assert.ok(!c.wornStock[lab]);
 });
});

test('forge comparison lists every rolled option and keeps fixed rolls unchanged',()=>{
 const rows=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../rpg/port/shops.js'),'utf8')+';forgeItemStats',{RPG});
 const fixed=new Set(['카운터 무효 확률','탈피 면역 시간','MAX 확률 상한']);
 for(const [i,id] of max.entries()){
  const before=new Map(rows(id)),after=new Map(rows('forge7_lab_'+id));
  assert.equal(before.size,RPG.canalItems[kinds[i]].ranges.length);
  assert.equal(after.size,before.size);
  for(const [label,value] of before){
   assert.ok(after.has(label),label);
   assert.equal(value===after.get(label),fixed.has(label),label);
  }
 }
 assert.equal(new Map(rows('forge7_lab_'+max[3])).get('첫 돌진력'),'−72%');
});
