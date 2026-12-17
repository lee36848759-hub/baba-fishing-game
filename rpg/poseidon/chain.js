// One expedition, three distinct champions. The following stage stays on the
// server until the current landing and its profile update have committed.
waters.poseidonSea=ivorySpecies.map(f=>f.name);
for(const {name,minCm,maxCm} of ivorySpecies){
 const mass=cm=>Math.round(cm**3*.0000032*100)/100;
 profiles[name]=[minCm,maxCm,mass(minCm),mass(maxCm)];
}
const PoseidonChain=(()=>{
 function land(state,id,newId){
  const f=state.trips[id],stage=f?.stage;
  if(f?.loc!=='poseidonSea'||![1,2,3].includes(stage)||!f.champion||f.boss||f.doubleHit||
     !state.crew[f.hero]||!!f.nextFight!==(stage<3)||!!f.poseidonPlayId!==(stage>1))
   throw Error('INVALID_OR_EXPIRED_PLAY');
  const payload={poseidonStage:stage,landedDrop:f.drop,announce:RPG.newsItem(f.drop)};
  if(f.extraDrop)payload.landedExtraDrop=f.extraDrop;
  const gear=f.kingdomDrops?.filter(id=>id==='christopherRing'||RPG.cursedGear.includes(id));
  if(gear?.length){
   payload.kingdomDrops=gear;
   if(f.poseidonPlayId)payload.poseidonPlayId=f.poseidonPlayId;
  }
  if(stage<3){
   const nextPlayId=newId();
   if(state.trips[nextPlayId]||f.nextFight.stage!==stage+1||f.nextFight.hero!==f.hero)
    throw Error('INVALID_OR_EXPIRED_PLAY');
   const child={...f.nextFight,poseidonPlayId:f.poseidonPlayId||id};
   const {nextFight,...encounter}=child;
   state.trips[nextPlayId]=child;
   payload.nextPlayId=nextPlayId;
   payload.nextFight=encounter;
  }else{
   state.crew[f.hero].poseidonEncountered=true;
   payload.poseidonComplete=true;
  }
  RPG.land(state,f);
  delete state.trips[id];
  return payload;
 }
 return {land};
})();
