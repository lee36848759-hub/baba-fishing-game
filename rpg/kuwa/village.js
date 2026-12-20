'use strict';
const KuwaVillage=(()=>{
 function setup({BABA,RPG,tone,vibrate,quota,refreshQuota}){
  const $=id=>document.getElementById(id);
  const npc=document.createElement('button');
  npc.id='kuwaElder';npc.type='button';npc.hidden=true;
  npc.setAttribute('aria-haspopup','dialog');npc.setAttribute('aria-controls','kuwaVillage');
  npc.innerHTML='<img loading="lazy" alt="" src="rpg/kuwa/elder.webp"><span>이장님 · 새총 도전</span>';
  $('islandStage').append(npc);
  const dialog=document.createElement('dialog');
  dialog.id='kuwaVillage';dialog.setAttribute('aria-labelledby','kuwaTitle');
  dialog.innerHTML=`
   <header><div><small>Lv.130　쿠와섬 선착장</small><h2 id="kuwaTitle">쿠와섬의 비밀</h2></div>
    <button type="button" id="kuwaClose">닫기</button></header>
   <section class="ku-story">
    <img src="rpg/kuwa/elder.webp" alt="쿠와섬 이장님" loading="lazy">
    <div><b>“우리 마을 사람들만 입질이 온다고?”</b>
    <p>극해를 건너느라 고생했겠구먼. 여기선 쿠와 씨앗으로 만든 지그만 통한다네. 저 큰 나무의 열매는 빨강쿠와새만 딸 수 있지.</p></div>
   </section>
   <div class="ku-stock"><span>출조권 <b id="kuwaTrips"></b></span><span>열매 <b id="kuwaFruitCount"></b></span><span>쿠와 지그 <b id="kuwaJigCount"></b></span></div>
   <p class="ku-orders">30초 안에 새총 8발로 열매를 문 새 5마리를 맞히세요. 빈 부리의 새를 맞히면 무리가 돌진해 실패해요.</p>
   <button type="button" id="kuwaPlay">새총 도전 · 출조권 1장<span>열매 5개 획득 · 다섯 번째 명중까지 월간 최단 시간 도전</span></button>
   <div class="ku-card">
    <img alt="" src="rpg/kuwa/kuwaJig.webp" loading="lazy">
    <div><b>쿠와 지그 2개</b><small>선착장 낚시 2회분</small></div><button id="kuwaTrade" type="button">열매 5개 교환</button>
   </div>
   <div class="ku-card">
    <img alt="" src="rpg/kuwa/kuwaPendant.webp" loading="lazy">
    <div><b>쿠와새 팬던트</b><small>쿠와섬 경험치·코인 2배<br>캐릭터당 한 번 제작</small></div><button id="kuwaCraft" type="button">열매 100개 제작</button>
   </div>
   <div class="ku-card ku-relic">
    <img alt="" src="rpg/kuwa/kuwaTreasure.webp" loading="lazy">
    <div><b>쿠와섬의 지그 · 낚시 보물</b><small>영구 장신구 · 전 포인트 쌍걸이 30%, 코인 +20%</small></div>
   </div>
   <div id="kuwaMessage" role="status" aria-live="polite"></div>
   <button type="button" id="kuwaRetry" hidden>다시 연결</button>
   <button type="button" id="kuwaReturn">선착장으로</button>`;
  document.body.append(dialog);
  const message=$('kuwaMessage'),close=$('kuwaClose'),play=$('kuwaPlay'),trade=$('kuwaTrade'),craft=$('kuwaCraft'),retry=$('kuwaRetry');
  const main=$('start');
  const link=document.createElement('button');
  link.id='kuwaVisit';link.type='button';link.hidden=true;
  main.before(link);
  let busy=false,pending=null;
  function here(){
   return $('location').value==='kuwaIsland'&&BABA.hero()&&RPG.level(BABA.hero())>=130;
  }
  function sync(){
   const visible=!!here();
   npc.hidden=link.hidden=!visible;
   if(!visible)return;
   const c=BABA.hero(),fruit=c.bag.kuwaFruit||0,jigs=c.bag.kuwaJig||0;
   if(pending&&pending.expectedHero!==c.hero)pending=null;
   link.textContent='이장님 · 새총 도전　열매 '+fruit+' / 지그 '+jigs;
   $('kuwaFruitCount').textContent=fruit+'개';$('kuwaJigCount').textContent=jigs+'개';
   $('kuwaTrips').textContent=($('babaQuota').dataset.remaining??'–')+'장';
   const lock=busy||!!pending;
   play.disabled=lock;trade.disabled=lock||fruit<5;craft.disabled=lock||fruit<100||!!c.kuwaPendantCrafted;
   craft.textContent=c.kuwaPendantCrafted?'제작 완료':'열매 100개 제작';
   close.disabled=$('kuwaReturn').disabled=busy;
   retry.hidden=!pending||busy;
   $('kuwaReturn').textContent=jigs?'선착장으로 · 낚시 '+jigs+'회 가능':'선착장으로';
  }
  function open(){
   if(!here()||busy||!BABA.canSwitchPreset()||BABA.bagBusy()||!$('rpgPanel').hidden)return;
   KuwaBirds.preload();sync();
   message.textContent=pending?'이전 요청 결과를 다시 확인해 주세요.':'낚시할 때마다 쿠와 지그 1개가 소모됩니다.';
   if(!dialog.open)dialog.showModal();
  }
  const task=(op,extra={})=>({op,expectedHero:BABA.hero().hero,requestId:crypto.randomUUID(),...extra});
  async function submit(request){
   if(busy||!here()||!dialog.open||request.expectedHero!==BABA.hero()?.hero)return;
   busy=true;pending=request;sync();
   try{
    if(request.op==='kuwaStart'){
     message.textContent='새총을 준비하고 있어요…';
     await KuwaBirds.preload();
     const start=await BABA.api('rpg',request);
     if(start.remaining!=null)quota(start);else await refreshQuota();
     pending=null;
     const run=BABA.hero()?.kuwaRun;
     if(!run||run.id!==request.requestId||start.crafted!==run.seed)throw Error('새총 도전 상태를 다시 확인해 주세요.');
     const result=await KuwaBirds.play({seed:run.seed,tone,vibrate});
     pending=task('kuwaFinish',{runId:request.requestId,shots:result.shots});
    }
    message.textContent=pending.op==='kuwaFinish'?'열매 확인 중…':'이장님이 만들고 있어요…';
    const {crafted}=await BABA.api('rpg',pending);
    pending=null;
    message.textContent=({
     kuwaFruit:'새총 성공! 쿠와 열매 5개를 받았어요.',
     flock:'쿠와새가 돌진했어요. 열매를 문 새만 노리세요.',
     empty:'새총을 모두 썼어요. 다음에는 천천히 조준해 보세요.',
     timeout:'시간이 다 됐어요. 열매를 얻지 못했어요.',
     kuwaJig:'쿠와 지그 2개를 받았어요. 선착장에서 낚시할 수 있어요.',
     kuwaPendant:'쿠와새 팬던트 제작 완료! 보관함에서 착용하세요.'
    })[crafted]||'보관함을 확인해 주세요.';
    if(crafted==='kuwaPendant'||crafted==='kuwaJig')BABA.notifyCrafted(crafted,message);
   }catch(e){
    if(!['NETWORK','SERVER_ERROR','TRANSACTION_FAILED'].includes(e.code))pending=null;
    message.textContent=e.message;
   }finally{
    busy=false;sync();
    message.scrollIntoView({block:'nearest'});
   }
  }
  play.onclick=()=>submit(task('kuwaStart'));
  trade.onclick=()=>submit(task('kuwaExchange',{id:'kuwaJig',slot:1}));
  craft.onclick=()=>submit(task('kuwaExchange',{id:'kuwaPendant',slot:1}));
  retry.onclick=()=>{if(pending)submit(pending)};
  close.onclick=$('kuwaReturn').onclick=()=>{if(!busy)dialog.close()};
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  npc.onclick=link.onclick=open;
  $('location').addEventListener('change',sync);
  // The canvas and islandStage share CSS pixels. Use an adult's height
  // even when the selected angler is a small character.
  let lastSize,lastGround;
  sync.place=(adultHeight,ground)=>{
   const size=Math.round(adultHeight*.98),feet=Math.round(ground);
   if(size!==lastSize){npc.style.setProperty('--elder-size',size+'px');lastSize=size}
   if(feet!==lastGround){npc.style.setProperty('--elder-ground',feet+'px');lastGround=feet}
  };
  sync.open=open;sync();return sync;
 }
 return {setup};
})();
