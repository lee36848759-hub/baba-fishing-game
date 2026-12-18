'use strict';
// The same disclosure moves between the main board and the Cup lobby.
// It never joins a queue or asks players for intermediate results.
function createCupMatches({home,request,homeVisible}){
 const el=(tag,cls,content)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(content!=null)node.textContent=content;
  return node;
 };
 const toggle=el('button','cm-toggle','대전 현황'),panel=el('section','cm-panel');
 toggle.type='button';panel.id='cupMatches';panel.setAttribute('aria-label','바바컵 대전 현황');
 toggle.setAttribute('aria-controls',panel.id);
 const bar=el('div','cm-bar'),summary=el('span'),refresh=el('button','','새로고침');
 refresh.type='button';summary.setAttribute('role','status');
 const list=el('div','cm-list');
 bar.append(summary,refresh);panel.append(bar,list);
 const badges={waiting:'매칭 대기',starting:'시작 대기',playing:'경기 중',settling:'집계 중',forfeit:'기권',submitted:'제출 완료'};
 let host,epoch=0,timer=0,busy=false,deadline=0,offset=0,clocks=[];
 function close(){
  ++epoch;clearInterval(timer);timer=0;busy=false;clocks=[];
  toggle.setAttribute('aria-expanded','false');panel.hidden=true;
  list.textContent='';summary.textContent='';
 }
 function place(target=home){
  if(target===host)return;
  close();host=target;
  if(host)host.append(toggle,panel);
  else{toggle.remove();panel.remove()}
 }
 function usable(){
  return !!host&&!panel.hidden&&!document.hidden&&(host!==home||homeVisible());
 }
 function updateTime(){
  const now=performance.now()+offset;
  for(const {node,until,starting} of clocks){
   const seconds=Math.max(0,Math.ceil((until-now)/1000));
   const stamp=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
   node.textContent=starting?seconds+'초 후 시작':'남은 시간 '+stamp;
  }
 }
 function paint(rooms){
  list.textContent='';clocks=[];
  if(!rooms.length){summary.textContent='대기 중이거나 진행 중인 대전이 없습니다.';return}
  const waiting=rooms.filter(r=>r.state==='waiting').length;
  summary.textContent='진행 중 '+(rooms.length-waiting)+' · 매칭 대기 '+waiting;
  const serial={bingo:0,count:0},totals={bingo:0,count:0};
  for(const r of rooms)totals[r.mode]++;
  for(const r of rooms){
   const card=el('article','cm-game'),header=el('div','cm-header');
   const title=(r.mode==='bingo'?'빙고전':'마릿수전')+(totals[r.mode]>1?' '+(++serial[r.mode]):'');
   const stamp=el('span','cm-clock');
   card.dataset.state=r.state;
   header.append(el('strong','',title),el('b','',badges[r.state]),stamp);
   const starting=r.state==='starting';
   if(starting||r.state==='playing'){
    const until=starting?r.start:r.end;
    clocks.push({node:stamp,until,starting});
    deadline=Math.min(deadline,until-offset+150);
   }else stamp.textContent=r.players.length+' / 4명';
   const roster=el('ul','cm-seats');
   for(const p of r.players){
    const row=el('li'),name=el('span','',(p.mine?'나 · ':'')+p.name);
    row.dataset.state=p.state;
    if(p.mine)row.dataset.mine='yes';
    row.append(name,el('small','',badges[p.state]));
    roster.append(row);
   }
   card.append(header,roster);list.append(card);
  }
  updateTime();
 }
 async function load(){
  if(busy||!usable())return;
  const token=epoch;
  busy=refresh.disabled=true;
  if(!list.childElementCount)summary.textContent='대전 현황을 불러오는 중…';
  try{
   const data=await request({op:'matches'});
   if(token!==epoch||!usable())return;
   if(!Array.isArray(data?.rooms)||!Number.isFinite(data.now))throw Error();
   offset=data.now-performance.now();
   deadline=performance.now()+10000;
   paint(data.rooms);
  }catch(error){
   if(token!==epoch||!usable())return;
   clocks=[];list.textContent='';
   summary.textContent=error?.message||'대전 현황을 불러오지 못했습니다.';
   deadline=Infinity;
  }finally{
   if(token===epoch)busy=refresh.disabled=false;
  }
 }
 function tick(){
  if(!usable()){close();return}
  updateTime();
  if(performance.now()>=deadline)load();
 }
 toggle.onclick=()=>{
  if(!panel.hidden){close();return}
  panel.hidden=false;toggle.setAttribute('aria-expanded','true');
  timer=setInterval(tick,1000);load();
  toggle.scrollIntoView({block:'start'});
 };
 refresh.onclick=load;
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
 window.addEventListener('pagehide',close);
 place();
 return {place,close};
}
