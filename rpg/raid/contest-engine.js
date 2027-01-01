'use strict';
// Browser prediction and server replay use exactly the same controls and clock.
// A contest never spends a trip, applies wear or calls the solo reward path.
const ContestEngine=(()=>{
 const {rate,validButtons}=DarkTrial,cupRules=8;
 const cells=Array.from({length:5},(_,i)=>i);
 const lines=[
  ...cells.map(row=>cells.map(col=>row*5+col)),
  ...cells.map(col=>cells.map(row=>row*5+col)),
  cells.map(i=>i*6),cells.map(i=>4+i*4)
 ];
 function lineCells(board,marked){
  if(board.length!==25)return [];
  const seen=new Set(marked);
  return lines.filter(line=>line.every(i=>seen.has(board[i]))).map(line=>line.slice());
 }
 // The order of the shoal is independent of the board layout and of combat RNG.
 function shuffle(items,seed){
  const values=items.slice();
  for(let i=values.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=Math.floor((i+1)*seed/4294967296);
   [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
 }
 function drawIndex(g){
  const pool=g.config.pool;
  // Each species is offered once, then missed species come around again.
  // The second fish on a lure consumes its own entry.
  for(let i=0;i<pool.length;i++){
   const index=pool[(g.drawn??0)%pool.length];
   g.drawn=(g.drawn??0)+1;
   if(!g.caught.some(f=>f.name===darkSpecies[index].name))return index;
  }
  return pool[0];
 }
 const bingo=createFishingTrial({duration:600,drawIndex});
 const trial=g=>g.config.mode==='bingo'?bingo:DarkTrial;
 function standard(){
  return {hero:'luffy',xp:RPG.xpForLevel(97),stats:[34,40,0,22],slots:[null,null,null,null],
   rod:'rodS9High',reel:'reelS9High',shirt:'whiteTee',jig:'j0'};
 }
 function make(mode,seed,seat,angler=null){
  if(!['bingo','count'].includes(mode))throw Error('INVALID_CONTEST');
  const player=angler??standard();
  const config=DarkTrial.entry(player,()=>0,{price:RPG.fishSaleRate(player)}).dark;
  // Omit journal discoveries, rewards and unrelated personal state.
  for(const key of ['unseen','discovery','unseenWeight','find','cursedFind','recoverWear','wearMultiplier','target'])delete config[key];
  config.championWear=false;
  // Cup tickets keep the dedicated contest server's original per-fish rules.
  config.rules=21;
  config.cupRules=cupRules;config.mode=mode;config.rate=rate;config.board=[];
  config.ticks=mode==='bingo'?bingo.ticks:DarkTrial.ticks;
  return reseed(JSON.parse(JSON.stringify(config)),seed,seat);
 }
 function reseed(snapshot,seed,seat){
  if(!Number.isSafeInteger(seed)||!Number.isInteger(seat)||seat<0||seat>4)throw Error('INVALID_CONTEST');
  seed=seed>>>0;
  const config={...snapshot,seed};
  if(config.mode==='bingo'){
   config.pool=shuffle(darkSpecies.map((_,i)=>i),seed^0x9e3779b9).slice(0,25);
   const boardSeed=seed^Math.imul(seat+1,0x85ebca6b);
   config.board=shuffle(config.pool,boardSeed).map(index=>darkSpecies[index].name);
  }
  return config;
 }
 function shortenCast(g){
  // Both contests fish near the pier. A starter reel otherwise pays out more
  // line during each rush than it can take in before the next one. Keep gear
  // differences without imposing the level-97 solo course on new anglers.
  const scale=g.config.mode==='bingo'?.30:.40;
  g.initial=g.distance=Math.round(g.initial*scale);
  if(g.fight.line>.22)g.fight.line=.22+.08*(g.fight.line-.22);
  if(g.config.cupRules>=2){
   // A fast reel used to land every fish before its first warning. Keep the
   // equipped speed, leaving at least 0.85s until the rush (0.4s warning).
   // The predator bonus acts only over the last 30% of a clean retrieve.
   const travel=.70+.30/g.fight.predatorFinish,span=g.until-g.rush;
   const earliest=17,margin=3;
   const windTicks=Math.floor(g.distance*travel*rate/g.speed);
   g.rush=Math.min(g.rush,g.t+Math.max(earliest,windTicks-margin));
   g.until=g.rush+span;
   const minimum=Math.ceil(g.speed*(earliest+margin)/(rate*travel));
   g.initial=g.distance=Math.max(g.distance,minimum);
  }
 }
 function create(config){
  const g=(config.mode==='bingo'?bingo:DarkTrial).create(config);
  g.lastCatch=0;g.completedAt=null;
  shortenCast(g);
  return g;
 }
 function score(g){
  const marked=g.config.mode==='bingo'?[...new Set(g.caught.map(f=>f.name))]:[];
  return {count:g.caught.length,lines:lineCells(g.config.board,marked).length,marked,
   completedAt:g.completedAt,lastCatch:g.lastCatch};
 }
 function coins(g){
  // The shop price is rounded for each fish and already includes grade and
  // sale gear. A competition pays no extra direct landing or loot bonuses.
  return g.caught.reduce((total,fish)=>total+RPG.fishPrice(fish,g.config.price),0);
 }
 function stage(g){return g.completedAt!==null?'end':trial(g).stage(g)}
 function soulReady(g){return g.completedAt===null&&trial(g).soulReady(g)}
 function step(g,bits=g.mode){
  if(!validButtons(g,bits))throw Error('INVALID_CONTEST_INPUT');
  if(g.t>=g.config.ticks)return;
  if(g.completedAt!==null){g.t++;return}
  const count=g.caught.length,wave=g.wave;
  trial(g).step(g,bits);
  if(wave!==g.wave)shortenCast(g);
  if(count!==g.caught.length){
   g.lastCatch=g.t;
   if(g.config.mode==='bingo'&&score(g).lines>=3)g.completedAt=g.t;
  }
 }
 return {rate,cupRules,make,reseed,create,step,stage,soulReady,validButtons,score,coins,lineCells};
})();
