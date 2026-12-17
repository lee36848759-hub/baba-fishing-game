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
  return {key:option.value,title,stars,level,detail,label,
   recommended:label.includes('추천'),chapter:level>100?2:1};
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
  opener.setAttribute('aria-describedby','tripResetTime');
  function span(cls,text=''){
   const el=document.createElement('span');
   el.className=cls;el.textContent=text;return el;
  }
  function picture(key){
   const thumb=span('pointView');
   thumb.setAttribute('aria-hidden','true');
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
   const info=span('pointMeta','챕터 '+point.chapter+' · '+(point.recommended?'추천 ':'')+'Lv.'+point.level);
   info.append(span('pointStars',point.stars));
   body.append(span('pointName',point.title),info);
   opener.setAttribute('aria-label','낚시 장소 선택, 챕터 '+point.chapter+', '+point.label);
   opener.replaceChildren(picture(point.key),body,span('pointArrow'));
  }
  function row(option,point){
   const button=document.createElement('button');
   button.type='button';button.className='pointRow';button.value=option.value;
   const state=BABA.shopState(),lock=RPG.crystalGateLock(state,point.key);
   button.disabled=option.disabled||!!lock;
   if(lock)point.detail=lock;
   if(point.key==='crystalGate')point.detail='챔피언 이상 · '+(state.crystalGateUnlocked?'성문 열림':'성문 닫힘');
   button.setAttribute('aria-label',point.title+' · Lv.'+point.level+' · '+point.detail);
   if(option.selected)button.setAttribute('aria-current','true');
   const body=span('pointText'),meta=span('pointMeta'),level=span('pointLevel');
   meta.append(span('pointStars',point.stars));
   if(point.detail)meta.append(span('pointDetail',point.detail));
   if(point.recommended)level.append(span('pointRecommended','추천'));
   level.append('Lv.'+point.level);
   body.append(span('pointName',point.title),meta);
   button.append(picture(point.key),body,level);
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
  function activate(index,focusTab){
   tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',String(index===i));
    tab.tabIndex=i===index?0:-1;
    panels[i].hidden=i!==index;
   });
   if(focusTab)tabs[index].focus({preventScroll:true});
   const panel=panels[index],chosen=panel.querySelector('[aria-current]');
   panel.scrollTop=chosen?chosen.offsetTop-(panel.clientHeight-chosen.offsetHeight)/2:0;
   return chosen;
  }
  opener.addEventListener('click',()=>{
   if(dialog.open||select.disabled)return;
   populate();
   const index=describe(select.options[select.selectedIndex]).chapter-1;
   dialog.showModal();
   opener.setAttribute('aria-expanded','true');
   const chosen=activate(index,false);
   (chosen||tabs[index]).focus({preventScroll:true});
  });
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
  window.addEventListener('crystalGateChange',()=>{
   sync();
   if(dialog.open)populate();
  });
  sync();
  select.after(opener);
  document.querySelector('label[for="location"]').htmlFor=opener.id;
  select.hidden=true;
 }
 return {describe,setup};
})();
PointPicker.setup();
