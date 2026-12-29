// The clock and controls run entirely on this device. The server replays the
// changes in input at settlement, including all missed or broken lines.
function setupDarkTrip({storage,api,member,hero,bindings,quota,onClose,tone,vibrate,seaAudio,battleMusic,
 oceanBest=()=>0,fishingGear,animateRodMotion,paintFirstPerson,syncFightReelSounds,keyNames={},soundToggle,vibrationToggle}){
 const session=()=>storage??sessionStorage;
 const dlg=document.createElement('dialog');
 let T,spot,title,ocean,best;
 const mass=new Intl.NumberFormat('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2});
 const kg=weight=>mass.format(weight)+' kg';
 const record=()=>best?kg(best):'기록 없음';
 dlg.id='darkTrip';dlg.setAttribute('aria-label','암흑의 공포');
 dlg.innerHTML=`
  <canvas aria-hidden="true"></canvas>
  <div class="ds-hud" hidden>
   <div class="ds-top">
    <div class="ds-readouts">
     <div class="ds-brand">TEAM BABA <span data-part="spot"></span></div>
     <div class="ds-meters">
      <div class="label"><span>낚싯줄 장력</span><b data-part="pressure"></b></div>
      <div class="meter"><i data-part="tension"></i></div>
      <div class="label"><span>랜딩</span><b data-part="landing"></b></div>
      <div class="meter"><i data-part="line"></i></div>
     </div>
     <div class="ds-target">
      <span>대상어: <b data-part="fish"></b> <b data-part="second" hidden></b></span>
      <span>거리: <b data-part="distance"></b></span>
      <span data-part="vitals" hidden>
       <span>물고기 체력 <b data-part="energy"></b></span>
       <span><span data-part="condition">내 체력</span> <b data-part="health"></b> · <b data-part="healthPercent"></b></span>
       <b data-part="limit"></b>
      </span>
      <span>상태: <b data-part="state"></b></span>
      <span data-part="soulStatus" role="status" title="내 체력 70% 이하에서 최대 2회 자동 시도 · 재사용 대기 0.25초 · 매회 성공 확률 50% · 성공 시 이번 파이팅의 MAX 확률 50% 고정" hidden></span>
     </div>
     <div class="ds-record" data-part="stats" hidden>
      <span>총무게 <b data-part="total"></b></span>
      <span>상위 2마리 경험치 <b data-part="xp"></b></span>
      <span>이번 기간 최고 <b data-part="best"></b></span>
     </div>
    </div>
    <div class="ds-tools">
     <div class="ds-time">
      <time data-part="clock" aria-label="남은 시간">02:00</time>
      <b data-part="score"></b><span data-part="goal"></span>
     </div>
     <button data-part="sound" aria-label="게임 소리" hidden></button>
     <button data-part="quit">🚪 포기하기</button>
     <button data-part="vibration" aria-label="게임 진동" hidden></button>
     <button data-part="pause" aria-keyshortcuts="Escape" aria-haspopup="dialog">⏸ 일시정지</button>
    </div>
   </div>
   <div class="ds-cues">
    <div data-part="wave" role="status" hidden></div>
    <div data-part="signal"></div>
    <div data-part="heartbeat" role="status" hidden></div>
    <div class="ds-feedback" role="status"></div>
   </div>
   <div data-part="alert" role="status" hidden></div>
   <div class="ds-hint">릴 감기: 누르고 있기 · 드랙 풀기: 누르고 있기</div>
   <div class="ds-controls">
    <button data-part="soul" hidden aria-keyshortcuts="1" title="영혼 흡수 · 50% 확률 · 물고기마다 2회 · 단축키 1"><i aria-hidden="true"></i><span>영혼 흡수<small></small></span></button>
    <button data-input="power">⚡ 파워후킹 <small></small><i data-part="charge"></i></button>
    <button data-input="drag">드랙 풀기</button>
    <button data-input="reel">릴 감기</button>
   </div>
  </div>
  <section aria-live="polite">
   <small data-part="label"></small><h2></h2><p></p>
   <div class="ds-rewards" hidden></div>
   <div class="ds-haul" hidden></div>
   <div class="ds-actions"><button data-part="back"></button><button data-part="go"></button></div>
  </section>`;
 document.body.append(dlg);
 const find=selector=>dlg.querySelector(selector),part=id=>find('[data-part="'+id+'"]');
 const canvas=find('canvas'),ctx=canvas.getContext('2d'),hud=find('.ds-hud'),panel=find('section');
 const go=part('go'),back=part('back'),rewards=find('.ds-rewards'),haul=find('.ds-haul'),feedback=find('.ds-feedback');
 const ui=Object.fromEntries(Array.from(dlg.querySelectorAll('[data-part]'),el=>[el.dataset.part,el]));
 const buttons=Array.from(dlg.querySelectorAll('[data-input]'));
 const controls=[...buttons,ui.soul],calm=matchMedia('(prefers-reduced-motion: reduce)');
 const power=buttons.find(b=>b.dataset.input==='power'),powerLabel=power.querySelector('small');
 let owner=null,held=null,pulse=0,tap=0;
 const keyboardHolds=new Map();
 const tell=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 // Keep sound and vibration connected to the same settings as a regular fight.
 function syncTool(button,source){
  if(!source)return;
  button.hidden=false;button.disabled=source.disabled;
  tell(button,source.textContent);
  button.setAttribute('aria-pressed',source.getAttribute('aria-pressed'));
 }
 for(const [button,source] of [[ui.sound,soundToggle],[ui.vibration,vibrationToggle]]){
  if(source)button.onclick=()=>{source.click();syncTool(button,source);dlg.focus({preventScroll:true})};
 }
 function fishLabel(el,fish,prefix=''){
  const grade=RPG.rushGrade(fish)||(fish.champion?'챔피언':'');
  if(el.dataset.grade!==grade)el.dataset.grade=grade;
  tell(el,prefix+(grade?grade+' · ':'')+fishDisplayName(fish.name));
 }
 let game,trace,clock,last,mode,pending,storageKey,frame,prevStage,prevFlash,confirmed,recovery;
 let drawAt=-Infinity,nextPaint=-Infinity,sceneTime=0,cw=0,ch=0,hudTick,hudHold;
 function save(value){
  pending=value;
  try{if(value)session().setItem(storageKey,JSON.stringify(value));else session().removeItem(storageKey)}catch{}
 }
 function clear(){
  owner=held=null;pulse=tap=0;
  keyboardHolds.clear();
  syncFightReelSounds?.();
  for(const b of controls)b.classList.remove('down','queued');
 }
 function screen(state,label,title,copy,primary,action,secondary='돌아가기',cancel=close){
  mode=state;dlg.dataset.state=state;hud.hidden=true;panel.hidden=false;clear();
  tell(ui.label,label);tell(find('h2'),title);tell(find('p'),copy);
  rewards.hidden=true;rewards.replaceChildren();
  haul.hidden=true;haul.replaceChildren();
  go.hidden=!primary;go.onclick=action;tell(go,primary||'');
  back.hidden=!secondary;back.onclick=cancel;tell(back,secondary||'');
  panel.scrollTop=0;
  if(!go.hidden)go.focus({preventScroll:true});
 }
 function close(){
  if(mode==='busy'||mode==='running'||mode==='paused'||mode==='confirm')return;
  cancelAnimationFrame(frame);clear();mode='closed';dlg.close();onClose(confirmed);
 }
 const eventHere=()=>RPG.bungmanLocation()===spot;
 const startLabel=active=>active?'벙맨 · 출조권 무료 · 판매가 2배':'출조 시작 · 1회';
 function intro(){
  if(ocean){
   screen('intro','LV. 140   /   참치와 새치 40종',title,
    '북극성을 따라 항해하던 밤, 대양 한가운데 빛나는 길이 나타났습니다. 가까이 다가가니 참치와 새치가 떼 지어 만든 물결이었습니다.\n\n'+
    '챔피언 '+Math.round(T.championChance*100)+'% · 메가급 '+Math.round(T.megaChance*100)+'% · 울트라급 '+Math.round(T.ultraChance*100)+'%\n'+
    T.duration+'초 안에 '+T.target+'마리 이상 잡고 총무게에 도전하세요.\n'+
    '등급이 가장 높은 두 마리의 경험치를 받습니다. '+T.target+'마리 미만은 보상이 없습니다.\n'+
    '잊혀진 낚시도서를 착용하면 출조 성공 시 2마리만 누적됩니다. 일반 낚시와 합산해 5마리마다 추가 경험치를 받습니다.\n'+
    '30초와 60초에 빛의 물결이 8초간 일어납니다. 드랙으로 돌진을 막고 릴을 감으세요. 중간에 포기하면 기록과 보상이 없습니다.\n\n'+
    (best?'이번 기간 최고 기록  ·  '+record():'이번 기간의 최고 기록에 도전하세요.'),startLabel(eventHere()),begin);
   return;
  }
  screen('intro','LV. 97   /   소형 포식어 50종','암흑의 공포',
   '2분 동안 '+T.target+'마리 이상 잡으세요. 평균 '+(T.duration/T.target)+'초에 1마리꼴입니다.\n'+
   '성공하면 잡은 물고기 중 경험치가 가장 높은 한 마리만 인정합니다.\n일반 1점 · 챔피언 2점 · 메가급 5점 · 울트라급 10점\n'+
   '잊혀진 낚시도서를 착용하면 출조 성공 시 1마리만 누적됩니다. 일반 낚시와 합산해 5마리마다 추가 경험치를 받습니다.\n'+
   (T.target-1)+'마리 이하이거나 포기하면 보상이 없습니다.\n\n'+
   '챔피언 '+Math.round(T.championChance*100)+'% · 메가급 '+Math.round(T.megaChance*100)+'% · 울트라급 '+T.ultraChance*100+'%\n'+
   '돌진력 '+T.rushMultiplier+'배 · 돌진 0.4초 전 예고가 뜨면 드랙을 누르세요.\n물고기를 놓쳐도 도전은 계속됩니다.\n\n달빛 비늘 확정 보상\n'+T.target+'~7마리 1개 · 8~11마리 2개 · 12마리 이상 3개',
   startLabel(eventHere()),begin);
 }
 function open(point='darkSea'){
  if(dlg.open)return;
  ocean=point==='oceanLight';
  spot=dlg.dataset.spot=ocean?'oceanLight':'darkSea';
  T=ocean?OceanTrial:DarkTrial;
  title=ocean?'대양을 가르는 빛':'암흑의 공포';
  best=ocean?oceanBest():0;
  dlg.setAttribute('aria-label',title);
  tell(ui.spot,title);ui.stats.hidden=!ocean;ui.wave.hidden=true;
  storageKey='baba.'+spot+'.'+member()+'.'+hero().hero;
  pending=null;confirmed=null;game=null;drawAt=nextPaint=-Infinity;
  try{pending=JSON.parse(session().getItem(storageKey)||'null')}catch{}
  dlg.showModal();
  if(pending?.finish)screen('resume',title,'결과 확인 대기 중','이전 출조를 정산합니다. 추가 출조 횟수는 사용하지 않습니다.','결과 확인',finish);
  else if(pending?.playId&&pending.checkpoint)screen('resume',title,'일시정지한 출조','마지막으로 멈춘 시점부터 이어집니다. 출조 횟수는 추가로 차감되지 않습니다.','이어서 낚시하기',begin);
  else if(pending?.playId)screen('resume',title,'출조 요청 확인','이전 요청으로 이어서 시작합니다.','이어서 시작',begin);
  else intro();
  frame=requestAnimationFrame(render);
 }
 async function begin(){
  if(!pending){
   const lock=RPG.fishingLock(hero());
   if(lock){screen('error',title,'장비 확인',lock,null,null);return;}
   save({playId:crypto.randomUUID()});
  }
  screen('busy',title,'출조 준비 중','물고기 떼가 다가옵니다.',null,null,null);
  tone('cast');
  try{
   const data=await api('start',{location:spot,darkRules:T.rules,playId:pending.playId});
   quota(data);game=T.create(data.catch.dark);trace=[];clock=recovery=0;
   // Reopening the same tab resumes its elapsed time, including missed fish.
   if(pending.checkpoint){
    const point=pending.checkpoint;
    if(Number.isInteger(point.t)&&point.t>=0&&point.t<T.ticks&&Array.isArray(point.trace)){
     let pos=0;
     while(game.t<point.t){
      const input=point.trace[pos];
      if(input?.[0]===game.t){step(input[1]);pos++}
      else step();
     }
     trace=point.trace;clock=game.t*1000/T.rate+Math.max(0,Math.min(1000/T.rate-.001,point.partial||0));
    }
   }
   if(ocean)best=data.oceanBest??best;
   initRig();
   checkpoint();
   prevFlash=prevStage=null;feedback.textContent='';
   for(const b of buttons){
    const code=bindings[b.dataset.input],key=keyNames[code]||code.replace(/^Key/,'');
    b.dataset.key=key;b.setAttribute('aria-keyshortcuts',code.startsWith('Key')?key:code);
   }
   syncTool(ui.sound,soundToggle);syncTool(ui.vibration,vibrationToggle);
   resume();if(document.hidden)pause();
  }catch(e){
   const retry=['NETWORK','SERVER_ERROR','TRANSACTION_FAILED'].includes(e.code);
   if(!retry)save(null);
   screen('error',title,'출조를 시작할 수 없습니다',e.message,retry?'다시 연결':null,begin);
  }
 }
 function resume(){
  clear();last=performance.now();nextPaint=-Infinity;panel.hidden=true;hud.hidden=false;
  mode=dlg.dataset.state='running';dlg.focus({preventScroll:true});
  paintHUD();
 }
 // Runs started before the six-fish update retain their original goal.
 const runTarget=()=>game.config.target??(game.config.v===1?5:T.target);
 const runCooldown=()=>game.config.cooldown??(game.config.v===1?T.legacyCooldown:T.cooldown);
 // Save only active time. A pause, confirmation dialog or suspended tab
 // cannot consume a turn or carry a touch into the next frame.
 function checkpoint(){
  save({playId:pending.playId,checkpoint:{t:game.t,trace,partial:clock-game.t*1000/T.rate}});
 }
 function freeze(){
  if(mode==='running'){
   advance(performance.now());
   if(mode!=='running')return false;
   checkpoint();
   vibrate(0);
  }
  return mode==='running'||mode==='paused';
 }
 const pauseLabel=()=>title+' · '+game.caught.length+'마리 / 목표 '+runTarget()+'마리';
 function pause(){
  if(mode!=='running'||!freeze())return;
  screen('paused',pauseLabel(),'⏸ 낚시 일시정지',
   '남은 시간 '+timeText()+(ocean?' · 총무게 '+kg(T.weight(game.caught)):'')+'\n거리와 장력, 체력과 남은 효과 시간이 유지됩니다.',
   '▶ 계속 낚시하기',resume,'포기하기',confirmQuit);
 }
 function confirmQuit(){
  if(!freeze())return;
  screen('confirm',pauseLabel(),'출조를 포기할까요?',
   '잡은 물고기와 보상, 이번 기록을 잃습니다.'+(game.config.bungman?' 벙맨 출조로 출조권은 차감되지 않았습니다.':' 사용한 출조 횟수는 돌려받을 수 없습니다.'),
   '계속 낚시하기',resume,'포기 확정',()=>settle(true));
 }
 function settle(abandoned){
  save({playId:pending.playId,finish:true,target:runTarget(),trace,abandoned,endTick:game.t,
   ...(ocean?{best}:{})});
  finish();
 }
 async function finish(){
  screen('busy',title,'결과 확인 중','잠시만 기다려 주세요.',null,null,null);
  const {playId,trace,abandoned,endTick}=pending;
  try{
   let result;
   for(let n=0;;n++){
    try{result=await api(ocean?'oceanFinish':'darkFinish',{playId,trace,abandoned,endTick});break}
    catch(e){
     if(n>=2||!['DARK_TOO_EARLY','OCEAN_TOO_EARLY','NETWORK'].includes(e.code))throw e;
     await new Promise(resolve=>setTimeout(resolve,800));
    }
   }
   const goal=result.target??pending.target??5,previous=pending.best??best;
   save(null);confirmed=result;
   const {count,catches,xp,bookXp=0,completed,championWear,rodWear=championWear,reelWear=championWear}=result;
   const xpText='경험치 +'+xp+(bookXp?' (기본 +'+(xp-bookXp)+' · 도서 +'+bookXp+')':'');
   const wear=rodWear===reelWear?'로드와 릴 내구도 각각 −'+rodWear:
    (rodWear?'로드 −'+rodWear:'로드 추가 감소 없음')+' · '+(reelWear?'릴 −'+reelWear:'릴 추가 감소 없음');
   const sixth=!ocean&&T.sixTime(result.sixTicks);
   tone(completed?'landHigh':'lost');
   if(ocean){
    const updated=completed&&result.totalWeight>previous&&result.totalWeight>=result.oceanBest;
    best=result.oceanBest??best;
    screen('result',title+' · '+(abandoned?'출조 포기':count+'마리 / 목표 '+goal+'마리'),
     completed?(updated?'이번 기간 신기록!':'도전 완료'):abandoned?'출조 종료':'도전 실패',
     (completed?'총무게 '+kg(result.totalWeight)+'\n'+xpText+' · 상점에서 '+count+'마리를 정산하세요.':abandoned?'출조를 포기했습니다. 이번 기록과 보상은 저장되지 않습니다.':goal+'마리 미만으로 기록과 보상이 없습니다.')+
     '\n이번 기간 최고 기록 '+record()+(rodWear||reelWear?'\n챔피언 파이팅 · '+wear:''),
     '메인으로',close,null);
   }else screen('result','암흑의 공포 · '+(abandoned?'출조 포기':count+'마리 / 목표 '+goal+'마리'),
    completed?'도전 완료':'도전 실패',
    (completed?(sixth?'6마리 달성 시간 '+sixth+'\n':'')+xpText+' · 미정산 물고기 '+count+'마리\n상점에서 물고기를 정산할 수 있습니다.':
     (abandoned?'출조를 포기했습니다.':goal+'마리 이상 잡아야 완료됩니다.')+'\n물고기와 보상, 도감 기록을 얻지 못했습니다.')+
     (rodWear||reelWear?'\n챔피언 파이팅 · '+wear:''),
    '메인으로',close,null);
   if(completed){
    // Only the confirmed receipt supplies the rewards. A reconnect can
    // also return a pre-update receipt without any new gear or scales.
    function addReward(id,title,description){
     const row=document.createElement('div'),img=document.createElement('img');
     const copy=document.createElement('div'),name=document.createElement('b'),effect=document.createElement('small');
     img.src=id==='forgeStone'?'rpg/port/forgeStone.svg':ocean||id==='christopherRing'?BABA.shopImage(id):RPG.cursedGear.includes(id)?'rpg/treasures/'+id+'.webp':'rpg/dark/'+id+'.webp';img.alt=RPG.goods[id].name;
     name.textContent=title;effect.textContent=description;
     copy.append(name,effect);row.append(img,copy);rewards.append(row);rewards.hidden=false;
    }
    if(result.moonScales>0){
     const total=hero().bag.moonScale||0;
     addReward('moonScale','달빛 비늘 +'+result.moonScales+'개 · 보유 '+total+'개',
      '보관함 → 지그에서 '+RPG.moonScaleCost+'개로 보름달의 지그 교환');
    }
    if(result.forgeStones>0)addReward('forgeStone','강화석 +'+result.forgeStones+'개 · 보유 '+hero().bag.forgeStone+'개',
     'Mr.대장간에서 장비 강화에 사용하거나 개당 '+RPG.forgeStoneSellPrice+'코인에 판매');
    for(const id of result.darkDrops||[]){
     const gear=RPG.goods[id];if(!gear)continue;
     addReward(id,gear.name+' · Lv.'+gear.level,gear.type==='acc'?RPG.accessoryEffect(id):gear.effect);
    }
    for(const f of catches){
     const row=document.createElement('div'),img=document.createElement('img'),name=document.createElement('span'),size=document.createElement('b');
     img.src=ocean?OceanFish.url(f.name):darkFishPortrait(waters.darkSea.indexOf(f.name));img.alt='';
     fishLabel(name,f);
     size.textContent=ocean?kg(f.kg):f.cm+' cm';row.append(img,name,size);haul.append(row);
    }
    haul.hidden=false;
   }
  }catch(e){
   const expired=['INVALID_OR_EXPIRED_PLAY','INVALID_DARK_INPUT','INVALID_OCEAN_INPUT'].includes(e.code);
   if(expired)save(null);
   screen('error',title,'결과 확인 실패',expired?'출조 기록이 만료되었거나 올바르지 않습니다.':
    e.message+'\n같은 기록으로 다시 확인할 수 있습니다.',expired?null:'다시 확인',finish);
  }
 }
 // The shared meter shows the last reel turn. This engine spreads a turn
 // over several ticks, so accumulate its actual movement, including misses.
 function step(bits=game.mode){
  const {fish,distance,nextTurn,critical}=game;
  T.step(game,bits);
  if(game.fish!==fish)recovery=0;
  else if(critical)recovery=critical.start-Math.max(0,game.distance);
  else if(bits===1){
   if(nextTurn!==game.nextTurn)recovery=0;
   recovery+=Math.max(0,distance-Math.max(0,game.distance));
  }
 }
 function advance(now){
  if(mode!=='running')return;
  clock+=Math.max(0,now-last);last=Math.max(last,now);
  const target=Math.min(T.ticks,Math.floor(clock*T.rate/1000));
  if(game.t>=target)return;
  const control=held==='drag'?2:held==='reel'?1:0;
  while(game.t<target){
   // A quick tap and a new hold can land in the same simulation tick.
   // Finish the tap first so replay never receives combined actions.
   const bits=pulse||control||tap;pulse=tap=0;
   if(bits!==game.mode)trace.push([game.t,bits]);
   step(bits);
  }
  if(game.t===T.ticks)settle(false);
  else if(game.t-pending.checkpoint.t>=T.rate)checkpoint();
 }
 const powerReady=()=>!pulse&&game.charge>=runCooldown()&&!game.wait&&T.stage(game)!=='critical';
 function input(id,control,{pointerType,target,touch,completed}={},now=performance.now()){
  // A new key can replace a key, but never a pointer. Validate the new
  // action before changing the owner so a cooldown cannot drop a live hold.
  const switching=pointerType==='keyboard'&&owner?.pointerType==='keyboard';
  if(mode!=='running'||(control?owner!==null&&!switching:!owner||owner.id!==id))return false;
  advance(now);if(mode!=='running')return false;
  if(control){
   if(control==='power'){
    if(!powerReady())return false;
    pulse=4;
   }else if(control==='soul'){
    if(ui.soul.hidden||pulse||!T.soulReady(game))return false;
    pulse=8;
   }
   owner={id,pointerType,target,touch,tick:game.t,start:clock};held=control;if(control==='drag')seaAudio?.cue('drag');
  }else{
   // Sample a completed short hold once if it fell entirely between two
   // 50 ms ticks. A new active control or a hook always takes priority.
   const desktop=owner.pointerType==='keyboard'||owner.pointerType==='mouse';
   if(completed&&owner.tick===game.t&&(desktop||clock>owner.start)&&(held==='drag'||held==='reel'))
    tap=held==='drag'?2:1;
   forgetNext();owner=held=null;
  }
  for(const b of controls)b.classList.toggle('down',held===(b.dataset.input||b.dataset.part));
  syncTrialReel();
  return true;
 }
 // WebViews may lose the release when capture fails or a finger leaves
 // the button. A new primary pointer of the same type starts a new gesture.
 // A second finger can take over only on a normal lift of the first.
 // The candidate belongs to that hold, so clearing it also cancels the switch.
 function forgetNext(){
  if(!owner?.next)return;
  owner.next.target.classList.remove('queued');owner.next=null;hudHold=undefined;
 }
 function release(id,completed){
  if(!owner)return;
  if(owner?.next?.id===id){forgetNext();return}
  if(owner.id!==id)return;
  const next=completed&&owner.next,now=performance.now();
  forgetNext();
  if(input(id,null,{completed},now)&&next&&next.fish===game.fish&&!game.wait&&!game.critical){
   if(input(next.id,next.action,next,now))tap=0;
  }
 }
 const endPointer=e=>release(e.pointerId,false);
 const lift=e=>release(e.pointerId,true);
 window.addEventListener('pointerup',lift,true);
 window.addEventListener('pointercancel',endPointer,true);
 window.addEventListener('pointermove',e=>{
  if(owner?.pointerType==='mouse'&&e.buttons===0)endPointer(e);
 },true);
 // Mobile WebViews may deliver touchend without pointerup. Touch IDs and
 // pointer IDs are unrelated, so match the starting button first.
 window.addEventListener('touchstart',e=>{
  if(owner?.pointerType!=='touch')return;
  for(const t of e.changedTouches){
   for(const p of [owner,owner.next]){
    if(p&&p.touch==null&&(p.target===t.target||p.target.contains?.(t.target)))p.touch=t.identifier;
   }
  }
 },{capture:true,passive:true});
 function endTouches(e){
  if(owner?.pointerType!=='touch')return;
  const completed=e.type==='touchend';
  if(!e.touches.length){input(owner.id,null,{completed});return}
  const active=id=>Array.from(e.touches).some(t=>t.identifier===id);
  if(owner.next?.touch!=null&&!active(owner.next.touch))forgetNext();
  if(owner.touch!=null&&!active(owner.touch))release(owner.id,completed&&owner.next?.touch!=null);
 }
 for(const type of ['touchend','touchcancel'])window.addEventListener(type,endTouches,{capture:true,passive:true});
 for(const b of controls){
  const action=b.dataset.input||b.dataset.part;
  b.onpointerdown=e=>{
   if(e.button!==0||b.hidden)return;
   e.preventDefault();
   if(typeof owner?.id==='number'&&(owner.id===e.pointerId||
      e.isPrimary&&e.pointerType&&owner.pointerType===e.pointerType))input(owner.id);
   if(owner?.next?.id===e.pointerId)forgetNext();
   if(owner?.pointerType==='touch'&&e.pointerType==='touch'&&!owner.next&&
      action!==held&&held!=='soul'&&action!=='soul'){
    advance(performance.now());
    if(!owner||game.wait||game.critical||(action==='power'&&!powerReady()))return;
    b.classList.toggle('queued',true);hudHold=undefined;
    owner.next={id:e.pointerId,pointerType:e.pointerType,target:b,action,fish:game.fish};
   }else if(!input(e.pointerId,action,{pointerType:e.pointerType,target:b}))return;
   try{b.setPointerCapture(e.pointerId)}catch{}
  };
  b.onpointercancel=endPointer;b.onpointerup=lift;
  b.onlostpointercapture=e=>{
   // A late capture loss from the previous button can reuse this ID.
   const contact=owner?.id===e.pointerId?owner:owner?.next;
   if(contact?.target===b&&(!e.target||e.target===b))endPointer(e);
  };
  b.oncontextmenu=e=>e.preventDefault();
  if(action==='power'||action==='soul')b.onclick=e=>{
   if(e.detail===0&&input('activate',action))input('activate');
  };
 }
 dlg.addEventListener('keydown',e=>{
  if(mode!=='running'||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
  const control=e.code==='Digit1'?'soul':['drag','reel','power'].find(k=>bindings[k]===e.code);
  if(!control)return;
  e.preventDefault();
  if(control==='soul'&&ui.soul.hidden)return;
  if(e.repeat||keyboardHolds.has(e.code)||owner?.id===e.code)return;
  if(input(e.code,control,{pointerType:'keyboard'})&&(control==='reel'||control==='drag'))
   keyboardHolds.set(e.code,control);
 });
 dlg.addEventListener('keyup',e=>{
  keyboardHolds.delete(e.code);
  if(owner?.pointerType!=='keyboard'||owner.id!==e.code)return;
  // Only continuous actions can resume. A skill is never fired on keyup.
  const previous=[...keyboardHolds].at(-1);
  if(previous)input(previous[0],previous[1],{pointerType:'keyboard'});
  else input(e.code,null,{completed:true});
 });
 ui.pause.onclick=pause;ui.quit.onclick=confirmQuit;
 dlg.addEventListener('cancel',e=>{
  e.preventDefault();
  if(mode==='running')pause();
  else if(mode==='paused'||mode==='confirm')resume();
  else close();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 window.addEventListener('blur',pause);
 window.addEventListener('pagehide',pause);
 function timeText(){
  const n=Math.ceil((T.ticks-game.t)/T.rate);
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 }
 function fightCues(g,stage,remaining){
  const grade=RPG.rushGrade(g.fish)||(g.fish.champion?'챔피언':'');
  const state=stage==='next'?'다음 입질 대기':stage==='critical'?'Critical hit!':
   g.t<g.rewindUntil?'시간 역행 · 물고기 정지 '+Math.ceil((g.rewindUntil-g.t)/T.rate)+'초':
   g.energy===0?'물고기 지침':stage==='stun'?'기절 · '+Math.ceil((g.hitUntil-g.t)/T.rate)+'초':
   g.t<g.blockUntil?'돌진 봉쇄 · '+Math.ceil((g.blockUntil-g.t)/T.rate)+'초':
   (grade?grade+' ':'')+(stage==='rush'?'폭주':'파이팅');
  tell(ui.state,state);
  const drag=held==='drag';
  const signal=stage==='next'?'다음 입질을 기다리세요':stage==='critical'?'자동 회수 중 · '+remaining:
   stage==='stun'?'물고기 기절 중 · 릴을 감으세요':stage==='warning'?'돌진 임박! 드랙을 준비하세요':
   stage==='rush'?(drag?'드랙 조절 중 · 돌진이 끝나면 릴을 감으세요':
    held==='reel'?'돌진! 릴을 멈추거나 드랙을 푸세요':'돌진! 드랙을 풀어주세요'):
   g.tension>77?'장력이 높아요 · 드랙으로 낮추세요':drag?'돌진이 잦아들었어요 · 다시 릴을 감으세요':
   g.energy===0?'물고기 지침 · 지금 릴을 감으세요':'릴을 감아 거리를 줄이세요';
  tell(ui.signal,signal);
  const beat=g.kit?.heartbeat;
  ui.heartbeat.hidden=!beat?.turns||g.wait>0||stage==='critical';
  if(!ui.heartbeat.hidden){
   tell(ui.heartbeat,'HEART BEAT! · '+beat.turns+'회');
   if(rig.heartbeatAt!==beat.armedAt){
    rig.heartbeatAt=beat.armedAt;
    if(g.t-beat.armedAt<5){tone('heartbeat');vibrate([55,70,85])}
   }
  }
  ui.alert.hidden=stage!=='rush';
  if(!ui.alert.hidden){
   ui.alert.dataset.grade=grade;
   tell(ui.alert,grade==='메가급'||grade==='울트라급'?grade+' 폭주! 드랙 풀기':'⚠ 돌진! 드랙 풀기');
  }
 }
 function meter(el,pct,ms){
  const value=Math.round(Math.min(100,Math.max(0,pct))*100)/10000;
  el.style.transitionDuration=calm.matches?'0s':ms+'ms';
  el.style.transform='scaleX('+value+')';
 }
 const effects={
  soul:['영혼 흡수 성공 · MAX +500%','power'],soulMiss:['영혼 흡수 실패','miss'],
  lost:['놓침','snap'],caught:['+1','land'],snap:['로드 한도 초과 · 놓침','snap'],
  power:['파워후킹!','power'],moonMax:['MAX · 돌진 5초 봉쇄!','max'],electric:['전동릴 · 장력 0%','hook'],rewind:['세리의 시간 역행 · 장력 30%','hook'],
  max:['MAX!','max'],doubleMax:['더블 MAX!','max'],critical:['Critical hit!','max'],stun:['기절!','hook'],
  hookMiss:['파워후킹 미스','miss'],reelMiss:['릴링 미스','reelMiss'],heal:['체력 회복','hook']
 };
 function paintVitals(g){
  ui.vitals.hidden=!g.maxHealth;
  if(!g.maxHealth){tell(ui.limit,'');return}
  const tired=g.health<=g.maxHealth*.5;
  tell(ui.condition,tired?'내 체력 · 지침':'내 체력');
  tell(ui.health,Math.ceil(g.health)+'/'+g.maxHealth);
  tell(ui.energy,Math.ceil(g.energy)+'%');
  tell(ui.healthPercent,Math.ceil(100*g.health/g.maxHealth)+'%'+(g.kit?.maxReady?' · 다음 MAX':''));
  const overload=g.rushPower>g.limit;
  tell(ui.limit,'돌진 '+g.rushPower.toFixed(2)+' / 버티기 '+Math.floor(g.limit));
  ui.limit.classList.toggle('excess',overload);
 }
 function oceanStats(g,complete){
  if(g.caught.length!==rig.count){
   rig.count=g.caught.length;
   tell(ui.best,record());
   tell(ui.total,kg(T.weight(g.caught)));
   tell(ui.xp,'+'+T.rewardXp(g.caught)+(complete?'':' 예정'));
  }
  const wave=T.wave(g.t),seconds=Math.floor(g.t/T.rate);
  ui.wave.hidden=!wave;
  if(wave){
   const onset=seconds>=60?60:30;
   if(rig.wave!==onset){
    rig.wave=onset;
    tone('cast');tone('biteEcho',.17);tone('landHigh',.32);
    vibrate([70,65,100]);
   }
   tell(ui.wave,'빛의 물결! · 릴링·회수 +30% / 돌진 +20% · '+(onset+8-seconds)+'초');
  }
 }
 function paintHUD(){
  const g=game,stage=T.stage(g),count=g.caught.length,target=runTarget(),complete=count>=target;
  hudTick=g.t;hudHold=held;
  if(mode==='running')seaAudio?.danger(g.fish,g.tension);
  if(stage!==prevStage){
   if(stage==='warning'){tone('warning');vibrate(70)}
   dlg.dataset.stage=stage;prevStage=stage;
  }
  tell(ui.clock,timeText());tell(ui.goal,complete?'목표 달성':'목표 '+target+'마리');tell(ui.score,count+'마리');
  ui.clock.classList.toggle('urgent',T.ticks-g.t<=10*T.rate);
  if(ocean)oceanStats(g,complete);
  ui.score.classList.toggle('ready',complete);ui.goal.classList.toggle('ready',complete);
  paintVitals(g);
  fishLabel(ui.fish,g.fish,g.fish.doubleHit?'쌍걸이 · ':'');
  ui.second.hidden=!g.fish.secondFish;
  if(g.fish.secondFish)fishLabel(ui.second,g.fish.secondFish,'+ ');
  const critical=stage==='critical',retrieving=critical&&g.distance>0;
  const distance=Math.max(retrieving?.1:0,g.distance).toFixed(1)+'m';
  const progress=Math.min(100,Math.max(0,100*(1-g.distance/g.initial)));
  tell(ui.distance,distance+' · 회수 '+recovery.toFixed(1)+'m');
  tell(ui.pressure,Math.round(g.tension)+'%');
  tell(ui.landing,Math.min(retrieving?99:100,Math.round(progress))+'%');
  meter(ui.line,progress,retrieving||progress<=0||progress>=100?0:180);
  const immediate=g.t+1.9*T.rate<g.rewindUntil||g.tension<=0||g.tension>=92||g.t-g.arrived<.1*T.rate;
  const fast=held==='drag'||stage==='rush'||g.tension>=75;
  meter(ui.tension,g.tension,immediate?0:fast?55:165);
  fightCues(g,stage,distance);
  const cooldown=runCooldown(),ready=g.charge>=cooldown&&!g.wait&&!critical;
  const charge=Math.min(100,Math.floor(100*g.charge/cooldown));
  const holding=held==='reel'?'릴':held==='drag'?'드랙':'';
  const release=owner?.pointerType==='keyboard'?power.dataset.key+' 사용 가능':
   holding+(owner?.next?.action==='power'?' 떼면 발동':' 놓고 사용');
  power.setAttribute('aria-disabled',String(!ready));
  ui.charge.style.transform='scaleX('+charge/100+')';
  tell(powerLabel,critical?'자동 회수':g.wait?'대기':!ready?charge+'%':holding?release:'사용 가능');
  const autoSoul=g.config.rules>=18;
  ui.soul.hidden=!g.soul||autoSoul;
  ui.soul.disabled=ui.soul.hidden||!T.soulReady(g);
  ui.soulStatus.hidden=!g.soul||!autoSoul;
  if(!ui.soulStatus.hidden){
   const s=g.soul,proc=g.t<s.until;
   const note=proc?s.results.map(ok=>ok?'성공':'실패').join(' → '):
    s.attempts===2?'내 체력 70% 이하':s.attempts?'1회 남음':s.boost?'':'종료';
   ui.soulStatus.dataset.result=s.boost?'boost':proc?'miss':'';
   tell(ui.soulStatus,['자동 흡수',note,s.boost?'MAX 50%':''].filter(Boolean).join(' · '));
  }else if(!ui.soul.hidden){
   const s=g.soul;
   ui.soul.classList.toggle('boost',s.boost);
   const note=g.t<s.until?(s.success?'성공 · ':'실패 · '):s.boost?'MAX · ':'';
   tell(ui.soul.querySelector('small'),note+s.attempts+'/2');
  }
  if(g.flash&&g.flash!==prevFlash){
   const {key,name}=prevFlash=g.flash;
   const [message,cue]=effects[key]||['',''];
   const label=autoSoul&&key==='soul'?'영혼 흡수 성공 · MAX 50%':
    autoSoul&&key==='soulMiss'&&g.soul.boost?'2차 실패 · MAX 50% 유지':message;
   feedback.dataset.effect=key;
   tell(feedback,key==='caught'&&g.fish.doubleHit?'쌍걸이 +2':key==='lost'||key==='caught'?fishDisplayName(name)+' '+label:label);
   if(cue&&!(key==='caught'&&seaAudio?.landed(g.caught.slice(g.fish.doubleHit?-2:-1))))tone(cue);
   if(cue==='max')vibrate([65,40,90]);
   if(key==='caught')vibrate(42);
  }
  feedback.hidden=!feedback.textContent||!g.flash||g.t-g.flash.at>23;
 }
 // Both courses use the ordinary equipped angler, rod and crank. A legacy
 // ticket can predate the frozen angler snapshot. Art never affects replay.
 let rig;
 // A button can change between two simulation ticks. Follow the accepted
 // hold immediately, then follow the spool and the fish on each frame.
 function syncTrialReel(stage=T.stage(game)){
  if(game.wait)return syncFightReelSounds?.();
  const critical=stage==='critical';
  const drag=!critical&&(stage==='rush'||held==='drag');
  const wind=critical||(held==='reel'&&!game.reelMiss);
  syncFightReelSounds?.(rig.pose,clock/1000,drag,wind);
 }
 function initRig(){
  const angler=game.config.angler||hero(),gear=fishingGear(angler,spot);
  FightRig.prepareGear(gear,angler.hero);
  rig={angler,gear,pose:{age:0,crank:0,spool:0,run:0,load:0,slip:0,rpm:0},kick:0,time:0,count:-1,wave:0};
 }
 // The rod ends at the ripple. Draw the submerged line to the actual jaw
 // separately, so a fish can run and dive without lifting out of the water.
 function waterContact(w,h,t,reduced,stage){
  const g=game,rush=stage==='rush',dir=g.index%2?1:-1;
  if(g.wait||(ocean&&!rig.image.naturalWidth))return {x:w*.35,y:h*.53};
  const near=Math.max(0,Math.min(1,1-g.distance/g.initial));
  // Hold the swimming pose while letting the angler pull the fish closer.
  const frozen=g.t<g.rewindUntil&&stage!=='critical';
  const phase=rush?Math.max(0,Math.min(1,(t*T.rate-g.rush)/(g.until-g.rush))):0;
  if(!frozen||!rig.swim||rig.swim.fish!==g.fish)rig.swim={time:reduced?0:t,phase,fish:g.fish};
  const time=rig.swim.time,dive=reduced?0:Math.sin(Math.PI*rig.swim.phase);
  const len=ocean?Math.min(w*.68,h*.40,520)*(.79+.16*near+.08*dive):
   Math.min(w*.48,h*.31,260)*(.5+.43*near+.22*dive);
  const sway=ocean?.04*Math.sin(time*2.1):.085*Math.sin(time*1.3);
  const x=Math.max(len*.52,w*((ocean?.365:.335)+dir*(sway+.06*dive)));
  const water=h*(.495+.045*near);
  const y=water+len*((ocean?.35:.42)+.025*Math.sin(time*6)+.055*dive);
  const pitch=dir*(-.075+.065*Math.sin(time*4.6)+.16*Math.cos(rig.swim.phase*Math.PI)*dive);
  const height=ocean?len*rig.image.naturalHeight/rig.image.naturalWidth:len*252/408;
  const [jawX,jawY]=ocean?rig.jaw:darkFishPortrait.poses[g.index];
  // DarkSea.fish already translates its portrait to the jaw's vertical pivot.
  const dx=dir*(jawX-.5)*len,dy=ocean?(jawY-.5)*height:0;
  const mouth={x:x+dx*Math.cos(pitch)-dy*Math.sin(pitch),y:y+dx*Math.sin(pitch)+dy*Math.cos(pitch)};
  const at={x:Math.min(w*.45,x+(mouth.x-x)*.66),y:water};
  ctx.save();
  ctx.beginPath();ctx.rect(0,water,w,h-water);ctx.clip();
  // Let the moving surface highlights show through the fish, including
  // during a rush. The dark shoal stays deeper than the hooked fish.
  if(ocean){
   ctx.globalAlpha=.45+.06*near-.08*dive;
   ctx.translate(x,y);ctx.rotate(pitch);ctx.scale(dir,1);
   ctx.drawImage(rig.image,-len/2,-height/2,len,height);
  }else{
   for(let i=0;i<4;i++){
    const a=i%2?1:-1,u=reduced?.5:(time*.65+i*.31)%1;
    DarkSea.fish(ctx,x+a*w*(.17+.19*u),y+len*(.22+.16*Math.sin(i*2)),len*(.38-.18*u),
     (a>0?Math.PI:0)+a*.12,(g.index+i+1)%50,time,{alpha:.26*(1-u),reduced,bite:rush});
   }
   ctx.globalAlpha=.49+.06*near-.08*dive;
   DarkSea.fish(ctx,x,y,len,pitch+(dir<0?Math.PI:0),g.index,time,{reduced,bite:rush||stage==='warning'});
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle='rgba(165,233,247,.32)';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(at.x,at.y);ctx.lineTo(mouth.x,mouth.y);ctx.stroke();
  if(rush&&!reduced){
   ctx.fillStyle='#dcf8ff';
   for(let i=0;i<18;i++){
    const u=(i*.618+time*1.8)%1,span=Math.min(w,h)*.17;
    const sx=span*(i%2?-1:1)*(.12+.88*u);
    const sy=Math.sin(u*Math.PI)*span*(.12+.06*(i%7));
    ctx.globalAlpha=1-u;ctx.beginPath();ctx.arc(at.x+sx,at.y-sy,1+i%3*.54,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.restore();
  return at;
 }
 function drawFight(w,h,t,reduced){
  const g=game,{pose,gear,angler}=rig;
  const dt=Math.max(.001,Math.min(.08,t-rig.time)||.016);rig.time=t;
  if(rig.fish!==g.fish){
   rig.fish=g.fish;pose.age=0;rig.kick=0;
   if(ocean){
    rig.image=BabaArt.image(OceanFish.url(g.fish.name));
    rig.jaw=OceanFish.pose(g.fish.name);
   }
  }
  if(rig.flash!==g.flash){
   rig.flash=g.flash;
   if(!reduced&&['power','moonMax','max','doubleMax','critical'].includes(g.flash?.key)&&g.t-g.flash.at<6)rig.kick=1;
  }
  const stage=T.stage(g),rush=stage==='rush',drag=!g.wait&&g.mode===2;
  const reel=!g.wait&&g.mode===1&&!g.reelMiss,critical=stage==='critical';
  const at=waterContact(w,h,t,reduced,stage);
  const time=reduced?0:t;
  const motionDt=ocean&&reel&&T.wave(g.t)?dt*1.3:dt;
  animateRodMotion(pose,motionDt,time,gear,g.wait?0:g.tension,rush?1.5:0,
   drag,reel,critical,rig.kick,(at.x/w-.5)*2);
  syncTrialReel(stage);
  rig.kick=Math.max(0,rig.kick-dt*2.3);
  const frame={ctx,span:Math.min(w,h),time,drag,critical,splashes:[],heartbeat:g.wait||critical?null:g.kit?.heartbeat,
   glow:Math.min(1,(g.glow||0)/(12*T.rate)),burst:g.flash?.key==='doubleMax'&&g.t-g.flash.at<12};
  paintFirstPerson(ctx,w,h,time,pose,gear,angler,at,at,null,frame);
  if(!g.wait&&!critical&&g.t<g.rewindUntil)SeriRewind.draw(ctx,w,h,2-(g.rewindUntil-g.t)/T.rate,reduced);
 }
 function render(now){
  if(!dlg.open)return;
  frame=requestAnimationFrame(render);
  if(document.hidden||mode==='paused'||mode==='confirm')return;
  advance(now);
  const active=mode==='running',reduced=calm.matches;
  if(active&&!reduced){
   // Preserve the fractional frame on 90/120 Hz displays, but drop missed frames.
   if(now+2<nextPaint)return;
   const period=1000/60;
   nextPaint=(now-nextPaint>=period?now:nextPaint)+period;
  }else{
   nextPaint=-Infinity;
   if(now-drawAt<(active?32:reduced?500:62))return;
  }
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  if(w!==cw||h!==ch){
   const scale=Math.min(devicePixelRatio||1,1.6,Math.sqrt(2000000/(w*h)));
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
   ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);cw=w;ch=h;
  }
  sceneTime+=Math.min(100,now-drawAt)/1000;drawAt=now;
  if(ocean)OceanScene.draw(ctx,w,h,sceneTime,{reduced,fight:active,wave:active&&T.wave(game.t)});
  else{
   DarkSea.draw(ctx,w,h,sceneTime,{reduced,fight:active,intensity:active?1:.7});
   SailingShip.bow(ctx,w,h,'darkSea',active);
  }
  if(mode==='intro'){
   const event=eventHere();
   tell(go,startLabel(event));
   if(event)SailingShip.guests(ctx,w,h,spot,{castY:h*.6},reduced?0:sceneTime);
  }
  if(active){
   const t=reduced?game.t/T.rate:clock/1000;
   drawFight(w,h,t,reduced);
   if(game.t!==hudTick||held!==hudHold)paintHUD();
  }
 }
 // The timed engine spawns an already-hooked fish. Never score the inter-fish wait.
 battleMusic?.attach(()=>{
  if(!dlg.open||!game||!['running','paused','confirm'].includes(mode))return null;
  return {fish:game.wait||game.t>=T.ticks?null:game.fish,paused:mode!=='running'};
 });
 return {open};
}
