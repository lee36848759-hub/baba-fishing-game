// The clock and controls run entirely on this device. The server replays the
// changes in input at settlement, including all missed or broken lines.
function setupDarkTrip({storage,api,member,hero,bindings,quota,onClose,tone,vibrate,
 oceanBest=()=>0,fishingGear,animateRodMotion,paintFirstPerson}){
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
    <div><small>남은 시간</small><b data-part="clock">02:00</b></div>
    <div class="ds-goal"><small data-part="goal"></small><b data-part="score"></b></div>
    <div data-part="weight" hidden><small>총무게</small><b data-part="total"></b></div>
    <div class="ds-record" data-part="stats" hidden>
     <span>이달 최고 <strong data-part="best"></strong></span><span>상위 2마리 경험치 <strong data-part="xp"></strong></span>
    </div>
    <button data-part="pause" aria-label="일시정지">Ⅱ</button>
    <div class="ds-health" data-part="vitals" hidden>
     <div><span data-part="condition">내 체력</span><b data-part="health"></b><div><i data-part="healthBar"></i></div></div>
     <div><span>물고기 체력</span><b data-part="energy"></b><div><i data-part="energyBar"></i></div></div>
    </div>
    <div data-part="wave" role="status" hidden></div>
   </div>
   <div class="ds-feedback" role="status"></div>
   <div class="ds-tackle">
    <div class="ds-signal" data-part="signal"></div>
    <div class="ds-meters">
     <span class="ds-names"><span data-part="fish"></span><span data-part="second" hidden></span></span><b data-part="distance"></b>
     <div><i data-part="line"></i></div>
     <span>장력 <small data-part="limit"></small></span><b data-part="pressure"></b>
     <div><i data-part="tension"></i></div>
    </div>
    <div class="ds-controls">
     <button data-input="drag">드랙<small></small></button>
     <button data-input="power">파워후킹<small></small></button>
     <button data-part="soul" hidden aria-keyshortcuts="1" title="영혼 흡수 · 50% 확률 · 물고기마다 2회 · 단축키 1">영혼 흡수<small></small></button>
     <button data-input="reel">릴링<small></small></button>
    </div>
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
 let owner=null,held=null,pulse=0,tap=0;
 const tell=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 function fishLabel(el,fish,prefix=''){
  const grade=RPG.rushGrade(fish)||(fish.champion?'챔피언':'');
  if(el.dataset.grade!==grade)el.dataset.grade=grade;
  tell(el,prefix+(grade?grade+' · ':'')+fishDisplayName(fish.name));
 }
 let game,trace,clock,last,mode,pending,storageKey,frame,prevStage,prevFlash,confirmed;
 let drawAt=-Infinity,nextPaint=-Infinity,sceneTime=0,cw=0,ch=0,hudTick,hudHold;
 function save(value){
  pending=value;
  try{if(value)session().setItem(storageKey,JSON.stringify(value));else session().removeItem(storageKey)}catch{}
 }
 function clear(){
  owner=held=null;pulse=tap=0;
  for(const b of controls)b.classList.remove('down');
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
  if(mode==='busy'||mode==='running')return;
  cancelAnimationFrame(frame);clear();mode='closed';dlg.close();onClose(confirmed);
 }
 function intro(){
  if(ocean){
   screen('intro','LV. 140   /   참치와 새치 40종',title,
    '북극성을 따라 항해하던 밤, 대양 한가운데 빛나는 길이 나타났습니다. 가까이 다가가니 참치와 새치가 떼 지어 만든 물결이었습니다.\n\n'+
    '챔피언 '+Math.round(T.championChance*100)+'% · 메가급 '+Math.round(T.megaChance*100)+'% · 울트라급 '+Math.round(T.ultraChance*100)+'%\n'+
    T.duration+'초 안에 '+T.target+'마리 이상 잡고 총무게에 도전하세요.\n'+
    '등급이 가장 높은 두 마리의 경험치를 받습니다. '+T.target+'마리 미만은 보상이 없습니다.\n'+
    '30초와 60초에 빛의 물결이 8초간 일어납니다. 드랙으로 돌진을 막고 릴을 감으세요. 일시정지는 할 수 없습니다.\n\n'+
    (best?'이달 최고 기록  ·  '+record():'이달의 최고 기록에 도전하세요.'),'출조 시작 · 1회',begin);
   return;
  }
  screen('intro','LV. 97   /   소형 포식어 50종','암흑의 공포',
   '2분 동안 '+T.target+'마리 이상 잡으세요. 평균 '+(T.duration/T.target)+'초에 1마리꼴입니다.\n'+
   '성공 시 기본 경험치 +'+T.successXp+' (마릿수·등급 무관)\n'+
   '잊혀진 낚시도서 착용 시 일반 낚시와 합산해 5마리마다 추가 경험치를 받습니다.\n'+
   (T.target-1)+'마리 이하이거나 포기하면 보상이 없습니다.\n\n'+
   '챔피언 '+Math.round(T.championChance*100)+'% · 메가급 '+Math.round(T.megaChance*100)+'% · 울트라급 '+T.ultraChance*100+'%\n'+
   '돌진력 '+T.rushMultiplier+'배 · 돌진 0.4초 전 예고가 뜨면 드랙을 누르세요.\n물고기를 놓쳐도 도전은 계속됩니다.\n\n달빛 비늘 확정 보상\n'+T.target+'~7마리 1개 · 8~11마리 2개 · 12마리 이상 3개',
   '출조 시작 · 1회',begin);
 }
 function open(point='darkSea'){
  if(dlg.open)return;
  ocean=point==='oceanLight';
  spot=dlg.dataset.spot=ocean?'oceanLight':'darkSea';
  T=ocean?OceanTrial:DarkTrial;
  title=ocean?'대양을 가르는 빛':'암흑의 공포';
  best=ocean?oceanBest():0;
  dlg.setAttribute('aria-label',title);
  ui.pause.hidden=ocean;ui.stats.hidden=ui.weight.hidden=!ocean;ui.wave.hidden=true;
  storageKey='baba.'+spot+'.'+member()+'.'+hero().hero;
  pending=null;confirmed=null;game=null;drawAt=nextPaint=-Infinity;
  try{pending=JSON.parse(session().getItem(storageKey)||'null')}catch{}
  dlg.showModal();
  if(pending?.finish)screen('resume',title,'결과 확인 대기 중','이전 출조를 정산합니다. 추가 출조 횟수는 사용하지 않습니다.','결과 확인',finish);
  else if(ocean&&pending?.playId&&pending.checkpoint)begin();
  else if(pending?.playId)screen('resume',title,'출조 요청 확인','이전 요청으로 이어서 시작합니다.','이어서 시작',begin);
  else intro();
  frame=requestAnimationFrame(render);
 }
 async function begin(){
  if(!pending&&!RPG.tackleReady(hero())){
   screen('error',title,'장비 확인',RPG.tackleMessage,null,null);return;
  }
  if(!pending)save({playId:crypto.randomUUID()});
  screen('busy',title,'출조 준비 중','물고기 떼가 다가옵니다.',null,null,null);
  tone('cast');
  try{
   const data=await api('start',{location:spot,darkRules:T.rules,playId:pending.playId});
   quota(data);game=T.create(data.catch.dark);trace=[];clock=0;
   // Reopening the same tab resumes its elapsed time, including missed fish.
   if(pending.checkpoint){
    const point=pending.checkpoint;
    if(Number.isInteger(point.t)&&point.t>=0&&point.t<T.ticks&&Array.isArray(point.trace)){
     let pos=0;
     while(game.t<point.t){
      const input=point.trace[pos];
      if(input?.[0]===game.t){T.step(game,input[1]);pos++}
      else T.step(game);
     }
     trace=point.trace;clock=game.t*1000/T.rate;
    }
   }
   if(ocean){
    best=data.oceanBest??best;
    initOceanRig();
    checkpoint();
   }
   prevFlash=prevStage=null;feedback.textContent='';
   for(const b of buttons)b.querySelector('small').textContent=bindings[b.dataset.input].replace(/^Key/,'');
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
  if(ocean)advance(last);
  if(mode==='running')paintHUD();
 }
 // Runs started before the six-fish update retain their original goal.
 const runTarget=()=>game.config.target??(game.config.v===1?5:T.target);
 const runCooldown=()=>game.config.cooldown??(game.config.v===1?T.legacyCooldown:T.cooldown);
 function checkpoint(){
  save({playId:pending.playId,startedAt:pending.startedAt??Date.now(),checkpoint:{t:game.t,trace}});
 }
 function pause(){
  if(mode!=='running')return;
  advance(performance.now());
  if(mode!=='running')return;
  // Ocean runs continue while a mobile browser is suspended. Never retain
  // a pressed button across an interruption or grant extra fishing time.
  if(ocean){clear();checkpoint();return}
  save({playId:pending.playId,checkpoint:{t:game.t,trace}});
  screen('paused','암흑의 공포 · '+game.caught.length+'마리 / 목표 '+runTarget()+'마리','일시정지',
   '남은 시간 '+timeText()+'\n지금 포기하면 잡은 물고기와 보상을 잃습니다.',
   '계속하기',resume,'포기하기',()=>settle(true));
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
   const {count,catches,xp,bookXp=0,completed,championWear,rodWear=championWear}=result;
   const xpText='경험치 +'+xp+(bookXp?' (기본 +'+(xp-bookXp)+' · 도서 +'+bookXp+')':'');
   const wear=rodWear===championWear?'로드와 릴 내구도 각각 −'+championWear:
    (rodWear?'로드 −'+rodWear:'로드 추가 감소 없음')+' · 릴 −'+championWear;
   const sixth=!ocean&&T.sixTime(result.sixTicks);
   tone(completed?'landHigh':'lost');
   if(ocean){
    const updated=completed&&result.totalWeight>previous&&result.totalWeight>=result.oceanBest;
    best=result.oceanBest??best;
    screen('result',title+' · '+count+'마리 / 목표 '+goal+'마리',
     completed?(updated?'이달 신기록!':'도전 완료'):'도전 실패',
     (completed?'총무게 '+kg(result.totalWeight)+'\n'+xpText+' · 상점에서 '+count+'마리를 정산하세요.':goal+'마리 미만으로 기록과 보상이 없습니다.')+
     '\n이달 최고 기록 '+record()+(championWear?'\n챔피언 파이팅 · '+wear:''),
     '메인으로',close,null);
   }else screen('result','암흑의 공포 · '+(abandoned?'출조 포기':count+'마리 / 목표 '+goal+'마리'),
    completed?'도전 완료':'도전 실패',
    (completed?(sixth?'6마리 달성 시간 '+sixth+'\n':'')+xpText+' · 미정산 물고기 '+count+'마리\n상점에서 물고기를 정산할 수 있습니다.':
     (abandoned?'출조를 포기했습니다.':goal+'마리 이상 잡아야 완료됩니다.')+'\n물고기와 보상, 도감 기록을 얻지 못했습니다.')+
     (championWear?'\n챔피언 파이팅 · '+wear:''),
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
 function advance(now){
  if(mode!=='running')return;
  clock+=Math.max(0,now-last);last=Math.max(last,now);
  if(ocean)clock=Math.max(clock,Date.now()-pending.startedAt);
  const target=Math.min(T.ticks,Math.floor(clock*T.rate/1000));
  if(game.t>=target)return;
  const control=held==='drag'?2:held==='reel'?1:0;
  while(game.t<target){
   // A quick tap and a new hold can land in the same simulation tick.
   // Finish the tap first so replay never receives combined actions.
   const bits=pulse||control||tap;pulse=tap=0;
   if(bits!==game.mode)trace.push([game.t,bits]);
   T.step(game,bits);
  }
  if(game.t===T.ticks)settle(false);
  else if(ocean&&game.t-pending.checkpoint.t>=T.rate)checkpoint();
 }
 const powerReady=()=>!pulse&&game.charge>=runCooldown()&&!game.wait&&T.stage(game)!=='critical';
 function input(id,control,{pointerType,target,touch,completed}={},now=performance.now()){
  if(mode!=='running'||(control?owner!==null:!owner||owner.id!==id))return false;
  advance(now);if(mode!=='running')return false;
  if(control){
   if(control==='power'){
    if(!powerReady())return false;
    pulse=4;
   }else if(control==='soul'){
    if(pulse||!T.soulReady(game))return false;
    pulse=8;
   }
   owner={id,pointerType,target,touch,tick:game.t,start:clock};held=control;
  }else{
   // Sample a completed short hold once if it fell entirely between two
   // 50 ms ticks. A new active control or a hook always takes priority.
   if(completed&&owner.tick===game.t&&clock>owner.start&&(held==='drag'||held==='reel'))
    tap=held==='drag'?2:1;
   owner=held=null;
  }
  for(const b of controls)b.classList.toggle('down',held===(b.dataset.input||b.dataset.part));
  return true;
 }
 // WebViews may lose the release when capture fails or a finger leaves
 // the button. A new primary pointer of the same type starts a new gesture.
 // A second finger can take over only on a normal lift of the first.
 // The candidate belongs to that hold, so clearing it also cancels the switch.
 function release(id,completed){
  if(!owner)return;
  if(owner?.next?.id===id){owner.next=null;return}
  if(owner.id!==id)return;
  const next=completed&&owner.next,now=performance.now();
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
  if(owner.next?.touch!=null&&!active(owner.next.touch))owner.next=null;
  if(owner.touch!=null&&!active(owner.touch))release(owner.id,completed&&owner.next?.touch!=null);
 }
 for(const type of ['touchend','touchcancel'])window.addEventListener(type,endTouches,{capture:true,passive:true});
 for(const b of controls){
  const action=b.dataset.input||b.dataset.part;
  b.onpointerdown=e=>{
   if(e.button!==0)return;
   e.preventDefault();
   if(typeof owner?.id==='number'&&(owner.id===e.pointerId||
      e.isPrimary&&e.pointerType&&owner.pointerType===e.pointerType))input(owner.id);
   if(owner?.next?.id===e.pointerId)owner.next=null;
   if(owner?.pointerType==='touch'&&e.pointerType==='touch'&&!owner.next&&
      (held==='drag'||held==='reel')&&action!==held&&action!=='soul'){
    advance(performance.now());
    if(!owner||game.wait||game.critical||(action==='power'&&!powerReady()))return;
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
  if(mode!=='running'||e.ctrlKey||e.altKey||e.metaKey)return;
  const control=e.code==='Digit1'?'soul':['drag','reel','power'].find(k=>bindings[k]===e.code);
  if(control){e.preventDefault();if(!e.repeat)input(e.code,control)}
 });
 dlg.addEventListener('keyup',e=>input(e.code,null,{completed:true}));
 ui.pause.onclick=pause;
 dlg.addEventListener('cancel',e=>{
  e.preventDefault();
  if(mode==='running')pause();
  else if(mode==='paused')resume();
  else close();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 window.addEventListener('blur',pause);
 window.addEventListener('pagehide',pause);
 function timeText(){
  const n=Math.ceil((T.ticks-game.t)/T.rate);
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 }
 const signals={reel:'릴링으로 끌어당기세요',warning:'돌진 예고 · 드랙 준비!',rush:'돌진! 드랙을 누르세요',next:'다음 공격 준비',stun:'기절 · 지금 릴링!',critical:'자동 회수 중'};
 const effects={
  soul:['영혼 흡수 성공 · MAX +500%','power'],soulMiss:['영혼 흡수 실패','miss'],
  lost:['놓침','snap'],caught:['+1','land'],snap:['로드 한도 초과 · 놓침','snap'],
  power:['파워후킹!','power'],moonMax:['MAX · 돌진 5초 봉쇄!','max'],electric:['전동릴 · 장력 0%','hook'],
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
  ui.healthBar.style.transform='scaleX('+(g.health/g.maxHealth)+')';
  ui.healthBar.style.background=tired?'#ffa778':'#7af5ba';
  ui.energyBar.style.transform='scaleX('+(g.energy/100)+')';
  const overload=g.rushPower>g.limit;
  tell(ui.limit,'· 돌진 '+g.rushPower.toFixed(2)+' / 버티기 '+Math.floor(g.limit));
  ui.limit.classList.toggle('excess',overload);
 }
 function oceanStats(g,complete){
  if(g.caught.length!==rig.count){
   rig.count=g.caught.length;
   ui.score.classList.toggle('ready',complete);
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
  if(stage!==prevStage){
   if(stage==='warning'){tone('warning');vibrate(70)}
   dlg.dataset.stage=stage;prevStage=stage;tell(ui.signal,signals[stage]);
  }
  tell(ui.clock,timeText());tell(ui.goal,complete?'목표 달성':'목표 '+target+'마리');tell(ui.score,count+'마리');
  if(ocean)oceanStats(g,complete);
  else ui.score.classList.remove('ready');
  paintVitals(g);
  fishLabel(ui.fish,g.fish,g.fish.doubleHit?'쌍걸이 · ':'');
  ui.second.hidden=!g.fish.secondFish;
  if(g.fish.secondFish)fishLabel(ui.second,g.fish.secondFish,'+ ');
  tell(ui.distance,Math.max(0,Math.ceil(g.distance))+' m');
  tell(ui.pressure,Math.floor(g.tension)+'%');
  ui.line.style.transform='scaleX('+Math.min(1,Math.max(0,1-g.distance/g.initial))+')';
  ui.tension.style.transform='scaleX('+Math.min(1,g.tension/100)+')';
  ui.tension.style.background=g.tension>70?'#ff6562':'#ffd384';
  const power=buttons[1],cooldown=runCooldown(),ready=g.charge>=cooldown&&!g.wait&&stage!=='critical';
  const release=held==='reel'?'릴 놓고 사용':held==='drag'?'드랙 놓고 사용':'';
  power.classList.toggle('ready',ready&&!held);ui.goal.classList.toggle('ready',complete);
  const remaining=Math.ceil((cooldown-g.charge)/T.rate);
  const status=stage==='critical'?'자동 회수':g.wait?'대기':ready?(g.kit?.maxReady?'MAX 확정':'사용 가능'):remaining+'초';
  tell(power.querySelector('small'),ready&&release?release:status+' · '+bindings.power.replace(/^Key/,''));
  ui.soul.hidden=!g.soul;
  if(g.soul){
   const s=g.soul;
   ui.soul.disabled=!T.soulReady(g);
   ui.soul.classList.toggle('boost',s.boost);
   const note=g.t<s.until?(s.success?'성공':'실패'):s.boost?'MAX':'1번';
   tell(ui.soul.querySelector('small'),note+' · '+s.attempts+'/2');
  }
  if(g.flash&&g.flash!==prevFlash){
   const {key,name}=prevFlash=g.flash;
   const [label,cue]=effects[key]||['',''];
   feedback.dataset.effect=key;
   tell(feedback,key==='caught'&&g.fish.doubleHit?'쌍걸이 +2':key==='lost'||key==='caught'?fishDisplayName(name)+' '+label:label);
   if(cue)tone(cue);
   if(cue==='max')vibrate([65,40,90]);
   if(key==='caught')vibrate(42);
  }
  feedback.hidden=!feedback.textContent||!g.flash||g.t-g.flash.at>23;
 }
 function drawFight(w,h,t,reduced){
  const g=game;if(g.wait)return;
  const stage=T.stage(g),rush=stage==='rush',alert=stage==='warning';
  const near=Math.max(0,1-g.distance/g.initial),side=g.index%2?-1:1;
  // Interpolate the pose between replay ticks without advancing the engine.
  const tick=t*T.rate;
  const p=rush?(tick-g.rush)/(g.until-g.rush):0,leap=reduced?0:Math.sin(Math.PI*p);
  const strike=reduced?0:Math.min(1,(tick-g.arrived)/12);
  const x=w*(.5+side*(.035+.12*Math.sin(t*1.3)+.17*(1-strike)-leap*.13));
  const y=h*(.49+.092*near+.04*leap),len=Math.min(w*.48,h*.31,260)*(.5+.43*near+.37*leap);
  const fy=y-h*.10*leap+(reduced?0:Math.sin(t*6)*len*.032);
  const facing=side===1?Math.PI:0;
  ctx.save();
  for(let i=0;i<3;i++){
   ctx.beginPath();ctx.ellipse(x,y+len*.12,len*(.48+i*.17),len*(.054+i*.04),0,0,Math.PI*2);
   ctx.strokeStyle='rgba(165,229,255,'+(.74-i*.21)+')';ctx.lineWidth=1.5;ctx.stroke();
  }
  for(let i=0;i<4;i++){
   const a=(i%2?1:-1),u=reduced?.5:(t*.65+i*.31)%1;
   DarkSea.fish(ctx,x+a*w*(.17+.19*u),y+len*(.18*Math.sin(i*2)-.04),len*(.38-.18*u),
    (a>0?Math.PI:0)+a*.12,(g.index+i+1)%50,t,{alpha:.5*(1-u),reduced,bite:rush});
  }
  const angle=facing+(reduced?0:side*(Math.sin(t*4)*.12+Math.cos(p*Math.PI)*leap*.62));
  DarkSea.fish(ctx,x,fy,len,angle,g.index,t,{reduced,bite:rush||alert});
  const mouth=len*(darkFishPortrait.poses[g.index][0]-.5);
  const tx=w*.82,ty=h*(.54+.055*leap),mx=x+Math.cos(angle)*mouth,my=fy+Math.sin(angle)*mouth;
  ctx.beginPath();ctx.moveTo(mx,my);ctx.quadraticCurveTo((tx+mx)/2,my+(rush?0:h*.05),tx,ty);
  ctx.lineWidth=1.3;ctx.strokeStyle=alert||rush?'#ffaf82':'#cbeaffcc';ctx.stroke();
  const rod=ctx.createLinearGradient(tx,ty,w,h);
  rod.addColorStop(0,'#b4e6ff');rod.addColorStop(.27,'#0a203d');rod.addColorStop(.32,'#ffa758');rod.addColorStop(.38,'#203a52');rod.addColorStop(1,'#070d1a');
  ctx.beginPath();ctx.moveTo(tx,ty);ctx.quadraticCurveTo(w*.99,h*.52,w*1.03,h*.95);
  ctx.lineWidth=Math.min(7,w*.011);ctx.strokeStyle=rod;ctx.stroke();
  ctx.beginPath();ctx.arc(tx,ty,3,0,Math.PI*2);ctx.strokeStyle='#91cdea';ctx.lineWidth=2;ctx.stroke();
  if(!reduced){
   ctx.fillStyle='#dcf8ff';
   for(let i=0;i<(rush?32:10);i++){
    const u=(i*.177+t*1.8)%1,dx=(i%2?1:-1)*len*(.26+u*.55);
    const dy=Math.sin(u*Math.PI)*len*(rush?.44:.15)*(.4+.6*(i%7)/7);
    ctx.beginPath();ctx.arc(x+dx,y+len*.1-dy,1+i%3*.54,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.restore();
 }
 // The ocean uses the equipped angler and the same hand, reel and rod
 // animation as a normal cast. No drawing state is part of a server replay.
 let rig;
 function initOceanRig(){
  const angler=game.config.angler,gear=fishingGear(angler,spot);
  FightRig.prepareGear(gear,angler.hero);
  rig={angler,gear,pose:{age:0,crank:0,spool:0},kick:0,time:0,count:-1,wave:0};
 }
 function oceanContact(w,h,t,reduced,rush){
  const g=game,img=rig.image;
  const near=Math.max(0,Math.min(1,1-g.distance/g.initial));
  const side=g.index%2?1:-1;
  const phase=rush?(t*T.rate-g.rush)/(g.until-g.rush):0;
  const leap=reduced?0:Math.sin(Math.PI*phase);
  const len=Math.min(w*.68,h*.44,520)*(.79+.16*near+.08*leap);
  const x=w*.4+len*(reduced?0:.055*Math.sin(t*2.1)+side*.05*leap);
  const water=h*(.51+.045*near),at={x,y:water+len*.09};
  if(g.wait||!img.naturalWidth)return {at,mouth:at};
  const height=img.naturalHeight*len/img.naturalWidth;
  const angle=side*(reduced?-.1:-.11+Math.sin(t*4.6)*.08-.34*Math.cos(phase*Math.PI)*leap);
  const y=water+len*(reduced?0:Math.sin(t*6)*.028-leap*.24);
  const [jawX,jawY]=rig.jaw,dx=(jawX-.5)*len*side,dy=(jawY-.5)*height;
  const mouth={x:x+dx*Math.cos(angle)-dy*Math.sin(angle),y:y+dx*Math.sin(angle)+dy*Math.cos(angle)};
  ctx.save();
  ctx.translate(x,y);ctx.rotate(angle);ctx.scale(side,1);
  ctx.shadowColor='#041c49bf';ctx.shadowBlur=8;ctx.shadowOffsetY=5;
  ctx.drawImage(img,-len/2,-height/2,len,height);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle='#cefbff';ctx.fillStyle='#f4feff';
  for(let i=0;i<3;i++){
   const u=reduced?i/3:(t*.87+i/3)%1;
   ctx.globalAlpha=(1-u)*.8;
   ctx.beginPath();ctx.ellipse(x,at.y,len*(.36+u*.24),len*(.035+.056*u),0,0,Math.PI);ctx.stroke();
  }
  if(!reduced){
   const wave=T.wave(g.t);
   for(let i=0;i<(wave?56:rush?36:15);i++){
    const u=(i*.618+t*1.63)%1;
    const sx=len*(i%2?-1:1)*(.2+u*.31+(i%5)*.026);
    const sy=Math.sin(u*Math.PI)*len*(wave?.36:rush?.28:.13)*(.39+(i%7)*.1);
    ctx.globalAlpha=1-u;ctx.beginPath();ctx.arc(x+sx,at.y-sy,1+i%3*.58,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.restore();
  return {at,mouth};
 }
 function drawOceanFight(w,h,t,reduced){
  const g=game,{pose,gear,angler}=rig;
  const dt=Math.max(.001,Math.min(.08,t-rig.time)||.016);rig.time=t;
  if(rig.fish!==g.fish){
   rig.fish=g.fish;rig.image=BabaArt.image(OceanFish.url(g.fish.name));
   rig.jaw=OceanFish.pose(g.fish.name);pose.age=0;rig.kick=0;
  }
  if(rig.flash!==g.flash){
   rig.flash=g.flash;
   if(!reduced&&['power','moonMax','max','doubleMax','critical'].includes(g.flash?.key)&&g.t-g.flash.at<6)rig.kick=1;
  }
  const stage=T.stage(g),rush=stage==='rush',drag=!g.wait&&g.mode===2;
  const reel=!g.wait&&g.mode===1&&!g.reelMiss,critical=stage==='critical';
  const {at,mouth}=oceanContact(w,h,t,reduced,rush);
  const time=reduced?0:t;
  const motionDt=reel&&T.wave(g.t)?dt*1.3:dt;
  animateRodMotion(pose,motionDt,time,gear,g.wait?0:g.tension,rush?1.5:0,
   drag,reel,critical,rig.kick,(mouth.x/w-.5)*2);
  rig.kick=Math.max(0,rig.kick-dt*2.3);
  const frame={ctx,span:Math.min(w,h),time,drag,critical,splashes:[],
   glow:Math.min(1,(g.glow||0)/(12*T.rate)),burst:g.flash?.key==='doubleMax'&&g.t-g.flash.at<12};
  paintFirstPerson(ctx,w,h,time,pose,gear,angler,at,mouth,null,frame);
 }
 function render(now){
  if(!dlg.open)return;
  frame=requestAnimationFrame(render);
  if(document.hidden)return;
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
   DarkSea.draw(ctx,w,h,sceneTime,{reduced,intensity:active?1:.7});
   SailingShip.bow(ctx,w,h,'darkSea',active);
  }
  if(active){
   const t=reduced?game.t/T.rate:clock/1000;
   if(ocean)drawOceanFight(w,h,t,reduced);else drawFight(w,h,t,reduced);
   if(game.t!==hudTick||held!==hudHold)paintHUD();
  }
 }
 return {open};
}
