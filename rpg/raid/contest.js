'use strict';
// A room uses a server start time and a deterministic 20 Hz local simulation.
// Only the final list of button changes goes to the scoring service.
function setupContest({entry,request,hero,fishImage,drawFishing,bindings,tone,vibrate,watch}){
 const matches=typeof createCupMatches==='function'?createCupMatches({request}):null;
 const rankings=async()=> (await request({op:'ranks'})).rankings;
 const E=ContestEngine;
 let room=null,game=null,trace=[],shown=false,leaving=false,busy='',inFlight=null,pending=null;
 let timer=0,frame=0,offset=0,failures=0,epoch=0,stopWatch=null,final=false;
 let key='',savedAt=0,hiddenAt=null,pulse=0,tap=0;
 const held=new Map();
 const now=()=>performance.now()+offset;
 const playing=()=>room?.state==='playing';
 const live=()=>room&&room.state!=='done';
 function release(){held.clear();pulse=tap=0;view.resetHeld?.()}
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
  room=game=null;trace=[];failures=0;leaving=final=false;
 }
 function close(){
  if(live()||pending)return;
  epoch++;shown=false;clear();view.hide();
 }
 const create=({mode,title,password=''})=>command('create',{mode,title,password});
 const join=({id,mode,password=''})=>command('join',{id,mode,password});
 const start=()=>command('start');
 const chat=text=>command('chat',{text});
 const leave=()=>command('leave');
 const view=createContestView({create,join,start,chat,leave,close,control,rankings,matches,fishImage,drawFishing,bindings,tone,vibrate});
 // Wait for a heartbeat or reconnect in progress, then re-check this seat.
 // Duplicate taps share one promise. Never retry a write with a saved payload.
 function command(op,fields={}){
  if(pending){
   if(pending.op===op)return pending.promise;
   return Promise.reject(Error('이전 요청을 처리하고 있어요.'));
  }
  const item={op};
  pending=item;
  item.promise=perform(op,fields).finally(()=>{pending=null});
  return item.promise;
 }
 async function perform(op,fields){
  const waiting=room?.state==='waiting',id=room?.id;
  if(busy==='resume'||busy==='sync')await inFlight;
  if(!shown||busy)throw Error('경기 상태를 확인하고 있어요.');
  if(op==='create'||op==='join'){
   if(live())return; // Resume found an existing seat.
   if(!hero())throw Error('먼저 캐릭터를 선택해 주세요.');
   if(op==='join'&&!fields.id)throw Error('참가할 방을 선택해 주세요.');
   clear();view.status(op==='create'?'방을 만드는 중…':'입장 중…');
   return send(op,{...fields,batch:1,cupRules:E.cupRules});
  }
  if(op==='leave'){
   if(!live()){clear();view.choose();return}
   if(id!==room.id||waiting&&room.state!=='waiting')return;
   if(room.submitted||final){view.status('최종 순위를 확인하고 있어요.');return}
   leaving=true;release();view.status(waiting?'방에서 나가는 중…':'경기에서 나가는 중…');
   return send('leave',waiting?{waiting:true}:{});
  }
  if(!waiting||room?.id!==id||room.state!=='waiting')throw Error('대기 중인 방에서만 사용할 수 있습니다.');
  if(op==='start'){
   if(room.hostSeat!==room.seat)throw Error('방장만 경기를 시작할 수 있습니다.');
   if(room.players.length!==4)throw Error('4명이 모여야 시작할 수 있습니다.');
  }
  return send(op,fields);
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
   // A skill and a resumed hold can arrive in the same 50 ms tick.
   const bits=pulse||mode||tap;pulse=tap=0;
   if(bits!==game.mode)trace.push([game.t,bits]);
   E.step(game,bits);
  }
  if(game.completedAt!=null||game.t===game.config.ticks||time>=room.end)finish();
  else if(before!==trace.length||(game.mode&&game.t-savedAt>=E.rate))save();
 }
 function control(op,down,completed=false){
  if(!shown||!game||leaving||final||room.submitted||document.hidden)return false;
  if(op==='soul'&&game.config.rules>=18)return false;
  const time=now();
  advance(time);
  if(!down){
   // A desktop press can start and finish between two simulation ticks.
   if(completed&&held.get(op)===game.t)tap=op==='drag'?2:1;
   held.delete(op);return;
  }
  if(time<room.start||final)return false;
  if(op==='power'){
   if(pulse||game.charge<game.config.cooldown||game.wait||E.stage(game)==='critical')return false;
   pulse=4;
  }else if(op==='soul'){
   if(pulse||!E.soulReady(game))return false;
   pulse=8;
  }else if(op==='drag'||op==='reel')held.set(op,game.t);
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
 function send(op,fields={}){
  if(!shown||busy)return;
  clearTimeout(timer);busy=op;
  return inFlight=exchange(op,fields);
 }
 async function exchange(op,fields){
  const token=epoch,admission=op==='join'||op==='create';
  const manual=admission||op==='start'||op==='chat'||op==='leave';
  let sentAt=performance.now();
  try{
   const payload=admission||op==='resume'?{op,...fields}:
    op==='submit'?{op,id:room.id,trace:trace.slice()}:{op,id:room.id,...fields};
   let reply;
   try{reply=await request(payload)}
   catch(error){
    // A lost reply might hide a successful admission or start. Read back
    // the seat instead of attempting a second write. Surface rejections as-is.
    if((!admission&&op!=='start')||token!==epoch||
       (error.code&&!['NETWORK','SERVER_ERROR'].includes(error.code)))throw error;
    view.status('참가 상태를 확인하고 있어요.');
    sentAt=performance.now();reply=await request({op:'resume'});
    if(!reply.room||op==='start'&&reply.room.state==='waiting')throw error;
   }
   if(token!==epoch)return;
   failures=0;
   if(op==='resume'&&!reply.room){view.status(reply.message||'');return}
   if(admission&&!reply.room)throw Error(reply.message||'방에 입장할 수 없습니다.');
   if(op==='leave')leaving=false;
   adopt(reply,sentAt);
   if(op==='start'&&room?.state==='waiting')throw Error(reply.message||'참가자와 출조권을 다시 확인해 주세요.');
   if((op==='chat'||op==='start')&&!room)throw Error(reply.message||'대기 시간이 지났거나 방이 닫혔습니다.');
  }catch(error){
   if(token!==epoch)return;
   if(op==='leave')leaving=false;
   const message=error?.message||'서버 연결을 확인해 주세요.';
   if(manual){
    view.status(message);
    throw error;
   }
   failures++;
   view.status(live()?message+' · 다시 연결 중…':message);
  }finally{
   busy='';inFlight=null;
   if(token!==epoch){if(shown)send('resume');return}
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
  // The host may have started while a member was on another screen.
  if(room?.state==='waiting'&&!busy)return send('sync');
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
