'use strict';
function setupWingLocker({RPG,BABA,art,afterChange}){
 const make=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
 };
 const eligible=c=>!!c&&RPG.level(c)>=RPG.wingLevel&&!c.wing;
 const current=hero=>BABA.hero()?.hero===hero&&eligible(BABA.hero());
 function picture(id){
  const img=make('img','wingPicture');
  img.alt='';img.draggable=false;img.src=art.url(id);
  return img;
 }
 function mount(box,c){
  const section=make('section');
  section.id='wingSlot';section.setAttribute('aria-label','천사의 날개 장착칸');
  const wing=RPG.wings[c.wing],active=RPG.activeWing(c),unlocked=eligible(c);
  const copy=make('div','wingSlotInfo');
  if(wing){
   section.dataset.equipped=c.wing;
   section.dataset.wing=c.wing;
   section.append(picture(c.wing));
   copy.append(make('b','',wing.name),
    make('small','',active?wing.effect:'Lv.100부터 효과가 적용돼요.'),
    make('small','wingBound',(active?'영구 장착':'캐릭터 귀속')+' · 교환·거래 불가'));
  }else{
   section.append(picture('harmony'));
   copy.append(make('b','','천사의 날개'),make('small','',unlocked?'4종 중 하나를 영구 장착':'Lv.100에 4종 중 하나 선택'));
  }
  section.append(copy);
  if(unlocked){
   const open=make('button','','날개 선택');
   open.id='wingChooseOpen';open.type='button';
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
  <p id="wingRule">캐릭터당 한 번만 선택할 수 있어요. <strong>변경·교환·거래 불가</strong></p>
  <div id="wingChoices"></div>
  <div id="wingPreview" hidden></div>
  <p id="wingStatus" role="status" aria-live="polite"></p>
  <div class="wingActions">
   <button type="button" id="wingLater">나중에 선택</button>
   <button type="button" id="wingBack" hidden>다시 고르기</button>
   <button type="button" id="wingConfirm" hidden>영구 장착 확정</button>
  </div>`;
 document.body.append(dialog);
 const find=id=>dialog.querySelector('#'+id);
 const title=find('wingTitle'),choices=find('wingChoices'),preview=find('wingPreview'),status=find('wingStatus');
 const later=find('wingLater'),back=find('wingBack'),confirm=find('wingConfirm');
 let owner=null,job=null,busy=false;
 function card(id,selectable){
  const wing=RPG.wings[id],node=make(selectable?'button':'div','wingCard');
  node.dataset.wing=id;
  const effect=selectable&&id==='strike'?'MAX 적중 시 기존 즉사 확률 +200%':wing.effect;
  const name=make('b','',wing.name);
  name.setAttribute('aria-label',wing.name+' · '+wing.color);
  node.append(picture(id),name,make('span','',effect));
  if(selectable){
   node.type='button';node.dataset.wingChoice=id;
   node.onclick=()=>{
    if(!dialog.open||busy||job)return;
    if(!current(owner)){status.textContent='캐릭터가 바뀌었어요. 보관함에서 다시 확인해 주세요.';return}
    job={op:'chooseWing',id,requestId:crypto.randomUUID()};
    update();
    back.focus({preventScroll:true});
   };
  }
  return node;
 }
 function update(){
  title.textContent=job?'이 날개를 영구 장착할까요?':'천사의 날개 선택';
  status.textContent='';
  choices.hidden=later.hidden=!!job;
  back.hidden=confirm.hidden=preview.hidden=!job;
  preview.replaceChildren();
  if(job)preview.append(card(job.id,false));
  if(job?.id==='strike'){
   const c=BABA.hero(),chance=hero=>Number((RPG.fightStats(hero).instantLandChance*100).toFixed(2));
   const before=chance(c),after=chance({...c,wing:'strike'});
   const text=before?'현재 장비의 MAX 즉사 확률 '+before+'% → '+after+'%':
    '현재 장비의 즉사 확률은 0%예요. MAX 즉사 효과가 있는 장비를 착용해야 확률이 올라요.';
   preview.append(make('small','wingRate',text));
  }
  dialog.scrollTop=0;
 }
 function prompt(c=BABA.hero()){
  if(!c||busy||!current(c.hero)||document.querySelector('dialog[open]'))return false;
  owner=c.hero;job=null;
  find('wingOwner').textContent=RPG.heroes[owner][0]+' · Lv.'+RPG.level(BABA.hero());
  if(!choices.children.length)for(const id of Object.keys(RPG.wings))choices.append(card(id,true));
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
  if(!current(owner)){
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
  job=owner=null;
  dialog.close();
  afterChange();
 };
 return {mount,prompt};
}
