// Both the browser and the authenticated game server use this fixed-step
// simulation. One run is one cast. Only controls are submitted for replay.
waters.darkSea=darkSpecies.map(row=>row.name);
for(const {name,minCm,maxCm} of darkSpecies){
 profiles[name]=[minCm,maxCm,Math.max(.04,minCm**3*.000016),maxCm**3*.000022];
}
const DarkTrial=(()=>{
 const rate=20, duration=120, ticks=rate*duration, target=5, cooldown=110;
 const clamp=(lo,n,hi)=>Math.min(hi,Math.max(lo,n));
 function random(g){
  g.seed=(Math.imul(1664525,g.seed)+1013904223)>>>0;
  return g.seed/4294967296;
 }
 function spawn(g){
  const r=()=>random(g);
  let index;
  if(g.config.unseen){
   // Only the journal snapshot at launch and this run's catches count.
   const known=[],unseen=[];
   for(let i=0;i<darkSpecies.length;i++){
    if(i===g.index)continue;
    const newFish=g.config.unseen.includes(i)&&!g.caught.some(f=>f.name===darkSpecies[i].name);
    (newFish?unseen:known).push(i);
   }
   const pool=r()<unseen.length*g.config.discovery/(unseen.length+known.length)?unseen:known;
   index=pool[Math.floor(r()*pool.length)];
  }else{
   index=Math.floor(r()*darkSpecies.length);
   if(index===g.index)index=(index+1+Math.floor(r()*(darkSpecies.length-1)))%darkSpecies.length;
  }
  const fish=darkSpecies[index],cfg=g.config;
  const cm=fish.minCm+Math.floor((fish.maxCm-fish.minCm+1)*Math.pow(r(),cfg.lucky?.76:1.25));
  const kg=Math.max(.04,Math.round(cm**3*(.000014+r()*.000009)*100)/100);
  const price=Math.round((91+23*Math.log1p(kg)+58*cm/fish.maxCm)*cfg.price);
  g.fish={name:fish.name,kg,cm,score:Math.round(kg*100)+cm*10,price,
    coinBonus:Math.floor(price*.05*cfg.metal)+(cfg.shorts?Math.floor(price/10):0)};
  g.index=index;
  g.power=fish.power;
  g.initial=g.distance=45+Math.round(8*r()+cm*.15);
  g.tension=18;
  g.arrived=g.t;
  g.rush=g.t+45+Math.floor(21*r());
  g.until=g.rush+21+Math.floor(6*r());
  g.reset=false;
  g.hitUntil=0;
  g.wait=0;
  g.wave++;
 }
 function create(config){
  const g={config,t:0,seed:config.seed,wave:0,caught:[],missed:0,charge:0,mode:0,flash:null};
  spawn(g);
  return g;
 }
 function entry(c,rand,bonuses){
  const stats=RPG.stats(c),fight=RPG.fightStats(c);
  const config={v:1,seed:Math.floor(rand()*4294967296)>>>0,
   speed:clamp(5.4,4.35+1.55*(stats.wind/fight.predatorWind)*clamp(.65,fight.reel,1.45),8.8)*fight.predatorWind,
   finish: fight.predatorFinish,rushTension:fight.rushTension,dragDistance:fight.dragDistance,
   hook:clamp(7,5+3.3*stats.hook,15),drag:clamp(.8,fight.drag,1.35),
   tension:clamp(.7,fight.tension,1.1),rush:clamp(.75,fight.rush,1.1),
   electric:RPG.baseId(c.reel)==='electricReel',lucky:bonuses.luckyBread,
   price:bonuses.price,metal:bonuses.metal,shorts:c.pants==='blackShorts'};
  if(c.jig==='fullMoonJig'){
   const jig=RPG.goods.fullMoonJig;
   config.maxChance=RPG.powerHookMax(c).chance;
   config.blockTicks=fight.rushBlockSeconds*rate;
   config.discovery=1+jig.unseen/100;
   config.find=1+jig.find/100;
   config.unseen=darkSpecies.flatMap(({name},i)=>c.seen?.['darkSea/'+name]?[]:[i]);
  }
  const {jigFind,kingdomFind,cursedRingFind}=RPG.treasureFactors(c);
  config.cursedFind=kingdomFind*jigFind;
  if(cursedRingFind>1)config.find=(config.find??1)*cursedRingFind;
  for(const id of [c.rod,c.reel]){
   if(RPG.cursedGear.includes(RPG.baseId(id)))config.find=(config.find??1)*(1+RPG.goods[id].find/100);
  }
  if(fight.manica){
   config.hook*=1+.2*fight.manica;
   config.cooldown=cooldown-rate;
   config.tension=fight.tension;
   config.reelPressure=1-.2*fight.manica;
  }
  if(bonuses.powerBread)config.hook*=1.15;
  return {...create(config).fish,loc:'darkSea',hero:c.hero,castRod:c.rod,castReel:c.reel,
   dark:config,book:bonuses.book,meal:c.meal?.id||null,powerBread:bonuses.powerBread,
   luckyBread:bonuses.luckyBread,boss:false,large:false,bungman:false};
 }
 function stage(g){
  if(g.t>=ticks)return 'end';
  if(g.wait)return 'next';
  if(g.t<g.hitUntil)return 'stun';
  if(g.t>=g.rush&&g.t<g.until)return 'rush';
  if(g.t>=g.rush-14&&g.t<g.rush)return 'warning';
  return 'reel';
 }
 function signal(g,key){g.flash={key,at:g.t,name:g.fish.name,index:g.index}}
 function resolve(g,success){
  if(success)g.caught.push(g.fish);else g.missed++;
  signal(g,success?'caught':'lost');
  g.wait=16;
 }
 // Bits 0/1 select one of hold, wind and drag. Bit 2 is a one-tick power hook.
 function step(g,buttons=g.mode){
  if(g.t>=ticks)return;
  g.mode=buttons&3;
  if(g.wait){
   g.t++;
   if(--g.wait===0&&g.t<ticks)spawn(g);
   return;
  }
  const cfg=g.config;
  if(g.t===g.until){
   g.rush=g.t+49+Math.floor(random(g)*27);
   g.until=g.rush+20+Math.floor(random(g)*7);
  }
  if((buttons&4)&&g.charge>=(cfg.cooldown??cooldown)){
   g.charge=0;
   g.distance-=cfg.hook;
   g.hitUntil=g.t+14;
   g.tension=Math.max(0,g.tension-18);
   if(cfg.blockTicks&&random(g)<cfg.maxChance){
    // Cancel the current charge as well as any charge due within the next five seconds.
    g.rush=Math.max(g.rush,g.t+cfg.blockTicks);
    g.until=g.rush+20+Math.floor(random(g)*7);
    signal(g,'moonMax');
   }else signal(g,'power');
  }
  const mode=stage(g),pull=g.mode===1,drag=g.mode===2;
  if(mode==='rush'){
   g.tension+=drag?-68*cfg.drag/rate:(66+g.power*13)*(pull?1+.38*(cfg.reelPressure??1):1)*cfg.rush*(cfg.rushTension??1)/rate;
   g.distance+=(drag?3.1*(cfg.dragDistance??1):6.4)*g.power/3.5/rate;
  }else if(drag){
   g.tension-=45*cfg.drag/rate;
   g.distance+=.7*(cfg.dragDistance??1)/rate;
  }else if(pull){
   // This encounter tracks remaining distance instead of a separate health bar.
   const finish=g.distance<=g.initial*.3?(cfg.finish??1):1;
   g.distance-=cfg.speed*finish*(mode==='stun'?1.32:1)/rate;
   g.tension+=5.3*cfg.tension/rate;
  }else g.tension-=12/rate;
  g.charge=Math.min(cfg.cooldown??cooldown,g.charge+1);
  g.tension=Math.max(0,g.tension);
  if(g.tension>=100&&cfg.electric&&!g.reset){
   if(g.tension>100){g.reset=true;g.tension=0;signal(g,'electric')}
  }else if(g.tension>=100){resolve(g,false)}
  if(!g.wait){
   if(g.distance<=0)resolve(g,true);
   else if(g.t-g.arrived>=rate*24||g.distance>g.initial+21)resolve(g,false);
  }
  g.t++;
 }
 function replay(config,trace){
  if(config?.v!==1||!Array.isArray(trace)||trace.length>ticks)throw Error('INVALID_DARK_INPUT');
  const g=create(config);
  for(const input of trace){
   if(!Array.isArray(input)||input.length!==2)throw Error('INVALID_DARK_INPUT');
   const [t,buttons]=input;
   if(!Number.isInteger(t)||t<g.t||t>=ticks||!Number.isInteger(buttons)||buttons<0||buttons>6||(buttons&3)===3)
     throw Error('INVALID_DARK_INPUT');
   while(g.t<t)step(g);
   step(g,buttons);
  }
  while(g.t<ticks)step(g);
  return g;
 }
 function scaleCount(count){return count>=12?3:count>=8?2:count>=target?1:0}
 function settle(state,id,trace,abandoned,roll=Math.random){
  const ticket=state.trips?.[id];
  if(!ticket||ticket.loc!=='darkSea'||!state.crew[ticket.hero])throw Error('INVALID_OR_EXPIRED_PLAY');
  const caught=abandoned?[]:replay(ticket.dark,trace).caught;
  const count=caught.length,completed=!abandoned&&count>=target;
  const moonScales=completed?scaleCount(count):0,darkDrops=[];
  let xp=0,forgeStones=0;
  if(completed){
   const hero=state.crew[ticket.hero],before=hero.xp;
   for(const item of caught)RPG.land(state,{...item,hero:ticket.hero,loc:'darkSea',book:ticket.book});
   xp=hero.xp-before;
   const bag=RPG.current(state).bag;
   bag.moonScale=(bag.moonScale||0)+moonScales;
   // Use private randomness supplied by the server, never the public replay seed.
   // The receipt saves the draws in the same transaction as the fish.
   for(const [key,chance] of Object.entries(RPG.darkLoot)){
    if(roll()<chance*(ticket.dark.find??1)){
     bag[key]=(bag[key]||0)+1;
     darkDrops.push(key);
    }
   }
   // One private series draw per successful timed expedition, alongside the moon rewards.
   const piece=RPG.rollCursedGear('darkSea',ticket.dark.cursedFind??1,roll);
   if(piece){bag[piece]=(bag[piece]||0)+1;darkDrops.push(piece)}
   const chance=RPG.forgeStoneChance('darkSea');
   for(let i=0;i<count;i++)if(roll()<chance)forgeStones++;
   if(forgeStones)bag.forgeStone=(bag.forgeStone||0)+forgeStones;
  }
  delete state.trips[id];
  return {completed,count,catches:completed?caught.sort((a,b)=>b.score-a.score):[],xp,abandoned,moonScales,darkDrops,forgeStones};
 }
 return {rate,duration,ticks,target,cooldown,entry,create,stage,step,replay,settle,scaleCount,get loot(){return RPG.darkLoot}};
})();
