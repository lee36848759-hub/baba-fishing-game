'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','auction-catalog','kuwa/species','dark/species','dark/engine','ocean/species','ocean/trial'];
const {RPG,waters,profiles,AuctionCatalog,DarkTrial,OceanTrial}=runInNewContext(files.map(path=>
 readFileSync(join(__dirname,'../rpg',path+'.js'),'utf8')).join('\n')+
 '\n;({RPG,waters,profiles,AuctionCatalog,DarkTrial,OceanTrial})');
const shirt='santaShirt',pants='santaPants';

function player(level=1){
 const state=RPG.fresh(),cmd=(...args)=>RPG.command(state,...args);
 state.pendingBag={[shirt]:1,[pants]:1};
 cmd('create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 const cast=(loc='fishing',draw=.5,boss=null)=>RPG.roll(state,loc,waters,profiles,()=>draw,false,()=>.5,boss);
 return {state,c,cmd,cast};
}

test('Santa gifts are shared from level 1, with no shop, auction, trade or upgrade path',()=>{
 const {state,c,cmd}=player();
 assert.equal(state.pendingBag,undefined);
 for(const [id,type] of [[shirt,'shirt'],[pants,'pants']]){
  const item=RPG.goods[id];
  assert.equal(item.type,type);
  assert.equal(item.level,1);
  assert.match(item.effect,/함께 착용.*20%.*오로라/);
  assert.equal(RPG.grantItemKey(id),id);
  assert.equal(RPG.grantItemKey(id,1),null);
  assert.equal(RPG.soldInShop(item),false);
  assert.equal(RPG.salePrice(item),0);
  assert.equal(AuctionCatalog.quote(id),null);
  assert.equal(RPG.marketCategory(id),null);
  for(const op of ['sell','papaSell','buy','papaBuy'])assert.throws(()=>cmd(op,id));
  assert.equal(c.bag[id],1);
  cmd('equip',id);
 }
 cmd('switchPreset',c.hero,2);
 assert.equal(RPG.hasSantaSet(c),false);
 cmd('switchPreset',c.hero,1);
 assert.equal(RPG.hasSantaSet(c),true);
 cmd('create','robin');
 const other=RPG.current(state);
 assert.equal(RPG.hasSantaSet(other),false);
 assert.throws(()=>cmd('equip',shirt));
 cmd('transfer',shirt,{from:c.hero});
 assert.equal(RPG.hasSantaSet(c),false);
 assert.equal(RPG.hasSantaSet(other),false);
 cmd('transfer',pants,{from:c.hero});
 assert.equal(RPG.hasSantaSet(other),true);
 for(const id of [shirt,pants])assert.equal(other.bag[id],1);
});

test('only the full outfit awards 20% at landing and neither piece alters combat or stored fish prices',()=>{
 for(const gear of [[],[shirt],[pants],[shirt,pants]]){
  const {c,state,cmd,cast}=player();
  const combat=()=>[RPG.stats(c),RPG.rodLimit(c),RPG.healthEquipment(c),RPG.fightStats(c)];
  const baseline=combat(),full=gear.length===2;
  for(const id of gear)cmd('equip',id);
  assert.equal(RPG.hasSantaSet(c),full);
  assert.deepEqual(combat(),baseline);
  const f=cast(),price=RPG.fishPrice(f);
  assert.equal(f.price,price*(f.bungman?2:1));
  assert.equal(f.coinBonus,full?Math.floor(price/5):0);
  assert.equal(c.coins,0);
  // Changing the outfit cannot add or remove a bonus from an existing ticket.
  cmd(full?'unequip':'equip',shirt);
  if(!full)cmd('equip',pants);
  RPG.land(state,JSON.parse(JSON.stringify(f)));
  assert.equal(c.coins,f.coinBonus);
  cmd('settle');
  assert.equal(c.coins,f.price+f.coinBonus);
 }
});

test('Kuwa, metal necklace and Santa use each catch value once, including a paired catch and coin bag',()=>{
 const {state,c,cmd,cast}=player(130);
 cmd('equip',shirt);cmd('equip',pants);
 c.jig='kuwaTreasure';c.slots=[null,'metalNecklace',null,null];
 const pair=cast('kuwaIsland',.29);
 assert.ok(pair.doubleHit);
 let earned=0;
 for(const f of [pair,pair.secondFish]){
  const price=RPG.fishPrice(f,1.2);
  assert.equal(f.coinBonus,Math.floor(price/5)+Math.floor(price*.05));
  earned+=f.coinBonus;
 }
 RPG.land(state,pair);
 assert.equal(c.coins,earned);
 const bag=cast('scylla',.5,'스킬라');
 assert.equal(bag.coinBagCoins,1200);
 assert.equal(bag.coinBonus,300);
 RPG.land(state,bag);
 assert.equal(c.coins,earned+1500);
});

test('timed catches replay the original outfit even after a gear change',()=>{
 for(const [loc,trial] of [['darkSea',DarkTrial],['oceanLight',OceanTrial]]){
  const {cmd,cast}=player(140);
  cmd('equip',shirt);
  const single=cast(loc);
  cmd('equip',pants);
  const full=cast(loc);
  cmd('unequip',shirt);
  for(const ticket of [single,full]){
   const f=trial.create(JSON.parse(JSON.stringify(ticket.dark))).fish;
   assert.equal(f.coinBonus,ticket===full?Math.floor(RPG.fishPrice(f)/5):0);
   assert.equal(f.coinBonus,ticket.coinBonus);
  }
 }
});

test('both Santa pieces triple discovery once for common loot, lighthouse bosses and robot parts',()=>{
 for(const id of [shirt,pants])assert.match(RPG.goods[id].effect,/보물 획득 확률 \+200%/);
 for(const gear of [[],[shirt],[pants],[shirt,pants]]){
  const {state,c,cmd}=player(100);
  for(const id of gear)cmd('equip',id);
  const multiplier=gear.length===2?3:1;
  assert.equal(RPG.encounterBonuses(c).bonus,multiplier);
  // The lighthouse boss shares one slot with accessories, gear and jigs.
  // With the full set the combined weight exceeds one, so all weights scale together.
  const find=1.25*multiplier;
  const total=2.2*(1-(1-.10*multiplier)*(1-.009*find)*(1-.06*find)*(1-.003*find));
  for(const [loc,item,base] of [['fishing','a0',.0015],['lighthouse','afterglowRod',.165/Math.max(1,total)],['egghead','rodPart1',.012]]){
   for(const delta of [-1e-8,1e-8]){
    const pick=base*multiplier+delta;
    const draws=[loc==='lighthouse'?0:.99,.5,.5,.5,.5,...(loc==='egghead'?[.9,pick,0]:[pick])];
    const fish=RPG.roll(state,loc,waters,profiles,()=>draws.shift()??.9,false,()=>.99);
    assert.equal(fish.drop===item,delta<0,[loc,gear,pick].join(' '));
   }
  }
 }
});

test('discovery stacks before the usual cap and stays fixed for each timed trip',()=>{
 for(const loc of ['darkSea','oceanLight']){
  const {c,cmd,cast}=player(140);
  cmd('equip',shirt);
  const single=cast(loc).dark;
  cmd('equip',pants);
  const pair=cast(loc).dark;
  c.wing='wisdom';c.boots='snowBoots';
  const stacked=cast(loc).dark;
  c.slots=['metalNecklace',null,null,null];c.jig='rainbowJig';
  const capped=cast(loc).dark;
  cmd('unequip',shirt);
  for(const [ticket,value] of [[single,1],[pair,3],[stacked,6.75],[capped,RPG.economyLimits.treasureMultiplier]]){
   assert.equal(ticket.find,value);
   assert.equal(ticket.cursedFind,value);
   assert.equal(ticket.largeChance,RPG.encounterBonuses(ticket.angler).largeChance);
  }
  assert.equal(RPG.encounterBonuses(c).bonus,1.5**4);
 }
});
