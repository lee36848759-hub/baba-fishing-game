'use strict';
// Fight-local only. Both the frost and the boot window use simulation time.
// No reduction is written back to a character, an item or its durability.
const GlacierCombat=(()=>{
 const duration=30,bossDuration=60,warning=.8;
 const limits='결빙까지 일반 어종 '+duration+'초 · 보스 '+bossDuration+'초';
 const timeout=seconds=>'완전 결빙 · '+seconds+'초가 지나 낚시를 계속할 수 없습니다.';
 const failure=timeout(duration),bossFailure=timeout(bossDuration);
 // The outcome screen outlives the catch object.
 const isFailure=reason=>reason===failure||reason===bossFailure;
 function begin(c,loc,count,boss=false){
  const immune=count===4;
  return {exposed:loc==='glacierRoad'&&!immune,immune,
   duration:boss?bossDuration:duration,failure:boss?bossFailure:failure,
   shirt:c.shirt==='snowShirt',boots:c.boots==='snowBoots',
   ratio:0,ability:1,running:false,first:true,boostUntil:0};
 }
 function chill(state,age){
  if(!state.exposed)return false;
  const {duration,ratio:previous}=state;
  state.ratio=age+1e-8>=duration?1:Math.max(0,age/duration);
  state.ability=1-state.ratio;
  return previous<warning&&state.ratio>=warning;
 }
 // Preserve the original force roll and compare it against the current
 // holding limit. Even a heavy whale remains controllable using the drag.
 function pressure(state,limit,peak){
  const remaining=limit*state.ability;
  return peak>1.25*remaining?1.35:peak>remaining?1.15:1;
 }
 // Count actual charges, not the warning or a blocked rush. A double
 // burst is two charges, even though it belongs to the same rush cycle.
 function rush(state,now,running){
  if(state.running&&!running){
   state.first=false;
   if(state.boots)state.boostUntil=now+5;
  }
  state.running=running;
  return state.shirt&&state.first&&running?.7:1;
 }
 function readout($,state,age,failed){
  const bar=$('freezeGauge'),sign=$('glacierCall');
  const show=!!state?.exposed;
  if(bar.hidden===show)bar.hidden=!show;
  if(show){
   const pct=Math.min(99,Math.floor(state.ratio*100+1e-7)),remain=Math.max(1,Math.ceil(state.duration-age-1e-8));
   const label='❄ 결빙 '+pct+'% · 능력치 −'+pct+'% · '+remain+'초';
   if($('freezeReadout').textContent!==label){
    $('freezeReadout').textContent=label;
    $('freezeFill').style.width=pct+'%';
    bar.toggleAttribute('data-warning',state.ratio>=warning);
   }
  }
  const line=failed?'완전 결빙':state?.immune&&age<2?'빙하의 가호':'';
  if(sign.hidden===!!line)sign.hidden=!line;
  if(line&&sign.textContent!==line)sign.textContent=line;
 }
 return {begin,duration,bossDuration,limits,warning,isFailure,chill,pressure,rush,readout};
})();
if(typeof module==='object'&&module.exports)module.exports=GlacierCombat;
