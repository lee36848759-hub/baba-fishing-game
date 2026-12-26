// Shared by the browser and the server. Only the server supplies reward rolls.
const OceanTrial=(()=>{
 'use strict';
 const location='oceanLight',rate=DarkTrial.rate;
 function wave(t){
  return (t>=30*rate&&t<38*rate)||(t>=60*rate&&t<68*rate);
 }
 function mass({minCm,maxCm,minKg,maxKg},cm,r){
  // Fit a length-weight curve to each species before applying its grade.
  const exponent=Math.log(maxKg/minKg)/Math.log(maxCm/minCm);
  return Math.round(minKg*(cm/minCm)**exponent*(.93+.14*r())*100)/100;
 }
 function prepareFight(g,row,r){
  // Tuna tire more slowly. Billfish have a stronger initial rush.
  if(row.family==='tuna')g.strength*=1.15;
  // Even an oversized Ultra can be saved by releasing the drag in time.
  g.needsDrag||=g.overload;
  g.overload=false;
  g.initial=g.distance=40+Math.round(8*r()+15*Math.log1p(g.fish.cm/220));
 }
 const engine=createFishingTrial({duration:90,course:{location,species:oceanSpecies,target:5,
  // Ocean has no normal grade. Champions take the rest of the roll.
  grades:{mega:.15,champion:.82,ultra:.03},previousGrades:{mega:.05,champion:.94,ultra:.01},
  rushMultiplier:1.3,mass,prepareFight,wave}});
 function weight(fish){
  return fish.reduce((sum,f)=>sum+Math.round(f.kg*100),0)/100;
 }
 function rewardXp(fish){
  let first=0,second=0;
  for(const item of fish){
   const xp=RPG.catchXp(item);
   if(xp>=first){second=first;first=xp}
   else if(xp>second)second=xp;
  }
  return first+second;
 }
 function settle(state,id,trace,abandoned=false,roll=Math.random,endTick){
  const ticket=state.trips?.[id],cfg=ticket?.dark;
  if(ticket?.loc!==location||cfg?.v!==2||cfg.context?.loc!==location||!state.crew[ticket.hero])
   throw Error('INVALID_OR_EXPIRED_PLAY');
  if(typeof abandoned!=='boolean')throw Error('INVALID_DARK_INPUT');
  // A forfeit pays wear up to its final input. Only a full replay can pay rewards.
  const run=engine.replay(cfg,trace,abandoned?(endTick??0):engine.ticks);
  const caught=abandoned?[]:run.caught,count=caught.length,completed=count>=engine.target;
  const wear=engine.settleWear(state,ticket,run.championWear);
  // Book progress follows the two catches that earn base XP, irrespective of total weight.
  const crew=state.crew[ticket.hero],bookXp=completed?RPG.fishingBookXp(crew,ticket.book,2):0;
  const xp=completed?rewardXp(caught)+bookXp:0,darkDrops=[];
  let forgeStones=0;
  if(completed){
   const find=cfg.find??1;
   for(const item of caught){
    const drops=RPG.rollOceanLoot(cfg,roll);
    if(roll()<RPG.oceanCompassChance*find)drops.push('oceanCompass');
    const piece=RPG.rollCursedGear(location,cfg.cursedFind??find,roll);
    if(piece)drops.push(piece);
    if(roll()<RPG.christopherRingChance(location,find))drops.push('christopherRing');
    darkDrops.push(...drops);
    if(roll()<RPG.forgeStoneChance(location)){forgeStones++;drops.push('forgeStone')}
    RPG.land(state,{...item,hero:ticket.hero,loc:location,kingdomDrops:drops,recoverWear:cfg.recoverWear,
     castRod:ticket.castRod,castReel:ticket.castReel,rodDestroyed:ticket.rodDestroyed,reelDestroyed:ticket.reelDestroyed});
   }
   crew.xp+=xp;
   RPG.grantPetXp(RPG.current(state),ticket.pet??cfg.angler.tripPet,xp);
  }
  delete state.trips[id];
  return {completed,count,target:engine.target,totalWeight:completed?weight(caught):0,
   ...wear,catches:completed?caught.sort((a,b)=>b.score-a.score):[],
   xp,bookXp,abandoned,moonScales:0,darkDrops,kingdomDrops:darkDrops,forgeStones};
 }
 const {rules,championChance,megaChance,ultraChance,rushMultiplier,duration,ticks,target,
  cooldown,entry,create,stage,step,soulReady,validButtons,replay}=engine;
 return {rules,championChance,megaChance,ultraChance,rushMultiplier,rate,duration,ticks,target,
  cooldown,entry,create,stage,step,soulReady,validButtons,replay,settle,wave,weight,rewardXp};
})();
