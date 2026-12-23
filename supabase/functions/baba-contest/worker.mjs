// Lobby fields and final controls are accepted separately. Never accept a
// client's seat, host status, loadout, score or currency.
const roomErrors=new Map(Object.entries({
 CONTEST_PASSWORD:'방 비밀번호가 맞지 않습니다.',
 CONTEST_FULL:'이미 네 명이 모두 참가한 방입니다.',
 CONTEST_CLOSED:'이미 시작했거나 종료된 방입니다. 대전 현황을 다시 확인해 주세요.',
 CONTEST_HOST:'방장만 경기를 시작할 수 있습니다.',
 CONTEST_NEED_FOUR:'네 명이 모두 모이면 경기를 시작할 수 있습니다.',
 CONTEST_INVALID:'방 정보와 입력 내용을 확인해 주세요.',
 CONTEST_RATE:'잠시 후 다시 시도해 주세요.',
 CONTEST_CHAT_RATE:'메시지를 너무 자주 보냈습니다. 잠시 후 다시 보내 주세요.',
 CONTEST_TICKETS:'남은 출조권이 없습니다.',
 CONTEST_PROFILE_CHANGED:'장비나 캐릭터가 바뀌었습니다. 다시 참가해 주세요.',
 CONTEST_UPDATE_REQUIRED:'바바컵이 업데이트되었습니다. 새로고침 후 다시 참가해 주세요.',
 CONTEST_ALREADY_JOINED:'이미 다른 방에 참가하고 있습니다. 먼저 참가한 방을 나가 주세요.'
}));
function lobbyText(raw,label,limit,optional=false){
 if(optional&&raw===undefined)return '';
 if(typeof raw!=='string'||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(raw))throw Error(label+' 입력을 확인해 주세요.');
 const value=raw.normalize('NFC').trim();
 if((!optional&&!value)||[...value].length>limit)throw Error(label+' 길이를 확인해 주세요. (최대 '+limit+'자)');
 return value;
}
const finalFields=new Set(['seat','name','forfeit','count','lines','marked','completedAt','lastCatch','coins','rank','xp','winner']);
export function contestWorker(RPG,E,announce=()=>{}){
 const bad=()=>{throw Error('경기 조작 기록을 확인할 수 없습니다.')};
 function entry(profile,mode,who){
  const s=profile?.state;
  if(!s?.crew?.[s.active])throw Error('먼저 캐릭터를 선택해 주세요.');
  // The lobby transaction only upgrades pre-v5 XP units. v6 changes
  // thresholds, so a v5 member needs no rewrite when joining a room.
  const upgrade=!(s.xpCurveVersion>=5);
  RPG.poolInventory(s);
  const c=RPG.current(s);
  const lock=RPG.fishingLock(c);
  if(lock)throw Error(lock);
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
  const {id,mode,title,locked,hostSeat,state,start,end,seat}=r;
  const players=state==='done'?r.players.map(p=>Object.fromEntries(Object.entries(p).filter(([k])=>finalFields.has(k))))
   :r.players.map(({seat,name})=>({seat,name}));
  const room={id,mode,title,locked,hostSeat,state,start,end,seat,players,config:null};
  if(state==='waiting'){
   room.messages=(r.messages??[]).map(({id,seat,name,text,mine})=>({id,seat,name,text,mine}));
  }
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
   return {ok:true,now:data.now,rooms:data.rooms.map(({id,mode,title,locked,hostSeat,state,start,end,players})=>({
    id,mode,title,locked,hostSeat,state,start,end,players:players.map(({seat,name,mine,state})=>({seat,name,mine,state}))
   }))};
  }
  if(input.op==='ranks'){
   const {data,error}=await db.rpc('baba_cup_rankings',{p_member:member.id});
   if(error||!data?.bingo||!data?.count)throw Error('CONTEST_RANKINGS');
   return {ok:true,rankings:data};
  }
  const call=async(op,args={})=>{
   const {data,error}=await db.rpc('baba_contest',{p_member:member.id,p_op:op,
    p_room:op==='create'||op==='resume'?null:input.id,p_args:args});
   if(error||!data||data.error)throw Error(roomErrors.get(error?.message??data?.error)??'CONTEST_STORAGE');
   return data;
  };
  if(input.op==='create'||input.op==='join'){
   if(input.batch!==1||input.cupRules!==E.cupRules||(input.op==='join'&&!input.id))throw Error(roomErrors.get('CONTEST_UPDATE_REQUIRED'));
   if(!['bingo','count'].includes(input.mode))throw Error(roomErrors.get('CONTEST_INVALID'));
   const lobby={password:lobbyText(input.password,'비밀번호',16,true)};
   if(input.op==='create')lobby.title=lobbyText(input.title,'방 제목',24);
   const {data,error}=await db.from('baba_rpg_profiles').select('state,revision').eq('member_id',member.id).maybeSingle();
   if(error)throw Error('CONTEST_PROFILE');
   if(data?.state?.crew?.[data.state.active]){
    const c=data.state.crew[data.state.active];
    c.journalComplete=false;
    if(RPG.savedLevel(c.xp,data.state.xpCurveVersion)>=RPG.maxLevel){
     const rows=await db.from('baba_masters').select('location').eq('member_id',member.id);
     if(rows.error)throw Error('CONTEST_PROFILE');
     // The shared catalog, excluding the aggregate homecoming point.
     c.journalComplete=new Set(rows.data.map(row=>row.location)).size===29;
    }
   }
   const r=await call(input.op,{...entry(data,input.mode,member),...lobby});
   return visible(r,'참가 조건이 변경됐습니다. 다시 시도해 주세요.');
  }
  if(input.op==='start'||input.op==='chat'){
   const r=await call(input.op,input.op==='chat'?{text:lobbyText(input.text,'메시지',120)}:{});
   const reply=visible(r,'참가 시간이 만료되었습니다. 대전 현황을 다시 확인해 주세요.');
   if(input.op==='start'&&r.state==='waiting')reply.message='참가 조건이 변경된 분이 있어 시작되지 않았습니다. 참가자를 다시 확인해 주세요.';
   return reply;
  }
  if(input.op==='leave')return visible(await call('leave',input.waiting===true?{waiting:true}:{}));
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
