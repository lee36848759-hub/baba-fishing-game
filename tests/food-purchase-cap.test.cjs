'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8'),model=read('rpg/model.js'),R=vm.runInNewContext(model+';RPG');
function state(){const s=R.fresh();R.command(s,'create','nami');const c=R.current(s);c.coins=10000000;c.bread={};c.pets={food:0,owned:{},active:null};return {s,c}}
const purchase=(s,type,id,qty)=>type==='meal'?R.portTrade(s,'meal',id,qty,'2027-01-02',()=>0):R.command(s,type,id,qty);
const stock=(c,type,id)=>type==='meal'?(c.mealQueue||[]).filter(r=>r.id===id).reduce((n,r)=>n+r.qty,0):type==='buyPetFood'?R.petState(c).food:R.breadStock(c,id);
const products=[...Object.entries(R.breads).map(([id,row])=>['buyBread',id,row[1]]),['buyPetFood','petFood',R.petFoodPrice],...Object.keys(R.meals).map(id=>['meal',id,100])];
for(const [type,id,price] of products)test(type+' '+id+' 999/1000 accepted, 1001 and bad input rejected; held stock unchanged',()=>{
 const {s,c}=state(),start=c.coins;purchase(s,type,id,999);purchase(s,type,id,1000);
 assert.equal(stock(c,type,id),1999);assert.equal(c.coins,start-1999*price);
 for(const invalid of [1001,10000,0,-1,1.5,'1000',NaN,Infinity,null,undefined,Number.MAX_SAFE_INTEGER]){
  const before=JSON.stringify(c);assert.throws(()=>purchase(s,type,id,invalid));assert.equal(JSON.stringify(c),before);
 }
 const before=JSON.stringify(c);c.coins=price-1;assert.throws(()=>purchase(s,type,id,1));assert.equal(stock(c,type,id),1999);assert.equal(c.coins,price-1);
 c.coins=price*1000;purchase(s,type,id,1000);assert.equal(stock(c,type,id),2999);assert.equal(c.coins,0);
});
test('cap is per product/order, not owned stock; no unrelated purchases or rewards changed',()=>{
 const {s,c}=state();for(const [type,id] of products)purchase(s,type,id,1000);
 for(const [type,id] of products)assert.equal(stock(c,type,id),1000);
 assert.throws(()=>purchase(s,'buyBread','notABread',1));assert.throws(()=>purchase(s,'meal','notAMeal',1));assert.throws(()=>purchase(s,'buyPetFood','notFood',1));
 R.portTrade(s,'dice','odd',1001,'2027-01-02',()=>0);assert.throws(()=>R.portTrade(s,'lottery','',11,'2027-01-02',()=>0));
 assert.throws(()=>R.portTrade(s,'tickets','',41,'2027-01-02',()=>0));assert.equal(R.foodPurchaseLimit,1000);
});
test('client model embedded verbatim in edge; all three UI inputs and confirmation guards present',()=>{
 const edge=read('supabase/functions/baba-game-rpg/index.ts'),html=read('index.html'),pet=read('rpg/pets/ui.js'),port=read('rpg/port/shops.js');
 assert.ok(edge.includes(model.trim()));assert.match(edge,/RPG.portTrade\(state,input.op,input.choice,input.qty,day,randomFraction\)/);assert.match(edge,/RPG.command\(state,input.op,input.id,input.slot,randomFraction\)/);
 assert.match(html,/Math.min\(RPG.foodPurchaseLimit,Math.floor\(c.coins\/price\)\)/);assert.match(html,/where>RPG.foodPurchaseLimit/);
 assert.match(pet,/Math.min\(RPG.foodPurchaseLimit,Math.floor\(c.coins\/RPG.petFoodPrice\)\)/);assert.match(pet,/food&&qty>RPG.foodPurchaseLimit/);
 assert.match(port,/max=Math.min\(RPG.foodPurchaseLimit,Math.floor/);assert.match(port,/op==='meal'&&qty>RPG.foodPurchaseLimit/);
 for(const src of [model,pet,port])new vm.Script(src);const inline=[...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/gi)].filter(m=>m[1].trim());for(const m of inline)new vm.Script(m[1]);
});
