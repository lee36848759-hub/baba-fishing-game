'use strict';
// The server owns the clock and the standings. Between acknowledgments we
// show the same simulation locally, transmitting only changes of input.
function setupContest({entry,request,hero,fishImage,bindings,tone,vibrate}){
 const E=ContestEngine,view=createContestView({join,leave,close,control,fishImage,bindings,tone,vibrate});
 let room=null,game=null,trace=[],shown=false,leaving=false,busy='',queued='';
 let timer=0,frame=0,offset=0,fast=false,recover=false,failures=0,epoch=0;
 const held=new Set();
 let pulse=0;
 const now=()=>performance.now()+offset;
 const playing=()=>room?.state==='playing';
 const live=()=>room&&room.state!=='done';
 function release(){held.clear();pulse=0}
 function clear(){
  cancelAnimationFrame(frame);clearTimeout(timer);
  frame=timer=0;
  room=game=null;trace=[];failures=0;leaving=fast=recover=false;queued='';
  release();
 }
 function close(){
  if(live()||leaving||busy==='join')return;
  epoch++;shown=false;clear();view.hide();
 }
 function leave(){
  if(!live()){clear();view.choose();return}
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
 function schedule(delay){
  clearTimeout(timer);
  if(!shown||!live()||busy||document.hidden)return;
  timer=setTimeout(()=>send(leaving?'leave':recover?'resume':'sync'),delay);
 }
 function target(time){
  return Math.min(game.config.ticks,Math.max(0,Math.floor((Math.min(time,room.end)-room.start)*E.rate/1000)));
 }
 function advance(time){
  if(!game||leaving||recover||document.hidden)return;
  const end=target(time);
  if(game.t>=end)return;
  // Suspended tabs must not fish unattended with an old pressed key.
  if(end-game.t>E.rate)release();
  if(end-game.t>E.rate*6){
   if(!fast){fast=true;schedule(0)}
   return;
  }
  const mode=held.has('drag')?2:held.has('reel')?1:0;
  const complete=game.completedAt!=null;
  while(game.t<end){
   const bits=mode|pulse;pulse=0;
   if(bits!==game.mode&&game.completedAt==null)trace.push([game.t,bits]);
   E.step(game,bits);
  }
  if((!complete&&game.completedAt!=null)||game.t===game.config.ticks){
   release();fast=true;schedule(0);
  }
 }
 function control(op,down){
  if(!shown||!game||leaving||recover||document.hidden)return;
  const time=now();
  advance(time);
  if(!down){held.delete(op);return}
  if(time<room.start||time>=room.end||game.completedAt!=null||game.t<target(time))return;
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
  view.render(room,game,time);
  if(playing())frame=requestAnimationFrame(draw);
 }
 function packet(){
  const req={op:'sync',id:room.id};
  const time=now();
  if(!game||time<room.start)return req;
  advance(time);
  const from=room.ack??0,end=target(time);
  if(end-from>E.rate*6){
   // Ask for a neutral checkpoint after extended sleep. Never fabricate
   // a long local trace to fill a gap in the authoritative simulation.
   release();
   return {...req,from,to:end,trace:[]};
  }
  const to=Math.min(game.t,end);
  if(to<=from)return req;
  return {...req,from,to,trace:trace.filter(([tick])=>tick<to)};
 }
 function adopt(reply,sentAt){
  const received=performance.now();
  // Midpoint estimate, bounded so one slow response cannot move the timer
  // forward several seconds. The next poll corrects drift after suspension.
  offset=reply.now+Math.min(450,(received-sentAt)/2)-received;
  const next=reply.room;
  if(!next){clear();view.choose();if(reply.message)view.status(reply.message);return}
  if(next.id!==room?.id||next.state!=='playing'){
   release();game=null;trace=[];
  }
  room=next;
  if(playing()){
   const ack=room.ack??0;
   trace=trace.filter(([tick])=>tick>=ack);
   if(reply.snapshot){
    const oldEnd=game?.t??0;
    game=reply.snapshot;
    // Reapply only local changes after the server's snapshot. This keeps
    // presses during an in-flight request even if an earlier reply was lost.
    if(oldEnd>ack&&oldEnd-ack<=6*E.rate){
     let cursor=0;
     while(game.t<oldEnd){
      const pair=trace[cursor];
      if(pair&&pair[0]===game.t){E.step(game,pair[1]);cursor++}
      else E.step(game);
     }
    }
   }else if(!game&&ack===0)game=E.create(room.config);
   if(!game||game.t<ack){
    release();recover=true;view.status('경기 상태를 다시 확인하고 있어요.');return;
   }
  }
  recover=false;
  view.status('');
  cancelAnimationFrame(frame);draw();
 }
 async function send(op,mode){
  if(!shown||busy)return;
  const token=epoch;
  clearTimeout(timer);busy=op;
  let sentAt=performance.now();
  try{
   const payload=op==='sync'?packet():op==='leave'?{op,id:room.id}:op==='join'?{op,mode}:{op};
   fast=false;
   let reply;
   try{reply=await request(payload)}
   catch(error){
    // The fourth arrival may already have started a paid match. Check
    // for that seat once without ever retrying the admission itself.
    if(op!=='join'||token!==epoch)throw error;
    view.status('경기 참가 여부를 확인하고 있어요.');
    sentAt=performance.now();
    reply=await request({op:'resume'});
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
   const verifying=playing()&&(game?.completedAt!=null||now()>=room.end);
   const delay=failures?Math.min(5000,700*failures):fast||recover?100:verifying?450:playing()?1150:1900;
   schedule(delay);
  }
 }
 function background(){
  release();clearTimeout(timer);cancelAnimationFrame(frame);frame=0;
 }
 function foreground(){
  if(!shown||document.hidden)return;
  if(!frame)draw();
  schedule(0);
 }
 document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
 window.addEventListener('pagehide',background);
 window.addEventListener('pageshow',foreground);
 window.addEventListener('blur',release);
 entry.onclick=()=>{
  if(shown)return;
  shown=true;view.open();view.choose();
  if(!hero()){view.status('먼저 캐릭터를 선택해 주세요.');return}
  view.status('진행 중인 경기를 확인하고 있어요.');
  send('resume');
 };
 entry.disabled=false;entry.hidden=false;
}
