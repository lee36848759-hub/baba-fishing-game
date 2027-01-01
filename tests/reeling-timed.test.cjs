'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const files=['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','raid/contest-engine'];
const {RPG,DarkTrial,OceanTrial,ContestEngine}=runInNewContext(
 files.map(id=>readFileSync(join(__dirname,'../rpg',id+'.js'),'utf8')).join('\n')+
 ';({RPG,DarkTrial,OceanTrial,ContestEngine})');
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);
const clone=value=>JSON.parse(JSON.stringify(value));

function robin(){
 const state=RPG.fresh();
 RPG.command(state,'create','robin');
 // Move the 16 health points into hooking so duplicate hook scaling is visible.
 return Object.assign(RPG.current(state),{xp:6862,stats:[16,81,0,0],
  reel:'forge7_lab_fusionReel_249_68_48_55_56',jig:'lureJig',
  slots:['forge7_ancientRoyalCrown','forge7_predatorNecklace','forge7_knightBelt10','forge7_eclipseRing'],
  hat:null,boots:null,pants:'brownShorts',meal:{id:'sashimi',left:11},wing:null,breadEffects:{dreamChiffon:2}});
}

// Recorded after 600 ticks with the original rules 15 implementation.
for(const [name,engine,oldCount,oldDistance] of [
 ['Dark',DarkTrial,7,61.66938660556286],
 ['Ocean',OceanTrial,7,-.8271139416626845],
 ['count',ContestEngine,10,21.66764007147226],
 ['bingo',ContestEngine,8,21.47056849286656]
]){
 test(name+' preserves rules 15 and applies the new wind curve once under rules 16–20',()=>{
  const issued=engine.entry?engine.entry(robin(),()=>.5).dark:engine.make(name,123,0,robin());
  assert.equal(issued.rules,issued.cupRules?21:engine===DarkTrial?23:22);
  close(issued.hook,5+3.3*RPG.stats(issued.angler,issued.context).hook);
  for(const rules of [15,16,17,18,19,20]){
   const config={...issued,rules},g=engine.create(config);
   const encounter={...config.context,...g.fish};
   const wind=RPG.stats(config.angler,encounter,100).wind;
   const finish=RPG.stats(config.angler,encounter,30).wind/wind;
   assert.ok(wind<6.9227&&finish>1&&finish<1.45);
   close(g.speed,4.35*g.fight.predatorWind+1.55*(rules===15?6.9227053056:wind)*g.fight.reel);
   close(g.fight.predatorFinish,rules===15?1.45:finish);

   // At the last 30% of line the same reel input must receive only this boost.
   function retrieve(fraction){
    const probe=engine.create(config);
    const start=probe.distance=probe.initial*fraction;
    engine.step(probe,1);
    return start-probe.distance;
   }
   close(retrieve(.3)/retrieve(1),g.fight.predatorFinish);

   const trace=[];
   while(g.t<600){
    let bits=['warning','rush'].includes(engine.stage(g))?2:1;
    if(!g.wait&&g.charge>=config.cooldown)bits|=4;
    trace.push([g.t,bits]);
    engine.step(g,bits);
   }
   if(rules===15){
    assert.equal(g.caught.length,oldCount);
    close(g.distance,oldDistance);
   }
   if(engine.replay)assert.deepEqual(engine.replay(config,trace,g.t),g);
   else{
    // Cup workers resume from a serialized game state.
    let replay=engine.create(config);
    for(const [tick,bits] of trace){
     if(tick%73===0)replay=clone(replay);
     engine.step(replay,bits);
    }
    assert.deepEqual(clone(replay),clone(g));
   }
  }
 });
}
