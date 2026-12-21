'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const RPG=runInNewContext(readFileSync(join(__dirname,'../rpg/model.js'),'utf8')+'\nRPG');

function crew(level=100){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 Object.assign(c,{xp:RPG.xpForLevel(level),coins:1000000,papaPasses:10});
 return {s,c};
}

function reject(s,...args){
 const before=JSON.stringify(s);
 assert.throws(()=>RPG.command(s,...args),/./,args.join(' '));
 assert.equal(JSON.stringify(s),before,'rejected command must leave gear, wear and funds intact');
}

test('retired standard and HIGH bait items cannot be bought or requested, including enhanced copies',()=>{
 const {s,c}=crew();
 const catalog=new Set(RPG.requestCatalog().map(g=>g.id));
 assert.ok(!Object.values(RPG.goods).some(g=>g.style==='B'));
 for(const type of ['rod','reel']){
  for(let i=0;i<15;i++){
   const suffix=i<10?String(i):(i-5)+'High';
   const old=type+'B'+suffix,spin=type+'S'+suffix;
   assert.ok(catalog.has(spin));
   assert.equal(RPG.goods[spin].style,'S');
   assert.equal(RPG.soldInShop(RPG.goods[spin]),true);
   for(const key of [old,'lab_'+old,'forge1_'+old,'forge7_lab_'+old]){
    assert.equal(Object.hasOwn(RPG.goods,key),false,key);
    assert.equal(catalog.has(key),false,key);
    assert.equal(RPG.marketCategory(key),null,key);
    assert.equal(RPG.requestKey(key),null,key);
   }
   reject(s,'buy',old);
   reject(s,'papaBuy',old);
  }
 }
 for(const id of ['rodS0','reelS9High']){
  RPG.command(s,'buy',id);
  RPG.command(s,'equip',id);
 }
 assert.equal(c.coins,1000000-1700-55300);
 assert.equal(RPG.tackleReady(c),true);
});

test('both Robot Island recipes and level 55 are required for the complete electric rig',()=>{
 const {s,c}=crew(54);
 for(const id of ['electricRod','electricReel']){
  assert.equal(RPG.goods[id].style,'E');
  assert.equal(RPG.goods[id].set,true);
  for(const part of RPG.recipes[id])c.bag[part]=1;
  RPG.command(s,'assemble',id);
  reject(s,'equip',id);
  reject(s,'electricOn',id);
 }
 assert.equal(c.coins,996000);
 c.xp=RPG.xpForLevel(55);
 const base=RPG.stats(c);
 RPG.command(s,'electricOn','electricReel');
 assert.equal(RPG.isElectric(c),true);
 assert.equal(RPG.tackleReady(c),true);
 assert.equal(RPG.rodLimit(c),1500);
 assert.equal(RPG.stats(c).hook,base.hook+.3);
 assert.equal(RPG.stats(c).wind,base.wind+.5);
 RPG.command(s,'electricOff');
 delete c.bag.electricRod;
 reject(s,'electricOn');
});

test('the electric pair cannot be split by single-slot commands and restores the previous spinning gear',()=>{
 const {s,c}=crew();
 const rod='forge3_lab_electricRod',reel='forge2_electricReel';
 Object.assign(c.bag,{rodS1:1,reelS3:1,[rod]:1,[reel]:1,staffUpper:1,staffLower:1});
 for(const id of ['rodS1','reelS3'])RPG.command(s,'equip',id);
 c.condition={rod:63,reel:42};
 RPG.command(s,'electricOn',rod);
 assert.deepEqual([c.rod,c.reel],[rod,reel]);
 for(const [type,id] of [['rod',rod],['reel',reel]]){
  reject(s,'starter',type);
  reject(s,'unequip',id);
 }
 reject(s,'equip','rodS1');
 reject(s,'transfer','reelS3',{from:'sanji'});
 reject(s,'staffOn');
 RPG.command(s,'electricOff');
 assert.deepEqual([c.rod,c.reel],['rodS1','reelS3']);
 assert.deepEqual({...c.condition},{rod:63,reel:42});
 assert.equal(RPG.isElectric(c),false);
});

test('a second hero cannot take one set part, and an orphaned electric piece retains its wear',()=>{
 const {s,c}=crew();
 Object.assign(c.bag,{electricRod:1,electricReel:1});
 RPG.command(s,'electricOn');
 RPG.command(s,'create','sanji');
 const other=RPG.current(s);
 other.xp=RPG.xpForLevel(55);
 reject(s,'transfer','electricReel',{from:c.hero});
 reject(s,'electricOn');
 assert.equal(RPG.isElectric(c),true);
 c.rod=null;
 c.condition.reel=31;
 assert.equal(RPG.tackleReady(c),false);
 RPG.poolInventory(s);
 assert.equal(c.reel,null);
 assert.equal(other.bag.electricReel,1);
 RPG.command(s,'electricOn');
 assert.equal(other.condition.reel,31);
});

test('device saves refund the same full prices as the online settlement once, without paying for equipment references',()=>{
 const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
 const page=read('index.html');
 const settle=runInNewContext(page.slice(page.indexOf('function retireLocalBait('),page.indexOf('// Keep the last level seen'))+'\nretireLocalBait',{RPG});
 const sql=read('supabase/migrations/20261216104010_retire_bait_tackle_full_refund.sql');
 const prices=JSON.parse(sql.match(/prices constant jsonb := '([^']+)'/)[1]);
 assert.equal(Object.keys(prices).length,30);
 for(const [id,price] of Object.entries(prices)){
  const stock={pendingBag:{['forge7_lab_'+id]:2},pendingCoins:1};
  settle(stock);settle(stock);
  assert.equal(stock.pendingCoins,1+price*2,id);
 }
 const {s,c}=crew();
 Object.assign(c.bag,{rodB4:1,reelB0:2,rodB7:1,rodB8:1,rodB1:0,electricReel:1,electricRod:1});
 Object.assign(c,{rod:'rodB4',reel:'reelB0',starterCondition:{rod:39,reel:76},condition:{rod:5,reel:2},
  wornStock:{rodB7:[33],reelB0:[99],electricRod:[50]}});
 s.tradeLocks={rodB4:true,reelB0:true,electricReel:true};
 s.pendingBag={reelB8:1};s.trips={old:{castRod:'rodB4',castReel:'reelB0'}};
 for(let i=0;i<2;i++){settle(s);RPG.poolInventory(s)}
 assert.equal(c.coins,1096200);
 assert.deepEqual([c.rod,c.reel],[null,null]);
 assert.deepEqual(c.condition,{rod:39,reel:76});
 assert.deepEqual({...c.bag},{j0:1,electricReel:1,electricRod:1});
 assert.deepEqual(c.wornStock,{electricRod:[50]});
 assert.deepEqual(s.tradeLocks,{electricReel:true});
 assert.equal(s.trips.old.castRod,'rodB4');
});
