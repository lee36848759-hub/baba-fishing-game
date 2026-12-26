const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const waters={fishing:['boss','fish'],ghostIsland:['boss','fish','ghost']};
const profiles={boss:[120,180,40,120],fish:[100,150,.1,.15],ghost:[100,150,.1,.15]};
const src=['rpg/model.js','rpg/dark/species.js','rpg/dark/engine.js'].map(read).join('\n');
const {RPG,DarkTrial}=vm.runInNewContext(src+'\n;({RPG,DarkTrial})',{waters,profiles});
function trip(draw=.5,loc='fishing',boss=null){
 const s=RPG.fresh();
 RPG.command(s,'create','luffy');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(110);
 let next=0;
 const f=s.trips.cast=RPG.roll(s,loc,waters,profiles,()=>.5,false,()=>next++===0?draw:.5,boss);
 return {s,c,f};
}

test('one exclusive grade draw gives 6% Mega and 1.5% Ultra, scaled on Ghost Island',()=>{
 assert.equal(RPG.megaChance,.06);
 assert.equal(RPG.ultraChance,.015);
 for(const [loc,mega,end] of [['fishing',.06,.075],['ghostIsland',.30,.375]]){
  for(const [draw,grade] of [[0,'mega'],[mega-1e-7,'mega'],[mega,'ultra'],[end-1e-7,'ultra'],[end,'normal']]){
   const {f}=trip(draw,loc);
   assert.deepEqual([!!f.mega,!!f.ultra],[grade==='mega',grade==='ultra'],loc+' '+draw);
  }
 }
 const {f}=trip(.31,'ghostIsland','boss');
 assert.ok(f.boss&&f.mega&&!f.ultra);
});

test('Ultra exceeds Mega size and pressure and permits a controlled fight despite an overloaded starter rod',()=>{
 const {f:mega}=trip(.01),{f:ultra}=trip(.065);
 assert.ok(ultra.cm>mega.cm&&ultra.kg>mega.kg&&ultra.large);
 assert.ok(ultra.megaPower>mega.megaPower);
 assert.equal(ultra.overload,false);
 assert.equal(RPG.megaRush(ultra,3).warning,'first');
 assert.equal(RPG.megaRush(ultra,4.5).inRush,true);
 assert.equal(RPG.megaRush(trip().f,3),null);
});

test('landing preserves Ultra in shared stock and awards 10 XP and triple price, retaining boss pricing',()=>{
 const base=RPG.fishPrice({kg:100});
 assert.equal(RPG.fishPrice({kg:100,ultra:true,champion:true}),3*base);
 assert.equal(RPG.fishPrice({kg:100,ultra:true,boss:true}),4*base);
 for(const [draw,boss,xp] of [[.065,null,10],[.065,'boss',10],[.01,null,5]]){
  const {s,c,f}=trip(draw,'fishing',boss),before=c.xp;
  assert.equal(f.price,RPG.fishPrice(f)*(f.bungman?2:1));
  RPG.land(s,f);
  assert.equal(c.xp-before,xp);
  const item=RPG.current(s).fish.at(-1);
  assert.deepEqual([!!item.ultra,!!item.mega,item.price],[xp===10,xp===5,f.price]);
 }
});

const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-12,`${value} != ${expected}`);

test('MAX caps with and without a pet govern actual tier draws for every grade and boss variant',()=>{
 const {c}=trip();
 assert.equal(RPG.powerHookMax(c,{ultra:true}).chance,.025);
 assert.equal(RPG.powerHookMax(c,{mega:true}).chance,.0375);
 assert.equal(RPG.powerHookMax(c,{ultra:true},13).chance,.03);
 assert.equal(RPG.powerHookMax(c,{mega:true},13).chance,.04);
 assert.equal(RPG.powerHookMax(c,{ultra:true},12).chance,1/16);
 c.rod='forge7_lab_deepSeaRod';c.reel='forge7_lab_rainbowReel';
 c.slots=['soulNecklace','forge7_lab_knightBelt10','heraclesRing','keeperFang'];
 Object.assign(c,{hat:'captainHat',shirt:'captainJacket',boots:'captainBoots',jig:'scholarJig'});
 for(const boss of [false,true])for(const [pet,petLevel,extra] of [[null,1,0],['kkul',1,.01],['kkul',200,.05]]){
  for(const variant of [{},{large:true},{champion:true},{mega:true},{ultra:true}]){
   const fish={...variant,boss,pet,petLevel,soulBoost:true};
   const normalCap=(fish.ultra ? .25 : fish.mega ? .30 : boss ? .35 : .40)+extra;
   near(RPG.powerHookMax(c,{...fish,soulBoost:false}).cap,normalCap);
   const expected=.50;
   const {chance,cap}=RPG.powerHookMax(c,fish);
   near(cap,expected);
   near(chance,expected);
   // The first draw misses the original 1/16. Probe both sides of the conditional MAX threshold.
   function hook(delta,rules,limit=expected){
    const rolls=[0,(16*limit-1)/15+delta];
    return RPG.hookTier(c,boss,()=>rolls.shift(),fish.large||fish.champion,fish.mega,fish.soulBoost,pet,rules,petLevel,fish.ultra);
   }
   assert.equal(hook(-1e-7,17,normalCap),15);
   assert.notEqual(hook(1e-7,17,normalCap),15);
   assert.equal(hook(-1e-7),15);
   assert.notEqual(hook(1e-7),15);
  }
 }
});

test('stored companion XP raises only the ceiling, linearly from +1 to +5 points over 199 steps',()=>{
 const {c}=trip();
 c.pets={active:'kkul',owned:{kkul:20},food:0,xp:{}};
 c.stats[0]=24;
 for(let lv=1;lv<=200;lv++){
  const xp=c.pets.xp.kkul=RPG.xpForLevel(lv);
  const progress=RPG.petProgress(c,'kkul'),{cap,chance}=RPG.powerHookMax(c);
  const bonus=.01+.04*(lv-1)/199;
  assert.equal(progress.level,lv);
  assert.equal(progress.xp,xp);
  near(progress.bonus,bonus);
  near(cap,.4+bonus);
  near(chance,1/16+.0024);
 }
});

test('the last stamina point freezes the pet level for a cast and later XP changes affect only future casts',()=>{
 const {s,c}=trip();
 const xp=RPG.xpForLevel(100)-1;
 c.pets={active:'kkul',owned:{kkul:1},food:0,xp:{kkul:xp}};
 const f=RPG.roll(s,'fishing',waters,profiles,()=>.5);
 assert.equal(f.petLevel,99);
 assert.equal(RPG.readyPet(c),null);
 near(RPG.powerHookMax(c).cap,.40);
 const asleep=RPG.roll(s,'fishing',waters,profiles,()=>.5);
 RPG.land(s,f);
 assert.equal(c.pets.xp.kkul,xp+1);
 c.pets.food=1;
 near(RPG.powerHookMax(c).cap,.41+.04*99/199);
 near(RPG.powerHookMax(c,f).cap,.41+.04*98/199);
 near(RPG.powerHookMax(c,asleep).cap,.40);
});

test('Dark Trial preserves rule-11 direct pet boosts and uses frozen pet levels for new ceilings',()=>{
 const {c}=trip();
 c.pets={active:'kkul',owned:{kkul:20},food:0,xp:{kkul:RPG.xpForLevel(200)}};
 const {angler,rules}=DarkTrial.entry(c,()=>.5).dark;
 assert.equal(rules,20);
 c.pets.active=null;
 const legacy=RPG.powerHookMax(angler,{},11),current=RPG.powerHookMax(angler,{},rules);
 near(legacy.cap,.40);
 near(legacy.chance,1/16+.20);
 near(current.cap,.45);
 near(current.chance,1/16);
});

test('Dark Trial triples Ultra for new entries while preserving rule-19 grades and rule-10 MAX caps',()=>{
 const {c,f}=trip(.5,'darkSea');
 assert.equal(DarkTrial.ultraChance,.0375);
 // Seed 5 belongs to the old Ultra interval; seed 60 belongs to the new one.
 const config={...f.dark,seed:60};
 const current=DarkTrial.create(config),legacy=DarkTrial.create({...config,seed:5,rules:10});
 assert.ok(DarkTrial.create({...config,seed:5,rules:19}).fish.ultra);
 assert.ok(DarkTrial.create({...config,seed:5}).fish.champion);
 const oldFish=DarkTrial.create({...config,rules:19}).fish;
 assert.ok(!oldFish.ultra&&!oldFish.mega&&!oldFish.champion);
 assert.ok(current.fish.ultra&&!current.fish.mega);
 assert.equal(RPG.powerHookMax(c,current.fish,config.rules).cap,.25);
 assert.ok(!legacy.fish.ultra&&!legacy.fish.mega&&!legacy.fish.champion);
 assert.equal(legacy.seed,3732498439);
 assert.equal(RPG.powerHookMax(c,{},10).cap,.35);
 assert.equal(RPG.powerHookMax(c,{boss:true},10).cap,.45);
 assert.equal(RPG.powerHookMax(c,{},config.rules).cap,.40);
});

test('Dark Trial replay retains an independent Ultra on the second lure hook',()=>{
 const {c}=trip();
 c.jig='lureJig';
 const entry=DarkTrial.entry(c,()=>222/4294967296).dark;
 for(const config of [entry,{...entry,seed:11,rules:19}]){
  const fish=DarkTrial.create(config).fish;
  assert.ok(fish.doubleHit&&!fish.ultra&&fish.secondFish.ultra);
  assert.deepEqual(DarkTrial.replay(config,[],1).fish,fish);
  assert.equal(fish.secondFish.price,RPG.fishPrice(fish.secondFish));
 }
});

test('soul absorption overrides grade caps but preserves manual bonuses for old timed runs',()=>{
 const {c}=trip();
 c.slots=['soulNecklace'];
 const soul={soulBoost:true};
 for(const [grade,cap] of [[{},.4],[{boss:true},.35],[{mega:true},.30],[{ultra:true,boss:true},.25]]){
  for(const version of [undefined,18]){
   const current=RPG.powerHookMax(c,{...grade,...soul},version);
   assert.equal(current.cap,.50);assert.equal(current.chance,.50);
  }
  const result=RPG.powerHookMax(c,{...grade,...soul},17);
  assert.equal(result.cap,cap);
  const base=grade.ultra?.025:grade.mega?.0375:grade.boss?.05:.0625;
  near(result.chance,Math.min(cap,base*6));
 }
 assert.equal(RPG.powerHookMax(c,{...soul,mega:true},10).chance,6/16);
});

test('Ultra repeats its rush for three seconds and keeps its champion wear and rewards',()=>{
 const {f}=trip(.065);
 const second=3+1+f.burstDuration+.7;
 assert.equal(RPG.megaRush(f,second+.01).inRush,true);
 assert.equal(RPG.megaRush(f,second+2.95).inRush,true);
 assert.equal(RPG.megaRush(f,second+3.05).inRush,false);
 const champ={...f,champion:true};
 assert.equal(RPG.championWear(champ),Math.min(10,Math.ceil(f.cm/100)));
 assert.equal(RPG.catchXp(champ),10);
});
