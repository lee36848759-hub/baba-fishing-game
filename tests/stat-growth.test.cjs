'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const {RPG,createAdminTestProfile}=runInNewContext(
 read('rpg/model.js')+'\n'+read('rpg/admin/test-play.js')+'\n;({RPG,createAdminTestProfile})');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' != '+b);
function start(hero){
 const s=RPG.fresh();
 RPG.command(s,'create',hero);
 return s;
}
function geared(hero,level){
 return Object.assign(RPG.current(start(hero)),{
  xp:RPG.xpForLevel(level),reel:'forge7_lab_fusionReel_249_68_48_55_56',jig:'lureJig',
  slots:['forge7_ancientRoyalCrown','forge7_predatorNecklace','forge7_knightBelt10','forge7_eclipseRing'],
  meal:{id:'sashimi',left:1},breadEffects:{dreamChiffon:2}
 });
}

test('each hero earns and can spend the last stat point at level 200',()=>{
 assert.equal(RPG.maxLevel,200);
 for(const hero of Object.keys(RPG.heroes)){
  const state=start(hero),c=RPG.current(state);
  const [,hook,wind,hp]=RPG.heroes[hero];
  for(let lv=1;lv<=200;lv++){
   c.xp=RPG.xpForLevel(lv);
   const previous=RPG.stats(c).wind;
   if(lv>1)RPG.command(state,'stat',null,1);
   assert.equal(RPG.spentGrowth(c),lv-1);
   const stats=RPG.stats(c);
   if(lv>1)assert.ok(stats.wind-previous>=.005-1e-10,hero+' Lv.'+lv);
   if(wind+lv-1<=300)near(stats.wind,(wind+lv-1)/100);
   near(stats.hook,hook/100);
   assert.equal(stats.maxHealth,hp);
  }
  assert.throws(()=>RPG.command(state,'stat',null,1));
  RPG.command(state,'reset');
  for(let i=0;i<199;i++)RPG.command(state,'stat',null,3);
  assert.equal(RPG.stats(c).maxHealth,hp+398);
  RPG.command(state,'reset');
  for(let i=1;i<=199;i++){
   RPG.command(state,'stat',null,0);
   near(RPG.powerHookGrowth(c),1+.001*i);
   near(RPG.stats(c).hook,(hook+2*i)/100);
  }
 }
});

test('a level 98 build gains reeling after 81 points, including the predator finish at 30% HP',()=>{
 const c=geared('robin',98);
 c.stats=[0,81,0,16];
 const fish={loc:'fishing',meal:'sashimi'};
 const pct=wind=>(wind*100).toFixed(2);
 assert.equal(pct(RPG.stats(c).wind),'418.67');
 assert.equal(pct(RPG.stats(c,fish,31).wind),'418.67');
 assert.equal(pct(RPG.stats(c,fish,30).wind),'488.10');
 assert.equal(pct(RPG.stats({...c,meal:null}).wind),'411.02');
 const oldFish={...fish,legacyReeling:true};
 const legacyWind=RPG.stats(c,oldFish).wind;
 assert.equal(pct(legacyWind),'692.27');
 near(RPG.fightStats(c,oldFish).line,RPG.fightStats(c,fish).line/(.3*legacyWind));
 c.stats=[0,82,0,15];
 assert.equal(pct(RPG.stats(c,fish).wind),'419.28');
 assert.equal(pct(RPG.stats(c,fish,30).wind),'488.81');
});

test('even with high-end gear, each of the 199 points increases recovery at both ceilings',()=>{
 for(const hero of Object.keys(RPG.heroes)){
  const c=geared(hero,200);
  c.wing='harmony';
  for(const energy of [100,30]){
   let previous=RPG.stats(c,undefined,energy).wind;
   for(let points=1;points<=199;points++){
    c.stats[1]=points;
    const wind=RPG.stats(c,undefined,energy).wind;
    assert.ok(wind-previous>=.005-1e-10,hero+' '+points+'P at '+energy+'% HP');
    assert.ok(wind<=(energy===30?6:5));
    previous=wind;
   }
   if(energy===30)assert.ok(previous>5);
   c.stats[1]=0;
  }
  c.slots[1]=null;
  c.stats[1]=199;
  near(RPG.stats(c,undefined,30).wind,RPG.stats(c).wind);
  assert.ok(RPG.stats(c).wind<=5);
 }
});

test('reeling alone never reduces drag payout below 30% of the same 100% setup',()=>{
 for(const wind of [.8,1,2,10/3,4,5,6])near(RPG.reelingDragFactor(wind),Math.max(.3,1/wind));
 const c=geared('robin',98);
 c.stats=[0,81,0,16];
 const reference=RPG.current(start('robin'));
 reference.xp=c.xp;
 reference.stats[1]=5;
 near(RPG.stats(reference).wind,1);
 const base=RPG.fightStats(reference).line;
 for(const energy of [100,30])near(RPG.fightStats(c,undefined,false,energy).line,base*.30);
});

test('hook growth continues after the MAX cap without changing the grade odds or HP',()=>{
 const c=RPG.current(createAdminTestProfile(RPG,'robin'));
 c.stats=[0,0,0,0];
 const hp=RPG.stats(c).maxHealth,cap=RPG.powerHookMax(c).cap;
 assert.equal(RPG.powerHookMax(c).chance,cap);
 for(let p=0;p<=199;p++){
  c.stats[0]=p;
  near(RPG.powerHookGrowth(c),1+.001*p);
  assert.equal(RPG.stats(c).maxHealth,hp);
  assert.equal(RPG.powerHookMax(c).chance,cap);
 }
 const bare=RPG.current(start('robin'));
 bare.xp=RPG.xpForLevel(200);
 bare.stats[0]=199;
 near(RPG.stats(bare).hook,(90+2*199)/100);
 for(const [fish,base] of [[{},.0625],[{boss:true},.05],[{mega:true},.0375],[{ultra:true},.025]]){
  near(RPG.powerHookMax(bare,fish).chance,base+.0199);
 }
});

test('a landed power hook gains distance on both ordinary and MAX hits through point 199',()=>{
 const html=read('index.html');
 const power=html.slice(html.indexOf('function usePower(){'),html.indexOf('function sizeLabel('));
 const hero=RPG.current(start('robin'));
 hero.xp=RPG.xpForLevel(200);
 function retrieve(points,max,dist=200){
  hero.stats[0]=points;
  const math=Object.create(Math);
  math.random=()=>.5;
  const ctx={RPG,Math:math,castAngler:hero,BABA:{hero:()=>hero},criticalReel:null,
   fishingPaused:false,controlsLocked:()=>false,phase:'fight',charge:8,powerCooldown:()=>8,
   $:()=>({classList:{contains:()=>false}}),assignedCatch:{healthKit:{maxReady:max}},
   time:4,playerHealth:100,playerMaxHealth:100,fishEndurance:1,energy:100,hookedDistance:200,dist,
   fishContact:()=>({x:0,y:0}),splash(){},vibrate(){},tone(){},notice(){}};
  runInNewContext(power+'\nusePower();',ctx);
  assert.equal(ctx.maxHookUntil>0,max);
  return dist-ctx.dist;
 }
 for(const max of [false,true]){
  const base=retrieve(0,max);
  assert.ok(base>0);
  for(const points of [1,198,199])near(retrieve(points,max),base*(1+.001*points));
  near(retrieve(199,max,3),1);
 }
});
