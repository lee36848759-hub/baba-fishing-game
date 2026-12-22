'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const {RPG,AuctionCatalog}=vm.runInNewContext(read('rpg/model.js')+'\n'+read('rpg/auction-catalog.js')+'\n;({RPG,AuctionCatalog})');
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-9,value+' ≠ '+expected);
const tackles={
 crystalRod:['rod',['rushLimit','hookBonus','maxBoost','find','instantKill'],[2400,60,120,40,30],[2700,80,180,60,60]],
 crystalReel:['reel',['value','wind','miss','find','boss'],[240,55,30,40,40],[290,85,50,60,60]]
};
const materials={whiteQuartz:40,blackQuartz:20,amethyst:20,roseQuartz:20};
const gear=['crystalRod_2700_80_180_60_60','crystalReel_290_85_50_60_60','raulRing','museNecklace'];
function setup(level=111){
 const s=RPG.fresh();
 RPG.command(s,'create','usopp');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(level);c.coins=200000;s.crystalCastleUnlocked=true;
 Object.assign(c.bag,materials);
 return {s,c};
}

test('the queen accepts two distinct recipes and charges the agreed materials and coins per craft',()=>{
 const {s,c}=setup();
 const rod=RPG.command(s,'crystalCraft','crystalRod',null,()=>0);
 assert.equal(rod,'crystalRod_2400_60_120_40_30_5');
 assert.equal(c.coins,100000);
 assert.deepEqual(Object.fromEntries(RPG.crystalMaterials.map(k=>[k,c.bag[k]])),
  {whiteQuartz:20,blackQuartz:5,amethyst:10,roseQuartz:15});
 const reel=RPG.command(s,'crystalCraft','crystalReel',null,()=>1-Number.EPSILON);
 assert.equal(reel,'crystalReel_290_85_50_60_60_15');
 assert.equal(c.coins,0);
 for(const id of Object.keys(materials))assert.equal(c.bag[id],0);
 for(const id of [rod,reel]){
  assert.equal(c.bag[id],1);
  RPG.command(s,'equip',id);
  const restored=JSON.parse(JSON.stringify(s));
  RPG.poolInventory(restored);
  assert.equal(RPG.current(restored)[RPG.goods[id].type],id);
 }
});

test('no craft rolls or charges until the episode, level, recipe, inventory and coins are valid',()=>{
 for(const kind of Object.keys(tackles)){
  for(const reason of ['locked','level','coins',...Object.keys(materials)]){
   const {s,c}=setup(reason==='level'?110:111);
   if(reason==='locked')delete s.crystalCastleUnlocked;
   if(reason==='coins')c.coins=99999;
   if(Object.hasOwn(materials,reason))c.bag[reason]=RPG.crystalRecipes[kind][reason]-1;
   const before=JSON.stringify(s);
   let draws=0;
   assert.throws(()=>RPG.command(s,'crystalCraft',kind,null,()=>{draws++;return .5}));
   assert.equal(draws,0);
   assert.equal(JSON.stringify(s),before);
  }
 }
 const {s}=setup(),before=JSON.stringify(s);
 for(const id of ['constructor','__proto__','fusionRod',gear[0],null,['crystalRod']])
  assert.throws(()=>RPG.command(s,'crystalCraft',id),/장비/);
 for(const id of Object.keys(tackles))assert.throws(()=>RPG.command(s,'forgeLab',id));
 for(const id of RPG.crystalMaterials){
  for(const op of ['buy','papaBuy','sell','papaSell','buyGem','sellGem'])assert.throws(()=>RPG.command(s,op,id,1));
  assert.equal(RPG.marketCategory(id),'etc');
 }
 assert.equal(JSON.stringify(s),before);
});

test('the five grade stats and the independent guard roll use inclusive ranges and distinct market families',()=>{
 const catalog=RPG.requestCatalog();
 for(const [kind,[type,fields,min,max]] of Object.entries(tackles)){
  for(const [roll,grade] of [[0,'C'],[.5,'B'],[.7,'A'],[1-Number.EPSILON,'S']]){
   const key=RPG.rollEpic(kind,()=>roll),item=RPG.goods[key];
   assert.equal(item.art,kind);assert.equal(item.type,type);assert.equal(item.grade,grade);
   assert.equal(item.level,111);assert.equal(item.reflectGuard,(5+Math.floor(roll*11))/100);
   if(grade==='C'||grade==='S')assert.deepEqual(fields.map(x=>item[x]),grade==='C'?min:max);
   const want='want_'+kind+'_'+grade;
   assert.equal(RPG.requestKey(key),want);assert.equal(RPG.marketCategory(want),'gear');
   assert.equal(catalog.filter(g=>g.id===want).length,1);
   assert.equal(RPG.requestKey('forge1_'+key),'forge1_'+key);
  }
  for(let i=0;i<5;i++){
   for(const invalid of [min[i]-1,max[i]+1,'0'+min[i]]){
    const parts=[...min];parts[i]=invalid;
    const key=[kind,...parts].join('_');
    assert.equal(RPG.goods[key],undefined);assert.equal(RPG.grantItemKey(key),null);
   }
  }
 }
 for(const id of gear){
  const g=RPG.goods[id];
  assert.equal(RPG.soldInShop(g),false);assert.equal(AuctionCatalog.quote(id),null);
  assert.equal(RPG.salePrice(g),166500);
  assert.equal(RPG.grantItemKey(id,7),'forge7_'+id);
 }
});

test('all four require Lv.111 and guard accessories cannot stack with another version of themselves',()=>{
 const {s,c}=setup(110);
 for(const [i,id] of gear.entries()){
  c.bag[id]=1;
  assert.throws(()=>RPG.command(s,'equip',id,i),/레벨/);
 }
 c.xp=RPG.xpForLevel(111);
 for(const [i,id] of gear.entries())RPG.command(s,'equip',id,i);
 for(const id of ['forge1_raulRing','lab_museNecklace']){
  c.bag[id]=1;
  assert.throws(()=>RPG.command(s,'equip',id,0),/1개/);
 }
 c.xp=RPG.xpForLevel(110);
 RPG.poolInventory(s);
 assert.equal(c.rod,null);assert.equal(c.reel,null);assert.ok(c.slots.every(x=>x===null));
 for(const id of gear)assert.equal(c.bag[id],1);
});

test('five-field legacy tackle retains 15%, other guards combine independently without enhancement multipliers',()=>{
 const {c}=setup();
 for(const prefix of ['','forge1_','lab_','forge7_lab_']){
  const [rod,reel,ring,necklace]=gear.map(k=>prefix+k);
  c.slots=[null,null,null,null];c.rod=rod;c.reel=null;
  near(RPG.crystalStats(c).reflectGuard,.15);
  c.reel=reel;near(RPG.crystalStats(c).reflectGuard,.2775);
  c.slots[0]=ring;c.slots[1]=necklace;
  near(RPG.crystalStats(c).reflectGuard,.414775);
  c.slots[2]='crystalTiara';
  near(.5*(1-RPG.crystalStats(c).reflectGuard),.26335125);
  c.slots[2]='forge7_lab_crystalTiara';
  near(RPG.crystalStats(c).reflectGuard,1-.85**2*.90**3);
  for(const id of [rod,reel])assert.match(RPG.goods[id].effect,/카운터 무효 15%/);
  for(const id of [ring,necklace])assert.match(RPG.accessoryEffect(id),/카운터 무효 10%/);
  for(const id of [rod,reel,ring,necklace,prefix+'crystalTiara'])
   assert.match(RPG.goods[id].effect,/무효 시 반사와 원래 스턴·즉사 모두 취소/);
 }
});

test('all eleven guard rolls survive forging, research, market listing and reload without affecting grade',()=>{
 for(let n=5;n<=15;n++){
  const draw=(n-5+.5)/11;
  const roll=()=>{const values=[0,draw];return ()=>values.shift()};
  const items=Object.keys(tackles).map(kind=>{
   let i=0;
   const key=RPG.rollEpic(kind,()=>++i===6?draw:.5);
   assert.equal(i,6);assert.equal(RPG.goods[key].grade,'B');
   return key;
  });
  items.push(...['라울','뮤즈'].map(name=>RPG.rollCastleDrop({boss:true,name},1,roll())),RPG.rollCrystalGear(1,roll()));
  const {s,c}=setup();
  for(const [i,id] of items.entries()){
   const type=['crystalRod','crystalReel','raulRing','museNecklace','crystalTiara'][i];
   assert.equal(RPG.goods[id].art,type);
   if(i>=2)assert.equal(id,n===10?type:type+'_'+n);
   for(const prefix of ['','forge7_','lab_','forge7_lab_']){
    const k=prefix+id;
    assert.equal(RPG.goods[k].reflectGuard,n/100);
    assert.ok(RPG.goods[k].effect.includes('카운터 무효 '+n+'%'));
   }
   assert.equal(RPG.grantItemKey(id),id);
   assert.equal(RPG.tradeLocked(s,id),false);
   c.bag[id]=1;
   assert.ok(RPG.requestStock(s,RPG.requestKey(id)).some(item=>item.id===id&&item.qty===1));
   RPG.command(s,'equip',id,Math.max(0,i-2));
  }
  const restored=JSON.parse(JSON.stringify(s));RPG.poolInventory(restored);
  const hero=RPG.current(restored);
  assert.deepEqual([hero.rod,hero.reel,...hero.slots.slice(0,3)],items);
  near(RPG.crystalStats(hero).reflectGuard,1-(1-n/100)**5);
  for(const family of ['raulRing','museNecklace','crystalTiara']){
   const other=family+(n===15?'_5':'_15');
   hero.bag[other]=1;
   assert.throws(()=>RPG.command(restored,'equip',other,3),/1개/);
  }
 }
 for(const family of [...gear.slice(0,2),'raulRing','museNecklace','crystalTiara']){
  for(const bad of ['4','16','07','-1','5_5','15.0'])assert.equal(RPG.grantItemKey(family+'_'+bad),null);
 }
});
test('each glass whale item has a 0.002% base rate and only tiaras roll a guard',()=>{
 const chance=RPG.crystalGearChance;
 assert.equal(chance,.00002);
 for(const [draw,id] of [[0,'crystalTiara_15'],[chance-1e-12,'crystalTiara_15'],[chance,'crystalBrooch_100'],[chance*2,undefined]]){
  const rolls=[draw,.99999];
  assert.equal(RPG.rollCrystalGear(1,()=>rolls.shift()),id);
  assert.equal(rolls.length,id?0:1);
 }
});
test('Raul grants hold, HP and hook. Muse grants reel, regeneration and a fixed two-second cooldown reduction',()=>{
 const {c}=setup();
 c.rod=gear[0];c.reel=gear[1];
 const base=RPG.stats(c),hold=RPG.rodLimit(c);
 near(RPG.fightStats(c,{}).instantLandChance,.6);
 near(RPG.encounterBonuses(c,false,false).treasure,1.6*1.6);
 near(RPG.bossChance(c,'crystalGate'),.016);
 for(const [prefix,rate] of [['',1],['lab_',1.2],['forge7_lab_',1.8]]){
  c.slots=[prefix+'raulRing',prefix+'museNecklace',null,null];
  const now=RPG.stats(c);
  near(now.hook,base.hook+.10*rate);
  near(now.wind,base.wind*(1+.15*rate));
  assert.equal(now.maxHealth,Math.round(base.maxHealth*(1+.15*rate)));
  near(RPG.rodLimit(c),hold*(1+.15*rate));
  assert.equal(RPG.powerHookCooldown(c),6);
  near(RPG.healthEquipment(c).heal10,10*rate);
  c.condition={rod:0};near(RPG.rodHookRatio(c),RPG.stats(c).hook/now.hook);
  c.condition.rod=100;
 }
});

test('Baba Cup prediction and generated server replay agree with enhanced castle gear in both modes',()=>{
 const engine=read('rpg/raid/contest-engine.js');
 const client=vm.runInNewContext(['model','fish','dark/species','dark/engine'].map(id=>read('rpg/'+id+'.js')).join('\n')+
  '\n'+engine+'\n;ContestEngine');
 const built=read('supabase/functions/baba-contest/rules.generated.ts');
 assert.ok(built.includes(read('rpg/model.js').trim())&&built.includes(engine.trim()),'refresh the generated Cup rules');
 // Leave the TypeScript session and HTTP bindings out of this local replay.
 const server=vm.runInNewContext(built.slice(0,built.indexOf('const cors ='))+
  built.slice(built.indexOf('const ContestEngine='),built.indexOf('export { RPG,'))+'\n;ContestEngine');
 const {c}=setup(),[rod,reel,ring,necklace]=gear.map(k=>'forge7_lab_'+k);
 Object.assign(c,{rod,reel,slots:[ring,necklace,null,null]});
 for(const mode of ['bingo','count']){
  const predicted=client.make(mode,337,1,c),verified=server.make(mode,337,1,c);
  assert.equal(JSON.stringify(predicted),JSON.stringify(verified));
  assert.equal(verified.cooldown,6*verified.rate);
  const local=client.create(predicted),replay=server.create(verified);
  for(let tick=0;tick<predicted.ticks;tick++){
   let input=['rush','warning'].includes(client.stage(local))?2:1;
   if(!local.wait&&local.charge>=predicted.cooldown)input|=4;
   client.step(local,input);server.step(replay,input);
  }
  assert.ok(local.caught.length>0);
  assert.equal(JSON.stringify(client.score(local)),JSON.stringify(server.score(replay)));
  assert.equal(client.coins(local),server.coins(replay));
 }
});
