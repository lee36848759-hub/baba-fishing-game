'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=f=>readFileSync(join(__dirname,'..',f),'utf8');
const files=['model','fish','dark/species','dark/engine','poseidon/species','poseidon/chain'];
const night=Date.parse('2026-12-09T01:00:00+09:00');
function game(now=night){
 class Clock extends Date{static now(){return now}}
 const {RPG:r,waters,profiles}=runInNewContext(files.map(f=>read('rpg/'+f+'.js')).join('\n')+
  '\n;({RPG,waters,profiles})',{Date:Clock});
 const s=r.fresh();
 r.command(s,'create','nami');
 const c=r.current(s);
 c.xp=r.xpForLevel(100);
 s.blackRoadUnlocked=true;
 const roll=(loc,mega=false)=>r.roll(s,loc,waters,profiles,()=>.5,false,()=>mega?0:.9);
 return {r,s,c,roll};
}

test('same weight and grade always give the same price before equipment and events',()=>{
 const {r}=game();
 for(const [kg,coins] of [[.01,139],[1,150],[5.5,200],[10,250],[30,300],[50,350],[100,450],
  [300,575],[500,700],[1000,1000],[5000,2000],[10000,3000],[50000,8000],[100000,12000],[125000,14000]]){
  assert.equal(r.fishPrice({kg}),coins);
  assert.equal(r.fishPrice({kg,name:'다금바리',large:true,trophy:true,cm:180}),coins);
 }
 for(const boss of [false,true])for(const mega of [false,true])for(const champion of [false,true]){
  const rate=Math.max(boss?4:1,mega?2:1,champion?1.5:1);
  assert.equal(r.fishPrice({kg:1000,boss,mega,champion}),1000*rate);
 }
});

test('final mega weight, Dark Sea and each stage of scripted trips use the same prices',()=>{
 const {r,c,roll}=game();
 c.slots[0]='a4';
 for(const [loc,count] of [['darkSea',1],['blackRoad',2],['poseidonSea',3],['fishing',1]]){
  let n=0;
  for(let f=roll(loc,true);f;f=f.nextFight){
   n++;
   if(loc!=='darkSea')assert.ok(f.mega);
   assert.equal(f.price,f.coinBag?0:r.fishPrice(f,1.15),loc);
  }
  assert.equal(n,count);
 }
 assert.ok(read('supabase/functions/baba-game-rpg/index.ts').includes(read('rpg/dark/engine.js')));
});

test('Bungman doubles the sale but preserves the landing bonus basis',()=>{
 const {r}=game();
 let time=night;
 while(time<night+31*86400000&&r.bungmanLocation(time)!=='fishing')time+=3600000;
 const {c,roll}=game(time);
 c.slots[0]='metalNecklace';
 c.pants='blackShorts';
 const f=roll('fishing');
 const price=r.fishPrice(f);
 assert.ok(f.bungman);
 assert.equal(f.price,price*2);
 assert.equal(f.coinBonus,Math.floor(price*.05)+Math.floor(price/10));
});

test('single, metal and bulk settlements preserve stored prices across the update',()=>{
 const {s,c,r,roll}=game();
 c.fish.push({name:'우럭',kg:1000,cm:90,price:77},{name:'금속',kg:10,price:120,metal:true},
  {name:'보관',kg:500,price:333});
 const f=roll('fishing');
 r.land(s,f);
 c.slots[0]='a4';
 const before=c.coins;
 r.command(s,'sellFish','우럭',0);
 assert.equal(c.coins-before,77);
 r.command(s,'sellMetalAll');
 assert.equal(c.coins-before,77+132);
 r.command(s,'settle');
 assert.equal(c.coins-before,77+132+333+f.price);
 assert.equal(c.fish.length,0);
});
