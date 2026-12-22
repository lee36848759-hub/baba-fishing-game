'use strict';
const WitchHouse=(()=>{
 function setup({BABA,RPG,onFish}){
  const dialog=document.createElement('dialog');
  dialog.id='witchHouse';
  dialog.setAttribute('aria-labelledby','seriTitle');
  dialog.innerHTML=`
   <div class="wh-scene">
    <div class="wh-picture">
     <img src="rpg/witch/house.webp" loading="lazy" alt="꼬마 마녀 세리가 고래가 헤엄치는 보라색 구슬을 내민다.">
     <button type="button" id="seriOrbTouch" aria-label="세리의 구슬에 손 대고 낚시 준비하기"></button>
    </div>
    <h2 id="seriTitle">세리의 집</h2>
    <button type="button" id="seriClose" aria-label="세리의 집 닫기">닫기</button>
   </div>
   <div class="wh-page">
    <section id="seriWelcome">
     <p class="wh-kicker">마녀의 섬 · Lv.150</p>
     <h3>꼬마 마녀 세리</h3>
     <p class="wh-speech">“우와, 북극성을 따라 여기까지 왔어? 여행 얘길 들려줬으니 이번엔 내가 신기한 걸 보여 줄게. 구슬에 손을 대고 눈을 감아 봐!”</p>
     <p class="wh-guide">구슬 속 바다에는 이전 낚시터의 보스가 무작위로 나타나요. <span id="seriTripCost"></span></p>
     <button type="button" id="seriFish" class="wh-gold">구슬에 손 대기</button>
     <button type="button" id="seriVisit">세리의 공방</button>
    </section>
    <section id="seriWorkshop" hidden>
     <div class="wh-heading"><h3>세리의 공방</h3><button type="button" id="seriBack">돌아가기</button></div>
     <div id="seriRecipes" role="group" aria-label="제작할 장비"></div>
     <p id="seriEffect"></p>
     <div id="seriMaterials" aria-label="제작 재료"></div>
     <p class="wh-guide">구슬 속 보스를 잡으면 영혼의 정수를 받아요. 일반 1개 · 챔피언 2개 · 메가 3개 · 울트라 5개<br>마녀의 의류 조각은 ${RPG.witchFragmentChance*100}% 확률로 1개를 얻어요.</p>
     <button type="button" id="seriMake" class="wh-gold" aria-describedby="seriMissing"></button>
     <p id="seriMissing"></p>
     <p role="status" id="seriNote" aria-live="polite"></p>
    </section>
   </div>`;
  document.body.append(dialog);
  const $=id=>dialog.querySelector('#'+id);
  const scene=$('seriWelcome'),shop=$('seriWorkshop'),close=$('seriClose'),orb=$('seriOrbTouch');
  const fish=$('seriFish'),visit=$('seriVisit'),back=$('seriBack'),make=$('seriMake'),note=$('seriNote');
  const recipes=RPG.witchRecipes,choices={},stock={};
  const materials=['soulEssence','witchFragment'];
  const here=()=>document.getElementById('location').value==='witchIsland';
  const allowed=c=>!!c&&RPG.level(c)>=150;
  const have=(c,id)=>c?.bag?.[id]||0;
  const name=id=>RPG.goods[id].name;
  let selected='seriOrb',busy=false,pending=null;
  function icon(id){
   const image=document.createElement('img');
   image.src='rpg/witch/'+id+'.webp';image.alt='';image.loading='lazy';
   return image;
  }
  for(const id of Object.keys(recipes)){
   const choice=document.createElement('button');
   choice.type='button';choice.dataset.recipe=id;
   choice.append(icon(id),name(id));$('seriRecipes').append(choice);
   choices[id]=choice;
   choice.onclick=()=>{
    if(busy||pending)return;
    selected=id;note.textContent='';sync();
   };
  }
  for(const id of materials){
   const row=document.createElement('div'),count=document.createElement('b');
   row.append(icon(id),name(id),count);$('seriMaterials').append(row);
   stock[id]=count;
  }
  function sync(){
   if(!dialog.open)return;
   const c=BABA.hero(),canPlay=allowed(c)&&here();
   $('seriTripCost').textContent=RPG.bungmanLocation()==='witchIsland'
    ?'벙맨 등장 중에 던지면 출조권 차감 없이 물고기 판매가가 2배예요.'
    :'낚싯줄을 던질 때 출조권 1장을 써요.';
   if(!busy&&pending&&(pending.expectedHero!==c?.hero||RPG.witchOwned(c,pending.id)))pending=null;
   const recipe=recipes[selected],owned=!!c&&RPG.witchOwned(c,selected);
   close.disabled=back.disabled=busy;
   fish.disabled=orb.disabled=busy||!canPlay||!!pending;
   orb.hidden=!shop.hidden||!canPlay||!!pending;
   fish.textContent=!canPlay?'Lv.150부터 낚시 가능':pending?'공방에서 제작 결과를 확인하세요':'구슬에 손 대기';
   if(shop.hidden)return;
   for(const [id,choice] of Object.entries(choices)){
    choice.disabled=busy||!!pending;
    choice.setAttribute('aria-pressed',String(id===selected));
   }
   $('seriEffect').textContent=selected==='seriOrb'
    ?'영구 장신구 · 출조권 초기화 후 착용하면 회차당 한 번씩 출조 5회가 추가돼요.'
    :RPG.goods[selected].effect.replace(/^에픽 의류 · /,'');
   const missing=[];
   for(const id of materials){
    const need=recipe[id]||0,amount=have(c,id);
    stock[id].textContent=amount+'개'+(need?' / '+need+'개 필요':' 보유');
    stock[id].classList.toggle('short',amount<need);
    if(amount<need)missing.push(name(id)+' '+(need-amount)+'개');
   }
   make.disabled=busy||!canPlay||owned||(!pending&&missing.length>0);
   make.textContent=busy?'제작 중…':!canPlay?'Lv.150부터 제작 가능':owned?'제작 완료':
    pending?'제작 결과 다시 확인':name(selected)+' 제작하기';
   $('seriMissing').textContent=canPlay&&!pending&&!owned&&missing.length?missing.join(' · ')+' 부족':'';
  }
  function showWorkshop(show){
   if(busy)return;
   scene.hidden=show;shop.hidden=!show;
   dialog.classList.toggle('is-workshop',show);
   note.textContent='';sync();
   dialog.scrollTop=0;
   (show?back:fish.disabled?visit:fish).focus({preventScroll:true});
  }
  function open(){
   if(!here()||dialog.open||busy)return;
   dialog.showModal();
   sync();showWorkshop(!!pending);
  }
  function enter(){
   if(busy||pending||!dialog.open||!shop.hidden||!here()||!allowed(BABA.hero()))return;
   // Entering the fishing scene never requests a paid trip here.
   dialog.close();onFish();
  }
  async function craft(){
   if(busy||!dialog.open||shop.hidden||!here())return;
   sync();if(make.disabled)return;
   const id=selected,c=BABA.hero();
   const job=pending||{op:'witchCraft',id,requestId:crypto.randomUUID(),expectedHero:c.hero};
   busy=true;note.textContent='';sync();
   try{
    if(!pending){
     const cost=materials.filter(k=>recipes[id][k]).map(k=>name(k)+' '+recipes[id][k]+'개');
     const ok=await window.BabaDialog.confirm(name(id)+' 제작',cost.join(' · ')+'를 사용합니다. 이 장비는 계정당 한 번 제작할 수 있어요.','제작하기');
     if(!ok)return;
    }
    if(!dialog.open||!here()||!allowed(BABA.hero())||BABA.hero().hero!==job.expectedHero)
     throw Error('캐릭터와 낚시터를 다시 확인해 주세요.');
    pending=job;
    await BABA.api('rpg',job);
    pending=null;
    note.textContent=name(id)+' 제작 완료! 보관함에서 착용하세요.';
    BABA.notifyCrafted(id,note);
   }catch(error){
    if(!['NETWORK','SERVER_ERROR','TRANSACTION_FAILED'].includes(error.code))pending=null;
    note.textContent=error.message;
   }finally{
    busy=false;sync();
    note.scrollIntoView({block:'nearest'});
   }
  }
  visit.onclick=()=>showWorkshop(true);
  back.onclick=()=>showWorkshop(false);
  fish.onclick=orb.onclick=enter;
  make.onclick=craft;
  close.onclick=()=>{if(!busy)dialog.close()};
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.addEventListener('keyup',event=>event.stopPropagation());
  return {open,sync};
 }
 return {setup};
})();
