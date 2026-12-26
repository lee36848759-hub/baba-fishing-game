'use strict';
function setupIslandLab({BABA,RPG,canVisit,afterChange}){
 const $=id=>document.getElementById(id);
 const host=document.createElement('div');
 host.innerHTML=`<div id="islandStage"><button id="islandScholar" type="button" aria-haspopup="dialog" aria-controls="islandLab" aria-label="왕국의 과학자와 대화하고 연구소 입장"><img src="rpg/island/scientist.webp?v=3.19.1" alt="왕국의 과학자" width="508" height="970" draggable="false"><small hidden id="scholarTip" role="status"></small></button></div>
 <dialog id="islandLab" aria-labelledby="labTitle">
 <div class="labTop"><h2 id="labTitle">후손들의 섬 연구소</h2><p id="labWallet"></p><button id="labExit" type="button">닫기</button></div>
 <div class="labTabs"><button type="button" id="labCraft">장비 제작</button><button type="button" id="labUpgrade">평생 1회 강화</button></div>
 <div id="labStatus" role="status" aria-live="polite"></div>
 <div class="labMain">
 <div class="labChoices"></div>
 <div class="labGems"></div>
 <p class="labNote" id="labInfo"></p>
 <select id="labTarget" aria-label="강화 장비 선택"></select>
 <div id="labPreview"></div>
 <button id="labAction" type="button"></button></div>
 <div id="labAsk" hidden><h3></h3><p></p>
 <div class="labBar"><button id="labDismiss" type="button">취소</button><button id="labConfirm" type="button">확인</button></div></div></dialog>`;
 document.body.append(...host.children);
 const dialog=$('islandLab'),main=dialog.querySelector('.labMain'),ask=$('labAsk'),tabs=dialog.querySelector('.labTabs');
 const choices=dialog.querySelector('.labChoices'),gems=dialog.querySelector('.labGems'),target=$('labTarget'),preview=$('labPreview'),action=$('labAction');
 const recipes={fusionRod:'집성 로드',fusionReel:'집성 릴',scholarJig:'텅스텐 지그'};
 let tab='craft',kind='fusionRod',targets=[],pending=null,busy=false;
 const money=v=>v.toLocaleString('ko-KR')+'코인';
 const status=(message='',ok=false)=>{$('labStatus').textContent=message;$('labStatus').toggleAttribute('data-ok',ok)};
 const available=()=>canVisit()&&RPG.level(BABA.hero()||{xp:0})>=95;
 for(const [key,title] of Object.entries(recipes)){
  const btn=document.createElement('button');btn.type='button';btn.dataset.labGear=key;
  btn.innerHTML='<img alt="" src="rpg/island/'+key+'.webp"><span>'+title+'</span>';
  btn.onclick=()=>{kind=key;status();render()};choices.append(btn);
 }
 function line(title,detail){
  const el=document.createElement('strong');el.textContent=title;preview.append(el,document.createTextNode(detail));
 }
 function render(){
  renderLab();
  BabaDialog.picker(target);
 }
 function renderLab(){
  const c=BABA.hero(),craft=tab==='craft';
  if(!c)return;
  const balance=c.coins||0;
  $('labWallet').textContent=RPG.heroes[c.hero][0]+' · Lv.'+RPG.level(c)+'　'+money(balance);
  const cost=craft?RPG.fusionForgeCost:RPG.labCost;
  $('labCraft').setAttribute('aria-pressed',craft);
  $('labUpgrade').setAttribute('aria-pressed',!craft);
  main.hidden=!!pending;tabs.hidden=!!pending;ask.hidden=!pending;
  if(pending)return;
  target.hidden=craft;gems.hidden=choices.hidden=!craft;
  preview.replaceChildren();action.hidden=false;action.disabled=balance<cost;
  const info=$('labInfo');info.classList.toggle('labWarn',!craft);
  if(craft){
   for(const b of choices.children)b.setAttribute('aria-pressed',kind===b.dataset.labGear);
   const recipe=RPG.epicEquipment[kind]||RPG.goods[kind];
   line(recipe.name+' · 착용 Lv.90',recipe.options||recipe.effect);
   gems.replaceChildren();
   for(const [id,qty] of Object.entries(RPG.fusionRecipe)){
    const cell=document.createElement('div'),icon=new Image(),name=document.createElement('span'),count=document.createElement('b');
    const have=c.bag[id]||0;
    name.textContent=RPG.goods[id].name;icon.src=BABA.shopImage(id);icon.alt='';
    count.textContent=have+' / '+qty;
    if(have<qty){cell.className='short';action.disabled=true}
    cell.append(icon,name,count);gems.append(cell);
   }
   if(kind==='scholarJig'&&c.scholarJigCrafted===true){
    info.textContent='이 캐릭터는 학자의 텅스텐 지그를 이미 제작했어요. 팔거나 다른 사람에게 보내도 다시 제작할 수 없어요.';
    action.disabled=true;
    action.textContent='제작 완료 · 캐릭터당 1회';
    return;
   }
   info.textContent=(kind==='scholarJig'?'캐릭터당 평생 1회 제작 · ':'')+'보석 6종 각 20개 · 조립 문서 불필요. 트라니륨은 이 섬에서 낚시로 얻어요.';
   action.textContent=money(cost)+'으로 제작하기';
  }else{
   info.textContent='캐릭터당 평생 한 번만 강화할 수 있어요. 선택한 장비 한 개의 능력치가 20% 올라요. 장비를 팔거나 옮겨도 강화 기회는 돌아오지 않아요.';
   if(c.labUpgrade){
    target.hidden=action.hidden=true;
    line('이 캐릭터는 강화를 마쳤어요',RPG.goods[c.labUpgrade]?.name||'강화 완료');
    return;
   }
   const previous=targets[Number(target.value)];
   targets=RPG.labTargets(BABA.shopState());
   target.replaceChildren();
   const rolls=new Map();
   for(const [i,t] of targets.entries()){
    const item=RPG.goods[t.id];
    const suffix=t.condition==null?'':' · 내구도 '+RPG.scaledWear(t.condition);
    let variant='';
    if(item.rolledKind){
     const number=(rolls.get(item.name)||0)+1;
     rolls.set(item.name,number);variant=' · 옵션 '+number;
    }
    const txt=item.name+variant+' · '+t.where+suffix;
    const selected=t.id===previous?.id&&t.slot===previous?.slot;
    target.add(new Option(txt,String(i),false,selected));
   }
   if(!targets.length){
    target.hidden=action.hidden=true;
    line('강화 가능한 장비가 없어요','착용 중이거나 보관함에 남는 로드, 릴, 장신구 또는 패왕의 투구가 필요해요.');
    return;
   }
   const t=targets[Number(target.value)];
   const selected=RPG.goods[t.id];
   if(selected.rolledKind&&selected.reflectGuard){
    const fixed=['카운터 무효 확률'];
    if(selected.mirrorWearReduction)fixed.push('로드·릴 내구도 손실 감소율');
    if(selected.shedSeconds)fixed.push('탈피 지속 시간');
    if(selected.maxCap)fixed.push('MAX 확률 상한');
    info.textContent+=' '+fixed.join(' 및 ')+'은 그대로 유지돼요.';
   }
   line('강화 전 · '+RPG.goods[t.id].name,BABA.gearEffect(t.id));
   line('강화 후 · 능력치 +20%',RPG.goods[RPG.labKey(t.id)].effect);
   action.textContent=money(cost)+'으로 강화하기';
  }
  if(balance<cost)action.textContent=money(cost-balance)+' 부족';
  else if(action.disabled)action.textContent='제작에 필요한 보석이 부족해요';
 }
 // Show the scholar whenever the island deck is visible, including the return
 // from a catch. Level gates entry to the lab, never the artwork itself.
 const scholar=$('islandScholar'),portrait=scholar.querySelector('img'),tip=$('scholarTip');
 let tipTimer;
 portrait.addEventListener('error',()=>{portrait.src='rpg/island/scientist.webp'},{once:true});
 function hint(text){
  clearTimeout(tipTimer);tip.textContent=text;tip.hidden=false;
  tipTimer=setTimeout(()=>{tip.hidden=true},3500);
 }
 function eligibility(){
  const island=$('location').value==='descendantsSea',c=BABA.hero();
  document.body.toggleAttribute('data-island',island);
  const locked=!c||RPG.level(c)<95;
  scholar.setAttribute('aria-label',locked?'왕국의 과학자 · 연구소 입장 조건 확인':'왕국의 과학자와 대화하고 연구소 입장');
  if(!island||!locked)tip.hidden=true;
 }
 function show(){
  if(dialog.open||$('location').value!=='descendantsSea')return;
  const c=BABA.hero();
  if(!c)return hint('캐릭터를 선택해 주세요. 연구소 입장은 Lv.95부터 가능합니다.');
  if(RPG.level(c)<95)return hint('현재 Lv.'+RPG.level(c)+' · 연구소는 Lv.95부터 입장할 수 있어요.');
  if(!canVisit())return hint('지금은 입장할 수 없어요. 출조 상태를 확인해 주세요.');
  tip.hidden=true;
  if(!pending){tab='craft';targets=[];status()}
  render();dialog.showModal();dialog.scrollTop=0;
 }
 scholar.onclick=show;
 eligibility();$('location').addEventListener('change',eligibility);
 window.addEventListener('pageshow',eligibility);
 $('labExit').onclick=()=>{if(!busy)dialog.close()};
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 dialog.addEventListener('close',()=>{if(!pending?.sent)pending=null});
 for(const [name,key] of [['labCraft','craft'],['labUpgrade','upgrade']])$(name).onclick=()=>{
  if(!busy&&!pending){tab=key;status();render();dialog.scrollTop=0}
 };
 target.onchange=()=>{status();render()};
 action.onclick=()=>{
  if(!available()||pending||busy||action.disabled||action.hidden)return;
  const c=BABA.hero(),craft=tab==='craft',t=targets[Number(target.value)];
  const name=craft?(RPG.epicEquipment[kind]||RPG.goods[kind]).name:RPG.goods[t.id].name;
  const job=craft?{op:'forgeLab',id:kind}:{op:'enhanceLab',id:t.id,slot:t.slot};
  pending={job:{...job,requestId:crypto.randomUUID()},hero:c.hero,craft,sent:false};
  ask.querySelector('h3').textContent=name+(craft?' 제작':' 강화');
  ask.querySelector('p').textContent=craft?'보석 6종을 각각 20개씩, 총 120개와 50,000코인을 사용합니다.\n'+(kind==='scholarJig'?'착용 Lv.90 · 캐릭터당 평생 1회 제작\n'+RPG.heroes[c.hero][0]+' 캐릭터로 제작하면 팔거나 옮겨도 다시 제작할 수 없습니다.':'다섯 옵션과 등급은 제작 시 결정됩니다. 강화해도 처음 받은 등급은 유지됩니다.'):
    RPG.heroes[c.hero][0]+' · '+t.where+'\n'+RPG.goods[RPG.labKey(t.id)].effect+'\n\n50,000코인을 사용합니다. 이 캐릭터의 평생 한 번뿐인 강화이며 취소하거나 대상을 바꿀 수 없습니다.';
  $('labConfirm').textContent=craft?'제작 확정':'강화 확정';$('labDismiss').textContent='취소';
  render();dialog.scrollTop=0;$('labDismiss').focus();
 };
 $('labDismiss').onclick=()=>{if(!busy){pending=null;status();render()}};
 $('labConfirm').onclick=async()=>{
  if(busy||!pending)return;
  if(!available()||BABA.hero()?.hero!==pending.hero){pending=null;status('캐릭터 또는 낚시터가 바뀌었어요. 다시 확인해 주세요.');render();return}
  const task=pending;
  busy=true;task.sent=true;
  for(const b of ['labConfirm','labDismiss','labExit'])$(b).disabled=true;
  status('연구 결과를 저장하고 있어요…');
  try{
   const result=await BABA.api('rpg',task.job);
   pending=null;
   const g=RPG.goods[result.crafted];
   if(!g)throw Error('결과 확인을 위해 보관함을 확인해 주세요.');
   render();status(g.name+(task.craft?' 제작 완료':' 강화 완료'),true);
   BABA.notifyCrafted(result.crafted,$('labStatus'),!task.craft);
   afterChange();dialog.scrollTop=0;
  }catch(e){
   if(pending&&['NETWORK','TRANSACTION_FAILED','SERVER_ERROR'].includes(e.code)){
    $('labConfirm').textContent='같은 요청 재확인';$('labDismiss').textContent='보관함 먼저 확인';
    status('응답이 끊겼어요. 같은 요청을 다시 확인해도 비용은 한 번만 차감돼요.');
   }else{pending=null;status(e.message);render()}
  }finally{
   busy=false;for(const b of ['labConfirm','labDismiss','labExit'])$(b).disabled=false;
  }
 };
 return eligibility;
}
