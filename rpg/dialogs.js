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
   if(trigger?.isConnected&&(!owner||owner.open))trigger.focus({preventScroll:true});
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
  if(numeric)list.classList.add('bdNumbers');
  if(options.length>(numeric?24:8)){
   search.type='search';search.autocomplete='off';
   if(numeric)search.inputMode='numeric';
   search.placeholder=numeric?'숫자 검색':items?'아이템 이름 검색':'목록 검색';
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
 return {picker,confirm:message,notice:(title,text)=>message(title,text)};
})();
