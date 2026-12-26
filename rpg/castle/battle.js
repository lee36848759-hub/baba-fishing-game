// One server ticket covers both knights. Keep it separate from the single
// opponent on the line, so neither the double-hit multiplier nor a MAX kill
// can turn two boss fights into one.
const CastleBattle=(()=>{
 const flight=.8;
 // Each knight launches once on its first actual charge, not on a warning,
 // a blocked rush or a second burst. Keep the attack off the saved ticket.
 function launch(f,now){
  const run=f.knights;
  if(!run||run.thrownStage===run.stage)return false;
  run.thrownStage=run.stage;
  run.weapon={name:f.name,launchedAt:now,damage:null};
  return true;
 }
 function advanceWeapon(run,now){
  const weapon=run.weapon;
  if(!weapon)return 0;
  const contact=weapon.launchedAt+flight;
  if(now<contact)return 0;
  // The game clock pauses with the fight but does not reset at the handoff.
  // Start at the exact contact time even if a slow frame crossed it.
  if(!weapon.damage){
   weapon.damage=BossDamage.create();
   weapon.damage.advance(contact,true);
  }
  const loss=weapon.damage.advance(now,false);
  if(weapon.damage.age===null)run.weapon=null;
  return loss;
 }
 function begin(pair,time){
  const {secondFish,...first}=pair;
  if(!pair.doubleHit||!secondFish?.boss||secondFish.name===pair.name)throw Error('문지기 정보를 확인할 수 없습니다.');
  return {...first,doubleHit:false,knights:{pair,stage:1,enteredAt:time,calledAt:null}};
 }
 function summon(f,time,health,remaining,initial){
  const run=f.knights;
  if(run.stage!==1||run.calledAt!=null)return;
  // A stun or instant kill calls summon immediately, independently of
  // progress. A sudden final winding increment also passes this threshold.
  if(health>20&&remaining>initial*.2)return;
  run.calledAt=time;
 }
 function next(f,time,age){
  const run=f.knights;
  if(run.stage!==1)throw Error('두 번째 문지기와 이미 대결 중입니다.');
  summon(f,time,0);
  if(f.instantLandSource)run.firstCritical=f.instantLandSource;
  // Carry the angler's effects and one-use gear. The opponent's stun, rush
  // block, fatigue, critical and automatic recovery are never transferred.
  const {pair}=run,{secondFish,...cast}=pair;
  const second={...cast,...secondFish,doubleHit:false,knights:{...run,stage:2},
   healthKit:f.healthKit,soulAttempts:f.soulAttempts,soulBoost:f.soulBoost,soulResults:f.soulResults,
   firstStun:secondFish.firstStun??false,guardedUntil:f.guardedUntil,guardedEffect:f.guardedEffect};
  // The next guard gets its own fight clock. Convert player effect times to it.
  for(const key of ['electricResetAt','soulReadyAt','soulResultUntil','chaosUntil']){
   if(f[key]!=null)second[key]=f[key]-age;
  }
  return second;
 }
 function complete(f){
  const {pair,stage,firstCritical}=f.knights;
  if(stage!==2)throw Error('문지기 둘을 모두 잡아야 합니다.');
  const critical=[firstCritical&&pair.name+' · '+firstCritical,f.instantLandSource&&f.name+' · '+f.instantLandSource].filter(Boolean);
  return critical.length?{...pair,instantLandSource:critical.join(' / ')}:{...pair};
 }
 function banner(node,run,time){
  const visible=run?.calledAt!=null&&time-run.calledAt<2.6;
  if(visible){
   const line=run.pair.name+'  “도와줘, '+run.pair.secondFish.name+'!”';
   if(node.textContent!==line)node.textContent=line;
  }
  if(node.hidden===visible)node.hidden=!visible;
 }
 return {begin,summon,next,complete,banner,flight,launch,advanceWeapon};
})();
