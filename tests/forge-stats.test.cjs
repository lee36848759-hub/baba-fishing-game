'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const {RPG,waters,profiles}=runInNewContext(read('rpg/model.js')+'\n'+read('rpg/fish.js')+'\n;({RPG,waters,profiles})');
const near=(a,b,key='')=>assert.ok(Math.abs(a-b)<1e-9,key+' '+a+' != '+b);
const percentages=[0,4,8,12,16,20,24,50];
function crew(name='usopp'){
 const state=RPG.fresh();
 RPG.command(state,'create',name);
 const hero=RPG.current(state);
 hero.xp=RPG.xpForLevel(99);
 return {hero,state};
}

test('only one canonical stage and one optional research prefix can describe eligible gear',()=>{
 const invalid=['forge0_rodS0','forge8_rodS0','forge01_rodS0','forge-1_rodS0','forge1_','forge1_lab_',
  'lab_forge2_rodS1','forge1_forge2_rodS0','forge7_lab_lab_ruby','forge3_lab_forge1_reelS0',
  'forge1_ancientrod2','forge1_j0','forge1_lab_scholarJig','forge4_poseidonShirt','forge2_rustRod',
  'forge2_constructor','forge3___proto__','forge7_fusionRod_9999_70_150_60_60','forge1_'.repeat(2000)+'a5'];
 for(const id of invalid){
  assert.equal(Object.hasOwn(RPG.goods,id),false,id);
  assert.equal(RPG.goods[id],undefined,id);
  assert.equal(RPG.marketCategory(id),null,id);
  assert.equal(RPG.requestKey(id),null,id);
 }
 const catalog=Object.keys(RPG.goods);
 for(const [id,item] of Object.entries(RPG.goods)){
  if(!['rod','reel','acc'].includes(item.type))continue;
  if(item.fixedOptions){
   assert.ok(['soulNecklace','seriOrb','nasrNecklace'].includes(id),id);
   for(const prefix of ['forge1_','lab_','forge7_lab_'])assert.equal(RPG.goods[prefix+id],undefined);
   continue;
  }
  const original=JSON.stringify(item);
  for(const prefix of ['','lab_']){
   const key='forge7_'+prefix+id,g=RPG.goods[key];
   assert.equal(RPG.baseId(key),id);
   assert.equal(RPG.unforge(key),prefix+id);
   assert.equal(RPG.forgeLevel(key),7);
   assert.equal(g.baseId,id);assert.equal(g.art,item.art||id);
   assert.equal(g.lab,!!prefix);assert.equal(g.forgeLevel,7);
   assert.match(g.name,/\+7/);assert.doesNotMatch(g.effect,/NaN|undefined/);
   assert.equal(g.price,item.price);assert.equal(g.level,item.level);
   assert.equal(RPG.soldInShop(g),false);
   assert.equal(RPG.marketCategory(key),id==='kuwaPendant'?null:item.type==='acc'?'acc':'gear');
   assert.equal(RPG.requestKey(key),id==='kuwaPendant'?null:key);
   if(item.type==='acc')assert.equal(RPG.accessoryEffect(key),g.effect);
  }
  assert.equal(JSON.stringify(item),original,id);
 }
 assert.deepEqual(Object.keys(RPG.goods),catalog);
});

test('each ordinary rod and reel adds four points per stage to +6, then reaches fifty percent at +7',()=>{
 const {hero}=crew();
 const bare=RPG.stats(hero);
 for(const [stage,pct] of percentages.entries()){
  assert.equal(RPG.forgeBonus(stage),pct);
  for(const [id,g] of Object.entries(RPG.goods).filter(([,item])=>item.ordinary)){
   const original={...hero,[g.type]:id};
   const key=stage?'forge'+stage+'_'+id:id,wearing={...hero,[g.type]:key},rate=1+pct/100;
   assert.equal(RPG.forgeLevel(key),stage);near(RPG.labRate(key),rate);
   assert.equal(RPG.goods[key].style,g.style);
   if(g.type==='rod'){
    near(RPG.rodLimit(wearing),g.rushLimit*rate,key);
    near(RPG.stats(wearing).hook-bare.hook,(RPG.stats(original).hook-bare.hook)*rate,key);
    assert.equal(RPG.goods[key].value,g.value,'rod weight stays fixed');
   }else{
    const originalWind=RPG.stats(original).wind;
    const rawWind=bare.wind+(originalWind-bare.wind)*rate;
    near(RPG.stats(wearing).wind,Math.min(rawWind,originalWind*1.8/rate),key);
    near(RPG.fightStats(wearing).reel,RPG.fightStats(original).reel*rate,key);
    near(RPG.goods[key].value,g.value*rate,key);
   }
  }
 }
});

test('epic rolls keep their grade and scale from their initial options, including research',()=>{
 const {hero}=crew();
 const rod='fusionRod_2400_70_150_60_60',reel='fusionReel_250_70_50_60_60';
 for(const id of [rod,reel,'royalrodv2_2034_37_56_43_8','knightv2_47_12_194_32_25','royalrod_2034_37_56_23_5','knight_47_12_194_16_14']){
  const item=RPG.goods[id];
  for(const [prefix,rate] of [['lab_',1.2],['forge1_lab_',1.248],['forge6_',1.24],['forge7_',1.5],['forge7_lab_',1.8]]){
   const key=prefix+id,g=RPG.goods[key];
   assert.equal(g.grade,item.grade);assert.equal(g.art,item.art);
   assert.equal(RPG.requestKey(key),key);
   assert.notEqual(RPG.requestKey(key),RPG.requestKey(id));
   near(RPG.labRate(key),rate,key);
   for(const field of ['rushLimit','hookBonus','maxBoost','stunChance','wind','miss','boss','find']){
    if(item[field])near(g[field],item[field]*rate,key+' '+field);
   }
   if(item.instantKill){
    const researchRate=prefix.includes('lab_')?1.2:1;
    const researched=item.instantKill*researchRate;
    near(g.instantKill,researched+Math.min(researched,10)*(rate/researchRate-1),key+' instant kill');
   }
   if(item.stunSeconds)near(g.stunSeconds,item.stunSeconds,key+' stun duration');
  }
 }
 hero.rod='forge7_lab_'+rod;hero.reel='forge7_'+reel;
 near(RPG.rodLimit(hero),4320);near(RPG.powerHookMax(hero).bonus,270);
 near(RPG.bossChance(hero,'scylla'),.019);
 near(RPG.goods[hero.rod].instantKill,77);near(RPG.fightStats(hero).instantLandChance,.70);
});

test('special gear keeps set and one-shot effects while increasing scaled combat bonuses',()=>{
 const {hero}=crew();
 hero.rod='forge7_lab_electricRod';hero.reel='forge2_electricReel';
 assert.equal(RPG.isElectric(hero),true);near(RPG.rodLimit(hero),2700);
 assert.match(RPG.goods[hero.reel].effect,/파이팅당 1회/);
 near(RPG.stats(hero).hook,1.79);near(RPG.stats(hero).wind,1.49);
 hero.rod='forge7_afterglowRod';hero.reel='forge7_lab_rainbowReel';
 assert.match(RPG.goods[hero.rod].effect,/더블 MAX 확률 75%.*1\.75배.*12초.*45%/);
 near(RPG.powerHookMax(hero).bonus,204);near(RPG.fightStats(hero).instantLandChance,.17);
 hero.rod='forge7_deepSeaRod';near(RPG.fightStats(hero).instantLandChance,.42);
 hero.rod='forge6_blackKnightRod';hero.reel='forge3_lab_blackKnightReel';
 assert.equal(RPG.blackSeaSet(hero),true);near(RPG.powerHookMax(hero).bonus,100);
 hero.shirt='poseidonShirt';hero.pants='poseidonPants';hero.slots=['forge7_poseidonManica'];
 assert.equal(RPG.poseidonSet(hero),true);near(RPG.fightStats(hero).tension,.7);
 assert.equal(RPG.powerHookCooldown(hero),7);
});

test('four copies of the same accessory keep their individual stock, forge and research effects',()=>{
 const {hero,state}=crew(),bare=RPG.stats(hero);
 const pieces=[['a5',1],['lab_a5',1.2],['forge1_a5',1.02],['forge7_lab_a5',1.5]];
 for(const [slot,[id,rate]] of pieces.entries()){
  hero.bag[id]=1;
  RPG.command(state,'equip',id,slot);
  near(RPG.labRate(id),rate,id);
 }
 assert.deepEqual(Array.from(hero.slots),pieces.map(([id])=>id));
 near(RPG.stats(hero).hook,bare.hook*1.472);
});

test('rolled relics, owner effects and chance caps apply in combat',()=>{
 const {hero}=crew(),base=RPG.stats(hero);
 hero.slots=['forge1_guardianRing47','forge7_lab_knightBelt9','forge2_ambrosia43','forge6_heraclesRing'];
 near(RPG.stats(hero).wind,base.wind*1.36);
 near(RPG.powerHookMax(hero).bonus,48.88+180+24.8);
 near(RPG.fightStats(hero).instantLandChance,.104);
 near(RPG.fightStats(hero).beltStunChance,.9);near(RPG.fightStats(hero).beltStunSeconds,9);
 near(RPG.healthEquipment(hero).heal10,12.4);near(RPG.healthEquipment(hero).heal15,16.2);
 hero.slots=['forge1_lab_ruby','forge7_strawHat'];
 near(RPG.fightStats(hero).powerHookStunChance,.1224);near(RPG.fightStats(hero).powerStunSeconds,3);
 hero.hero='luffy';
 near(RPG.fightStats(hero).powerHookStunChance,.3724);near(RPG.fightStats(hero).powerStunSeconds,3);
 hero.slots=['forge7_lab_ruby','forge7_lab_strawHat'];
 near(RPG.fightStats(hero).powerHookStunChance,.45);near(RPG.fightStats(hero).powerStunSeconds,3);
 hero.hero='zoro';hero.slots=['threeBelt','forge3_threeBelt'];
 near(RPG.fightStats(hero).holdStunChance,.412);near(RPG.fightStats(hero).holdStunSeconds,5);
 hero.slots=Array(4).fill('forge7_lab_threeBelt');assert.equal(RPG.fightStats(hero).holdStunChance,.9);
 near(RPG.fightStats(hero).holdStunSeconds,5);
 hero.hero='chopper';hero.slots=Array(4).fill('forge7_lab_medicineCase');
 assert.equal(RPG.fightStats(hero).reelMiss,.01);
});

test('instant landing caps each forged source before summing and applying the strike wing',()=>{
 const {hero}=crew();
 const prefixes=['','lab_','forge7_','forge7_lab_'];
 for(const [id,slot,chances] of [
  ['deepSeaRod','rod',[.2,.24,.25,.29]],
  ['rainbowReel','reel',[.1,.12,.15,.17]],
  ['keeperFang','acc',[.1,.12,.15,.17]],
  ['guardianRing47','acc',[.1,.12,.15,.17]],
  ['blackKnightSpearTip','acc',[.1,.12,.15,.17]]
 ]){
  for(const [i,prefix] of prefixes.entries()){
   const key=prefix+id;
   const equipped=slot==='acc'?{...hero,slots:[key]}:{...hero,[slot]:key};
   near(RPG.fightStats(equipped).instantLandChance,chances[i],key);
  }
 }
 const luffy={...hero,hero:'luffy',slots:['forge7_lab_blackKnightSpearTip']};
 const spear=RPG.fightStats(luffy);
 near(spear.instantLandChance,.23);
 near(spear.spearStunChance,.27);
 near(spear.spearStunSeconds,5);
 hero.xp=RPG.xpForLevel(100);
 hero.wing='strike';
 hero.reel='forge7_lab_rainbowReel';
 hero.slots=['forge7_keeperFang'];
 near(RPG.fightStats(hero).instantLandChance,(.17+.15)*2);
 hero.jig='scholarJig';
 assert.equal(RPG.fightStats(hero).instantLandChance,.85);
});

test('emergency healing limits forging bonuses without capping periodic healing or removing research benefits',()=>{
 const {hero}=crew();
 const prefixes=['','lab_','forge7_','forge7_lab_'];
 const cases=[
  {id:'nectar',chance:'nectarChance',heal:'nectarHeal',expected:[[.5,30,10],[.6,36,12],[.55,35,12.5],[.65,41,15]]},
  {id:'hebeBlessing',chance:'hebeChance',heal:'hebeHeal',expected:[[.5,50,20],[.6,60,24],[.6,60,30],[.7,70,36]]}
 ];
 for(const {id,chance,heal,expected} of cases){
  for(const [i,prefix] of prefixes.entries()){
   const key=prefix+id;
   hero.slots=[key];
   const recovery=RPG.healthEquipment(hero),[expectedChance,expectedHeal,periodic]=expected[i];
   near(recovery[chance],expectedChance,key+' trigger chance');
   near(recovery[heal],expectedHeal,key+' max HP recovery');
   near(recovery.heal15,periodic,key+' periodic recovery');
   assert.equal(recovery.nectar,id==='nectar');
   assert.equal(recovery.hebeAttemptsLeft,id==='hebeBlessing'?2:0);
  }
 }
});

test('fractional book XP and medicine stamina survive prior fifths and repeated saves',()=>{
 const {state,hero}=crew('chopper');
 hero.slots=['forge1_a6','forge1_lab_medicineCase'];
 hero.bookFifths=4;hero.medicineFifths=4;
 const xp=hero.xp;
 let restored=0;
 for(let i=0;i<100;i++){
  state.staminaDay='today';state.stamina=10;
  RPG.spendStamina(state,0,'today');restored+=state.stamina-9;
  const fish=RPG.roll(state,'fishing',waters,profiles,()=>.8);
  near(fish.book,1.02);RPG.land(state,fish);
  assert.ok(Number.isInteger(state.stamina)&&Number.isInteger(hero.xp));
  if(i%10===0)Object.assign(hero,JSON.parse(JSON.stringify(hero)));
 }
 assert.equal(hero.xp,xp+100+21);
 assert.equal(restored,25);near(hero.medicineFifths,1.4);
 near(hero.bookFifths,1);
});
