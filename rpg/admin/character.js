'use strict';
function setupAdminCharacter({RPG,BABA,catalog,locations,names,api,allowed,onChange}){
 const $=id=>document.getElementById(id);
 const dialog=document.createElement('dialog');
 dialog.id='adminCharacterDialog';dialog.setAttribute('aria-labelledby','adminCharacterTitle');
 dialog.innerHTML=`
 <div class="ac-top"><div><small>회원별 관리</small><h2 id="adminCharacterTitle"></h2></div>
  <button type="button" id="adminCharacterClose">닫기</button></div>
 <div class="ac-scroll">
  <label class="ac-picker">캐릭터<select id="adminCharacterHero"></select></label>
  <div class="ac-row ac-tabs"><button type="button" id="adminGearTab">장비 현황</button><button type="button" id="adminJournalTab">도감 관리</button></div>
  <label class="ac-picker" id="adminSpotLabel">낚시터<select id="adminSpot"></select></label>
  <p id="adminCharacterStatus" role="status" aria-live="polite"></p>
  <button id="adminRetry" hidden type="button">다시 불러오기</button>
  <div id="adminGearPanel" hidden></div>
  <div id="adminJournalPanel" hidden>
   <div class="ac-meter"><div id="adminMeterLabel"></div><progress id="adminJournalMeter"></progress><small id="adminMeterNote"></small></div>
   <div class="ac-row"><button type="button" id="adminSpeciesToggle" aria-controls="adminSpeciesPanel" aria-expanded="false">개별 어종 확인</button>
    <button type="button" id="adminComplete" class="ac-primary">도감 완료</button></div>
   <div id="adminSpeciesPanel" hidden>
    <div class="ac-filter"><input type="search" id="adminSpeciesSearch" placeholder="어종 이름 검색" aria-label="어종 이름 검색">
    <label><input type="checkbox" id="adminOnlyMissing">미발견만</label></div>
    <ul id="adminSpeciesList"></ul>
   </div>
  </div>
 </div>
 <dialog id="adminMarkDialog" aria-labelledby="adminMarkTitle">
  <h3 id="adminMarkTitle"></h3><p id="adminMarkWho"></p><p id="adminMarkEffect"></p>
  <p class="ac-warning">계정 도감이 완성되면 마스터 훈장과 공개 순위에 반영됩니다.</p>
  <small>길이·무게·대물왕 점수·보상·출조 횟수는 바뀌지 않습니다.</small>
  <p role="status" id="adminMarkStatus"></p>
  <div class="ac-row"><button id="adminMarkCancel" type="button" autofocus>취소</button>
   <button id="adminMarkConfirm" type="button" class="ac-primary">등록 확정</button></div>
 </dialog>`;
 document.body.append(dialog);
 const hero=$('adminCharacterHero'),spot=$('adminSpot'),status=$('adminCharacterStatus'),scroll=dialog.querySelector('.ac-scroll');
 const gear=$('adminGearPanel'),journal=$('adminJournalPanel'),more=$('adminSpeciesPanel'),toggle=$('adminSpeciesToggle');
 const search=$('adminSpeciesSearch'),missing=$('adminOnlyMissing'),apply=$('adminMarkDialog'),submit=$('adminMarkConfirm'),cancel=$('adminMarkCancel');
 for(const k of locations)spot.add(new Option(names[k],k));
 let member=null,tab='',serial=0,record=null,pending=null,busy=false;
 const heroName=()=>RPG.heroes[hero.value][0];
 const subject=()=>({target:member.member_id,hero:hero.value});
 const openNow=()=>dialog.open&&$('gameAdmin').open&&allowed();
 function setExpanded(value){
  more.hidden=!value;toggle.setAttribute('aria-expanded',String(value));
  toggle.textContent=value?'어종 목록 접기':'개별 어종 확인';
 }
 function resetFilter(){search.value='';missing.checked=false;setExpanded(false)}
 function drawList(){
  const list=$('adminSpeciesList');list.replaceChildren();
  if(!record||more.hidden)return;
  const query=search.value.trim().replace(/\s/g,'');
  for(const name of catalog[spot.value]){
   const selected=record.seen.has(name),account=record.caught.has(name),complete=selected&&account;
   const label=fishDisplayName(name);
   if(missing.checked&&complete||query&&!label.replace(/\s/g,'').includes(query))continue;
   const item=document.createElement('li'),text=document.createElement('div'),title=document.createElement('b'),description=document.createElement('small');
   title.textContent=label;
   const accountText=account?'계정 발견':'계정 미발견';
   description.textContent=(selected?'캐릭터 발견':'캐릭터 미발견')+' · '+accountText;
   text.append(title,description);item.append(text);
   if(complete){
    const done=document.createElement('span');done.textContent='등록됨';item.append(done);
   }else{
    const b=document.createElement('button');b.type='button';b.dataset.species=name;
    b.textContent=account?'캐릭터 등록':selected?'계정 등록':'개별 등록';
    b.setAttribute('aria-label',label+' '+b.textContent);
    b.onclick=()=>ask(name);item.append(b);
   }
   list.append(item);
  }
  if(!list.children.length){
   const row=document.createElement('li');row.textContent=query?'검색한 어종이 없습니다.':'미발견 어종이 없습니다.';list.append(row);
  }
 }
 function drawJournal(data){
  const all=catalog[spot.value];
  const keys=['seen','caught'];
  if(keys.some(k=>!Array.isArray(data[k])))throw Error('도감 정보를 확인하지 못했습니다.');
  record=Object.fromEntries(keys.map(k=>[k,new Set(data[k].filter(n=>all.includes(n)))]));
  const a=record.caught.size,b=record.seen.size;
  $('adminMeterLabel').textContent='계정 도감　'+a+' / '+all.length+(data.master?'　마스터 달성':'');
  const progress=$('adminJournalMeter');progress.max=all.length;progress.value=a;progress.setAttribute('aria-label','계정 도감 완성도');
  $('adminMeterNote').textContent=heroName()+' 발견 '+b+' / '+all.length+'종　·　누적 조과 '+Number(data.count||0).toLocaleString('ko-KR')+'마리';
  const full=all.length===a&&all.length===b;
  $('adminComplete').disabled=full;
  $('adminComplete').textContent=full?'도감 완료됨':'도감 완료';
  journal.hidden=false;drawList();
 }
 async function load(note='',restoreTop=0){
  if(!openNow()||busy||!member)return;
  const id=++serial,params=subject(),k=spot.value,isGear=tab==='gear';
  record=null;gear.hidden=journal.hidden=$('adminRetry').hidden=true;
  gear.replaceChildren();$('adminSpeciesList').replaceChildren();
  $('adminGearTab').setAttribute('aria-pressed',String(isGear));$('adminJournalTab').setAttribute('aria-pressed',String(!isGear));
  $('adminSpotLabel').hidden=isGear;
  status.textContent=note||'기록을 불러오는 중…';
  try{
   const result=await api(isGear?'adminEquipment':'adminJournal',isGear?params:{...params,location:k});
   if(id!==serial||!openNow())return;
   if(result.hero!==params.hero||!isGear&&result.location!==k)throw Error('선택한 캐릭터의 정보를 다시 확인해 주세요.');
   if(isGear){renderAdminEquipment(gear,result,{RPG,BABA});gear.hidden=false}
   else drawJournal(result);
   status.textContent=note;
   scroll.scrollTop=restoreTop;
  }catch(e){
   if(id!==serial||!openNow())return;
   status.textContent=(note?note+' · ':'')+e.message;$('adminRetry').hidden=false;
  }
 }
 function ask(name){
  if(!record||!openNow()||busy||pending||tab!=='journal')return;
  const location=spot.value,all=name===null;
  const scope=all?catalog[location]:[name];
  const add=scope.filter(n=>!record.caught.has(n)).length,seen=scope.filter(n=>!record.seen.has(n)).length;
  if(!add&&!seen)return;
  pending={...subject(),location,mode:all?'point':'species',species:name,requestId:crypto.randomUUID()};
  $('adminMarkTitle').textContent=all?names[location]+' 도감 완료':fishDisplayName(name)+' 등록';
  $('adminMarkWho').textContent=member.nickname+' · '+heroName()+' · '+names[location];
  $('adminMarkEffect').textContent='계정 도감에 '+add+'종, '+heroName()+'의 발견 기록과 누적 조과에 '+seen+'마리를 추가합니다. 이미 등록된 기록은 유지됩니다.';
  $('adminMarkStatus').textContent='';submit.textContent=all?'완료 확정':'등록 확정';cancel.textContent='취소';
  apply.showModal();cancel.focus();
 }
 function dismiss(){
  if(busy)return;
  const refresh=!!pending&&submit.dataset.retry==='yes';
  pending=null;delete submit.dataset.retry;
  if(apply.open)apply.close();
  if(refresh&&openNow())load();
 }
 async function commit(){
  if(busy||!pending||!openNow()||!apply.open)return;
  const job=pending;
  if(job.target!==member.member_id||job.hero!==hero.value||job.location!==spot.value){dismiss();return}
  const top=scroll.scrollTop;
  busy=submit.disabled=cancel.disabled=true;$('adminMarkStatus').textContent='낚시 기록을 저장하는 중…';
  let result;
  try{result=await api('adminMarkJournal',job)}
  catch(e){
   if(pending!==job||!openNow())return;
   submit.dataset.retry='yes';submit.textContent='같은 요청 재시도';cancel.textContent='닫고 조회';
   $('adminMarkStatus').textContent=e.message+' 같은 요청은 한 번만 반영됩니다.';
   return;
  }finally{busy=submit.disabled=cancel.disabled=false}
  if(pending!==job||!openNow())return;
  pending=null;delete submit.dataset.retry;apply.close();
  const note=(fishDisplayName(job.species)||names[job.location])+' 등록 완료 · 계정 +'+result.added+'종 · '+heroName()+' +'+result.seenAdded+'마리';
  onChange(job.target);
  await load(note,job.mode==='point'?0:top);
 }
 function close(){
  if(apply.open)apply.close();
  pending=record=member=null;delete submit.dataset.retry;serial++;
  if(dialog.open)dialog.close();
  hero.replaceChildren();gear.replaceChildren();$('adminSpeciesList').replaceChildren();
  $('adminCharacterTitle').textContent=status.textContent='';
 }
 function open(m,id,mode){
  if(!allowed()||!$('gameAdmin').open||!m?.characters.some(h=>h.id===id)||busy)return;
  member=m;tab=mode;
  $('adminCharacterTitle').textContent=m.nickname;
  hero.replaceChildren();
  for(const h of m.characters)hero.add(new Option(RPG.heroes[h.id][0]+' · Lv.'+h.level+(h.id===m.active?' · 사용 중':''),h.id));
  hero.value=id;spot.value=locations.includes($('location').value)?$('location').value:locations[0];
  BabaDialog.picker(hero);BabaDialog.picker(spot);
  resetFilter();dialog.showModal();scroll.scrollTop=0;load();
 }
 $('adminCharacterClose').onclick=close;
 $('gameAdmin').addEventListener('close',close);
 dialog.oncancel=e=>{e.preventDefault();if(!busy)close()};
 apply.oncancel=e=>{e.preventDefault();dismiss()};
 cancel.onclick=dismiss;submit.onclick=commit;
 $('adminComplete').onclick=()=>ask(null);
 hero.onchange=()=>{if(tab==='journal'){search.value='';missing.checked=false}load()};
 spot.onchange=()=>{search.value='';missing.checked=false;load()};
 $('adminGearTab').onclick=()=>{tab='gear';load()};
 $('adminJournalTab').onclick=()=>{tab='journal';load()};
 $('adminRetry').onclick=()=>load();
 toggle.onclick=()=>{setExpanded(more.hidden);drawList()};
 search.oninput=missing.onchange=drawList;
 return {open,close};
}
