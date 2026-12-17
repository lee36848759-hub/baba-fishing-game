// Fight snapshots are pushed. Lobby HTTP is deliberately unavailable to this transport.
function createRaidLink({session,endpoint,onState,onLost,onEnded,onStop}){
 const now=()=>performance.now();
 const cycle=g=>Math.floor((g.t-g.go)/60);
 let room='',serial=0,socket=null,game=null,pending=null,act='hold';
 let watchdog=0,retryTimer=0,heartbeat=0,failures=0,started=0;
 function reset(){
  serial++;
  clearTimeout(watchdog);clearTimeout(retryTimer);clearTimeout(heartbeat);
  heartbeat=0;
  const old=socket;socket=null;game=null;pending=null;act='hold';
  if(old){
   old.onopen=old.onmessage=old.onclose=old.onerror=null;
   old.close();
  }
 }
 function stop(){room='';reset()}
 function halt(message){stop();onStop(message)}
 function lost(){
  reset();
  if(!room)return;
  onLost();
  // Jitter retries so a simultaneous disconnect doesn't cause another spike.
  const backoff=Math.min(4800,350*2**Math.min(4,failures++));
  retryTimer=setTimeout(connect,Math.round(backoff*(.75+.5*Math.random())));
 }
 function watch(ms){clearTimeout(watchdog);watchdog=setTimeout(lost,ms)}
 function live(){return game?.phase==='fight'&&socket?.readyState===1}
 function sendInput(){
  clearTimeout(heartbeat);heartbeat=0;
  if(!live()||game.party[game.me].down)return;
  if(pending&&now()-pending.at>1700)pending=null;
  const data={op:'input',act,hook:pending?.id||null};
  if(pending){data.cycle=pending.cycle;data.stage=pending.stage}
  try{
   if(socket.bufferedAmount>8192){lost();return}
   socket.send(JSON.stringify(data));
  }catch{lost();return}
  heartbeat=setTimeout(sendInput,800);
 }
 function action(next){
  if(next===act||!live()||game.party[game.me].down)return;
  act=next;sendInput();
 }
 function hook(){
  if(!live()||pending||game.t<game.go)return false;
  const me=game.party[game.me];
  if(me.down||me.cycle>=cycle(game))return false;
  pending={id:crypto.randomUUID(),cycle:cycle(game),stage:game.stage,at:now()};
  sendInput();return true;
 }
 function snapshot(next){
  if(next?.type==='wait')return;
  if(next?.type==='ended'){stop();onEnded();return}
  if(next?.type==='closed'){halt('레이드는 현재 점검 중입니다.');return}
  if(next?.id!==room||!['fight','win','loss'].includes(next.phase)||!next.party?.[next.me])return;
  const first=!game,changed=game&&(game.epoch!==next.epoch||game.stage!==next.stage);
  if(game&&game.epoch===next.epoch&&(next.stage<game.stage||next.t<game.t))return;
  if(next.phase!=='fight'){stop();onState(next);return}
  game=next;
  if(first)started=now();
  else if(now()-started>2500)failures=0;
  watch(3000);
  const me=game.party[game.me];
  if(pending&&(changed||me.down||game.ack===pending.id||me.cycle>=pending.cycle||cycle(game)!==pending.cycle))pending=null;
  if(me.down||changed){clearTimeout(heartbeat);heartbeat=0;act='hold'}
  onState(game);
  if(live()&&!me.down&&!heartbeat)sendInput();
 }
 async function connect(){
  if(!room)return;
  const gen=++serial;
  watch(6500);
  try{
   const token=await session();
   if(gen!==serial)return;
   const ws=socket=new WebSocket(endpoint.replace(/^https:/,'wss:').replace(/^http:/,'ws:'));
   ws.onopen=()=>{
    if(gen!==serial)return;
    try{ws.send(JSON.stringify({op:'join',id:room,sessionToken:token}))}
    catch{lost();return}
    // Allow a bounded ownership handover before the first authoritative state.
    watch(12000);
   };
   ws.onmessage=e=>{
    if(gen!==serial)return;
    let data;try{data=JSON.parse(e.data)}catch{lost();return}
    snapshot(data);
   };
   ws.onclose=e=>{
    if(gen!==serial)return;
    if(e.code===4001)halt('게임 인증이 만료됐습니다. 출조 프로그램에서 게임을 다시 열어 주세요.');
    else if(e.code===4003)halt('현재 레이드에 참여 중이 아닙니다. 모집 화면을 다시 열어 주세요.');
    else if(e.code===4004)halt('레이드는 현재 점검 중입니다.');
    else lost();
   };
   // The following close event carries the server's reason, including maintenance.
   ws.onerror=()=>{if(gen===serial)watch(700)};
  }catch(e){
   if(gen!==serial)return;
   if(['GAME_SESSION_EXPIRED','LAUNCH_TOKEN_REQUIRED','INVALID_OR_EXPIRED_LAUNCH_TOKEN'].includes(e.code))halt(e.message);
   else lost();
  }
 }
 function start(id){
  stop();room=id;failures=0;
  if(typeof WebSocket==='undefined'){halt('이 브라우저는 실시간 레이드 연결을 지원하지 않습니다.');return}
  connect();
 }
 return {start,stop,live,action,hook};
}

function setupBlackRoadRaid({api,session,endpoint,hero,local,refresh,fishImage,tone,vibrate,bindings}){
 const dlg=document.createElement('dialog'),open=document.getElementById('raidOpen');
 dlg.id='blackRaid';dlg.setAttribute('aria-label','흑해로 가는 길 3인 레이드');
 dlg.innerHTML=`
 <div class="rr-bar"><strong>흑해로 가는 길</strong><small data-el="net">3인 협동</small><button data-do="close" aria-label="닫기">✕</button></div>
 <p data-el="alert" role="status" hidden></p>
 <div class="rr-scroll">
 <section data-el="lobby" hidden>
  <div class="rr-poster"><small>TEAM BABA　 /　 CO-OP</small><h2>흑해로 가는 길</h2><p>챔피언 대어와 보스를 차례로 낚아 올리세요.</p><b>Lv.70 이상　·　3인　·　5분</b></div>
  <div class="rr-pad">
   <b class="rr-gold">매일 12:00~22:00 · 하루 2회</b>
   <p data-el="pass" role="status"></p>
   <div class="rr-split"><button class="rr-main" data-do="public">공개 방 만들기</button><button data-do="private">비공개 방 만들기</button></div>
   <div class="rr-row"><input data-el="code" placeholder="초대 코드 입력" aria-label="초대 코드" maxlength="10" autocomplete="off"><button data-do="joinCode">입장</button></div>
   <h3>모집 중인 파티 <button data-do="poll">새로고침</button></h3><div data-el="rooms"></div><div data-el="history"></div>
  </div>
 </section>
 <section data-el="wait" hidden class="rr-pad">
  <small data-el="kind"></small><h2>출조 대기실</h2>
  <div class="rr-row"><b data-el="ticket"></b><button data-do="copy">코드 복사</button></div>
  <div data-el="roster"></div>
  <div class="rr-row"><input data-el="query" placeholder="회원 닉네임" aria-label="초대할 닉네임" maxlength="50"><button data-do="search">회원 검색</button></div>
  <div data-el="found"></div>
  <p>세 명이 모두 준비하면 방장이 출발합니다. 밤 10시 전까지 출발해야 하며, 출발할 때 1회가 차감됩니다.</p>
  <div class="rr-split"><button data-do="ready" class="rr-main">준비</button><button data-do="start" class="rr-main">출발</button></div>
  <button class="rr-back" data-do="leave">방 나가기</button>
 </section>
 <section data-el="fight" hidden>
  <div class="rr-arena">
   <canvas data-el="canvas" aria-label="세 명의 낚싯줄과 공동 목표"></canvas>
   <div class="rr-head"><div><b data-el="prey"></b><time data-el="time"></time></div>
    <div class="rr-meter"><i data-el="life"></i></div><div><span data-el="hp"></span><span data-el="pattern"></span></div></div>
   <strong data-el="cue" aria-live="polite"></strong>
  </div>
  <div class="rr-deck">
   <div data-el="team"></div>
   <div class="rr-line"><span data-el="strain"></span><span data-el="combo"></span></div>
   <div class="rr-meter"><i data-el="line"></i></div>
   <button class="rr-hook" data-do="hook"><i data-el="charge"></i><span data-el="hookText"></span></button>
   <div class="rr-split rr-action"><button data-do="drag">드랙 풀기</button><button data-do="reel">릴 감기</button></div>
   <p data-el="hint"></p>
  </div>
 </section>
 <section data-el="result" hidden class="rr-pad"><div data-el="report"></div><button data-do="leave" class="rr-main rr-back">모집 화면으로</button></section>
 <details data-el="guide" class="rr-pad"><summary>전투 방법과 보상</summary>
  <p>테스트 기간에는 한국 시간으로 매일 낮 12시부터 밤 10시 전까지 최대 두 번 참여할 수 있습니다. 연속 참여도 가능합니다. 밤 10시 전에 출발하면 마감 후에도 전투가 계속됩니다.</p>
  <p>일반 출조권과 스태미나는 쓰지 않습니다. 5분 안에 대어와 보스를 모두 잡아야 합니다.</p>
  <p>릴 감기를 누르고 있다가 장력이 높아지거나 내게 돌진할 때 드랙을 푸세요. 동료가 집중 공격을 받을 때 나머지 둘이 함께 릴을 감으면 돌진이 짧아집니다.</p>
  <p>15초마다 한 번 후킹할 수 있어요. 마지막 4초가 MAX입니다. 세 명이 3초 안에 MAX를 맞히면 추가 피해와 10초 기절이 적용됩니다.</p>
  <p>전동릴은 대어전과 보스전에서 각각 한 번씩 장력이 100%를 넘으면 0%로 초기화합니다.</p>
  <p>장력 보호가 없을 때는 장력 100%에서 줄이 끊어집니다. 줄이 끊어지거나 체력이 0이 되면 부활할 수 없습니다. 생존자만 전투를 계속할 수 있고, 전원 탈락 또는 시간 초과 시 실패합니다.</p>
  <p>피해 + 돌진 방어 + 집중 돌진 지원으로 기여도를 집계합니다. 동점은 피해량, 입장 순으로 결정합니다. 보스 토벌 시 기여한 생존자에게 지급합니다.</p>
  <ol><li>5,000코인 · 경험치 20</li><li>4,000코인 · 경험치 10</li><li>3,000코인 · 경험치 5</li></ol>
  <p>각 전투에 성공하면 생존한 기여자별로 보물과 조합 재료를 추첨합니다. 첫 전투의 획득품은 이후 실패해도 유지됩니다.</p>
 </details></div>`;
 document.body.append(dlg);
 const ui=Object.fromEntries([...dlg.querySelectorAll('[data-el]')].map(e=>[e.dataset.el,e]));
 const btn=n=>dlg.querySelector('[data-do="'+n+'"]');
 const write=(el,s)=>{if(el.textContent!==String(s))el.textContent=s};
 const say=s=>{ui.alert.hidden=!s;write(ui.alert,s||'')};
 function line(tag,txt,cls=''){const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e}
 function row(el,title,action='',label='',value=''){
  const div=line('div','','rr-row');div.append(line('span',title));
  if(action){const button=line('button',label);button.dataset.do=action;button.dataset.value=value;div.append(button)}
  el.append(div);return div;
 }
 const n=x=>Number(x||0).toLocaleString('ko-KR'),item=id=>RPG.goods[id]?.name||id||'기본 장비';
 let state=null,view='',timer=0,busy=false,frame=0,epoch=0;
 let input='hold',stamp=0,errors=0,drawFish=null,lastCue='',roomKey='',lastAward='',lastRooms='';
 let pointer=null,keyHeld=null,confirmingClose=false;
 const now=()=>performance.now();
 function suspendControls(){
  release(false);
  for(const k of ['drag','reel','hook'])btn(k).disabled=true;
 }
 const stream=createRaidLink({session,endpoint,onState:receive,
  onLost(){suspendControls();write(ui.net,'재연결 중')},
  onEnded(){
   suspendControls();cancelAnimationFrame(frame);ui.fight.hidden=true;
   view='';state=null;write(ui.net,'결과 확인 중');send('poll');
  },
  onStop(message){
   suspendControls();cancelAnimationFrame(frame);ui.fight.hidden=true;
   view='stopped';state=null;write(ui.net,'연결 종료');say(message);
  }
 });
 function schedule(ms){
  clearTimeout(timer);
  if(!local&&dlg.open&&!document.hidden&&['','lobby','wait'].includes(view))
   timer=setTimeout(()=>send('poll'),ms);
 }
 async function send(op,extra={}){
  if(!dlg.open||local||view==='fight'||view==='stopped')return;
  if(busy){if(op!=='poll')say('서버 확인 중입니다. 잠시 후 다시 눌러 주세요.');return}
  const gen=epoch;busy=true;clearTimeout(timer);
  const body={op,id:state?.id,...extra};
  try{
   const game=(await api('raid',body)).raid;
   if(gen!==epoch||!dlg.open)return;
   if(game.error)throw Error(game.error);
   if(errors||op!=='poll'||game.phase==='fight')say('');
   errors=0;
   if(game.names){
    ui.found.replaceChildren();
    for(const name of game.names)row(ui.found,name,'invite','초대',name);
    if(!game.names.length)write(ui.found,'검색 결과가 없습니다.');
    return;
   }
   if(op==='invite'){ui.found.replaceChildren();say('상대방의 레이드 모집 화면에 초대를 보냈습니다.')}
   if(game.phase==='left'){state=null;view='';roomKey='';lastRooms='';write(ui.net,'3인 협동');return}
   receive(game);
  }catch(e){
   if(gen!==epoch)return;
   errors++;say(e.message||'연결 복구 중');
  }finally{
   if(gen===epoch){
    busy=false;
    schedule(errors?Math.min(10000,1000*2**Math.min(4,errors)):view==='wait'?1600:view==='lobby'?4500:150);
   }
  }
 }
 function receive(game){
  const old=state;state=game;stamp=now();
  const next=['win','loss'].includes(game.phase)?'result':game.phase;
  if(view!==next){
   view=next;dlg.dataset.view=view;
   for(const k of ['lobby','wait','fight','result'])ui[k].hidden=k!==view;
   ui.guide.hidden=view==='fight';ui.guide.open=false;dlg.querySelector('.rr-scroll').scrollTop=0;
   if(view!=='fight'){stream.stop();cancelAnimationFrame(frame);release(false)}
   if(view==='wait'){ui.found.replaceChildren();ui.query.value='';roomKey=''}
   if(view==='lobby')lastRooms='';
   if(view==='fight'){
    lastCue='';tone('cast');cancelAnimationFrame(frame);frame=requestAnimationFrame(animate);
    if(!document.hidden)stream.start(game.id);
   }
  }
  if(view==='lobby'){
   const c=hero(),lv=c?RPG.level(c):0,left=game.leftToday??0;
   const disabled=lv<70||!game.admissionOpen||left===0;
   write(ui.net,game.admissionOpen?'입장 시간':game.hour<12?'입장 전':'입장 마감');
   const status=lv<70?'70레벨 이상부터 참여할 수 있습니다.':
    left===0?'오늘 2회를 모두 사용했습니다. 내일 낮 12시에 다시 열립니다.':
    !game.admissionOpen?(game.hour<12?'오늘 낮 12시에 열립니다.':'오늘 입장이 마감됐습니다. 내일 낮 12시에 열립니다.'):
    '오늘 남은 도전 '+left+' / 2회 · 연속 참여 가능';
   write(ui.pass,'Lv.'+lv+' · '+status);
   ui.code.disabled=disabled;
   for(const k of ['public','private','joinCode'])btn(k).disabled=disabled;
   const digest=JSON.stringify([game.rooms,game.history,disabled,game.admissionOpen]);
   if(digest!==lastRooms){
    lastRooms=digest;ui.rooms.replaceChildren();ui.history.replaceChildren();
    if(!game.rooms.length)ui.rooms.append(line('p',game.admissionOpen?'아직 모집 중인 방이 없습니다.':'입장 시간에 파티를 모집할 수 있습니다.'));
    for(const room of game.rooms){
     const e=row(ui.rooms,(room.invited?'초대 · ':'')+room.name+'  '+room.size+'/3','join',room.size===3?'정원 마감':'참여',room.id);
     e.lastChild.disabled=disabled||room.size===3;
    }
    if(game.history.length)ui.history.append(line('h3','내 레이드 기록'));
    for(const h of game.history){
     const won=h.result==='win';
     row(ui.history,h.day+' · '+h.attempt+'회차 · '+fishDisplayName(h.boss)+' · '+(won?h.place+'위  +'+n(h.coins)+'코인 / 경험치 +'+h.xp:'실패')+(h.prize?.length?' · '+h.prize.map(item).join(', '):''));
    }
   }
  }else if(view==='wait'){
   write(ui.net,game.party.length+' / 3');write(ui.kind,game.locked?'비공개 · 초대 전용':'공개 모집');write(ui.ticket,game.code);
   const digest=JSON.stringify(game.party.map(({seen,...p})=>p));
   if(digest!==roomKey){
    roomKey=digest;ui.roster.replaceChildren();
    for(let i=0;i<3;i++){
     const p=game.party[i];
     if(!p){row(ui.roster,'빈자리 · 동료를 기다리는 중');continue}
     const card=row(ui.roster,(i===0?'방장 · ':'')+p.n+(i===game.me?' (나)':'')+'  Lv.'+p.lv);
     card.append(line('b',p.ready?'준비 완료':'대기',p.ready?'rr-good':''));
     card.firstChild.append(line('small',item(p.rod)+' / '+item(p.reel)));
    }
   }
   const ready=game.party[game.me].ready;
   write(btn('ready'),ready?'준비 취소':'준비');btn('start').hidden=game.me!==0;
   btn('start').disabled=game.party.length!==3||!game.party.every(p=>p.ready&&game.now-p.seen<48);
  }else if(view==='fight'){
   if(game.party[game.me].down||game.stage!==old?.stage||game.epoch!==old?.epoch)release(false);
   whale?.raid(game,stamp/1000);
   if(game.stage!==old?.stage||!drawFish)drawFish=fishImage(game.stage===1?game.fish:game.boss);
   write(ui.net,stream.live()?'실시간 연결':'동기화 중');
   if(old?.phase==='fight'&&old.stun<game.stun){tone('max');vibrate([80,70,90])}
   if(old?.phase==='fight'&&old.stage!==game.stage){tone('land');vibrate(80)}
   if(game.party[game.me].down&&!old?.party?.[old.me]?.down)tone('snap');
   updateBattle();
  }else if(view==='result'){
   const mine=game.party[game.me],won=game.phase==='win'&&mine.rank;
   write(ui.net,'전투 종료');ui.report.replaceChildren();
   ui.report.append(line('small','흑해로 가는 길  /  '+fishDisplayName(game.stage===2?game.boss:game.fish)),line('h2',won?'토벌 성공 · '+mine.rank+'위':mine.down?'개인 실패':game.reason==='time'?'시간 초과':game.phase==='win'?'기여도 없음':'전원 탈락'));
   if(won)ui.report.append(line('p','+'+n(mine.coins)+'코인　·　경험치 +'+mine.xp,'rr-gold'));
   if(mine.down)ui.report.append(line('p','내 전투는 종료되었습니다. 파티는 '+(game.phase==='win'?'토벌에 성공했습니다.':'토벌에 실패했습니다.')));
   const sorted=[...game.party].sort((a,b)=>(a.rank??9)-(b.rank??9)||b.score-a.score);
   for(const p of sorted){
    const card=row(ui.report,(p.rank?p.rank+'위 · ':p.down?'탈락 · ':'')+p.n+'  '+n(p.score)+'점');
    card.firstChild.append(line('small','피해 '+p.damage+'  ·  방어 '+p.guard+'  ·  지원 '+p.help));
    if(p.rank)card.append(line('b',n(p.coins)+'코인 / +'+p.xp));
   }
   const loot=[[],[]];
   for(const id of mine.items)loot[RPG.goods[id]?.type==='part'&&!RPG.newsItem(id)?1:0].push(id);
   if(!mine.items.length)ui.report.append(line('p','이번 전투에서 얻은 아이템이 없습니다.'));
   for(const [i,items] of loot.entries()){
    if(!items.length)continue;
    ui.report.append(line('h3',i?'조합 재료':'내 보물'));
    for(const id of items){
     const card=row(ui.report,item(id)),url=BABA.shopImage(id);
     if(url){const img=document.createElement('img');img.alt='';img.src=url;card.prepend(img)}
    }
   }
   if(lastAward!==game.id){lastAward=game.id;tone(won?'landHigh':'lost');refresh()}
  }
 }
 const bars=Array.from({length:3},()=>{
  const card=line('div','','rr-angler'),name=line('b',''),status=line('span',''),score=line('small',''),meter=line('div','','rr-meter'),fill=line('i','');
  meter.append(fill);card.append(name,meter,status,score);ui.team.append(card);
  return {card,name,status,score,fill};
 });
 const width=(el,r)=>el.style.width=Math.min(100,Math.max(0,100*r))+'%';
 function updateBattle(){
  const g=state,me=g.party[g.me],rush=g.rush>g.t,attack=rush&&(g.target===-1||g.target===g.me);
  const preparing=g.t<g.go,hit=g.t<g.stun,health=g.hp/g.max;
  const elapsed=Math.max(0,g.t-g.go),ready=me.cycle<Math.floor(elapsed/60),max=elapsed%60>=44;
  const count=g.party.filter(p=>!p.down).length;
  write(ui.prey,(g.stage===1?'1 / 2　':'2 / 2　')+fishDisplayName(g.stage===1?g.fish:g.boss));
  write(ui.pattern,health<=.1?'광폭화':health<=.4?'연속 돌진':health<=.7?'집중 돌진':g.stage===1?'챔피언 대어':'챔피언 보스');
  width(ui.life,health);write(ui.hp,'공동 체력 '+n(g.hp)+' / '+n(g.max));
  const seconds=Math.min(300,Math.max(0,Math.ceil((g.end-g.t)/4)));
  write(ui.time,Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'));
  for(const [i,p] of g.party.entries()){
   const b=bars[i],target=rush&&(g.target===-1||i===g.target);
   b.card.dataset.type=p.down?'out':target?'target':i===g.me?'me':'';
   write(b.name,(i===g.me?'나 · ':'')+p.n);width(b.fill,p.hp/p.vital);
   write(b.status,p.down?'탈락':g.t-p.seen>12?'연결 대기':(p.act==='reel'?'릴링':p.act==='drag'?'드랙':'버티기')+' · '+p.ten+'%');
   write(b.score,n(p.score)+'점');
  }
  write(ui.strain,me.down?'개인 실패':'장력 '+me.ten+'%　체력 '+me.hp+'/'+me.vital);
  write(ui.combo,count<3?'생존 '+count+' / 3':'합동 MAX '+g.party.filter(p=>p.mark>=g.t-12).length+'/3');
  width(ui.line,me.ten/100);ui.line.style.background=me.ten>=70?'#ff674c':'#f6c071';
  const cue=me.down?(me.cause==='line'?'낚싯줄 파손':'체력 소진')+' · 관전 중':preparing?(g.stage===2?'대어 성공! 보스전 ':'출발까지 ')+Math.ceil((g.go-g.t)/4)+'초':hit?'합동 MAX! 기절 '+Math.ceil((g.stun-g.t)/4)+'초':attack?'돌진! 드랙을 푸세요':rush?'동료를 도와 릴을 감으세요':me.ten>=75?'장력 위험 · 드랙 풀기':max&&ready?'지금 MAX 후킹!':'릴을 감으세요';
  write(ui.cue,cue);ui.cue.classList.toggle('danger',!me.down&&(attack||me.ten>=75));
  if(cue!==lastCue&&attack&&!me.down){tone('warning');vibrate(150)}lastCue=cue;
  for(const k of ['drag','reel','hook'])btn(k).disabled=!stream.live()||!!me.down||preparing||(k==='hook'&&!ready);
  btn('hook').classList.toggle('max',ready&&max);width(ui.charge,ready?Math.min(1,(elapsed%60)/44):0);
  write(ui.hookText,me.down?'부활 없이 개인 실패':preparing?'준비 중':!ready?'재충전 '+Math.ceil((60-elapsed%60)/4)+'초':max?'⚡ 파워후킹 MAX':'파워후킹 · MAX까지 '+Math.ceil((44-elapsed%60)/4)+'초');
  const reset=me.electricResetAt!=null&&g.t-me.electricResetAt<6;
  write(ui.hint,me.down?'동료가 남은 전투를 계속합니다.':reset?'⚡ 전동릴 발동! 장력 0%로 초기화':preparing&&g.stage===2?'첫 전투 획득품 · '+(me.items.map(item).join(', ')||'획득 없음'):'릴·드랙은 길게 누르세요. '+(count===3?'3초 안에 셋이 MAX를 맞히면 10초 기절':'남은 인원으로 마무리하세요.'));
 }

 const ctx=ui.canvas.getContext('2d'),colors=['#ffdf85','#8de9ff','#eda7ff'];
 const whale=typeof WhiteHorn!=='undefined'?WhiteHorn.track():null;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 let lastDraw=0;
 function animate(ms){
  if(!dlg.open||view!=='fight')return;
  frame=requestAnimationFrame(animate);
  if(ms-lastDraw<32||document.hidden)return;
  lastDraw=ms;
  const g=state,c=ui.canvas,w=c.clientWidth,h=c.clientHeight,dpr=Math.min(2,devicePixelRatio||1);
  if(!w||!h)return;
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  const t=(g.t-g.go)/4+Math.min(1,(now()-stamp)/1000),rush=g.rush>g.t,stun=g.stun>g.t;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const x=w*(.5+.15*Math.sin(t*.94)+(rush?.052*Math.sin(t*5):0)),y=h*.54+7*Math.sin(t*2);
  const span=Math.min(w*.52,h*.98),art=drawFish;
  const wake=whale?.frame(now()/1000,g,stamp/1000);
  if(wake)WhiteHorn.surface(ctx,w,h,{x,y:y+h*.06},wake,reduced?.matches);
  ctx.save();ctx.translate(x,y);
  if(wake)ctx.globalAlpha=wake.rise?Math.max(0,1-wake.rise*5):Math.max(0,Math.min(1,(wake.age-.38)*2));
  const halo=ctx.createRadialGradient(0,0,2,0,0,span*.58);
  halo.addColorStop(0,rush?'#ff694f99':stun?'#ffc345cc':'#34c9ee80');halo.addColorStop(1,'#2db8e600');
  ctx.fillStyle=halo;ctx.fillRect(-span,-span,2*span,2*span);
  ctx.rotate((rush?.14:.055)*Math.sin(3*t));
  if(art?.naturalWidth){
   const s=Math.min(span/art.naturalWidth,h*.47/art.naturalHeight);
   ctx.shadowColor='#001325';ctx.shadowBlur=11;ctx.shadowOffsetY=5;
   ctx.drawImage(art,-art.naturalWidth*s/2,-art.naturalHeight*s/2,art.naturalWidth*s,art.naturalHeight*s);
  }else{
   ctx.fillStyle='#113b4f';ctx.beginPath();ctx.ellipse(0,0,span*.29,span*.09,0,0,Math.PI*2);ctx.fill();
   ctx.beginPath();ctx.moveTo(span*.2,0);ctx.lineTo(span*.4,-span*.11);ctx.lineTo(span*.4,span*.11);ctx.fill();
  }
  ctx.restore();
  for(let i=0;i<4;i++){
   const q=((t*1.1+i*.25)%1+1)%1;ctx.globalAlpha=(1-q)*.63;ctx.strokeStyle='#c8ffff';ctx.lineWidth=1.6;
   ctx.beginPath();ctx.ellipse(x,y+h*.11,span*(.20+q*.52),h*(.03+q*.08),0,0,Math.PI*2);ctx.stroke();
  }
  ctx.globalAlpha=1;
  for(const [i,p] of g.party.entries()){
   if(p.down)continue;
   const bx=w*(.085+i*.415),by=h+8,tx=bx+(x-bx)*.28+7*Math.sin(2*t+i),ty=h*.7+p.ten*.12;
   ctx.lineCap='round';ctx.strokeStyle=colors[i];ctx.lineWidth=i===g.me?1.9:1;
   ctx.beginPath();ctx.moveTo(tx,ty);ctx.quadraticCurveTo((tx+x)/2,(ty+y)/2+(p.act==='drag'?h*.25:8),x,y+h*.06);ctx.stroke();
   ctx.beginPath();ctx.moveTo(bx,by);ctx.quadraticCurveTo(bx,h*.71,tx,ty);
   ctx.strokeStyle='#081825';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle=colors[i];ctx.lineWidth=2.4;ctx.stroke();
   ctx.fillStyle=colors[i];ctx.beginPath();ctx.arc(tx,ty,p.act==='reel'?4+Math.sin(14*t):3,0,Math.PI*2);ctx.fill();
  }
  if(wake)WhiteHorn.lens(ctx,w,h,wake,reduced?.matches);
  if(now()-stamp>2600)write(ui.net,'재연결 중');
 }
 function mode(k){
  input=k;
  for(const action of ['reel','drag'])btn(action).classList.toggle('pressed',k===action);
  if(view==='fight')stream.action(k)
 }
 function release(notify=true){
  pointer=null;keyHeld=null;
  if(input!=='hold'&&notify)mode('hold');
  else{input='hold';btn('reel').classList.remove('pressed');btn('drag').classList.remove('pressed')}
 }
 function power(){
  if(view!=='fight'||btn('hook').disabled||!stream.hook())return;
  tone(btn('hook').classList.contains('max')?'max':'power')
 }
 for(const action of ['reel','drag']){
  const b=btn(action);
  b.oncontextmenu=e=>e.preventDefault();
  b.onpointerdown=e=>{
   if(b.disabled||e.button!==0)return;
   e.preventDefault();pointer=e.pointerId;b.setPointerCapture(e.pointerId);mode(action);
   if(action==='reel')tone('hook');
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{if(pointer===e.pointerId)release()};
  b.onkeydown=e=>{if(e.code==='Enter'&&!e.repeat)mode(action)};
  b.onkeyup=e=>{if(e.code==='Enter')release()};
 }
 addEventListener('keydown',e=>{
  if(!dlg.open||view!=='fight'||confirmingClose||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=['reel','drag','power'].find(a=>e.code===bindings[a]);if(!k)return;
  e.preventDefault();if(e.repeat)return;
  if(k==='power')power();else if(!btn(k).disabled){keyHeld=e.code;mode(k)}
 });
 addEventListener('keyup',e=>{if(keyHeld&&keyHeld===e.code)release()});
 addEventListener('blur',()=>{if(dlg.open)release()});
 document.addEventListener('visibilitychange',()=>{
  if(!dlg.open)return;
  if(document.hidden){
   if(view==='fight'){release();suspendControls()}
   clearTimeout(timer);stream.stop();
  }else if(view==='fight')stream.start(state.id);
  else schedule(20);
 });
 async function close(){
  if(!dlg.open||confirmingClose)return;
  if(view==='fight'&&!state.party[state.me].down){
   const gen=epoch,id=state.id;
   confirmingClose=true;
   try{
    release();
    if(!await window.BabaDialog.confirm('레이드 창 닫기','창을 닫아도 전투와 제한 시간은 계속됩니다. 레이드 버튼으로 복귀할 수 있습니다. 닫을까요?','창 닫기'))return;
    if(!dlg.open||epoch!==gen||view!=='fight'||state?.id!==id)return;
   }finally{confirmingClose=false}
  }
  epoch++;busy=false;clearTimeout(timer);cancelAnimationFrame(frame);release();stream.stop();dlg.close();
  if(!local&&['fight','result'].includes(view))refresh();
 }
 dlg.oncancel=e=>{e.preventDefault();close()};
 dlg.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const k=b.dataset.do,value=b.dataset.value;
  switch(k){
   case 'close':close();break;
   case 'ready':send('ready',{ready:!state.party[state.me].ready});break;
   case 'public':case 'private':send('create',{locked:k==='private'});break;
   case 'joinCode':if(ui.code.value.trim())send('join',{code:ui.code.value.trim()});break;
   case 'join':send('join',{id:value});break;
   case 'search':send('search',{term:ui.query.value});break;
   case 'invite':send('invite',{name:value});break;
   case 'copy':if(navigator.clipboard?.writeText)navigator.clipboard.writeText(state.code).then(()=>say('초대 코드를 복사했습니다.'),()=>say('초대 코드 '+state.code));else say('초대 코드 '+state.code);break;
   case 'hook':power();break;
   case 'start':case 'leave':case 'poll':send(k);break;
  }
 });
 open.onclick=()=>{
  if(dlg.open)return;
  epoch++;errors=0;view='';state=null;drawFish=null;whale?.reset();
  for(const k of ['lobby','fight','wait','result'])ui[k].hidden=true;
  ui.guide.hidden=false;ui.guide.open=false;dlg.dataset.view='loading';write(ui.net,'접속 중');say('');
  dlg.showModal();
  if(local){write(ui.net,'오프라인');say('실시간 레이드는 출조 프로그램에서 로그인한 뒤 이용해 주세요.');return}
  send('poll');
 };
 open.hidden=false;
}
