// Kept separate from tradable gear. The account's pet shelf is shared across characters.
const PetUI=(()=>{
 const art=id=>'rpg/pets/'+id+'.webp?v=1';
 const number=n=>n.toLocaleString('ko-KR');
 const coins=n=>number(n)+'코인';
 const maxBoost='Lv.'+RPG.maxLevel+' +'+(RPG.petCapBonus(RPG.maxLevel)*100)+'%p';
 function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
 }
 function image(id){
  const node=el('img','petPortrait');
  node.alt='';node.src=art(id);
  return node;
 }
 function stamina(data,id){
  const n=data.owned[id];
  return n?'스태미나 '+n+'/20':data.food?'0/20 · 먹이 대기':'0/20 · 휴식 중';
 }
 function confirm(state,c,op,id,qty){
  const food=op==='buyPetFood',price=food?RPG.petFoodPrice:RPG.petPrice;
  if(!Number.isSafeInteger(qty)||qty<1||(!food&&qty!==1))throw Error('구매 수량을 확인해 주세요.');
  if(food&&qty>RPG.foodPurchaseRoom(state,'petFood',id))throw Error(RPG.foodPurchaseLimitMessage);
  if(qty>Math.floor(c.coins/price))throw Error('코인이 부족해요.');
  if(food)return confirmTrade('구매','펫 먹이',qty,qty*price,'개','스태미나가 떨어지면 출조할 때 자동으로 먹이를 사용해요.',art('petFood'));
  const pet=RPG.pets[id];
  if(Object.hasOwn(RPG.petState(c).owned,id))throw Error('이미 보유한 펫입니다.');
  return confirmTrade('구매',pet.name,1,price,'종',['동반하면 캐릭터와 같은 경험치를 받아요. 레벨에 따라 모든 등급의 MAX 확률 상한이 올라갑니다. 현재 확률이 상한보다 낮으면 그대로 유지됩니다.',pet.skill+' · '+pet.effect+' → '+maxBoost],art(id));
 }
 function message(op,id,qty){
  if(op==='buyPetFood')return '펫 먹이 '+number(qty)+'개 구매 완료';
  if(op==='buyPet')return RPG.pets[id].name+' 구매 완료 · 보관함에서 동반하세요.';
  return RPG.pets[id].name+(op==='equipPet'?' 동반 시작':' 동반 해제');
 }
 function shop({state,c,box,tabs,button,category,setTab,act,open,busy}){
  const data=RPG.petState(c);
  for(const [key,label] of [['all','전체'],['animals','펫'],['food','먹이']]){
   const current=key===category;
   const tab=button(label,()=>setTab(key),busy,current?'chosen':'');
   tab.setAttribute('aria-pressed',String(current));
   tabs.append(tab);
  }
  tabs.append(button('내 펫 '+Object.keys(data.owned).length,()=>open('bag','pets'),busy,'petBagLink'));
  function row(id,title,effect,caption){
   const line=el('article','petProduct'),details=el('div','rpgDetail');
   line.dataset.product=id;
   details.append(el('b','',title),el('small','',effect),el('small','petCost',caption));
   line.append(image(id),details);box.append(line);
   return line;
  }
  if(category!=='animals'){
   const room=RPG.foodPurchaseRoom(state,'petFood','petFood'),max=Math.min(room,Math.floor(c.coins/RPG.petFoodPrice));
   const input=el('input');
   input.type='number';input.inputMode='numeric';input.min=1;input.max=max;input.step=1;
   input.value=max<1?0:1;input.disabled=busy||max<1;input.setAttribute('aria-label','펫 먹이 구매 수량');
   const purchase=button('구매',()=>act('buyPetFood','petFood',input.valueAsNumber),busy||max<1,'shopBuy');
   purchase.setAttribute('aria-label','펫 먹이 구매');
   const item=row('petFood','펫 먹이','스태미나 +5 · 자동 사용',coins(RPG.petFoodPrice)+' · 보유 '+number(RPG.foodHolding(state,'petFood','petFood'))+'개 · 추가 구매 가능 '+number(room)+'개');
   item.append(input,purchase);
   if(category==='food'){
    const hint=el('div','petHint');
    hint.append(el('b','','동반 펫 스태미나'),el('p','','출조할 때마다 1씩 소모됩니다. 0이 되면 다음 출조 시 먹이 1개를 자동으로 사용합니다. 먹이도 없으면 펫이 쉬는 동안 효과와 경험치 획득이 멈춥니다.'));
    box.append(hint);
   }
  }
  if(category!=='food')for(const [id,pet] of Object.entries(RPG.pets)){
   const owned=Object.hasOwn(data.owned,id);
   const progress=owned?RPG.petProgress(c,id):null;
   const item=row(id,pet.name+' · Lv.'+(progress?.level??1),progress?.effect??pet.effect,
    owned?stamina(data,id):coins(RPG.petPrice)+' · '+maxBoost);
   const purchase=button(owned?(data.active===id?'동반 중':'보유 중'):'구매',()=>act('buyPet',id,1),busy||owned||c.coins<RPG.petPrice,'shopBuy');
   purchase.setAttribute('aria-label',pet.name+' '+purchase.textContent);
   item.append(purchase);
  }
 }
 function locker({c,box,button,act,open,busy}){
  const data=RPG.petState(c),ids=Object.keys(RPG.pets).filter(id=>Object.hasOwn(data.owned,id));
  const head=el('div','petLockerHead');
  const summary=el('div','');
  summary.append(el('b','','보유 펫 '+ids.length+'종 · 먹이 '+number(data.food)+'개'),
   el('small','',!ids.length?'펫 상점에서 펫과 먹이를 구매하세요.':data.active&&!RPG.readyPet(c)?'먹이가 없어 동반 효과와 경험치 획득이 멈췄어요.':'동반 펫은 캐릭터와 같은 경험치를 받아요. MAX 상한 +1%p → '+maxBoost));
  head.append(image('petFood'),summary,button('펫 상점',()=>open('pets'),busy));
  box.append(head);
  if(!ids.length)return;
  const shelf=el('section','gearRack'),grid=el('div','rackGrid petRack');
  shelf.setAttribute('aria-label','보유 펫');
  for(const id of ids){
   const pet=RPG.pets[id],active=data.active===id;
   const progress=RPG.petProgress(c,id);
   const tile=el('div','gearTile');
   tile.dataset.pet=id;tile.dataset.active=String(active);
   const action=active?'해제':data.active?'교체':'동반';
   const use=button(action,()=>act(active?'unequipPet':'equipPet',id,1),busy||!BABA.canSwitchPreset(),'petEquip');
   use.setAttribute('aria-label',pet.name+' '+action);
   const meter=el('progress','');
   meter.max=20;meter.value=data.owned[id];meter.setAttribute('aria-label',pet.name+' 스태미나');
   const xp=el('progress','petXp');
   const xpText=progress.maxed?'최고 레벨':'경험치 '+number(progress.earned)+'/'+number(progress.required);
   xp.max=progress.required;xp.value=progress.earned;
   xp.setAttribute('aria-label',pet.name+' 경험치');xp.setAttribute('aria-valuetext',xpText);
   tile.append(image(id),el('b','gearName',pet.name+' Lv.'+progress.level),el('small','petSkill',(active?'동반 · ':'')+pet.skill),
    el('small','petEffect',progress.effect),xp,el('small','petXp',xpText),
    meter,el('small','petEnergy',stamina(data,id)),use);
   grid.append(tile);
  }
  shelf.append(grid);box.append(shelf);
 }
 function slot(c,grid,button,show){
  const data=RPG.petState(c),id=data.active;
  const tile=button('',show,false,'gearTile petSlot');
  const stage=el('span','gearDisplay');
  stage.append(id?image(id):el('span','emptyHook'));
  tile.append(stage,el('b','gearName',id?'펫 · '+RPG.pets[id].name:'펫 · 미동반'));
  if(id)tile.append(el('small','gearInfo','Lv.'+RPG.petProgress(c,id).level));
  tile.append(el('small','gearInfo',id?stamina(data,id):'보유 '+Object.keys(data.owned).length+'종'),
   el('small','gearInfo',id&&!RPG.readyPet(c)?'먹이 필요':'펫 관리 ›'));
  grid.classList.add('withPetSlot');
  grid.append(tile);
 }
 return {shop,locker,slot,confirm,message};
})();
