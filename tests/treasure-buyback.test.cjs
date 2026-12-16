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
 1:20000,10:20000,20:25000,30:30000,40:40000,45:45000,50:50000,55:55000,
 60:60000,65:65000,70:70000,80:80000,90:90000,97:97000,99:100000
};

test('Fishing Papa pays the displayed price per piece for all treasure equipment and rolls',()=>{
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 const ids=Object.keys(RPG.goods).filter(id=>{
  const g=RPG.goods[id];
  return g.treasure&&['jig','shirt','pants','acc','rod','reel'].includes(g.type);
 });
 for(const kind of Object.keys(RPG.epicEquipment)){
  for(const roll of [0,.999999])ids.push(RPG.rollEpic(kind,()=>roll));
 }
 const families=new Map();
 for(const id of ids){
  const g=RPG.goods[id],price=prices[g.level];
  assert.ok(price,id);
  assert.equal(RPG.salePrice(g),price,id);
  families.set(g.art||id,price);
  c.bag[id]=2;
  const before=c.coins;
  RPG.command(s,'papaSell',id,2);
  assert.equal(c.coins-before,2*price,id);
  assert.equal(c.bag[id],0,id);
 }
 assert.equal(families.size,51);
 assert.equal([...families.values()].reduce((sum,p)=>sum+p,0),2781000);
 assert.ok(read('supabase/functions/baba-game-rpg/index.ts').includes(model.trim()));
});

test('equipment enhancements do not affect buyback, and original prices still drive repairs and purchases',()=>{
 for(const id of ['electricRod','deepSeaRod','heraclesRing','guardianRing60',RPG.rollEpic('fusionReel',()=>.8)]){
  for(const prefix of ['forge1_','lab_','forge7_lab_']){
   const g=RPG.goods[prefix+id];
   assert.equal(RPG.salePrice(g),prices[RPG.goods[id].level],prefix+id);
  }
 }
 assert.equal(RPG.repairCost('forge7_lab_deepSeaRod',50),315);
 assert.equal(RPG.goods.biscuitPouch.price,25000);
 for(const id of ['rustRod','rustReel','secretScroll','rodPart1','a0','a1','rodS9High','blackTee']){
  const g=RPG.goods[id];
  assert.equal(RPG.salePrice(g),Math.floor(g.price*.4),id);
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
