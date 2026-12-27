// Keep the original option values and change handlers as the source of truth.
// Each renderer calls picker() again when it replaces the options or sets a value.
window.BabaDialog=(()=>{
 'use strict';
 const openers=new WeakMap();
 const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
 };
 const button=(cls,text,click)=>{
  const b=el('button',cls,text);b.type='button';b.onclick=click;return b;
 };
 function panel(title,kind){
  const dialog=el('dialog','babaDialog '+kind);
  dialog.setAttribute('aria-labelledby','babaDialogTitle');
  const head=el('div','bdHead'),heading=el('h2','',title);
  heading.id='babaDialogTitle';head.append(heading);dialog.append(head);
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  return {dialog,head};
 }
 function show(dialog,trigger,done){
  const owner=trigger?.closest('dialog');
  const cancel=()=>dialog.close();
  owner?.addEventListener('close',cancel);
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{
   owner?.removeEventListener('close',cancel);
   dialog.remove();
   // Restore a button, never the editable number field that opened the pad.
   if(trigger?.isConnected&&(!owner||owner.open)&&!isPadField(trigger))trigger.focus({preventScroll:true});
   done(dialog.returnValue==='accept'&&(!owner||owner.open));
  },{once:true});
  dialog.showModal();
 }
 function message(title,text,action){
  if(document.querySelector('.babaDialog'))return Promise.resolve(false);
  const {dialog}=panel(title,'bdMessage'),body=el('p','bdBody',text),actions=el('div','bdActions');
  body.id='babaDialogText';dialog.setAttribute('aria-describedby',body.id);
  if(action)actions.append(button('bdCancel','취소',()=>dialog.close()));
  actions.append(button('bdPrimary',action||'확인',()=>dialog.close('accept')));
  actions.firstChild.autofocus=true;
  dialog.append(body,actions);
  return new Promise(resolve=>show(dialog,document.activeElement,resolve));
 }
 const normalize=text=>text.normalize('NFKC').toLowerCase().replace(/[\s·_-]/g,'');
 function choose(select,trigger,title,items){
  if(select.matches(':disabled')||!select.length||document.querySelector('.babaDialog'))return;
  const {dialog,head}=panel(title,'bdPicker');
  let choice;
  function dismiss(option){
   if(!dialog.open)return;
   choice=option;
   dialog.close(option?'accept':'');
  }
  head.append(button('bdClose','닫기',()=>dismiss()));
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  const list=el('div','bdList'),search=el('input','bdSearch');
  const options=[...select.options].filter(o=>!o.hidden&&!o.parentElement.hidden);
  const numeric=options.every(o=>/^\d+(회|장)?$/.test(o.label));
  // Quantity selectors (tickets, lottery and rolled gear) keep their original
  // options as the authority, including disabled choices and non-contiguous values.
  if(numeric&&options.length&&options.every(o=>o.value===String(parseInt(o.label,10)))){
   const choices=options.filter(o=>!o.matches(':disabled'));
   if(choices.length)keypad(select,'',{trigger,title,choices});
   return;
  }
  if(numeric)list.classList.add('bdNumbers');
  if(!numeric&&options.length>8){
   search.type='search';search.autocomplete='off';
   search.placeholder=items?'아이템 이름 검색':'목록 검색';
   search.setAttribute('aria-label',search.placeholder);dialog.append(search);
  }
  dialog.append(list);
  function render(){
   const query=normalize(search.value),frag=document.createDocumentFragment();
   let group;
   for(const option of options){
    const parent=option.parentElement;
    if(!parent)continue;
    const category=parent.tagName==='OPTGROUP'?parent.label:'';
    if(query&&!normalize(category+' '+option.label).includes(query))continue;
    if(category&&parent!==group)frag.append(el('h3','',category));
    group=parent;
    const row=button('bdRow','',()=>dismiss(option));
    row.disabled=option.matches(':disabled');
    if(option.selected)row.setAttribute('aria-current','true');
    const id=option.value;
    if(items&&RPG.goods[id]){
     const src=BABA.shopImage(id);
     if(src){
      const img=el('img',RPG.goods[id].forgeLevel===7?'forgeAura':'');
      img.alt='';img.loading='lazy';img.onerror=()=>img.remove();img.src=src;row.append(img);
     }
     const [name,...details]=option.label.split(' · '),copy=el('span');
     setEpicItemText(copy,name,id);
     if(details.length)copy.append(el('small','',details.join(' · ')));
     row.append(copy);
    }else row.append(el('span','',option.label));
    frag.append(row);
   }
   if(!frag.childElementCount){
    const empty=el('p','bdEmpty','검색 결과가 없습니다.');empty.setAttribute('role','status');frag.append(empty);
   }
   list.replaceChildren(frag);list.scrollTop=0;
  }
  search.oninput=render;
  dialog.addEventListener('keydown',e=>{
   if(e.isComposing||e.keyCode===229)return;
   // Escape in a search input otherwise just clears the query.
   if(e.key==='Escape'){e.preventDefault();dismiss();return}
   const fromSearch=e.target===search;
   if(!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End'].includes(e.key)||
     (fromSearch&&!['ArrowDown','ArrowUp'].includes(e.key)))return;
   const rows=[...list.querySelectorAll('button:enabled')],i=rows.indexOf(e.target);
   const columns=numeric?getComputedStyle(list).gridTemplateColumns.split(' ').length:1;
   const offset={ArrowDown:columns,ArrowUp:-columns,ArrowRight:1,ArrowLeft:-1}[e.key];
   const index=e.key==='End'?rows.length-1:e.key==='Home'||i<0?0:i+offset;
   e.preventDefault();rows[index]?.focus();
  });
  dialog.onclick=e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
  };
  render();trigger.setAttribute('aria-expanded','true');
  show(dialog,trigger,accepted=>{
   trigger.setAttribute('aria-expanded','false');
   if(!accepted||!choice||!select.isConnected||choice.closest('select')!==select||
      select.matches(':disabled')||choice.matches(':disabled')||choice.selected)return;
   select.selectedIndex=choice.index;
   select.dispatchEvent(new Event('input',{bubbles:true}));
   select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  const selected=list.querySelector('[aria-current]:enabled')||list.querySelector('button:enabled');
  if(selected){
   selected.focus({preventScroll:true});
   const row=selected.getBoundingClientRect(),box=list.getBoundingClientRect();
   list.scrollTop+=row.top-box.top-(box.height-row.height)/2;
  }
 }
 function picker(select,{items=false}={}){
  let sync=openers.get(select);
  if(!sync){
   const label=select.labels?.[0];
   const title=select.getAttribute('aria-label')||label?.firstChild?.textContent.trim()||'선택';
   const trigger=button('babaPicker','',()=>choose(select,trigger,title,items));
   const value=el('span');trigger.append(value);
   trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
   if(label?.htmlFor&&select.id){
    trigger.id=select.id+'Picker';label.htmlFor=trigger.id;
   }
   select.before(trigger);select.classList.add('babaSource');
   sync=()=>{
    const current=select.selectedOptions[0]?.label||'선택할 항목 없음';
    value.textContent=current;
    trigger.setAttribute('aria-label',title+', '+current);
    trigger.disabled=select.disabled||!select.length;
    trigger.hidden=select.hidden;
   };
   openers.set(select,sync);select.addEventListener('change',sync);
  }
  sync();
 }
 // Dynamic shop, mail and gear panels all use the same integer editor.
 // Keep drafts local. Only the existing field's own handlers update totals.
 const integerField=input=>input instanceof HTMLInputElement&&
  (input.type==='number'||(input.type==='text'&&input.inputMode==='numeric'))&&
  !input.readOnly&&!input.matches(':disabled');
 const fmt=n=>n.toLocaleString('ko-KR');
 function keypad(input,first='',picker=null,growth=null){
  if(document.querySelector('.babaDialog')||!input.isConnected||input.matches(':disabled')||(input.readOnly&&!muted.has(input)))return;
  prepare(input);
  editing=input;
  // showModal remembers the active element. Clear a previously focused
  // editor first, so the browser cannot reopen the IME on close or Escape.
  const active=document.activeElement;
  if(active instanceof HTMLInputElement||active instanceof HTMLTextAreaElement)active.blur();
  const trigger=picker?.trigger||input;
  const label=input.labels?.[0]?.firstChild?.textContent.trim();
  const choice=()=>picker?.choices.find(o=>o.value===draft&&o.closest('select')===input&&
   !o.hidden&&!o.parentElement.hidden&&!o.matches(':disabled'));
  if(picker)trigger.setAttribute('aria-expanded','true');
  const {dialog}=panel(growth?.title||picker?.title||input.getAttribute('aria-label')||label||'숫자 입력','bdPad');
  const display=el('output','bdValue'),hint=el('small','bdLimit'),keys=el('div','bdKeys');
  const actions=el('div','bdActions');
  const ok=button('bdPrimary',growth?'배분하기':'확인',accept);
  const low=growth?1:picker?Math.min(...picker.choices.map(o=>+o.value)):Number(input.min||0);
  const high=growth?growth.available:picker?Math.max(...picker.choices.map(o=>+o.value)):input.max?Number(input.max):input.id==='mailCoins'?Math.min(2147483647,typeof BABA==='undefined'?2147483647:BABA.hero()?.coins??0):Number.MAX_SAFE_INTEGER;
  const capped=high!==Number.MAX_SAFE_INTEGER;
  const range=high<low?'입력할 수 있는 수량이나 금액이 없습니다.':capped?fmt(low)+' ~ '+fmt(high):fmt(low)+' 이상';
  const valid=()=>draft!==''&&Number.isSafeInteger(+draft)&&+draft>=low&&+draft<=high&&(!picker||!!choice());
  let draft=growth?'':first||input.value,replace=!first;
  function refresh(){
   display.textContent=draft?fmt(+draft):'–';
   display.dataset.replace=String(replace&&!!draft);
   ok.disabled=!valid();
   hint.dataset.error=String(!!draft&&ok.disabled);
   hint.textContent=ok.disabled&&draft&&high>=low?'범위를 확인하세요 · '+range:range;
   if(growth){
    hint.textContent=ok.disabled
     ?(draft?'배분 가능 ':'추가할 포인트 ')+range+' P'
     :'배분 누계 +'+fmt(growth.allocated+Number(draft))+' P · 남은 '+fmt(high-Number(draft))+' P';
   }
  }
  function edit(key){
   if(key==='전체 삭제')draft='';
   else if(key==='지우기')draft=draft.slice(0,-1);
   else if(key==='최대')draft=String(high);
   else{
    const next=((replace?'':draft)+key).replace(/^0+(?=\d)/,'');
    if(next.length>16||!Number.isSafeInteger(+next)){hint.textContent='입력할 수 있는 자릿수를 넘었습니다.';return}
    draft=next;
   }
   replace=false;refresh();
  }
  function accept(){if(valid())dialog.close('accept')}
  for(const key of ['1','2','3','4','5','6','7','8','9','전체 삭제','0','지우기']){
   keys.append(button(key.length>1?'bdEdit':'bdDigit',key,()=>edit(key)));
  }
  const readout=el('div','bdReadout');readout.append(display);
  if(capped&&high>=low)readout.append(button('bdMax','최대',()=>edit('최대')));
  actions.append(button('bdCancel','취소',()=>dialog.close()),ok);
  dialog.append(readout,hint,keys,actions);
  display.tabIndex=-1;display.autofocus=true;
  dialog.addEventListener('keydown',e=>{
   if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
   if(/^\d$/.test(e.key))edit(e.key);
   else if(e.key==='Backspace')edit('지우기');
   else if(e.key==='Delete')edit('전체 삭제');
   else if(e.key==='Enter'&&(e.target===display||e.target===dialog))accept();
   else return;
   e.preventDefault();
   if(dialog.open)display.focus({preventScroll:true});
  });
  dialog.addEventListener('paste',e=>{
   e.preventDefault();
   const s=e.clipboardData.getData('text').trim().replace(/,/g,'');
   if(/^\d+$/.test(s))edit(s);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close()});
  refresh();
  show(dialog,trigger,accepted=>{
   if(picker)trigger.setAttribute('aria-expanded','false');
   editing=null;
   if(growth){
    // The locker can re-render during status polling. Its callback
    // verifies the live hero and balance rather than a stale DOM button.
    if(accepted&&valid())growth.apply(Number(draft));
    return;
   }
   if(muted.has(input)&&document.activeElement===input)input.blur();
   restore(input);
   if(!accepted||!input.isConnected||input.matches(':disabled')||input.readOnly||
      !valid()||+draft<Number(input.min||0)||(input.max&&+draft>Number(input.max))||
      input.value===draft)return;
   if(picker)input.selectedIndex=choice().index;else input.value=draft;
   input.dispatchEvent(new Event('input',{bubbles:true}));
   input.dispatchEvent(new Event('change',{bubbles:true}));
  });
 }
 // Preserve the original input (valueAsNumber, validity, form handlers).
 // Android keyboards can ignore inputmode=none on an editable number input.
 const muted=new WeakMap(),presses=new Map();
 let editing=null;
 const isPadField=input=>muted.has(input)||integerField(input);
 function padTarget(node){
  if(isPadField(node))return node;
  if(!(node instanceof Element)||node.closest('button,a,select,input,textarea'))return null;
  const field=node.closest('label')?.control;
  return isPadField(field)?field:null;
 }
 function prepare(input){
  if(!integerField(input)||muted.has(input))return;
  muted.set(input,input.getAttribute('inputmode'));
  input.readOnly=true;input.inputMode='none';
 }
 function restore(input){
  if(!muted.has(input))return;
  const mode=muted.get(input);muted.delete(input);
  input.readOnly=false;
  if(mode===null)input.removeAttribute('inputmode');else input.inputMode=mode;
 }
 // Leave touch scrolling alone, including a swipe that ends outside the label.
 document.addEventListener('pointerdown',e=>{
  const input=padTarget(e.target);
  if(!input)return;
  prepare(input);presses.set(e.pointerId,input);
 },true);
 function endPress(e){
  const input=presses.get(e.pointerId);
  if(!input)return;
  presses.delete(e.pointerId);
  if(input!==editing&&input!==document.activeElement)restore(input);
 }
 document.addEventListener('pointercancel',endPress,true);
 document.addEventListener('pointerup',endPress,true);
 document.addEventListener('mousedown',e=>{
  if(padTarget(e.target))e.preventDefault();
 },true);
 document.addEventListener('focus',e=>prepare(e.target),true);
 document.addEventListener('focusout',e=>{if(e.target!==editing)restore(e.target)},true);
 document.addEventListener('click',e=>{
  const input=padTarget(e.target);
  if(!input)return;
  e.preventDefault();keypad(input);
 },true);
 document.addEventListener('keydown',e=>{
  if(isPadField(e.target)&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&
     (/^\d$/.test(e.key)||['Enter',' '].includes(e.key))){
   e.preventDefault();e.stopPropagation();keypad(e.target,e.key.length===1?e.key.trim():'');
  }
 },true);
 // Use a button as the opener. No editable field ever receives focus on Android.
 function growth(trigger,label,available,allocated,apply){
  keypad(trigger,'',null,{title:label+' 포인트 배분',available,allocated,apply});
 }
 return {picker,growth,confirm:message,notice:(title,text)=>message(title,text)};
})();
