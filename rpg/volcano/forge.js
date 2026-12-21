'use strict';
const VolcanoForge=(()=>{
 // The companion shares the angler's camera, jump and cast. Keep the
 // glow just above the inner feathers, clear of the rod and the catch.
 let fairy;
 const fairyArt=[];
 // Cache the halo with the sprite. The golden edge stays readable over lava.
 function litFairy(fullSet){
  const i=fullSet?1:0;
  if(fairyArt[i])return fairyArt[i];
  const tile=document.createElement('canvas');
  tile.width=tile.height=288;
  const ctx=tile.getContext('2d');
  const glow=ctx.createRadialGradient(144,144,0,144,144,144);
  glow.addColorStop(0,'#4f0b16');glow.addColorStop(.47,'#4f0b16dc');
  glow.addColorStop(.75,fullSet?'#ff390054':'#ff8a001c');glow.addColorStop(1,'#ff390000');
  ctx.fillStyle=glow;ctx.fillRect(0,0,288,288);
  ctx.shadowColor=fullSet?'#fffcca':'#ffae35';ctx.shadowBlur=fullSet?10:6;
  ctx.drawImage(fairy,40,40,208,208);
  return fairyArt[i]=tile;
 }
 function drawFairy(ctx,p,width,time,still,fullSet){
  fairy??=BabaArt.image('rpg/volcano/fairy.webp');
  if(!BabaArt.ready(fairy))return;
  const scale=p.bodyHeight,small=p.hero==='chopper';
  const size=Math.min(56,Math.max(26,scale*(small ? .28 : .22)))*(fullSet ? 1 : .86);
  const t=still?0:time*2.3;
  const dx=scale*(small ? .34 : p.wing ? .28 : .21)+(p.wing?.dx||0)+size*.065*Math.sin(t*.5);
  const x=Math.max(size*.6,Math.min(width-size*.6,p.x+dx));
  const head=p.ground-p.lift-scale;
  const y=Math.max(size*.65,head+(p.wing ? -scale*.16 : scale*.04)+size*.085*Math.sin(t));
  ctx.save();
  ctx.translate(x,y);ctx.rotate(.09*Math.sin(t));
  const extent=size*288/208;
  ctx.drawImage(litFairy(fullSet),-extent/2,-extent/2,extent,extent);
  ctx.restore();
 }
 function setup({RPG,BABA}){
  const $=id=>document.getElementById(id);
  const rod=RPG.epicEquipment.obsidianRod,cost=RPG.obsidianCraftCost,stones=RPG.obsidianRecipe.obsidian;
  const garments=Object.keys(RPG.ignionRecipe);
  const {hammerChance,hammerPity,obsidianChance,bossObsidian}=RPG.volcanoRules;
  const qty=n=>n.toLocaleString('ko-KR');
  const chance=n=>n.toLocaleString('ko-KR',{style:'percent',maximumFractionDigits:2});
  function entry(id){
   const el=document.createElement('button');
   el.id=id;el.type='button';el.hidden=el.disabled=true;
   el.setAttribute('aria-haspopup','dialog');
   el.setAttribute('aria-controls','volcanoForge');
   return el;
  }
  const smith=entry('volcanoSmith'),visit=entry('volcanoVisit');
  smith.innerHTML='<img src="rpg/volcano/smith.webp" loading="lazy" draggable="false" alt="화산 마을 대장장이"><span id="volcanoTag"></span>';
  $('islandStage').append(smith);
  $('start').before(visit);

  const dialog=document.createElement('dialog');
  dialog.id='volcanoForge';
  dialog.setAttribute('aria-labelledby','volcanoTitle');
  dialog.innerHTML=`
   <div class="vf-head">
    <div><small>Lv.175　화산섬의 비밀</small><h2 id="volcanoTitle"></h2></div>
    <button id="volcanoClose" type="button">닫기</button>
   </div>
   <section id="volcanoStory" hidden>
    <div class="vf-bay"><img src="rpg/volcano/smith.webp" loading="lazy" alt="화산 마을 대장장이"></div>
    <div class="vf-page">
     <p>용암이 강처럼 흐르는 산 아래, 귤밭 너머로 아이들이 손을 흔들었다. 화산은 바다를 옅게, 물고기를 온통 붉게 물들였다.</p>
     <div class="vf-quest">
      <img src="rpg/volcano/smithHammer.webp" loading="lazy" alt="">
      <div><h3>대장장이의 잃어버린 망치</h3>
      <p>“화산왕 이그니온을 낚으러 나갔지. 놈이 배를 뒤흔드는 바람에 그만 망치를 바다에 떨어뜨렸다네.”</p></div>
     </div>
     <p id="volcanoTapping"></p>
     <p id="volcanoQuest"></p>
     <button type="button" class="vf-primary" id="volcanoAccept">앞바다로 나가기</button>
    </div>
   </section>
   <section id="volcanoWorkshop" class="vf-page" hidden>
    <div class="vf-welcome">
     <img src="rpg/volcano/smithHammer.webp" alt="" loading="lazy">
     <p id="volcanoWelcome"></p>
    </div>
    <div class="vf-tabs" role="group" aria-label="제작 종류">
     <button type="button" id="volcanoRodTab" aria-controls="volcanoTackle">흑요석 로드</button>
     <button type="button" id="volcanoOutfitTab" aria-controls="volcanoOutfit">이그니온 의복</button>
    </div>
    <div id="volcanoTackle" class="vf-panel">
    <div class="vf-product">
     <img src="rpg/volcano/obsidianRod.webp" alt="" loading="lazy">
     <div><small>Lv.175 · 에픽 스피닝 로드</small><h3 id="volcanoRod"></h3>
      <p>제작 시 S·A·B·C등급 중 하나가 결정됩니다. 완성한 순간부터 강화 단계와 관계없이 불꽃이 타오릅니다.</p></div>
    </div>
    <ul id="volcanoOptions"></ul>
    <div class="vf-recipe">
     <div><b>제작 재료</b><small>보유 / 필요</small></div>
     <dl>
      <dt><img src="rpg/volcano/obsidian.webp" alt="" loading="lazy">흑요석</dt><dd id="volcanoStoneCount"></dd>
      <dt>코인</dt><dd id="volcanoCoins"></dd>
     </dl>
     <p id="volcanoSource"></p>
    </div>
    </div>
    <div id="volcanoOutfit" class="vf-panel" hidden>
     <div id="volcanoGear" role="group" aria-label="제작할 의복"></div>
     <div class="vf-detail" aria-live="polite">
      <h3 id="volcanoPiece"></h3><p id="volcanoEffect"></p>
     </div>
     <div class="vf-set">
      <div><b>세트 효과</b><small id="volcanoWorn"></small></div>
      <p id="volcanoBonus"></p>
      <p>네 부위를 모두 착용하면 옷과 날개에 붉은 오라가 번지고, 함께 여행하는 불의 요정이 더 밝게 빛납니다.</p>
     </div>
     <div class="vf-recipe">
      <div><b>제작 재료</b><small>보유 / 필요</small></div>
      <dl>
       <dt><img src="rpg/volcano/ignionScale.webp" alt="" loading="lazy">이그니온의 비늘</dt><dd id="volcanoScaleCount"></dd>
      </dl>
      <p>화산왕 이그니온을 낚을 때마다 비늘 1개를 얻습니다. 제작에 코인은 들지 않습니다.</p>
     </div>
    </div>
    <button type="button" class="vf-primary" id="volcanoMake" disabled aria-describedby="volcanoShort"></button>
    <p id="volcanoShort"></p>
    <div id="volcanoNote" role="status" aria-live="polite"></div>
    <button type="button" id="volcanoRead">화산 마을 이야기</button>
   </section>`;
  document.body.append(dialog);
  const story=$('volcanoStory'),workshop=$('volcanoWorkshop');
  const close=$('volcanoClose'),accept=$('volcanoAccept'),read=$('volcanoRead'),make=$('volcanoMake'),note=$('volcanoNote');
  $('volcanoRod').textContent=rod.name;
  for(const line of rod.options.split(' · ')){
   const row=document.createElement('li');row.textContent=line;
   $('volcanoOptions').append(row);
  }
  const source='일반 어종을 낚으면 '+chance(obsidianChance)+' 확률로 흑요석 1개를 얻습니다. 화산왕 이그니온을 낚으면 '+bossObsidian+'개를 반드시 얻습니다.';
  $('volcanoSource').textContent=source;
  const rodTab=$('volcanoRodTab'),outfitTab=$('volcanoOutfitTab');
  const buttons=garments.map(id=>{
   const item=RPG.goods[id],button=document.createElement('button');
   button.type='button';button.id='vf-'+id;button.setAttribute('aria-label',item.name);
   button.innerHTML='<img src="rpg/volcano/'+id+'.webp" alt="" loading="lazy"><span id="vf-label-'+id+'"></span>';
   const status=document.createElement('small');
   button.append(status);
   $('volcanoGear').append(button);
   $('vf-label-'+id).textContent=item.name.replace(/^이그니온의? /,'');
   button.onclick=()=>choose(id);
   return {button,status,id};
  });
  $('volcanoBonus').textContent=RPG.ignionSetEffect;
  const seen=new Set(),receipts=new Map();
  const receiptKey=(hero,id)=>hero+':'+id;
  let busy=false,intro=null,selected='obsidianRod',lastGarment=garments[0];
  rodTab.onclick=()=>choose('obsidianRod');
  outfitTab.onclick=()=>choose(lastGarment);
  const here=c=>$('location').value==='volcanoIsland'&&!!c&&RPG.level(c)>=175;
  const unlocked=c=>here(c)&&RPG.hasSmithHammer(c);
  const idle=()=>BABA.canSwitchPreset()&&!BABA.bagBusy()&&$('rpgPanel').hidden;
  function choose(id){
   const c=BABA.hero();
   if(busy||id===selected||!dialog.open||workshop.hidden||!unlocked(c))return;
   selected=id;
   if(id!=='obsidianRod')lastGarment=id;
   note.textContent=receipts.has(receiptKey(c.hero,id))?'이전 제작 결과를 다시 확인해 주세요.':'';
   sync();
  }
  function sync(){
   const c=BABA.hero(),visible=here(c),ready=unlocked(c);
   smith.hidden=visit.hidden=!visible;
   smith.disabled=visit.disabled=!ready||busy;
   const ore=c?.bag?.obsidian||0,coins=c?.coins||0,scales=c?.bag?.ignionScale||0;
   if(visible){
    const state=BABA.shopState(),rescued=state?.fireFairyRescued===true;
    const progress=ready?'':RPG.smithHammerMisses(state)+'/'+hammerPity;
    $('volcanoTag').textContent=ready?'화산 대장간':'🔒 망치 찾기';
    visit.textContent=(ready?'화산 마을 대장간':'🔒 망치 찾기 '+progress)+' · 흑요석 '+qty(ore)+'개 · 비늘 '+qty(scales)+'개';
    if(!story.hidden)$('volcanoTapping').textContent=rescued?
     '처음 이그니온을 낚자 비늘 사이에 갇혀 있던 불의 요정이 풀려났다. “이젠 내가 가고 싶은 곳에 갈 거야. 너희랑 같이 여행할래!”':
     '똑, 똑. … 똑. 이그니온은 불의 요정을 비늘 사이에 가두고 제 뜻대로 불을 뿜게 했다. 요정이 비늘을 두드리며 외쳤다. “여기야! 날 꺼내 줘!”';
    if(!workshop.hidden)$('volcanoWelcome').textContent=rescued?
     '“내 망치도 찾아 주고 불의 요정도 구해 줬구먼! 자네들과 여행을 떠나겠다니 저 녀석, 신이 났는걸.”':
     '“망치를 찾아 줘서 고맙네! 이그니온을 낚아 그놈의 비늘 속에서 도움을 청하는 불의 요정도 구해 주게.”';
    if(!story.hidden)$('volcanoQuest').textContent=ready?'망치를 찾았습니다. 대장간은 이제 언제든 이용할 수 있습니다.':
     '랜딩에 성공할 때마다 '+chance(hammerChance)+' 확률로 망치를 얻습니다. '+hammerPity+'번째 성공까지는 반드시 찾게 됩니다. 망치를 찾기 전에도 흑요석과 이그니온의 비늘을 모을 수 있습니다.';
   }
   if(!dialog.open||workshop.hidden)return;
   if(!ready){
    make.disabled=workshop.hidden=true;
    dialog.close();
    return;
   }
   const tackle=selected==='obsidianRod',owned=!tackle&&c.bag[selected]>0;
   const pending=receipts.has(receiptKey(c.hero,selected)),missing=[];
   const product=tackle?rod:RPG.goods[selected];
   $('volcanoTackle').hidden=!tackle;$('volcanoOutfit').hidden=tackle;
   rodTab.setAttribute('aria-pressed',String(tackle));
   outfitTab.setAttribute('aria-pressed',String(!tackle));
   if(!tackle){
    let worn=0;
    for(const {id,button,status} of buttons){
     const equipped=c[RPG.goods[id].type]===id;
     if(equipped)worn++;
     button.disabled=busy;
     button.setAttribute('aria-pressed',String(selected===id));
     status.textContent=receipts.has(receiptKey(c.hero,id))?'결과 확인':equipped?'착용 중':c.bag[id]>0?'보유 중':'비늘 '+RPG.ignionRecipe[id]+'개';
    }
    $('volcanoPiece').textContent=product.name+' · Lv.'+product.level;
    $('volcanoEffect').textContent=product.effect.replace(' · '+RPG.ignionSetEffect,'');
    $('volcanoWorn').textContent=worn+' / '+garments.length+' 착용';
   }
   const materials=tackle?[['volcanoStoneCount',ore,stones,'흑요석 '],['volcanoCoins',coins,cost,'']]:
    [['volcanoScaleCount',scales,RPG.ignionRecipe[selected],'이그니온의 비늘 ']];
   for(const [id,have,need,label] of materials){
    $(id).textContent=qty(have)+' / '+qty(need);
    $(id).classList.toggle('vf-low',have<need);
    if(have<need)missing.push(label+qty(need-have)+(label?'개':'코인'));
   }
   close.disabled=read.disabled=rodTab.disabled=outfitTab.disabled=busy;
   make.disabled=busy||(!pending&&(owned||missing.length>0));
   make.textContent=busy?'제작 중…':pending?'제작 결과 다시 확인':owned?'이미 보유한 의복입니다':product.name+' 제작하기';
   $('volcanoShort').textContent=!pending&&!owned&&missing.length?missing.join(' · ')+' 부족':'';
  }

  // Visiting the shore can show the story, never the workshop, while locked.
  function display(showStory){
   if(!showStory&&!unlocked(BABA.hero()))return false;
   story.hidden=!showStory;workshop.hidden=showStory;
   $('volcanoTitle').textContent=showStory?'붉은 바다의 불똥':'화산 마을 대장간';
   accept.textContent=intro?'앞바다로 나가기':'대장간으로 돌아가기';
   if(!dialog.open)dialog.showModal();
   sync();dialog.scrollTop=0;
   (showStory?accept:close).focus({preventScroll:true});
   return true;
  }
  function open(){
   const c=BABA.hero();
   if(busy||dialog.open||!unlocked(c)||!idle())return false;
   const pending=Array.from(receipts.values()).find(job=>job.expectedHero===c.hero);
   if(pending){
    selected=pending.id;
    if(selected!=='obsidianRod')lastGarment=selected;
   }
   note.textContent=pending?'이전 제작 결과를 다시 확인해 주세요.':'';
   return display(false);
  }
  function introduce(memberId){
   if(!here(BABA.hero())||dialog.open||busy||intro)return false;
   const key='baba.volcano.intro.'+(memberId??'local');
   if(seen.has(key))return true;
   try{if((BABA.testPlay?.storage??localStorage).getItem(key)==='1')return true}catch{}
   return new Promise(resolve=>{
    intro={key,resolve};display(true);
   });
  }
  function dismiss(accepted=false){
   if(busy)return;
   dialog.close();workshop.hidden=story.hidden=make.disabled=true;
   if(!intro)return;
   const {key,resolve}=intro;intro=null;
   if(accepted){
    seen.add(key);
    try{(BABA.testPlay?.storage??localStorage).setItem(key,'1')}catch{}
   }
   resolve(accepted);
  }
  async function craft(){
   const c=BABA.hero();
   if(busy||!dialog.open||workshop.hidden||!unlocked(c)||!idle())return;
   sync();if(make.disabled)return;
   const key=receiptKey(c.hero,selected),pending=receipts.get(key);
   const job=pending||{op:'volcanoCraft',id:selected,expectedHero:c.hero,requestId:crypto.randomUUID()};
   const tackle=job.id==='obsidianRod',product=tackle?rod:RPG.goods[job.id];
   busy=true;note.textContent='';sync();
   try{
    if(!pending){
     const text=tackle?'흑요석 '+stones+'개와 '+qty(cost)+'코인을 사용합니다. 망치는 사라지지 않습니다. 등급과 옵션은 무작위로 결정됩니다.':
      '이그니온의 비늘 '+RPG.ignionRecipe[job.id]+'개를 사용합니다. 망치는 사라지지 않습니다.';
     if(!await window.BabaDialog.confirm(product.name+' 제작',text,'제작하기'))return;
    }
    if(!dialog.open||workshop.hidden||selected!==job.id||!unlocked(BABA.hero())||BABA.hero().hero!==job.expectedHero||!idle())
     throw Error('캐릭터와 대장간 이용 조건을 확인해 주세요.');
    // An unanswered purchase belongs to this recipe, not the next selected tab.
    receipts.set(key,job);
    const {crafted}=await BABA.api('rpg',job);
    const item=RPG.goods[crafted];
    if(!item||(tackle?item.art!=='obsidianRod':crafted!==job.id))throw Error('보관함에서 제작 결과를 확인해 주세요.');
    receipts.delete(key);
    note.textContent=item.name+' 제작 완료! 보관함에서 착용하세요.';
    BABA.notifyCrafted(crafted,note);
   }catch(error){
    if(!['NETWORK','SERVER_ERROR','TRANSACTION_FAILED'].includes(error.code))receipts.delete(key);
    note.textContent=error.message;
   }finally{
    busy=false;sync();
    if(note.textContent&&dialog.open)note.scrollIntoView({block:'nearest'});
   }
  }
  smith.onclick=visit.onclick=open;
  close.onclick=()=>dismiss();
  accept.onclick=()=>{
   if(intro)return dismiss(here(BABA.hero()));
   if(!display(false))dismiss();
  };
  read.onclick=()=>display(true);
  make.onclick=craft;
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());

  let size,feet;
  function place(adultHeight,ground){
   // One adult scale in both views, a small step behind the angler.
   const next=Math.round(adultHeight*.98);
   const y=Math.round(ground-adultHeight*.04);
   if(size!==next){size=next;smith.style.setProperty('--smith-height',size+'px')}
   if(feet!==y){feet=y;smith.style.setProperty('--smith-feet',feet+'px')}
  }
  sync();
  return {sync,open,introduce,place};
 }
 return {setup,drawFairy};
})();
