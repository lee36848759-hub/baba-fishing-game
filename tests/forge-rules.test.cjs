'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const RPG=runInNewContext(readFileSync(join(__dirname,'..','rpg','model.js'),'utf8')+'\n;RPG');

function crew(coins=1000000){
 const s=RPG.fresh();
 RPG.command(s,'create','usopp');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(100);
 c.coins=coins;
 c.bag.forgeStone=56;
 return {s,c};
}
function forge(s,id,slot,...rolls){
 let calls=0;
 const out=RPG.command(s,'forge',id,slot,()=>{
  assert.ok(calls<rolls.length,'unexpected random draw');
  return rolls[calls++];
 });
 assert.equal(calls,rolls.length);
 return {...out};
}
function rejected(s,id,slot,pattern=/장비/,op='forge'){
 const before=JSON.stringify(s);
 assert.throws(()=>RPG.command(s,op,id,slot,()=>assert.fail('unexpected random draw')),pattern);
 assert.equal(JSON.stringify(s),before);
}

test('seven stages charge once per attempt and keep the existing level on ordinary failure',()=>{
 const {s,c}=crew(620000);
 let id='rodS0';
 c.bag[id]=1;
 for(const [i,chance] of [70,60,50,40,20,20,10].entries()){
  const targetLevel=i+1,cost=targetLevel===7?100000:targetLevel*10000;
  const bonus=targetLevel===7?50:targetLevel*4,stones=targetLevel;
  assert.deepEqual({...RPG.forgeRules[targetLevel]},{chance,cost,stones,bonus,breakChance:targetLevel===7?20:0});
  const before=c.coins,stock=c.bag.forgeStone;
  const fail=forge(s,id,'bag',chance/100);
  assert.deepEqual(fail,{outcome:'fail',id,newId:id,level:i,targetLevel,cost,stones});
  assert.equal(c.coins,before-cost);
  assert.equal(c.bag.forgeStone,stock-stones);
  assert.equal(c.bag[id],1);
  const newId='forge'+targetLevel+'_rodS0';
  assert.deepEqual(forge(s,id,'bag',chance/100-.0001),{outcome:'success',id,newId,level:targetLevel,targetLevel,cost,stones});
  assert.equal(c.coins,before-cost*2);
  assert.equal(c.bag.forgeStone,stock-stones*2);
  assert.equal(c.bag[id],0);
  assert.equal(c.bag[newId],1);
  assert.equal(RPG.goods[newId].rushLimit,RPG.goods.rodS0.rushLimit*(100+bonus)/100);
  id=newId;
 }
 assert.equal(c.coins,0);
 assert.equal(c.bag.forgeStone,0);
 assert.equal(RPG.forgeTargets(s).length,0);
 rejected(s,id,'bag');
});

test('missing or insufficient stones leave the entire bag and balance unchanged before any draw',()=>{
 const {s,c}=crew();
 delete c.bag.forgeStone;
 c.bag.rodS0=1;
 rejected(s,'rodS0','bag',/강화석 1개/);
 for(let target=1;target<=7;target++){
  const id=target===1?'rodS0':'forge'+(target-1)+'_rodS0';
  c.bag[id]=1;
  c.bag.forgeStone=target-1;
  rejected(s,id,'bag',new RegExp('강화석 '+target+'개'));
 }
 for(const invalid of ['5',5.5,Number.MAX_SAFE_INTEGER+1]){
  c.bag.forgeStone=invalid;
  rejected(s,'rodS0','bag',/강화석/);
 }
});

test('only the forge buys stones at 500 coins each and a trade lock still allows crafting',()=>{
 const {s,c}=crew(10000),id='forgeStone',op='sellForgeStone';
 assert.equal(RPG.forgeStoneSellPrice,500);
 assert.equal(RPG.goods[id].type,'part');
 assert.equal(RPG.soldInShop(RPG.goods[id]),false);
 assert.equal(RPG.gemBuyPrice(id),0);
 Object.assign(c.bag,{forgeStone:5,rodS0:1,diamondGem:1});
 for(const other of ['buy','sell','papaBuy','papaSell','buyGem','sellGem','buyScroll'])rejected(s,id,1,/대장간/,other);
 for(const amount of [0,-1,1.1,'2',true,null,10,Number.MAX_SAFE_INTEGER])rejected(s,id,amount,/강화석 수량/,op);
 rejected(s,'diamondGem',1,/강화석/,op);
 c.coins=Number.MAX_SAFE_INTEGER;
 rejected(s,id,1,/코인/,op);
 c.coins=10000;
 RPG.command(s,'setTradeLock',id,true);
 rejected(s,id,1,/잠금|잠긴/,op);
 forge(s,'rodS0','bag',0);
 assert.equal(c.bag[id],4);
 assert.equal(RPG.tradeLocked(s,id),true);
 RPG.command(s,'setTradeLock',id,false);
 RPG.command(s,op,id,3);
 assert.equal(c.bag[id],1);
 assert.equal(c.coins,1500);
 RPG.command(s,op,id,1);
 assert.equal(c.bag[id],0);
 assert.equal(c.coins,2000);
 rejected(s,id,1,/강화석 수량/,op);
});

test('invalid gear, stale slots, insufficient funds and shop bypasses reject without charging or rolling',()=>{
 const {s,c}=crew(9999);
 rejected(s,'forgeStone','bag');
 for(const id of ['j0','starterRod','starterReel','scholarJig','rustRod','blackTee','tranium','unknown',
  'forge0_rodS0','forge8_rodS0','forge1_forge1_rodS0','lab_forge2_rodS0']){
  c.bag[id]=1;
  rejected(s,id,'bag');
 }
 assert.equal(RPG.forgeTargets(s).length,0);
 rejected(s,'rodS0','bag');
 c.bag.rodS0=1;
 for(const slot of ['rod','reel','wear:0:100','acc0',null,{slot:'bag',chance:100}])rejected(s,'rodS0',slot);
 rejected(s,'rodS0','bag',/10,000/);
 c.coins=1000000;c.papaPasses=3;
 for(const id of ['forge1_rodS0','forge5_reelS0','forge7_a5','forge6_lab_a5']){
  assert.equal(RPG.soldInShop(RPG.goods[id]),false);
  for(const op of ['buy','papaBuy'])rejected(s,id,1,/구매/,op);
 }
});

test('only the chosen accessory changes, the trade lock follows it and blocks the risky final attempt',()=>{
 const {s,c}=crew();
 c.bag.a5=3;
 for(const slot of [1,3])RPG.command(s,'equip','a5',slot);
 RPG.command(s,'setTradeLock','a5',true);
 assert.deepEqual(Array.from(RPG.forgeTargets(s),x=>x.slot),['acc1','acc3','bag']);
 let id='a5';
 for(let n=1;n<=6;n++){
  id=forge(s,id,'acc3',0).newId;
  assert.deepEqual([...c.slots],[null,'a5',null,id]);
  assert.equal(c.bag.a5,2);assert.equal(c.bag[id],1);
  assert.ok(RPG.tradeLocked(s,id));
 }
 rejected(s,id,'acc3',/잠금|잠긴/);
 RPG.command(s,'setTradeLock',id,false);
 assert.equal(forge(s,id,'acc3',.79999).outcome,'fail');
 assert.equal(c.slots[3],id);
 const before=c.coins;
 const stock=c.bag.forgeStone;
 assert.deepEqual(forge(s,id,'acc3',.8),{outcome:'destroyed',id,newId:null,level:0,targetLevel:7,cost:100000,stones:7});
 assert.equal(c.coins,before-100000);
 assert.equal(c.bag.forgeStone,stock-7);
 assert.deepEqual([...c.slots],[null,'a5',null,null]);
 assert.equal(c.bag[id],0);assert.equal(c.bag.a5,2);
 assert.ok(RPG.tradeLocked(s,'a5'));
});

test('repairs scale the 1.4% fee by damage and combined gear bonus, with free starter gear',()=>{
 for(const id of ['deepSeaRod','rainbowReel']){
  assert.equal(RPG.repairCost(id,0),3675);
  for(const [stage,cost] of [3675,3822,3969,4116,4263,4410,4557,5513].entries()){
   const prefix=stage?'forge'+stage+'_':'';
   assert.equal(RPG.repairCost(prefix+id,0),cost);
   assert.equal(RPG.repairCost(prefix+'lab_'+id,0),stage===7?6615:Math.ceil(cost*120/100));
   assert.equal(RPG.repairCost(prefix+'lab_'+id,100),0);
  }
 }
 assert.equal(RPG.repairPercent,1.4);
 assert.equal(RPG.repairCost('cursedRod',0),1050);
 assert.equal(RPG.repairCost('cursedReel',50),525);
 assert.equal(RPG.repairCost('starterRod',0),0);
 assert.equal(RPG.repairCost('starterReel',10),0);
 assert.equal(RPG.repairCost('rodS0',-25),24);
 assert.equal(RPG.repairCost('rodS0',0),24);
 assert.equal(RPG.repairCost('rodS0',50),12);
 assert.equal(RPG.repairCost('rodS0',99),1);
 assert.equal(RPG.repairCost('forge1_rodS0',99),2);
 assert.equal(RPG.repairCost('forge3_deepSeaRod',43),2347);
});

test('an enhanced spare charges only for the selected copy and rejects insufficient coins',()=>{
 const {s,c}=crew(3308),id='forge7_lab_deepSeaRod';
 c.bag[id]=2;c.wornStock={[id]:[90,50]};
 assert.equal(RPG.repairRows(s).find(row=>row.id===id&&row.slot===1).cost,3309);
 rejected(s,id,1,/수리 비용/,'repair');
 c.coins=3309;
 RPG.command(s,'repair',id,1);
 assert.equal(c.coins,0);
 assert.deepEqual(c.wornStock[id],[90]);
});

test('a damaged spare retains its own durability across forging, equipping, repair and sale',()=>{
 const {s,c}=crew();
 c.bag.reelS1=4;
 RPG.command(s,'equip','reelS1');
 c.condition.reel=38;
 c.wornStock.reelS1=[21,72];
 assert.deepEqual(Array.from(RPG.forgeTargets(s),x=>x.slot),['reel','bag','wear:0:21','wear:1:72']);
 rejected(s,'reelS1','wear:1:21');
 const {newId}=forge(s,'reelS1','wear:1:72',0);
 assert.equal(c.reel,'reelS1');assert.equal(c.condition.reel,38);
 assert.deepEqual([...c.wornStock.reelS1],[21]);assert.deepEqual([...c.wornStock[newId]],[72]);
 assert.equal(RPG.requestStock(s,newId).length,0);
 rejected(s,newId,'bag');
 RPG.command(s,'equip',newId);
 assert.equal(c.condition.reel,72);
 const before=c.coins;
 RPG.command(s,'repair',newId,c.hero);
 assert.equal(c.coins,before-RPG.repairCost(newId,72));assert.equal(c.condition.reel,100);
 rejected(s,newId,1,/착용/,'sell');
 RPG.command(s,'unequip',newId);
 assert.equal(RPG.requestStock(s,newId)[0].qty,1);
 RPG.command(s,'sell',newId,1);
 assert.equal(c.bag[newId],0);assert.deepEqual([...c.wornStock.reelS1],[38,21]);
});

test('destroying equipped and damaged copies restores the starter without duplicating worn stock',()=>{
 const {s,c}=crew();
 const id='forge6_rodS1';
 c.bag[id]=3;
 c.condition={rod:66};
 RPG.command(s,'equip',id);
 c.condition.rod=41;
 c.wornStock[id]=[24,87];
 assert.equal(forge(s,id,'rod',.9).outcome,'destroyed');
 assert.equal(c.rod,null);assert.equal(c.condition.rod,66);
 assert.deepEqual([...c.wornStock[id]],[24,87]);assert.equal(c.bag[id],2);
 assert.equal(forge(s,id,'wear:0:24',.9).outcome,'destroyed');
 assert.deepEqual([...c.wornStock[id]],[87]);assert.equal(c.bag[id],1);
 rejected(s,id,'wear:0:24');
});

test('inactive equipment cannot be forged until transferred and retains its exact wear across heroes',()=>{
 const {s,c}=crew();
 const rod='fusionRod_2400_70_150_60_60';
 c.bag[rod]=1;
 RPG.command(s,'equip',rod);
 c.condition.rod=43;
 const {newId}=forge(s,rod,'rod',0);
 RPG.command(s,'create','nami');
 const other=RPG.current(s);
 rejected(s,newId,'rod');rejected(s,newId,'bag');
 rejected(s,newId,{from:c.hero},/레벨/,'transfer');
 other.xp=RPG.xpForLevel(95);
 RPG.command(s,'transfer',newId,{from:c.hero});
 assert.equal(c.rod,null);assert.equal(other.rod,newId);assert.equal(other.condition.rod,43);
 const second=forge(s,newId,'rod',0);
 assert.equal(other.rod,second.newId);assert.equal(other.condition.rod,43);
 assert.equal(other.bag.forgeStone,56-1-2);
});

test('forge and one-time lab research commute without losing original epic rolls, grade or market identity',()=>{
 for(const id of ['fusionRod_2400_70_150_60_60','fusionReel_250_70_50_60_60','a5']){
  const expected='forge1_lab_'+id;
  for(const labFirst of [true,false]){
   const {s,c}=crew();
   c.bag[id]=2;
   let key=id;
   for(const lab of [labFirst,!labFirst]){
    if(lab){
     const target=RPG.labKey(key);
     key=RPG.command(s,'enhanceLab',key,'bag');
     assert.equal(key,target);
    }else key=forge(s,key,'bag',0).newId;
   }
   assert.equal(key,expected);
   assert.equal(c.bag.forgeStone,55);
   assert.equal(RPG.baseId(key),id);
   assert.equal(RPG.labRate(key),id==='a5'?1.224:1.248);
   assert.equal(RPG.goods[key].grade,RPG.goods[id].grade);
   assert.equal(RPG.goods[key].lab,true);
   assert.equal(RPG.requestKey(key),key);
   assert.ok(!RPG.labTargets(s).some(x=>x.id===key));
   assert.equal(c.bag[id],1);assert.equal(c.bag[key],1);
   const restored=JSON.parse(JSON.stringify(s));
   RPG.poolInventory(restored);
   rejected(restored,id,'bag',/평생 한 번/,'enhanceLab');
   assert.equal(RPG.current(restored).bag[key],1);
  }
 }
});

test('matching set commands use the strongest spare parts, and a broken pair returns its surviving piece',()=>{
 for(const [op,rod,reel] of [['electricOn','electricRod','electricReel'],['staffOn','staffUpper','staffLower']]){
  const {s,c}=crew();
  const best='forge6_'+rod,partner='forge1_lab_'+reel;
  Object.assign(c.bag,{[rod]:1,[reel]:1,[best]:1,[partner]:1});
  RPG.command(s,op);
  assert.equal(c.rod,best);assert.equal(c.reel,partner);
  if(op==='electricOn')assert.equal(RPG.isElectric(c),true);
  c.condition.reel=65;
  assert.equal(forge(s,best,'rod',.9).outcome,'destroyed');
  assert.equal(c.rod,null);assert.equal(c.reel,null);
  assert.equal(c.bag[best],0);assert.equal(c.bag[partner],1);
  assert.deepEqual([...c.wornStock[partner]],[65]);
  RPG.command(s,op);
  assert.equal(c.rod,rod);assert.equal(c.reel,partner);assert.equal(c.condition.reel,65);
 }
});

test('a specific upgraded set piece can replace the equipped piece without changing its partner',()=>{
 for(const [op,rod,reel] of [['electricOn','electricRod','electricReel'],['staffOn','staffUpper','staffLower']]){
  const {s,c}=crew(),best='forge5_'+rod;
  Object.assign(c.bag,{[rod]:1,[reel]:1,[best]:1});
  RPG.command(s,op,rod);assert.equal(c.rod,rod);
  c.condition.rod=72;c.condition.reel=89;
  RPG.command(s,op,best);assert.equal(c.rod,best);
  const {newId}=forge(s,rod,'wear:0:72',0);
  RPG.command(s,op,newId);
  assert.equal(c.rod,newId);assert.equal(c.condition.rod,72);
  assert.equal(c.reel,reel);assert.equal(c.condition.reel,89);
  rejected(s,'forge6_'+rod,null,/선택/,op);
  rejected(s,'forge6_rodS2',null,/세트/,op);
 }
});

test('upgrading a stored rod restores the correct part and lock after removing either set',()=>{
 for(const set of ['staff','electric']){
  const {s,c}=crew();
  Object.assign(c.bag,{staffUpper:1,staffLower:1,electricRod:1,electricReel:1,rodS2:1,reelS2:1});
  RPG.command(s,'equip','rodS2');RPG.command(s,'equip','reelS2');
  RPG.command(s,'setTradeLock','rodS2',true);
  RPG.command(s,set+'On');
  const {newId}=forge(s,'rodS2','bag',0);
  RPG.command(s,set+'Off');
  assert.equal(c.rod,newId);assert.equal(c.reel,'reelS2');
  assert.equal(RPG.tackleReady(c),true);
  assert.equal(RPG.tradeLocked(s,newId),true);assert.equal(RPG.tradeLocked(s,'rodS2'),false);
 }
});

test('late wear for a forged rod follows that piece and leaves the spare intact',()=>{
 const {s,c}=crew();
 c.bag.rodS1=2;RPG.command(s,'equip','rodS1');
 c.condition.rod=48;c.wornStock.rodS1=[24];
 s.trips.trip={hero:c.hero,castRod:'rodS1',rodDamage:11};
 forge(s,'rodS1','rod',0);
 RPG.command(s,'fightWear','trip');RPG.command(s,'fightWear','trip');
 assert.equal(c.condition.rod,37);assert.deepEqual([...c.wornStock.rodS1],[24]);
});

test('each percentage bin maps to one outcome, including ten successes and twenty losses per 100 final attempts',()=>{
 for(const [n,chance] of [70,60,50,40,20,20,10].entries()){
  const id=n?'forge'+n+'_rodS0':'rodS0';
  const tally={success:0,fail:0,destroyed:0};
  for(let i=0;i<100;i++){
   const {s,c}=crew();
   c.bag[id]=1;
   const result=forge(s,id,'bag',(i+.5)/100);
   tally[result.outcome]++;
   assert.equal(c.coins,1000000-(n===6?100000:10000*(n+1)));
   assert.equal(c.bag.forgeStone,56-(n+1));
  }
  const destroyed=n===6?20:0;
  assert.deepEqual(tally,{success:chance,fail:100-chance-destroyed,destroyed});
 }
});

test('saved Royal rods keep their physical rolls, forge keys and wear while reflecting the new +4 stats',()=>{
 for(const id of ['forge4_royalrodv2_2182_55_94_46_10','forge4_royalrod_2182_55_94_26_6']){
  const {s,c}=crew();
  c.bag[id]=2;
  c.rod=id;
  c.condition={rod:73};
  c.wornStock={[id]:[42]};
  RPG.command(s,'setTradeLock',id,true);
  const loaded=JSON.parse(JSON.stringify(s));
  RPG.poolInventory(loaded);
  const equipped=RPG.current(loaded),item=RPG.goods[equipped.rod];
  assert.equal(equipped.rod,id);
  assert.equal(equipped.bag[id],2);
  assert.equal(equipped.condition.rod,73);
  assert.deepEqual(Array.from(equipped.wornStock[id]),[42]);
  assert.equal(equipped.coins,c.coins);
  assert.equal(equipped.bag.forgeStone,c.bag.forgeStone);
  assert.ok(RPG.tradeLocked(loaded,id));
  assert.equal(item.grade,'S');
  assert.equal(item.forgeLevel,4);
  assert.deepEqual([item.rushLimit,item.hookBonus,item.maxBoost,item.find,item.stunChance,item.stunSeconds],
   [2531.12,63.8,109.04,53.36,.58,10]);
  assert.equal(RPG.rodLimit(equipped),2531.12);
 }
});
