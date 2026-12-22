'use strict';
const ScienceLab=(()=>{
 function setup({BABA,RPG}){
  const $=id=>document.getElementById(id);
  const recipe=Object.entries(RPG.mobidonRecipe),cost=RPG.mobidonCraftCost;
  const reel=RPG.epicEquipment.mobidonReel;
  const name=id=>RPG.goods[id].name;
  const coins=n=>n.toLocaleString('ko-KR')+'코인';
  function entry(id,host){
   const button=document.createElement('button');
   button.id=id;button.type='button';button.hidden=true;
   button.setAttribute('aria-haspopup','dialog');
   button.setAttribute('aria-controls','scienceLab');
   host(button);return button;
  }
  const doctor=entry('scienceDoctor',button=>$('islandStage').append(button));
  doctor.innerHTML='<img loading="lazy" alt="" src="rpg/scientist/doctor.webp" draggable="false"><span>박사의 연구실</span>';
  const link=entry('scienceVisit',button=>$('start').before(button));
  const lab=document.createElement('dialog');
  lab.id='scienceLab';
  lab.setAttribute('aria-labelledby','scienceTitle');
  lab.innerHTML=`
   <div class="sc-banner">
    <div><small>Lv.160　과학자들의 섬</small><h2 id="scienceTitle">박사의 연구실</h2></div>
    <button type="button" id="scienceClose">닫기</button>
   </div>
   <section id="scienceStory" hidden>
    <div class="sc-landing"><img loading="lazy" src="rpg/scientist/doctor.webp" alt="섬에 고립된 박사"></div>
    <div class="sc-page">
     <h3>“배를 돌려! 놈들이 돌아온다!”</h3>
     <p>잠깐, 그 손에 든 건 낚싯대 아닌가? 제발 우리를 좀 도와주게.</p>
     <p>우린 더 빠르고 강한 물고기를 만들려고 서로 다른 어종의 몸을 실로 꿰매 붙였다네. 그런데 실험체들이 수조를 부수고 도망쳤지. 이젠 놈들이 앞바다를 장악해서 우리도 섬을 떠날 수가 없어.</p>
     <p>그중에도 가장 위험한 건 <b>포식왕 모비돈</b>이야. 향유고래에 메갈로돈의 턱을 붙인 녀석이지. 그놈의 기계 심장을 구해 오면 내가 자네에게 특별한 릴을 만들어 주겠네.</p>
     <button type="button" class="sc-primary" id="scienceAccept">앞바다로 나가기</button>
    </div>
   </section>
   <section id="scienceWorkshop" class="sc-page">
    <div class="sc-item">
     <img alt="" loading="lazy" src="rpg/scientist/mobidonReel.webp">
     <div><small>에픽 스피닝 릴 · Lv.160</small><h3 id="scienceReel"></h3><p>제작 시 S·A·B·C등급 중 하나로 결정됩니다.</p></div>
    </div>
    <div class="sc-heart">
     <img alt="" loading="lazy" src="rpg/scientist/machineHeart.webp">
     <p><b>실험체 No.000 · 울트라급 포식왕 모비돈</b><br><span id="scienceHeartLine"></span></p>
    </div>
    <p id="scienceEffect"></p>
    <div class="sc-heading"><b>제작 재료</b><span>보유 / 필요</span></div>
    <dl id="scienceMaterials"></dl>
    <button type="button" class="sc-primary" id="scienceMake" aria-describedby="scienceShort"></button>
    <p id="scienceShort"></p>
    <p id="scienceNote" role="status" aria-live="polite"></p>
    <button type="button" id="scienceRead">박사의 이야기</button>
   </section>`;
  document.body.append(lab);
  const story=$('scienceStory'),workshop=$('scienceWorkshop'),note=$('scienceNote');
  const close=$('scienceClose'),accept=$('scienceAccept'),make=$('scienceMake'),read=$('scienceRead');
  $('scienceReel').textContent=reel.name;
  $('scienceEffect').textContent=reel.options;
  const rows=recipe.concat([['coins',cost]]).map(([id,need])=>{
   const label=document.createElement('dt'),amount=document.createElement('dd');
   const currency=id==='coins',title=currency?'코인':name(id);
   label.textContent=title;
   $('scienceMaterials').append(label,amount);
   return {id,title,need,amount,currency};
  });
  let busy=false,pending=null,intro=null;
  const seen=new Set();
  const here=()=>$('location').value==='scientistIsland'&&!!BABA.hero()&&RPG.level(BABA.hero())>=160;
  function sync(){
   const c=BABA.hero(),available=here();
   doctor.hidden=link.hidden=!available;
   const hearts=c?.bag?.machineHeart||0;
   if(available)link.textContent='박사의 연구실 · 기계 심장 '+hearts+'개';
   if(!busy&&pending&&pending.expectedHero!==c?.hero)pending=null;
   if(!lab.open||workshop.hidden)return;
   $('scienceHeartLine').textContent=hearts?
    '“이건 모비돈의 기계 심장! 아직도 뛰고 있군. 이걸 릴에 연결하면 돌진의 힘으로 줄을 감을 수 있겠어.”':
    '모비돈을 낚으면 '+RPG.machineHeartChance*100+'% 확률로 기계 심장 1개를 얻습니다.';
   const missing=[];
   for(const {id,need,amount,title,currency} of rows){
    const have=(currency?c?.coins:c?.bag?.[id])||0;
    amount.textContent=have.toLocaleString('ko-KR')+' / '+need.toLocaleString('ko-KR');
    amount.classList.toggle('sc-short',have<need);
    if(have<need)missing.push(currency?coins(need-have):title+' '+(need-have)+'개');
   }
   close.disabled=read.disabled=busy;
   make.disabled=busy||!available||(!pending&&missing.length>0);
   make.textContent=busy?'제작 중…':pending?'제작 결과 다시 확인':reel.name+' 제작하기';
   $('scienceShort').textContent=!available?'캐릭터와 낚시터를 확인해 주세요.':
    !pending&&missing.length?missing.join(' · ')+' 부족':'';
  }
  function showStory(show){
   story.hidden=!show;workshop.hidden=show;
   accept.textContent=intro?'앞바다로 나가기':'연구실로 돌아가기';
   if(!lab.open)lab.showModal();
   sync();lab.scrollTop=0;
   (show?accept:close).focus({preventScroll:true});
  }
  function open(){
   if(!here()||busy||lab.open||!BABA.canSwitchPreset()||BABA.bagBusy()||!$('rpgPanel').hidden)return;
   note.textContent=pending?'이전 제작 결과를 확인해 주세요.':'';
   showStory(false);
  }
  // Keep the first visit local to this member. Test mode has separate storage.
  function introduce(memberId){
   if(!here()||lab.open||busy||intro)return false;
   const key='baba.scientist.intro.'+(memberId??'local');
   if(seen.has(key))return true;
   try{if((BABA.testPlay?.storage??localStorage).getItem(key)==='1')return true}catch{}
   return new Promise(resolve=>{
    intro={key,resolve};
    showStory(true);
   });
  }
  function finishIntro(ok){
   if(!intro)return;
   const {key,resolve}=intro;intro=null;
   if(ok){
    seen.add(key);
    try{(BABA.testPlay?.storage??localStorage).setItem(key,'1')}catch{}
   }
   resolve(ok);
  }
  function dismiss(){
   if(busy)return;
   lab.close();finishIntro(false);
  }
  async function craft(){
   if(busy||!lab.open||workshop.hidden||!here())return;
   sync();if(make.disabled)return;
   const job=pending||{op:'scientistCraft',id:'mobidonReel',requestId:crypto.randomUUID(),expectedHero:BABA.hero().hero};
   busy=true;note.textContent='';sync();
   try{
    if(!pending){
     const materials=recipe.map(([id,n])=>name(id)+' '+n+'개').join(' · ');
     const yes=await window.BabaDialog.confirm(reel.name+' 제작',materials+'와 '+coins(cost)+'을 사용합니다. 등급과 옵션은 무작위로 결정됩니다.','제작하기');
     if(!yes)return;
    }
    if(!lab.open||!here()||!BABA.canSwitchPreset()||BABA.hero().hero!==job.expectedHero)
     throw Error('캐릭터와 낚시터를 다시 확인해 주세요.');
    // If the reply is lost, ask for this receipt again, never a second roll.
    pending=job;
    const {crafted}=await BABA.api('rpg',job);
    const item=RPG.goods[crafted];
    if(!item||item.art!=='mobidonReel')throw Error('보관함에서 제작 결과를 확인해 주세요.');
    pending=null;
    note.textContent=item.name+' 제작 완료! 보관함에서 착용하세요.';
    BABA.notifyCrafted(crafted,note);
   }catch(error){
    if(!['NETWORK','SERVER_ERROR','TRANSACTION_FAILED'].includes(error.code))pending=null;
    note.textContent=error.message;
   }finally{
    busy=false;sync();
    if(note.textContent)note.scrollIntoView({block:'nearest'});
   }
  }
  doctor.onclick=link.onclick=open;
  close.onclick=dismiss;
  read.onclick=()=>showStory(true);
  accept.onclick=()=>{
   if(!intro)return showStory(false);
   lab.close();finishIntro(here());
  };
  make.onclick=craft;
  lab.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  lab.addEventListener('keydown',e=>e.stopPropagation());
  lab.addEventListener('keyup',e=>e.stopPropagation());
  let size,feet;
  function place(adultHeight,ground,stageWidth,victory){
   // Fit the portrait and its tap target together. Reserve extra space for
   // the hanging catch in the shorter results view, including double hooks.
   const next=Math.round(Math.min(adultHeight*(victory ? .68 : .74),stageWidth*(victory ? .33 : .42)));
   const y=Math.round(ground-adultHeight*.04);
   if(size!==next){size=next;doctor.style.setProperty('--doctor-height',size+'px')}
   if(feet!==y){feet=y;doctor.style.setProperty('--doctor-feet',feet+'px')}
  }
  sync();
  return {open,sync,place,introduce};
 }
 return {setup};
})();
