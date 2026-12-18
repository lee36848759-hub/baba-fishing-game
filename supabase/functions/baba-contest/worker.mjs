// Only integer tick/button transitions cross the trust boundary. Neither
// fish, loadouts, ranks nor currencies are ever read from a client's packet.
export function contestWorker(RPG,E){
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
  return {mode,name:who.nickname,revision:profile.revision,hero:c.hero,kit:E.make(mode,0,0,c),
   ...(upgrade?{xp:Object.fromEntries(Object.entries(s.crew).map(([id,h])=>[id,h.xp]))}:{})};
 }
 function packet(r,input){
  const {from,to,trace}=input;
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<=from||to>r.kit.ticks||
    !Array.isArray(trace)||trace.length>120)bad();
  let prev=from-1;
  for(const pair of trace){
   if(!Array.isArray(pair)||pair.length!==2)bad();
   const [tick,bits]=pair;
   if(!Number.isInteger(tick)||tick<=prev||tick>=to||!Number.isInteger(bits)||bits<0||bits>15||(bits&3)===3)bad();
   prev=tick;
  }
  const current=Math.max(0,Math.floor((Math.min(r.now,r.end)-r.start)/50));
  const limit=Math.min(current,r.kit.ticks);
  if(r.ack!==from||limit<=from)return null;
  const stale=limit-from>6*E.rate;
  const target=stale?limit:Math.min(limit,to);
  const g=r.snapshot??E.create(E.reseed(r.kit,r.seed,r.seat));
  if(g.t!==from)bad();
  const events=[];
  let cursor=0,played=false;
  const score=()=>({...E.score(g),coins:E.coins(g)});
  while(g.t<target){
   const change=trace[cursor];
   const bits=stale?0:change&&change[0]===g.t?trace[cursor++][1]:g.mode;
   if(bits)played=true;
   const total=g.caught.length;
   E.step(g,bits);
   if(g.caught.length!==total)events.push(score());
  }
  return {from,to:g.t,score:score(),played,events,checkpoint:g,correct:stale||target!==to};
 }
 function visible(r,snapshot,message){
  if(!r.id)return {ok:true,now:r.now,room:null,message};
  const {id,mode,state,start,end,seat,players,ack}=r;
  const config=state==='playing'?E.reseed(r.kit,r.seed,seat):null;
  return {ok:true,now:r.now,room:{id,mode,state,start,end,seat,players,config,ack},
   ...(state==='playing'&&snapshot?{snapshot}:{})};
 }
 return async function play(db,member,input){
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
   const {data,error}=await db.from('baba_rpg_profiles').select('state,revision').eq('member_id',member.id).maybeSingle();
   if(error)throw Error('CONTEST_PROFILE');
   const r=await call('join',entry(data,input.mode,member));
   return visible(r,r.snapshot,'참가 조건이 변경됐습니다. 다시 시도해 주세요.');
  }
  if(input.op==='leave')return visible(await call('leave'));
  const r=await call(input.op==='resume'?'resume':'read');
  if(input.op==='sync'&&input.from!=null&&r.state==='playing'&&r.now>=r.start){
   const update=packet(r,input);
   if(update){
    const {correct,...args}=update;
    const next=await call('save',args);
    return visible(next,next.accepted?(correct?args.checkpoint:null):next.snapshot);
   }
  }
  return visible(r,r.snapshot,input.op==='sync'?'대기 시간이 지났거나 참가 조건이 바뀌었습니다. 다시 참가해 주세요.':undefined);
 };
}
