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
const levels=[1,5,10,15,20,25,30,35,40,45,50,55,60,70,80,90,100,110,120,130,140,150,160,170,180,190,200];
function player(level){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 return {state,c};
}

test('shop, solo and cup servers share all 27 spinning tiers per type with stable IDs and increasing stats',()=>{
 assert.ok(read('supabase/functions/baba-game-rpg/index.ts').includes(model.trim()));
 assert.ok(read('supabase/functions/baba-contest/rules.generated.ts').includes(model.trim()));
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
 const {c}=player(200),bare=RPG.stats(c);
 for(const [model,limit,hook,cm,wind,miss] of [
  ['0',35,6,80,10.7,2.8],['9High',1650,36,170,38.2,16.8],['10High',1800,37.5,180,40,17.5],
  ['11High',1850,39,185,41.4,18.2],['21High',2350,52.5,235,54.6,24.5]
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

test('every Lv.100–200 pair enforces its equip level, persists and recovers the advertised distance',()=>{
 for(const level of levels.filter(n=>n>=100)){
  const {state,c}=player(level-1),pair=['rod','reel'].map(type=>type+'S'+(level/10+1)+'High');
  c.coins=pair.reduce((total,id)=>total+RPG.goods[id].price,0);
  for(const id of pair){
   RPG.command(state,'buy',id);
   assert.throws(()=>RPG.command(state,'equip',id),/장착 레벨/);
  }
  assert.equal(c.coins,0);
  c.xp=RPG.xpForLevel(level);
  for(const id of pair)RPG.command(state,'equip',id);
  const copy=JSON.parse(JSON.stringify(state));
  RPG.poolInventory(copy);
  const saved=RPG.current(copy);
  assert.deepEqual([saved.rod,saved.reel],pair);
  const baseline=RPG.fightStats({...saved,reel:'reelS10High'},{}).reel;
  assert.ok(Math.abs(RPG.fightStats(saved,{}).reel/baseline-RPG.goods[saved.reel].value/180)<1e-9);
 }
});

test('Lv.200 gear uses shop prices, Papa passes and normal +7 enhancement rules',()=>{
 const {state,c}=player(200);
 c.coins=74953+74576;c.papaPasses=2;
 for(const [id,price] of [['rodS21High',93692],['reelS21High',93220]]){
  assert.equal(RPG.goods[id].price,price);
  assert.equal(RPG.salePrice(RPG.goods[id]),Math.floor(price*.4));
  RPG.command(state,'papaBuy',id);
  assert.equal(c.bag[id],1);
  const upgraded=RPG.grantItemKey(id,7);
  assert.equal(upgraded,'forge7_'+id);
  c.bag[upgraded]=1;
  RPG.command(state,'equip',upgraded);
 }
 assert.equal(c.papaPasses,0);
 assert.equal(c.coins,0);
 assert.equal(RPG.goods[c.rod].rushLimit,2350*1.5);
 assert.equal(RPG.goods[c.reel].value,235*1.5);
});

test('shop shortcut goes to the best wearable stock and ignores upgraded copies',()=>{
 const source=html.slice(html.indexOf(' let gearJump,'),html.indexOf(" if(section==='crew'){"));
 for(const [level,expected] of [[1,1],[99,90],[155,150],[199,190],[200,200]]){
  for(const type of ['rod','reel']){
   const {c}=player(level),buttons=[];
   let target;
   const add=runInNewContext(source+';shopRow',{
    RPG,c,thumbnail:id=>id,box:{insertBefore:b=>buttons.push(b)},button:(text,onclick)=>({onclick}),
    row:title=>({focus(){},scrollIntoView(){target=title;}})
   });
   for(const [id,g] of Object.entries(RPG.goods))if(g.ordinary&&g.type===type)add(id,g);
   const upgraded='forge7_'+type+'S21High';
   add(upgraded,RPG.goods[upgraded]);
   assert.equal(buttons.length,1);
   buttons[0].onclick();
   assert.ok(target.startsWith('Lv.'+expected+' · BABA '));
  }
 }
});

test('both purchase dialogs show item effects, equip restrictions and applicable pass cost',()=>{
 const {c}=player(199);
 const confirm=runInNewContext(html.slice(html.indexOf(' function confirmShopAction('),html.indexOf(' async function act(op,id,where)'))+';confirmShopAction',{
  RPG,hero:()=>c,gearEffect:effect,BABA:{shopImage:id=>id},confirmTrade:(...args)=>args
 });
 for(const op of ['buy','papaBuy']){
  const id='reelS21High',preview=confirm(op,id);
  assert.equal(preview[3],op==='buy'?93220:74576);
  assert.match(preview[5][0],/착용 Lv.200 · 레벨 달성 후 장착 가능/);
  assert.equal(preview[5][0].includes('사용권 1장 소모'),op==='papaBuy');
  assert.equal(preview[5][1],effect(id));
 }
 c.xp=RPG.xpForLevel(200);
 assert.equal(confirm('buy','rodS21High')[5][0],'착용 Lv.200');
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
