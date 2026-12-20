'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const model=read('rpg/model.js');
const RPG=runInNewContext(model+'\n;RPG');

const prices={
 1:30000,10:30000,20:37500,30:45000,40:60000,45:67500,50:75000,55:82500,
 60:90000,65:97500,70:105000,80:120000,90:135000,97:145500,99:150000,100:150000,111:166500,123:184500
};

test('Fishing Papa pays the displayed price per piece for all treasure equipment and rolls',()=>{
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 const ids=Object.keys(RPG.goods).filter(id=>{
  const g=RPG.goods[id];
  return g.treasure&&['jig','hat','shirt','pants','boots','acc','rod','reel'].includes(g.type);
 });
 for(const kind of Object.keys(RPG.epicEquipment)){
  for(const roll of [0,.999999])ids.push(RPG.rollEpic(kind,()=>roll));
 }
 const families=new Map();
 for(const id of ids){
  const g=RPG.goods[id],price=g.healthKind==='biscuitPouch'?10000:prices[g.level];
  assert.ok(price,id);
  assert.equal(g.price,price*2.5,id);
  assert.equal(RPG.salePrice(g),price,id);
  families.set(g.art||id,price);
  c.bag[id]=2;
  const before=c.coins;
  RPG.command(s,'papaSell',id,2);
  assert.equal(c.coins-before,2*price,id);
  assert.equal(c.bag[id],0,id);
 }
 assert.equal(families.get('crystalTiara'),150000);
 assert.equal(families.get('crystalBrooch'),150000);
 assert.equal(families.get('christopherRing'),30000);
 for(const id of ['crystalRod','crystalReel','raulRing','museNecklace'])assert.equal(families.get(id),166500);
 for(const id of ['orcaTooth','whaleWing','snowHat','snowShirt','snowPants','snowBoots'])assert.equal(families.get(id),184500);
 assert.equal(families.size,68);
 assert.equal([...families.values()].reduce((sum,p)=>sum+p,0),6854500);
 assert.ok(read('supabase/functions/baba-game-rpg/index.ts').includes(model.trim()));
});

test('shops only buy the level 1 Christopher ring, even with enough coins and a pass',()=>{
 const id='christopherRing',g=RPG.goods[id],s=RPG.fresh();
 assert.equal(g.name,'크리스토퍼의 반지');
 assert.equal(g.level,1);
 assert.equal(g.treasure,true);
 assert.equal(g.buybackOnly,true);
 assert.equal(g.price,75000);
 assert.equal(RPG.soldInShop(g),false);
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 c.coins=1000000;c.papaPasses=1;
 for(const op of ['buy','papaBuy'])assert.throws(()=>RPG.command(s,op,id));
 assert.equal(c.coins,1000000);
 assert.equal(c.papaPasses,1);
 assert.equal(c.bag[id]||0,0);
 c.bag[id]=2;
 for(const op of ['sell','papaSell'])RPG.command(s,op,id);
 assert.equal(c.coins,1060000);
 assert.equal(c.bag[id],0);
});

test('equipment enhancements do not affect buyback, and new catalog prices drive repairs',()=>{
 for(const id of ['electricRod','deepSeaRod','heraclesRing','christopherRing','guardianRing60',RPG.rollEpic('fusionReel',()=>.8)]){
  for(const prefix of ['forge1_','lab_','forge7_lab_']){
   const g=RPG.goods[prefix+id];
   assert.equal(RPG.salePrice(g),prices[RPG.goods[id].level],prefix+id);
  }
 }
 assert.equal(RPG.repairCost('forge7_lab_deepSeaRod',50),3309);
 assert.equal(RPG.goods.biscuitPouch.price,25000);
 for(const id of ['rustRod','rustReel','secretScroll','rodPart1','a0','a1','rodS9High','blackTee']){
  const g=RPG.goods[id];
  assert.equal(RPG.salePrice(g),Math.floor(g.price*.4),id);
 }
});

test('ordinary shop purchases and both sale paths use 40% of catalog, including the biscuit pouch',()=>{
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 for(const [id,g] of Object.entries(RPG.goods)){
  if(!RPG.soldInShop(g)||!g.price)continue;
  assert.equal(RPG.salePrice(g),Math.floor(g.price*40/100),id);
  for(const op of g.type==='jig'?['papaSell']:['sell','papaSell']){
   c.coins=g.price;
   RPG.command(state,'buy',id);
   assert.equal(c.coins,0,id);
   RPG.command(state,op,id);
   assert.equal(c.coins,Math.floor(g.price*40/100),id);
  }
 }
 for(const prefix of ['','forge1_','lab_','forge7_lab_']){
  const pouch=RPG.goods[prefix+'biscuitPouch'];
  assert.equal(pouch.price,25000);
  assert.equal(RPG.salePrice(pouch),10000);
 }
});

test('the browser sends the quoted unit price and accepted quantity on both sale paths',async()=>{
 const page=read('index.html'),orders=[];
 const act=runInNewContext("let busy=false,picker=false;"+page.slice(page.indexOf(' async function act('),page.indexOf(' const button=',page.indexOf(' async function act(')))+';act',{
  RPG,confirmShopAction:async()=>2,crypto:{randomUUID:()=>'test'},render(){},$:()=>({}),
  BABA:{api:async(action,order)=>{orders.push(order);return {}}}
 });
 for(const op of ['papaSell','sell']){
  await act(op,'biscuitPouch',5);
  assert.equal(orders.at(-1).unitPrice,10000);
  assert.equal(orders.at(-1).slot,2);
 }
});

test('empty listings, owned items and confirmation dialogs agree on rolled gear',()=>{
 const page=read('index.html');
 const list=page.slice(page.indexOf('  function buybackRow('),page.indexOf('  const forSale=goods.filter('));
 const confirm=page.slice(page.indexOf(' function confirmShopAction('),page.indexOf(' async function act('));
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state),rows=new Map();
 const render=runInNewContext('(function(){'+list+'})',{
  state,c,RPG,category:'sell',box:{append(){}},document:{createElement:()=>({})},
  gearEffect:()=>'',thumbnail:()=>'',button:(label,fn,disabled)=>({disabled}),
  row:(name,detail,[button],art,id)=>rows.set(id,{detail,disabled:button.disabled})
 });
 const quote=runInNewContext(confirm+'\nconfirmShopAction',{
  RPG,BABA:{shopImage:()=>''},gearEffect:()=>'',confirmTrade:(_op,_name,_qty,price)=>price
 });
 const ids=[...Object.keys(RPG.epicEquipment).map(kind=>RPG.rollEpic(kind,()=>.9)),
  'ambrosia44','guardianRing60','knightBelt9'];
 render();
 for(const id of ids){
  const g=RPG.goods[id],row=rows.get(g.art);
  assert.ok(row.disabled,id);
  assert.ok(row.detail.startsWith('매입가 '+prices[g.level].toLocaleString('ko-KR')+'코인 · 보유 0개'),id);
  c.bag[id]=2;
 }
 rows.clear();
 render();
 for(const id of ids){
  const price=prices[RPG.goods[id].level],row=rows.get(id);
  assert.ok(!row.disabled,id);
  assert.ok(row.detail.startsWith('매입가 '+price.toLocaleString('ko-KR')+'코인 · 보유 2개'),id);
  assert.equal(quote('papaSell',id,2),price,id);
 }
});
