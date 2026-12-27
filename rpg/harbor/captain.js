'use strict';
// The captain on the deck is painted on canvas. His tap target follows the
// same CSS-pixel coordinates, independently of the canvas rendering scale.
function setupHarborCaptain({BABA,RPG,api,available,refresh}){
 const button=document.createElement('button');
 button.id='harborCaptain';button.type='button';button.hidden=true;
 button.setAttribute('aria-haspopup','dialog');
 button.setAttribute('aria-controls','captainVisit');
 button.innerHTML='<span></span>';
 const tag=button.querySelector('span');
 document.getElementById('islandStage').append(button);

 const dialog=document.createElement('dialog');
 dialog.id='captainVisit';
 dialog.setAttribute('aria-labelledby','captainTitle');
 dialog.setAttribute('aria-describedby','captainSpeech');
 dialog.innerHTML=`
  <div class="captainArt"><img src="rpg/harbor/robinson.webp" alt="" loading="lazy"></div>
  <section>
   <small>거대 무역항</small><h2 id="captainTitle">미스터 로빈슨</h2>
   <p id="captainSpeech"></p>
   <div class="captainPair" hidden>
    <figure><img data-gift="robinsonMap" alt=""><figcaption>로빈슨의 지도</figcaption></figure>
    <figure><img data-gift="robinsonCompass" alt=""><figcaption>로빈슨의 나침반</figcaption></figure>
   </div>
   <p class="captainNote" role="status"></p>
   <footer><button type="button" class="later">나중에</button><button type="button" class="accept" autofocus></button></footer>
  </section>`;
 document.body.append(dialog);
 const el=selector=>dialog.querySelector(selector);
 const next=el('.accept'),later=el('.later'),note=el('.captainNote');
 let busy=false,requestId,box=null,previous='';
 const status=()=>RPG.canFinishJourney(BABA.hero())?'already':BABA.shopState()?.harborGiftPending?'first':'';
 function sync(rect){
  const state=rect&&available()?status():'';
  if(state!==previous){
   previous=state;
   button.hidden=!state;
   button.toggleAttribute('data-pending',state==='first');
   button.setAttribute('aria-label',state==='first'?'미스터 로빈슨과 대화하고 선물 받기':'미스터 로빈슨과 대화하기');
   tag.textContent=state==='first'?'선물 받기':'로빈슨';
  }
  if(!state||box&&rect.x===box.x&&rect.top===box.top&&rect.size===box.size)return;
  box=rect;
  button.style.left=rect.x+'px';
  button.style.top=rect.top+'px';
  button.style.height=rect.size+'px';
  button.style.width=rect.size*.78+'px';
 }
 function show(mode,preview=false,reason=''){
  const gifts=mode==='gifts',intro=mode==='first',lost=mode==='lost',saving=mode==='saving';
  // Load the same art as the bag while the captain speaks.
  if(intro)for(const img of dialog.querySelectorAll('img[data-gift]:not([src])')){
   img.src=BABA.shopImage(img.dataset.gift);
  }
  dialog.dataset.step=mode;
  dialog.toggleAttribute('data-preview',preview);
  el('.captainArt').hidden=gifts;
  el('.captainPair').hidden=!gifts;
  el('small').textContent=(preview?'관리자 테스트':'거대 무역항')+'  ·  '+
    (gifts?'최초 승리 보상':lost?'로빈슨 승리':intro||saving?'최종전 승리':'선장과의 대화');
  el('h2').textContent=gifts?'로빈슨 선장의 선물':'미스터 로빈슨';
  el('#captainSpeech').textContent=lost?'“하하, 이번엔 내가 이겼군! 몸을 좀 녹이고 다시 도전해 보게.”':
   saving?'“내가 졌군! 약속대로 고향으로 가는 길을 알려 주지.”':intro?
   '“하하, 내가 졌군! 약속대로 집에 가는 길을 알려 주지.\n\n아마 너희 고향은 이쪽일 거야. 이 나침반과 지도를 보면서 이쪽으로 쭉 가면 돼.”':
   gifts?'“자, 이걸 받게. 무사히 고향에 닿기를 바라네!”':'“오 대단한데!”';
  note.textContent=lost?reason:saving?'승리 기록을 저장하고 있습니다. 저장이 끝나면 갑판에서도 선물을 받을 수 있습니다.':
   preview?'선물 미리보기입니다. 보관함에 추가되지 않습니다.':
   gifts?'지도와 나침반을 보관함에 넣었습니다.\n착용하지 않아도 영구 보관됩니다.':'';
  later.hidden=!intro||preview;
  next.textContent=intro?(preview?'선물 미리보기':'선물 받기'):'확인';
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  next.focus({preventScroll:true});
 }
 // Preview the story even on owner profiles that already hold both gifts.
 // A normal win must wait for the landing receipt before offering a claim.
 function afterDuel(won,preview,reason){
  if(dialog.open||busy||!available())return;
  show(!won?'lost':preview?'first':status()||'saving',preview,reason);
 }
 function saved(){
  refresh();
  if(dialog.open&&dialog.dataset.step==='saving'&&status())show(status());
 }
 button.onclick=()=>{
  if(dialog.open||busy||!available())return;
  const state=status();
  if(state)show(state);
 };
 dialog.oncancel=e=>{if(busy)e.preventDefault()};
 dialog.addEventListener('close',()=>BABA.showNextTreasure());
 later.onclick=()=>{if(!busy)dialog.close()};
 next.onclick=async()=>{
  if(busy)return;
  if(dialog.dataset.step!=='first'){dialog.close();return}
  if(dialog.hasAttribute('data-preview')){show('gifts',true);return}
  if(status()==='already'){show('already');return}
  busy=true;later.disabled=next.disabled=true;
  next.textContent='받는 중…';note.textContent='';
  try{
   // Keep the same receipt key if the reply is lost after the commit.
   requestId??=crypto.randomUUID();
   const receipt=await api('rpg',{op:'harborClaim',requestId});
   if(!RPG.canFinishJourney(BABA.hero()))throw Error('수령 기록을 확인할 수 없습니다. 다시 시도해 주세요.');
   requestId=null;
   show(receipt.crafted==='harborGifts'?'gifts':'already');
   refresh();
  }catch(error){
   note.textContent=error.message;
   next.textContent='다시 받기';
  }finally{
   busy=false;later.disabled=next.disabled=false;
   if(dialog.open)next.focus({preventScroll:true});
  }
 };
 return {sync,refresh,saved,afterDuel};
}
