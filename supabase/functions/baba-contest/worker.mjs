// Only integer tick/button transitions cross the trust boundary. Neither
// fish, loadouts, ranks nor currencies are ever read from a client's packet.
export function contestWorker(RPG,E,announce=()=>{}){
 const bad=()=>{throw Error('경기 조작 기록을 확인할 수 없습니다.')};
 function entry(profile,mode,who){
  if(!['bingo','count'].includes(mode))bad();
  const s=profile?.state;
  if(!s?.crew?.[s.active])throw Error('먼저 캐릭터를 선택해 주세요.');
  const upgrade=!(s.xpCurveVersion>=RPG.xpCurveVersion);
  RPG.poolInventory(s);
  const c=RPG.current(s);
  if(!RPG.tackleReady(c))throw Error(RPG.tackleMessage);
  if((c.condition?.reel??100)<=0)throw Error('릴을 수리한 뒤 참가해 주세요.');
  return {mode,batch:1,name:who.nickname,revision:profile.revision,hero:c.hero,kit:E.make(mode,0,0,c),
   ...(upgrade?{xp:Object.fromEntries(Object.entries(s.crew).map(([id,h])=>[id,h.xp]))}:{})};
 }
 // Only a final submission contains controls. Rebuild the angler from the
 // server's frozen kit, never from a client score, seed or saved simulation.
 function replay(r,trace){
  // Match the engine's fixed clocks. A stale kit with a longer duration
  // could otherwise keep the loop running after its simulation has ended.
  const ticks=r.mode==='count'?2400:r.mode==='bingo'?12000:0;
  if(!ticks||r.kit?.mode!==r.mode||r.kit.ticks!==ticks||r.kit.rate!==20||
     !Array.isArray(trace)||trace.length>ticks)bad();
  const g=E.create(E.reseed(r.kit,r.seed,r.seat));
  let prev=-1;
  for(const pair of trace){
   if(!Array.isArray(pair)||pair.length!==2)bad();
   const [tick,bits]=pair;
   if(!Number.isInteger(tick)||tick<=prev||tick>=g.config.ticks||
     !Number.isInteger(bits)||bits<0||bits>15||(bits&3)===3||((bits&8)&&!g.soul))bad();
   prev=tick;
  }
  if(r.mode==='count'&&r.now<r.end)return null;
  // A rival can have finished before the end of this trace. Validate the
  // entire packet but apply only the part through the server's cutoff.
  const target=Math.min(ticks,Math.floor((Math.min(r.now,r.end)-r.start)/50));
  const events=[];
  let cursor=0,played=false;
  const score=()=>({...E.score(g),coins:E.coins(g)});
  while(g.t<target){
   const change=trace[cursor];
   const bits=change&&change[0]===g.t?trace[cursor++][1]:g.mode;
   if(bits)played=true;
   const total=g.caught.length;
   E.step(g,bits);
   if(g.caught.length!==total)events.push(score());
  }
  if(r.now<r.end&&!(r.mode==='bingo'&&g.completedAt!=null))return null;
  return {to:g.t,score:score(),played,events};
 }
 function visible(r,message){
  if(!r.id)return {ok:true,now:r.now,room:null,message};
  const {id,mode,state,start,end,seat}=r;
  const players=state==='done'?r.players:r.players.map(({seat,name})=>({seat,name}));
  const room={id,mode,state,start,end,seat,players,config:null};
  if(state==='playing'){
   room.config=E.reseed(r.kit,r.seed,seat);
   room.submitted=!!r.submitted;
   room.settleAt=r.settleAt;
  }
  return {ok:true,now:r.now,room};
 }
 return async function play(db,member,input){
  if(input.op==='matches'){
   const {data,error}=await db.rpc('baba_cup_matches',{p_member:member.id});
   if(error||!Array.isArray(data?.rooms)||!Number.isFinite(data.now))throw Error('CONTEST_MATCHES');
   // Keep this separate from admission, including when the viewer is queued.
   return {ok:true,now:data.now,rooms:data.rooms.map(({mode,state,start,end,players})=>({
    mode,state,start,end,players:players.map(({seat,name,mine,state})=>({seat,name,mine,state}))
   }))};
  }
  if(input.op==='ranks'){
   const {data,error}=await db.rpc('baba_cup_rankings',{p_member:member.id});
   if(error||!data?.bingo||!data?.count)throw Error('CONTEST_RANKINGS');
   return {ok:true,rankings:data};
  }
  const call=async(op,args={})=>{
   const {data,error}=await db.rpc('baba_contest',{p_member:member.id,p_op:op,
    p_room:op==='join'||op==='resume'?null:input.id,p_args:args});
   if(error){
    if(error.message.includes('CONTEST_TICKETS'))throw Error('남은 출조권이 없습니다.');
    if(error.message.includes('CONTEST_PROFILE_CHANGED'))throw Error('장비나 캐릭터가 바뀌었습니다. 다시 참가해 주세요.');
    throw Error('CONTEST_STORAGE');
   }
   return data;
  };
  if(input.op==='join'){
   if(input.batch!==1||input.cupRules!==E.cupRules)throw Error('바바컵이 업데이트되었습니다. 새로고침 후 다시 참가해 주세요.');
   const {data,error}=await db.from('baba_rpg_profiles').select('state,revision').eq('member_id',member.id).maybeSingle();
   if(error)throw Error('CONTEST_PROFILE');
   const r=await call('join',entry(data,input.mode,member));
   return visible(r,'참가 조건이 변경됐습니다. 다시 시도해 주세요.');
  }
  if(input.op==='leave')return visible(await call('leave'));
  const r=await call(input.op==='resume'?'resume':'read');
  if(input.op==='submit'&&r.state==='playing'&&!r.submitted&&r.now>=r.start){
   const update=replay(r,input.trace);
   if(update){
    const next=await call('submit',update);
    if(next.accepted&&r.mode==='bingo'&&next.end<r.end)await announce(r.id);
    return visible(next);
   }
  }
  return visible(r,input.op==='sync'?'대기 시간이 지났거나 참가 조건이 바뀌었습니다. 다시 참가해 주세요.':undefined);
 };
}
