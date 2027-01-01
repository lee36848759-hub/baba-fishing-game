'use strict';
function setupWingLocker({RPG,BABA,art,afterChange}){
 const make=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
 };
 const eligible=c=>!!c&&RPG.level(c)>=RPG.wingLevel;
 function picture(id){
  const img=make('img','wingPicture');
  img.alt='';img.draggable=false;img.src=art.url(id);
  return img;
 }
 function mount(box,c,act,blocked){
  const section=make('section');
  section.id='wingSlot';section.setAttribute('aria-label','천사의 날개 장착칸');
  const owned=RPG.ownedWing(c),wing=RPG.wings[owned],active=RPG.activeWing(c),unlocked=eligible(c);
  const copy=make('div','wingSlotInfo');
  if(wing){
   if(active)section.dataset.equipped=active;
   section.dataset.wing=owned;
   section.append(picture(owned));
   copy.append(make('b','',wing.name),
    make('small','',active?wing.effect:'보관 중 · 장착하면 외형과 효과가 적용돼요.'),
    make('small','wingBound',unlocked?'무료 변경 · 한 번에 한 종류만 장착':(active?'장착 중':'캐릭터 귀속')+' · 교환·거래 불가'));
  }else{
   section.append(picture('harmony'));
   copy.append(make('b','','천사의 날개'),make('small','',unlocked?'4종 중 하나 선택 · 자유롭게 탈착':'Lv.100에 4종 중 하나 선택'));
  }
  section.append(copy);
  if(wing&&RPG.level(c)>=RPG.wingLevel){
   const toggle=make('button','',active?'해제':'장착');
   toggle.type='button';toggle.id='wingToggle';toggle.disabled=blocked;
   toggle.setAttribute('aria-label',wing.name+' '+toggle.textContent);
   toggle.onclick=()=>act(active?'unequipWing':'equipWing');
   section.append(toggle);
  }
  if(unlocked){
   const open=make('button','',wing?'날개 변경':'날개 선택');
   open.id='wingChooseOpen';open.disabled=blocked;open.type='button';
   open.setAttribute('aria-haspopup','dialog');open.setAttribute('aria-controls','wingPicker');
   open.onclick=()=>prompt(c);
   section.append(open);
  }
  box.append(section);
 }

 const dialog=make('dialog');
 dialog.id='wingPicker';dialog.setAttribute('aria-labelledby','wingTitle');dialog.setAttribute('aria-describedby','wingRule');
 dialog.innerHTML=`
  <div id="wingOwner"></div>
  <h2 id="wingTitle" tabindex="-1" autofocus></h2>
  <p id="wingRule"></p>
  <div id="wingChoices"></div>
  <div id="wingPreview" hidden></div>
  <p id="wingStatus" role="status" aria-live="polite"></p>
  <div class="wingActions">
   <button type="button" id="wingLater">나중에 선택</button>
   <button type="button" id="wingBack" hidden>다시 고르기</button>
   <button type="button" id="wingConfirm" hidden>선택 확정</button>
  </div>`;
 document.body.append(dialog);
 const find=id=>dialog.querySelector('#'+id);
 const title=find('wingTitle'),rule=find('wingRule'),choices=find('wingChoices'),preview=find('wingPreview'),status=find('wingStatus');
 const later=find('wingLater'),back=find('wingBack'),confirm=find('wingConfirm');
 let owner=null,equipped=null,job=null,busy=false;
 let prior;
 function current(){
  const c=BABA.hero();
  return eligible(c)&&RPG.ownedWing(c)===prior&&c.hero===owner&&(c.wing||null)===equipped;
 }
 function card(id,selectable){
  const wing=RPG.wings[id],node=make(selectable?'button':'div','wingCard');
  node.dataset.wing=id;
  const name=make('b','',wing.name);
  name.setAttribute('aria-label',wing.name+' · '+wing.color);
  node.append(picture(id),name,make('span','',wing.effect));
  if(selectable){
   node.type='button';node.dataset.wingChoice=id;
   if(id===equipped){
    node.disabled=true;
    node.append(make('small','wingCurrent','장착 중'));
    return node;
   }
   node.onclick=()=>{
    if(!dialog.open||busy||job||id===equipped)return;
    if(!BABA.canSwitchPreset()||BABA.bagBusy()||!current()){status.textContent='캐릭터나 장착 상태가 바뀌었어요. 보관함에서 다시 확인해 주세요.';return}
    job={op:prior?'switchWing':'chooseWing',id,slot:prior?(equipped?'on:':'off:')+prior:null,requestId:crypto.randomUUID()};
    update();
    back.focus({preventScroll:true});
   };
  }
  return node;
 }
 function update(){
  title.textContent=job?'이 날개를 장착할까요?':'천사의 날개 선택';
  rule.replaceChildren('Lv.100부터 보관함에서 무료로 변경할 수 있어요. ',make('strong','','장착한 날개 하나의 효과만 적용됩니다.'));
  later.textContent=prior?'그대로 두기':'나중에 선택';
  confirm.textContent='장착하기';
  status.textContent='';
  choices.hidden=later.hidden=!!job;
  back.hidden=confirm.hidden=preview.hidden=!job;
  preview.replaceChildren();
  if(job)preview.append(card(job.id,false));
  if(job&&(job.id==='strike'||equipped==='strike')){
   const c=BABA.hero(),next={...c,wing:job.id};
   if(!RPG.fightStats(c).instantLandChance){
    preview.append(make('small','wingRate','현재 장비의 즉사 확률은 0%예요. MAX 즉사 효과가 있는 장비를 착용해야 확률이 올라요.'));
   }else{
    preview.append(make('small','wingRate','MAX 적중 시 즉사 확률 · 현재 → 변경 후'));
    for(const {label,fish} of RPG.instantLandGrades){
     const chance=hero=>Number((RPG.fightStats(hero,fish).instantLandChance*100).toFixed(2))+'%';
     preview.append(make('small','wingRate',label+' '+chance(c)+' → '+chance(next)));
    }
   }
  }
  dialog.scrollTop=0;
 }
 function prompt(c=BABA.hero()){
  const live=BABA.hero();
  if(!BABA.canSwitchPreset()||BABA.bagBusy()||!c||busy||!eligible(live)||live.hero!==c.hero||document.querySelector('dialog[open]'))return false;
  owner=live.hero;prior=RPG.ownedWing(live);equipped=live.wing||null;job=null;
  find('wingOwner').textContent=RPG.heroes[owner][0]+' · Lv.'+RPG.level(live)+(equipped?' · '+RPG.wings[equipped].name+' 장착 중':'');
  choices.replaceChildren(...Object.keys(RPG.wings).map(id=>card(id,true)));
  update();dialog.showModal();
  return true;
 }
 later.onclick=()=>{if(!busy)dialog.close()};
 back.onclick=()=>{
  if(busy||!job)return;
  const id=job.id;job=null;update();
  choices.querySelector('[data-wing-choice="'+id+'"]').focus({preventScroll:true});
 };
 dialog.addEventListener('cancel',e=>{
  if(busy||job)e.preventDefault();
  if(!busy&&job)back.click();
 });
 confirm.onclick=async()=>{
  if(!dialog.open||busy||!job)return;
  if(!BABA.canSwitchPreset()||BABA.bagBusy()||!current()){
   status.textContent='캐릭터나 장착 상태가 바뀌었어요. 보관함에서 다시 확인해 주세요.';
   return;
  }
  busy=back.disabled=confirm.disabled=true;
  status.textContent='날개를 장착하고 있어요…';
  try{
   // Keep the same request ID on retry, even if the first response was lost.
   await BABA.api('rpg',job);
  }catch(e){
   status.textContent=e.message||'장착 여부를 확인할 수 없어요. 다시 시도해 주세요.';
   return;
  }finally{
   busy=back.disabled=confirm.disabled=false;
  }
  job=owner=equipped=null;
  dialog.close();
  afterChange();
 };
 return {mount,prompt,eligible};
}
