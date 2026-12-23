const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const page=read('index.html');
const usePower=page.slice(page.indexOf('function usePower(){'),page.indexOf('function sizeLabel('));
const dark=['rpg/fish.js','rpg/dark/species.js','rpg/dark/engine.js'].map(read).join('\n');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);

function angler(slots){
 const state=RPG.fresh();
 RPG.command(state,'create','usopp');
 return Object.assign(RPG.current(state),{xp:RPG.xpForLevel(97),rod:'rodS9High',reel:'reelS9High',slots});
}

function ordinary(hero,tier,distance=200){
 const ctx={
  RPG:{...RPG,hookTier:()=>tier},BABA:{hero:()=>hero},castAngler:hero,Math:Object.assign(Object.create(Math),{random:()=>.99}),
  criticalReel:null,phase:'fight',fishingPaused:false,controlsLocked:()=>false,charge:10,powerCooldown:()=>8,
  $:()=>({classList:{contains:()=>false}}),assignedCatch:{loc:'blackSea'},time:1,
  dist:distance,hookedDistance:200,energy:100,fishEndurance:1,playerHealth:100,playerMaxHealth:100,
  fishContact:()=>({x:0,y:0}),splash(){},tone(){},vibrate(){},notice(){}
 };
 vm.runInNewContext(usePower+'\nusePower();',ctx);
 return distance-ctx.dist;
}

function timed(hero,tier,distance,rules){
 const T=vm.runInNewContext(dark+'\nDarkTrial',{RPG:{...RPG,hookTier:()=>tier}});
 // Fixed ticket avoids both a missed hook and the fang's instant landing.
 const cfg=T.entry(hero,()=>.1).dark;
 if(rules)cfg.rules=rules;
 const g=T.create(cfg);
 g.charge=cfg.cooldown;
 const before=g.distance=distance??g.initial;
 T.step(g,4);
 assert.equal(g.flash.key,tier===15?'max':'power');
 return before-g.distance;
}

for(const [name,recover] of [['ordinary fight',ordinary],['dark trial',timed]]){
 test(name+': keeper pair adds exactly 30% on MAX only and respects the 2m floor',()=>{
  near(recover(angler(['keeperFang']),15),recover(angler([]),15));
  for(const [fang,scale] of [['keeperFang','keeperScale'],['forge7_keeperFang','forge7_lab_keeperScale']]){
   // Retain the scale on both sides to isolate the set from its existing stat bonus.
   const single=angler([null,scale,null,null]),pair=angler([null,scale,null,fang]);
   near(recover(pair,14),recover(single,14));
   near(recover(pair,15),recover(single,15)*1.3);
   near(recover(pair,15,5),3);
  }
 });
}

test('a dark trial started on rules 3 keeps its original MAX distance with the pair',()=>{
 const old=timed(angler(['keeperFang','keeperScale']),15,70,3);
 near(old,timed(angler(['keeperScale']),15,70,3));
});

test('the locker shows a fixed set bonus only for two different equipped relics',()=>{
 const build=vm.runInNewContext(page.slice(page.indexOf(' function maxChancePanel('),page.indexOf(' function renderShelves('))+'\nmaxChancePanel',{RPG});
 const node=(tag,cls,value)=>({cls,value,children:[],append(...items){this.children.push(...items)}});
 const hero=angler(['forge7_lab_keeperFang',null,'forge5_keeperScale',null]);
 const extras=()=>build(hero,RPG.fightStats(hero),node).children.find(x=>x.cls==='maxChanceExtras').value;
 for(const id of hero.slots.filter(Boolean))assert.match(RPG.accessoryEffect(id),/동시 착용 시 파워후킹 MAX 회수 거리 \+30% \(고정\)/);
 assert.match(extras(),/섬지기 세트 활성화 · 회수 거리 \+30%/);
 hero.slots[2]=null;
 assert.doesNotMatch(extras(),/섬지기 세트/);
 hero.slots[2]='keeperFang';
 assert.equal(RPG.fightStats(hero).keeperMaxRecovery,1);
});
