'use strict';
// Fight-local only. Both the frost and the boot window use simulation time.
// No reduction is written back to a character, an item or its durability.
const GlacierCombat=(()=>{
 const duration=30,bossDuration=60,warning=.8,maxLoss=.6,timeLimit=180;
 const limits='일반 '+duration+'초 · 보스 '+bossDuration+'초에 능력치 최대 −'+(maxLoss*100)+'% · 파이팅 '+timeLimit/60+'분 제한';
 const protection='빙하의 가호 · 결빙 면역 · 시간 제한 없음';
 const failure='파이팅 시작 후 '+timeLimit/60+'분 안에 물고기를 낚지 못했습니다.';
 const expired=(state,age)=>!!state?.exposed&&age+1e-8>=timeLimit;
 function begin(c,loc,count,boss=false){
  const immune=count===4;
  return {exposed:loc==='glacierRoad'&&!immune,immune,
   duration:boss?bossDuration:duration,
   shirt:c.shirt==='snowShirt',boots:c.boots==='snowBoots',
   ratio:0,loss:0,ability:1,running:false,first:true,boostUntil:0};
 }
 function chill(state,age){
  if(!state.exposed)return false;
  const {duration,ratio:previous}=state;
  state.ratio=age+1e-8>=duration?1:Math.max(0,age/duration);
  // A full gauge caps the penalty. The fight continues with normal input.
  state.loss=maxLoss*state.ratio;
  state.ability=1-state.loss;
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
 function readout($,state,age){
  const bar=$('freezeGauge'),sign=$('glacierCall');
  const show=!!state?.exposed;
  if(bar.hidden===show)bar.hidden=!show;
  if(show){
   const pct=Math.floor(state.ratio*100+1e-7),loss=Math.floor(state.loss*100+1e-7);
   const left=Math.max(0,Math.ceil(timeLimit-age-1e-8));
   const remaining=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
   const label=(state.ratio===1?'❄ 빙결 ':'❄ 한기 ')+pct+'% · 능력치 −'+loss+'% · '+remaining+' 남음';
   if($('freezeReadout').textContent!==label){
    $('freezeReadout').textContent=label;
    $('freezeFill').style.width=pct+'%';
    bar.toggleAttribute('data-warning',state.ratio>=warning);
    bar.toggleAttribute('data-frozen',state.ratio===1);
   }
  }
  let line='';
  if(state?.immune&&age<2)line='빙하의 가호';
  if(show&&age<2)line='추위로 능력치 감소';
  if(show&&state.ratio===1&&age<state.duration+2)line='빙결 · 능력치 −'+maxLoss*100+'%';
  if(sign.hidden===!!line)sign.hidden=!line;
  if(line&&sign.textContent!==line)sign.textContent=line;
 }
 return {begin,duration,bossDuration,limits,protection,failure,expired,warning,maxLoss,chill,pressure,rush,readout};
})();
if(typeof module==='object'&&module.exports)module.exports=GlacierCombat;
