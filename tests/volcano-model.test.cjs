'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../rpg',name+'.js'),'utf8');
const {RPG,CrystalCombat,waters,profiles,DarkTrial,OceanTrial,ContestEngine}=vm.runInNewContext(
 ['model','fish','scientist/species','volcano/species','crystal/combat','dark/species','dark/engine',
  'ocean/species','ocean/trial','raid/contest-engine'].map(read).join('\n')+
 '\n;({RPG,CrystalCombat,waters,profiles,DarkTrial,OceanTrial,ContestEngine})');
const loc='volcanoIsland',boss='화산왕 이그니온';
const fixed=x=>()=>x;
const count=(f,id)=>RPG.landedFish(f).flatMap(item=>item.kingdomDrops||[]).filter(k=>k===id).length;
function setup(lv=175){
 const s=RPG.fresh();
 RPG.command(s,'create','luffy');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(lv);
 const cast=(draw=.5,grade=.5,forced=null)=>RPG.roll(s,loc,waters,profiles,fixed(draw),false,fixed(grade),forced);
 const craft=()=>RPG.command(s,'volcanoCraft','obsidianRod',null,fixed(.5));
 return {s,c,cast,craft};
}

test('Lv.175 opens 60 Mega-or-better catches and one solo Ultra boss with no prior clear',()=>{
 const {s,c,cast}=setup(174);
 assert.throws(()=>cast(),/Lv\.175/);
 assert.throws(()=>cast(.5,.5,boss),/Lv\.175/);
 c.xp=RPG.xpForLevel(175);
 assert.equal(RPG.bossChance(c,loc),.01);
 assert.throws(()=>cast(.5,.5,waters[loc][1]),/보스/);
 assert.equal(waters[loc].length,61);
 for(const [i,name] of waters[loc].entries()){
  c.condition={rod:100,reel:100};
  const draws=i?[.01,(i-.5)/60]:[.00999];
  const f=RPG.roll(s,loc,waters,profiles,()=>draws.shift()??.5);
  assert.equal(f.name,name);assert.equal(f.boss,i===0);
  assert.ok(!f.champion&&f.price>0&&f.reelDamage>0&&!f.overload);
  assert.equal(!!f.ultra,i===0);assert.equal(!!f.mega,i!==0);
  assert.equal(RPG.catchXp(f),i?5:10);
  RPG.land(s,f);assert.ok(c.seen[loc+'/'+name]);
 }
 c.jig='lureJig';c.condition={rod:100,reel:100};
 for(const draw of [0,.00999,.99]){
  const f=cast(draw,.999,draw===.99?boss:null);
  assert.equal(f.name,boss);
  assert.ok(f.ultra&&!f.mega&&!f.doubleHit&&!f.champion);
  assert.equal(count(f,'obsidian'),3);
  assert.equal(count(f,'ignionScale'),1);
  assert.equal(count(f,'machineHeart'),0);
 }
});

test('a double has two independent grades but only one material roll and one hammer attempt',()=>{
 const {s,c,cast}=setup();
 c.jig='lureJig';
 for(const [grade,ultra] of [[0,false],[.019999,false],[.02,true],[.024999,true],[.025,false],[.999,false]]){
  const f=cast(.02,grade);
  assert.ok(f.doubleHit&&!f.boss&&!f.secondFish.boss);
  for(const item of RPG.landedFish(f)){
   assert.equal(!!item.mega,!ultra);assert.equal(!!item.ultra,ultra);assert.ok(!item.champion);
  }
  assert.equal(count(f,'obsidian'),1);assert.equal(count(f,'smithHammer'),1);
  assert.equal(count(f,'ignionScale'),0);
  assert.equal(RPG.championLength(f),f.cm+f.secondFish.cm);
 }
 assert.equal(RPG.smithHammerMisses(s),0);
 assert.ok(!c.bag.smithHammer&&!c.bag.obsidian);
 const f=cast(.06);
 assert.ok(f.doubleHit);RPG.land(s,f);
 assert.equal(RPG.smithHammerMisses(s),1);
 assert.equal(c.bag.obsidian,1);assert.equal(RPG.hasSmithHammer(c),false);
});

test('obsidian is available from the first landing, drops are independent of treasure boosts and unique to the point',()=>{
 for(const draw of [.059999,.06,.499999,.5,.99]){
  const {s,c,cast}=setup();
  c.reel=RPG.rollEpic('mobidonReel',fixed(.99));c.wing='wisdom';c.jig='rainbowJig';
  const f=JSON.parse(JSON.stringify(cast(draw)));
  assert.ok(!f.boss);
  assert.equal(count(f,'smithHammer'),+(draw<.06));
  assert.equal(count(f,'obsidian'),+(draw<.50));
  RPG.land(s,f);
  assert.equal(c.bag.obsidian||0,+(draw<.50));
  assert.equal(RPG.hasSmithHammer(c),draw<.06);
  const other=RPG.roll(s,'scientistIsland',waters,profiles,fixed(0));
  assert.equal(count(other,'smithHammer')+count(other,'obsidian')+count(other,'ignionScale'),0);
  assert.equal(count(other,'machineHeart'),1);
  RPG.land(s,other);assert.equal(RPG.smithHammerMisses(s),+(draw>=.06));
 }
});

test('Ignion has a 24% hammer chance and keeps one scale and three obsidian',()=>{
 for(const draw of [.06,.119999,.12,.239999,.24]){
  const {c,s,cast}=setup();
  const f=cast(draw,.5,boss);
  assert.equal(count(f,'smithHammer'),+(draw<.24));
  RPG.land(s,f);
  assert.equal(c.bag.smithHammer||0,+(draw<.24));
  assert.equal(c.bag.ignionScale,1);
  assert.equal(c.bag.obsidian,3);
  if(draw<.24)assert.equal(count(cast(0,.5,boss),'smithHammer'),0);
 }
});

test('the 60th successful outing is guaranteed even if its ticket was issued earlier',()=>{
 const {s,c,cast}=setup();
 for(const n of [-1,60,Infinity,'59',59.5])assert.equal(RPG.smithHammerMisses({smithHammerMisses:n}),0);
 const delayed=cast(),winner=cast(.02),abandoned=cast(.02);
 assert.equal(count(abandoned,'smithHammer'),1);
 assert.equal(count(delayed,'smithHammer'),0);
 for(let i=1;i<=59;i++){
  c.condition={rod:100,reel:100};
  RPG.land(s,cast());
  assert.equal(RPG.smithHammerMisses(s),i);
  assert.equal(RPG.hasSmithHammer(c),false);
 }
 c.condition={rod:100,reel:100};
 const pity=cast(.99);
 assert.equal(count(pity,'smithHammer'),1);
 assert.equal(RPG.smithHammerMisses(s),59);
 RPG.land(s,delayed);
 assert.equal(count(delayed,'smithHammer'),1);assert.equal(c.bag.smithHammer,1);
 assert.equal(RPG.smithHammerMisses(s),0);
 for(const stale of [winner,pity]){
  RPG.land(s,stale);assert.equal(count(stale,'smithHammer'),0);
 }
 assert.equal(c.bag.smithHammer,1);
 RPG.command(s,'create','nami');
 const next=RPG.current(s);next.xp=RPG.xpForLevel(175);
 assert.ok(RPG.hasSmithHammer(next));assert.equal(count(cast(.02),'smithHammer'),0);
});

test('the lost hammer cannot be granted, traded, mailed or purchased and obsidian is bound',()=>{
 const {s,c}=setup();
 assert.equal(RPG.grantItemKey('smithHammer'),null);
 for(const id of ['smithHammer','obsidian','ignionScale']){
  assert.equal(RPG.marketCategory(id),null);assert.equal(RPG.requestKey(id),null);
  assert.equal(RPG.soldInShop(RPG.goods[id]),false);
  assert.ok(!RPG.requestCatalog().some(row=>row.id===id));
  c.bag[id]=1;
  for(const op of ['buy','papaBuy','sell','papaSell','buyGem','sellGem','equip'])assert.throws(()=>RPG.command(s,op,id));
  assert.equal(c.bag[id],1);
 }
});

test('the smith checks the level, hammer, recipe, stock and coins before crafting, retaining the hammer',()=>{
 const {s,c,craft}=setup(174);
 c.coins=400000;c.bag.obsidian=40;
 assert.throws(craft,/Lv\.175/);
 c.xp=RPG.xpForLevel(175);
 for(const bad of [undefined,0,-1,.5,'1']){
  c.bag.smithHammer=bad;
  assert.throws(craft,/망치/);
 }
 c.bag.smithHammer=1;
 assert.throws(()=>RPG.command(s,'volcanoCraft','mobidonReel'));
 assert.throws(()=>RPG.command(s,'scientistCraft','obsidianRod'));
 assert.throws(()=>RPG.command(s,'forgeLab','obsidianRod'));
 s.crystalCastleUnlocked=true;assert.throws(()=>RPG.command(s,'crystalCraft','obsidianRod'));
 c.bag.obsidian=19;assert.throws(craft,/흑요석 20개/);assert.equal(c.coins,400000);
 c.coins=199999;c.bag.obsidian=40;assert.throws(craft,/200,000/);assert.equal(c.bag.obsidian,40);
 c.coins=400000;
 const key=craft();
 assert.equal(key,'obsidianRod_2975_85_170_40_45_10');assert.equal(craft(),key);
 assert.equal(c.bag[key],2);assert.equal(c.bag.obsidian+c.coins,0);assert.equal(c.bag.smithHammer,1);
});

test('the six rolls survive grade requests, counter is independent of grade, and invalid keys are rejected',()=>{
 const {s,c}=setup();
 const catalog=RPG.requestCatalog();
 for(const [roll,grade] of [[0,'C'],[.5,'B'],[.7,'A'],[.999,'S']]){
  const key=RPG.rollEpic('obsidianRod',fixed(roll)),item=RPG.goods[key],request='want_obsidianRod_'+grade;
  assert.ok(item.epic&&item.buybackOnly&&item.type==='rod'&&item.level===175);
  assert.equal(item.grade,grade);
  const base=key.slice(0,key.lastIndexOf('_'));
  for(const guard of [5,15]){
   const g=RPG.goods[base+'_'+guard];
   assert.equal(g.grade,grade);assert.equal(g.reflectGuard,guard/100);
  }
  for(const suffix of ['','_4','_16','_10_5'])assert.equal(RPG.goods[base+suffix],undefined);
  c.bag[key]=1;
  assert.equal(RPG.requestKey(key),request);assert.equal(RPG.marketCategory(request),'gear');
  assert.ok(catalog.some(row=>row.id===request));
  assert.equal(RPG.requestStock(s,request)[0].id,key);
 }
 assert.equal(RPG.rollEpic('obsidianRod',fixed(0)),'obsidianRod_2800_75_140_30_35_5');
 assert.equal(RPG.rollEpic('obsidianRod',fixed(.999)),'obsidianRod_3150_95_200_50_55_15');
});

test('forging and research preserve the counter and 12% rush guard, while MAX instant kill uses normal enhancement limits',()=>{
 const {s,c}=setup(174);
 const id=RPG.rollEpic('obsidianRod',fixed(.5)),crystal={loc:'crystalCastle'};
 c.bag[id]=1;c.coins=1000000;c.bag.forgeStone=28;
 assert.throws(()=>RPG.command(s,'equip',id));
 c.xp=RPG.xpForLevel(175);RPG.command(s,'equip',id);
 assert.equal(RPG.fightStats(c).instantLandChance,.45);
 assert.equal(RPG.fightStats(c).rushTension,.88);
 assert.equal(RPG.crystalStats(c).reflectGuard,.1);
 assert.equal(CrystalCombat.counter(crystal,c,fixed(.0999)),'guard');
 assert.equal(CrystalCombat.counter(crystal,c,fixed(.10)),'reflect');
 for(let n=1;n<=7;n++)assert.equal(RPG.command(s,'forge',c.rod,'rod',fixed(0)).outcome,'success');
 const key=RPG.command(s,'enhanceLab',c.rod,'rod'),g=RPG.goods[key];
 assert.equal(key,'forge7_lab_'+id);assert.equal(c.rod,key);
 assert.equal(g.grade,'B');assert.equal(g.reflectGuard,.10);assert.equal(g.instantKill,59);
 assert.match(g.effect,/즉사 59%.*카운터 무효 확률 10%.*흑요석의 인내.*−12%/);
 assert.equal(RPG.fightStats(c).instantLandChance,.59);assert.equal(RPG.fightStats(c).rushTension,.88);
 c.slots[0]='whaleWing';c.condition={rod:25,reel:100};
 assert.ok(Math.abs(RPG.fightStats(c).rushTension-.8*.91)<1e-9);
 assert.equal(RPG.crystalStats(c).reflectGuard,.1);
});

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
function wearIgnion(c){
 for(const id of Object.keys(RPG.ignionRecipe))c[RPG.goods[id].type]=id;
}
test('each landed Ignion drops one shared scale and three obsidian before and after unlocking the smith',()=>{
 const {s,c,cast}=setup();
 c.jig='lureJig';
 const first=cast(.9,.5,boss);
 assert.ok(!c.bag.ignionScale&&!c.bag.smithHammer);
 RPG.land(s,JSON.parse(JSON.stringify(first)));
 assert.equal(c.bag.ignionScale,1);assert.equal(c.bag.obsidian,3);assert.ok(!RPG.hasSmithHammer(c));
 for(const [i,draw] of [[2,0],[3,.5]]){
  c.condition={rod:100,reel:100};
  RPG.land(s,cast(draw,.5,boss));
  assert.equal(c.bag.ignionScale,i);assert.equal(c.bag.obsidian,3*i);assert.equal(c.bag.smithHammer,1);
 }
 RPG.command(s,'create','nami');
 assert.equal(RPG.current(s).bag.ignionScale,3);
});

test('the smith crafts one bound outfit per account from ten scales without spending coins, obsidian or the hammer',()=>{
 const {s,c}=setup(174);
 const forge=id=>RPG.command(s,'volcanoCraft',id);
 assert.deepEqual({...RPG.ignionRecipe},{ignionHat:2,ignionShirt:3,ignionPants:3,ignionBoots:2});
 c.coins=0;c.bag.obsidian=7;c.bag.ignionScale=10;
 assert.throws(()=>forge('ignionHat'),/Lv\.175/);
 c.xp=RPG.xpForLevel(175);
 assert.throws(()=>forge('ignionHat'),/망치/);assert.equal(c.bag.ignionScale,10);
 c.bag.smithHammer=1;
 for(const bad of [0,2,3.2,'10',-1,Infinity]){
  c.bag.ignionScale=bad;
  assert.throws(()=>forge('ignionShirt'),/비늘 3개/);
  assert.equal(c.bag.ignionScale,bad);
 }
 c.bag.ignionScale=10;
 for(const id of ['constructor','witchHat','ignionScale','snowHat'])assert.throws(()=>forge(id));
 for(const [id,qty] of Object.entries(RPG.ignionRecipe)){
  const g=RPG.goods[id],before=c.bag.ignionScale;
  assert.ok(g.epic&&g.bound&&g.fixedOptions&&g.level===175);
  assert.equal(g.art,id);assert.ok(g.effect.includes(RPG.ignionSetEffect));
  assert.equal(RPG.marketCategory(id),null);assert.equal(RPG.requestKey(id),null);
  assert.equal(RPG.soldInShop(g),false);assert.ok(!RPG.goods['forge1_'+id]&&!RPG.goods['lab_'+id]);
  assert.equal(forge(id),id);assert.equal(c.bag.ignionScale,before-qty);
  for(const op of ['buy','papaBuy','sell','papaSell','forge','enhanceLab'])assert.throws(()=>RPG.command(s,op,id));
  RPG.command(s,'equip',id);
  assert.equal(c[g.type],id);assert.throws(()=>forge(id),/이미 보유/);
  assert.equal(c.bag[id],1);assert.equal(c.bag.ignionScale,before-qty);
 }
 assert.equal(c.coins,0);assert.equal(c.bag.obsidian,7);assert.equal(c.bag.smithHammer,1);
 assert.equal(c.bag.ignionScale,0);assert.ok(RPG.ignionSet(c));
 RPG.command(s,'create','nami');
 const next=RPG.current(s);
 next.xp=RPG.xpForLevel(174);
 assert.throws(()=>RPG.command(s,'transfer','ignionHat',{from:'luffy'}));
 next.xp=RPG.xpForLevel(175);next.bag.ignionScale=5;
 assert.throws(()=>forge('ignionHat'),/이미 보유/);
 RPG.command(s,'transfer','ignionHat',{from:'luffy'});
 assert.equal(next.hat,'ignionHat');assert.ok(!RPG.ignionSet(c));
 c.xp=RPG.xpForLevel(174);RPG.normalizeClothing(c);
 assert.ok(!c.shirt&&!c.pants&&!c.boots);
});

test('individual Ignion gear applies the listed bonuses and the four-piece cap stacks once with pets',()=>{
 const {c}=setup();
 const stats=RPG.stats(c),limit=RPG.rodLimit(c);
 c.hat='ignionHat';
 assert.equal(RPG.stats(c).maxHealth,Math.round(stats.maxHealth*1.2));
 const hat=RPG.powerHookMax(c,{ultra:true});
 assert.equal(hat.bonus,75);near(hat.chance,.025*1.75);near(hat.cap,.25);
 c.shirt='ignionShirt';
 near(RPG.rodLimit(c),limit*1.3);near(RPG.stats(c).hook,stats.hook+.20);
 c.pants='ignionPants';
 assert.equal(RPG.healthEquipment(c).heal10,15);near(RPG.fightStats(c).dragDistance,.8);
 assert.ok(!RPG.ignionSet(c));near(RPG.powerHookMax(c).cap,.40);
 c.boots='ignionBoots';
 assert.ok(RPG.ignionSet(c));
 near(RPG.stats(c).wind,stats.wind*1.2);near(RPG.treasureFactors(c).bootFind,1.4);
 near(RPG.encounterBonuses(c).bonus,1.4);
 for(const [grade,cap] of [[{},.43],[{boss:true},.38],[{mega:true},.33],[{ultra:true,boss:true},.28]]){
  near(RPG.powerHookMax(c,grade).cap,cap);
  const high={...c,stats:[5000,0,0,0]};
  for(const lv of [1,100,200]){
   const {cap:actual,chance}=RPG.powerHookMax(high,{...grade,pet:'kkoko',petLevel:lv});
   near(actual,cap+RPG.petCapBonus(lv));near(chance,actual);
  }
  for(const slot of ['hat','shirt','pants','boots']){
   const partial={...c,[slot]:null};
   assert.ok(!RPG.ignionSet(partial));near(RPG.powerHookMax(partial,grade).cap,cap-.03);
  }
 }
});

test('timed modes freeze all four Ignion pieces for replay and use the same hook cap and buffs',()=>{
 for(const [mode,T] of [['dark',DarkTrial],['ocean',OceanTrial],['bingo',ContestEngine],['count',ContestEngine]]){
  const {c}=setup();
  wearIgnion(c);
  const cfg=T===ContestEngine?T.make(mode,18,0,c):T.entry(c,fixed(.375)).dark;
  c.boots=null;
  const g=T.create(JSON.parse(JSON.stringify(cfg))),saved=g.config.angler;
  assert.ok(RPG.ignionSet(saved));
  near(RPG.powerHookMax(saved).cap,.43);
  near(cfg.maxChance,RPG.powerHookMax(saved).chance);
  near(cfg.limit,RPG.rodLimit(saved));
  near(cfg.maxHealth,RPG.stats(saved).maxHealth);
  if(T!==ContestEngine)near(cfg.find,1.4);
  near(g.kit.heal10,15);near(g.fight.dragDistance,.8);
 }
});
