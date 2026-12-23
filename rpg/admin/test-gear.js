'use strict';

// Generated on demand from the live item definitions. Rolled epics are
// computed by the model and don't appear in Object.entries(RPG.goods).
function adminGearCatalog(RPG){
 const lists=Object.fromEntries(Object.keys(trialEquipmentTypes).map(type=>[type,[]]));
 for(const [family,epic] of Object.entries(RPG.epicEquipment)){
  for(const roll of [1-Number.EPSILON,.70,.50,.10]){
   const id=RPG.rollEpic(family,()=>roll),g=RPG.goods[id];
   lists[g.type].push({id,family,label:epic.name+' · 에픽 '+g.grade+'등급'});
  }
 }
 for(const [family,def] of Object.entries(RPG.canalItems||{})){
  const id=RPG.rollCanalItem(family,()=>1-Number.EPSILON);
  lists[def.type].push({id,family,label:def.name+' · 에픽 Lv.'+def.level});
 }
 for(const [id,g] of Object.entries(RPG.goods)){
  if(!Object.hasOwn(lists,g.type)||RPG.baseId(id)!==id||RPG.canonicalAncient(id)!==id)continue;
  lists[g.type].push({id,label:g.name+' · Lv.'+g.level+(g.set?' · 세트':'')});
 }
 lists.rod.push({id:'starterRod',label:'막대기 낚싯대 · 기본'});
 lists.reel.push({id:'starterReel',label:'장난감 릴 · 기본'});
 return lists;
}

function openAdminTestGear({RPG,BABA,epicStatLabels,update,initialType,initialSlot}){
 if(!BABA.testPlay||!BABA.hero()||!BABA.canSwitchPreset()||BABA.bagBusy()||document.getElementById('trialGear'))return;
 const hero=BABA.hero().hero,lists=adminGearCatalog(RPG);
 const el=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
 const panel=el('dialog');
 panel.id='trialGear';
 panel.setAttribute('aria-labelledby','trialGearTitle');
 panel.addEventListener('keydown',e=>e.stopPropagation());
 panel.addEventListener('close',()=>panel.remove(),{once:true});
 const header=el('header'),title=el('h2','전체 장비 선택'),exit=el('button','닫기');
 title.id='trialGearTitle';exit.type='button';exit.onclick=()=>panel.close();
 header.append(title,exit);
 const note=el('p','보유하지 않은 장비도 바로 착용할 수 있어요. 테스트를 종료하면 초기화됩니다.');
 const fields=el('div');fields.className='tgFields';
 const select=(name,wide=false)=>{
  const wrapper=el('div'),caption=el('span',name),input=el('select');
  if(wide)wrapper.className='tgWide';
  input.setAttribute('aria-label',name);
  wrapper.append(caption,input);fields.append(wrapper);
  return input;
 };
 const type=select('종류'),stage=select('강화 단계'),item=select('장비 이름',true),slot=select('장신구 위치',true);
 for(const [id,label] of Object.entries(trialEquipmentTypes))type.add(new Option(label,id));
 for(let n=0;n<RPG.forgeRules.length;n++)stage.add(new Option(n?n+'강':'0강 · 미강화',String(n)));
 stage.value=String(RPG.forgeRules.length-1);
 type.value=Object.hasOwn(lists,initialType)?initialType:'rod';
 const custom=el('details'),numbers=el('div');
 custom.append(el('summary','에픽 세부 능력치 조정'),numbers);
 const preview=el('section'),img=el('img'),desc=el('div'),name=el('strong'),effect=el('p'),wearing=el('small');
 img.alt='';desc.append(name,effect);preview.append(img,desc);
 const footer=el('footer'),result=el('div'),buttons=el('div');
 result.setAttribute('role','status');
 const snow=el('button','설원 4종 착용'),soul=el('button','천사 4종 착용'),apply=el('button','선택 장비 착용');
 snow.type=soul.type=apply.type='button';buttons.append(snow,soul,apply);footer.append(result,buttons);
 const checkpoints=el('div'),trials=new Map([
  ['heavenTrial',['천상 준비','나스르의 선물과 항해 준비물 획득 · 천사의 묵주 탐색 가능']],
  ['rosaryTrial',['귀환 준비','묵주 획득 · 잃어버린 영혼에서 미카엘에게 돌려주세요.']],
  ['masterTrial',['마스터 시험','어종도감 완성 · 북극성의 증표 착용 · 집으로 출조 가능']]
 ]);
 checkpoints.style.cssText='display:flex;gap:6px;margin-top:8px';
 for(const [id,[label]] of trials){
  const button=el('button',label);
  button.type='button';button.style.flex='1';button.onclick=()=>equip(id);
  checkpoints.append(button);
 }
 panel.append(header,note,fields,custom,preview,wearing,checkpoints,footer);
 document.body.append(panel);
 let inputs=[],busy=false,selected;
 function slots(index){
  slot.replaceChildren();
  BABA.hero().slots.forEach((id,i)=>slot.add(new Option((i+1)+'번 · '+(RPG.goods[id]?.name||'비어 있음'),String(i))));
  slot.value=String(index??0);BabaDialog.picker(slot);
 }
 function choice(){
  const epic=RPG.epicEquipment[selected.family]||RPG.canalItems?.[selected.family];
  const id=epic?[epic.keyPrefix||selected.family,...inputs.map(e=>e.valueAsNumber)].join('_'):selected.id;
  const n=stage.disabled?0:Number(stage.value);
  const key=id==='starterRod'||id==='starterReel'||id==='nasrNecklace'?id:RPG.grantItemKey(id,n);
  return {id,key,stage:n,slot:type.value==='acc'?Number(slot.value):undefined};
 }
 function draw(){
  result.textContent='';
  const {key}=choice();
  const gear=RPG.goods[key],c=BABA.hero(),active=type.value==='acc'?c.slots[Number(slot.value)]:c[type.value];
  wearing.textContent='현재 착용 · '+(RPG.goods[active]?.name||({rod:'막대기 낚싯대',reel:'장난감 릴'})[type.value]||'없음');
  apply.disabled=busy||!key||inputs.some(e=>!e.validity.valid);
  img.hidden=true;
  if(apply.disabled){name.textContent='능력치 범위를 확인해 주세요.';effect.textContent='';return}
  name.textContent=gear?.name||selected.label;
  effect.textContent=(gear?.set?'로드와 릴을 같은 강화 단계로 함께 착용합니다. ':'')+BABA.gearEffect(key);
  const src=gear?BABA.shopImage(key):BABA.assets[key==='starterRod'?'starterRod':'toyS']?.src;
  if(src){img.src=src;img.hidden=false;img.className=gear?.forgeLevel===7?'forgeAura':''}
 }
 function pick(){
  selected=lists[type.value].find(row=>row.id===item.value);
  const epic=RPG.epicEquipment[selected.family]||RPG.canalItems?.[selected.family];
  stage.disabled=!RPG.grantItemKey(selected.id,1);
  stage.parentElement.hidden=stage.disabled;
  type.parentElement.classList.toggle('tgWide',stage.disabled);
  BabaDialog.picker(stage);
  slot.parentElement.hidden=type.value!=='acc';
  if(type.value==='acc'){
   const g=RPG.goods[selected.id];
   const matching=BABA.hero().slots.findIndex(id=>id&&
    (RPG.baseId(id)===selected.id||g.singleEquipKind&&RPG.goods[id]?.singleEquipKind===g.singleEquipKind));
   if(matching>=0){slot.value=String(matching);BabaDialog.picker(slot)}
  }
  numbers.replaceChildren();custom.open=false;custom.hidden=!epic;inputs=[];
  if(epic){
   const values=selected.id.split('_').slice(1);
   inputs=epic.ranges.map(([min,max],i)=>{
    const label=el('label',epicStatLabels[selected.family][i]),input=el('input');
    input.type='number';input.min=String(min);input.max=String(max);input.value=values[i];input.required=true;
    input.inputMode='numeric';input.oninput=draw;
    label.append(input,el('small',min+' ~ '+max));numbers.append(label);return input;
   });
  }
  draw();
 }
 function chooseType(){
  const rows=lists[type.value];
  item.replaceChildren(...rows.map(({id,label})=>new Option(label,id)));
  const c=BABA.hero(),current=RPG.baseId(type.value==='acc'?c.slots[Number(slot.value)]:c[type.value]);
  if(rows.some(row=>row.id===current))item.value=current;
  BabaDialog.picker(item,{items:true});pick();
 }
 async function equip(set){
  if(busy||!set&&apply.disabled)return;
  const packet=set?{id:set,stage:0}:choice();
  const title=set==='soulSet'?'천사의 의류 4종':set==='snowSet'?'설원 방한복 4종':name.textContent;
  busy=true;apply.disabled=snow.disabled=soul.disabled=true;
  for(const button of checkpoints.children)button.disabled=true;
  try{
   await BABA.api('rpg',{op:'testEquip',id:packet.id,stage:packet.stage,slot:packet.slot,expectedHero:hero});
   update();slots(Number(slot.value));busy=false;draw();
   result.textContent=trials.get(set)?.[1]??(title+' 착용 완료 · 장비 '+RPG.activePreset(BABA.hero())+'번');
  }catch(e){result.textContent=e.message}
  finally{
   busy=false;snow.disabled=soul.disabled=false;
   for(const button of checkpoints.children)button.disabled=false;
   apply.disabled=!choice().key||inputs.some(e=>!e.validity.valid);
  }
 }
 type.onchange=chooseType;item.onchange=pick;stage.onchange=slot.onchange=draw;
 apply.onclick=()=>equip();snow.onclick=()=>equip('snowSet');soul.onclick=()=>equip('soulSet');
 BabaDialog.picker(type);slots(initialSlot);chooseType();panel.showModal();
}
