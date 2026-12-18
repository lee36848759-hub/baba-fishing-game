function setupBabaMailbox({BABA,RPG,onIndicator,canUse}){
 const el=(tag,cls='',text='')=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
 };
 const button=(id,label,handler,cls='')=>{
  const b=el('button',cls,label);
  if(id)b.id=id;
  b.type='button';
  b.onclick=()=>{if(!busy&&!b.disabled&&b.isConnected)return handler()};
  return b;
 };
 const field=(id,label,input)=>{
  const box=el('label','mailField',label);
  input.id=id;box.append(input);return box;
 };
 const dialog=el('dialog'),bar=el('div','mailBar'),title=el('h2','','우편함');
 const tabs=el('nav','mailTabs'),panel=el('div','mailPanel'),status=el('div'),actions=el('div','mailActions');
 let busy=false,box='inbox',view='list',letters=[],more=false,top=0;
 let draft=null,lastSend=null,searchTimer;
 dialog.id='babaMailbox';title.id='mailHeading';status.id='mailStatus';
 dialog.setAttribute('aria-labelledby',title.id);
 status.setAttribute('role','status');tabs.setAttribute('aria-label','우편함 메뉴');
 bar.append(title,button('mailClose','닫기',close));
 const inbox=button('mailInbox','받은 우편',()=>list('inbox'));
 const sent=button('mailSent','보낸 우편',()=>list('sent'));
 const write=button('mailCompose','우편 쓰기',()=>compose());
 tabs.append(inbox,sent,write);dialog.append(bar,tabs,panel,status,actions);
 document.body.append(dialog);
 dialog.addEventListener('cancel',e=>{
  e.preventDefault();
  if(busy)return;
  const back=dialog.querySelector('#mailBack');
  if(back)back.click();else close();
 });
 function close(){
  if(busy)return;
  clearTimeout(searchTimer);dialog.close();draft=null;letters=[];
  panel.replaceChildren();actions.replaceChildren();status.textContent='';
 }
 function page(next){
  clearTimeout(searchTimer);
  view=next;dialog.dataset.view=view;
  panel.replaceChildren();actions.replaceChildren();status.textContent='';
  const current=view==='compose'||view==='review'?write:box==='inbox'?inbox:sent;
  for(const b of [inbox,sent,write])b.setAttribute('aria-pressed',String(b===current));
  panel.scrollTop=0;
 }
 async function mail(payload,done){
  if(busy||!dialog.open)return;
  if(!canUse()){status.textContent='메인 화면에서 우편함을 이용해 주세요.';return}
  busy=true;
  dialog.setAttribute('aria-busy','true');
  const locked=dialog.querySelectorAll('button:enabled');
  for(const b of locked)b.disabled=true;
  status.textContent=({list:'우편을 불러오는 중…',read:'우편을 여는 중…',claim:'첨부 보상을 받는 중…',send:'우편을 보내는 중…',delete:'우편을 삭제하는 중…'})[payload.op];
  try{
   const data=await BABA.api('mail',payload);
   onIndicator(data.hasMail);
   status.textContent='';
   done(data);
  }catch(error){status.textContent=error.message||'잠시 후 다시 시도해 주세요.'}
  finally{
   for(const b of locked)b.disabled=false;
   dialog.removeAttribute('aria-busy');busy=false;
  }
 }
 function open(){
  if(dialog.open||!canUse())return;
  box='inbox';letters=[];more=false;
  page('list');dialog.showModal();
  tabs.hidden=!!BABA.local;
  if(BABA.local){
   panel.append(el('p','mailEmpty','회원 계정으로 접속하면 우편함을 이용할 수 있어요.'));
   return;
  }
  return list('inbox');
 }
 const stamp=iso=>new Date(iso).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const name=id=>RPG.goods[id]?.name||id;
 const coinText=coins=>coins.toLocaleString('ko-KR')+'코인';
 function senderLabel(letter,incoming){
  const label=el('strong','',letter.peer);
  if(letter.notice)label.prepend(el('span','mailNotice','공지'));
  else if(incoming!=null)label.prepend(incoming?'보낸 사람  ':'받는 사람  ');
  return label;
 }
 function list(which,append=false){
  const query={op:'list',box:which};
  if(append)query.before=letters.at(-1).id;
  return mail(query,data=>{
   const previous=append?panel.scrollTop:0;
   top=previous;box=which;letters=append?letters.concat(data.letters):data.letters;
   more=!!data.more&&data.letters.length>0;
   renderList(previous);
  });
 }
 function renderList(previous=0){
  page('list');
  const incoming=box==='inbox';
  if(!letters.length)panel.append(el('p','mailEmpty',incoming?'받은 우편이 없습니다.':'보낸 우편이 없습니다.'));
  for(const letter of letters){
   const row=button('','',()=>{
    top=panel.scrollTop;
    if(incoming&&!letter.readAt)return mail({op:'read',mailId:letter.id},data=>detail(data.letter));
    detail(letter);
   },'mailRow');
   row.dataset.mailId=letter.id;
   const unread=!letter.readAt,items=letter.items||[];
   const head=el('span','mailLine');
   head.append(senderLabel(letter),el('small','',stamp(letter.sentAt)));
   const flags=el('span','mailFlags');
   flags.append(el('small',incoming&&unread?'new':'',unread?'안 읽음':'읽음'));
   const rewards=[letter.coins&&coinText(letter.coins),items.length&&'아이템 '+items.length+'종'].filter(Boolean);
   if(rewards.length)flags.append(el('small',!letter.claimedAt?'gift':'',
    rewards.join(' · ')+' · '+(letter.claimedAt?'수령 완료':incoming?'받기 가능':'미수령')));
   const excerpt=letter.body||items.map(i=>name(i.id)).join(', ')||(incoming?'코인 선물이 도착했어요.':'코인 선물');
   row.append(head,el('span','mailExcerpt',excerpt),flags);
   panel.append(row);
  }
  if(more)panel.append(button('mailMore','이전 우편 더 보기',()=>list(box,true)));
  panel.scrollTop=previous;
 }
 async function deleteLetter(letter){
  const message=box==='sent'?'보낸 우편함에서만 삭제됩니다. 상대방의 우편과 첨부 보상은 그대로 유지됩니다.':
   '받은 우편함에서 이 우편만 삭제합니다. 삭제한 우편은 복구할 수 없습니다.';
  busy=true;
  try{
   if(!await BabaDialog.confirm('우편을 삭제할까요?',message,'삭제'))return;
  }finally{busy=false}
  let reload=false;
  await mail({op:'delete',mailId:letter.id,box},()=>{
   // The detail shown immediately after sending has no cached list.
   reload=!letters.length||letters.length===1&&more;
   letters=letters.filter(item=>item.id!==letter.id);
   if(reload){more=false;page('list');return}
   renderList(top);
   status.textContent='우편을 삭제했습니다.';
  });
  if(reload)await list(box);
 }
 function detail(letter){
  page('detail');
  const index=letters.findIndex(item=>item.id===letter.id);
  if(index!==-1)letters[index]=letter;
  const incoming=box==='inbox',items=letter.items||[];
  const pending=incoming&&!letter.claimedAt&&(items.length>0||letter.coins>0);
  const info=el('div','mailLine');
  info.append(senderLabel(letter,incoming),el('small','',stamp(letter.sentAt)));
  panel.append(info);
  const remove=button('mailDelete','삭제',()=>deleteLetter(letter));
  if(pending){
   const note=el('small','mailWarning','첨부 보상을 모두 받은 뒤 우편을 삭제할 수 있습니다.');
   note.id='mailDeleteNote';panel.append(note);
   remove.disabled=true;remove.setAttribute('aria-describedby',note.id);
  }
  if(letter.body)panel.append(el('p','mailPaper',letter.body));
  if(!incoming)panel.append(el('small','mailNote',letter.readAt?'읽음 · '+stamp(letter.readAt):'아직 읽지 않았습니다.'));
  if(items.length||letter.coins){
   if(letter.coins)panel.append(el('strong','mailCoins',coinText(letter.coins)));
   if(items.length)panel.append(el('b','mailLabel','첨부 물품 '+items.length+'종'));
   for(const item of items)panel.append(itemCard(item));
   if(letter.claimedAt)panel.append(el('small','mailDone','수령 완료 · '+stamp(letter.claimedAt)));
   else if(!incoming)panel.append(el('small','mailNote','상대방이 아직 수령하지 않았습니다.'));
  }
  actions.append(button('mailBack','목록',()=>index===-1?list(box):renderList(top)),remove);
  if(incoming){
   if(!letter.notice)actions.append(button('mailReply','답장',()=>compose(letter)));
   if(pending)actions.append(button('mailClaim','모두 받기',()=>mail({op:'claim',mailId:letter.id},data=>{
    detail(data.letter);
    status.textContent=letter.coins?coinText(letter.coins)+(items.length?'과 첨부 아이템을':'을')+' 받았습니다.':'첨부 물품을 보관함에 넣었습니다.';
   }),'mailGold'));
  }
 }
 function itemCard({id,qty,wear=[]},remove){
  const row=el('div','mailItemRow'),info=el('div');
  const img=el('img'),src=BABA.shopImage(id);
  if(src){img.src=src;img.alt='';img.onerror=()=>{img.hidden=true};row.append(img)}
  info.append(el('strong','',name(id)+' × '+qty));
  if(wear.length){
   const health=wear.slice(0,qty).map(v=>Math.max(0,v)+'%');
   if(qty>health.length)health.push('100% × '+(qty-health.length));
   info.append(el('small','mailWear','내구도 '+health.join(', ')));
  }
  const effect=BABA.gearEffect(id);
  if(effect)info.append(el('small','',effect));
  row.append(info);
  if(remove){
   const b=button('','빼기',remove);
   b.setAttribute('aria-label',name(id)+' 빼기');row.append(b);
  }
  return row;
 }
 function stock(){
  const state=BABA.shopState(),hero=BABA.hero(),items=[];
  for(const [id,count] of Object.entries(hero?.bag||{})){
   if(id==='j0'||!RPG.requestKey(id)||RPG.tradeLocked(state,id))continue;
   const available=count-RPG.wearers(state,id).length;
   if(available>0)items.push({id,available,wear:hero.wornStock?.[id]||[]});
  }
  return items.sort((a,b)=>name(a.id).localeCompare(name(b.id),'ko'));
 }
 function compose(reply){
  page('compose');
  if(!draft||reply&&draft.replyTo!==reply.id)
   draft={recipient:reply?.peer||'',replyTo:reply?.id,body:'',coins:'',items:[]};
  const person=el('input'),matches=el('div','mailMatches'),hint=el('small','mailNote');
  person.autocomplete='off';person.maxLength=200;person.placeholder='닉네임을 검색하고 선택하세요';
  person.value=draft.recipient;matches.id='mailMatches';hint.setAttribute('role','status');
  const body=el('textarea'),counter=el('small','mailCount');
  body.maxLength=500;body.rows=3;body.placeholder='코인이나 물품만 보낼 때는 비워 두세요.';body.value=draft.body;
  const message=field('mailBody','내용',body);message.append(counter);
  const coins=el('input'),coinHint=el('small','mailNote');
  coins.inputMode='numeric';coins.autocomplete='off';coins.placeholder='0';coins.value=draft.coins;
  coinHint.id='mailCoinHint';coinHint.setAttribute('role','status');
  coins.setAttribute('aria-describedby',coinHint.id);
  const attached=el('div','mailAttached'),label=el('b','mailLabel');
  const select=el('select'),qty=el('input'),picker=el('div','mailPicker'),preview=el('div','mailPreview');
  qty.type='number';qty.inputMode='numeric';qty.min=1;qty.step=1;qty.value='1';
  const add=button('mailAttach','첨부',()=>{
   const item=chosen(),n=qty.valueAsNumber;
   if(!item||!valid(item,n)||draft.items.length>=5)return;
   draft.items.push({id:item.id,qty:n,wear:item.wear.slice(0,n)});
   refreshItems();
  });
  const review=button('mailReview','보내기 확인',()=>{
   sync();
   if(!review.disabled)reviewDraft(Number(draft.coins));
  },'mailGold');
  panel.append(field('mailRecipient','받는 사람',person),hint,matches,message,
   field('mailCoins','보낼 코인',coins),coinHint,label,attached,picker,preview,
   el('small','mailNote','착용 중이거나 거래가 잠긴 물품은 제외됩니다. 같은 장비는 내구도가 줄어든 것부터 보냅니다.'));
  picker.append(field('mailItem','보관함 물품',select),field('mailQty','수량',qty),add);
  actions.append(button('mailBack','목록',()=>letters.length?renderList(top):list(box)),review);
  function sync(){
   counter.textContent=body.value.length+' / 500';
   const amount=Number(draft.coins),balance=BABA.hero()?.coins??0;
   const error=!/^\d*$/.test(draft.coins)?'코인은 숫자만 입력하세요.':
    amount>2147483647?'한 통에 최대 2,147,483,647코인까지 보낼 수 있습니다.':
    amount>balance?'보유 코인이 부족합니다.':'';
   coins.setAttribute('aria-invalid',String(!!error));
   coinHint.className=error?'mailWear':'mailNote';
   coinHint.textContent='보유 '+coinText(balance)+(error?' · '+error:amount?' · 발송 후 '+coinText(balance-amount):'');
   review.disabled=!!error||!draft.recipient||(!draft.body.trim()&&!draft.items.length&&!amount)||draft.body.length>500;
  }
  let searchId=0;
  function selected(nickname){
   draft.recipient=nickname;person.value=nickname;
   hint.textContent='선택한 회원 · '+nickname;matches.replaceChildren();sync();
  }
  if(draft.recipient)selected(draft.recipient);
  person.oninput=()=>{
   const ticket=++searchId,term=person.value.trim();
   clearTimeout(searchTimer);draft.recipient='';delete draft.replyTo;matches.replaceChildren();hint.textContent='';sync();
   if(!term)return;
   const current=()=>ticket===searchId&&dialog.open&&person.isConnected;
   hint.textContent='검색 중…';
   searchTimer=setTimeout(async()=>{
    if(!current()||!canUse())return;
    try{
     const {buyers}=await BABA.api('market',{op:'searchBuyers',term});
     if(!current())return;
     hint.textContent=buyers.length?'받는 사람을 선택하세요.':'일치하는 회원이 없습니다.';
     for(const candidate of buyers){
      const nickname=typeof candidate==='string'?candidate:candidate.nickname;
      if(nickname)matches.append(button('',nickname,()=>selected(nickname)));
     }
    }catch(error){if(current())hint.textContent=error.message}
   },250);
  };
  body.oninput=()=>{draft.body=body.value;sync()};
  coins.oninput=()=>{draft.coins=coins.value;sync()};
  let options=[];
  const chosen=()=>options.find(item=>item.id===select.value);
  const valid=(item,n)=>Number.isSafeInteger(n)&&n>=1&&n<=item.available;
  function updatePreview(){
   const item=chosen(),n=qty.valueAsNumber;
   preview.replaceChildren();add.disabled=!item||!valid(item,n);
   if(!item)return;
   qty.max=String(item.available);
   if(add.disabled)preview.append(el('small','mailWear','수량을 1~'+item.available+'개 사이로 입력하세요.'));
   else preview.append(itemCard({id:item.id,qty:n,wear:item.wear.slice(0,n)}));
  }
  function refreshItems(){
   attached.replaceChildren();select.replaceChildren();
   label.textContent='첨부 물품 '+draft.items.length+' / 5종';
   draft.items.forEach((item,i)=>attached.append(itemCard(item,()=>{draft.items.splice(i,1);refreshItems()})));
   options=stock().filter(item=>!draft.items.some(i=>i.id===item.id));
   const variants=new Map();
   for(const [i,{id,available}] of options.entries()){
    const label=name(id),variant=(variants.get(label)||0)+1;
    variants.set(label,variant);
    const grouped=variant>1||options[i+1]&&name(options[i+1].id)===label;
    select.add(new Option(label+(grouped?' · 옵션 '+variant:'')+' · '+available+'개',id));
   }
   BabaDialog.picker(select,{items:true});
   picker.hidden=draft.items.length>=5||!options.length;
   qty.value='1';updatePreview();
   if(picker.hidden)preview.replaceChildren(el('small','mailNote',draft.items.length>=5?'한 번에 5종까지 첨부할 수 있습니다.':'더 첨부할 수 있는 물품이 없습니다.'));
   sync();
  }
  select.onchange=()=>{qty.value='1';updatePreview()};
  qty.oninput=updatePreview;refreshItems();
 }
 function reviewDraft(coins){
  page('review');
  panel.append(el('strong','mailLabel',draft.recipient+' 님에게 보낼까요?'));
  if(coins)panel.append(el('strong','mailCoins',coinText(coins)+' · 발송 즉시 차감'));
  if(draft.body.trim())panel.append(el('p','mailPaper',draft.body.trim()));
  for(const item of draft.items)panel.append(itemCard(item));
  panel.append(el('p','mailWarning','보낸 우편은 취소할 수 없습니다.'+(draft.items.length?' 첨부 물품은 보관함에서 즉시 빠집니다.':'')));
  const payload={op:'send',recipient:draft.recipient,replyTo:draft.replyTo,body:draft.body.trim(),items:draft.items.map(({id,qty})=>({id,qty}))};
  if(coins)payload.coins=coins;
  const key=JSON.stringify(payload);
  const confirm=button('mailSend','보내기',()=>{
   // Reuse the same key after an uncertain network response, even after editing and returning.
   if(lastSend?.key!==key)lastSend={key,requestId:crypto.randomUUID()};
   return mail({...payload,requestId:lastSend.requestId},data=>{
    lastSend=null;draft=null;letters=[];more=false;box='sent';detail(data.letter);
    status.textContent='우편을 보냈습니다.';
   });
  },'mailGold');
  // The review and send buttons share a position. A double tap must not send a gift.
  confirm.disabled=true;
  setTimeout(()=>{confirm.disabled=false},350);
  actions.append(button('mailBack','수정',()=>compose()),confirm);
 }
 return {open,isOpen:()=>dialog.open};
}
