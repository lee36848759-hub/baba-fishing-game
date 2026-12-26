'use strict';
function setupAdminNotice({root,RPG,gameApi,grantItemChoices,epicStatLabels,readStored,writeStored,allowed,adminId,onSent}){
 root.innerHTML=`
 <details>
  <summary id="noticeToggle">전체 공지 우편</summary>
  <fieldset id="noticeDraft">
   <small>관리자를 포함한 모든 게임 회원에게 보냅니다. 보상은 회원이 우편함에서 받을 수 있으며 관리자 보유량은 줄지 않습니다.</small>
   <label><span>공지 내용 <small id="noticeCount">0 / 500</small></span>
    <textarea id="noticeBody" rows="3" maxlength="500" placeholder="공지 또는 보상만 보내도 됩니다."></textarea></label>
   <label>1인당 코인<input type="number" id="noticeCoins" min="0" max="2147483647" step="1" inputmode="numeric" placeholder="0"></label>
   <div class="noticeGroup">
    <strong id="noticeLimit">1인당 첨부 아이템 · 0 / 5종</strong>
    <div id="noticeItems"></div>
    <div id="noticePicker">
     <label>아이템 검색<input id="noticeSearch" type="search" autocomplete="off" placeholder="이름 또는 종류"></label>
     <label>아이템 선택<select id="noticeItem"></select></label>
     <div id="noticeEpic" hidden></div>
     <div class="noticeRow">
      <label id="noticeForgeField" hidden>강화 단계<select id="noticeForge"></select></label>
      <label>수량<input id="noticeQty" type="number" min="1" max="2147483647" step="1" inputmode="numeric" value="1" required></label>
      <button type="button" id="noticeAttach" disabled>첨부</button>
     </div>
     <small id="noticeHint"></small>
    </div>
   </div>
   <button type="button" class="grantAction" id="noticePreview">발송 내용 확인</button>
  </fieldset>
  <div id="noticeReview" hidden>
   <h3 id="noticeAudience" tabindex="-1"></h3>
   <p id="noticeText"></p>
   <div class="noticeGroup" id="noticeRewards"></div>
   <strong>전체 발송 후에는 취소할 수 없습니다.</strong>
   <div class="noticeRow">
    <button type="button" id="noticeEdit">수정</button>
    <button type="button" id="noticeSend" class="grantAction" disabled>전체 발송 확정</button>
   </div>
  </div>
  <small role="status" id="noticeStatus"></small>
 </details>`;
 const $=id=>root.querySelector('#notice'+id);
 const details=root.querySelector('details'),draft=$('Draft'),review=$('Review'),status=$('Status');
 const body=$('Body'),coins=$('Coins'),search=$('Search'),select=$('Item'),qty=$('Qty');
 const epic=$('Epic'),forge=$('Forge'),attach=$('Attach'),send=$('Send'),edit=$('Edit');
 const number=n=>n.toLocaleString('ko-KR');
 const eligible=()=>allowed()&&adminId()&&details.open;
 const keyOf=part=>RPG.grantItemKey(part.id,part.forgeLevel);
 const totalOf=(amount,n)=>number(BigInt(amount)*BigInt(n));
 let busy=false,items=[],reviewing=null,pending=null;
 function append(parent,tag,text){
  const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
 }
 function report(text){
  status.textContent=text;
  if(text&&details.open)status.scrollIntoView({block:'nearest'});
 }
 function itemLabel(parent,part){
  const item=RPG.goods[keyOf(part)];
  append(parent,'b',item.name+' × '+number(part.qty));
  if((item.grade||part.forgeLevel)&&item.effect)append(parent,'small',item.effect);
 }
 function renderAttachments(){
  $('Limit').textContent='1인당 첨부 아이템 · '+items.length+' / 5종';
  $('Picker').hidden=items.length===5;
  const list=$('Items');list.replaceChildren();
  for(const part of items){
   const row=append(list,'div',''),text=append(row,'div','');
   itemLabel(text,part);
   const remove=append(row,'button','빼기');remove.type='button';
   remove.setAttribute('aria-label',RPG.goods[keyOf(part)].name+' 빼기');
   remove.onclick=()=>{
    items=items.filter(i=>i!==part);
    renderAttachments();updateChoice();
   };
  }
 }
 function selection(){
  const choice=select.value;
  const id=choice.startsWith('epic:')?
   [RPG.epicEquipment[choice.slice(5)]?.keyPrefix||choice.slice(5),...Array.from(epic.querySelectorAll('select'),s=>s.value)].join('_'):choice;
  return {id,forgeLevel:forge.disabled?0:Number(forge.value),qty:qty.valueAsNumber};
 }
 function updateChoice(){
  const part=selection(),key=keyOf(part),gear=key&&RPG.goods[key];
  const duplicate=key&&items.some(i=>keyOf(i)===key);
  attach.disabled=!key||!qty.validity.valid||!!duplicate||items.length===5;
  $('Hint').textContent=!select.value?'':duplicate?'이미 첨부했습니다. 수량을 바꾸려면 빼고 다시 첨부하세요.':
   !qty.validity.valid?'수량은 1~2,147,483,647 사이의 정수로 입력하세요.':
   !gear?'아이템 옵션을 확인하세요.':part.forgeLevel||gear.grade||gear.rolledKind?gear.name+(gear.effect?' · '+gear.effect:''):'';
 }
 function choose(){
  const id=select.value.slice(5),kind=select.value.startsWith('epic:')&&(RPG.epicEquipment[id]||RPG.rolledGear[id]);
  epic.hidden=!kind;epic.replaceChildren();
  if(kind)kind.ranges.forEach(([min,max],i)=>{
   const label=append(epic,'label',epicStatLabels[id]?.[i]||'능력치 '+(i+1));
   const field=append(label,'select','');
   for(let n=min;n<=max;n++)field.add(new Option(String(n),String(n)));
   BabaDialog.picker(field);
  });
  forge.value='0';qty.value='1';
  $('ForgeField').hidden=forge.disabled=!RPG.grantItemKey(selection().id,1);
  BabaDialog.picker(select);BabaDialog.picker(forge);
  updateChoice();
 }
 function filter(){
  const groups=grantItemChoices(search.value);
  select.replaceChildren(new Option('선택 안 함',''));
  for(const [title,entries] of groups){
   const group=document.createElement('optgroup');group.label=title;
   for(const [id,name] of entries)if(id!=='j0')group.append(new Option(name,id));
   if(group.children.length)select.append(group);
  }
  if(select.length===1)select.options[0].textContent='검색 결과가 없습니다';
  select.value='';choose();
 }
 function resetPicker(){search.value='';filter()}
 forge.replaceChildren(...RPG.forgeRules.map((_,n)=>new Option(n?n+'강':'강화 없음',String(n))));
 search.oninput=filter;select.onchange=choose;
 forge.onchange=epic.onchange=qty.oninput=updateChoice;
 body.oninput=()=>{$('Count').textContent=body.value.length+' / 500'};
 draft.addEventListener('input',()=>report(''));
 attach.onclick=()=>{
  if(busy||attach.disabled||!eligible())return;
  items.push(selection());resetPicker();renderAttachments();report('');
 };
 function showDraft(){
  reviewing=null;review.hidden=true;draft.hidden=false;send.disabled=true;
 }
 function showReview(packet,retry=false){
  reviewing=packet;draft.hidden=true;review.hidden=false;
  const {total,payload}=packet;
  $('Audience').textContent='게임 회원 '+number(total)+'명 전체에게 발송';
  $('Text').textContent=payload.body;
  const rewards=$('Rewards');rewards.replaceChildren();
  if(payload.coins){
   append(rewards,'b','1인당 '+number(payload.coins)+'코인');
   append(rewards,'small','총 '+totalOf(payload.coins,total)+'코인');
  }
  for(const part of payload.items){
   const row=append(rewards,'div','');
   row.append('1인당 ');itemLabel(row,part);
   append(row,'small','총 '+totalOf(part.qty,total)+'개');
  }
  if(!rewards.children.length)append(rewards,'b','공지 내용만 발송');
  send.textContent=retry?'같은 요청 재시도':'전체 발송 확정';
  send.disabled=true;
  // A fast second tap on the preview button must not send a notice.
  setTimeout(()=>{if(reviewing===packet&&!busy)send.disabled=false},450);
  report(retry?'발송 결과를 확인하지 못했습니다. 같은 요청을 재시도하면 중복 발송되지 않습니다.':'');
  $('Audience').focus();
 }
 // Persist only a submitted, unacknowledged request, scoped to this administrator.
 const receiptKey=owner=>'baba-admin-notice:'+owner;
 function remember(packet){
  pending=packet;
  writeStored('localStorage',receiptKey(packet.owner),JSON.stringify(packet));
 }
 function forget(packet){
  pending=null;
  const key=receiptKey(packet.owner);
  if(readStored('localStorage',key)===JSON.stringify(packet))writeStored('localStorage',key,null);
 }
 details.addEventListener('toggle',()=>{
  if(!eligible()||busy||reviewing||body.value||coins.value||items.length)return;
  if(!select.length)resetPicker();
  try{
   const p=pending||JSON.parse(readStored('localStorage',receiptKey(adminId()))||'null');
   const saved=p?.payload;
   if(!saved||p.owner!==adminId()||!Number.isSafeInteger(p.total)||p.total<1||
      typeof p.requestId!=='string'||!p.requestId||typeof p.roster!=='string'||!p.roster||
      typeof saved.body!=='string'||saved.body.length>500||!Number.isSafeInteger(saved.coins)||saved.coins<0||
      !Array.isArray(saved.items)||saved.items.length>5||
      !saved.items.every(i=>i&&i.id!=='j0'&&keyOf(i)&&Number.isSafeInteger(i.qty)&&i.qty>0))return;
   pending=p;
   body.value=p.payload.body;body.oninput();coins.value=p.payload.coins||'';
   items=p.payload.items.slice();renderAttachments();showReview(p,true);
  }catch{/* Ignore unreadable local storage. */}
 });
 $('Preview').onclick=async()=>{
  if(!eligible()||busy||reviewing)return;
  const payload={body:body.value.trim(),coins:coins.valueAsNumber||0,items:items.slice()};
  if(!coins.validity.valid)return report('코인은 0~2,147,483,647 사이의 정수로 입력하세요.');
  if(select.value)return report('선택한 아이템을 첨부하거나 선택을 해제하세요.');
  if(!payload.body&&!payload.coins&&!items.length)return report('공지 내용, 코인, 아이템 중 하나 이상을 입력하세요.');
  if(body.value.length>500)return report('공지 내용은 500자 이내로 입력하세요.');
  const owner=adminId();
  if(pending?.owner===owner&&JSON.stringify(pending.payload)===JSON.stringify(payload))return showReview(pending,true);
  busy=draft.disabled=true;report('전체 회원 수를 확인하고 있습니다.');
  try{
   const {total,roster}=await gameApi('adminMail',{op:'preview'});
   if(!eligible()||adminId()!==owner){report('');return}
   if(!Number.isSafeInteger(total)||total<1||!roster)return report('발송 대상 회원을 확인할 수 없습니다.');
   showReview({owner,total,roster,payload,requestId:crypto.randomUUID()});
  }catch(e){report(e.message)}
  finally{busy=draft.disabled=false}
 };
 edit.onclick=()=>{if(!busy){showDraft();report('');body.focus()}};
 send.onclick=async()=>{
  const packet=reviewing;
  if(!eligible()||busy||send.disabled||!packet||packet.owner!==adminId())return;
  busy=edit.disabled=send.disabled=true;
  remember(packet);report('전체 회원에게 우편을 보내고 있습니다.');
  try{
   const {body:message,coins:amount,items:rewards}=packet.payload;
   const {total,replayed}=await gameApi('adminMail',{op:'send',requestId:packet.requestId,roster:packet.roster,
    body:message,coins:amount,items:rewards});
   forget(packet);showDraft();
   body.value=coins.value='';body.oninput();items=[];resetPicker();renderAttachments();
   report('전체 '+number(total)+'명에게 공지 우편을 '+(replayed?'이미 보냈습니다.':'보냈습니다.'));
  }catch(e){
   if(e.code==='ROSTER_CHANGED'){
    forget(packet);showDraft();report('회원 명단이 바뀌었습니다. 발송 내용을 다시 확인하세요.');
   }else{
    send.textContent='같은 요청 재시도';
    report(e.message+' 같은 요청으로 다시 시도하세요.');
   }
   return;
  }finally{busy=edit.disabled=false;send.disabled=!reviewing}
  onSent();
 };
}
