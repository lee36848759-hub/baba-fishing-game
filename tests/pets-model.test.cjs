'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const scripts=['rpg/model.js','rpg/fish.js','rpg/dark/species.js','rpg/dark/engine.js','rpg/poseidon/species.js','rpg/poseidon/chain.js'];
const {RPG,waters,profiles,DarkTrial}=runInNewContext(scripts.map(read).join('\n')+'\n;({RPG,waters,profiles,DarkTrial})');
const ids=['kkoko','pair','geumju','tan','bbaggu','daol','kkul','bokgil'];
const copy=value=>JSON.parse(JSON.stringify(value));
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,actual+' != '+expected);
function player(pet,coins=1000000){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 c.coins=coins;
 c.xp=RPG.xpForLevel(100);
 const command=(op,id,slot=1)=>RPG.command(s,op,id,slot);
 const roll=(loc='fishing',rand=()=>.67)=>RPG.roll(s,loc,waters,profiles,rand,false,()=>.99);
 if(pet){
  command('buyPet',pet);
  command('equipPet',pet);
 }
 return {s,c,command,roll};
}
test('all eight companions and their food survive reload, crew and preset changes in one account slot',()=>{
 const {s,c,command,roll}=player();
 assert.deepEqual(Object.keys(RPG.pets),ids);
 assert.deepEqual(Object.values(RPG.pets).map(p=>p.name),['김꼬꼬','팽이달이','금주','김탄','빡구','다올','꿀','복길이']);
 assert.equal(RPG.petPrice,100000);
 assert.equal(RPG.petFoodPrice,2*RPG.breads.plain[1]);
 assert.equal(RPG.petFoodPrice,60);
 assert.deepEqual(copy(RPG.petState(c)),{owned:{},active:null,food:0});
 const bag=copy(c.bag);
 command('buyPetFood','petFood',10);
 for(const id of ids){
  command('buyPet',id);
  assert.equal(RPG.readyPet(c),null);
  command('equipPet',id);
  assert.equal(RPG.readyPet(c),id);
  assert.equal(roll().pet,id);
  command('unequipPet',id);
 }
 assert.deepEqual(copy(c.bag),bag);
 const expected={owned:Object.fromEntries(ids.map(id=>[id,19])),active:'kkul',food:10};
 command('equipPet','kkul');
 command('switchPreset','nami',2);
 command('create','sanji');
 command('switchPreset','sanji',2);
 const restored=copy(s);
 for(const hero of ['nami','sanji','sanji','nami']){
  RPG.poolInventory(restored);
  RPG.command(restored,'select',hero);
  assert.deepEqual(RPG.petState(RPG.current(restored)),expected);
  assert.equal(RPG.current(restored).coins,199400);
  assert.equal(Object.values(restored.crew).filter(h=>h.pets).length,1);
  assert.equal(RPG.readyPet(RPG.current(restored)),'kkul');
 }
});
test('bad quantities, unavailable or duplicate pets and unaffordable purchases leave all stock and balances unchanged',()=>{
 const {s,c,command}=player('tan',100059);
 assert.equal(c.coins,59);
 const before=copy(s);
 const rejects=(...args)=>{
  assert.throws(()=>RPG.command(s,...args));
  assert.deepEqual(copy(s),before);
 };
 for(const bad of [0,-1,1.5,'1',{},[],NaN,Infinity,undefined,null,1e18,Number.MAX_SAFE_INTEGER]){
  rejects('buyPetFood','petFood',bad);
  rejects('equipPet','tan',bad);
  rejects('unequipPet','tan',bad);
 }
 for(const id of ['constructor','__proto__','',null,undefined,[],['tan'],'j0','petFood']){
  rejects('buyPet',id,1);
  rejects('equipPet',id,1);
 }
 rejects('buyPetFood','tan',1);
 rejects('buyPetFood','petFood',1);
 rejects('buyPet','bbaggu',1);
 rejects('buyPet','tan',1);
 rejects('equipPet','bbaggu',1);
 rejects('unequipPet','kkul',1);
 c.coins=1000000;
 for(const id of [...ids,'petFood']){
  assert.equal(RPG.marketCategory(id),null);
  assert.equal(RPG.requestKey(id),null);
  assert.ok(!RPG.grantItemKey(id));
  for(const op of ['buy','sell','equip','papaSell','forge','enhanceLab'])assert.throws(()=>command(op,id));
 }
 assert.throws(()=>command('buyPet','tan'),/이미/);
 command('buyPet','geumju');
 command('equipPet','geumju');
 assert.throws(()=>command('unequipPet','tan'));
 assert.equal(RPG.readyPet(c),'geumju');
 assert.equal(c.coins,900000);
});
test('independent stamina, late auto-feed and sleep do not use bread or block unassisted fishing',()=>{
 const {s,c,command,roll}=player('daol');
 c.bread={plain:5,power:1};
 command('buyPetFood','petFood',2);
 for(let i=0;i<30;i++){
  RPG.spendStamina(s,i,'day');
  const f=roll();
  const stock=RPG.petState(c);
  assert.equal(f.pet,'daol');
  assert.equal(stock.owned.daol,i<20?19-i:4-i%5);
  assert.equal(stock.food,i<20?2:i<25?1:0);
  near(RPG.powerHookMax(c,f).chance,.1625);
 }
 assert.equal(c.bread.power,0);assert.equal(c.bread.plain,4);
 assert.equal(RPG.readyPet(c),null);
 assert.equal(RPG.petState(c).active,'daol');
 assert.equal(RPG.powerHookMax(c).chance,1/16);
 assert.equal(RPG.powerHookMax(c).cap,.35);
 assert.throws(()=>command('buyPet','daol'),/이미/);
 const sleeping=roll();
 assert.equal(sleeping.pet,null);
 command('buyPetFood','petFood',1);
 assert.equal(RPG.readyPet(c),'daol');
 assert.equal(RPG.powerHookMax(c,sleeping).chance,1/16);
 assert.equal(RPG.powerHookMax(c,{loc:'fishing',hero:'nami'}).chance,1/16);
 c.condition.rod=0;
 assert.throws(()=>roll(),/내구도/);
 assert.equal(RPG.petState(c).food,1);
 c.condition.rod=100;
 const awake=roll();
 command('unequipPet','daol');
 assert.equal(RPG.powerHookMax(c,awake).chance,.1625);
 assert.equal(RPG.petState(c).owned.daol,4);
 assert.equal(RPG.petState(c).food,0);
 assert.equal(roll().pet,null);
 assert.equal(RPG.petState(c).owned.daol,4);
});
test('every encounter in one cast shares one stamina charge including doubles and both chains',()=>{
 const {s,c,roll}=player('pair');
 s.blackRoadUnlocked=true;
 const stock=RPG.petState(c);
 c.jig='lureJig';
 const pair=roll('fishing',()=>.06);
 assert.equal(pair.doubleHit,true);
 assert.equal(pair.secondFish.pet,'pair');
 assert.equal(stock.owned.pair,19);
 c.jig='j0';
 const road=roll('blackRoad');
 assert.equal(road.pet,'pair');
 assert.equal(road.nextFight.pet,'pair');
 assert.equal(stock.owned.pair,18);
 stock.owned.pair=1;
 const first=roll('poseidonSea');
 for(const f of [first,first.nextFight,first.nextFight.nextFight]){
  assert.equal(f.pet,'pair');
  assert.equal(RPG.powerHookMax(c,f).chance,.1625);
 }
 assert.equal(stock.owned.pair,0);
 assert.equal(RPG.readyPet(c),null);
});
test('all eight companions grow from +10 to +20 MAX points within the shared equipment cap',()=>{
 const {c,command}=player();
 const bare=copy(c);
 for(const id of ids)command('buyPet',id);
 assert.equal(RPG.powerHookMax(c).chance,1/16);
 for(const id of ids){
  command('equipPet',id);
  assert.deepEqual(RPG.encounterBonuses(c,true,true),RPG.encounterBonuses(bare,true,true));
  assert.equal(RPG.bossChance(c,'fishing'),RPG.bossChance(bare,'fishing'));
  assert.deepEqual(RPG.stats(c),RPG.stats(bare));
  assert.deepEqual(RPG.healthEquipment(c),RPG.healthEquipment(bare));
  assert.deepEqual(RPG.fightStats(c),RPG.fightStats(bare));
  // 33.125% before the companion, 39.375% on bosses. Mega is already capped.
  const gear={...c,rod:'deepSeaRod',reel:'rainbowReel',jig:'fullMoonJig',hero:'luffy',
   shirt:'captainJacket',slots:['bladeNecklace','bladeNecklace','bladeNecklace','strawHat']};
  c.pets.xp??={};
  for(const [level,chance] of [[1,.1625],[200,.2625]]){
   c.pets.xp[id]=RPG.xpForLevel(level);
   assert.equal(RPG.powerHookMax(c).chance,chance);
   for(const [fish,cap] of [[{},.35],[{large:true},.40],[{champion:true},.40],[{trophy:true},.40],
    [{boss:true},.45],[{boss:true,large:true},.45],[{mega:true},.30],[{boss:true,mega:true},.30]]){
    const base=RPG.powerHookMax({...gear,pets:null},fish);
    const actual=RPG.powerHookMax(gear,fish);
    assert.equal(base.cap,cap);
    assert.equal(actual.cap,cap);
    assert.equal(actual.chance,cap);
   }
  }
 }
 command('unequipPet',ids.at(-1));
 assert.equal(RPG.powerHookMax(c).chance,1/16);
});
test('all eight level-one pets retain a 16.25% actual MAX draw on the last charged trip even after unequipping',()=>{
 for(const id of ids){
  const {c,command,roll}=player(id);
  RPG.petState(c).owned[id]=1;
  const f=roll();
  command('unequipPet',id);
  assert.equal(RPG.readyPet(c),null);
  assert.equal(RPG.powerHookMax(c).chance,1/16);
  assert.equal(RPG.powerHookMax(c,f).chance,.1625);
  let count=0;
  for(let tier=0;tier<16;tier++)for(let band=0;band<150;band++){
   const draws=[(tier+.5)/16,(band+.5)/150];
   const actual=RPG.hookTier(c,false,()=>draws.shift(),false,false,false,f.pet);
   if(actual===15)count++;
   else assert.equal(actual,tier);
  }
  assert.equal(count,390);
 }
});
test('pet XP starts at zero on legacy saves and uses every character threshold without rounding the bonus',()=>{
 const {c}=player('tan');
 const before=copy(c);
 assert.equal(RPG.petProgress(c,'tan').xp,0);
 assert.deepEqual(copy(c),before);
 for(let level=1;level<=200;level++){
  const xp=RPG.xpForLevel(level),maxed=level===200;
  const required=maxed?1:RPG.xpForLevel(level+1)-xp;
  const bonus=.10+.10*(level-1)/199;
  for(const earned of [0,maxed?100:required-1]){
   c.pets.xp={tan:xp+earned};
   const progress=RPG.petProgress(c,'tan');
   assert.equal(progress.level,level);
   assert.equal(progress.xp,xp+earned);
   assert.equal(progress.earned,maxed?1:earned);
   assert.equal(progress.required,required);
   assert.equal(progress.maxed,maxed);
   near(progress.bonus,bonus);
   near(RPG.powerHookMax(c).chance,1/16+bonus);
   assert.equal(progress.effect,'파워후킹 MAX 확률 +'+Number((100*bonus).toFixed(2))+'%p');
  }
 }
});
test('the cast pet earns exactly the character reward for each catch, including both hooks and book XP',()=>{
 const {s,c,roll}=player('tan');
 const initial=c.xp;
 const land=(f,reward)=>{
  const before=c.xp;
  RPG.land(s,f);
  assert.equal(c.xp-before,reward);
  assert.equal(RPG.petProgress(c,'tan').xp,c.xp-initial);
 };
 for(const [flags,reward] of [[{},1],[{champion:true},2],[{boss:true},3],[{mega:true},5],
  [{mega:true,boss:true},5],[{coinBag:true},1],[{gemPouch:{coins:100,gems:[]}},1]]){
  land({...roll(),champion:false,boss:false,mega:false,...flags},reward);
 }
 c.slots[0]='a6';
 c.book=3;
 c.jig='lureJig';
 const pair=roll('fishing',()=>.06);
 assert.equal(pair.doubleHit,true);
 assert.equal(pair.petLevel,RPG.petProgress(c,'tan').level);
 assert.equal(pair.secondFish.petLevel,pair.petLevel);
 Object.assign(pair,{champion:true,boss:false,mega:false});
 pair.secondFish.mega=true;
 land(pair,2+5+1);
 assert.equal(c.book,5);
});
test('sleeping and absent pets earn no XP, while the pet on the ticket keeps its XP across feeding, swaps and reloads',()=>{
 const {s,c,command,roll}=player('pair');
 command('buyPet','tan');
 c.pets.owned.pair=1;
 const last=roll();
 assert.equal(RPG.readyPet(c),null);
 const sleeping=roll();
 assert.equal(sleeping.pet,null);
 command('buyPetFood','petFood',1);
 RPG.land(s,sleeping);
 assert.equal(RPG.petProgress(c,'pair').xp,0);
 command('equipPet','tan');
 const before=c.xp;
 RPG.land(s,last);
 assert.equal(RPG.petProgress(c,'pair').xp,c.xp-before);
 assert.equal(RPG.petProgress(c,'tan').xp,0);
 const tan=roll();
 command('unequipPet','tan');
 const alone=roll();
 command('create','sanji');
 const restored=copy(s);
 RPG.poolInventory(restored);
 const stock=RPG.current(restored);
 RPG.command(restored,'equipPet','pair',1);
 const previous=restored.crew.nami.xp;
 RPG.land(restored,tan);
 const gained=restored.crew.nami.xp-previous;
 assert.ok(gained>0);
 RPG.land(restored,alone);
 assert.equal(stock.xp,0);
 assert.equal(RPG.petProgress(stock,'tan').xp,gained);
 assert.equal(RPG.petProgress(stock,'pair').xp,previous-before);
});
test('the last charge freezes its level through the entire chain, and only later casts use the new level',()=>{
 const {s,c,command,roll}=player('pair');
 const threshold=RPG.xpForLevel(200);
 c.pets.xp={pair:threshold-1};
 c.pets.owned.pair=1;
 const first=roll('poseidonSea');
 assert.equal(RPG.readyPet(c),null);
 const start=c.xp;
 for(const f of [first,first.nextFight,first.nextFight.nextFight]){
  assert.equal(f.petLevel,199);
  near(RPG.powerHookMax(c,f).chance,1/16+.10+.10*198/199);
  RPG.land(s,f);
  assert.equal(RPG.petProgress(c,'pair').level,200);
  assert.equal(RPG.petProgress(c,'pair').xp,threshold-1+c.xp-start);
 }
 command('buyPetFood','petFood',1);
 const next=roll();
 assert.equal(next.petLevel,200);
 assert.equal(RPG.powerHookMax(c,next).chance,.2625);
 const old=copy(next);
 delete old.petLevel;
 assert.equal(RPG.powerHookMax(c,old).chance,.1625);
 const draw=petLevel=>{
  const draws=[0,.16];
  return RPG.hookTier(c,false,()=>draws.shift(),false,false,false,next.pet,undefined,petLevel);
 };
 assert.equal(draw(1),0);
 assert.equal(draw(next.petLevel),15);
});
test('a timed trial freezes the same MAX chance for every pet on its last stamina point',()=>{
 const plain=DarkTrial.create(copy(player().roll('darkSea').dark));
 for(const id of ids){
  const {c,roll}=player(id);
  RPG.petState(c).owned[id]=1;
  const f=roll('darkSea');
  assert.equal(f.pet,id);
  assert.equal(RPG.readyPet(c),null);
  assert.equal(f.dark.angler.tripPet,id);
  const sim=DarkTrial.create(copy(f.dark));
  assert.equal(sim.maxHealth,plain.maxHealth);
  assert.equal(sim.kit.heal10,plain.kit.heal10);
  assert.equal(sim.speed,plain.speed);
  assert.equal(sim.fight.line,plain.fight.line);
  assert.equal(sim.rushLine,1);
  assert.equal(f.dark.maxChance,.1625);
 }
});
