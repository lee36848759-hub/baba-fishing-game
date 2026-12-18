'use strict';
// A room uses a server start time and a deterministic 20 Hz local simulation.
// Only the final list of button changes goes to the scoring service.
function setupContest({entry,request,home,homeVisible,hero,fishImage,drawFishing,bindings,tone,vibrate,watch}){
 const matches=home&&typeof createCupMatches==='function'?createCupMatches({home,request,homeVisible}):null;
 const rankings=async()=> (await request({op:'ranks'})).rankings;
 const E=ContestEngine,view=createContestView({join,leave,close,control,rankings,matches,fishImage,drawFishing,bindings,tone,vibrate});
 let room=null,game=null,trace=[],shown=false,leaving=false,busy='',queued='';
 let timer=0,frame=0,offset=0,failures=0,epoch=0,stopWatch=null,final=false;
 let key='',savedAt=0,hiddenAt=null,pulse=0;
 const held=new Set();
 const now=()=>performance.now()+offset;
 const playing=()=>room?.state==='playing';
 const live=()=>room&&room.state!=='done';
 function release(){held.clear();pulse=0;view.resetHeld?.()}
 function unwatch(){
  const stop=stopWatch;stopWatch=null;
  if(typeof stop==='function')stop();
 }
 function forget(){
  if(key)try{sessionStorage.removeItem(key)}catch{}
  key='';
 }
 function save(){
  if(!key||!game||room.submitted)return;
  savedAt=game.t;
  try{sessionStorage.setItem(key,JSON.stringify({t:game.t,trace,final}))}catch{}
 }
 function restore(){
  key='baba.cup.1.'+room.id+'.'+room.seat;
  game=E.create(room.config);
  try{
   const data=JSON.parse(sessionStorage.getItem(key));
   if(!data||!Number.isInteger(data.t)||data.t<0||data.t>room.config.ticks||
      !Array.isArray(data.trace)||data.trace.length>data.t)return;
   let cursor=0;
   while(game.t<data.t){
    const input=data.trace[cursor];
    if(input&&input[0]===game.t){E.step(game,input[1]);cursor++}
    else E.step(game);
   }
   if(cursor!==data.trace.length)throw Error();
   savedAt=data.t;trace=data.trace;final=data.final===true;
  }catch{game=E.create(room.config);trace=[];savedAt=0}
 }
 function clear(){
  cancelAnimationFrame(frame);clearTimeout(timer);
  unwatch();forget();release();
  frame=timer=savedAt=0;hiddenAt=null;
  room=game=null;trace=[];failures=0;leaving=final=false;queued='';
 }
 function close(){
  if(live()||leaving||busy==='join')return;
  epoch++;shown=false;clear();view.hide();
 }
 function leave(){
  if(!live()){clear();view.choose();return}
  if(room.submitted||final){view.status('최종 순위를 확인하고 있어요.');return}
  leaving=true;release();clearTimeout(timer);
  view.status(room.state==='waiting'?'매칭 취소 중…':'경기에서 나가는 중…');
  if(!busy)return send('leave');
 }
 function join(mode){
  if(!shown||live())return;
  if(busy){if(busy==='resume'&&!queued)queued=mode;return}
  if(!hero()){view.status('먼저 캐릭터를 선택해 주세요.');return}
  clear();view.status('함께 낚시할 참가자를 찾고 있어요.');
  return send('join',mode);
 }
 function schedule(){
  clearTimeout(timer);
  if(!shown||!live()||busy||leaving)return;
  const retry=failures?Math.min(2000,350*failures):0;
  if(!playing()){
   if(!document.hidden)timer=setTimeout(()=>send('sync'),retry||1900);
  }else if(room.submitted){
   // Wait for the last receipts rather than polling the other players.
   timer=setTimeout(()=>send('sync'),Math.max(retry,200,room.settleAt-now()+80));
  }else if(final){
   const time=game.completedAt!=null?room.start+game.completedAt*1000/E.rate:room.end;
   timer=setTimeout(()=>send('submit'),Math.max(retry,80,Math.min(time,room.end)-now()+60));
  }else{
   // This also fires if animation frames are suspended in a background tab.
   timer=setTimeout(()=>{advance(now());if(!final)schedule()},Math.max(1,room.end-now()+1));
  }
 }
 function finish(){
  if(!playing()||room.submitted||final||leaving)return;
  final=true;release();save();unwatch();clearTimeout(timer);
  if(!busy)send('submit');
 }
 function advance(time){
  if(!game||leaving||final||room.submitted)return;
  const end=Math.min(game.config.ticks,Math.max(0,Math.floor((Math.min(time,room.end)-room.start)*E.rate/1000)));
  if(end-game.t>E.rate||document.hidden)release();
  const mode=held.has('drag')?2:held.has('reel')?1:0;
  const before=trace.length;
  while(game.t<end&&game.completedAt==null){
   const bits=mode|pulse;pulse=0;
   if(bits!==game.mode)trace.push([game.t,bits]);
   E.step(game,bits);
  }
  if(game.completedAt!=null||game.t===game.config.ticks||time>=room.end)finish();
  else if(before!==trace.length||(game.mode&&game.t-savedAt>=E.rate))save();
 }
 function control(op,down){
  if(!shown||!game||leaving||final||room.submitted||document.hidden)return false;
  const time=now();
  advance(time);
  if(!down){held.delete(op);return}
  if(time<room.start||final)return false;
  if(op==='power'){
   if(game.charge>=game.config.cooldown&&!game.wait&&E.stage(game)!=='critical')pulse|=4;
  }else if(op==='soul'){
   if(E.soulReady(game))pulse|=8;
  }else if(op==='drag'||op==='reel')held.add(op);
 }
 function draw(){
  frame=0;
  if(!shown||!room||document.hidden)return;
  const time=now();
  advance(time);
  // A failed frame must not stop the clock or freeze later input.
  if(playing())frame=requestAnimationFrame(draw);
  view.render(room,game,time);
 }
 function listen(){
  if(!watch||room.mode!=='bingo'||stopWatch||final||room.submitted)return;
  const id=room.id;
  stopWatch=watch(id,signal=>{
   if(!playing()||room.id!==id||final||room.submitted||leaving)return;
   if(!Number.isFinite(signal?.end)||signal.end<room.start||signal.end>room.end)return;
   // A delayed notification can arrive after local play crossed the winning
   // tick. The server truncates everyone's trace at the same verified instant.
   room.end=signal.end;room.settleAt=signal.settleAt;
   if(Number.isFinite(signal.now))offset=signal.now-performance.now();
   advance(room.end);
   finish();
  });
 }
 function adopt(reply,sentAt){
  const received=performance.now();
  offset=reply.now+Math.min(450,(received-sentAt)/2)-received;
  const next=reply.room;
  if(!next){clear();view.choose();if(reply.message)view.status(reply.message);return}
  if(next.id!==room?.id||next.state!=='playing'){
   unwatch();forget();release();game=null;trace=[];savedAt=0;final=false;
  }
  room=next;
  if(playing()){
   if(room.submitted){final=true;release();unwatch();forget()}
   else{
    if(!game)restore();
    if(!final){advance(now());listen()}
   }
  }
  view.status('');
  cancelAnimationFrame(frame);draw();
 }
 async function send(op,mode){
  if(!shown||busy)return;
  const token=epoch;
  clearTimeout(timer);busy=op;
  let sentAt=performance.now();
  try{
   const payload=op==='join'?{op,mode,batch:1,cupRules:E.cupRules}:op==='resume'?{op}:
    op==='submit'?{op,id:room.id,trace:trace.slice()}:{op,id:room.id};
   let reply;
   try{reply=await request(payload)}
   catch(error){
    // Recover a paid seat without ever retrying admission.
    if(op!=='join'||token!==epoch)throw error;
    view.status('경기 참가 여부를 확인하고 있어요.');
    sentAt=performance.now();reply=await request({op:'resume'});
    if(!reply.room)throw error;
   }
   if(token!==epoch)return;
   failures=0;
   if(op==='leave'||!reply.room&&leaving){clear();view.choose();return}
   const selected=queued;queued='';
   adopt(reply,sentAt);
   if(!reply.room&&!reply.message&&selected)queued=selected;
  }catch(error){
   if(token!==epoch)return;
   failures++;
   if(op==='leave')leaving=false;
   const message=error?.message||'서버 연결을 확인해 주세요.';
   if(!live()){clear();view.choose();view.status(message)}
   else view.status(message+' · 다시 연결 중…');
  }finally{
   busy='';
   if(token!==epoch){if(shown)send('resume');return}
   if(leaving)return void send('leave');
   if(queued)return void join(queued);
   schedule();
  }
 }
 function background(){
  release();save();cancelAnimationFrame(frame);frame=0;
  hiddenAt??={wall:Date.now(),perf:performance.now()};
  if(!playing())clearTimeout(timer);
 }
 function foreground(){
  if(!shown||document.hidden)return;
  if(hiddenAt){
   // Some mobile browsers pause performance.now() while the device sleeps.
   const missing=(Date.now()-hiddenAt.wall)-(performance.now()-hiddenAt.perf);
   if(missing>1000)offset+=missing;
   hiddenAt=null;
  }
  if(!frame)draw();
  schedule();
 }
 document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
 window.addEventListener('pagehide',background);
 window.addEventListener('pageshow',foreground);
 window.addEventListener('blur',()=>{release();save()});
 entry.onclick=()=>{
  if(shown)return;
  shown=true;view.open();view.choose();
  if(!hero()){view.status('먼저 캐릭터를 선택해 주세요.');return}
  view.status('진행 중인 경기를 확인하고 있어요.');
  send('resume');
 };
 entry.disabled=false;entry.hidden=false;
}
