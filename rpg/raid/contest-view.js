'use strict';
// The server decides starts, standings and results. Local score is only used
// for immediate feedback on the player's own tackle and bingo card.
function createContestView({join,create:createRoom,start,chat,leave,close,control,rankings,matches,fishImage,drawFishing,bindings={},tone=()=>{},vibrate=()=>{}}){
 const dlg=document.createElement('dialog');
 dlg.id='blackRaid';
 dlg.setAttribute('aria-labelledby','cvTitle');
 dlg.innerHTML=`
 <div class="cv-box">
  <div class="cv-bar">
   <h2 id="cvTitle"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h22v9c0 7-4 13-11 13S9 20 9 13ZM9 8H3c0 7 2 11 8 11m20-11h6c0 7-2 11-8 11M20 26v6m-9 4h18l-3-4H14Z"/><path d="m20 8 2 4 4 .5-3 3 .7 4-3.7-2-3.7 2 .7-4-3-3 4-.5Z" fill="currentColor" stroke="none"/></svg><span data-cv="title">바바컵</span></h2>
    <div class="cv-water-hud">
     <div class="cv-gauges">
      <div><span class="label">낚싯줄 장력 <b data-cv="pressure"></b></span><i class="meter"><i data-cv="tension"></i></i></div>
      <div><span class="label">랜딩 <b data-cv="progress"></b></span><i class="meter"><i data-cv="line"></i></i></div>
     </div>
     <div class="cv-target">
      <div class="cv-name"><span>대상어: <b data-cv="species"></b> <b data-cv="pair"></b></span>
       <div class="cv-shoal"><img data-cv="fish" alt="" decoding="async"><img data-cv="second" alt="" decoding="async" hidden></div>
      </div>
      <span>거리: <b data-cv="distance"></b></span>
      <div class="cv-vitals" data-cv="vitals"><span>물고기 체력 <b data-cv="energy"></b></span><span>내 체력 <b data-cv="health"></b></span></div>
      <span>상태: <b data-cv="state"></b></span>
      <span data-cv="soulStatus" role="status" title="내 체력 70% 이하에서 최대 2회 자동 시도 · 재사용 대기 0.25초 · 매회 성공 확률 50% · 성공 시 이번 파이팅의 MAX 확률 50% 고정" hidden></span>
     </div>
    </div>
   <button type="button" data-cv="rankOpen"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 17V9h5v8m0 0V3h6v14m0 0v-6h5v6M1 17h18"/></svg>랭킹</button>
   <time data-cv="clock" aria-label="남은 시간" hidden></time>
   <button type="button" data-cv="exit">닫기</button>
  </div>
  <div data-cv="status" role="status" hidden></div>
  <div class="cv-scroll" data-cv="scroll">
   <div data-cv="matches"></div>
   <section data-cv="menu">
    <div class="cv-intro"><small>4인 낚시 대전 · 24시간 · 전 레벨</small><h3>새 방 만들기</h3><p>참가할 방은 위의 대전 현황에서 찾으세요.</p></div>
    <div class="cv-modes">
     <button data-join="bingo" type="button">
      <svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="7" width="50" height="50" rx="5"/><path opacity=".6" d="M17 7v50M27 7v50M37 7v50M47 7v50M7 17h50M7 27h50M7 37h50M7 47h50"/><path stroke="#ffdb80" stroke-linecap="round" stroke-width="5" d="m12 12 40 40M12 32h40M32 12v40"/></svg>
      <span><small>5 × 5 · 최대 10분</small><strong>빙고전</strong><span>같은 25종을 각자 섞은 판에 직접 잡은 어종만 표시합니다. 가로·세로·대각선 3줄을 먼저 완성하세요.</span></span>
      <b>빙고전 방 만들기 <i aria-hidden="true">›</i></b>
     </button>
     <button data-join="count" type="button">
      <svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="32" cy="36" r="22"/><path d="M26 6h12m-6 0v7m18-2 5 5m-3-2-5 5M32 19v3m0 28v3m-17-17h3m28 0h3"/><path stroke="#ffdb80" stroke-width="4" d="m32 36 10-10m-12 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0"/></svg>
      <span><small>제한 시간 2분</small><strong>마릿수전</strong><span>2분 동안 가장 많이 낚으면 승리합니다. 놓쳐도 바로 다음 물고기가 찾아옵니다.</span></span>
      <b>마릿수전 방 만들기 <i aria-hidden="true">›</i></b>
     </button>
    </div>
    <div class="cv-policy"><strong>4명이 모여 방장이 시작할 때 각자 출조권 1장 사용</strong>
     <p>내 장비와 능력치 적용 · 일반 낚시와 같은 버튼 배치<br>상대 기록은 경기 종료 후 공개됩니다.</p>
     <p>일반부터 울트라까지 · 보물 없음<br>잡은 물고기의 상점 판매가를 코인으로 자동 정산합니다.</p>
     <p>경험치 · 1위 +3 · 2위 +2 · 3위 +1 · 4위 +0<br>기권하거나 한 번도 조작하지 않으면 보상이 없습니다.</p>
    </div>
   </section>
   <form data-cv="createForm" hidden autocomplete="off">
    <div class="cv-intro"><small data-cv="createMode"></small><h3>새 방 만들기</h3></div>
    <label>방 이름 <small>필수 · 1~24자</small>
     <input data-cv="roomTitle" placeholder="방 이름을 입력하세요" required maxlength="24" enterkeyhint="next">
    </label>
    <label>비밀번호 <small>선택 · 최대 16자</small>
     <input data-cv="roomPassword" placeholder="비워 두면 공개방이 됩니다" type="password" maxlength="16" autocomplete="new-password" enterkeyhint="done">
    </label>
    <p>4명이 모이면 방장이 경기를 시작할 수 있습니다.<br>시작할 때 1인당 출조권 1장을 사용합니다.</p>
    <button type="submit" data-cv="createSubmit">방 만들기</button>
   </form>
   <section data-cv="rankPanel" hidden>
    <div class="cv-rank-tabs" role="group" aria-label="랭킹 종목">
     <button type="button" data-ranking="bingo">빙고전<small>3줄 최단 시간</small></button>
     <button type="button" data-ranking="count">마릿수전<small>2분 최다 마릿수</small></button>
    </div>
    <section class="cv-prizes" aria-label="바바컵 종목별 월간 상금">
     <p><b data-cv="rankMonth"></b> · 종목별 상금 (코인)</p>
     <ol><li>1위 <b>100만</b></li><li>2위 <b>50만</b></li><li>3위 <b>30만</b></li><li>4위 <b>10만</b></li><li>5위 <b>5만</b></li></ol>
     <small>경기 정산일 기준 · 매월 1일 한국시간 0시 갱신</small>
    </section>
    <p data-cv="rankStatus" role="status"></p>
    <button type="button" data-cv="rankRetry" hidden>다시 시도</button>
    <div data-cv="rankBody" hidden>
     <div class="cv-personal" aria-live="polite"><span>이달 내 기록</span><b data-cv="myRank"></b><strong data-cv="myScore"></strong></div>
     <div class="cv-rank-caption"><h3>TOP 10</h3><span>회원별 최고 기록 · 동점은 선착순</span></div>
     <ol data-cv="rankList"></ol>
     <p data-cv="rankEmpty" class="cv-note" hidden></p>
    </div>
   </section>
   <section data-cv="lobby" hidden>
    <div class="cv-intro"><small data-cv="mode"></small><h3 data-cv="heading"></h3><p data-cv="detail"></p></div>
    <ol class="cv-roster" data-cv="roster"></ol>
    <section data-cv="waiting" hidden>
     <button type="button" data-cv="start">경기 시작</button>
     <div class="cv-chat">
      <h3>대기방 채팅</h3>
      <ol data-cv="chatLog" role="log" aria-label="대기방 채팅" tabindex="0"></ol>
      <form data-cv="chatForm" autocomplete="off">
       <input data-cv="chatInput" type="text" placeholder="메시지 입력 (최대 120자)" maxlength="120" aria-label="채팅 메시지" enterkeyhint="send" required>
       <button data-cv="chatSend" type="submit">전송</button>
      </form>
     </div>
     <p class="cv-note">방장이 나가면 다음 참가자가 방장을 맡습니다.<br>연결이 60초간 끊기면 자리가 비워집니다.</p>
    </section>
    <p data-cv="tip" class="cv-note"></p>
    <div class="cv-bottom">
     <button data-cv="back" type="button">종목 선택</button>
     <button data-cv="again" type="button" hidden>다시 참가</button>
    </div>
   </section>
  </div>
  <div data-cv="play" hidden>
   <ol data-cv="rivals" aria-label="참가자와 내 기록"></ol>
   <div data-cv="water">
    <canvas data-cv="canvas" aria-label="1인칭 낚시 화면"></canvas>
    <strong data-cv="haul" hidden></strong>
    <button type="button" data-cv="bingoToggle" aria-expanded="false" aria-controls="cvBingoCard" hidden>
     <span data-cv="bingoLabel">빙고판 보기</span><strong data-cv="lines">0 / 3줄</strong>
    </button>
    <div class="cv-cues"><strong data-cv="signal" role="status"></strong>
     <div data-cv="heartbeat" role="status" hidden></div><span data-cv="effect"></span></div>
    <div data-cv="card" id="cvBingoCard" hidden>
     <div class="cv-caption"><strong>내 빙고판</strong><small><i></i>입질 <i></i>획득 <i></i>완성</small></div>
     <div data-cv="board" aria-label="내 빙고판"></div>
    </div>
   </div>
   <div class="cv-hint">릴 감기: 누르고 있기 · 드랙 풀기: 누르고 있기</div>
   <div class="cv-deck cv-buttons">
    <button type="button" data-key="soul" aria-keyshortcuts="1" hidden><i aria-hidden="true"></i><span>영혼 흡수<small data-cv="attempts"></small></span></button>
    <button type="button" data-key="power"><i data-cv="charge"></i>⚡ 파워후킹 <small data-cv="power"></small></button>
    <button type="button" data-key="drag">드랙 풀기</button>
    <button type="button" data-key="reel">릴 감기</button>
   </div>
   <div data-cv="cover" hidden role="status"><span data-cv="coverText"></span><b data-cv="numeral"></b></div>
  </div>
 </div>`;
 document.body.append(dlg);
 const parts=attr=>Object.fromEntries([...dlg.querySelectorAll('[data-'+attr+']')].map(el=>[el.dataset[attr],el]));
 const ui=parts('cv'),buttons=parts('key'),modes=parts('join'),tabs=parts('ranking'),held=new Map();
 const text=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 const set=(el,key,value)=>{if(el.dataset[key]!==value)el.dataset[key]=value};
 const label=mode=>mode==='bingo'?'빙고전':'마릿수전';
 const name=f=>typeof fishDisplayName==='function'?fishDisplayName(f):f;
 const clock=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 const bingoTime=ticks=>clock(Math.floor(ticks/20))+'.'+String(ticks%20*5).padStart(2,'0');
 const create=(tag,cls)=>{const el=document.createElement(tag);if(cls)el.className=cls;return el};
 const slots=Array.from({length:4},(_,seat)=>{
  const row=create('li'),rank=create('b'),person=create('span'),stat=create('strong'),reward=create('small');
  row.append(rank,person,stat,reward);ui.roster.append(row);
  const tile=create('li'),who=create('span'),score=create('strong');
  tile.append(who,score);ui.rivals.append(tile);
  return {row,rank,person,stat,reward,tile,who,score,seat};
 });
 const cells=Array.from({length:25},()=>{
  const cell=create('span'),caption=create('b'),picture=create('img');
  picture.alt='';picture.decoding='async';picture.onerror=()=>{picture.hidden=true};
  cell.append(picture,caption);ui.board.append(cell);
  return {cell,caption,picture};
 });
 let room=null,phase='menu',interactive=false,pending=false,confirming=false;
 let rankRequest=0,records=null,category='bingo',rankTimer,rankMonth;
 let creation='',chatRoom=null;
 const history=new Map();
 let boardKey='',markKey='',playerKey='',lastTick=-1,lastFlash='',lastStage='',lastHeartbeat=null,localScore=null;
 function status(message){
  text(ui.status,message||'');
  ui.status.hidden=!message;
 }
 let touchOwner=null,nextTouch=null;
 const keyboardHolds=new Map();
 let activeKey=null;
 function release(id,lifted=false){
  if(nextTouch?.id===id)nextTouch=null;
  const key=held.get(id);
  if(!key)return;
  held.delete(id);
  if(![...held.values()].includes(key)){
   buttons[key].classList.remove('cv-held');
   control(key,false,lifted&&touchOwner?.id!==id);
  }
  // control() can reset both touches on a clock gap or at the end of a match.
  if(touchOwner?.id===id){
   const next=nextTouch;
   touchOwner=nextTouch=null;
   if(lifted&&next)press(next.id,next.key,next);
  }
 }
 function releaseAll(){
  keyboardHolds.clear();activeKey=null;
  for(const id of [...held.keys()])release(id);
 }
 // Called by the simulation on clock gaps and shutdown. Never feed a
 // synthetic up event back through control() while it is advancing.
 function resetHeld(){
  touchOwner=nextTouch=null;
  keyboardHolds.clear();activeKey=null;
  held.clear();
  for(const button of Object.values(buttons))button.classList.remove('cv-held');
 }
 function showBoard(open){
  ui.card.hidden=!open;
  set(dlg,'board',String(open));
  ui.bingoToggle.setAttribute('aria-expanded',String(open));
  text(ui.bingoLabel,open?'빙고판 닫기':'빙고판 보기');
 }
 ui.bingoToggle.onclick=()=>{
  if(interactive&&room?.mode==='bingo'&&!confirming)showBoard(ui.card.hidden);
 };
 function showRecords(mode){
  category=mode;
  for(const [key,tab] of Object.entries(tabs))tab.setAttribute('aria-pressed',String(mode===key));
  if(!records)return;
  const {top,mine}=records[mode],bingo=mode==='bingo';
  const score=p=>bingo?bingoTime(p.ticks):p.count+'마리';
  text(ui.myRank,mine?mine.rank+'위':'');
  text(ui.myScore,mine?score(mine):'기록 없음');
  ui.rankList.setAttribute('aria-label',label(mode)+' 상위 10명');
  ui.rankList.textContent='';
  for(const player of top.slice(0,10)){
   const row=create('li'),place=create('b'),person=create('span'),result=create('strong');
   const me=mine?.rank===player.rank;
   text(place,player.rank+'위');text(person,(me?'나 · ':'')+player.name);text(result,score(player));
   person.title=player.name;
   if(me)row.dataset.type='me';
   row.append(place,person,result);ui.rankList.append(row);
  }
  ui.rankEmpty.hidden=!!top.length;ui.rankList.hidden=!top.length;
  text(ui.rankEmpty,bingo?'아직 빙고 3줄을 완성한 참가자가 없습니다.':'아직 마릿수전 기록이 없습니다.');
  text(ui.rankStatus,'');ui.rankBody.hidden=false;
 }
 // A rankings panel can stay open when the Korean calendar rolls over.
 // Bound long delays to the range supported by browser timers.
 function watchMonth(){
  window.clearTimeout?.(rankTimer);
  if(ui.rankPanel.hidden||!dlg.open)return;
  const now=new Date(Date.now()+9*3600000),month=now.getUTCMonth();
  if(now.getUTCFullYear()*12+month!==rankMonth)return loadRecords();
  const wait=Date.UTC(now.getUTCFullYear(),month+1,1)-now.getTime();
  rankTimer=window.setTimeout?.(watchMonth,Math.min(wait+250,2147483000));
 }
 async function loadRecords(){
  const id=++rankRequest;
  const now=new Date(Date.now()+9*3600000);
  rankMonth=now.getUTCFullYear()*12+now.getUTCMonth();
  text(ui.rankMonth,now.getUTCFullYear()+'년 '+(now.getUTCMonth()+1)+'월');
  watchMonth();
  records=null;ui.rankBody.hidden=true;ui.rankRetry.hidden=true;
  text(ui.rankStatus,'랭킹을 불러오고 있습니다.');
  try{
   const response=await rankings();
   if(id!==rankRequest)return;
   if(!Array.isArray(response?.bingo?.top)||!Array.isArray(response?.count?.top))throw Error();
   records=response;
   showRecords(category);
  }catch{
   if(id!==rankRequest)return;
   records=null;ui.rankRetry.hidden=false;
   text(ui.rankStatus,'랭킹을 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.');
  }
 }
 ui.rankOpen.onclick=()=>{
  if(pending||!['menu','done'].includes(phase))return;
  matches?.place(null);
  ui.menu.hidden=ui.lobby.hidden=ui.rankOpen.hidden=true;
  ui.rankPanel.hidden=false;ui.scroll.scrollTop=0;
  text(ui.title,'바바컵 월간 랭킹');text(ui.exit,'돌아가기');
  category=room?.mode||'bingo';
  showRecords(category);tabs[category].focus();
  loadRecords();
 };
 ui.rankRetry.onclick=loadRecords;
 for(const [mode,tab] of Object.entries(tabs))tab.onclick=()=>showRecords(mode);
 function press(id,key,touch=null){
  if(!interactive||confirming||held.has(id)||buttons[key].hidden)return;
  // The last painted cooldown can trail the input clock by a frame.
  // Keyboard presses are checked against live readiness by control().
  if(buttons[key].disabled&&(typeof id==='number'||id==='activate'))return;
  if(touch&&touchOwner!==null){
   // Only a still-held second finger can take over on a normal lift.
   const active=touchOwner.key;
   if(!nextTouch&&key!==active&&active!=='soul'&&key!=='soul')nextTouch=touch;
   return;
  }
  const same=[...held.values()].includes(key);
  // First catch up the clock. A gap can release the previous gesture.
  if(!same&&control(key,true)===false)return;
  held.set(id,key);
  if(touch)touchOwner=touch;
  buttons[key].classList.add('cv-held');
  return true;
 }
 function switchScreen(next){
  if(dlg.open&&phase===next&&next==='menu'&&(!ui.rankPanel.hidden||creation))return;
  creation='';ui.createForm.hidden=true;ui.roomTitle.value=ui.roomPassword.value='';
  if(next!=='waiting'){chatRoom=null;history.clear();ui.chatLog.textContent=ui.chatInput.value=''}
  matches?.place(dlg.open&&(next==='menu'||next==='waiting')?ui.matches:null,next==='menu'?enterRoom:undefined);
  rankRequest++;records=null;ui.rankPanel.hidden=true;
  window.clearTimeout?.(rankTimer);
  ui.rankOpen.hidden=next!=='menu'&&next!=='done';
  if(phase!==next){
   interactive=false;releaseAll();
   showBoard(false);
   playerKey='';lastStage='';lastFlash='';lastTick=-1;localScore=null;markKey='';boardKey='';
   phase=next;ui.scroll.scrollTop=0;
  }
  set(dlg,'screen',next);
  const playing=next==='playing';
  if(playing){
   for(const key of ['power','drag','reel']){
    const code=bindings[key];
    if(!code)continue;
    const shortcut=code.replace(/^Key/,'');
    buttons[key].setAttribute('aria-keyshortcuts',shortcut);
    set(buttons[key],'shortcut',({ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'})[code]||shortcut);
   }
  }
  ui.play.hidden=!playing;ui.scroll.hidden=playing;
  ui.menu.hidden=next!=='menu';ui.lobby.hidden=playing||next==='menu';
  ui.clock.hidden=!playing;ui.waiting.hidden=next!=='waiting';
  ui.exit.disabled=false;
  text(ui.exit,playing?'기권':next==='waiting'?'방 나가기':'닫기');
  text(ui.title,next==='menu'?'바바컵':(playing?'바바컵 · ':'')+label(room.mode));
 }
 function choose(){room=null;status('');switchScreen('menu')}
 function open(){if(!dlg.open){choose();dlg.showModal();matches?.place(ui.matches,enterRoom)}}
 function hide(){interactive=false;releaseAll();if(dlg.open)dlg.close();choose()}
 function updateStart(){
  const host=phase==='waiting'&&room?.hostSeat!=null&&room.hostSeat===room.seat;
  ui.start.hidden=!host;
  ui.start.disabled=!host||pending||room.players.filter(Boolean).length!==4;
 }
 async function run(action,propagate=false){
  if(pending)return;
  pending=true;status('');
  const locked=[...Object.values(modes),ui.again,ui.back,ui.rankOpen,ui.createSubmit,ui.chatSend];
  for(const b of locked)b.disabled=true;
  updateStart();
  try{await action()}catch(e){
   if(propagate)throw e;
   status(e.message||'연결을 확인한 뒤 다시 시도해 주세요.');
  }finally{
   pending=false;for(const b of locked)b.disabled=false;
   updateStart();
  }
 }
 function enterRoom(data){
  if(phase==='menu'&&!creation&&!pending)return run(()=>join(data),true);
 }
 function newRoom(mode){
  if(pending||phase!=='menu')return;
  creation=mode;status('');matches?.place(null);
  ui.menu.hidden=ui.rankOpen.hidden=true;
  ui.createForm.hidden=false;ui.scroll.scrollTop=0;
  text(ui.createMode,label(mode)+' · 4인 대전');text(ui.exit,'돌아가기');
  ui.roomTitle.focus();
 }
 const clean=value=>value.normalize('NFC').trim();
 ui.createForm.onsubmit=e=>{
  e.preventDefault();
  if(!creation||pending||phase!=='menu')return;
  const mode=creation,title=clean(ui.roomTitle.value),password=clean(ui.roomPassword.value);
  if(!title||[...title].length>24){
   status('방 이름을 1~24자로 입력하세요.');ui.roomTitle.focus();return;
  }
  if([...password].length>16){
   status('비밀번호는 최대 16자입니다.');ui.roomPassword.focus();return;
  }
  return run(()=>createRoom({mode,title,password}));
 };
 ui.start.onclick=()=>{
  if(phase==='waiting'&&!ui.start.disabled&&!ui.start.hidden)return run(start);
 };
 ui.chatForm.onsubmit=e=>{
  e.preventDefault();
  if(phase!=='waiting'||pending)return;
  const id=room.id,raw=ui.chatInput.value,message=clean(raw);
  if(!message||[...message].length>120){
   status('메시지를 1~120자로 입력하세요.');ui.chatInput.focus();return;
  }
  return run(async()=>{
   await chat(message);
   if(room?.id===id&&phase==='waiting'&&ui.chatInput.value===raw)ui.chatInput.value='';
  });
 };
 async function exit(){
  if(confirming||pending||ui.exit.disabled)return;
  if(creation){
   const mode=creation;creation='';choose();modes[mode].focus();return;
  }
  if(!ui.rankPanel.hidden){
   ui.rankPanel.hidden=true;switchScreen(phase);ui.scroll.scrollTop=0;ui.rankOpen.focus();return;
  }
  if(phase==='playing'){
   const id=room.id;confirming=true;releaseAll();
   let accepted;
   try{accepted=await BabaDialog.confirm('경기를 기권할까요?','기권하면 출조권이 반환되지 않고 코인과 경험치도 받을 수 없습니다. 이 경기에 다시 참가할 수 없습니다.','기권하기')}
   finally{confirming=false}
   if(accepted&&phase==='playing'&&id===room?.id&&!ui.exit.disabled)run(leave);
  }else if(phase==='waiting')return run(leave);
  else close();
 }
 ui.exit.onclick=exit;
 for(const key of Object.keys(modes))modes[key].onclick=()=>newRoom(key);
 ui.back.onclick=()=>run(leave);
 ui.again.onclick=()=>run(async()=>{
  await leave();
  if(phase==='menu')matches?.open();
 });
 dlg.addEventListener('cancel',e=>{
  e.preventDefault();
  if(!ui.card.hidden){showBoard(false);ui.bingoToggle.focus();return}
  exit();
 });
 // An interrupted WebView gesture can omit the button's up event.
 // Listen above the buttons even if the platform rejects pointer capture.
 window.addEventListener('pointerup',e=>release(e.pointerId,true),true);
 window.addEventListener('pointercancel',e=>release(e.pointerId),true);
 window.addEventListener('pointermove',e=>{if(e.buttons===0&&e.pointerType!=='touch')release(e.pointerId)},true);
 // Some WebViews omit pointerup. Touch identifiers are independent of
 // pointer IDs, so pair each touch with its original button or label.
 window.addEventListener('touchstart',e=>{
  if(!touchOwner)return;
  for(const t of e.changedTouches)for(const contact of [touchOwner,nextTouch]){
   if(!contact||contact.identifier!=null)continue;
   const button=buttons[contact.key];
   if(button===t.target||button.contains?.(t.target))contact.identifier=t.identifier;
  }
 },{capture:true,passive:true});
 function endTouches(e){
  if(!touchOwner)return;
  if(!e.touches.length){release(touchOwner.id);return}
  const alive=contact=>Array.from(e.touches).some(t=>t.identifier===contact.identifier);
  if(nextTouch&&!alive(nextTouch))nextTouch=null;
  if(touchOwner.identifier!=null&&!alive(touchOwner))release(touchOwner.id,e.type==='touchend');
 }
 for(const type of ['touchend','touchcancel'])window.addEventListener(type,endTouches,{capture:true,passive:true});
 for(const [key,b] of Object.entries(buttons)){
  b.onpointerdown=e=>{
   if(e.button!==0||b.hidden)return;
   e.preventDefault();
   // A fresh primary touch cannot coexist with an earlier touch.
   if(e.pointerType==='touch'&&e.isPrimary){
    for(const id of [...held.keys()])if(typeof id==='number')release(id);
   }else release(e.pointerId);
   try{b.setPointerCapture(e.pointerId)}catch{}
   press(e.pointerId,key,e.pointerType==='touch'?{id:e.pointerId,key}:null);
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
   if(held.get(e.pointerId)===key||nextTouch?.id===e.pointerId&&nextTouch.key===key)
    release(e.pointerId,e.type==='pointerup');
  };
  b.oncontextmenu=e=>e.preventDefault();
  b.onclick=e=>{if(e.detail===0){press('activate',key);release('activate')}};
 }
 dlg.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!ui.card.hidden){
   e.preventDefault();e.stopPropagation();showBoard(false);ui.bingoToggle.focus();return;
  }
  if(!interactive||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
  const key=e.code==='Digit1'?'soul':['reel','drag','power'].find(k=>e.code===bindings[k]);
  if(!key)return;
  e.preventDefault();e.stopPropagation();
  // Keep the current hold when a skill is unavailable. A successful press
  // takes over immediately, even if the previous key has not been lifted.
  if(e.repeat||keyboardHolds.has(e.code)||!press(e.code,key))return;
  if(activeKey!==null)release(activeKey);
  if(!held.has(e.code))return;
  activeKey=e.code;
  if(key==='reel'||key==='drag')keyboardHolds.set(e.code,key);
 });
 dlg.addEventListener('keyup',e=>{
  keyboardHolds.delete(e.code);
  if(activeKey!==e.code)return;
  activeKey=null;
  release(e.code,keyboardHolds.size===0);
  const previous=[...keyboardHolds].at(-1);
  if(previous&&press(...previous))activeKey=previous[0];
 });
 window.addEventListener('blur',releaseAll);
 window.addEventListener('pagehide',releaseAll);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)releaseAll();
  else if(!ui.rankPanel.hidden)watchMonth();
 });
 function image(el,species){
  if(el.dataset.species===species)return;
  const url=species?fishImage(species):'';
  el.dataset.species=species;
  el.hidden=!url;
  if(url)el.src=url;else el.removeAttribute('src');
 }
 function paintBoard(board,marked,fish){
  const key=board.join('|');
  if(key!==boardKey){
   boardKey=key;markKey='';
   cells.forEach(({caption,picture,cell},i)=>{
    const species=board[i],title=name(species);
    image(picture,species);
    const cut=title.length>5?Math.ceil(title.length/2):0;
    caption.textContent=cut?title.slice(0,cut)+'\n'+title.slice(cut):title;
    cell.title=title;
   });
  }
  const target=fish?.name||'',second=fish?.secondFish?.name||'';
  const marks=target+'|'+second+'|'+marked.join('|');
  if(marks===markKey)return;
  markKey=marks;
  const hits=new Set(marked),complete=new Set(ContestEngine.lineCells(board,marked).flat());
  cells.forEach(({cell},i)=>{
   const item=board[i],focus=item===target||item===second;
   const state=complete.has(i)?'line':hits.has(item)?'hit':'empty';
   set(cell,'mark',state);cell.toggleAttribute('data-target',focus);
   cell.setAttribute('aria-label',cell.title+(state==='line'?' 완성':state==='hit'?' 획득':'')+(focus?' 입질':''));
  });
 }
 function updateChat(r){
  const log=ui.chatLog,messages=r.messages||[];
  if(chatRoom!==r.id){
   chatRoom=r.id;history.clear();log.textContent='';ui.chatInput.value='';
  }
  const follow=log.scrollHeight-log.clientHeight-log.scrollTop<24;
  const ids=new Set(messages.map(m=>m.id));
  for(const [id,item] of history){
   if(!ids.has(id)){item.remove();history.delete(id)}
  }
  let added=false;
  for(const m of messages){
   if(history.has(m.id))continue;
   const item=create('li'),author=create('b'),body=create('span');
   if(m.mine)item.dataset.mine='yes';
   text(author,m.mine?'나':m.name);text(body,m.text);
   item.append(author,body);log.append(item);history.set(m.id,item);added=true;
  }
  if(added&&follow)log.scrollTop=log.scrollHeight;
 }
 function players(r,local,settling=false){
  const bingo=r.mode==='bingo',finished=phase==='done',waiting=phase==='waiting';
  // Before verification, only names and seats belong in the UI. This also
  // keeps the hidden roster and tooltips free of other players' records.
  const people=r.players.filter(Boolean).map(p=>finished?p:{seat:p.seat,name:p.name});
  if(waiting)updateChat(r);
  const key=JSON.stringify([r.id,r.seat,r.hostSeat,phase,settling,local?.count,local?.lines,people]);
  if(playerKey===key)return;
  playerKey=key;
  const sorted=finished?people.slice().sort((a,b)=>(a.rank||99)-(b.rank||99)||a.seat-b.seat):people;
  slots.forEach(({seat,row,rank,person,stat,reward,tile,who,score})=>{
   const p=finished?sorted[seat]:people.find(player=>player.seat===seat);
   const me=p&&p.seat===r.seat;
   const unit=finished?p:me?local:null;
   const short=!p?'대기 중':p.forfeit?'기권':!unit?(settling?'집계 중':'경기 중'):bingo?(unit.lines||0)+'줄':(unit.count||0)+'마리';
   row.hidden=finished&&!p;
   set(row,'type',!p?'open':p.forfeit?'out':me?'me':'rival');
   text(rank,finished?(p?.forfeit?'–':p?.rank?p.rank+'위':'–'):String(seat+1).padStart(2,'0'));
   text(person,p?(me?'나 · ':'')+p.name:'참가자 대기 중');
   text(stat,waiting?(p?p.seat===r.hostSeat?'방장':'참가':'…'):finished&&bingo&&p&&!p.forfeit?short+' · '+(p.count||0)+'마리':short);
   reward.hidden=!finished||!p||!!p.forfeit;
   text(reward,reward.hidden?'':Number(p.coins??0).toLocaleString('ko-KR')+'코인 · 경험치 +'+(p.xp??0));
   set(tile,'type',row.dataset.type);
   text(who,p?(me?'나':p.name):'–');text(score,short);
   tile.title=p?((p.rank?p.rank+'위 · ':'')+p.name+' · '+short):'';
  });
  if(waiting){
   const host=r.seat===r.hostSeat;
   text(ui.mode,label(r.mode)+' · '+people.length+' / 4명');
   text(ui.heading,(r.locked?'🔒 ':'')+(r.title||'바바컵 대기방'));
   text(ui.detail,people.length<4?'4명이 모이면 방장이 시작할 수 있습니다.':
    host?'참가자가 모두 모였습니다. 경기를 시작하세요.':'방장이 경기를 시작하기를 기다리고 있습니다.');
   updateStart();
   text(ui.tip,(bingo?'서버가 3줄 완성을 확인하면 경기가 끝납니다.':'동점이면 먼저 기록한 사람이 앞섭니다.')+' 경기 시작 시 출조권 1장을 사용하며 기권해도 돌려받을 수 없습니다.');
   ui.back.hidden=ui.again.hidden=true;ui.tip.hidden=false;
  }
  if(finished){
   const me=people.find(p=>p.seat===r.seat),tie=me?.rank&&people.some(p=>p!==me&&!p.forfeit&&p.rank===me.rank);
   text(ui.mode,label(r.mode)+' · 최종 결과');
   text(ui.heading,me?.forfeit?'기권했습니다':!me?.rank?'경기 종료':(tie?'공동 ':'')+me.rank+'위'+(me.winner?' · 승리!':''));
   const time=bingo&&me?.rank&&me.lines>=3&&Number.isInteger(me.completedAt)&&me.completedAt>0?' · '+bingoTime(me.completedAt):'';
   text(ui.detail,me&&!me.forfeit?'내 기록  '+(bingo?(me.lines||0)+'줄 · ':'')+(me.count||0)+'마리'+time:'경기가 종료되었습니다.');
   text(ui.back,'종목 선택');ui.back.hidden=ui.again.hidden=false;
   ui.tip.hidden=people.some(p=>p.winner);
   if(!ui.tip.hidden)text(ui.tip,'승리 조건을 달성한 참가자가 없습니다.');
  }
 }
 const signals={reel:'릴을 감아 거리를 줄이세요',rush:'⚠ 돌진! 드랙 풀기',warning:'돌진 전조 · 드랙 준비',critical:'자동 회수 중',next:'다음 입질 대기 중',stun:'물고기 기절 중 · 릴을 감으세요',end:'집계 중'};
 const states={reel:'파이팅',rush:'돌진',warning:'돌진 전조',critical:'자동 회수',next:'입질 대기',stun:'기절',end:'집계 중'};
 const effects={caught:['랜딩 성공','land'],lost:['놓쳤습니다','snap'],snap:['로드 한도 초과','snap'],critical:['즉사!','max'],criticalCatch:['즉사! · 회수 완료','max'],max:['MAX!','max'],doubleMax:['더블 MAX!','max'],moonMax:['MAX! 돌진 봉쇄','max'],power:['파워후킹!','power'],soul:['영혼 흡수 성공','power'],soulMiss:['영혼 흡수 실패','miss'],hookMiss:['파워후킹 미스','miss'],reelMiss:['릴링 미스','reelMiss'],heal:['체력 회복','hook'],electric:['전동릴 · 장력 0%','hook'],rewind:['세리의 시간 역행 · 장력 30%','hook'],stun:['기절!','hook']};
 function meter(el,value){el.style.transform='scaleX('+Math.min(1,Math.max(0,value))+')'}
 function fight(g){
  const stage=ContestEngine.stage(g),f=g.fish,flash=g.flash,cooldown=g.config.cooldown;
  const autoSoul=g.config.rules>=18;
  if(lastStage!==stage){
   lastStage=stage;
   set(dlg,'stage',stage);text(ui.signal,signals[stage]||'');
   if(stage==='warning'&&interactive){tone('warning');vibrate(65)}
  }
  const beat=g.kit?.heartbeat;
  ui.heartbeat.hidden=!beat?.turns||!interactive||g.wait>0||stage==='critical';
  if(!ui.heartbeat.hidden){
   text(ui.heartbeat,'HEART BEAT! · '+beat.turns+'회');
   if(lastHeartbeat!==beat){
    lastHeartbeat=beat;
    if(g.t-beat.armedAt<5){tone('heartbeat');vibrate([55,70,85])}
   }
  }
  const id=flash?flash.at+':'+flash.key:'';
  if(id&&id!==lastFlash){
   const alreadyHeard=flash.key==='criticalCatch'&&lastFlash.startsWith('critical:');
   lastFlash=id;
   const [label,cue]=effects[flash.key]||['',''];
   const message=autoSoul&&flash.key==='soul'?'영혼 흡수 성공 · MAX 50%':
    autoSoul&&flash.key==='soulMiss'&&g.soul.boost?'2차 실패 · MAX 50% 유지':label;
   text(ui.effect,flash.key==='caught'&&f.doubleHit?'쌍걸이 +2':message);
   if(!alreadyHeard&&cue&&interactive&&g.t-flash.at<5){tone(cue);if(cue==='land'||cue==='max')vibrate(45)}
  }
  ui.effect.hidden=!flash||g.t-flash.at>15||!ui.effect.textContent;
  image(ui.fish,f.name);image(ui.second,f.secondFish?.name||'');
  const grade=f.ultra?'울트라':f.mega?'메가':f.champion?'챔피언':'';
  text(ui.species,(grade?grade+' · ':'')+name(f.name));
  text(ui.pair,f.secondFish?'+ '+name(f.secondFish.name):'');
  const progress=Math.max(0,Math.min(1,1-g.distance/g.initial));
  text(ui.distance,Math.max(0,g.distance).toFixed(1)+'m');
  text(ui.pressure,Math.round(g.tension)+'%');
  text(ui.progress,Math.round(100*progress)+'%');
  meter(ui.line,progress);meter(ui.tension,g.tension/100);
  text(ui.state,!g.wait&&stage!=='critical'&&g.t<g.rewindUntil?'시간 역행 · 물고기 정지 '+Math.ceil((g.rewindUntil-g.t)/g.config.rate)+'초':stage==='reel'&&g.energy===0?'물고기 지침':states[stage]||'파이팅');
  ui.vitals.hidden=!g.maxHealth;
  if(g.maxHealth){
   text(ui.health,Math.ceil(g.health)+'/'+g.maxHealth+' · '+Math.ceil(100*g.health/g.maxHealth)+'%'+(g.health<=g.maxHealth*.5?' · 지침':'')+(g.kit?.maxReady?' · 다음 MAX':''));
   text(ui.energy,Math.ceil(g.energy)+'%');
  }
  const ready=g.charge>=cooldown&&!g.wait&&stage!=='critical';
  if(!ready&&nextTouch?.key==='power')nextTouch=null;
  meter(ui.charge,g.charge/cooldown);
  text(ui.power,ready?'사용 가능':g.wait||stage==='critical'?'대기':Math.floor(100*g.charge/cooldown)+'%');
  set(buttons.power,'ready',String(ready));buttons.power.disabled=!ready;
  buttons.soul.hidden=!g.soul||autoSoul;
  buttons.soul.disabled=buttons.soul.hidden||!ContestEngine.soulReady(g);
  ui.soulStatus.hidden=!g.soul||!autoSoul;
  if(!ui.soulStatus.hidden){
   const s=g.soul,proc=g.t<s.until;
   const note=proc?s.results.map(ok=>ok?'성공':'실패').join(' → '):
    s.attempts===2?'내 체력 70% 이하':s.attempts?'1회 남음':s.boost?'':'종료';
   set(ui.soulStatus,'result',s.boost?'boost':proc?'miss':'');
   text(ui.soulStatus,['자동 흡수',note,s.boost?'MAX 50%':''].filter(Boolean).join(' · '));
  }else if(!buttons.soul.hidden){
   buttons.soul.toggleAttribute('data-boost',!!g.soul.boost);
   text(ui.attempts,(g.soul.boost?'MAX 강화 · ':'')+g.soul.attempts+'/2');
  }
 }
 function render(next,g,now){
  const changed=room?.id!==next.id||phase!==next.state;
  room=next;
  if(changed){
   switchScreen(next.state);
   set(dlg,'mode',next.mode);
   ui.haul.hidden=next.mode==='bingo';ui.bingoToggle.hidden=!ui.haul.hidden;
   showBoard(false);
  }
  if(phase!=='playing'){players(next,null);return}
  const seconds=Math.max(0,Math.ceil((next.end-Math.max(next.start,now))/1000));
  const countdown=Math.max(0,Math.ceil((next.start-now)/1000));
  const done=next.submitted===true||now>=next.end||g?.t>=next.config?.ticks;
  const before=interactive;
  const verifying=next.mode==='bingo'&&g?.completedAt!=null;
  const settling=done||verifying;
  interactive=!!g&&!countdown&&!settling;
  ui.bingoToggle.disabled=!interactive;
  if(!interactive&&!ui.card.hidden)showBoard(false);
  ui.exit.disabled=settling;
  text(ui.exit,settling?'집계 중':'기권');
  if(before&&!interactive)releaseAll();
  text(ui.clock,settling?'00:00':clock(seconds));set(ui.clock,'tone',!settling&&seconds<=10?'hot':'normal');
  const board=next.config?.board||[];
  if(g&&(changed||lastTick!==g.t)){
   lastTick=g.t;
   localScore=ContestEngine.score(g);
   fight(g);
   if(next.mode==='bingo'){
    text(ui.lines,localScore.lines+' / 3줄');
    if(board.length===25)paintBoard(board,localScore.marked,g.wait?null:g.fish);
   }else text(ui.haul,localScore.count+'마리');
  }else if(!g&&board.length===25)paintBoard(board,[],null);
  players(next,localScore,settling);
  if(g&&drawFishing)drawFishing(ui.canvas,g);
  ui.cover.hidden=interactive;
  if(!ui.cover.hidden){
   text(ui.coverText,settling?'서버에서 경기 결과를 확인하고 있습니다.':countdown?'잠시 후 시작합니다':'경기 준비 중');
   text(ui.numeral,verifying?'빙고!':!settling&&countdown?String(countdown):'');
  }
 }
 return {open,choose,render,status,hide,resetHeld};
}
