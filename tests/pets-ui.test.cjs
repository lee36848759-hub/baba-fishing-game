'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
class Element{
 constructor(tag){
  this.tag=tag;this.children=[];this.dataset={};this.classList=new Set();
 }
 append(...items){this.children.push(...items)}
 setAttribute(key,value){this[key]=value}
 get text(){return (this.textContent||'')+this.children.map(item=>item.text).join(' ')}
 all(tag){return [this,...this.children.flatMap(item=>item.all(tag))].filter(item=>item.tag===tag)}
}
const node=tag=>new Element(tag);
function button(textContent,click,disabled,className){
 return Object.assign(node('button'),{textContent,click,disabled,className});
}
const BABA={canSwitchPreset:()=>true};
const {RPG,PetUI}=runInNewContext(read('rpg/model.js')+'\n'+read('rpg/pets/ui.js')+'\n;({RPG,PetUI})',
 {BABA,document:{createElement:node},confirmTrade:(...args)=>args});
function account(){
 const s=RPG.fresh();
 RPG.command(s,'create','sanji');
 const c=RPG.current(s);
 c.coins=900000;
 return {c,button,act:(...args)=>RPG.command(s,...args),open:(...args)=>args,busy:false};
}
const shop=(ctx,category='all')=>{
 const box=node('div'),tabs=node('nav');
 PetUI.shop({...ctx,box,tabs,category,setTab:key=>key});
 return {box,tabs};
};
const locker=ctx=>{
 const box=node('div');
 PetUI.locker({...ctx,box});
 return box;
};
const cards=ctx=>locker(ctx).all('div').filter(el=>el.dataset.pet);
const card=(ctx,id)=>cards(ctx).find(el=>el.dataset.pet===id);
const action=el=>el.all('button')[0];
const petSlot=c=>{
 const grid=node('div');
 PetUI.slot(c,grid,button,()=>'pet');
 return action(grid);
};

test('Port links the pet store between the alley and restaurant, and puts 777 below the forge',()=>{
 const page=read('index.html');
 assert.match(page,/data-port-open="alley"[^<]*<\/button>\s*<button id="rpgPetShop">펫 상점<\/button>\s*<button data-port-open="restaurant"/);
 assert.match(page,/data-port-open="forge"[^<]*<\/button>\s*<button data-port-open="casino">777<\/button>\s*<\/div>/);
 const menus=[...page.matchAll(/<div class="rpgNav[^"]*">([\s\S]*?)<\/div>/g)];
 assert.equal(menus.length,1);
 assert.equal(menus[0][1].match(/<button /g).length,10);
 assert.match(menus[0][1],/id="rpgShop">상점<small id="rpgUnsettled">/);
 assert.match(page,/#menu \.rpgNav\{[^}]*grid-auto-rows:1fr/);
 assert.match(page,/\[data-port-open=casino\]\{grid-column:1\/-1/);
 assert.match(page,/PetUI\.slot\(c,gear,button,\(\)=>changeTab\('pet'\)\)/);
 assert.match(page,/if\(petOp\)order\.expectedHero=petHero/);
});

test('Food can be bought in quantity and only after checking quantity and total cost',()=>{
 const ctx=account(),{c}=ctx;
 const {box,tabs}=shop(ctx,'food');
 assert.equal(box.all('article').length,1);
 assert.deepEqual(tabs.children[3].click(),['bag','pets']);
 const input=box.all('input')[0];
 assert.equal(input.min,1);
 assert.equal(input.max,15000);
 const confirm=qty=>PetUI.confirm(c,'buyPetFood','petFood',qty);
 for(const qty of [0,-1,NaN,1.25,15001])assert.throws(()=>confirm(qty));
 assert.deepEqual(confirm(10).slice(0,5),['구매','펫 먹이',10,600,'개']);
 assert.equal(c.coins,900000);
 input.valueAsNumber=10;
 action(box).click();
 assert.equal(c.coins,899400);
 assert.match(locker(ctx).text,/보유 펫 0종 · 먹이 10개/);
 c.coins=59;
 assert.ok(action(shop(ctx,'food').box).disabled);
});

test('All eight pets including 복길이 show a MAX cap increase from +1 to +5 points',()=>{
 const ctx=account(),{c}=ctx;
 const items=shop(ctx,'animals').box.all('article');
 assert.equal(items.length,8);
 assert.equal(RPG.pets.bokgil.name,'복길이');
 for(const item of items){
  const id=item.dataset.product,pet=RPG.pets[id];
  assert.equal(pet.skill,'결정적 한방');
  assert.equal(pet.effect,'파워후킹 MAX 상한 +1%p');
  assert.ok(item.text.includes(pet.name));
  assert.ok(item.text.includes(pet.effect));
  assert.match(item.text,/Lv\.1 .*Lv\.200 \+5%p/);
  assert.equal(item.all('img')[0].src.split('?')[0],'rpg/pets/'+id+'.webp');
  const confirm=PetUI.confirm(c,'buyPet',id,1);
  assert.deepEqual(confirm.slice(0,5),['구매',pet.name,1,100000,'종']);
  assert.equal(confirm[5][1],'결정적 한방 · 파워후킹 MAX 상한 +1%p → Lv.200 +5%p');
  assert.match(confirm[5][0],/모든 등급의 MAX 확률 상한이 올라갑니다\. 현재 확률이 상한보다 낮으면 그대로 유지됩니다\./);
  action(item).click();
  assert.throws(()=>PetUI.confirm(c,'buyPet',id,1),/보유/);
 }
 assert.equal(c.coins,100000);
 assert.equal(cards(ctx).length,8);
 assert.match(locker(ctx).text,/보유 펫 8종/);
 assert.match(locker(ctx).text,/MAX 상한 \+1%p → Lv\.200 \+5%p/);
 assert.ok(shop(ctx,'animals').box.all('button').every(btn=>btn.disabled));
 const slot=()=>petSlot(c);
 assert.match(slot().text,/미동반/);
 for(const id of Object.keys(RPG.pets)){
  const tile=card(ctx,id);
  assert.ok(tile.text.includes(RPG.pets[id].name));
  assert.ok(tile.text.includes(RPG.pets[id].skill));
  assert.ok(tile.text.includes(RPG.pets[id].effect));
  const portrait=items.find(item=>item.dataset.product===id).all('img')[0].src;
  assert.equal(tile.all('img')[0].src,portrait);
  assert.match(tile.text,/Lv\.1 /);
  const [xp,energy]=tile.all('progress');
  assert.equal(xp.value,0);
  assert.equal(energy.value,20);
  action(tile).click();
  assert.equal(c.pets.active,id);
  assert.equal(cards(ctx).filter(t=>t.dataset.active==='true').length,1);
  assert.ok(slot().text.includes(RPG.pets[id].name));
  assert.match(slot().text,/Lv\.1 스태미나 20\/20/);
  assert.equal(slot().all('img')[0].src,portrait);
  assert.equal(slot().click(),'pet');
 }
 action(card(ctx,c.pets.active)).click();
 assert.equal(c.pets.active,null);
 assert.equal(cards(ctx).length,8);
 assert.match(slot().text,/보유 8종/);
});

test('Shop, locker and gear slot track each pet level separately and show a full XP meter at Lv.200',()=>{
 const ctx=account(),{c}=ctx;
 for(const id of Object.keys(RPG.pets))ctx.act('buyPet',id,1);
 c.pets.xp={};
 const item=id=>shop(ctx,'animals').box.all('article').find(row=>row.dataset.product===id);
 for(const [id,{name}] of Object.entries(RPG.pets)){
  const previous=c.pets.active;
  c.pets.xp[id]=RPG.xpForLevel(100)+12;
  c.pets.owned[id]=7;
  action(card(ctx,id)).click();
  assert.ok(petSlot(c).text.includes(name+' Lv.100 스태미나 7/20'));
  if(previous)assert.match(card(ctx,previous).text,/Lv\.200 .*최고 레벨/);
  for(const view of [item(id),card(ctx,id)]){
   assert.match(view.text,/Lv\.100 .*파워후킹 MAX 상한 \+2\.99%p/);
  }
  const [xp,energy]=card(ctx,id).all('progress');
  assert.equal(xp['aria-label'],name+' 경험치');
  assert.equal(xp.value,12);
  assert.equal(xp.max,RPG.xpForLevel(101)-RPG.xpForLevel(100));
  assert.ok(card(ctx,id).text.includes('경험치 12/'+xp.max));
  assert.equal(energy['aria-label'],name+' 스태미나');
  assert.equal(energy.value,7);
  assert.equal(energy.max,20);

  c.pets.xp[id]=RPG.xpForLevel(200);
  c.pets.owned[id]=1;
  assert.ok(petSlot(c).text.includes(name+' Lv.200 스태미나 1/20 펫 관리'));
  const tile=card(ctx,id);
  for(const view of [item(id),tile]){
   assert.match(view.text,/Lv\.200 .*파워후킹 MAX 상한 \+5%p/);
  }
  const [full,last]=tile.all('progress');
  assert.equal(last.value,1);
  assert.ok(full.max>0);
  assert.equal(full.value,full.max);
  assert.equal(full['aria-valuetext'],'최고 레벨');
  assert.match(tile.text,/최고 레벨/);
  assert.doesNotMatch(tile.text,/경험치 1\/1/);
 }
});

test('Zero stamina never hides a pet, and changing it is blocked on a trip',()=>{
 const ctx=account();
 ctx.act('buyPet','kkoko',1);
 ctx.act('equipPet','kkoko',1);
 ctx.c.pets.owned.kkoko=0;
 assert.match(locker(ctx).text,/동반 효과와 경험치 획득이 멈췄어요/);
 assert.match(card(ctx,'kkoko').text,/휴식 중/);
 assert.ok(action(shop(ctx,'animals').box).disabled);
 ctx.act('buyPetFood','petFood',1);
 assert.match(card(ctx,'kkoko').text,/먹이 대기/);
 BABA.canSwitchPreset=()=>false;
 try{assert.ok(action(card(ctx,'kkoko')).disabled)}
 finally{BABA.canSwitchPreset=()=>true}
});
