function confirmTrade(action,name,quantity,total,unit='개',note='',art='',maxQuantity=1,itemId=null){
 const dialog=document.getElementById('tradeConfirm');
 if(dialog.open||dialog.dataset.pending)return Promise.resolve(0);
 dialog.toggleAttribute('data-auction',action==='입찰하기');
 const input=dialog.querySelector('input'),accept=dialog.querySelector('.tradeAccept');
 const img=dialog.querySelector('img'),noteEl=document.getElementById('tradeNote');
 const variable=maxQuantity>1;
 const listing=action==='판매 등록',sale=listing||action==='판매'||action==='일괄 판매';
 const request=action==='구매 요청 등록';
 const saleTitle=listing?'판매 등록할까요?':action==='일괄 판매'?'모두 판매할까요?':'판매할까요?';
 document.getElementById('tradeTitle').textContent=sale?saleTitle:action==='입찰하기'?'입찰할까요?':action+' 확인';
 const count=document.getElementById('tradeQuantity'),amount=document.getElementById('tradeTotal');
 count.textContent=variable?'거래 가능 '+maxQuantity.toLocaleString('ko-KR')+unit:'수량 '+quantity.toLocaleString('ko-KR')+unit;
 const [message='',itemDetails='']=Array.isArray(note)?note:[note];
 const context=sale&&RPG.goods[itemId]?.lab?[message,'판매해도 연구소 강화 기회는 돌아오지 않습니다.'].filter(Boolean).join(' · '):message;
 setEpicItemText(document.getElementById('tradeName'),name,itemId,!itemDetails.includes('에픽'));
 img.hidden=true;img.removeAttribute('src');
 img.className=RPG.goods[itemId]?.forgeLevel===7?'forgeAura':'';
 if(art)Promise.resolve(art).then(src=>{
  if(dialog.open&&src&&dialog.querySelector('input').oninput===sync){img.onerror=()=>{img.hidden=true};img.src=src;img.hidden=false}
 }).catch(()=>{});
 noteEl.textContent=context;
 if(itemDetails){
  const detail=document.createElement('span');
  setEpicItemText(detail,itemDetails,itemId,false);
  detail.className='tradeDetails';
  noteEl.append(detail);
 }
 noteEl.hidden=!context&&!itemDetails;
 input.parentElement.hidden=!variable;input.max=maxQuantity;input.value=quantity;
 accept.textContent=sale?(listing?'판매 등록하기':'판매하기'):action;
 const totalLabel=listing?'등록 총액':request?'보관 금액':action==='입찰하기'?'입찰 금액':action==='요청 취소'?'돌려받을 금액':sale?'받을 금액':'총 금액';
 const label=document.createElement('span'),value=document.createElement('strong');
 amount.replaceChildren(label,value);
 function sync(){
  const qty=variable?input.valueAsNumber:quantity;
  accept.disabled=!Number.isSafeInteger(qty)||qty<1||(variable&&qty>maxQuantity);
  if(action==='교환'&&itemId==='fullMoonJig'){
   label.textContent='달빛 비늘';value.textContent=total+'개 사용';return;
  }
  label.textContent=accept.disabled?'수량을 1~'+maxQuantity+' 사이로 입력해 주세요.':totalLabel;
  value.textContent=accept.disabled?'':(variable?total*qty:total).toLocaleString('ko-KR')+'코인';
 }
 input.oninput=sync;sync();
 return new Promise(resolve=>{
  let result=0;
  accept.onclick=()=>{if(dialog.open&&!accept.disabled){result=variable?input.valueAsNumber:quantity;dialog.close()}};
  dialog.querySelector('.tradeCancel').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
   delete dialog.dataset.pending;input.oninput=null;accept.onclick=null;resolve(result);
  },{once:true});
  dialog.showModal();dialog.dataset.pending='true';dialog.querySelector('.tradeBody').scrollTop=0;
 });
}
// Compare a single accessory in isolation, without a player's other gear, buffs or caps.
function forgeAccessoryStats(id){
 const item=RPG.goods[id];
 if(item?.type!=='acc')return [];
 const key=RPG.baseId(id),rate=RPG.labRate(id),rows=[];
 const owner=item.owner?RPG.heroes[item.owner][0]+' · ':'';
 const bare={hero:item.owner||'sanji',xp:0,stats:[0,0,0,0],slots:[]};
 const equipped={...bare,slots:[id]};
 const fight=RPG.fightStats(equipped),health=RPG.healthEquipment(equipped);
 const add=(label,value,unit='%',signed=true)=>{
  const sign=value<0?'−':signed?'+':'';
  rows.push([owner+label,sign+Number(Math.abs(value).toFixed(4))+unit]);
 };
 const change=(label,factor)=>add(label,(factor-1)*100);
 const chance=(label,p)=>add(label,100*Math.max(0,Math.min(1,p)),'%',false);
 const stun=seconds=>add('기절 시간',seconds,'초',false);
 const find=percent=>add('보물 발견',percent);
 const wind=()=>change('릴링',RPG.stats(equipped).wind/RPG.stats(bare).wind);
 const miss=()=>change('릴링 미스',fight.reelMiss/RPG.fightStats(bare).reelMiss);
 const limit=()=>change('로드 버티기',RPG.rodLimit(equipped)/RPG.rodLimit(bare));
 // Bonuses scale a base chance and can exceed +100%. Trigger chances themselves cannot.
 const max=RPG.powerHookMax(equipped,{boss:true}).bonus;
 if(max)add(key==='strawHat'?'보스전 MAX 확률 보너스':'파워후킹 MAX 확률 보너스',max);
 if(item.find)find(item.find);
 if(item.healthPenalty)add('최대 체력',-item.healthPenalty);
 if(health.heal10)add('10초마다 회복',health.heal10,' HP');
 if(health.heal15)add('15초마다 회복',health.heal15,' HP');
 switch(item.healthKind||item.art||key){
  case 'kuwaPendant':add('쿠와섬 코인',100*rate);break;
  case 'kuwaTreasure':add('코인',20*rate);break;
  case 'serpentBelt':
   limit();change('돌진 장력 증가량',fight.rushTension);change('드랙 방출 거리',fight.dragDistance);
   chance('카운터 무효 확률',item.reflectGuard);add('탈피 면역 시간',item.shedSeconds,'초',false);break;
  case 'pearlNecklace':
   add('최대 체력',item.canalHealth);add('진주의 축복 회복량',item.blessing,'%',false);break;
  case 'ancientKnightRing':
   add('후킹',item.canalHook,'%p');change('MAX 회수 거리',fight.keeperMaxRecovery);
   chance('카운터 무효 확률',item.reflectGuard);add('기사의 일격 확률',item.strike,'%',false);break;
  case 'a0':add('대어 확률',15*rate);break;
  case 'a2':find(20*rate);break;
  case 'a3':add('미등록 어종 가중치',50*rate);break;
  case 'a4':case 'chefKnife':add('물고기 판매가',15*rate);break;
  case 'a5':change('후킹',RPG.stats(equipped).hook/RPG.stats(bare).hook);break;
  case 'a6':add('5마리당 경험치',rate,'');break;
  case 'orcaTooth':
   change('MAX 회수 거리',fight.keeperMaxRecovery);break;
  case 'oceanCompass':case 'whaleWing':
   if(key==='oceanCompass')wind();
   change('릴링 회수량',fight.reel/RPG.fightStats(bare).reel);
   change('돌진 장력 증가량',fight.rushTension);break;
  case 'crystalTiara':chance('카운터 무효 확률',item.reflectGuard);break;
  case 'queenMirror':
   add('최대 체력',item.mirrorHealth);chance('카운터 무효 확률',item.reflectGuard);
   rows.push(['로드·릴 내구도 손실',Math.round(item.mirrorWearReduction*100)+'% 감소 (고정)']);break;
  case 'raulRing':
   limit();add('최대 체력',15*rate);add('후킹',10*rate,'%p');chance('카운터 무효 확률',item.reflectGuard);break;
  case 'museNecklace':
   wind();add('파워후킹 재사용 시간',-2,'초');chance('카운터 무효 확률',item.reflectGuard);break;
  case 'crystalBrooch':
   chance('MAX 기절 확률',fight.broochStunChance);rows.push(['기절 시간','5~10초']);
   chance('MAX 즉사 확률',fight.broochDeathChance);break;
  case 'poseidonManica':
   change('릴링 장력 증가량',fight.tension);
   change('파워후킹 거리',fight.hookMax/RPG.fightStats(bare).hookMax);break;
  case 'eclipseRing':
   change('돌진 장력 증가량',fight.rushTension);
   change('드랙 방출 거리',fight.dragDistance);limit();break;
  case 'predatorNecklace':
   change('릴링 파워',fight.predatorWind);miss();
   change('30% 이하 추가 릴링',fight.predatorFinish);break;
  case 'robinsonBelt':
   limit();change('버티기 장력 증가량',fight.holdTension);
   if(fight.harborCounter)add('선장의 반격 회수 거리',50);
   break;
  case 'ancientRoyalCrown':case 'knightBelt':
   limit();wind();
   if(fight.beltStunSeconds){chance('MAX 기절 확률',fight.beltStunChance);stun(fight.beltStunSeconds)}
   break;
  case 'christopherRing':
   chance('MAX 기절 확률',fight.christopherStunChance);stun(fight.christopherStunSeconds);
   chance('MAX 즉사 확률',fight.instantLandChance);break;
  case 'guardianRing':
   add('최대 체력',10*rate);chance('MAX 즉사 확률',fight.instantLandChance);break;
  case 'keeperFang':chance('MAX 즉사 확률',fight.instantLandChance);break;
  case 'keeperScale':
   add('기본 능력치',10*rate);add('우솝 · 기본 능력치',20*rate);find(50*rate);break;
  case 'whaleEye':find(50*rate);add('미확인 어종 확률',50*rate);break;
  case 'blackKnightSpearTip':{
   const luffy=RPG.fightStats({...equipped,hero:'luffy'});
   chance('MAX 기절 확률',fight.spearStunChance);chance('MAX 즉사 확률',fight.instantLandChance);
   chance('루피 · MAX 기절',luffy.spearStunChance);chance('루피 · MAX 즉사',luffy.instantLandChance);
   stun(fight.spearStunSeconds);break;
  }
  case 'ruby':chance('MAX 기절 확률',fight.powerHookStunChance);stun(fight.powerStunSeconds);break;
  case 'bladeNecklace':case 'strawHat':
   if(item.owner)add('후킹·릴링·체력',3*rate);else find(15*rate);
   add('MAX 기절 확률',100*(fight.powerHookStunChance-RPG.fightStats(bare).powerHookStunChance),'%p');
   stun(fight.powerStunSeconds);break;
  case 'metalNecklace':find(50*rate);add('랜딩 추가 코인',5*rate);break;
  case 'worldMap':add('대어 확률',20*rate);add('미등록 어종 확률',20*rate);break;
  case 'threeBelt':limit();chance('버티기 기절 확률',fight.holdStunChance);stun(fight.holdStunSeconds);break;
  case 'medicineCase':miss();add('출조 5회당 스태미나',rate,'');break;
  case 'ancientBook':find(50*rate);break;
  case 'crewDiary':add('후킹·릴링·체력',5*rate);break;
  case 'heraclesRing':add('최대 체력',20*rate);break;
  case 'nectar':chance('체력 50%↓ 회복 확률',health.nectarChance);add('최대 체력 대비 회복',health.nectarHeal,'%',false);break;
  case 'hebeBlessing':chance('체력 30%↓ 회복 확률',health.hebeChance);add('최대 체력 대비 회복',health.hebeHeal,'%',false);break;
 }
 const boss=RPG.bossChance(equipped,'scylla')/RPG.bossChance(bare,'scylla');
 if(boss>1)change('보스 등장 확률',boss);
 return rows;
}
// The exact stock key matters: same-grade reels can have different rolls.
function forgeItemStats(id){
 const g=RPG.goods[id],base=RPG.baseId(id);
 if(g?.type==='acc')return forgeAccessoryStats(id);
 if(!g||(!['rod','reel'].includes(g.type)&&g.canalKind!=='overlordHelm'))return [];
 const rows=[],rate=RPG.labRate(id);
 const add=(label,value,unit='',sign='')=>rows.push([label,sign+Number(value.toFixed(3))+unit]);
 if(g.type==='hat'){
  add('최대 체력',g.canalHealth,'%','+');add('릴링',g.canalWind,'%','+');
  add('MAX 확률 상한',g.maxCap,'%p','+');add('첫 돌진력',g.firstRush,'%','−');
 }else if(g.type==='rod'){
  add('버티기',g.rushLimit??(base==='electricRod'?1500:RPG.rodLimit({rod:id,slots:[]})));
  add('후킹',g.hookBonus??(base==='electricRod'?30:g.rank*3),'%p','+');
 }else{
  add('1회전 회수',g.value,'cm');
  if(g.wind!==0)add('릴링',g.wind??(base==='electricReel'?50:g.rank*2+g.value/12),'%p','+');
  add('릴링 미스',g.miss??(base==='electricReel'?20:g.rank*1.4),'%p','−');
 }
 const max=g.maxBoost??(base==='afterglowRod'?100:0);
 if(max)add('MAX 확률 보너스',max,'%','+');
 if(g.find)add('보물 발견',g.find,'%','+');
 if(g.healthPenalty)add('최대 체력',g.healthPenalty,'%','−');
 if(g.boss)add('보스 등장',g.boss,'%','+');
 if(g.reflectGuard)add('카운터 무효 확률',100*g.reflectGuard,'%');
 if(g.stunSeconds){
  add('MAX 기절 확률',100*g.stunChance,'%');
  add('기절 시간',g.stunSeconds,'초');
 }
 const kill=g.instantKill??(base==='deepSeaRod'?20:base==='rainbowReel'?10:0);
 if(kill)add('MAX 즉사 확률',Math.min(100,kill),'%');
 if(base==='afterglowRod'){
  const {doubleChance,doubleRecovery,chargedRecovery,combinedRecovery}=RPG.afterglowBonuses(rate);
  add('더블 MAX 확률',100*doubleChance,'%');
  add('더블 MAX 회수',100*(doubleRecovery-1),'%','+');
  add('잔광 회수',100*(chargedRecovery-1),'%','+');
  add('완충 더블 MAX 회수',combinedRecovery,'배');
 }
 return rows;
}
function setupPort({storage,fishImage,shopGuide,api,hero,member,refresh,mealCount,state,image,gearEffect,notifyCrafted,local,forgeSound=()=>{}}){
 const session=()=>storage??sessionStorage;
 const dialog=document.getElementById('portShop'),controls=document.getElementById('portControls');
 const token=dialog.querySelector('.portToken');
 const picture=dialog.querySelector('img'),status=dialog.querySelector('.portStatus'),board=dialog.querySelector('.portNews');
 const names={donga:'동아Inc.',forge:'Mr.대장간',market:'거래게시판',alley:'으슥한 골목길',casino:'777',restaurant:'해달비',dice:'777 주사위 홀짝',lottery:'777 즉석복권'};
 let view='',busy=false,remainingTickets=null,odd='odd',count=1,bet=100,newsTimer;
 const ticketsLeft=({ticketCount=0})=>Math.max(0,RPG.dailyTicketLimit-ticketCount);
 const mealPrice=100,mealDrafts=new Map();
 const mealArt=id=>'rpg/port/'+id+'.svg?v=1';
 let lotteryCount=null,lotteryDay='';
 let diceCount=null,diceDay='',statusRequest=0;
 const diceFaces=['⚀','⚁','⚂','⚃','⚄','⚅'];
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
 let results=[],ranks=[],card=0;
 function make(tag,text,cls){const el=document.createElement(tag);el.textContent=text||'';if(cls)el.className=cls;return el}
 function itemText(tag,text,id,addLabel=true){
  return setEpicItemText(make(tag),text,id,addLabel);
 }
 function button(label,fn,cls){const el=make('button',label,cls);el.type='button';el.onclick=fn;return el}
 function key(){return 'baba-port-pending:'+member()}
 function cardsKey(){return 'baba-scratch:'+member()+':'+hero()?.hero}
 function saveCards(){session().setItem(cardsKey(),JSON.stringify({results,ranks,card}))}
 function back(){if(busy)return;if(view==='dice'||view==='lottery')open('casino');else dialog.close()}
 const home=dialog.querySelector('[data-port-home]');
 home.onclick=()=>{if(!busy)dialog.close()};
 dialog.querySelector('[data-back]').onclick=back;
 dialog.addEventListener('cancel',e=>{e.preventDefault();back()});
 dialog.addEventListener('close',()=>{clearInterval(newsTimer);stopAuction();if(forgeBanner?.open)forgeBanner.close();view=''});
 async function news(){
  try{const data=await api('portNews');if(view!=='casino')return;
   board.replaceChildren(...(data.news||[]).map(n=>make('div',n.nickname+' · '+(n.game==='dice'?'홀짝':'복권')+' '+Number(n.amount).toLocaleString()+'코인')));
  }catch{if(view==='casino')board.textContent='소식을 불러오지 못했어요.'}
 }
 async function loadLottery(request){
  try{
   const data=await api('lotteryStatus');
   if(view!=='lottery'||request!==statusRequest)return;
   lotteryCount=data.lotteryCount;lotteryDay=data.lotteryDay;render();
  }catch(e){if(view==='lottery'&&request===statusRequest)status.textContent=e.message}
 }
 function ticketText(){
  return '1회 70코인 · '+(remainingTickets===null?'하루 최대 '+RPG.dailyTicketLimit+'회':'오늘 구매 가능 '+remainingTickets+' / '+RPG.dailyTicketLimit+'회');
 }
 function diceRemaining(){
  const used=diceDay===today()?diceCount:null;
  return used==null?'주사위 · 하루 10판':'오늘 남은 주사위 '+(10-used)+' / 10판';
 }
 async function open(next){
  if(busy)return;clearInterval(newsTimer);stopAuction();view=next;count=1;status.textContent='';
  const request=++statusRequest;
  if(!dialog.open)dialog.showModal();
  dialog.dataset.view=next;token.classList.remove('diceRolling');token.removeAttribute('aria-label');token.textContent=next==='lottery'?'777 즉석복권':'';token.hidden=next!=='lottery';
  picture.alt=next==='forge'?'망치와 담배를 든 대장간 주인이 외친다. “내래 고도의기술을 보여주갓어!”':'';
  picture.src=next==='donga'?'assets/newsea/donga.webp?v=staff-still-1':'rpg/port/'+next+'.webp'+(next==='forge'?'?v=smith-3':next==='market'?'?v=harbor-notices':next==='alley'?'?v=3145':next==='dice'?'?v=3144':'');
  dialog.scrollTop=controls.scrollTop=0;
  ++boardRequest;
  if(next==='market'){marketTab='browse';marketSide='sale';marketCategory='all';listings=[];hasMore=false;marketLoaded=false}
  if(next==='donga')workTab='repair';
  if(next==='alley')remainingTickets=null;
  if(next==='restaurant')mealDrafts.clear();
  dialog.querySelector('h2').textContent=names[next];
  board.hidden=next!=='casino';board.replaceChildren();
  if(next==='casino'){news();newsTimer=setInterval(news,30000)}
  if(next==='lottery'){
   lotteryDay='';
   let saved;try{saved=JSON.parse(session().getItem(cardsKey()))}catch{}
   results=saved?.results||[];ranks=saved?.ranks||[];card=saved?.card||0;
  }
  render();
  if(next==='market'&&!local)await loadBoard(0);
  if(next==='lottery'){
   await loadLottery(request);
   if(view==='lottery'&&request===statusRequest)
    newsTimer=setInterval(()=>{if(lotteryDay!==today()&&!busy)loadLottery(request)},30000);
  }
  if(next==='dice'){
   try{
    const data=await api('diceStatus');
    if(view!=='dice'||request!==statusRequest||busy)return;
    diceCount=data.diceCount;diceDay=data.diceDay;
    // A late initial status must not detach the bet field under an open pad.
    const counter=controls.querySelector('.diceRemaining');
    if(counter)counter.textContent=diceRemaining();
   }catch(e){if(view==='dice'&&request===statusRequest&&!busy)status.textContent=e.message}
  }
  if(next==='alley'){
   try{
    const data=await api('status');
    if(view!=='alley'||request!==statusRequest)return;
    remainingTickets=ticketsLeft(data);
    // Insert the ticket controls without replacing the other sale inputs.
    const quota=controls.querySelector('.ticketQuota');
    if(!quota)return;
    quota.textContent=ticketText();
    if(remainingTickets>0)amount(remainingTickets,70,'tickets',quota);
   }catch(e){if(view==='alley'&&request===statusRequest)status.textContent=e.message}
  }
 }
 function amount(max,price,op,after=null){
  const label=make('label',op==='tickets'?'구매할 출조 횟수':'구매할 복권 수량');
  const select=make('select');for(let i=1;i<=max;i++)select.add(new Option(i+(op==='tickets'?'회':'장'),i));
  select.value=String(count=Math.min(count,max));label.append(select);
  const buy=button('',()=>trade(op,'',count),'shopBuy');
  function sync(){count=Number(select.value);buy.textContent=count*price+'코인 구매';buy.disabled=!count}
  select.onchange=sync;sync();
  if(after){after.after(label,buy);BabaDialog.picker(select)}
  else controls.append(label,buy);
 }
 function quantityInput(title,max){
  const label=make('label',title),input=make('input');
  input.type='number';input.inputMode='numeric';input.min='1';input.max=String(max);input.step='1';input.value='1';
  label.append(input);controls.append(label);return input
 }
 function mealOrder(id,name,effect,stock,max,room){
  const row=make('article','','mealOrder'),dish=make('img'),info=make('div','','rpgDetail');
  dish.src=mealArt(id);dish.alt='';dish.width=54;dish.height=64;
  const total=make('small','','mealTotal');
  info.append(make('b',name),make('small',effect+' · 출조 20회'),
   make('small',formatCoins(mealPrice)+' · 보관 '+stock.toLocaleString()+'개 · 추가 구매 가능 '+room.toLocaleString()+'개'),total);
  const actions=make('div','','mealActions'),input=make('input');
  input.type='number';input.inputMode='numeric';input.min='1';input.step='1';
  input.max=String(max);input.value=max<1?'0':mealDrafts.get(id)??'1';input.disabled=max<1;
  input.setAttribute('aria-label',name+' 구매 수량');
  function step(label,delta){
   const b=button(label,()=>{
    const n=Number(input.value);
    input.value=String((Number.isSafeInteger(n)&&n>=0?n:0)+delta);
    sync();
   });
   b.setAttribute('aria-label',name+' '+Math.abs(delta)+'개 '+(delta>0?'늘리기':'줄이기'));
   return b;
  }
  const minus=step('−',-1),plus=step('+',1),ten=step('+10',10);
  const buy=button('구매',()=>trade('meal',id,Number(input.value)),'shopBuy');
  function sync(){
   mealDrafts.set(id,input.value);
   const n=Number(input.value),valid=Number.isSafeInteger(n)&&n>0;
   minus.disabled=max<1||!valid||n<=1;
   plus.disabled=(valid?n:0)+1>max;
   ten.disabled=(valid?n:0)+10>max;
   buy.disabled=!valid||n>max;
   total.textContent=!valid?'수량 확인':n>room?'추가 구매 가능 '+room.toLocaleString()+'개':n>max?'코인 부족':'합계 '+formatCoins(n*mealPrice);
   buy.setAttribute('aria-label',name+' '+(buy.disabled?'':n+'개 ')+'구매 · '+total.textContent);
  }
  input.oninput=sync;sync();
  actions.append(input,buy,minus,plus,ten);
  row.append(dish,info,actions);controls.append(row);
 }
 function scratch(){
  if(card>=results.length)return;
  const index=card,prize=results[index],panel=make('div',prize?(ranks[index]??(prize===10000?1:prize===1000||prize===2000?2:RPG.lotteryTiers.findIndex(t=>t.prize===prize)+1))+'등 · '+prize.toLocaleString()+'코인 당첨':'꽝','scratch');
  const foil=make('canvas');foil.width=480;foil.height=140;panel.append(foil);
  const brush=foil.getContext('2d');brush.fillStyle='#acaab2';brush.fillRect(0,0,480,140);
  brush.fillStyle='#372e36';brush.font='bold 27px sans-serif';brush.textAlign='center';brush.fillText('은박을 긁어 보세요',240,80);
  let done=false;const cells=new Set();
  const reveal=button('결과 보기',finish);
  function finish(){if(done)return;done=true;foil.remove();card++;saveCards();reveal.textContent=card<results.length?'다음 복권':'확인';reveal.onclick=render}
  function rub(e){if(done||!foil.hasPointerCapture(e.pointerId))return;const b=foil.getBoundingClientRect(),x=(e.clientX-b.left)*480/b.width,y=(e.clientY-b.top)*140/b.height;
   if(x<0||y<0||x>=480||y>=140)return;
   brush.globalCompositeOperation='destination-out';brush.beginPath();brush.arc(x,y,32,0,Math.PI*2);brush.fill();
   cells.add(Math.floor(x/34)+16*Math.floor(y/32));if(cells.size>=10)finish()}
  foil.onpointerdown=e=>{foil.setPointerCapture(e.pointerId);rub(e)};foil.onpointermove=rub;
  controls.append(make('p','구매한 복권 '+(index+1)+' / '+results.length),panel,reveal)
 }
 function render(){
  const top=dialog.scrollTop,listTop=controls.scrollTop;
  renderContents();
  for(const select of controls.querySelectorAll('select'))BabaDialog.picker(select,{items:select.hasAttribute('data-items')});
  dialog.scrollTop=top;
  if(view==='restaurant')controls.scrollTop=listTop;
 }
 function renderContents(){
  dialog.toggleAttribute('data-auction',onAuction());
  controls.replaceChildren();dialog.querySelector('[data-balance]').textContent=(hero()?.coins||0).toLocaleString('ko-KR')+' 코인';
  if(view==='forge'){renderForge();return}
  if(view==='donga'||view==='market'){renderExpansion();return}
  if(view==='casino'){controls.append(button('🎲 주사위 홀짝',()=>open('dice')),button('🎟 즉석복권',()=>open('lottery')))}
  if(view==='alley'){
   controls.append(make('p',ticketText(),'ticketQuota'));
   if(remainingTickets>0)amount(remainingTickets,70,'tickets');
   if(hero()){
    if(readPending()){controls.append(button('이전 거래 결과 확인',()=>submitShop(null)));return;}
    for(const id of ['secretScroll','rodScroll']){
     const name=gearName(id);
     const scroll=button('1장 구매 · 20,000코인',()=>submitShop('rpg',{op:'buyScroll',id},name+' 구매 완료',['구매',name,1,20000,'장','',image(id)]),'shopBuy');
     scroll.disabled=hero().coins<20000;
     itemRow(id,name,'보유 '+(hero().bag[id]||0)+'장',scroll);
    }
    for(const [id,name] of Object.entries(RPG.gemNames)){
     const owned=hero().bag[id]||0,buyPrice=RPG.gemBuyPrice(id),sellPrice=RPG.gemSellPrice;
     const maxBuy=Math.min(Math.floor(hero().coins/buyPrice),Number.MAX_SAFE_INTEGER-owned);
     const locked=RPG.tradeLocked(state(),id);
     const maxSell=locked?0:Math.min(owned,Math.floor((Number.MAX_SAFE_INTEGER-hero().coins)/sellPrice));
     const actions=make('div','','pair');
     function gemButton(label,op,price,limit){
      const action=button(label,async()=>{
       const qty=await confirmTrade(label,name,1,price,'개','개당 '+formatCoins(price),image(id),limit);
       if(qty)await submitShop('rpg',{op,id,slot:qty},name+' '+qty+'개 '+label+' 완료');
      },op==='buyGem'?'shopBuy':'');
      action.disabled=limit<1;return action;
     }
     actions.append(gemButton('구매','buyGem',buyPrice,maxBuy),gemButton(locked?'🔒 거래 잠금':'판매','sellGem',sellPrice,maxSell));
     itemRow(id,name,'보유 '+owned+'개 · 개당 구매 '+formatCoins(buyPrice)+' / 판매 '+formatCoins(sellPrice),actions);
    }
   }
   const owned=hero()?.papaPasses||0,passLocked=RPG.tradeLocked(state(),'papaPass');
   controls.append(make('p','피싱파파 사용권 매입 · 장당 50코인 · 보유 '+owned+'장'));
   const input=quantityInput('판매할 사용권 수량',owned);input.disabled=owned<1||passLocked;
   const sell=button('',()=>trade('sellPass','',Number(input.value)));
   function syncSale(){const n=Number(input.value);sell.disabled=passLocked||!Number.isSafeInteger(n)||n<1||n>owned;sell.textContent=passLocked?'🔒 거래 잠금':sell.disabled?'사용권 판매':n+'장 판매 · '+(n*50).toLocaleString()+'코인 받기'}
   input.oninput=syncSale;syncSale();controls.append(sell)
  }
  if(view==='restaurant'){
   const c=hero(),meal=c?.meal,queue=c?.mealQueue||[],affordable=Math.floor((c?.coins||0)/mealPrice);
   const summary=make('div','','mealSummary');
   summary.append(make('strong','계정 전체 식사 '+mealCount().toLocaleString()+'개'),
    make('small',meal?.left?RPG.meals[meal.id][0]+' 적용 중 · 남은 출조 '+meal.left+'회':'식사 미적용'));
   controls.append(summary);
   for(const [id,[name,effect]] of Object.entries(RPG.meals)){
    const stock=RPG.foodHolding(state(),'meal',id),room=RPG.foodPurchaseRoom(state(),'meal',id);
    mealOrder(id,name,effect,stock,Math.min(room,affordable),room);
   }
   if(meal?.left)controls.append(button('식사 미적용',()=>trade('pauseMeal',meal.id,1)));
   if(queue.length){
    const label=make('label','적용할 식사'),select=make('select');
    for(const id of new Set(queue.map(item=>item.id))){
     if(meal?.id===id)continue;
     const stock=queue.filter(item=>item.id===id);
     const qty=stock.reduce((sum,item)=>sum+item.qty,0);
     select.add(new Option(RPG.meals[id][0]+' · '+qty+'개 · '+(stock[0].left??20)+'회 남음',id));
    }
    if(select.options.length){
     label.append(select);controls.append(label,button('선택한 식사 적용',()=>trade('chooseMeal',select.value,1),'gold'));
    }
   }
   controls.append(make('p','구매한 식사는 보관돼요. 한 끼를 적용하면 최대 20회 동안 효과를 받아요. 메뉴를 바꾸거나 미적용을 누르면 남은 횟수가 보관돼요. 적용한 식사를 다 쓰면 대기 중인 식사가 이어져요.'));
   const a=make('a','네이버에서 해달비 보기 ↗');a.href='https://naver.me/IFgdYq5R';a.target='_blank';a.rel='noopener noreferrer';controls.append(a)
  }
  if(view==='dice'){
   controls.append(make('p',diceRemaining(),'diceRemaining'));
   const pair=make('div','','pair diceChoices');
   const choices=[['odd','홀 · 1 3 5'],['even','짝 · 2 4 6']];
   function syncChoice(){choices.forEach(([id,title],i)=>{
    const selected=id===odd,b=pair.children[i];
    b.setAttribute('aria-pressed',String(selected));b.textContent=(selected?'✓ ':'')+title;
   })}
   for(const [id,title] of choices)pair.append(button(title,()=>{if(!busy){odd=id;syncChoice()}}));
   syncChoice();
   const label=make('label','베팅 금액'),input=make('input');input.type='number';input.inputMode='numeric';input.min=1;input.step=1;input.max=String(hero().coins);input.value=bet;label.append(input);
   const hint=make('p');function sync(){bet=Number(input.value);hint.textContent='적중 시 총 '+(Number.isSafeInteger(bet*2)&&bet>0?(bet*2).toLocaleString():'0')+'코인'}
   input.oninput=sync;sync();controls.append(pair,label,hint,button('주사위 굴리기',()=>trade('dice',odd,bet),'gold'))
  }
  if(view==='lottery'){
   const remaining=lotteryDay===today()?10-lotteryCount:null;
   controls.append(make('p','1장 50코인 · '+(remaining===null?'하루 최대 10장':'오늘 구매 가능 '+remaining+' / 10장')));
   if(results.length&&card>=results.length){
    const total=results.reduce((sum,n)=>sum+n,0);
    controls.append(make('p','최근 구매 '+results.length+'장 · 총 당첨금 '+total.toLocaleString()+'코인'));
   }
   if(card<results.length)scratch();
   else if(remaining>0)amount(remaining,50,'lottery');
   const table=make('table');
   table.append(make('caption','즉석복권 당첨 안내'));
   const header=table.createTHead().insertRow();
   for(const title of ['등수','당첨금','확률'])header.append(make('th',title));
   const body=table.createTBody();
   RPG.lotteryTiers.forEach(({prize,weight},i)=>{
    const row=body.insertRow();
    for(const value of [(i+1)+'등',prize.toLocaleString()+'코인',weight/100+'%'])row.append(make('td',value));
   });
   controls.append(table);
  }
  const pending=session().getItem(key());
  if(pending){controls.prepend(button('미확인 거래 결과 다시 확인',()=>trade(null)))}
 }
 async function trade(op,choice,qty){
  if(busy)return;if(!hero()){status.textContent='먼저 캐릭터를 선택해 주세요.';return}
  let p=JSON.parse(session().getItem(key())||'null');
  if(p&&op){status.textContent='먼저 미확인 거래 결과를 확인해 주세요.';return}
  if(!p){
   if(!Number.isSafeInteger(qty)||qty<1){status.textContent='양의 정수를 입력해 주세요.';return}
   if(op==='meal'&&qty>RPG.foodPurchaseRoom(state(),'meal',choice)){status.textContent=RPG.foodPurchaseLimitMessage;return}
   const offers={
    tickets:['구매','출조권',70,'장'],lottery:['구매','즉석복권',50,'장'],
    sellPass:['판매','피싱파파 사용권',50,'장'],meal:['구매',RPG.meals[choice]?.[0],mealPrice,'개',
     hero().meal?.left?'구매한 식사는 대기 목록에 보관돼요.':'구매한 식사는 보관돼요. 해달비에서 적용하면 다음 출조부터 사용할 수 있어요.',mealArt(choice)]
   };
   const offer=offers[op];
   if(offer&&!await confirmTrade(offer[0],offer[1],qty,offer[2]*qty,offer[3],offer[4],offer[5]))return;
   p={op,choice,qty,requestId:crypto.randomUUID(),expectedHero:hero().hero,day:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())};
   session().setItem(key(),JSON.stringify(p))
  }
  busy=true;home.disabled=true;controls.inert=true;status.textContent='정산 중…';
  let diceTimer,rollDelay=Promise.resolve();
  const rolling=p.op==='dice'&&view==='dice';
  if(rolling){
   ++statusRequest;status.textContent='주사위를 굴리는 중…';
   token.hidden=false;token.textContent=diceFaces[0];token.setAttribute('aria-label','주사위를 굴리는 중');
   token.classList.add('diceRolling');
   let frame=0;
   diceTimer=setInterval(()=>{frame=(frame+1)%diceFaces.length;token.textContent=diceFaces[frame]},110);
   rollDelay=new Promise(resolve=>setTimeout(resolve,3000));
  }
  try{
   const r=await api('port',p);
   await rollDelay;
   clearInterval(diceTimer);token.classList.remove('diceRolling');
   session().removeItem(key());
   if(p.op==='lottery'){lotteryDay=r.lotteryDay||'';lotteryCount=r.lotteryCount;results=r.tickets;ranks=r.ranks||[];card=0;saveCards();status.textContent=results.length+'장 구매 완료'}
   if(p.op==='dice'){if(r.diceDay===today()){diceCount=r.diceCount;diceDay=r.diceDay}token.hidden=false;token.textContent=diceFaces[r.face-1];token.setAttribute('aria-label','주사위 '+r.face)}
   if(p.op==='dice')status.textContent='주사위 '+r.face+' · '+(r.face%2?'홀':'짝')+' · '+(r.prize?'적중! 총 '+r.prize.toLocaleString()+'코인':'미적중');
   if(p.op==='chooseMeal')status.textContent=RPG.meals[p.choice][0]+' 적용 완료 · 다음 출조부터 효과를 받아요.';
   if(p.op==='pauseMeal')status.textContent=RPG.meals[p.choice][0]+' 미적용 · 남은 횟수를 보관했어요.';
   if(p.op==='meal'){
    mealDrafts.delete(p.choice);
    status.textContent=RPG.meals[p.choice][0]+' '+p.qty+'개 구매 · 보관 완료';
   }
   if(p.op==='sellPass')status.textContent='사용권 '+p.qty+'장 판매 · '+(50*p.qty).toLocaleString()+'코인 받았어요.';
   if(p.op==='tickets'){remainingTickets=ticketsLeft(r);status.textContent='출조권 '+p.qty+'회 지급 완료';await refresh()}
  }catch(e){if(rolling){token.hidden=true;token.removeAttribute('aria-label')}if(e.code==='DICE_DAILY_LIMIT'){diceCount=10;diceDay=today()}if(e.code&&!['NETWORK','SERVER_ERROR','TRANSACTION_FAILED'].includes(e.code))session().removeItem(key());status.textContent=e.message;if(e.code==='LOTTERY_DAILY_LIMIT'||e.code==='RESET_DAY_CHANGED'&&p.op==='lottery')await loadLottery()}
  finally{clearInterval(diceTimer);token.classList.remove('diceRolling');busy=false;home.disabled=false;controls.inert=false;render()}
 }
 let workTab='repair',marketTab='browse',listings=[],hasMore=false,marketLoaded=false,boardRequest=0;
 let marketSide='sale',marketCategory='all';
 const marketCategories=[['all','전체'],['gear','장비'],['acc','장신구'],['etc','기타 물품']];
 const marketTypes={spellstone:'주문석',rod:'로드',reel:'릴',jig:'지그',acc:'장신구',hat:'모자',shirt:'상의',pants:'하의',boots:'신발',part:'재료',scrap:'재료'};
 const matchesCategory=id=>marketCategory==='all'||RPG.marketCategory(id)===marketCategory;
 const boardFilter=()=>marketSide==='auction'?{}:{side:marketSide,category:marketCategory};
 function changeBoard(side,category,tab='browse'){
  stopAuction();
  ++boardRequest;marketSide=side;marketCategory=category;marketTab=tab;
  listings=[];hasMore=false;marketLoaded=false;status.textContent='';
  if(tab==='browse')loadBoard(0);
 }
 const formatCoins=n=>Number(n).toLocaleString('ko-KR')+'코인';
 const gearName=id=>RPG.goods[id]?.name||({starterRod:'기본 낚싯대',starterReel:'기본 릴'}[id])||id;
 function tabs(options,selected,onSelect){
  const nav=make('div','','tradeTabs');
  for(const [id,name] of options){
   const b=button(name,()=>{
    if(view==='market'&&selected===id)return;
    status.textContent='';onSelect(id);render();
   });
   b.setAttribute('aria-pressed',String(selected===id));nav.append(b);
  }
  controls.append(nav);
 }
 function itemRow(id,name,description,action,detailsText,previewImage){
  const row=make('div','','tradeRow'),copy=make('div');
  const details=detailsText?make('details','','listingDetails'):null;
  const summary=details?make('summary'):row;
  const src=previewImage||(id&&RPG.goods[id]&&image(id));
  if(src){const icon=make('img','',RPG.goods[id]?.forgeLevel===7?'forgeAura':'');icon.alt='';icon.src=src;summary.append(icon);summary.classList.add('withImage')}
  copy.append(itemText('strong',name,id),make('small',description));
  if(view==='alley')shopGuide?.addLine(copy,id);
  if(view==='donga'&&workTab==='assemble')shopGuide?.addLine(copy,id,true);
  summary.append(copy);
  if(details){
   summary.append(make('span','설명','listingHint'));
   details.append(summary,itemText('p',detailsText,id,false));
   row.append(details);
  }
  if(action)row.append(action);
  controls.append(row);
 }
 function field(title,control){
  const label=make('label',title,'tradeField');label.append(control);controls.append(label);return label;
 }
 function numberField(title){
  const el=make('input');el.type='number';el.inputMode='numeric';el.min='1';el.step='1';field(title,el);return el;
 }
 // Never retry a coin-only attempt under the new stone requirement.
 const pendingKey=where=>'baba-shop-v1:'+member()+':'+where+(where==='forge'?':3':'');
 function readPending(){try{return JSON.parse(session().getItem(pendingKey(view)))}catch{return null}}
 function savePage(data,offset){
  const rows=data.listings||[];
  listings=offset?[...new Map([...listings,...rows].map(row=>[row.id,row])).values()]:rows;
  hasMore=Boolean(data.hasMore);marketLoaded=true;
 }
 const saleNotice=document.getElementById('saleNotice');
 function showSales(sales){
  if(!sales?.length||!dialog.open||saleNotice.open)return;
  const lines=saleNotice.querySelector('.saleLines'),ack=saleNotice.querySelector('button'),message=saleNotice.querySelector('p');
  const ids=sales.filter(s=>s.kind!=='purchase').map(s=>s.listing_id);
  const purchaseIds=sales.filter(s=>s.kind==='purchase').map(s=>s.listing_id);
  document.getElementById('saleNoticeTitle').textContent=purchaseIds.length?(ids.length?'거래가 완료됐어요':'요청한 물품을 구매했어요'):'판매가 완료됐어요';
  lines.replaceChildren(...sales.map(s=>{
   const row=make('div'),purchase=s.kind==='purchase';
   const itemName=RPG.goods[s.item]?.name||RPG.requestCatalog().find(g=>g.id===s.item)?.name||s.item;
   row.append(itemText('strong',itemName+' × '+s.qty,s.item),make('span',(purchase?'판매자 ':'구매자 ')+(s.buyer_name||'기록 없음')),make('span',(purchase?'구매 금액 ':'판매 금액 ')+formatCoins(s.price)));
   return row;
  }));
  message.textContent='';ack.disabled=false;
  ack.onclick=async()=>{
   ack.disabled=true;
   try{
    await api('market',{op:'ackSales',ids,purchaseIds});
    if(saleNotice.open&&ack.disabled){
     saleNotice.close();
     if(sales.length>=25&&view==='market'&&dialog.open&&marketTab==='browse')await loadBoard(0);
    }
   }catch(e){message.textContent=e.message;ack.disabled=false}
  };
  saleNotice.showModal();
 }
 saleNotice.addEventListener('cancel',e=>e.preventDefault());
 async function loadBoard(offset){
  if(onAuction())return loadAuction();
  const ticket=++boardRequest;
  status.textContent='거래 목록을 불러오고 있습니다.';
  try{
   const result=await api('market',{op:'list',offset,...boardFilter()});
   if(ticket!==boardRequest||view!=='market'||marketTab!=='browse')return;
   savePage(result,offset);status.textContent='';showSales(result.sales);
  }catch(e){if(ticket===boardRequest&&view==='market')status.textContent=e.message}
  if(ticket===boardRequest&&view==='market')render();
 }
 async function submitShop(action,data,success,confirmation){
  if(busy)return;
  let job=readPending();
  if(job&&action){status.textContent='먼저 앞선 요청의 결과를 확인해 주세요.';return}
  if(!job&&!action){render();return}
  if(!job){
   if(!hero()){status.textContent='먼저 캐릭터를 선택해 주세요.';return}
   if(confirmation&&!await confirmTrade(...confirmation))return;
   if(data.op==='auctionBid'){
    // A background refresh may have started just before the confirmation.
    // Never silently raise a confirmed bid or move it to the next lot.
    if(auctionRequest)await auctionRequest.promise.catch(()=>{});
    if(!onAuction())return;
    const lot=listings[0];
    if(!auctionSeconds()||lot?.id!==data.listing||!Number.isSafeInteger(lot.minimum)||data.price<lot.minimum||lot.mine){
     BabaDialog.notice('입찰 정보 변경','경매가 마감되었거나 최고가가 바뀌었습니다. 물품과 금액을 다시 확인해 주세요.');
     loadAuction(true);return;
    }
   }
   job={action,data:{...data,...(action==='market'?boardFilter():{}),requestId:crypto.randomUUID(),expectedHero:hero().hero},success};
   try{session().setItem(pendingKey(view),JSON.stringify(job))}
   catch{
    if(forgeBanner?.open)forgeBanner.close();
    status.textContent='거래 요청을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.';return;
   }
  }
  const forging=job.data.op==='forge';
  const bidding=job.data.op==='auctionBid';
  const registering=job.action==='market'&&['post','request'].includes(job.data.op);
  if(view==='forge'&&job.data.expectedHero!==hero()?.hero){status.textContent='거래를 요청한 캐릭터로 다시 방문해 주세요.';return}
  busy=true;home.disabled=true;controls.inert=true;++boardRequest;
  status.textContent='처리 중입니다.';
  let crafted;
  try{
   // Start the animation and the one idempotent request together. A retry
   // reuses the stored request and only checks its result.
   const glow=forging&&forgeGlow(job.data.id,!!action);
   const result=await api(job.action,job.data);
   if(forging){
    if(!['success','fail','destroyed'].includes(result?.forge?.outcome))throw Error('강화 결과를 받지 못했어요. 이전 강화 결과를 확인해 주세요.');
    await glow;
    showForgeResult(result.forge,job.data.slot);
    session().removeItem(pendingKey(view));return;
   }
   if(bidding){
    saveAuction(result);
   }else if(job.action==='market'){
    marketSide=job.data.side||'sale';marketCategory=job.data.category||'all';
    savePage(result,0);marketTab='browse';
   }
   session().removeItem(pendingKey(view));
   if(job.action==='rpg'){
    // Fixed recipes identify the finished item in the request. Random rolls use the saved result.
    crafted=job.data.op==='assemble'?job.data.id:result.crafted;
   }
   const item=RPG.goods[crafted];
   if(item?.grade){
    const options=gearEffect(crafted).split(' · ').filter(part=>part!==item.grade+'등급');
    setEpicItemText(status,item.name+' 조립 완료 · '+options.join(' · '),crafted);
   }else status.textContent=job.success;
  }catch(e){
   if(e.code&&!['NETWORK','SERVER_ERROR','TRANSACTION_FAILED'].includes(e.code))session().removeItem(pendingKey(view));
   else if(local)session().removeItem(pendingKey(view));
   if(forging&&forgeBanner?.open)forgeBanner.close();
   status.textContent=forging&&readPending()?'응답이 지연됐어요. 이전 강화 결과를 확인해 주세요.':e.message;
   if(bidding&&dialog.open){
    if(readPending())BabaDialog.notice('입찰 결과 확인 필요','응답을 받지 못했습니다. 이전 요청 결과 확인을 눌러 입찰 여부를 확인해 주세요.');
    else{BabaDialog.notice('입찰 실패',e.message);auctionRefreshAt=0}
   }else if(registering&&dialog.open){
    if(readPending())BabaDialog.notice('등록 결과 확인 필요','응답을 받지 못했습니다. 이전 요청 결과 확인을 눌러 등록 여부를 확인해 주세요.');
    else BabaDialog.notice('등록 실패',e.message);
   }
   return;
  }finally{busy=false;home.disabled=false;controls.inert=false;render()}
  if(crafted)notifyCrafted(crafted,status);
  if(bidding&&dialog.open){
   const row=listings[0],price=formatCoins(job.data.price);
   const result=row?.id!==job.data.listing?'이미 마감된 경매입니다. 내 입찰 내역에서 결과를 확인하세요.':
     row.mine?'현재 최고가입니다. 마감까지 최고가를 유지하면 보관함에 지급됩니다.':'더 높은 입찰이 들어와 입찰금을 돌려받았습니다.';
   BabaDialog.notice('입찰 완료',price+' 입찰\n'+result);
  }
  if(registering&&dialog.open){
   const {op,item,price,qty,target}=job.data,posting=op==='post';
   const name=posting?gearName(item):RPG.requestCatalog().find(g=>g.id===item)?.name||gearName(item);
   const scope=posting?(target?'지정 구매자 · '+target:'공개 판매'):'거래 전 취소하면 보관 금액을 돌려받습니다.';
   const total=(posting?'등록 총액 ':'보관 금액 ')+formatCoins(price);
   BabaDialog.notice(posting?'판매 등록 완료':'구매 요청 등록 완료',name+' × '+qty+'개\n'+total+'\n'+scope);
  }
 }
 let forgeBanner;
 const stoneCount=()=>hero()?.bag.forgeStone||0;
 const stoneLabel=n=>n.toLocaleString('ko-KR')+'개';
 function forgeStoneSale(){
  const id='forgeStone',price=RPG.forgeStoneSellPrice,owned=stoneCount(),actor=hero().hero;
  const locked=RPG.tradeLocked(state(),id);
  const limit=Math.min(owned,Math.floor((Number.MAX_SAFE_INTEGER-hero().coins)/price));
  const note='보유 '+stoneLabel(owned)+' · 개당 '+formatCoins(price)+' 매입';
  const sell=button(locked?'🔒 거래 잠금':'강화석 판매',async()=>{
   if(sell.disabled||busy)return;
   const qty=await confirmTrade('판매',gearName(id),1,price,'개',note,image(id),limit,id);
   if(!qty||!dialog.open||view!=='forge')return;
   if(hero()?.hero!==actor||qty>stoneCount()||RPG.tradeLocked(state(),id)){
    status.textContent='캐릭터와 강화석 보유 수량, 거래 잠금을 확인해 주세요.';render();return;
   }
   await submitShop('rpg',{op:'sellForgeStone',id,slot:qty},'강화석 '+stoneLabel(qty)+' 판매 · '+formatCoins(price*qty)+' 획득');
  });
  sell.disabled=locked||limit<1;
  itemRow(id,gearName(id),note,sell);
 }
 function renderForge(){
  if(!hero()){controls.append(make('p','먼저 캐릭터를 선택해 주세요.'));return}
  const pending=readPending();
  if(pending){
   const check=pending.data.op==='sellForgeStone'?'이전 판매 결과 확인':'이전 강화 결과 확인';
   controls.append(button(check,()=>submitShop(null),'shopBuy'));return;
  }
  const open=button('장비 강화',()=>{status.textContent='';chooseForge()},'shopBuy');
  open.setAttribute('aria-haspopup','dialog');
  const table=make('table','','forgeRates');
  table.setAttribute('aria-label','단계별 강화 비용, 필요 강화석과 기본 능력치 강화율');
  const head=make('tr');
  for(const title of ['목표','비용','강화석','기본 능력치 강화율'])head.append(make('th',title));
  table.append(head);
  RPG.forgeRules.forEach((rule,n)=>{
   if(!rule)return;
   const row=make('tr');
   const bonus=make('td','기본 +'+rule.bonus+'%');
   bonus.append(make('small',' · 중복 장신구 +'+RPG.forgeBonus(n,true)+'%'));
   row.append(make('th',n+'강'),make('td',formatCoins(rule.cost)),make('td',stoneLabel(rule.stones)),bonus);
   table.append(row);
  });
  controls.append(open);
  forgeStoneSale();
  const limits=RPG.forgeEffectLimits;
  controls.append(make('p','빈 나스르의 부탁을 제외한 모든 포인트에서 물고기를 낚으면 강화석을 얻을 수 있어요.'),table,
   make('p','스턴은 장비의 기본 시간으로 적용하고 강화로 발동 확률이 올라가요. 대장간 강화에 따른 즉사 확률 증가는 장비당 최대 '+limits.instantLand+'%p, 위기 회복의 발동 확률과 회복량 증가는 각각 최대 '+limits.emergencyRecovery+'%p예요.'),
   make('p','매번 코인과 강화석을 사용해요. 6강까지는 실패해도 장비와 강화 단계가 유지돼요.'));
 }
 function forgePanel(title,stage){
  if(!forgeBanner){
   forgeBanner=make('dialog','','forgeBanner');dialog.append(forgeBanner);
   forgeBanner.setAttribute('aria-labelledby','forgeTitle');
   forgeBanner.addEventListener('close',()=>{if(!forgeBanner.open)forgeSound('stop')});
   forgeBanner.addEventListener('cancel',e=>{e.preventDefault();if(!busy)forgeBanner.close()});
  }
  const head=make('div','','forgeHead'),label=make('h3',title);
  label.id='forgeTitle';label.tabIndex=-1;
  head.append(label,make('b',formatCoins(hero()?.coins||0)));
  if(stage!=='glow'){
   const close=button('×',()=>{if(!busy)forgeBanner.close()});
   close.setAttribute('aria-label','강화 창 닫기');head.append(close);
  }
  forgeBanner.dataset.stage=stage;
  forgeBanner.replaceChildren(head);
  if(!forgeBanner.open)forgeBanner.showModal();
  label.focus({preventScroll:true});forgeBanner.scrollTop=0;
 }
 function forgeIcon(id){
  const src=image(id);
  if(!src)return make('span',marketTypes[RPG.goods[id].type]);
  const icon=make('img');icon.src=src;icon.alt='';return icon;
 }
 function forgeSlot(id,location){
  const stage=make('div','','forgeSlot'),ring=make('div','','forgeRing');
  ring.dataset.level=String(RPG.forgeLevel(id));
  ring.append(id?forgeIcon(id):make('span','＋'));
  stage.append(ring);
  if(id){
   const identity=make('div','','forgeIdentity');
   identity.append(itemText('strong',gearName(id),id));
   if(location)identity.append(make('small',location));
   stage.append(identity);
  }
  else stage.append(make('strong','강화할 장비를 선택하세요'));
  return stage;
 }
 function forgeMaxRows(id,nextId,slot,completed,showBonus){
  const c=hero();
  const accessory=/^acc[0-3]$/.test(slot)?Number(slot[3]):-1;
  const fixedSlot=slot==='rod'||slot==='reel'||slot==='hat';
  if(!c||(!fixedSlot&&accessory<0))return [];
  const current=fixedSlot?c[slot]:c.slots[accessory];
  if(current!==(completed?nextId:id))return [];
  const withItem=key=>fixedSlot?{...c,[slot]:key}:{...c,slots:c.slots.map((item,i)=>i===accessory?key:item)};
  const before=withItem(id),after=withItem(nextId);
  const comparisons=[];
  for(const group of RPG.hookMaxGroups){
   const [primary,variant]=group.map(([label,fish])=>[label,RPG.powerHookMax(before,fish),RPG.powerHookMax(after,fish)]);
   comparisons.push(primary);
   if(primary[1].chance!==variant[1].chance||primary[2].chance!==variant[2].chance)comparisons.push(variant);
  }
  if(!showBonus&&comparisons.every(([,a,b])=>a.bonus===b.bonus))return [];
  const percent=(value,places=4)=>Number((100*value).toFixed(places))+'%';
  const chance=row=>percent(row.chance,row.chance===row.cap?2:4);
  return comparisons.map(([label,a,b])=>[label+' (상한 '+percent(b.cap,2)+')',chance(a),chance(b)]);
 }
 function forgeComparison(id,nextId,slot,completed=false){
  const table=make('table','','forgeCompare');
  const head=make('thead'),body=make('tbody'),titles=make('tr');
  const level=RPG.forgeLevel(id),next=RPG.forgeLevel(nextId);
  const labels=['장비 옵션',(completed?'이전 ':'현재 ')+level+'강',
   (completed?(id===nextId?'유지 ':'결과 '):'성공 시 ')+next+'강'];
  for(const label of labels){
   const th=make('th',label);th.setAttribute('scope','col');titles.append(th);
  }
  head.append(titles);
  const after=new Map(forgeItemStats(nextId)),options=forgeItemStats(id);
  const addRow=(name,current,result)=>{
   const tr=make('tr'),label=make('th',name);
   label.setAttribute('scope','row');
   tr.append(label,make('td',current),make('td',result,result===current?'kept':'better'));
   body.append(tr);
  };
  for(const [name,current] of options)addRow(name,current,after.get(name));
  const actual=forgeMaxRows(id,nextId,slot,completed,options.some(([name])=>name.includes('MAX 확률 보너스')));
  if(actual.length){
   const row=make('tr'),title=make('th','장착 기준 · 파워후킹 적중 시 실제 MAX 확률');
   title.colSpan=3;row.append(title);body.append(row);
   for(const [name,current,result] of actual)addRow(name,current,result);
  }
  table.append(head,body);
  return table;
 }
 function forgeLocation(t){
  return t.where+(t.condition==null?'':' · 내구도 '+RPG.scaledWear(t.condition))+(RPG.tradeLocked(state(),t.id)?' · 잠금':'');
 }
 function chooseForge(type='all'){
  forgePanel('장비 강화','choose');
  const nav=make('div','','tradeTabs'),list=make('div','','forgeList');
  const available=RPG.forgeTargets(state());
  const tabs=[['all','전체'],['rod','로드'],['reel','릴'],['acc','장신구']];
  if(available.some(t=>RPG.goods[t.id].type==='hat')){
   tabs.push(['hat','모자']);
   nav.style.gridTemplateColumns='repeat(5,minmax(0,1fr))';
  }
  for(const [key,name] of tabs){
   const tab=button(name,()=>chooseForge(key));
   tab.setAttribute('aria-pressed',String(type===key));nav.append(tab);
  }
  const targets=available.filter(t=>type==='all'||RPG.goods[t.id].type===type);
  for(const t of targets){
   const row=button('',()=>previewForge(t,type),'forgeChoice'),copy=make('span');
   copy.append(itemText('strong',gearName(t.id),t.id),make('small',forgeLocation(t)));
   if(RPG.goods[t.id].grade||RPG.goods[t.id].rolledKind)copy.append(make('small',forgeItemStats(t.id).map(([key,v])=>key+' '+v).join(' · '),'forgeRolls'));
   row.append(forgeIcon(t.id),copy,make('b',(RPG.forgeLevel(t.id)+1)+'강 ›'));list.append(row);
  }
  if(!targets.length)list.append(make('p','강화할 수 있는 장비가 없어요. 현재 착용했거나 보관함에 있는 6강 이하 장비를 확인해 주세요.'));
  forgeBanner.append(forgeSlot(),nav,list);
 }
 function previewForge(t,type,confirmLoss=false){
  const {id,slot}=t,level=RPG.forgeLevel(id),target=level+1,rule=RPG.forgeRules[target];
  const {cost,breakChance,stones}=rule,expectedHero=hero().hero;
  const owned=stoneCount(),missing=stones-owned;
  const locked=breakChance&&RPG.tradeLocked(state(),id),short=cost-hero().coins;
  forgePanel(confirmLoss?'장비 파괴 주의':'장비 강화',confirmLoss?'confirm':'preview');
  const item=forgeSlot(id,forgeLocation(t)),info=make('div','','forgeStats');
  const nextId='forge'+target+'_'+RPG.unforge(id);
  for(const [label,value] of [['누적 강화','+'+RPG.forgeItemBonus(id)+'% → +'+RPG.forgeItemBonus(nextId)+'%'],['강화 비용',formatCoins(cost)]]){
   const cell=make('div');cell.append(make('small',label),make('b',value));info.append(cell);
  }
  const stoneCost=make('div','','forgeStoneCost');
  const stoneArt=image('forgeStone');
  if(stoneArt){const icon=make('img');icon.src=stoneArt;icon.alt='';stoneCost.append(icon)}
  stoneCost.dataset.short=String(missing>0);
  stoneCost.append(make('b','강화석 '+stoneLabel(stones)+' 필요'),make('small','보유 '+stoneLabel(owned)));
  info.append(stoneCost);
  forgeBanner.append(item,forgeComparison(id,nextId,slot),info);
  const check=make('input');
  if(confirmLoss){
   const warning=make('p','7강에 도전하면 선택한 장비가 영구 파괴될 수 있어요. 파괴된 장비는 복구할 수 없어요.','forgeWarning');
   warning.setAttribute('role','alert');
   const label=make('label','','forgeAccept');
   check.type='checkbox';label.append(check,make('span','장비 파괴 위험과 코인·강화석 소모를 확인했어요.'));
   forgeBanner.append(warning,label);
  }else forgeBanner.append(make('small','실패해도 코인과 강화석을 소모해요.'+(breakChance?'':' 장비와 강화 단계는 유지돼요.')));
  const actions=make('div','','pair');
  const back=button(confirmLoss?'취소':'장비 변경',()=>confirmLoss?previewForge(t,type):chooseForge(type));
  const submit=button(confirmLoss?'7강 도전 확정':target+'강 도전',()=>{
   if(busy||!forgeBanner.open||submit.disabled)return;
   if(hero()?.hero!==expectedHero||hero().coins<cost||stoneCount()<stones||!RPG.forgeTargets(state()).some(it=>it.id===id&&it.slot===slot)||
      (breakChance&&RPG.tradeLocked(state(),id))){
    forgeBanner.close();status.textContent='장비와 보유 코인, 강화석을 확인하고 다시 선택해 주세요.';render();return;
   }
   if(breakChance&&!confirmLoss)return previewForge(t,type,true);
   if(breakChance&&!check.checked)return;
   return submitShop('rpg',{op:'forge',id,slot,...(breakChance?{acceptLoss:true}:{})});
  },confirmLoss?'forgeDanger':'shopBuy');
  const sync=()=>{submit.disabled=!!locked||short>0||missing>0||(confirmLoss&&!check.checked)};
  check.onchange=sync;sync();
  if(locked)submit.textContent='잠금 해제 필요';
  else if(missing>0)submit.textContent='강화석 '+stoneLabel(missing)+' 부족';
  else if(short>0)submit.textContent=formatCoins(short)+' 부족';
  actions.append(back,submit);forgeBanner.append(actions);
 }
 function forgeGlow(id,animate){
  forgePanel(animate?'강화 중':'결과 확인 중','glow');
  const note=make('p','장비에 힘을 불어넣고 있어요.');
  note.setAttribute('role','status');
  forgeBanner.append(forgeSlot(id),note);
  const wait=()=>{note.textContent='강화 결과를 확인하고 있어요.'};
  if(!animate){wait();return}
  forgeBanner.append(make('div','','forgeTimer'));
  forgeSound('hammer');
  return new Promise(resolve=>setTimeout(()=>{wait();resolve()},3000));
 }
 function showForgeResult({outcome,id,newId,level,targetLevel,cost,stones},slot){
  const success=outcome==='success';
  const title=success?targetLevel+'강 성공!':newId?'강화 실패':'장비 파괴';
  forgePanel(title,outcome);
  const detail=success?(level===7?'최고 단계 달성 · ':'')+'누적 능력치 +'+RPG.forgeItemBonus(newId)+'%':
   newId?'장비와 '+level+'강 단계가 유지됐어요.':'7강 도전으로 선택한 장비 1개가 파괴됐어요.';
  const spent=formatCoins(cost)+' · 강화석 '+stoneLabel(stones??RPG.forgeRules[targetLevel].stones)+' 사용';
  status.textContent=title+' · '+spent;
  const result=make('div','','forgeResult');result.setAttribute('role','status');
  result.append(make('strong',detail),make('p',spent),make('small','잔액 '+formatCoins(hero().coins)+' · 강화석 '+stoneLabel(stoneCount())+' 남음'));
  forgeBanner.append(forgeSlot(newId||id),result);
  if(newId)forgeBanner.append(forgeComparison(id,newId,slot,true));
  const actions=make('div','','pair');
  actions.append(button('장비 목록',()=>chooseForge()));
  // The transferred unit is appended after any existing damaged copies.
  const nextSlot=success&&slot.startsWith('wear:')?'wear:'+((hero().wornStock?.[newId]?.length||0)-1)+':'+slot.split(':')[2]:slot;
  const next=newId&&level<7&&RPG.forgeTargets(state()).find(t=>t.id===newId&&t.slot===nextSlot);
  actions.append(next?button(success?'다음 강화 보기':'다시 도전',()=>previewForge(next,'all'),'shopBuy'):
   button('확인',()=>forgeBanner.close(),'shopBuy'));
  forgeBanner.append(actions);
  forgeSound(success&&level===7&&targetLevel===7?'success7':outcome);
 }
 function renderExpansion(){
  if(!hero()){controls.append(make('p','먼저 캐릭터를 선택해 주세요.'));return}
  if(view==='market'&&local){controls.append(make('p','거래게시판은 회원 계정으로 접속하시면 이용할 수 있습니다.'));return}
  if(readPending()){
   controls.append(button('이전 요청 결과 확인',()=>submitShop(null),'gold'));return;
  }
  if(view==='donga'){
   tabs([['repair','장비 수리'],['assemble','부품 조립'],['clothes','의류 구매'],['metal','금속 물고기 매입']],workTab,id=>{workTab=id});
   renderWorkshop();return;
  }
  tabs([['sale','판매'],['request','구매 요청'],['auction','경매']],marketSide,side=>{
   if(side!==marketSide||marketTab==='post')changeBoard(side,marketCategory);
  });
  if(onAuction()){renderAuction();return}
  tabs(marketCategories,marketCategory,category=>{
   if(category!==marketCategory)changeBoard(marketSide,category,marketTab);
  });
  if(marketTab==='post'){
   controls.append(button('← 목록으로',()=>{changeBoard(marketSide,marketCategory);render()},'marketReturn'));
   if(marketSide==='request')renderRequestForm();else renderListingForm();
  }else renderBoard();
 }
 function renderWorkshop(){
  const c=hero();
  if(workTab==='repair'){
   controls.append(make('p','로드와 릴은 각각 내구도 50 미만부터 1이 줄 때마다 성능이 1%p씩 감소합니다. 내구도가 0이면 수리하거나 교체해야 다시 낚시할 수 있습니다.'));
   controls.append(make('p','기본 장비는 무료입니다. 로드와 릴은 내구도 0에서 100까지 수리할 때 장비 기준가의 '+RPG.repairPercent+'%를 받습니다. 일부 손상은 손상률에 따라 계산합니다.'));
   controls.append(make('p','1~6강은 단계당 4%, 7강은 총 50%가 추가됩니다. 연구소 강화 시 수리비가 20% 더 오릅니다. 1코인 미만은 올림합니다.'));
   const rows=RPG.repairRows(state());
   if(!rows.length)controls.append(make('p','수리가 필요한 장비가 없습니다.'));
   for(const row of rows){
    const holder=RPG.heroes[row.hero]?.[0]||'보관함';
    const extra=row.cost-RPG.repairCost(RPG.baseId(row.id),row.durability);
    const price=RPG.goods[row.id]?.price;
    const detail=holder+' · 내구도 '+RPG.scaledWear(Math.max(0,row.durability))+' / 100'+(price?' · 기준가 '+formatCoins(price):'')+(extra>0?' · 강화 추가비 '+formatCoins(extra)+' 포함':'');
    const b=button((row.cost?formatCoins(row.cost):'무료')+' 수리',()=>submitShop('rpg',{op:'repair',id:row.id,slot:row.slot,repairCost:row.cost},'내구도를 100으로 복구했습니다.'));
    b.disabled=c.coins<row.cost;
    itemRow(row.id,gearName(row.id),detail,b);
   }
  }else if(workTab==='clothes'){
   for(const [id,g] of Object.entries(RPG.goods)){
    if(!['hat','shirt','pants','boots'].includes(g.type)||!RPG.soldInShop(g))continue;
    const owned=c.bag[id]>0;
    const buy=button(owned?'보유 중':'6,000코인 구매',()=>submitShop('rpg',{op:'buy',id},g.name+' 구매를 완료했습니다.',['구매',g.name,1,g.price,'개',g.effect,image(id)]),'shopBuy');
    buy.disabled=owned||c.coins<g.price;
    itemRow(id,g.name,g.effect,buy);
   }
  }else if(workTab==='assemble'){
   const needed=Object.entries(RPG.kingdomRecipe),reelRanges=RPG.epicEquipment.knight.ranges;
   const forge=button('왕국기사의릴 조립 · '+formatCoins(RPG.knightForgeCost),()=>submitShop('rpg',{op:'forgeKnight'},'왕국기사의릴 조립 완료'));
   forge.disabled=c.coins<RPG.knightForgeCost||needed.some(([id,qty])=>(c.bag[id]||0)<qty);
   itemRow('knight','왕국기사의릴 · 에픽 스피닝 · 착용 Lv.45',needed.map(([id,qty])=>gearName(id)+' '+(c.bag[id]||0)+'/'+qty).join(' · ')+' · 보물 발견 +'+reelRanges[3].join('~')+'% · 보스 등장 +'+reelRanges[4].join('~')+'% · 조립 성공률 100% · 다섯 옵션 개별 추첨 · 종합 점수 S 80점 이상 / A 60점 이상 / B 40점 이상 / C 40점 미만',forge,null,'rpg/kingdom/knightReel.webp');
   const rodParts=Object.entries(RPG.rodRecipe);
   const forgeRod=button('왕국기사의 로드 조립 · '+formatCoins(RPG.rodForgeCost),()=>submitShop('rpg',{op:'forgeRoyalRod'},'왕국기사의 로드 조립 완료',['조립','왕국기사의 로드',1,RPG.rodForgeCost,'개','재료를 소모합니다.','rpg/gate/royalRod.webp',1,'royalrod']));
   forgeRod.disabled=c.coins<RPG.rodForgeCost||rodParts.some(([id,qty])=>(c.bag[id]||0)<qty);
   itemRow('royalrod','왕국기사의 로드 · 에픽 스피닝 · 착용 Lv.65',rodParts.map(([id,qty])=>gearName(id)+' '+(c.bag[id]||0)+'/'+qty).join(' · ')+' · '+RPG.epicEquipment.royalrod.options+' · S 80점 이상',forgeRod,null,'rpg/gate/royalRod.webp');
   controls.append(make('p','로봇섬에서 장비별로 부품 3종을 모아 조립하세요. Lv.55부터 보관함에서 '+gearName('electricRod')+'와 '+gearName('electricReel')+'을 전동 세트로 결합해 장착할 수 있습니다. 단독으로는 착용할 수 없습니다.'));
   for(const [id,parts] of Object.entries(RPG.recipes)){
    const b=button('2,000코인 조립',()=>submitShop('rpg',{op:'assemble',id},gearName(id)+' 조립을 완료했습니다.'));
    b.disabled=parts.some(part=>!(c.bag[part]>0))||c.coins<2000;
    itemRow(id,gearName(id),(id==='electricReel'?RPG.goods[id].effect+' · ':'기본 로드 버티기 한도 '+RPG.rodLimit({rod:id,reel:'electricReel',slots:[]}).toLocaleString()+' · ')+parts.map(part=>gearName(part)+' '+(c.bag[part]||0)+'/1').join(' · '),b);
   }
  }else{
   controls.append(make('p','로봇섬의 금속 물고기를 일반 판매가보다 10% 높게 매입합니다.'));
   const fish=(c.fish||[]).map((catchItem,index)=>({catchItem,index,price:RPG.metalPrice(catchItem)})).filter(row=>row.price>0);
   const total=fish.reduce((sum,row)=>sum+row.price,0);
   const sellAll=button('일괄판매 · '+fish.length+'마리 · '+formatCoins(total),()=>submitShop('rpg',{op:'sellMetalAll'},'금속 물고기를 모두 판매했습니다.',['일괄 판매','금속 물고기',fish.length,total,'마리']),'gold');
   sellAll.disabled=!fish.length;
   controls.append(sellAll);
   if(!fish.length){controls.append(make('p','보관 중인 금속 물고기가 없습니다.'));return}
   for(const {catchItem,index,price} of fish){
    const label=RPG.rushGrade(catchItem,' · ')+fishDisplayName(catchItem.name);
    const b=button(formatCoins(price)+' 판매',()=>submitShop('rpg',{op:'sellMetal',id:catchItem.name,slot:index},'금속 물고기를 판매했습니다.',['판매',label,1,price,'마리','',fishImage(catchItem)]));
    itemRow(null,label,catchItem.cm+'cm · '+catchItem.kg+'kg',b);
   }
  }
 }
 // Only the server opens a round, chooses the stock key and sets prices.
 // The visible clock counts down from the server's time, not the phone's clock.
 let auction=null,auctionTimer,auctionRefreshAt=0,auctionRequest=null,auctionDraft='';
 const onAuction=()=>dialog.open&&view==='market'&&marketSide==='auction';
 const auctionSeconds=()=>auction?Math.max(0,Math.ceil((auction.deadline-Date.now())/1000)):0;
 function stopAuction(){
  clearInterval(auctionTimer);
  auction=null;auctionRequest=null;auctionDraft='';
 }
 function saveAuction(data){
  if(!Number.isFinite(data.endsAt)||!Number.isFinite(data.serverNow)||!Array.isArray(data.listings))
   throw Error('경매 정보를 받지 못했습니다. 새로고침해 주세요.');
  if(data.listings[0]?.id!==listings[0]?.id||data.listings[0]?.mine)auctionDraft='';
  marketSide='auction';marketTab='browse';savePage(data,0);
  auction={history:data.history||[],endsAt:data.endsAt,deadline:Date.now()+data.endsAt-data.serverNow,coins:hero()?.coins};
  auctionRefreshAt=Date.now()+Math.min(30,Math.max(5,auctionSeconds()-30))*1000;
  clearInterval(auctionTimer);
  auctionTimer=setInterval(tickAuction,1000);
 }
 function tickAuction(){
  if(!onAuction()||document.hidden||busy||readPending())return;
  const seconds=auctionSeconds(),clock=controls.querySelector('.auctionTime');
  if(clock){
   const pad=n=>String(n).padStart(2,'0');
   clock.textContent=seconds?[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':'):'마감';
   clock.dataset.urgent=String(seconds<=60);
  }
  if(!seconds){
   for(const control of controls.querySelectorAll('.auctionBidControl'))control.disabled=true;
  }
  if(auctionRequest||document.getElementById('tradeConfirm').open)return;
  if(seconds&&(document.activeElement?.classList.contains('auctionAmount')||document.querySelector('.bdPad[open]')))return;
  if(Date.now()>=auctionRefreshAt||(!seconds&&!auction?.expired)){
   if(auction)auction.expired=!seconds;
   loadAuction(true);
  }
 }
 async function loadAuction(quiet=false){
  if(!onAuction()||auctionRequest||busy||readPending())return;
  const ticket=++boardRequest;
  auctionRequest={ticket};
  const reload=controls.querySelector('.auctionRefresh');
  if(reload)reload.disabled=true;
  if(!quiet)status.textContent='경매 정보를 불러오고 있습니다.';
  try{
   auctionRequest.promise=api('market',{op:'auctionList'});
   const data=await auctionRequest.promise;
   if(ticket!==boardRequest||!onAuction())return;
   const before=listings[0],after=data.listings?.[0];
   const changed=!auction||before?.id!==after?.id||before?.price!==after?.price||
    before?.mine!==after?.mine||auction.coins!==hero()?.coins||auction.endsAt!==data.endsAt;
   saveAuction(data);status.textContent='';
   if(!quiet||changed){
    // Keep the live deadline. For the same lot commit the keypad draft
    // before rebuilding the bid form with the latest minimum.
    const pad=document.querySelector('.bdPad');
    if(pad&&before?.id===after?.id&&!after?.mine&&auctionSeconds()){
     pad.addEventListener('close',()=>{
      if(ticket===boardRequest&&onAuction())render();
     },{once:true});
    }else render();
   }
  }catch(e){
   if(ticket!==boardRequest||!onAuction())return;
   status.textContent=e.message;auctionRefreshAt=Date.now()+10000;
   if(!auction)render();
  }finally{
   if(ticket===auctionRequest?.ticket){
    auctionRequest=null;
    const current=controls.querySelector('.auctionRefresh');
    if(current)current.disabled=false;
   }
  }
 }
 function renderAuction(){
  const header=make('div','','auctionHead'),time=make('strong','','auctionTime');
  const reload=button('새로고침',()=>loadAuction(),'auctionRefresh');
  reload.disabled=!!auctionRequest;
  const closeTime=ms=>new Date(ms).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  header.append(make('b',auction?closeTime(auction.endsAt)+' 마감':'보물 경매'),time,reload);
  controls.append(header);
  if(!auction)return;
  const row=listings[0];
  if(row)renderAuctionLot(row);
  else controls.append(make('p','다음 경매 물품을 준비하고 있습니다.','marketEmpty'));
  controls.append(make('p','3시간마다 보물 1개가 나옵니다. 다음 입찰은 시작가의 10% 이상 올려야 합니다. 더 높은 입찰이 들어오면 즉시 전액 환급되며, 낙찰품은 보관함에 자동 지급됩니다.','marketNote'));
  const history=make('details','','auctionHistory');
  history.append(make('summary','내 입찰 내역 · 최근 '+auction.history.length+'건'));
  if(!auction.history.length)history.append(make('p','마감된 입찰 내역이 없습니다.','marketHint'));
  for(const past of auction.history){
   const entry=make('div'),date=new Date(past.endedAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'});
   const result=make('b',past.won?'낙찰 · 지급 완료':'입찰금 환급');
   result.dataset.won=String(past.won);
   const recap=make('small');
   recap.append(make('span',date+' '+closeTime(past.endedAt)),make('span','낙찰가 '+formatCoins(past.price)));
   if(!past.won)recap.append(make('span','내 입찰 '+formatCoins(past.myBid)));
   entry.append(itemText('strong',gearName(past.item),past.item),result,recap);
   history.append(entry);
  }
  controls.append(history);
  tickAuction();
 }
 function renderAuctionLot(row){
  const g=RPG.goods[row.item],lot=make('article','','auctionLot'),art=image(row.item);
  const name=gearName(row.item),effect=gearEffect(row.item),info=make('div','','auctionItem'),copy=make('div');
  if(art){
   const img=make('img');img.src=art;img.alt='';
   if(g.type==='rod'){const frame=make('span','','auctionRod');frame.append(img);info.append(frame)}
   else info.append(img);
  }
  const meta=[marketType(g),fullWear(g)?'내구도 100':''].filter(Boolean).join(' · ');
  copy.append(itemText('strong',name,row.item),make('small',meta));
  info.append(copy);lot.append(info);
  lot.append(itemText('p',effect.replace(/^에픽 (장신구 · )?/,''),row.item,false));
  if(row.epic||row.quality!=null){
   const valuation=['상점 판매가 '+formatCoins(row.basePrice),row.epic?'에픽 +100%':'',row.quality!=null?'옵션 '+row.quality+'점':''];
   lot.append(make('small',valuation.filter(Boolean).join(' · '),'auctionValue'));
  }
  const prices=make('div','','auctionPrices');
  for(const [label,amount] of [['시작가',row.startPrice],['현재 최고가',row.price]]){
   const cell=make('div');cell.append(make('small',label),make('strong',amount?formatCoins(amount):'입찰 대기'));prices.append(cell);
  }
  const lead=row.mine?'내가 최고 입찰자입니다':row.leader?'최고 입찰자 · '+row.leader:'첫 입찰은 시작가부터 가능합니다.';
  const leader=make('p','','auctionLeader');leader.dataset.mine=String(row.mine);
  leader.append(make('span',lead),make('b','입찰 '+row.bids+'회'));
  lot.append(prices,leader);controls.append(lot);
  if(row.mine)return;
  if(row.myBid)controls.append(make('p','더 높은 입찰이 들어와 '+formatCoins(row.myBid)+'을 돌려받았습니다.','marketHint'));
  const max=Math.min(Number.MAX_SAFE_INTEGER,hero().coins);
  if(!Number.isSafeInteger(row.minimum)||row.minimum<1){controls.append(make('p','최고 입찰 한도에 도달했습니다.','marketHint'));return}
  const form=make('div','','auctionBid'),input=make('input','','auctionAmount auctionBidControl');
  input.type='number';input.inputMode='numeric';input.min=String(row.minimum);input.max=String(max);input.step='1';
  input.value=auctionDraft||String(row.minimum);input.setAttribute('aria-label','입찰 금액(코인)');
  const reset=button('최소가',()=>setPrice(row.minimum),'auctionBidControl');
  const raise=button('+'+row.step.toLocaleString('ko-KR'),()=>setPrice(input.valueAsNumber+row.step),'auctionBidControl');
  const bid=button('입찰하기',()=>{
   const price=input.valueAsNumber;
   if(!valid()||!auctionSeconds()||!onAuction())return;
   const note=['입찰금은 바로 차감됩니다. 더 높은 입찰이 들어오면 즉시 전액 환급됩니다.',meta+' · '+effect];
   return submitShop('market',{op:'auctionBid',listing:row.id,price},'입찰을 완료했습니다.',
    ['입찰하기',name,1,price,'개',note,art,1,row.item]);
  },'shopBuy auctionBidControl');
  const hint=make('small','','auctionHint');
  const valid=()=>Number.isSafeInteger(input.valueAsNumber)&&input.valueAsNumber>=row.minimum&&input.valueAsNumber<=max;
  function setPrice(value){input.value=String(value);input.oninput()}
  function sync(){
   const value=input.valueAsNumber;
   const error=max<row.minimum||value>max?'코인 부족':!valid()?'금액 확인':'';
   input.disabled=max<row.minimum;
   reset.disabled=value===row.minimum||input.disabled;
   raise.disabled=!valid()||value+row.step>max;
   bid.disabled=!valid()||!auctionSeconds();
   hint.textContent='최소 입찰가 '+formatCoins(row.minimum)+' · '+(error||'입찰 후 '+formatCoins(hero().coins-value));
   hint.dataset.error=String(!!error);
  }
  input.oninput=()=>{auctionDraft=input.value;sync()};sync();
  form.append(hint,input,reset,raise,bid);controls.append(form);
 }
 function renderBoard(){
  const requested=marketSide==='request',actions=make('div','','marketActions');
  actions.append(button(requested?'구매 요청 등록':'판매 등록',()=>{
   changeBoard(marketSide,marketCategory,'post');render();
  },requested?'shopBuy':'gold'),button('새로고침',()=>loadBoard(0)));
  controls.append(actions);
  if(marketLoaded&&!listings.length)controls.append(make('p',requested?'등록된 구매 요청이 없습니다.':'현재 구매할 수 있는 매물이 없습니다.','marketEmpty'));
  if(requested){
   const catalog=new Map(RPG.requestCatalog().map(g=>[g.id,g]));
   for(const row of listings)renderRequestRow(row,catalog.get(row.item));
   if(hasMore)controls.append(button('구매 요청 더 보기',()=>loadBoard(listings.length)));
   return;
  }
  for(const row of listings){
   const item=RPG.goods[row.item];
   const requirement=item?.level&&['rod','reel','acc','jig','hat','shirt','pants','boots'].includes(item.type)?'착용 Lv.'+item.level:'';
   const description=[requirement,gearEffect(row.item)].filter(Boolean).join(' · ')||'등록된 설명이 없습니다.';
   const action=row.mine?'cancel':'buy',b=button(row.mine?'등록 취소':'구매하기',
    ()=>submitShop('market',{op:action,listing:row.id},row.mine?'판매 등록을 취소했습니다.':'구매를 완료했습니다.',row.mine?null:['구매',gearName(row.item),row.qty,row.price,'개',item?.reflectGuard||item?.rolledKind||item?.spellstone?['',description]:'',image(row.item),1,row.item]),row.mine?'':'shopBuy');
   b.disabled=!row.mine&&hero().coins<row.price;
   const info=[row.seller+' 판매',row.target?'지정 · '+row.target:'공개','총 '+formatCoins(row.price)];
   if(!row.mine&&hero().coins<row.price)info.push('코인 부족');
   if(item?.spellstone)info.push('착용 Lv.'+item.level+' · 옵션 '+item.options.length+'개');
   if(['rod','reel'].includes(item?.type)){
    if(item.type==='reel')info.push('회수량 '+item.value+'cm/회전');
    if(item.reflectGuard)info.push('카운터 무효 확률 '+Math.round(item.reflectGuard*100)+'%');
    const damaged=Array.isArray(row.durability)?row.durability:[];
    const full=row.qty-damaged.length;
    info.push('내구도 '+[...(full?['100 × '+full]:[]),...damaged.map(hp=>RPG.scaledWear(hp))].join(', '));
   }
   itemRow(row.item,gearName(row.item)+' × '+row.qty,info.join(' · '),b,description);
  }
  if(hasMore)controls.append(button('다음 매물 보기',()=>loadBoard(listings.length)));
 }
 const fullWear=g=>g?.type==='rod'||g?.type==='reel';
 const marketType=g=>[marketTypes[g.type],g.level&&g.type!=='part'&&g.type!=='scrap'?'착용 Lv.'+g.level:''].filter(Boolean).join(' · ');
 function requestDetails(g){
  if(!g)return '물품 정보를 확인할 수 없습니다.';
  const kind=g.id.startsWith('want_')&&RPG.goods[g.artId]?.art;
  const guard=RPG.castleGuardRanges[kind]?'카운터 무효 확률 '+RPG.castleGuardRanges[kind].join('~')+'% · 세부 확률 지정 불가':'';
  return [marketType(g),g.description||gearEffect(g.id),guard,fullWear(g)?'내구도 100인 장비만 거래 가능':''].filter(Boolean).join(' · ');
 }
 function renderRequestRow(row,g){
  const name=g?.name||gearName(row.item),art=g?image(g.artId||g.id):'';
  const info=[row.buyer+' 구매 희망','총 '+formatCoins(row.price)];
  if(fullWear(g))info.push('내구도 100');
  let action,variants;
  if(row.mine){
   info.push('내 요청 · 금액 보관 중');
   action=button('요청 취소',()=>submitShop('market',{op:'withdraw',listing:row.id},
    '구매 요청을 취소하고 '+formatCoins(row.price)+'을 돌려받았습니다.',
    ['요청 취소',name,row.qty,row.price,'개','보관 중인 금액을 전액 돌려받습니다.',art,1,row.item]));
  }else{
   const stock=g?RPG.requestStock(state(),row.item).filter(s=>s.qty>=row.qty):[];
   const choose=stock.length>1;
   let chosen=choose?null:stock[0];
   if(!stock.length)info.push(fullWear(g)?'미장착·내구도 100 수량 부족':'판매 가능 수량 부족');
   action=button('판매하기',()=>{
    if(!chosen)return;
    const note=[['구매자 '+row.buyer,fullWear(g)?'내구도 100':''].filter(Boolean).join(' · '),gearEffect(chosen.id)];
    submitShop('market',{op:'fulfill',listing:row.id,item:chosen.id},'판매를 완료했습니다. '+formatCoins(row.price)+'을 받았습니다.',
     ['판매',gearName(chosen.id),row.qty,row.price,'개',note,image(chosen.id),1,chosen.id]);
   },'gold');
   action.disabled=!chosen;
   if(choose){
    variants=make('label','판매할 장비 선택','tradeField marketVariant');
    const select=make('select'),desc=make('small');select.dataset.items='';
    select.add(new Option('옵션을 선택해 주세요',''));
    stock.forEach((s,i)=>select.add(new Option((i+1)+'. '+gearName(s.id)+' · '+s.qty+'개 · '+gearEffect(s.id),s.id)));
    select.onchange=()=>{
     chosen=stock.find(s=>s.id===select.value);action.disabled=!chosen;
     setEpicItemText(desc,chosen?gearEffect(chosen.id):'',chosen?.id);
    };
    variants.append(select,desc);
   }
  }
  itemRow(row.item,name+' × '+row.qty,info.join(' · '),action,requestDetails(g),art);
  if(variants)controls.append(variants);
 }
 function renderRequestForm(){
  const catalog=RPG.requestCatalog().filter(g=>matchesCategory(g.id));
  const search=make('input');search.type='search';search.placeholder='물품 이름을 입력해 주세요';search.autocomplete='off';search.maxLength=100;
  field('구매할 물품 검색',search);
  const hint=make('small','','marketHint'),results=make('div','','marketResults'),preview=make('div','','marketPreview');
  hint.setAttribute('role','status');controls.append(hint,results,preview);
  const qty=numberField('구매 희망 수량');qty.value='1';
  const price=numberField('구매 희망 금액 (전체 수량 · 코인)');price.max=String(hero().coins);
  const quote=make('small','','marketHint');quote.setAttribute('role','status');
  const note='등록 시 희망 금액 전액을 보관합니다. 판매자가 전체 수량을 판매하면 자동 거래되며, 거래 전 취소하면 전액 돌려받습니다.';
  controls.append(quote,make('p',note,'marketNote'));
  let chosen=null;
  const submit=button('구매 요청 등록',()=>{
   if(!chosen||submit.disabled)return;
   submitShop('market',{op:'request',item:chosen.id,qty:Number(qty.value),price:Number(price.value)},
    '구매 요청을 등록했습니다.',['구매 요청 등록',chosen.name,Number(qty.value),Number(price.value),'개',
     [fullWear(chosen)?'내구도 100인 장비만 구매합니다.':'',RPG.goods[chosen.artId]?.rolledKind?'미강화 장비만 구매하며 세부 옵션은 판매자가 보유한 장비에 따라 달라집니다.':chosen.id.startsWith('want_')?'해당 등급 내 세부 옵션은 지정되지 않습니다.':'',note].filter(Boolean).join(' '),image(chosen.artId||chosen.id),1,chosen.id]);
  },'shopBuy');
  controls.append(submit);
  function sync(){
   const n=Number(qty.value),total=Number(price.value);
   const validQty=Number.isSafeInteger(n)&&n>0,validPrice=Number.isSafeInteger(total)&&total>0;
   const short=total>hero().coins;
   submit.disabled=!chosen||!validQty||!validPrice||short;
   quote.textContent=!validQty?'수량을 1개 이상 정수로 입력해 주세요.':!price.value?'전체 수량에 지불할 총액을 입력해 주세요.':
    !validPrice?'희망 금액은 1코인 이상 정수로 입력해 주세요.':short?'보유 코인이 부족합니다.':
    n+'개 · 총 '+formatCoins(total)+' · 등록 후 잔액 '+formatCoins(hero().coins-total);
  }
  const normalize=s=>s.toLowerCase().replace(/[\s·()[\]_-]/g,'').replace(/낚시대/g,'낚싯대');
  const alias={rod:'로드 낚싯대',reel:'릴',hat:'모자 의류',shirt:'상의 티셔츠 의류',pants:'하의 반바지 의류',boots:'신발 부츠 의류',acc:'장신구',part:'재료 부품',scrap:'재료'};
  function searchItems(){
   chosen=null;preview.replaceChildren();preview.hidden=true;results.hidden=false;results.replaceChildren();
   const words=search.value.trim().split(/\s+/).map(normalize);
   const matches=catalog.filter(g=>{
    const tag=normalize([g.name,alias[g.type]||marketTypes[g.type]||g.type,g.id.startsWith('want_')?'에픽':''].join(' '));
    // A percentage is an exact roll. Looking for 5% must not also show 15%.
    return words.every(word=>/^\d+%$/.test(word)?tag.match(/\d+%/g)?.includes(word):tag.includes(word));
   });
   hint.textContent=matches.length?matches.length+'종 · 구매할 물품을 선택해 주세요.':'검색 결과가 없습니다. 다른 이름이나 분류를 선택해 주세요.';
   for(const g of matches){
    const option=button('',()=>{
     chosen=g;search.value=g.name;results.hidden=true;hint.textContent='다른 물품을 찾으려면 검색어를 바꿔 주세요.';
     const src=image(g.artId||g.id);preview.replaceChildren();
     if(src){const img=make('img');img.src=src;img.alt='';preview.append(img)}
     const detail=requestDetails(g);
     preview.append(itemText('strong',g.name,g.id,!detail.includes('에픽')),itemText('small',detail,g.id,false));
     preview.hidden=false;sync();
    });
    option.append(itemText('span',g.name,g.id),make('small',marketType(g)));results.append(option);
   }
   results.scrollTop=0;sync();
  }
  search.oninput=searchItems;qty.oninput=sync;price.oninput=sync;searchItems();
 }
 function renderListingForm(){
  const c=hero(),stock=Object.entries(c.bag||{}).filter(([id])=>!RPG.tradeLocked(state(),id)&&RPG.marketCategory(id)&&Object.hasOwn(RPG.goods,id)&&matchesCategory(id))
   .map(([id,qty])=>[id,qty-RPG.wearers(state(),id).length]).filter(([,qty])=>qty>0);
  if(!stock.length){controls.append(make('p','이 분류에 판매 가능한 미장착 물품이 없습니다. 잠금을 해제하려면 보관함의 거래 잠금을 확인해 주세요.'));return}
  const item=make('select'),audience=make('select'),target=make('input');
  const groups=new Map();
  for(const [id,available] of stock){
   const name=gearName(id);
   if(!groups.has(name))groups.set(name,[]);
   groups.get(name).push({id,available,stats:gearEffect(id).split(' · ')});
  }
  for(const [name,variants] of groups){
   const differing=variants[0].stats.findIndex((stat,index)=>variants.some(v=>v.stats[index]!==stat));
   variants.forEach(({id,available,stats},index)=>{
    const label=[name];
    if(RPG.goods[id].spellstone)label.push('Lv.'+RPG.goods[id].level);
    if(variants.length>1)label.push('옵션 '+(index+1),stats[differing]);
    label.push(available+'개');
    item.add(new Option(label.filter(Boolean).join(' · '),id));
   });
  }
  item.dataset.items='';field('판매할 아이템',item);
  const preview=make('div','','marketPreview');
  preview.setAttribute('aria-live','polite');controls.append(preview);
  const qty=numberField('판매 수량');qty.value='1';
  const price=numberField('전체 수량의 판매가 (코인)');
  const quote=make('small','','marketHint');quote.setAttribute('role','status');controls.append(quote);
  for(const [id,name] of [['public','공개 판매'],['named','지정 판매']])audience.add(new Option(name,id));
  field('구매 대상',audience);target.type='text';target.autocomplete='off';
  target.placeholder='닉네임 일부 입력';target.maxLength=200;
  const targetLabel=field('구매자 닉네임 검색',target);
  const matches=make('div','','marketMatches'),hint=make('p');
  hint.setAttribute('role','status');controls.append(hint,matches);
  let timer,sequence=0;
  function search(){
   const ticket=++sequence,term=target.value.trim();
   clearTimeout(timer);matches.replaceChildren();hint.textContent='';
   sync();
   if(audience.value!=='named'||!term)return;
   const current=()=>ticket===sequence&&target.isConnected&&dialog.open;
   timer=setTimeout(async()=>{
    if(!current())return;
    hint.textContent='검색 중…';
    try{
     const {buyers}=await api('market',{op:'searchBuyers',term});
     if(!current())return;
     hint.textContent=buyers.length?'구매자를 선택해 주세요.':'일치하는 회원이 없습니다.';
     for(const name of buyers)matches.append(button(name,()=>{
      target.value=name;matches.replaceChildren();hint.textContent='지정 구매자 · '+name;sync();
     }));
    }catch(e){if(current())hint.textContent=e.message}
   },250);
  }
  const details=id=>[RPG.goods[id].spellstone?'주문석':marketType(RPG.goods[id]),gearEffect(id)].filter(Boolean).join(' · ');
  const b=button('판매 등록',()=>{
   const id=item.value,n=Number(qty.value),total=Number(price.value);
   const buyer=audience.value==='named'?target.value.trim():'';
   const note=[buyer?'지정 구매자 '+buyer:'공개 판매',details(id)];
   return submitShop('market',{op:'post',item:id,qty:n,price:total,target:buyer},'판매 등록을 완료했습니다.',
    ['판매 등록',gearName(id),n,total,'개',note,image(id),1,id]);
  },'gold');
  function sync(){
   const max=stock.find(([id])=>id===item.value)[1],n=Number(qty.value),coins=Number(price.value);
   qty.max=String(max);targetLabel.hidden=audience.value==='public';hint.hidden=matches.hidden=targetLabel.hidden;
   const validQty=Number.isSafeInteger(n)&&n>=1&&n<=max,validPrice=Number.isSafeInteger(coins)&&coins>=1;
   b.disabled=!validQty||!validPrice||(!targetLabel.hidden&&!target.value.trim());
   quote.textContent=!validQty?'판매 수량은 1~'+max+'개 사이로 입력해 주세요.':!price.value?'판매 가능 '+max+'개 · 전체 수량의 총액을 입력해 주세요.':
    !validPrice?'판매가는 1코인 이상의 정수로 입력해 주세요.':n+'개 · 등록 총액 '+formatCoins(coins);
  }
  function selectItem(){
   const id=item.value,src=image(id);
   preview.replaceChildren();
   if(src){const img=make('img','',RPG.goods[id]?.forgeLevel===7?'forgeAura':'');img.src=src;img.alt='';preview.append(img)}
   const detail=details(id);
   preview.append(itemText('strong',gearName(id),id,!detail.includes('에픽')),itemText('small',detail,id,false));
   qty.value='1';sync();
  }
  item.onchange=selectItem;audience.onchange=search;target.oninput=search;qty.oninput=sync;price.oninput=sync;
  selectItem();controls.append(b);
 }
 for(const el of document.querySelectorAll('[data-port-open]'))el.onclick=()=>open(el.dataset.portOpen);
}
