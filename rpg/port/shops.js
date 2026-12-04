function setupPort({api,hero,member,refresh,mealCount}){
 const dialog=document.getElementById('portShop'),controls=document.getElementById('portControls');
 const token=dialog.querySelector('.portToken');
 const picture=dialog.querySelector('img'),status=dialog.querySelector('.portStatus'),board=dialog.querySelector('.portNews');
 const names={alley:'으슥한 골목길',casino:'777',restaurant:'해달비',dice:'777 주사위 홀짝',lottery:'777 즉석복권'};
 let view='',busy=false,remainingTickets=10,odd='odd',count=1,bet=100,newsTimer;
 let lotteryCount=null,lotteryDay='';
 let diceCount=null,diceDay='';
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
 let results=[],ranks=[],card=0;
 function make(tag,text,cls){const el=document.createElement(tag);el.textContent=text||'';if(cls)el.className=cls;return el}
 function button(label,fn,cls){const el=make('button',label,cls);el.type='button';el.onclick=fn;return el}
 function key(){return 'baba-port-pending:'+member()}
 function cardsKey(){return 'baba-scratch:'+member()+':'+hero()?.hero}
 function saveCards(){sessionStorage.setItem(cardsKey(),JSON.stringify({results,ranks,card}))}
 function back(){if(busy)return;if(view==='dice'||view==='lottery')open('casino');else dialog.close()}
 const home=dialog.querySelector('[data-port-home]');
 home.onclick=()=>{if(!busy)dialog.close()};
 dialog.querySelector('[data-back]').onclick=back;
 dialog.addEventListener('cancel',e=>{e.preventDefault();back()});
 dialog.addEventListener('close',()=>{clearInterval(newsTimer);view=''});
 async function news(){
  try{const data=await api('portNews');if(view!=='casino')return;
   board.replaceChildren(...(data.news||[]).map(n=>make('div',n.nickname+' · '+(n.game==='dice'?'홀짝':'복권')+' '+Number(n.amount).toLocaleString()+'코인')));
  }catch{if(view==='casino')board.textContent='소식을 불러오지 못했어요.'}
 }
 async function loadLottery(){
  try{const data=await api('lotteryStatus');if(view==='lottery'){lotteryCount=data.lotteryCount;lotteryDay=data.lotteryDay;render()}}
  catch(e){if(view==='lottery')status.textContent=e.message}
 }
 async function open(next){
  if(busy)return;clearInterval(newsTimer);view=next;count=1;status.textContent='';
  if(!dialog.open)dialog.showModal();
  dialog.dataset.view=next;token.textContent=next==='lottery'?'777 즉석복권':'';token.hidden=next!=='lottery';picture.src='rpg/port/'+next+'.webp'+(next==='alley'?'?v=3145':next==='dice'?'?v=3144':'');
  dialog.scrollTop=0;
  dialog.querySelector('h2').textContent=names[next];
  board.hidden=next!=='casino';board.replaceChildren();
  if(next==='casino'){news();newsTimer=setInterval(news,30000)}
  if(next==='lottery'){let saved;try{saved=JSON.parse(sessionStorage.getItem(cardsKey()))}catch{}results=saved?.results||[];ranks=saved?.ranks||[];card=saved?.card||0}
  render();
  if(next==='lottery'){await loadLottery();if(view==='lottery')newsTimer=setInterval(()=>{if(lotteryDay!==today()&&!busy)loadLottery()},30000)}
  if(next==='dice'){try{const data=await api('diceStatus');if(view==='dice'){diceCount=data.diceCount;diceDay=data.diceDay;render()}}catch(e){status.textContent=e.message}}
  if(next==='alley'){try{const data=await api('status');if(view==='alley'){remainingTickets=10-(data.ticketCount||0);render()}}catch(e){status.textContent=e.message}}
 }
 function amount(max,price,op){
  const label=make('label',op==='tickets'?'구매할 출조 횟수':'구매할 복권 수량');
  const select=make('select');for(let i=1;i<=max;i++)select.add(new Option(i+(op==='tickets'?'회':'장'),i));
  select.value=String(count=Math.min(count,max));label.append(select);
  const buy=button('',()=>trade(op,'',count),'gold');
  function sync(){count=Number(select.value);buy.textContent=count*price+'코인 구매';buy.disabled=!count}
  select.onchange=sync;sync();controls.append(label,buy)
 }
 function quantityInput(title,max){
  const label=make('label',title),input=make('input');
  input.type='number';input.inputMode='numeric';input.min='1';input.max=String(max);input.step='1';input.value='1';
  label.append(input);controls.append(label);return input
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
  const top=dialog.scrollTop;
  renderContents();
  dialog.scrollTop=top;
 }
 function renderContents(){
  controls.replaceChildren();dialog.querySelector('[data-balance]').textContent=(hero()?.coins||0).toLocaleString()+' 코인';
  if(view==='casino'){controls.append(button('🎲 주사위 홀짝',()=>open('dice')),button('🎟 즉석복권',()=>open('lottery')))}
  if(view==='alley'){controls.append(make('p','1회 70코인 · 오늘 구매 가능 '+remainingTickets+'회'));amount(remainingTickets,70,'tickets');
   const owned=hero()?.papaPasses||0;
   controls.append(make('p','피싱파파 사용권 매입 · 장당 50코인 · 보유 '+owned+'장'));
   const input=quantityInput('판매할 사용권 수량',owned);
   const sell=button('',()=>trade('sellPass','',Number(input.value)));
   function syncSale(){const n=Number(input.value);sell.disabled=!Number.isSafeInteger(n)||n<1||n>owned;sell.textContent=sell.disabled?'사용권 판매':n+'장 판매 · '+(n*50).toLocaleString()+'코인 받기'}
   input.oninput=syncSale;syncSale();controls.append(sell)
  }
  if(view==='restaurant'){
   const meal=hero()?.meal;if(meal)controls.append(make('p','현재 식사 · '+RPG.meals[meal.id][0]+' · '+meal.left+'회 남음'));
   const queue=hero()?.mealQueue||[];
   if(queue.length){
    const label=make('label','보유한 식사 선택'),select=make('select');
    for(const [id,[name,effect]] of Object.entries(RPG.meals)){
     const stock=queue.filter(item=>item.id===id);
     if(!stock.length||meal?.id===id)continue;
     const qty=stock.reduce((sum,item)=>sum+item.qty,0);
     select.add(new Option(name+' · '+effect+' +20% · '+qty+'개 · '+(stock[0].left??20)+'회 남음',id));
    }
    if(select.options.length){
     label.append(select);controls.append(label,button('선택한 식사 먹기',()=>trade('chooseMeal',select.value,1),'gold'));
    }
   }
   const owned=mealCount(),free=Math.max(0,RPG.mealLimit-owned);
   controls.append(make('p','계정 전체 식사 '+owned+' / '+RPG.mealLimit+'개 · 남은 자리 '+free+'개 (사용 중인 식사 포함)'));
   const max=Math.min(free,Math.floor((hero()?.coins||0)/100)),input=quantityInput('구매 수량 · 1개 100코인',max),buttons=[];
   if(!max){input.disabled=true;input.value=''}
   for(const [id,[name,effect]] of Object.entries(RPG.meals)){
    const buy=button('',()=>trade('meal',id,Number(input.value)));
    buttons.push([buy,name+' · '+effect+' +20%']);controls.append(buy)
   }
   function syncMeals(){const n=Number(input.value);for(const [btn,title] of buttons){
    btn.disabled=!Number.isSafeInteger(n)||n<1||n>max;btn.textContent=title+(btn.disabled?'':' | '+(100*n).toLocaleString()+'코인 구매')
   }}
   input.oninput=syncMeals;syncMeals();
   controls.append(make('p','한 끼는 출조 20회 동안 적용돼요. 메뉴를 바꾸면 먹던 식사의 남은 횟수는 보관돼요. 한 끼를 다 쓰면 대기 중인 식사를 자동 사용해요.'));
   const a=make('a','네이버에서 해달비 보기 ↗');a.href='https://naver.me/IFgdYq5R';a.target='_blank';a.rel='noopener noreferrer';controls.append(a)
  }
  if(view==='dice'){
   const used=diceDay===today()?diceCount:null;
   controls.append(make('p',used==null?'주사위 · 하루 10판':'오늘 남은 주사위 '+(10-used)+' / 10판'));
   const pair=make('div','','pair');for(const [id,title] of [['odd','홀 · 1 3 5'],['even','짝 · 2 4 6']]){const b=button(title,()=>{odd=id;render()});b.setAttribute('aria-pressed',id===odd);pair.append(b)}
   const label=make('label','베팅 금액'),input=make('input');input.type='number';input.inputMode='numeric';input.min=1;input.step=1;input.value=bet;label.append(input);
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
  const pending=sessionStorage.getItem(key());
  if(pending){controls.prepend(button('미확인 거래 결과 다시 확인',()=>trade(null)))}
 }
 async function trade(op,choice,qty){
  if(busy)return;if(!hero()){status.textContent='먼저 캐릭터를 선택해 주세요.';return}
  let p=JSON.parse(sessionStorage.getItem(key())||'null');
  if(p&&op){status.textContent='먼저 미확인 거래 결과를 확인해 주세요.';return}
  if(!p){
   if(!Number.isSafeInteger(qty)||qty<1){status.textContent='양의 정수를 입력해 주세요.';return}
   p={op,choice,qty,requestId:crypto.randomUUID(),expectedHero:hero().hero,day:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())};
   sessionStorage.setItem(key(),JSON.stringify(p))
  }
  busy=true;home.disabled=true;controls.inert=true;status.textContent='정산 중…';
  try{
   const r=await api('port',p);sessionStorage.removeItem(key());
   if(p.op==='lottery'){lotteryDay=r.lotteryDay||'';lotteryCount=r.lotteryCount;results=r.tickets;ranks=r.ranks||[];card=0;saveCards();status.textContent=results.length+'장 구매 완료'}
   if(p.op==='dice'){if(r.diceDay===today()){diceCount=r.diceCount;diceDay=r.diceDay}token.hidden=false;token.textContent=['','⚀','⚁','⚂','⚃','⚄','⚅'][r.face];token.setAttribute('aria-label','주사위 '+r.face)}
   if(p.op==='dice')status.textContent='주사위 '+r.face+' · '+(r.face%2?'홀':'짝')+' · '+(r.prize?'적중! 총 '+r.prize.toLocaleString()+'코인':'미적중');
   if(p.op==='chooseMeal')status.textContent=RPG.meals[p.choice][0]+' 선택 완료 · 다음 출조부터 적용돼요.';
   if(p.op==='meal')status.textContent=RPG.meals[p.choice][0]+' '+p.qty+'개 구매 완료';
   if(p.op==='sellPass')status.textContent='사용권 '+p.qty+'장 판매 · '+(50*p.qty).toLocaleString()+'코인 받았어요.';
   if(p.op==='tickets'){remainingTickets=10-r.ticketCount;status.textContent='출조권 '+p.qty+'회 지급 완료';await refresh()}
  }catch(e){if(e.code==='DICE_DAILY_LIMIT'){diceCount=10;diceDay=today()}if(e.code&&!['NETWORK','SERVER_ERROR','TRANSACTION_FAILED'].includes(e.code))sessionStorage.removeItem(key());status.textContent=e.message;if(e.code==='LOTTERY_DAILY_LIMIT'||e.code==='RESET_DAY_CHANGED'&&p.op==='lottery')await loadLottery()}
  finally{busy=false;home.disabled=false;controls.inert=false;render()}
 }
 for(const el of document.querySelectorAll('[data-port-open]'))el.onclick=()=>open(el.dataset.portOpen);
}
