'use strict';
// Only the Cup can host this panel. The waiting room gets the same list
// without join controls so a player can't occupy two rooms.
function createCupMatches({request}){
 const el=(tag,cls='',content)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(content!=null)node.textContent=content;
  return node;
 };
 const toggle=el('button','cm-toggle','대전 현황'),panel=el('section','cm-panel');
 toggle.type='button';panel.id='cupMatches';panel.setAttribute('aria-label','바바컵 대전 현황');
 toggle.setAttribute('aria-controls',panel.id);
 const bar=el('div','cm-bar'),summary=el('span'),refresh=el('button','cm-refresh','새로고침');
 refresh.type='button';summary.setAttribute('role','status');
 const search=el('input','cm-search'),list=el('div','cm-list'),error=el('p','cm-error');
 search.type='search';search.placeholder='방 이름 검색';search.autocomplete='off';search.setAttribute('aria-label',search.placeholder);
 error.setAttribute('role','alert');
 bar.append(summary,refresh);panel.append(bar,search,error,list);
 const badges={waiting:'대기 중',starting:'시작 대기',playing:'경기 중',settling:'집계 중',forfeit:'기권',submitted:'제출 완료'};
 const cards=new Map();
 let host,join,epoch=0,timer=0,busy=false,joining=false,loaded=false,deadline=0,offset=0;
 function close(){
  ++epoch;clearInterval(timer);timer=0;busy=joining=loaded=false;refresh.disabled=false;
  toggle.setAttribute('aria-expanded','false');panel.hidden=true;
  for(const c of cards.values())c.password.value='';
  cards.clear();list.textContent=summary.textContent=search.value=error.textContent='';
 }
 function place(target,joinHandler){
  if(target===host&&joinHandler===join)return;
  close();host=target;join=joinHandler;
  if(host)host.append(toggle,panel);
  else{toggle.remove();panel.remove()}
 }
 function usable(){return !!host&&!panel.hidden&&!document.hidden}
 function updateTime(){
  const now=performance.now()+offset;
  for(const {room:r,stamp} of cards.values()){
   const starting=r.state==='starting';
   if(!starting&&r.state!=='playing')continue;
   const seconds=Math.max(0,Math.ceil(((starting?r.start:r.end)-now)/1000));
   const time=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
   stamp.textContent=starting?seconds+'초 후 시작':'남은 시간 '+time;
  }
 }
 const normalized=s=>String(s||'').normalize('NFC').trim().toLowerCase();
 function filter(){
  const query=normalized(search.value);
  let total=0,waiting=0;
  for(const {room,card} of cards.values()){
   card.hidden=!normalized(room.title).includes(query);
   if(card.hidden)continue;
   total++;
   if(room.state==='waiting')waiting++;
  }
  if(!loaded)return;
  summary.textContent=total?'대기 '+waiting+' · 진행 중 '+(total-waiting):
    query?'검색 결과가 없습니다.':'아직 열린 방이 없습니다.';
 }
 function makeCard(id){
  const card=el('article','cm-game'),header=el('div','cm-header'),title=el('h3','cm-title');
  const mode=el('strong'),state=el('b'),stamp=el('span','cm-clock'),count=el('span','cm-count');
  const roster=el('ul','cm-seats'),entry=el('form','cm-entry'),password=el('input','cm-password');
  const enter=el('button','cm-join','입장'),note=el('p','cm-error');
  card.dataset.id=id;
  header.append(mode,state,count,stamp);
  password.type='password';password.autocomplete='off';password.placeholder='방 비밀번호';password.maxLength=16;
  enter.type='submit';note.setAttribute('role','alert');
  entry.append(password,enter);card.append(header,title,roster,entry,note);
  const c={card,mode,state,title,count,stamp,roster,entry,password,enter,note};
  entry.onsubmit=async e=>{
   e.preventDefault();
   if(!usable()||!join||joining||c.entry.hidden||card.hidden||cards.get(id)!==c)return;
   const {room}=c,secret=room.locked?password.value.normalize('NFC').trim():'';
   if(room.locked&&(!secret||[...secret].length>16)){
    note.textContent='방 비밀번호를 1~16자로 입력하세요.';password.focus();return;
   }
   const token=epoch;
   joining=true;note.textContent='';
   for(const item of cards.values())item.enter.disabled=true;
   try{await join({id,mode:room.mode,password:secret})}
   catch(err){
    if(token===epoch&&cards.get(id)===c&&!c.entry.hidden)note.textContent=err.message||'방에 입장할 수 없습니다.';
   }finally{
    if(token===epoch){
     joining=false;
     for(const item of cards.values())item.enter.disabled=false;
    }
   }
  };
  return c;
 }
 function paint(rooms){
  // Patch each card in place. Auto-refresh must never replace a focused
  // password field or move a user's pending entry to a different room.
  const remaining=new Set(cards.keys());
  for(const r of rooms){
   if(!r.id||!Array.isArray(r.players))continue;
   remaining.delete(r.id);
   if(!cards.has(r.id)){
    const c=makeCard(r.id);cards.set(r.id,c);list.append(c.card);
   }
   const c=cards.get(r.id),people=r.players.filter(Boolean);
   c.room=r;c.card.dataset.state=r.state;
   c.mode.textContent=r.mode==='bingo'?'빙고전':'마릿수전';
   c.title.textContent=(r.locked?'🔒 ':'')+(r.title||'바바컵');
   c.state.textContent=r.state==='waiting'&&people.length>=4?'정원 마감':badges[r.state];
   c.count.textContent=people.length+' / 4명';
   c.stamp.textContent='';
   if(r.state==='starting'||r.state==='playing'){
    const until=(r.state==='starting'?r.start:r.end)-offset+150;
    if(until>performance.now())deadline=Math.min(deadline,until);
   }
   c.roster.textContent='';
   for(const p of people){
    const row=el('li'),name=el('span','',(p.mine?'나 · ':'')+p.name);
    const host=r.hostSeat!=null&&p.seat===r.hostSeat;
    row.dataset.state=p.state;
    if(p.mine)row.dataset.mine='yes';
    row.append(name,el('small','',host&&r.state==='waiting'?'방장':badges[p.state]||'대기 중'));
    c.roster.append(row);
   }
   c.entry.hidden=!join||r.state!=='waiting'||people.length>=4||people.some(p=>p.mine);
   c.enter.disabled=joining;
   c.password.hidden=!r.locked;c.password.disabled=!r.locked||c.entry.hidden;
   if(c.password.disabled)c.password.value='';
   if(c.entry.hidden)c.note.textContent='';
   c.password.setAttribute('aria-label',r.title+' 방 비밀번호');
   c.enter.setAttribute('aria-label',r.title+' 입장');
  }
  for(const id of remaining){
   const c=cards.get(id);c.password.value='';c.card.remove();cards.delete(id);
  }
  filter();updateTime();
 }
 async function load(){
  if(busy||!usable())return;
  const token=epoch;
  busy=refresh.disabled=true;
  if(!loaded)summary.textContent='대전 현황을 불러오는 중…';
  try{
   const data=await request({op:'matches'});
   if(token!==epoch||!usable())return;
   if(!Array.isArray(data?.rooms)||!Number.isFinite(data.now))throw Error();
   offset=data.now-performance.now();
   deadline=performance.now()+10000;
   loaded=true;error.textContent='';
   paint(data.rooms);
  }catch(err){
   if(token!==epoch||!usable())return;
   if(!loaded)summary.textContent='';
   error.textContent=err.message||'대전 현황을 불러올 수 없습니다.';
   deadline=performance.now()+10000;
  }finally{
   if(token===epoch)busy=refresh.disabled=false;
  }
 }
 function tick(){
  if(!usable()){close();return}
  updateTime();
  if(performance.now()>=deadline)load();
 }
 function open(){
  if(!host||!panel.hidden)return;
  panel.hidden=false;toggle.setAttribute('aria-expanded','true');
  timer=setInterval(tick,1000);
  toggle.scrollIntoView({block:'start'});
  return load();
 }
 toggle.onclick=()=>panel.hidden?open():close();
 search.oninput=filter;
 refresh.onclick=load;
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
 window.addEventListener('pagehide',close);
 close();
 return {place,close,open};
}
