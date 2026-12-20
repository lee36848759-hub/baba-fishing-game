// The same replay runs for offline tests and inside the authenticated server.
// Quota and the character save share a single transaction at the caller.
const KuwaHunt=(()=>{
 function run(state,input,used,day,now=Date.now(),timing=null){
  const c=RPG.current(state);
  if(!c||input.expectedHero!==state.active||RPG.level(c)<130)throw Error('쿠와섬의 비밀은 Lv.130부터 도전할 수 있습니다.');
  if(input.op==='kuwaStart'){
   RPG.spendStamina(state,used,day);
   const seed=crypto.randomUUID();
   c.kuwaRun={id:input.requestId,seed,at:now};
   return seed;
  }
  if(input.op!=='kuwaFinish')throw Error('새총 도전 내용을 확인해 주세요.');
  const run=c.kuwaRun;
  if(!run||run.id!==input.runId)throw Error('이미 종료된 새총 도전입니다.');
  const result=KuwaFlight.evaluate(run.seed,input.shots),elapsed=now-run.at;
  if(elapsed<0||result.lastTime>elapsed+120)throw Error('새총 발사 시간을 확인해 주세요.');
  delete c.kuwaRun;
  // Permit the start response, closing animation and final POST to travel.
  // A late response cannot score a shot outside the 30 s flight window.
  if(elapsed>KuwaFlight.duration+9000)return 'timeout';
  if(!result.success)return result.reason||'timeout';
  const count=c.bag.kuwaFruit??0;
  if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(count+5))throw Error('열매 수량을 확인해 주세요.');
  c.bag.kuwaFruit=count+5;
  if(timing)timing.ms=result.lastTime;
  return 'kuwaFruit';
 }
 return {run};
})();
