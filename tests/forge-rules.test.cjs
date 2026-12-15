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
 for(const [i,chance] of [70,60,50,40,20,5,1].entries()){
  const targetLevel=i+1,cost=targetLevel===7?100000:targetLevel*10000;
  const bonus=targetLevel===7?50:targetLevel*5;
  assert.deepEqual({...RPG.forgeRules[targetLevel]},{chance,cost,bonus,breakChance:targetLevel===7?10:0});
  const before=c.coins;
  const fail=forge(s,id,'bag',chance/100);
  assert.deepEqual(fail,{outcome:'fail',id,newId:id,level:i,targetLevel,cost});
  assert.equal(c.coins,before-cost);
  assert.equal(c.bag[id],1);
  const newId='forge'+targetLevel+'_rodS0';
  assert.deepEqual(forge(s,id,'bag',chance/100-.0001),{outcome:'success',id,newId,level:targetLevel,targetLevel,cost});
  assert.equal(c.coins,before-cost*2);
  assert.equal(c.bag[id],0);
  assert.equal(c.bag[newId],1);
  assert.equal(RPG.goods[newId].rushLimit,20*(100+bonus)/100);
  id=newId;
 }
 assert.equal(c.coins,0);
 assert.equal(RPG.forgeTargets(s).length,0);
 rejected(s,id,'bag');
});

test('invalid gear, stale slots, insufficient funds and shop bypasses reject without charging or rolling',()=>{
 const {s,c}=crew(9999);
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
 assert.equal(forge(s,id,'acc3',.89999).outcome,'fail');
 assert.equal(c.slots[3],id);
 const before=c.coins;
 assert.deepEqual(forge(s,id,'acc3',.9),{outcome:'destroyed',id,newId:null,level:0,targetLevel:7,cost:100000});
 assert.equal(c.coins,before-100000);
 assert.deepEqual([...c.slots],[null,'a5',null,null]);
 assert.equal(c.bag[id],0);assert.equal(c.bag.a5,2);
 assert.ok(RPG.tradeLocked(s,'a5'));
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
   assert.equal(RPG.baseId(key),id);
   assert.equal(RPG.labRate(key),1.26);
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

test('upgrading a stored rod restores the correct part after removing the staff, with its trade lock',()=>{
 const {s,c}=crew();
 Object.assign(c.bag,{staffUpper:1,staffLower:1,rodB2:1,reelB2:1});
 RPG.command(s,'equip','rodB2');RPG.command(s,'equip','reelB2');
 RPG.command(s,'setTradeLock','rodB2',true);
 RPG.command(s,'staffOn');
 const {newId}=forge(s,'rodB2','bag',0);
 RPG.command(s,'staffOff');
 assert.equal(c.rod,newId);assert.equal(c.reel,'reelB2');
 assert.equal(RPG.tackleReady(c),true);
 assert.equal(RPG.tradeLocked(s,newId),true);assert.equal(RPG.tradeLocked(s,'rodB2'),false);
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

test('each percentage bin maps to just one outcome, including 10 losses per 100 final attempts',()=>{
 for(const [n,chance] of [70,60,50,40,20,5,1].entries()){
  const id=n?'forge'+n+'_rodS0':'rodS0';
  const tally={success:0,fail:0,destroyed:0};
  for(let i=0;i<100;i++){
   const {s,c}=crew();
   c.bag[id]=1;
   const result=forge(s,id,'bag',(i+.5)/100);
   tally[result.outcome]++;
   assert.equal(c.coins,1000000-(n===6?100000:10000*(n+1)));
  }
  const destroyed=n===6?10:0;
  assert.deepEqual(tally,{success:chance,fail:100-chance-destroyed,destroyed});
 }
});
