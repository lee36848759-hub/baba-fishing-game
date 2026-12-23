// Keep the original select as the single source of order, names and admission
// hints. The journal, logbook, shops and game all listen to that same value.
const PointPicker=(()=>{
 const scenes=['fishing','rocks','deep','windmill','mystery','scylla','egghead',
  'kingdom','lighthouse','sunkenGate','dreamIsland','blackRoad','blackSea',
  'descendantsSea','darkSea','poseidonSea','ghostIsland'];
 function describe(option){
  const label=option.textContent.trim();
  const level=Number(label.match(/Lv\.\s*(\d+)/i)?.[1]||0);
  const [heading,...notes]=label.split('·');
  const title=heading.split('★')[0].trim();
  const stars=heading.match(/★+/)?.[0]||'';
  const detail=notes
   .map(chunk=>chunk.trim()).filter(chunk=>chunk&&!/Lv\./i.test(chunk)).join(' · ');
  return {key:option.value,title,stars,level,detail,label,chapter:level>100?2:1};
 }
 // The requirement describes starting a trip. A visit is always free.
 function lockFor(point,state,hero){
  if(!hero||RPG.level(hero)<point.level)return 'Lv.'+point.level+'부터 낚시 가능';
  if(point.key==='lostSouls'||point.key==='homecoming')return RPG.pointLevelLock(hero,point.key);
  if(point.key==='blackRoad')return RPG.blackRoadLock(state);
  return RPG.crystalGateLock(state,point.key);
 }
 function setup(){
  const byId=id=>document.getElementById(id);
  const select=byId('location'),dialog=byId('pointPicker');
  if(!select||!dialog||typeof dialog.showModal!=='function'||!select.options.length)return;
  const tabs=Array.from(dialog.querySelectorAll('[role="tab"]'));
  const panels=tabs.map(tab=>byId(tab.getAttribute('aria-controls')));
  const opener=document.createElement('button');
  opener.type='button';opener.id='choosePoint';
  opener.setAttribute('aria-haspopup','dialog');
  opener.setAttribute('aria-controls',dialog.id);
  opener.setAttribute('aria-expanded','false');
  function span(cls,text=''){
   const el=document.createElement('span');
   el.className=cls;el.textContent=text;return el;
  }
  let eventPoint=null;
  function eventBanner(){
   const banner=document.createElement('button');
   banner.type='button';banner.className='bungmanBanner';banner.hidden=true;
   const copy=span('bungmanCopy'),headline=span('bungmanHeadline');
   headline.append(span('bungmanCall','벙맨 등장!'),span('bungmanPlace'));
   copy.append(headline,span('bungmanPerks'));
   banner.append(copy);
   banner.addEventListener('click',()=>{
    const spot=RPG.bungmanLocation();
    if(!spot||spot!==eventPoint?.key||select.disabled)return;
    if(!dialog.open)openPicker(eventPoint);
    else focusPoint(eventPoint);
   });
   return banner;
  }
  const news=byId('bungmanNews'),mainBanner=eventBanner(),shortcut=eventBanner();
  mainBanner.setAttribute('aria-haspopup','dialog');
  mainBanner.setAttribute('aria-controls',dialog.id);
  shortcut.id='bungmanShortcut';
  dialog.querySelector('.pointTop').append(shortcut);
  function markPoint(button,key){
   const active=key===eventPoint?.key;
   button.classList.toggle('hasBungman',active);
   if(button===opener)button.setAttribute('aria-describedby',active?'tripResetTime bungmanNews':'tripResetTime');
   else if(active)button.setAttribute('aria-describedby',shortcut.id);
   else button.removeAttribute('aria-describedby');
  }
  function showBungman(spot){
   const option=spot&&Array.from(select.options).find(o=>o.value===spot);
   eventPoint=option?describe(option):null;
   const perks=spot==='kuwaIsland'?'출조권 무료 · 지그 1개 사용 · 판매가 2배':'출조 횟수 차감 없음 · 물고기 판매가 2배';
   for(const banner of [mainBanner,shortcut]){
    if(!eventPoint&&document.activeElement===banner){
     (dialog.open?tabs.find(tab=>tab.tabIndex===0):opener).focus({preventScroll:true});
    }
    banner.hidden=!eventPoint;
    banner.querySelector('.bungmanPlace').textContent=eventPoint?.title||'';
    banner.querySelector('.bungmanPerks').textContent=perks;
    if(eventPoint)banner.setAttribute('aria-label','벙맨 등장! '+eventPoint.title+' · '+perks+' · 포인트 찾기');
   }
   if(eventPoint)news.replaceChildren(mainBanner);
   else news.replaceChildren();
   markPoint(opener,select.value);
   for(const button of dialog.querySelectorAll('.pointRow'))markPoint(button,button.value);
  }
  BABA.showBungman=showBungman;
  function picture(key){
   const thumb=span('pointView');
   thumb.setAttribute('aria-hidden','true');
   if(key==='lostSouls'){
    thumb.style.background='url("rpg/souls/michael.webp") 76% center / auto 100% no-repeat,url("rpg/souls/sky.webp") center / cover no-repeat';
    return thumb;
   }
   if(key==='homecoming'){
    thumb.style.background='url("rpg/souls/crowd.webp") right bottom / auto 55% no-repeat,url("rpg/scene-hd/fishing.webp") center / cover no-repeat';
    return thumb;
   }
   if(key==='nasrSea'){
    thumb.style.background='url("rpg/nasr/bow.webp") center bottom / cover no-repeat,url("rpg/nasr/sea.webp") left center / cover no-repeat';
    return thumb;
   }
   if(key==='knightCanal'){
    thumb.style.background='url("rpg/canal/canal.webp") center 34% / cover no-repeat';
    return thumb;
   }
   if(key==='tradeHarbor'){
    thumb.style.background='url("rpg/harbor/harbor.webp") center 35% / cover no-repeat';
    return thumb;
   }
   if(key==='volcanoIsland'){
    thumb.style.background='url("rpg/volcano/island.webp") center 14% / cover no-repeat';
    return thumb;
   }
   if(key==='scientistIsland'){
    thumb.style.background='url("rpg/scientist/island.webp") center 20% / cover no-repeat';
    return thumb;
   }
   if(key==='witchIsland'){
    thumb.style.background='url("rpg/witch/island.webp") center 6% / cover no-repeat';
    return thumb;
   }
   if(key==='oceanLight'){
    thumb.style.background='url("rpg/ocean/cover.webp") center 30% / cover no-repeat';
    return thumb;
   }
   if(key==='kuwaIsland'){
    thumb.style.background='url("rpg/kuwa/island.webp") center 14% / cover no-repeat';
    return thumb;
   }
   if(key==='glacierRoad'){
    thumb.style.background='url("rpg/glacier/voyage.webp") center / cover no-repeat';
    return thumb;
   }
   if(key==='crystalCastle'){
    const image=BABA.shopState().crystalCastleUnlocked?'open':'front';
    thumb.style.background='url("rpg/castle/'+image+'.webp") center / cover no-repeat';
    return thumb;
   }
   if(key==='crystalGate'){
    const image=BABA.shopState().crystalGateUnlocked?'gate':'gate-closed';
    thumb.style.background='url("rpg/crystal/'+image+'.webp?v=distant-1") center / cover no-repeat';
    return thumb;
   }
   const index=scenes.indexOf(key);
   if(index>=0)thumb.style.setProperty('--point-y',100*index/(scenes.length-1)+'%');
   else thumb.classList.add('newSea');
   return thumb;
  }
  function sync(){
   const option=select.options[select.selectedIndex];
   if(!option)return;
   const point=describe(option);
   const body=span('pointText');
   const info=span('pointMeta','챕터 '+point.chapter+' · 낚시 Lv.'+point.level);
   info.append(span('pointStars',point.stars));
   body.append(span('pointName',point.title),info);
   opener.setAttribute('aria-label','낚시 장소 선택, 챕터 '+point.chapter+', '+point.label);
   opener.replaceChildren(picture(point.key),body,span('pointArrow'));
   markPoint(opener,point.key);
  }
  function row(option,point){
   const button=document.createElement('button');
   button.type='button';button.className='pointRow';button.value=option.value;
   const state=BABA.shopState(),hero=BABA.hero();
   const lock=lockFor(point,state,hero);
   if(point.key==='kuwaIsland')point.detail='무지갯빛 어종 50종 · 쿠와 지그 '+(hero?.bag?.kuwaJig||0)+'개';
   else if(point.key==='lostSouls')point.detail='날개 달린 울트라급 60종 · '+(hero?.soulQuest==='claimed'?'미카엘의 부탁 완료':
    hero?.soulQuest==='pending'?(RPG.canFinishJourney(hero)?'미카엘에게 묵주 돌려주기':'로빈슨의 지도와 나침반 필요'):
    hero?.nasrQuest!=='claimed'?'빈 나스르의 보상 수령 필요':!RPG.activeWing(hero)?'날개 필요':'천사의 묵주 찾기');
   else if(point.key==='homecoming')point.detail='전 어종과 보스 · '+(hero?.soulQuest!=='claimed'?'미카엘에게 묵주를 돌려준 뒤 출조':
    RPG.hasPolarSeal(hero)?'북극성의 증표 장착 중':RPG.isMaster(hero)?'마스터 · 북극성의 증표를 장착하세요':'세리의 마법진');
   else if(point.key==='scientistIsland')point.detail='메가급 이상 합성어 60종 · 울트라급 포식왕 모비돈 · 기계 심장 '+(hero?.bag?.machineHeart||0)+'개';
   else if(point.key==='nasrSea')point.detail='챔피언급 50종 · 울트라급 자하크 · '+(hero?.nasrQuest==='claimed'?'의뢰 완료':hero?.nasrQuest==='pending'?'빈 나스르의 선물 수령 가능':'현상금 2천만 코인 · 최초 1회');
   else if(point.key==='knightCanal')point.detail='메가급 이상 30종 · 울트라급 거대 바다뱀 · 가죽조각 '+(hero?.bag?.serpentLeather||0)+'개 · '+(state.canalUnlocked?'수문 열림':'수문 닫힘');
   else if(point.key==='tradeHarbor')point.detail='챔피언급 이상 20종 · 선원 3명과 로빈슨 선장의 4연전'+(RPG.canFinishJourney(hero)?' · 지도와 나침반 보유':state.harborGiftPending?' · 선장의 선물 수령 가능':'');
   else if(point.key==='volcanoIsland')point.detail='메가급 이상 붉은 어종 60종 · 울트라급 화산왕 이그니온 · 흑요석 '+(hero?.bag?.obsidian||0)+'개 · '+(RPG.hasSmithHammer(hero)?'대장간 개방':'망치 찾는 중');
   else if(point.key==='witchIsland')point.detail='보스 19종 · 정수 '+(hero?.bag?.soulEssence||0)+'개 · 의류 조각 '+(hero?.bag?.witchFragment||0)+'개';
   else if(point.key==='glacierRoad')point.detail=RPG.snowCount(hero)===4?GlacierCombat.protection:GlacierCombat.limits+' · 울트라 보스 2종 중 1마리';
   if(point.key==='crystalGate')point.detail='챔피언 이상 · '+(state.crystalGateUnlocked?'성문 열림':'성문 닫힘');
   if(point.key==='crystalCastle'){
    point.detail=!state.crystalGateUnlocked?'유리 고래 포획 후 낚시 가능':
     state.crystalCastleUnlocked?'뿔고래 30종 · 여왕의 연구실':'뿔고래 30종 · 문지기 라울과 뮤즈';
   }
   button.setAttribute('aria-label',[point.title,lock?'둘러보기 · '+lock:'낚시 Lv.'+point.level,point.detail].filter(Boolean).join(' · '));
   if(option.selected)button.setAttribute('aria-current','true');
   const body=span('pointText'),meta=span('pointMeta'),level=span('pointLevel');
   meta.append(span('pointStars',point.stars));
   if(point.detail)meta.append(span('pointDetail',point.detail));
   if(lock)level.append(span('pointPreview','둘러보기'));
   level.append('Lv.'+point.level);
   body.append(span('pointName',point.title),meta);
   button.append(picture(point.key),body,level);
   markPoint(button,point.key);
   return button;
  }
  function populate(){
   const groups=[[],[]];
   for(const option of select.options){
    const point=describe(option);
    groups[point.chapter-1].push(row(option,point));
   }
   panels.forEach((panel,i)=>{
    panel.replaceChildren(...groups[i]);
    panel.classList.toggle('pointEmpty',!groups[i].length);
    if(!groups[i].length)panel.append(byId('emptyPoints').content.cloneNode(true));
   });
  }
  function activate(index,focusTab,target){
   tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',String(index===i));
    tab.tabIndex=i===index?0:-1;
    panels[i].hidden=i!==index;
   });
   if(focusTab)tabs[index].focus({preventScroll:true});
   const panel=panels[index],chosen=target||panel.querySelector('[aria-current]');
   panel.scrollTop=chosen?chosen.offsetTop-(panel.clientHeight-chosen.offsetHeight)/2:0;
   return chosen;
  }
  function focusPoint(point){
   const index=point.chapter-1;
   const target=Array.from(panels[index].querySelectorAll('.pointRow')).find(row=>row.value===point.key);
   const chosen=activate(index,false,target);
   (chosen&&!chosen.disabled?chosen:tabs[index]).focus({preventScroll:true});
  }
  function openPicker(point){
   if(dialog.open||select.disabled)return;
   populate();
   dialog.showModal();
   opener.setAttribute('aria-expanded','true');
   focusPoint(point);
  }
  opener.addEventListener('click',()=>openPicker(describe(select.options[select.selectedIndex])));
  tabs.forEach((tab,index)=>{
   tab.addEventListener('click',()=>activate(index,true));
   tab.addEventListener('keydown',event=>{
    const next={ArrowLeft:1-index,ArrowRight:1-index,Home:0,End:1}[event.key];
    if(next===undefined)return;
    event.preventDefault();activate(next,true);
   });
  });
  for(const panel of panels){
   panel.addEventListener('click',event=>{
    const button=event.target.closest('.pointRow');
    if(!button||button.disabled)return;
    dialog.close();
    if(button.value===select.value)return;
    select.value=button.value;
    select.dispatchEvent(new Event('change',{bubbles:true}));
   });
   panel.addEventListener('keydown',event=>{
    const button=event.target.closest('.pointRow');
    if(!button||!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
    event.preventDefault();
    const rows=Array.from(panel.querySelectorAll('.pointRow:enabled'));
    const index=rows.indexOf(button);
    const next=event.key==='Home'?0:event.key==='End'?rows.length-1:index+(event.key==='ArrowDown'?1:-1);
    rows[next]?.focus();
   });
  }
  byId('closePoints').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
   if(event.target!==dialog)return;
   const rect=dialog.getBoundingClientRect();
   if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
  dialog.addEventListener('close',()=>{
   opener.setAttribute('aria-expanded','false');
   opener.focus({preventScroll:true});
  });
  select.addEventListener('change',sync);
  window.addEventListener('pageshow',sync);
  function refreshCastle(){
   sync();
   if(dialog.open)populate();
  }
  window.addEventListener('crystalGateChange',refreshCastle);
  window.addEventListener('crystalCastleChange',refreshCastle);
  showBungman(RPG.bungmanLocation());
  sync();
  select.after(opener);
  document.querySelector('label[for="location"]').htmlFor=opener.id;
  select.hidden=true;
 }
 return {describe,lockFor,setup};
})();
PointPicker.setup();
