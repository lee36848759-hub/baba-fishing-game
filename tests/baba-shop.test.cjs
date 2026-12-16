'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const model=read('rpg/model.js'),html=read('index.html');
const RPG=runInNewContext(model+'\n;RPG');
const effect=runInNewContext(html.slice(html.indexOf('function gearEffect('),html.indexOf('const treasureDialog='))+';gearEffect',{RPG});
const levels=[1,5,10,15,20,25,30,35,40,45,50,55,60,70,80,90];
function player(level){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 return {state,c};
}

test('shop and server share all 16 spinning tiers per type, keeping existing IDs and increasing stats',()=>{
 assert.ok(read('supabase/functions/baba-game-rpg/index.ts').includes(model.trim()));
 for(const type of ['rod','reel']){
  const stock=Object.entries(RPG.goods).filter(([,g])=>g.type===type&&g.ordinary&&RPG.soldInShop(g));
  assert.deepEqual(stock.map(([,g])=>g.level),levels);
  for(const [i,[id,g]] of stock.entries()){
   assert.equal(id,type+'S'+(i<10?i:(i-5)+'High'));
   assert.equal(g.name,'BABA '+(type==='rod'?'SR':'SP')+' '+(i+1)+'000');
   assert.equal(g.style,'S');
   assert.ok(g.price>0&&g.rank>0&&g.value>0);
   assert.doesNotMatch(effect(id),/undefined|NaN/);
   if(type==='rod')assert.match(g.blank,/^#[0-9a-f]{6}$/i);
   if(g.art)assert.equal(RPG.goods[g.art].type,'reel');
   if(!i)continue;
   const prev=stock[i-1][1];
   assert.ok(g.price>prev.price&&g.rank>prev.rank&&g.value>prev.value,id);
   if(type==='rod')assert.ok(g.rushLimit>prev.rushLimit,id);
  }
 }
});

test('entry and top shop previews match actual hook and winding bonuses',()=>{
 const {c}=player(90),bare=RPG.stats(c);
 for(const [model,limit,hook,cm,wind,miss] of [
  ['0',35,6,80,10.7,2.8],['9High',1650,36,170,38.2,16.8],['10High',1800,37.5,180,40,17.5]
 ]){
  const gear={...c,rod:'rodS'+model,reel:'reelS'+model};
  assert.equal(RPG.rodLimit(gear),limit);
  const active=RPG.stats(gear);
  assert.equal(Number(((active.hook-bare.hook)*100).toFixed(1)),hook);
  assert.equal(Number(((active.wind-bare.wind)*100).toFixed(1)),wind);
  assert.ok(effect(gear.rod).includes('후킹 +'+hook+'%p'));
  assert.ok(effect(gear.reel).includes(cm+'cm/회전 · 릴링 +'+wind+'%p · 릴링 미스 확률 −'+miss+'%p'));
 }
});

test('Lv.90 shop gear can be purchased earlier, equips at 90 and survives an inventory reload',()=>{
 const {state,c}=player(89);
 c.coins=58756+58460;
 const pair=['rodS10High','reelS10High'];
 for(const id of pair){
  RPG.command(state,'buy',id);
  assert.throws(()=>RPG.command(state,'equip',id),/장착 레벨/);
 }
 assert.equal(c.coins,0);
 c.xp=RPG.xpForLevel(90);
 for(const id of pair)RPG.command(state,'equip',id);
 const copy=JSON.parse(JSON.stringify(state));
 RPG.poolInventory(copy);
 const saved=RPG.current(copy);
 assert.deepEqual([saved.rod,saved.reel],pair);
 assert.equal(RPG.goods[saved.reel].art,'reelS9');
 assert.equal(RPG.goods[saved.rod].price,58756);
 assert.equal(RPG.salePrice(RPG.goods[saved.reel]),23384);
});

test('existing Lv.80 +7 stock retains its keys, wear and prices with updated base stats',()=>{
 const {state,c}=player(80);
 for(const id of ['forge7_rodS9High','forge7_reelS9High']){
  c.bag[id]=1;
  RPG.command(state,'equip',id);
 }
 c.condition.rod=63;c.condition.reel=48;
 RPG.poolInventory(state);
 assert.equal(c.rod,'forge7_rodS9High');assert.equal(c.reel,'forge7_reelS9High');
 assert.deepEqual([c.condition.rod,c.condition.reel],[63,48]);
 assert.equal(RPG.goods[c.rod].price,55580);
 assert.equal(RPG.goods[c.reel].price,55300);
 assert.equal(RPG.goods[c.rod].rushLimit,1650*1.5);
 assert.equal(RPG.goods[c.reel].value,170*1.5);
});
