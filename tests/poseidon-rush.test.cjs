'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const model=read('rpg/model.js');
const {RPG,waters,profiles}=runInNewContext([
 model,read('rpg/fish.js'),read('rpg/poseidon/species.js'),read('rpg/poseidon/chain.js'),
 ';({RPG,waters,profiles})'
].join('\n'));

function cast(loc,gradeDraw,pools=waters){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 Object.assign(RPG.current(s),{xp:RPG.xpForLevel(99),rod:'deepSeaRod',reel:'rainbowReel'});
 return RPG.roll(s,loc,pools,profiles,()=>.5,false,()=>gradeDraw);
}

function checkBursts(f,first,second){
 const firstEnd=4+first,secondStart=firstEnd+.7,secondEnd=secondStart+second;
 const at=t=>RPG.megaRush(f,t);
 assert.ok(at(firstEnd-.001).inRush);
 assert.equal(at(firstEnd+.001).warning,'second');
 assert.equal(at(secondStart-.001).warning,'second');
 assert.ok(at(secondStart+.001).inRush);
 assert.ok(at(secondEnd-.001).inRush);
 assert.ok(!at(secondEnd+.001).inRush&&at(secondEnd+.001).afterRush);
 assert.equal(at(secondEnd+2.801).rushNumber,1);
}

// The exclusive Ultra interval starts where the Mega interval ends.
const grades=[[.075,'champions'],[.06,'ultras'],[.06-1e-12,'megas']];
for(const [draw,grade] of grades){
 test('all 60 Poseidon '+grade+' gain 25% rush force and duration at each stage',()=>{
  const mega=grade==='megas',ultra=grade==='ultras',second=ultra?3:2.5;
  const names=waters.poseidonSea;
  assert.equal(names.length,60);
  const seen=[new Set(),new Set(),new Set()];
  const base=mega||ultra?10+6*draw:2.6+1.4*.5;
  const other=cast('fishing',draw);
  assert.equal(!!other.mega,mega);
  assert.equal(!!other.ultra,ultra);
  assert.equal(other.rushPower??1,1);
  assert.equal(other.burstDuration,base);
  if(mega||ultra)checkBursts(other,base,second);

  // Rotate the full pool under fixed draws so every species appears in each slot.
  for(let i=0;i<names.length;i++){
   const pool=names.slice(i).concat(names.slice(0,i));
   let f=cast('poseidonSea',draw,{...waters,poseidonSea:pool});
   const caught=new Set();
   for(let stage=1;stage<=3;stage++,f=f.nextFight){
    assert.equal(f.stage,stage);
    assert.ok(f.champion&&!f.boss);
    assert.equal(!!f.mega,mega);
    assert.equal(!!f.ultra,ultra);
    assert.equal(f.rushPower,1.25);
    assert.equal(f.burstDuration,base*1.25);
    if(mega||ultra)checkBursts(f,base*1.25,second*1.25);
    else assert.equal(RPG.megaRush(f,4),null);
    seen[stage-1].add(f.name);
    caught.add(f.name);
   }
   assert.equal(caught.size,3);
   assert.equal(f,undefined);
  }
  for(const stage of seen)assert.deepEqual(stage,new Set(names));
 });
}

test('both Mega and Ultra bursts and the champion burst increase pull and line load only while charging',()=>{
 const html=read('index.html');
 const start=html.indexOf('const fishStrength=energy==='),end=html.indexOf('if(winding&&time>=reelNext)',start);
 assert.ok(start>=0&&end>start);
 const measure=runInNewContext(`(assignedCatch,runningFish)=>{
  let tension=0,dist=0;
  const energy=100,dt=.05,holdingDrag=false,holdingReel=false,stunned=false;
  const fightPoint=assignedCatch.witchSource||assignedCatch.loc,frozen=false;
  const wave=.5,surgeStrength=1,p=5,island=false,fight={rush:1,rushTension:1,holdTension:1};
  ${html.slice(start,end)}
  return [dist,tension];
 }`);
 for(const [draw] of grades){
  const f=cast('poseidonSea',draw),base={...f,rushPower:1};
  assert.deepEqual(measure(f,false),measure(base,false));
  for(const age of f.mega||f.ultra?[4.1,4+f.burstDuration+.8]:[4.1]){
   const active=f.mega||f.ultra?RPG.megaRush(f,age).inRush:true;
   assert.ok(active);
   const current=measure(f,active);
   measure(base,active).forEach((value,i)=>{
    assert.ok(value>0&&Math.abs(current[i]/value-1.25)<1e-10);
   });
  }
 }
});

test('the server uses the same encounter rules as local play',()=>{
 assert.ok(read('supabase/functions/baba-game-rpg/index.ts').includes(model));
});
