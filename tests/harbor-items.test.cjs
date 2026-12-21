'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=id=>fs.readFileSync(path.join(__dirname,'../rpg',id+'.js'),'utf8');
const {RPG,AuctionCatalog}=vm.runInNewContext(['model','auction-catalog'].map(read).join('\n')+'\n;({RPG,AuctionCatalog})');
const belt='robinsonBelt',parts=['robinsonMap','robinsonCompass'];
function setup(level=183){
 const state=RPG.fresh(),cmd=(...args)=>RPG.command(state,...args);
 cmd('create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(level);
 return {state,cmd,c};
}

test('both journey items must be in shared inventory and stay there after the check',()=>{
 const {state,cmd,c}=setup();
 assert.equal(RPG.canFinishJourney(),false);
 for(const id of parts){
  c.bag[id]=1;
  assert.equal(RPG.canFinishJourney(c),false);
  delete c.bag[id];
 }
 c.bag.robinsonMap=1;
 for(const qty of [0,-1,'1',.5,Infinity]){
  c.bag.robinsonCompass=qty;
  assert.equal(RPG.canFinishJourney(c),false);
 }
 c.bag.robinsonCompass=1;
 const before=JSON.stringify(state);
 assert.equal(RPG.canFinishJourney(c),true);
 assert.equal(JSON.stringify(state),before);
 cmd('create','robin');
 assert.equal(RPG.canFinishJourney(RPG.current(state)),true);
 cmd('select','nami');
 for(const id of parts)assert.equal(c.bag[id],1);
});

test('journey items cannot be granted, sold, equipped, mailed, auctioned or traded',()=>{
 const {state,c,cmd}=setup();
 const catalog=RPG.requestCatalog();
 c.coins=1000000;
 for(const id of parts){
  c.bag[id]=2;
  const item=RPG.goods[id];
  assert.equal(item.type,'part');
  assert.equal(item.bound,true);
  assert.equal(RPG.soldInShop(item),false);
  assert.equal(RPG.salePrice(item),0);
  assert.equal(AuctionCatalog.quote(id),null);
  assert.equal(RPG.marketCategory(id),null);
  assert.equal(RPG.requestKey(id),null);
  assert.equal(RPG.grantItemKey(id),null);
  assert.equal(RPG.grantItemKey(id,7),null);
  assert.equal(RPG.requestStock(state,id).length,0);
  assert.ok(!catalog.some(row=>row.id===id));
  for(const op of ['buy','sell','papaBuy','papaSell','buyGem','sellGem','sellForgeStone','buyScroll','equip','transfer','delete','discard'])
   assert.throws(()=>cmd(op,id,2));
  for(const op of ['forge','enhanceLab'])assert.throws(()=>cmd(op,id,'bag'));
  assert.equal(c.coins,1000000);
  assert.equal(c.bag[id],2);
 }
 cmd('settle');
 for(const id of parts)assert.equal(c.bag[id],2);
});

test('the belt is a Lv.183 single accessory even across upgrades and presets',()=>{
 const {state,c,cmd}=setup(182),upgraded='forge7_lab_'+belt;
 assert.equal(RPG.goods[belt].level,183);
 assert.ok(RPG.goods[belt].epic&&RPG.goods[belt].treasure);
 assert.equal(RPG.soldInShop(RPG.goods[belt]),false);
 assert.equal(AuctionCatalog.quote(belt),null);
 for(const id of [belt,upgraded]){
  c.bag[id]=2;
  assert.throws(()=>cmd('equip',id,0),/장착 레벨/);
 }
 c.xp=RPG.xpForLevel(183);
 cmd('equip',belt,0);
 assert.throws(()=>cmd('equip',belt,1),/1개/);
 assert.throws(()=>cmd('equip',upgraded,1),/1개/);
 cmd('equip',upgraded,0);
 cmd('saveEquipmentPreset',c.hero,2);
 c.xp=RPG.xpForLevel(182);
 RPG.poolInventory(state);
 assert.equal(c.slots[0],null);
 assert.equal(c.equipmentPresets[2].slots[0],null);
 assert.equal(c.bag[upgraded],2);
});

test('only holding tension and rod limit scale with the belt upgrades, the counter stays fixed',()=>{
 const {c}=setup();
 c.jig='j1';
 const bare=RPG.fightStats(c);
 assert.equal(bare.harborCounter,false);
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
 for(const [id,rate] of [[belt,1],['lab_'+belt,1.2],['forge7_lab_'+belt,1.8]]){
  const equipped={...c,slots:[id]};
  const fight=RPG.fightStats(equipped);
  assert.equal(fight.harborCounter,true);
  near(fight.holdTension/bare.holdTension,1-.2*rate);
  near(RPG.rodLimit(equipped)/RPG.rodLimit(c),1+.25*rate);
  for(const key of ['tension','rushTension','dragDistance','hookMin','hookMax'])assert.equal(fight[key],bare[key]);
  const effect=RPG.accessoryEffect(id);
  assert.ok(effect.includes('버티기 한도 +'+25*rate+'%'));
  assert.ok(effect.includes('장력 증가량 −'+20*rate+'%'));
  assert.match(effect,/선장의 반격.*1초.*회수 거리 \+50%.*돌진당 1회.*중첩 불가/);
 }
});
