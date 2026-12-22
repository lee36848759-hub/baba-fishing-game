'use strict';
function setupNasrPrince({BABA,RPG,api,member,available,refresh}){
 const tap=document.createElement('button');
 tap.type='button';tap.id='nasrPrince';tap.hidden=true;
 tap.innerHTML='<i aria-hidden="true"></i><span></span>';
 tap.setAttribute('aria-haspopup','dialog');tap.setAttribute('aria-controls','nasrInn');
 document.getElementById('islandStage').append(tap);
 const dialog=document.createElement('dialog');
 dialog.id='nasrInn';dialog.setAttribute('aria-labelledby','nasrSpeaker');
 dialog.setAttribute('aria-describedby','nasrWords');
 dialog.innerHTML=`
  <img class="inn" alt="항구 식당 창가의 빈 나스르">
  <section>
   <small></small><h2 id="nasrSpeaker"></h2><p id="nasrWords"></p>
   <div class="gift" hidden><img alt=""><b>알라의 보살핌</b><span>Lv.191 · 캐릭터 귀속</span><strong></strong></div>
   <p class="nasrNote" role="status"></p>
   <footer><button type="button" class="later">나중에</button><button type="button" class="accept" autofocus></button></footer>
  </section>`;
 document.body.append(dialog);
 const el=q=>dialog.querySelector(q),next=el('.accept'),later=el('.later'),note=el('.nasrNote');
 const intro=[
  ['항구 식당','수로를 벗어나 한참을 달린 끝에 항구에 닿았다. 배에서 내려 따뜻한 밥을 먹는데, 옆자리의 사내가 눈에 들어왔다. 페르시아 옷차림의 그는 식어 가는 음식에는 손도 대지 않았다.','“무슨 일 있으세요?”'],
  ['빈 나스르','“난 동쪽 왕국의 왕자 빈 나스르라네. 여러 나라와 무역을 하고 있지. 그런데 얼마 전부터 우리 항로에 정체 모를 괴물이 나타나 배를 침몰시키고 있어.”','계속 듣기'],
  ['빈 나스르','“죽은 선원과 승객이 벌써 몇 명인지… 이대로라면 더는 배를 띄울 수 없네. 현상금으로 2천만 코인을 걸었지만, 괴물을 잡으러 간 사람도 한 명도 돌아오지 않았어.”','“저희가 가서 잡아 오면 될까요?”'],
  ['빈 나스르','“정말 가 주겠나? 내 무역선을 내어 주지. 괴물을 잡아 돌아오면 약속대로 2천만 코인을 주겠네. 부디 다들 무사히 돌아와 주게.”','무역선에 오르기']
 ];
 const seen=new Set(),key=()=>['baba-nasr',BABA.testPlay?'test':member(),BABA.hero()?.hero].join(':');
 let resume=null,busy=false,step=0,owner='',mode='',previous='',request;
 function preload(){
  if(!el('.inn').src)el('.inn').src='rpg/nasr/prince.webp';
 }
 function message(){
  return BABA.hero()?.nasrQuest==='claimed'?'빈 나스르의 의뢰 완료 · 보상 수령 완료':
   BABA.hero()?.nasrQuest==='pending'?'항구로 돌아가 빈 나스르의 선물을 받으세요.':'자하크 토벌 기록을 저장하고 있습니다.';
 }
 function sync(active){
  const state=active&&available()&&BABA.hero()?BABA.hero().nasrQuest||'intro':'';
  if(state===previous)return;
  previous=state;tap.hidden=!state;tap.dataset.state=state;
  tap.querySelector('span').textContent=state==='pending'?'항구로 돌아가기':state==='claimed'?'의뢰 완료':'빈 나스르';
  const line=document.querySelector('[data-nasr-message]');
  if(line&&state)line.textContent=message();
 }
 function show(kind,title,words,label,description=''){
  preload();mode=kind;
  const gift=kind!=='story';
  el('.inn').hidden=kind==='receipt';el('.gift').hidden=!gift;
  el('small').textContent=gift?'빈 나스르의 부탁  ·  항구 식당':'빈 나스르의 부탁  ·  '+(step+1)+' / '+intro.length;
  el('h2').textContent=title;el('#nasrWords').textContent=words;note.textContent=description;
  if(gift){
   el('.gift img').src=BABA.shopImage('nasrNecklace');
   el('.gift strong').textContent='현상금 '+RPG.nasrBounty.toLocaleString('ko-KR')+' 코인';
  }
  if(kind==='receipt')note.textContent=description.replace(' · 신의 가호','\n신의 가호').replace(' · 캐릭터 귀속','\n캐릭터 귀속');
  next.textContent=label;later.hidden=kind==='receipt'||kind==='done';
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;next.focus({preventScroll:true});
 }
 function page(){
  const [speaker,words,label]=intro[step];
  show('story',speaker,words,!resume&&step===intro.length-1?'부탁 수락하기':label);
 }
 function begin(){
  owner=key();step=0;page();
 }
 function introduce(){
  if(BABA.hero()?.nasrQuest||seen.has(key()))return Promise.resolve(true);
  try{if(!BABA.testPlay&&localStorage.getItem(key())==='1')return Promise.resolve(true)}catch{}
  if(dialog.open||busy)return Promise.resolve(false);
  return new Promise(resolve=>{resume=resolve;begin()});
 }
 function close(ok=false){
  const resolve=resume;resume=null;dialog.close();resolve?.(ok);
 }
 tap.onclick=()=>{
  if(!available()||!BABA.hero()||dialog.open||busy)return;
  owner=key();
  if(BABA.hero().nasrQuest==='pending'){
   show('claim','빈 나스르','“항구에 돛이 보일 때까지 한숨도 못 잤다네. 모두 살아 돌아왔구나! 약속한 현상금일세. 이 목걸이도 받아 주게.”','선물과 현상금 받기','이 캐릭터로 한 번만 받을 수 있습니다.');
  }else if(BABA.hero().nasrQuest==='claimed'){
   show('done','빈 나스르','“저기 보이는 배가 오늘 돌아온 세 번째 배라네. 자네들 덕에 선원들이 다시 가족을 만날 수 있게 됐어.”','확인','이 캐릭터는 목걸이와 현상금을 받았습니다.');
  }else begin();
 };
 later.onclick=()=>{if(!busy)close()};
 dialog.oncancel=e=>{e.preventDefault();if(!busy)close()};
 next.onclick=async()=>{
  if(busy)return;
  if(owner!==key()){close();return}
  if(mode==='story'){
   if(++step<intro.length){page();return}
   seen.add(owner);
   try{if(!BABA.testPlay)localStorage.setItem(owner,'1')}catch{}
   close(true);return;
  }
  if(mode!=='claim'||!available()){close();return}
  const id=BABA.hero().hero;
  if(request?.id!==id)request={op:'claimNasr',id,expectedHero:id,requestId:crypto.randomUUID()};
  busy=true;later.disabled=next.disabled=true;next.textContent='지급 확인 중…';
  try{
   const result=await api('rpg',request);
   if(result.crafted!=='nasrNecklace'||BABA.hero()?.nasrQuest!=='claimed')throw Error('수령 기록을 확인해 주세요.');
   request=null;refresh();
   show('receipt','빈 나스르의 선물','“이 목걸이가 먼바다에서도 자네를 지켜 주길.”','확인',RPG.goods.nasrNecklace.effect);
  }catch(e){
   note.textContent=e.message;next.textContent='다시 확인';
  }finally{busy=false;later.disabled=next.disabled=false}
 };
 return {sync,preload,introduce,message};
}
