'use strict';
const queenGateLines=[
 ['여기는 허락된 자만 들어올 수 있습니다…',3.2],
 ['우리 기사들이…',1.9],
 ['일단 들어오세요.',2.2]
];
// Use the landing clock, so a skipped line never changes the queen's animation
// or advances the catch a second time.
function createQueenGreeting(button){
 const words=button.querySelector('strong'),prompt=button.querySelector('small');
 let line=-1,until=0;
 button.onclick=()=>{if(!button.hidden)until=0};
 return function greet(age,reduced){
  if(line<0){
   if(age<(reduced?.45:2.05))return false;
   // Give a slow portrait a moment to load without ever blocking results.
   if(age<4&&!CastleScene.queenReady())return false;
  }else if(age<until)return false;
  if(++line===queenGateLines.length){
   button.hidden=true;line=-1;
   return true;
  }
  const [text,duration]=queenGateLines[line];
  until=age+duration;
  button.hidden=false;
  words.textContent=text;
  prompt.textContent=line===queenGateLines.length-1?'계속 ›':'다음 ›';
  return false;
 };
}
function setupCrystalCourt({BABA,RPG}){
 const $=id=>document.getElementById(id);
 const host=document.createElement('div');
 host.innerHTML=`
  <button id="queenGreeting" type="button" hidden>
   <span>크리스탈 여왕</span><strong aria-live="polite" aria-atomic="true"></strong><small></small>
  </button>
  <button id="castleQueen" type="button" hidden aria-label="크리스탈 여왕 · 크리스탈 연구실 입장" aria-haspopup="dialog" aria-controls="crystalCourt">
   <img alt="" draggable="false"><span>크리스탈 연구실</span>
  </button>
  <dialog id="crystalCourt" aria-labelledby="courtTitle">
   <header><div><h2 id="courtTitle"></h2><p id="courtSub"></p></div><button type="button" id="courtClose">닫기</button></header>
   <section id="courtStory" hidden>
    <div class="courtScene"><img class="courtPortrait" alt="크리스탈 여왕"></div>
    <p id="courtSpeech" aria-live="polite"></p>
    <footer><button id="courtPrev" type="button">이전</button><button id="courtNext" type="button" class="courtPrimary"></button></footer>
   </section>
   <section id="courtLab" hidden>
    <div class="courtChoices" role="group" aria-label="제작할 장비"></div>
    <div class="courtDetails"><h3></h3><p></p></div>
    <h3>수정 <small>보유 / 필요</small></h3>
    <div class="courtStock"></div>
    <p class="courtNote">기본 능력치 다섯 가지로 등급(C~S)이 정해집니다. 카운터 무효 확률은 제작할 때 따로 뽑으며 강화해도 그대로 유지됩니다.</p>
    <button type="button" id="courtCraft" class="courtPrimary"></button>
    <button type="button" id="courtReplay">여왕과의 대화 다시 보기</button>
   </section>
   <section id="courtConfirm" hidden>
    <h3></h3><p></p>
    <footer><button type="button" id="courtCancel">취소</button><button type="button" id="courtAccept" class="courtPrimary">제작 확정</button></footer>
   </section>
   <p role="status" id="courtStatus"></p>
  </dialog>`;
 const queen=host.querySelector('#castleQueen'),dialog=host.querySelector('#crystalCourt');
 const greeting=host.querySelector('#queenGreeting');
 $('islandStage').append(queen);document.body.append(greeting,dialog);
 sync.greet=createQueenGreeting(greeting);
 const title=$('courtTitle'),sub=$('courtSub'),close=$('courtClose'),status=$('courtStatus');
 const story=$('courtStory'),speech=$('courtSpeech'),previous=$('courtPrev'),next=$('courtNext');
 const lab=$('courtLab'),stock=lab.querySelector('.courtStock'),craft=$('courtCraft');
 const confirm=$('courtConfirm'),cancel=$('courtCancel'),accept=$('courtAccept');
 const audience=[
  '어서 오세요, 먼 바다에서 오신 손님들. 저는 이 성의 여왕입니다. 그런데… 그런 옷차림은 처음 보는군요. 어디서 오셨나요?',
  '잠깐만요. 옷깃의 그 무늬, 우리 도서관에 있는 오래된 책에서 본 것 같아요. 작은 항구에서 아이들이 낚싯대를 들고 있던 그림이었어요.',
  '그 그림 옆에 돌아가는 길도 적혀 있었지요. 해가 지거든 이 성에서 북쪽을 바라보세요. 북극성을 찾아 그 별을 따라가면 집에 닿을 거예요.',
  '항해에 도움이 필요하면 언제든 제게 말씀하세요. 이 바다에서 건진 수정으로 여러분의 로드와 릴을 만들어 드릴게요.'
 ];
 const replay=[...queenGateLines.map(([text])=>text),...audience];
 let conversation=audience;
 const here=()=>$('location').value==='crystalCastle';
 const cleared=()=>BABA.shopState().crystalCastleUnlocked===true;
 // Snapshot the account's unlock before saving the pair. The test profile
 // starts with every gate open, so it gets one introduction per test session.
 let introduced=false;
 sync.beginLanding=()=>{
  sync.introduceQueen=!introduced&&(!!BABA.testPlay||!cleared());
  introduced=true;
 };
 const available=()=>here()&&cleared()&&BABA.canSwitchPreset()&&$('rpgPanel').hidden;
 const money=n=>n.toLocaleString('ko-KR')+'코인';
 const cost=RPG.crystalCraftCost;
 let step=0,kind='crystalRod',pending=null,busy=false,wasOpen=cleared(),waiting=false;
 const equipment=()=>RPG.epicEquipment[kind];
 const ingredients=()=>Object.entries(RPG.crystalRecipes[kind]);
 function show(panel){
  for(const page of [story,lab,confirm])page.hidden=page!==panel;
  status.replaceChildren();dialog.scrollTop=0;
 }
 function read(page){
  show(story);step=page;
  title.textContent='크리스탈 여왕';
  const atGate=conversation===replay&&step<queenGateLines.length;
  sub.textContent=(atGate?'성문 앞에서':'성문 너머에서')+' · '+(step+1)+' / '+conversation.length;
  speech.textContent=conversation[step];
  previous.disabled=step===0;
  next.textContent=step===conversation.length-1?'대화 마치기':'다음';
 }
 previous.onclick=()=>{if(step>0)read(step-1)};
 next.onclick=()=>{if(step+1<conversation.length)read(step+1);else dialog.close()};
 $('courtReplay').onclick=()=>{conversation=replay;read(0);next.focus()};
 function welcome(){
  if(!waiting||!here()||!cleared()){waiting=false;return}
  // Let the catch animation and any treasure receipt finish before the audience.
  if(document.body.dataset.phase!=='menu'||document.querySelector('dialog[open]')||!$('rpgPanel').hidden)return;
  waiting=false;conversation=audience;read(0);
  dialog.showModal();next.focus({preventScroll:true});
 }
 // Login also restores the unlocked flag. Only show the scene automatically
 // when the flag changes as part of this player's successful landing.
 function sync(savedCatch=false){
  document.body.dataset.spot=$('location').value;
  const unlocked=cleared();
  if(!here()||!unlocked)waiting=false;
  if(savedCatch===true&&here()&&unlocked&&!wasOpen)waiting=true;
  if(wasOpen!==unlocked){
   wasOpen=unlocked;
   window.dispatchEvent(new Event('crystalCastleChange'));
  }
  queen.hidden=!here()||!unlocked||waiting;
  if(here()&&unlocked&&!queen.querySelector('img').hasAttribute('src')){
   for(const img of [queen.querySelector('img'),story.querySelector('img')])img.src='rpg/castle/queen.webp?v=hem-2';
  }
  if(waiting)queueMicrotask(welcome);
 }
 new MutationObserver(welcome).observe(document.body,{attributes:true,attributeFilter:['data-phase']});
 document.addEventListener('close',welcome,true);
 $('location').addEventListener('change',sync);
 dialog.addEventListener('close',()=>{if(!pending?.sent)pending=null;sync()});
 dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
 close.onclick=()=>{if(!busy)dialog.close()};
 for(const id of Object.keys(RPG.crystalRecipes)){
  const button=document.createElement('button'),image=new Image(),name=document.createElement('span');
  button.type='button';button.dataset.recipe=id;
  image.alt='';image.loading='lazy';image.src='rpg/castle/'+id+'.webp';
  name.textContent=RPG.epicEquipment[id].name;
  button.append(image,name);lab.querySelector('.courtChoices').append(button);
  button.onclick=()=>{kind=id;render()};
 }
 function render(){
  const c=BABA.hero();if(!c)return;
  show(lab);
  title.textContent='크리스탈 연구실';
  sub.textContent=RPG.heroes[c.hero][0]+' · Lv.'+RPG.level(c)+' · '+money(c.coins);
  const recipe=equipment(),missing=[];
  for(const button of lab.querySelectorAll('[data-recipe]'))button.setAttribute('aria-pressed',String(button.dataset.recipe===kind));
  lab.querySelector('.courtDetails h3').textContent=recipe.name+' · 착용 Lv.111';
  lab.querySelector('.courtDetails p').textContent=recipe.options;
  stock.replaceChildren();
  for(const [id,n] of ingredients()){
   const cell=document.createElement('div'),icon=new Image(),name=document.createElement('span'),count=document.createElement('b');
   icon.alt='';icon.src=BABA.shopImage(id);
   const have=c.bag[id]||0;
   name.textContent=RPG.goods[id].name;count.textContent=have+' / '+n;
   if(have<n){cell.className='short';missing.push(name.textContent+' '+(n-have)+'개')}
   cell.append(icon,name,count);stock.append(cell);
  }
  if(c.coins<cost)missing.push(money(cost-c.coins));
  craft.disabled=RPG.level(c)<111||missing.length>0;
  craft.textContent=money(cost)+'으로 제작하기';
  if(craft.disabled)status.textContent=RPG.level(c)<111?'Lv.111부터 제작할 수 있어요.':missing.join(' · ')+' 부족';
 }
 queen.onclick=()=>{
  if(dialog.open||!available()||!BABA.hero())return;
  if(!pending)render();
  dialog.showModal();dialog.scrollTop=0;
 };
 craft.onclick=()=>{
  if(!available()||busy||pending||craft.disabled)return;
  const c=BABA.hero();
  pending={job:{op:'crystalCraft',id:kind,expectedHero:c.hero,requestId:crypto.randomUUID()},sent:false};
  show(confirm);
  confirm.querySelector('h3').textContent=equipment().name+' 제작';
  const parts=ingredients().map(([id,n])=>RPG.goods[id].name+' '+n+'개');
  confirm.querySelector('p').textContent=RPG.heroes[c.hero][0]+'의 '+parts.join(', ')+'와 '+money(cost)+'을 사용합니다.';
  cancel.textContent='취소';accept.textContent='제작 확정';
  cancel.focus();
 };
 cancel.onclick=()=>{if(!busy){pending=null;render();craft.focus()}};
 accept.onclick=async()=>{
  if(busy||!pending)return;
  if(!available()||BABA.hero()?.hero!==pending.job.expectedHero){
   pending=null;render();status.textContent='캐릭터 또는 낚시터가 바뀌었어요. 다시 확인해 주세요.';return;
  }
  const task=pending;
  busy=task.sent=close.disabled=cancel.disabled=accept.disabled=true;
  status.textContent='장비를 만들고 있어요…';
  try{
   const result=await BABA.api('rpg',task.job);
   pending=null;render();
   if(!RPG.goods[result.crafted])throw Error('보관함에서 제작 결과를 확인해 주세요.');
   status.textContent=RPG.goods[result.crafted].name+' 제작 완료';
   BABA.notifyCrafted(result.crafted,status);
  }catch(error){
   if(pending&&['NETWORK','TRANSACTION_FAILED','SERVER_ERROR'].includes(error.code)){
    accept.textContent='같은 요청 재확인';cancel.textContent='보관함 먼저 확인';
    status.textContent='응답이 끊겼어요. 같은 요청을 다시 확인해도 비용은 한 번만 차감돼요.';
   }else{pending=null;render();status.textContent=error.message}
  }finally{busy=close.disabled=cancel.disabled=accept.disabled=false}
 };
 // The bow can change height with camera and viewport. Use the same adult
 // reference as the canvas sprites, independent of the player's character.
 let lastSize,lastFoot;
 sync.place=(height,ground,sceneHeight)=>{
  if(!(sceneHeight>0))return;
  const size=Math.round(1080*height/sceneHeight),foot=Math.round(1000*(1-ground/sceneHeight));
  if(lastSize!==size){lastSize=size;queen.style.setProperty('--queen-size',size/10+'%')}
  if(lastFoot!==foot){lastFoot=foot;queen.style.setProperty('--queen-foot',foot/10+'%')}
 };
 sync();
 return sync;
}
