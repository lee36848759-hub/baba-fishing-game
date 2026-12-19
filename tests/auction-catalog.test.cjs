'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=name=>readFileSync(join(__dirname,'..',name),'utf8');
const source=read('rpg/auction-catalog.js');
const {RPG,AuctionCatalog:auction}=runInNewContext(
 read('rpg/model.js')+'\n'+source+'\n;({RPG,AuctionCatalog})');
const family=item=>RPG.goods[item].art||item;
const maximum=1-Number.EPSILON/2;

test('one ticket per auction-eligible treasure family, including every rolled epic',()=>{
 const stock=Object.keys(RPG.goods).filter(id=>{
  const g=RPG.goods[id];
  return g.treasure&&!g.buybackOnly&&['rod','reel','jig','acc'].includes(g.type);
 });
 assert.equal(stock.length,163);
 for(const id of Object.keys(RPG.goods)){
  assert.equal(!!auction.quote(id),stock.includes(id),id);
 }
 const expected=new Set(stock.map(family));
 for(const kind of Object.keys(RPG.epicEquipment)){
  if(!RPG.epicEquipment[kind].buybackOnly)expected.add(family(RPG.rollEpic(kind,()=>0)));
 }
 assert.equal(expected.size,52);
 assert.equal(auction.size,52);
 for(const roll of [0,.5,maximum]){
  const lots=auction.draw(auction.size,()=>roll);
  assert.equal(lots.length,52);
  assert.deepEqual(new Set(lots.map(lot=>family(lot.item))),expected);
  for(const lot of lots){
   assert.equal(RPG.grantItemKey(lot.item),lot.item);
   assert.deepEqual(auction.quote(lot.item),lot);
   assert.equal(lot.basePrice,RPG.goods[lot.item].price);
   assert.ok(Number.isSafeInteger(lot.startPrice)&&lot.startPrice>=lot.basePrice);
  }
 }
});

test('reject buyback-only treasures, clothing, rusty items, ordinary shop gear, parts, enhancements, aliases and invalid rolls',()=>{
 const banned=['raulRing','museNecklace','crystalRod_2400_60_120_40_30','crystalReel_290_85_50_60_60',
  'christopherRing','captainHat','captainJacket','captainBoots','poseidonShirt','poseidonPants',
  'rustRod','rustReel','secretScroll','rodScroll','rodPart1','reelPart3','forgeStone','a2','rodS1','j0',
  'lab_crystalTiara','forge7_deepSeaRod','forge1_lab_guardianRing60','want_rod_S',
  'ancientrod1','royalrod_2200_55_100_30_6','knight_50_20_200_20_20',
  'crystalBrooch_50','crystalBrooch_101','ambrosia29','guardianRing61','knightBelt11',
  'royalrodv2_2201_55_100_50_10','fusionReel_200_40_30_40_61','fusionRod_2100_050_80_40_30',
  'knightv2_30_10_160_10_10_0','__proto__','constructor','toString','',null,undefined,1,[],{}];
 for(const id of banned)assert.equal(auction.quote(id),null,String(id));
});

test('use actual store base (not the buyback) and the same epic flag as the item labels',()=>{
 for(const [item,basePrice,startPrice,epic] of [
  ['biscuitPouch',25000,25000,false],['ancientrod0',93750,93750,false],
  ['cursedRing',75000,75000,false],['afterglowRod',187500,375000,true],
  ['deepSeaRod',262500,262500,false],['rainbowReel',262500,262500,false],
  ['soulNecklace',375000,750000,true],
  ['eclipseRing',363750,727500,true],['poseidonManica',375000,750000,true],
  ['predatorNecklace',363750,727500,true],
 ]){
  assert.deepEqual({...auction.quote(item)},{item,basePrice,startPrice,quality:null,epic});
  assert.equal(RPG.salePrice(RPG.goods[item]),basePrice*.4);
 }
});

test('each exact accessory option stays in its inventory key and earns its proportional premium',()=>{
 for(const [low,high,key,base,epic] of [
  [30,50,n=>'ambrosia'+n,225000,false],
  [30,60,n=>'guardianRing'+n,300000,false],
  [5,10,n=>'knightBelt'+n,300000,false],
  [5,15,n=>n===10?'crystalTiara':'crystalTiara_'+n,375000,true],
  [50,100,n=>n===50?'crystalBrooch':'crystalBrooch_'+n,375000,true]
 ]){
  for(let value=low;value<=high;value++){
   const ratio=(value-low)/(high-low),lot=auction.quote(key(value));
   assert.equal(lot.item,key(value));
   assert.equal(lot.quality,Math.round(100*ratio));
   assert.equal(lot.startPrice,Math.round(base*(epic?2:1)+base*ratio));
  }
 }
});

test('all five stats affect epic pricing, even within a grade or a single displayed score',()=>{
 for(const [kind,spec] of Object.entries(RPG.epicEquipment)){
  if(spec.buybackOnly){
   for(const roll of [0,.5,maximum])assert.equal(auction.quote(RPG.rollEpic(kind,()=>roll)),null);
   continue;
  }
  const low=auction.quote(RPG.rollEpic(kind,()=>0)),high=auction.quote(RPG.rollEpic(kind,()=>maximum));
  assert.equal(RPG.goods[low.item].grade,'C');
  assert.equal(RPG.goods[high.item].grade,'S');
  assert.equal(low.quality,0);assert.equal(high.quality,100);
  assert.equal(low.startPrice,low.basePrice*2);
  assert.equal(high.startPrice,high.basePrice*3);
  for(let i=0;i<5;i++){
   let index=0;
   const oneMax=auction.quote(RPG.rollEpic(kind,()=>index++===i?maximum:0));
   assert.equal(oneMax.quality,20);
   assert.equal(oneMax.startPrice,low.basePrice*22/10);
   const parts=low.item.split('_');
   parts[i+1]=String(spec.ranges[i][0]+1);
   assert.ok(auction.quote(parts.join('_')).startPrice>low.startPrice);
  }
 }
});

test('draw amount and random bounds are validated before a lot can escape',()=>{
 for(const count of [-1,0,1.5,NaN,'2',null,undefined,auction.size+1])assert.throws(()=>auction.draw(count),/개수/);
 for(const roll of [-.01,1,NaN,Infinity,'0'])assert.throws(()=>auction.draw(1,()=>roll),/추첨값/);
 assert.equal(auction.draw(1,()=>0).length,1);
});

// Select exactly one family by its interval, and provide no extra random
// numbers so an unintended reroll or an unbounded retry fails the test.
function scripted(catalog,values,count=1){
 let i=0;
 const result=catalog.draw(count,()=>{
  assert.ok(i<values.length,'unexpected draw');
  return values[i++];
 });
 assert.equal(i,values.length);
 return result;
}

test('selection intervals decrease with every equip level, and removal changes the next total',()=>{
 const all=auction.draw(auction.size,()=>0);
 let total=0;
 const intervals=all.map(({item})=>{
  const start=total;
  total+=111-RPG.goods[item].level;
  return {item,start,end:total};
 });
 assert.equal(total,3084);
 for(const {item,start,end} of intervals){
  for(const ticket of [start+.001,end-.001]){
   const values=RPG.goods[item].grade?[0,0,0,0,0]:[0];
   assert.equal(scripted(auction,[ticket/total,...values])[0].item,item);
  }
 }
 const remaining=total-intervals[0].end;
 const pair=scripted(auction,[0,0,(intervals[1].end-intervals[1].start-.001)/remaining,0],2);
 assert.equal(pair[0].item,intervals[0].item);
 assert.equal(pair[1].item,intervals[1].item);
});

test('every level from 1 through 100, plus future fractional weights, covers its exact interval',()=>{
 const goods={},weights=[];
 for(let level=1;level<=200;level++){
  goods['g'+level]={level,type:'acc',treasure:true,price:100};
  weights.push(level<=100?111-level:11*.95**(level-100));
 }
 const fixture=runInNewContext(source+'\nAuctionCatalog',{RPG:{goods,epicEquipment:{}}});
 const total=weights.reduce((a,b)=>a+b,0);
 let start=0;
 for(let i=0;i<weights.length;i++){
  const width=weights[i];
  for(const pct of [.0001,.9999]){
   assert.equal(scripted(fixture,[(start+width*pct)/total,0])[0].item,'g'+(i+1));
  }
  start+=width;
 }
 const maxDraw=fixture.draw(200,()=>maximum);
 assert.equal(maxDraw[0].item,'g200');
 assert.equal(new Set(maxDraw.map(lot=>lot.item)).size,200);
});

test('only an initial rolled S triggers a 50% chance of one same-model reroll',()=>{
 const all=auction.draw(auction.size,()=>0);
 const drawAt=(index,...rolls)=>{
  const start=all.slice(0,index).reduce((n,lot)=>n+111-RPG.goods[lot.item].level,0);
  return scripted(auction,[(start+.5)/3084,...rolls])[0];
 };
 const top=Array(5).fill(maximum),bottom=Array(5).fill(0);
 let checked=0;
 all.forEach(({item},i)=>{
  if(!RPG.goods[item].grade){
   // This includes fixed epics, brooch rolls, and style S spinning rods.
   assert.equal(family(drawAt(i,maximum).item),family(item));
   return;
  }
  checked++;
  const initialA=drawAt(i,...Array(5).fill(.67));
  assert.equal(RPG.goods[initialA.item].grade,'A');
  const kept=drawAt(i,...top,.5),replaced=drawAt(i,...top,.499999,...bottom);
  assert.equal(RPG.goods[kept.item].grade,'S');
  assert.equal(replaced.item,item);
  assert.deepEqual(replaced,auction.quote(item));
  assert.deepEqual(drawAt(i,...top,0,...top),kept);
 });
 assert.equal(checked,4);
});
