// One outing, two single-catch races and two opponents on the opposite pier.
const HarborDuel=(()=>{
 'use strict';
 const location='tradeHarbor';
 const titles=['','첫 번째 선원','두 번째 선원','세 번째 선원','미스터 로빈슨'];
 const goals=['','챔피언급 이상 한 마리 먼저 낚기','메가급 이상 한 마리 먼저 낚기','일반급 줄다리기','챔피언급 줄다리기'];
 const rules=Object.freeze({death:.05,stun:.20,seconds:2});
 function round(ticket,stage){
  const {secondFish,harbor,...first}=ticket;
  const shared={loc:location,hero:first.hero,doubleHit:false,castRod:first.castRod,castReel:first.castReel,
   castRodCondition:first.castRodCondition,castReelCondition:first.castReelCondition,castSpellstones:first.castSpellstones,pet:first.pet,petLevel:first.petLevel,meal:first.meal,
   powerBread:first.powerBread,luckyBread:first.luckyBread,harborStage:stage};
  if(stage<=2)return {...(stage===1?first:secondFish),...shared};
  const captain=stage===4;
  return {...shared,name:titles[stage],tug:true,champion:captain,boss:captain,large:captain,
   kg:captain?155:91,cm:captain?210:182,score:0,
   // Give one second of Robinson's pull back to the player without advancing the next skill roll.
   burstDuration:captain?12.5:6.4,rushRest:captain?6:5,
   rushPower:captain?3.456:2,devil:first.devil,firstStun:false};
 }
 function rivalProgress(f,elapsed){
  const x=Math.min(1,elapsed/f.sailorTime);
  // Pauses between runs give the crew a visibly different reeling rhythm.
  return x>=1?1:Math.min(.999,x-.022*Math.sin(x*Math.PI*10));
 }
 function skill(f,rush,hero,random=Math.random){
  if(f?.harborStage!==4||f.skillRush===rush)return null;
  f.skillRush=rush;
  const roll=random();
  const name=roll<rules.death?'데스':roll<rules.death+rules.stun?'스턴':'';
  if(!name)return null;
  // Roll once against the same equipped, capped guard as the crystal encounters.
  // Line tension, reeling and drag never change whether the cast lands.
  return {name,blocked:RPG.blocksCounter(hero,random)};
 }
 function brace(f,rush,holding,dt){
  if(!holding){f.braced=0;return false}
  if(f.braceRush===rush)return false;
  f.braced=(f.braceCycle===rush?f.braced||0:0)+dt;
  f.braceCycle=rush;
  if(f.braced<1-1e-9)return false;
  f.braceRush=rush;
  if(f.counterReady)return false;
  f.counterReady=true;return true;
 }
 function counter(f){
  if(!f.counterReady)return 1;
  f.counterReady=false;return 1.5;
 }
 return {location,titles,goals,rules,round,rivalProgress,skill,brace,counter};
})();
