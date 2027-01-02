'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8'),model=read('rpg/model.js'),R=vm.runInNewContext(model+';RPG');
function state(){const s=R.fresh();R.command(s,'create','nami');const c=R.current(s);c.coins=10000000;c.bread={};c.pets={food:0,owned:{},active:null};return {s,c}}
const purchase=(s,type,id,qty)=>type==='meal'?R.portTrade(s,'meal',id,qty,'2027-01-02',()=>0):R.command(s,type,id,qty);
const kind=type=>type==='buyBread'?'bread':type==='buyPetFood'?'petFood':'meal';
const stock=(s,type,id)=>R.foodHolding(s,kind(type),id);
function setStock(c,type,id,qty){if(type==='meal')c.mealQueue=[{id,qty}];else if(type==='buyPetFood')c.pets.food=qty;else c.bread[id]=qty;}
const products=[...Object.entries(R.breads).map(([id,row])=>['buyBread',id,row[1]]),['buyPetFood','petFood',R.petFoodPrice],...Object.keys(R.meals).map(id=>['meal',id,100])];
for(const [type,id,price] of products)test(type+' '+id+' account-wide boundary, invalid inputs, existing stock/cost unchanged',()=>{
 const {s,c}=state(),start=c.coins;purchase(s,type,id,999);assert.equal(stock(s,type,id),999);
 for(const invalid of [2,1001,10000,0,-1,1.5,'1',NaN,Infinity,null,undefined,Number.MAX_SAFE_INTEGER]){
  const before=JSON.stringify(c);assert.throws(()=>purchase(s,type,id,invalid));assert.equal(JSON.stringify(c),before);
 }
 assert.equal(R.foodPurchaseRoom(s,kind(type),id),1);purchase(s,type,id,1);assert.equal(stock(s,type,id),1000);assert.equal(c.coins,start-1000*price);
 let before=JSON.stringify(c);assert.throws(()=>purchase(s,type,id,1));assert.equal(JSON.stringify(c),before);
 setStock(c,type,id,1100);before=JSON.stringify(c);assert.throws(()=>purchase(s,type,id,1));assert.equal(JSON.stringify(c),before);
 assert.equal(R.foodPurchaseRoom(s,kind(type),id),0);
 setStock(c,type,id,999);c.coins=price-1;assert.throws(()=>purchase(s,type,id,1));assert.equal(stock(s,type,id),999);assert.equal(c.coins,price-1);
 c.coins=price;purchase(s,type,id,1);assert.equal(stock(s,type,id),1000);assert.equal(c.coins,0);
});
test('all seven have separate accounts caps, unrelated purchases/reward and crafting stay uncapped',()=>{
 const {s,c}=state();for(const [type,id] of products)purchase(s,type,id,1000);
 for(const [type,id] of products)assert.equal(stock(s,type,id),1000);
 assert.throws(()=>purchase(s,'buyBread','notABread',1));assert.throws(()=>purchase(s,'meal','notAMeal',1));assert.throws(()=>purchase(s,'buyPetFood','notFood',1));
 R.portTrade(s,'dice','odd',1001,'2027-01-02',()=>0);assert.throws(()=>R.portTrade(s,'lottery','',11,'2027-01-02',()=>0));
 assert.throws(()=>R.portTrade(s,'tickets','',41,'2027-01-02',()=>0));assert.equal(R.foodPurchaseLimit,1000);
 const event=Object.keys(R.events)[0];c.deposits={[event]:R.events[event][2]};R.command(s,'claimBread',event,1);assert.equal(R.breadStock(c,event),1);
});
test('aggregate across heroes and partial servings including active: choose/pause retains total, over-cap use unaffected',()=>{
 const {s,c}=state();R.command(s,'create','robin');const r=R.current(s);
 c.mealQueue=[{id:'flatfish',qty:600},{id:'herring',qty:10},{id:'flatfish',qty:1,left:3}];c.meal={id:'flatfish',left:5};
 r.mealQueue=[{id:'flatfish',qty:397}];r.meal={id:'herring',left:1};r.coins=10000000;
 assert.equal(R.foodHolding(s,'meal','flatfish'),999);assert.equal(R.foodHolding(s,'meal','herring'),11);
 assert.throws(()=>purchase(s,'meal','flatfish',2));purchase(s,'meal','flatfish',1);assert.equal(R.foodHolding(s,'meal','flatfish'),1000);
 R.portTrade(s,'chooseMeal','flatfish',1,'2027-01-02',()=>0);assert.equal(R.foodHolding(s,'meal','flatfish'),1000);
 R.portTrade(s,'pauseMeal','flatfish',1,'2027-01-02',()=>0);assert.equal(R.foodHolding(s,'meal','flatfish'),1000);
 // A pre-existing partially used serving and over-limit count can still be used.
 r.meal={id:'flatfish',left:1};r.mealQueue=[{id:'flatfish',qty:1000}];r.bread={plain:1001};r.pets={owned:{kkoko:0},active:'kkoko',food:1001};
 s.stamina=0;s.staminaDay='2027-01-02';R.spendStamina(s,20,'2027-01-02');assert.equal(r.bread.plain,1000);
 const {RPG:Q,waters,profiles}=vm.runInNewContext(model+'\n'+read('rpg/fish.js')+';({RPG,waters,profiles})');
 const pre=Q.foodHolding(s,'meal','flatfish');Q.roll(s,'fishing',waters,profiles,()=>.5,false,()=>.5,'대왕뱀장어');assert.equal(Q.foodHolding(s,'meal','flatfish'),pre-1);assert.equal(r.pets.food,1000);
 assert.equal(r.meal.left,20);
});
test('legacy unpooled bread/pet quantities counted without changing old stocks or active buffs',()=>{
 const {s,c}=state();R.command(s,'create','robin');const r=R.current(s);r.coins=10000000;
 c.bread={plain:997};r.bread={plain:2};c.pets={owned:{},active:null,food:997};r.pets={owned:{},active:null,food:2};
 c.buffs={power:3};assert.throws(()=>purchase(s,'buyBread','plain',2));assert.throws(()=>purchase(s,'buyPetFood','petFood',2));
 purchase(s,'buyBread','plain',1);purchase(s,'buyPetFood','petFood',1);assert.equal(R.foodHolding(s,'bread','plain'),1000);assert.equal(R.foodHolding(s,'petFood','petFood'),1000);assert.equal(c.buffs.power,3);
});
test('client model embedded verbatim in edge; all three UI inputs and confirmation guards present',()=>{
 const edge=read('supabase/functions/baba-game-rpg/index.ts'),html=read('index.html'),pet=read('rpg/pets/ui.js'),port=read('rpg/port/shops.js');
 assert.ok(edge.includes(model.trim()));assert.match(edge,/RPG.portTrade\(state,input.op,input.choice,input.qty,day,randomFraction\)/);assert.match(edge,/RPG.command\(state,input.op,input.id,input.slot,randomFraction\)/);
 assert.match(html,/Math.min\(room,Math.floor\(c.coins\/price\)\)/);assert.match(html,/where>RPG.foodPurchaseRoom/);
 assert.match(pet,/Math.min\(room,Math.floor\(c.coins\/RPG.petFoodPrice\)\)/);assert.match(pet,/food&&qty>RPG.foodPurchaseRoom/);
 assert.match(port,/mealOrder\(id,name,effect,stock,Math.min\(room,affordable\),room\)/);assert.match(port,/op==='meal'&&qty>RPG.foodPurchaseRoom/);
 for(const src of [model,pet,port])new vm.Script(src);const inline=[...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/gi)].filter(m=>m[1].trim());for(const m of inline)new vm.Script(m[1]);
});
