// @ts-nocheck
// The client and the session-authenticated Edge Function use the same rules.
const RPG = (() => {
 const heroes={luffy:['루피',100,100,3.5],zoro:['조로',90,115,3],sanji:['상디',110,105,2.5],nami:['나미',115,90,3.5],robin:['로빈',90,95,4.5],usopp:['우솝',125,95,2.5],chopper:['쵸파',85,105,4]};
 const goods={};
 function series(type,style,names,values){
  const prices=[1500,2500,4000,6200,9000,12500,17000,23000,30000,39500];
  names.split('|').forEach((name,i)=>{const id=type+style+i;
   goods[id]={name,type,style,value:values[i],price:prices[i]+(type==='rod'?200:0)+(style==='B'?100:0),rank:i+1,level:[1,1,5,10,16,22,30,38,46,54][i]};
  });
 }
 series('rod','S','솔티 어드밴스 지깅|그래플러 타입 J|아웃레이지 J|게임 타입 J|솔티가 SLJ|솔티가 LJ|오시아 지거 콘셉트 S|솔티가 J 하이리스폰스|솔티가 J 익스페디션|오시아 지거 리미티드',[120,140,180,160,40,120,150,200,300,180]);
 series('rod','B','라이트게임 X|오슬로 코어엑스|그래플러 타입 J 풀벤드|게임 타입 슬로우 J|오시아 지거 LJ|솔티가 J 로우리스폰스|솔티가 SJ|오시아 지거 풀벤드|솔티가 SJ TG|오시아 지거 인피니티',[60,120,350,150,100,220,300,120,250,200]);
 series('reel','S','세도나|레가리스|스트라딕|트윈파워 XD|사라고사 SW|세르테이트|트윈파워 SW|세르테이트 SW|솔티가|스텔라 SW',[91,87,86,101,107,105,101,110,94,107]);
 series('reel','B','PT150|SLX XT|티에라 IC|티에라 LJ IC|오시아 콘퀘스트|오시아 지거|솔티가 IC|오시아 지거 F 커스텀|솔티가|오시아 지거 LD',[73,63,80,91,84,96,55,97,115,117]);
 const finishes=['#445466','#334f5e','#495463','#453859','#165367','#404451','#383342','#324c66','#293b49','#181f33'];
 const threads=['#99a5a8','#4296a4','#bd9361','#8652a2','#77b8c5','#6b83a7','#b88740','#7499ac','#baa971','#d3aa5c'];
 for(const g of Object.values(goods)){
  g.brand=g.name.startsWith('오슬로')?'오슬로':/^(솔티가|라이트게임|아웃레이지|레가리스|세르테이트|티에라|PT150)/.test(g.name)?'다이와':'시마노';
  if(g.type==='rod'){
   const index=g.rank-1;g.blank=finishes[index];g.trim=threads[index];
   g.length=.92+index*.011+(g.style==='B'?-.015:.018);
   g.diameter=.75+Math.min(350,g.value)/480;
  }
 }
 const jigNames=['숏지그','슬로우지그','롱지그','세미롱지그','텅스텐 지그'];
 jigNames.forEach((name,i)=>goods['j'+i]={name,type:'jig',price:[0,400,900,1600,2500][i],level:1});
 const charms=['행운의 펜던트','심해의 목걸이','행운의 반지','미스터리 나침반','무지개 원석','황금바늘','잊혀진 낚시도서'];
 charms.forEach((name,i)=>goods['a'+i]={name,type:'acc',price:[8000,25000,12000,20000,16000,15000,18000][i],level:1});
 const breads={plain:['일반 빵',30,'스태미나 +5'],power:['파워빵',120,'파워후킹 성공률 +15%p · 자동 사용 · 파워 스태미나 우선'],luck:['행운의 빵',150,'대물 확률 ×1.5 · 자동 사용']};
 const events={
  braid:['릴링 꽈배기','우럭',3,'릴링 미스 −1%p'],bean:['후킹 단팥빵','참돔',4,'파워후킹 미스 −1%p'],
  walnut:['버티기 호두빵','방어',3,'돌진 중 줄 방출량 −2%'],salt:['광어 소금빵','광어',4,'릴링 회수 거리 +1%'],
  croissant:['농어 크루아상','농어',4,'돌진 직후 릴링 미스 −1%p'],chocolate:['참치 초코빵','참치',2,'후킹 최대 회수 거리 +2%'],
  cheese:['감성돔 치즈빵','감성돔',4,'후킹 최소 회수 거리 +1%'],roll:['대구 모닝빵','대구',4,'드랙 장력 감소 속도 +1%'],
  baguette:['민어 바게트','민어',3,'돌진 장력 증가 속도 −1%'],cream:['한치 크림빵','한치',5,'릴링 장력 증가 속도 −1%']
 };
 for(const [i,special] of ['후킹','버티기','릴링'].entries()){
  for(const type of ['rod','reel'])goods['ancient'+type+i]={name:'고대의 '+special+(type==='rod'?' 낚싯대':' 릴'),type,style:'S',rank:12,value:180,level:20,price:50000,treasure:true,trait:i===0?1:i===1?-1:0,blank:'#45465e',trim:'#e3bb70',length:1.03,diameter:1.12};
 }
 for(const [id,name] of [['rustRod','녹슨 낚싯대'],['rustReel','녹슨 릴']])goods[id]={name,type:'scrap',price:500,treasure:true};
 goods.jLarge={name:'대물 유혹 지그',type:'jig',price:6500,level:1,papa:true,effect:'대물 출현 ×1.5',art:'j3'};
 goods.jBoss={name:'심해의 보스 지그',type:'jig',price:10000,level:1,papa:true,effect:'보스 출현 ×1.3',art:'j4'};
 const breadEffectTrips=5;
 const buffTrips=(c,id)=>c.buffs?.[id]===true?1:Number(c.buffs?.[id])||0;
 const specialtyBread=c=>{
  if(c.selectedBread==='plain')return undefined;
  const usable=id=>buffTrips(c,id)>0||breadStock(c,id)>0;
  if(['power','luck'].includes(c.selectedBread)&&usable(c.selectedBread))return c.selectedBread;
  return ['power','luck'].find(usable);
 };
 const breadCount=c=>Object.values(c.bread||{}).reduce((a,n)=>a+n,0);
 const breadStock=(c,id)=>c.bread?.[id]||0;
 const benefit=(c,id)=>c.breadEffects?.[id]||0;
 function remaining(s,used,day){
  return s.staminaDay===day?s.stamina:Math.max(0,20-used);
 }
 function spendStamina(s,used,day){
  const c=current(s);
  if(s.staminaDay!==day){s.staminaDay=day;s.stamina=Math.max(0,20-used);}
  const special=specialtyBread(c);
  if(special){
   if(!buffTrips(c,special)){
    c.bread[special]--;
    c.buffs??={};
    c.buffs[special]=breadEffectTrips;
   }
   return;
  }
  if(s.stamina<=0){
   if(!breadStock(c,'plain'))throw Error('STAMINA_EMPTY');
   c.bread.plain--;s.stamina=5;
  }
  s.stamina--;
 }
 const traits={luffy:[0,0,1.32,1.22,1,1],zoro:[0,.09,1,.65,1,1],sanji:[.055,0,1,1,1.3,1],nami:[0,-.14,.79,1,1,1],robin:[0,0,1,1,1,1],usopp:[-.14,0,1,1,.83,1],chopper:[0,0,1,1.32,1,1.35]};
 function fightStats(c,fish,afterRush=false){
  const r=goods[c.rod],e=goods[c.reel],lv=level(c),[wind,hook,range,payout,speed,drag]=traits[c.hero];
  const quality=(r?.rank||0)+(e?.rank||0),reel=e?.rank||0;
  const trait=[r,e].reduce((sum,g)=>sum+(g?(g.trait??(g.rank%2?1:-1))*(.025+.004*g.rank):0),0);
  const load=Math.min(2,Math.log1p((fish?.kg||0)/12)*.55+(fish?.cm||0)/260+(fish?.boss?.22:0));
  const mealBoost=(fish?fish.meal==='sashimi':c.meal?.id==='sashimi'&&c.meal.left>0)?1.2:1;
  const cap=n=>Math.min(.88,Math.max(.035,n));
  return {load,trait,
   reelMiss:cap(.34+.15*load-lv*.0045-c.stats[1]*.006-reel*.014+wind-benefit(c,'braid')*.01-(afterRush?(c.hero==='robin'?.20:0)+benefit(c,'croissant')*.01:0)),
   hookMiss:cap(.40+.18*load-lv*.005-c.stats[0]*.008-quality*.007-trait+hook-benefit(c,'bean')*.01-(fish?.powerBread?.15:0)),
   hookMin:mealBoost*.035*range*(1+trait+benefit(c,'cheese')*.01),hookMax:mealBoost*.115*range*(1+trait+benefit(c,'chocolate')*.02),
   line:payout/mealBoost*Math.max(.30,1+trait-.012*lv-.032*c.stats[2]-quality*.012-benefit(c,'walnut')*.02),
   reel:speed*(1+benefit(c,'salt')*.01),drag:drag*(1+benefit(c,'roll')*.01),rush:1-benefit(c,'baguette')*.01,tension:1-benefit(c,'cream')*.01};
 }
 const papaPrice=g=>g.papa?g.price:Math.floor(g.price*.8);
 const fresh=()=>({active:null,crew:{},trips:{},day:'',used:0});
 // Keep the single account stock on the active crew record, which is also
 // the wallet addressed by the transactional administrator grant functions.
 function poolInventory(s){
  const target=s.crew[s.active];if(!target)return;
  for(const source of Object.values(s.crew)){
   if(source===target)continue;
   for(const key of ['coins','papaPasses']){
    if(source[key])target[key]=(target[key]||0)+source[key];
    delete source[key];
   }
   for(const key of ['bag','bread','deposits']){
    if(!source[key])continue;
    const dest=target[key]??={};
    for(const [id,count] of Object.entries(source[key]))dest[id]=(dest[id]||0)+count;
    delete source[key];
   }
   if(source.fish){target.fish=(target.fish||[]).concat(source.fish);delete source.fish}
  }
  target.coins=(target.coins||0)+(s.pendingCoins||0);delete s.pendingCoins;
  target.bag??={};target.fish??=[];
 }
 function wearers(s,id){return Object.values(s.crew).filter(h=>equipped(h,id))}
 const current=s=>{const c=s.crew[s.active];if(c){const r=goods[c.rod],e=goods[c.reel];if(r?.style&&e?.style&&r.style!==e.style)c.reel=null;}return c;};
 const tackleStyle=(c,type)=>goods[c[type]]?.style||'S';
 const tackleReady=c=>!!c&&tackleStyle(c,'rod')===tackleStyle(c,'reel');
 const tackleMessage='베이트 낚싯대와 베이트 릴을 모두 장착하거나 스피닝 장비로 변경해 주세요.';
 const level=c=>Math.min(60,1+Math.floor(Math.sqrt(c.xp*3.55)));
 const equipped=(c,id)=>[c.rod,c.reel,c.jig,...c.slots].includes(id);
 function stats(c,fish){const bonus=(fish?fish.meal==='sashimi':c.meal?.id==='sashimi'&&c.meal.left>0)?1.2:1;const h=heroes[c.hero],r=goods[c.rod],e=goods[c.reel];return {hook:bonus*(h[1]+2*c.stats[0]+(r?.rank||0)*3)/100*(equipped(c,'a5')?1.1:1),wind:bonus*(h[2]+c.stats[1]+(e?e.rank*2+e.value/12:0))/100,hold:bonus*(h[3]+.04*c.stats[2]),slip:1/bonus/(1+.05*c.stats[2]+.06*(r?.rank||0))}}
 function command(s,op,id,slot){
  const c=current(s),g=Object.hasOwn(goods,id)?goods[id]:null;
  const fail=m=>{throw Error(m)};
  if(op==='create'){
   if(!Object.hasOwn(heroes,id)||s.crew[id])fail('캐릭터 슬롯을 확인해 주세요.');
   s.crew[id]={hero:id,xp:0,count:0,coins:s.pendingCoins||0,stats:[0,0,0],bag:{j0:1},rod:null,reel:null,jig:'j0',slots:[null,null],grams:0,fish:[],seen:{},book:0};delete s.pendingCoins;s.active=id;poolInventory(s);return
  }
  if(op==='select'&&Object.hasOwn(s.crew,id)){s.active=id;poolInventory(s);return}
  if(!c)fail('먼저 캐릭터를 만들어 주세요.');
  if(op==='sellFish'||op==='deposit'){
   const index=slot;
   if(!Number.isInteger(index)||!c.fish[index]||c.fish[index].name!==id)fail('물고기 목록을 다시 확인해 주세요.');
   const f=c.fish[index];
   if(op==='deposit'){
    const recipe=Object.entries(events).find(([,v])=>v[1]===f.name);
    if(!recipe)fail('이벤트 빵에 적립할 수 없는 어종이에요.');
    const [key,entry]=recipe;c.deposits??={};
    if((c.deposits[key]||0)>=entry[2])fail('완성된 빵을 먼저 받아 주세요.');
    c.deposits[key]=(c.deposits[key]||0)+1;
   }else c.coins+=f.price;
   c.fish.splice(index,1);return;
  }
  if(op==='selectBread'){
   if(!Object.hasOwn(breads,id)||id!=='plain'&&!breadStock(c,id)&&!buffTrips(c,id))fail('사용할 빵이 없어요.');
   c.selectedBread=id;
   return;
  }
  if(['buyBread','claimBread','eatBread'].includes(op)){
   const bread=Object.hasOwn(breads,id)?breads[id]:null,event=Object.hasOwn(events,id)?events[id]:null;
   if(!bread&&!event)fail('빵 종류를 확인해 주세요.');
   c.bread??={};c.deposits??={};c.breadEffects??={};c.buffs??={};
   if(op==='eatBread'){
    if(!breadStock(c,id)||id==='plain')fail('먹을 수 있는 빵이 없어요.');
    if(event){if(benefit(c,id)>=5)fail('이 빵의 능력치가 이미 최대예요.');c.breadEffects[id]=benefit(c,id)+1;}
    else {if(buffTrips(c,id))fail('이 빵의 효과가 아직 남아 있어요.');c.buffs[id]=breadEffectTrips;c.selectedBread=id;}
    c.bread[id]--;return;
   }
   const quantity=op==='buyBread'?slot:1;
   if(!Number.isInteger(quantity)||quantity<1||breadCount(c)+quantity>100)fail('빵은 합계 100개까지 보유할 수 있어요.');
   if(op==='buyBread'){if(!bread||c.coins<bread[1]*quantity)fail('잔액을 확인해 주세요.');c.coins-=bread[1]*quantity;}
   else {if(!event||(c.deposits[id]||0)<event[2])fail('적립 수량을 확인해 주세요.');c.deposits[id]-=event[2];}
   c.bread[id]=breadStock(c,id)+quantity;return;
  }
  if(op==='papaBuy'){
   if(!g||g.treasure||!['rod','reel','jig'].includes(g.type)||!g.price||c.bag[id]||!c.papaPasses)fail('사용권과 보유 장비를 확인해 주세요.');
   const price=papaPrice(g);if(c.coins<price)fail('코인이 부족해요.');
   c.coins-=price;c.papaPasses--;c.bag[id]=1;return;
  }
  if(op==='settle'){c.coins+=c.fish.reduce((a,f)=>a+f.price,0);c.fish=[];return}
  if(op==='reset'){c.stats=[0,0,0];return}
  if(op==='stat'&&[0,1,2].includes(slot)&&c.stats.reduce((a,b)=>a+b,0)<level(c)-1){c.stats[slot]++;return}
  if(op==='grams'&&[-1,0,1].includes(slot)){c.grams=slot;return}
  if(op==='clear'&&[0,1].includes(slot)){c.slots[slot]=null;return}
  if(op==='starter'&&['rod','reel'].includes(id)){c[id]=null;const other=id==='rod'?'reel':'rod';if(tackleStyle(c,other)==='B')c[other]=null;return}
  if(!g)fail('선택한 항목을 확인해 주세요.');
  if(op==='buy'){
   if(g.treasure||g.papa)fail('이 매장에서는 구매할 수 없어요.');
   if(c.coins<g.price||g.type!=='acc'&&c.bag[id])fail('잔액 또는 보유 상태를 확인해 주세요.');
   c.coins-=g.price;c.bag[id]=(c.bag[id]||0)+1;return
  }
  if(!c.bag[id])fail('보유한 아이템이 없습니다.');
  if((op==='papaSell'||op==='sell'&&g.type!=='jig'&&g.type!=='scrap')&&c.bag[id]>wearers(s,id).length){c.bag[id]--;c.coins+=Math.floor(g.price*.4);return}
  if(op==='unequip'&&['rod','reel'].includes(g.type)){c[g.type]=null;return}
  if((op==='equip'||op==='transfer')&&g.type!=='scrap'&&level(c)>=g.level){
   const owner=op==='transfer'?slot?.from:null;
   if(op==='transfer')slot=slot.slot;
   if(!equipped(c,id)&&wearers(s,id).length>=c.bag[id]){
    const from=s.crew[owner];
    if(!from||from===c||!equipped(from,id))fail('착용 중인 캐릭터를 확인하고 다시 선택해 주세요.');
    if(g.type==='acc')from.slots=from.slots.map(item=>item===id?null:item);
    else if(g.type==='jig')from.jig=id!=='j0'&&wearers(s,'j0').length<(c.bag.j0||0)?'j0':null;
    else from[g.type]=null;
   }
   if(g.type==='acc'){if(![0,1].includes(slot)||c.slots[1-slot]===id)fail('같은 장신구는 하나만 장착할 수 있어요.');c.slots[slot]=id}
   else {if(g.type==='rod'||g.type==='reel'){const otherType=g.type==='rod'?'reel':'rod';const other=goods[c[otherType]];if(g.style&&other?.style&&other.style!==g.style)c[otherType]=null;}c[g.type]=id}
   return
  }
  fail('장착 레벨 또는 여분 수량을 확인해 주세요.')
 }
 const meals={flatfish:['도다리세꼬시','대어 확률'],herring:['청어구이','보물 확률'],sashimi:['모듬회','능력치']};
 function portTrade(state,op,choice,qty,day,random){
  const c=current(state);
  if(!c)throw Error('먼저 캐릭터를 선택해 주세요.');
  if(!Number.isSafeInteger(qty)||qty<1)throw Error('수량을 확인해 주세요.');
  let cost=0,prize=0,result={};
  if(op==='tickets'){
   const used=state.ticketDay===day?state.ticketCount||0:0;
   if(qty>10-used)throw Error('출조권은 하루에 최대 10회까지 구매할 수 있어요.');
   cost=70*qty;
  }else if(op==='meal'){
   if(qty!==1||!Object.hasOwn(meals,choice))throw Error('메뉴를 확인해 주세요.');
   cost=100;
  }else if(op==='dice'){
   if(!['odd','even'].includes(choice))throw Error('홀 또는 짝을 선택해 주세요.');
   cost=qty;
  }else if(op==='lottery'){
   if(qty>10)throw Error('한 번에 최대 10장까지 구매할 수 있어요.');
   cost=50*qty;
  }else throw Error('거래 종류를 확인해 주세요.');
  if(cost>c.coins)throw Error('코인이 부족해요.');
  if(op==='dice'){
   const face=1+Math.floor(random()*6);
   prize=(face%2===1)===(choice==='odd')?qty*2:0;
   result={face,prize};
  }else if(op==='lottery'){
   const tickets=Array.from({length:qty},()=>{
    const n=Math.floor(random()*10000);
    return n<1?10000:n<41?1000:n<141?500:n<341?300:n<941?100:n<2541?50:0;
   });
   prize=tickets.reduce((a,b)=>a+b,0);result={tickets,prize};
  }
  const balance=c.coins-cost+prize;
  if(!Number.isSafeInteger(balance))throw Error('코인 정산 범위를 초과했어요.');
  c.coins=balance;
  if(op==='meal')c.meal={id:choice,left:20};
  if(op==='tickets'){
   state.ticketCount=(state.ticketDay===day?state.ticketCount||0:0)+qty;state.ticketDay=day;
   result.ticketCount=state.ticketCount;
  }
  return result;
 }
 function rodOverload(c,name,kg,boss){
  const rank=goods[c.rod]?.rank||0;
  const limits=[9,16,24,38,60,90,135,200,300,480,760,1000,1800];
  const pull=kg*(/참치|새치|방어|부시리|상어/.test(name)?1.45:1)*(boss?1.15:1);
  return pull>limits[rank];
 }
 function roll(s,loc,pools,profiles,rand=Math.random,master=false){
  const c=current(s),lv=level(c),pool=pools[loc];if(!pool||!c)throw Error('포인트와 캐릭터를 선택해 주세요.');
  if(!tackleReady(c))throw Error(tackleMessage);
  const boss=rand()<Math.min(.01,.001+lv*.00034)*(equipped(c,'a1')?1.3:1)*(c.jig==='jBoss'?1.3:1);
  const bottom=/우럭|광어|바리|대구|문어|오징어|쥐치|양태|노래미|쏨뱅이|돌돔/;
  const weights=pool.slice(1).map(n=>{const deep=bottom.test(n);let v=c.jig==='j1'&&deep||c.jig==='j2'&&!deep||c.jig==='j4'&&profiles[n][0]<30?2:c.jig==='j0'&&!deep?1.15:1;return v*(1+(deep?1:-1)*c.grams*.17)*(equipped(c,'a3')&&!c.seen[loc+'/'+n]?1.5:1)});
  let ticket=rand()*weights.reduce((a,b)=>a+b,0),index=0;while(index<weights.length-1&&ticket>=weights[index])ticket-=weights[index++];
  const special=specialtyBread(c),powerBread=special==='power'&&buffTrips(c,'power')>0,luckyBread=special==='luck'&&buffTrips(c,'luck')>0;
  const meal=c.meal?.left>0?c.meal.id:null;
  const largeBonus=(master?50:0)+(luckyBread?50:0)+(meal==='flatfish'?20:0)+(equipped(c,'a0')?15:0)+(c.jig==='jLarge'?50:0);
  const name=pool[boss?0:index+1],[lo,hi,light,heavy]=profiles[name],large=rand()<12*(100+largeBonus)/10000,trophy=!boss&&lv>=30&&rand()<.005;
  const cap=Math.min(1,.40+lv*.021),low=Math.min(lo,hi*cap*.85);
  const length=trophy?hi*(.98+.08*rand()):boss?lo+(hi-lo)*rand():low+(hi*cap-low)*(large?.78+.22*rand():rand()**1.6);
  const scale=loc==='mystery'?2.09:1,cm=Math.max(1,Math.round(length*scale)),exp=Math.log(heavy/light)/Math.log(hi/lo);
  let kg=Math.max(.01,Math.round(light*(length/lo)**exp*scale**2.4*100)/100);

  const rate=/다금바리|돗돔|크라켄/.test(name)?180:/참돔|돌돔|능성어/.test(name)?140:/고등어|정어리|멸치/.test(name)?80:100;
  const price=Math.max(5,Math.round((19+23*Math.log1p(kg)+58*length/hi+Math.min(60,lv)*1.2)*(rate/100)*(boss?4:trophy?2:large?1.3:1)*(equipped(c,'a4')?1.15:1)));
  const pick=rand()/(meal==='herring'?1.2:1)/(equipped(c,'a2')?1.2:1),cuts=[.002,.0025,.003,.0034,.0038,.0042,.0046],i=cuts.findIndex(v=>pick<v);
  const extra=rand(),drop=i>=0?'a'+i:extra<.0012*(meal==='herring'?1.2:1)?'ancient'+(rand()<.5?'rod':'reel')+Math.floor(rand()*3):extra<.06?(rand()<.5?'rustRod':'rustReel'):null;
  const papaPass=rand()<.12;
  if(powerBread||luckyBread){
   const trips=buffTrips(c,special);
   if(trips>1)c.buffs[special]=trips-1;
   else delete c.buffs[special];
  }
  if(c.meal&&--c.meal.left<=0)delete c.meal;
  return {name,kg,cm,meal,overload:rodOverload(c,name,kg,boss),powerBread,luckyBread,papaPass,score:Math.round(kg*100)+cm*10,price,boss,trophy,loc,hero:c.hero,drop,book:equipped(c,'a6')};
 }
 function land(s,f){const c=s.crew[f.hero],stock=current(s);c.count++;c.xp++;if(f.book&&++c.book%5===0)c.xp++;stock.fish.push({name:f.name,kg:f.kg,cm:f.cm,price:f.price});c.seen[f.loc+'/'+f.name]=true;if(f.papaPass)stock.papaPasses=(stock.papaPasses||0)+1;if(f.drop)stock.bag[f.drop]=(stock.bag[f.drop]||0)+1}
 return {poolInventory,wearers,meals,portTrade,rodOverload,heroes,goods,fresh,current,level,tackleStyle,tackleReady,tackleMessage,stats,equipped,command,roll,land,breads,events,breadCount,breadStock,benefit,fightStats,papaPrice,remaining,spendStamina,buffTrips,specialtyBread}
})();

// Team BABA v3.3.5 · baba-game Edge Function
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// Each envelope contains length in cm, then weight in kg at the two endpoints.
// Squid and cuttlefish use mantle length. Tuna uses Pacific bluefin fork length.
const profiles: Record<string,number[]> = {
  '우럭':[24,65,.20,4.1], '광어':[36,105,.46,12.8], '참돔':[26,98,.30,12],
  '농어':[32,110,.32,13.5], '감성돔':[26,63,.32,4.8], '방어':[42,130,.75,26],
  '부시리':[48,155,1.05,42], '삼치':[42,120,.45,10.5], '대구':[36,115,.4,17],
  '민어':[38,120,.57,18.5], '참치':[55,205,3.1,145], '다금바리':[40,145,.8,42],
  '자바리':[38,115,.85,27], '붉바리':[26,60,.28,4.0], '능성어':[32,110,.49,22],
  '갈치':[65,155,.15,2.05], '문어':[30,105,.36,6.5], '갑오징어':[10,24,.09,1.05],
  '한치':[14,39,.08,.95], '쥐치':[15,33,.065,.72],
  '크라켄':[30,105,.36,6.5], '대왕뱀장어':[120,180,4,15], '대왕돌돔':[55,78,3.0,8.8], '대왕돗돔':[130,172,38,88]
};
const waters: Record<string,string[]> = {
  fishing:['대왕뱀장어','우럭','광어','참돔','쥐치','갑오징어','한치','문어'],
  rocks:['대왕돌돔','감성돔','농어','참돔','우럭','부시리','붉바리','능성어'],
  deep:['대왕돗돔','방어','부시리','삼치','대구','민어','참치','다금바리','자바리','붉바리','능성어','갈치']
};
waters.mystery=['크라켄', ...new Set(Object.values(waters).flatMap(pool=>pool.slice(1)))];
waters.windmill=["폭풍돛새치","날치","만새기","꼬치삼치","학공치","꽁치","전갱이","고등어","청어","정어리","멸치","숭어","샛줄멸","참돔","감성돔","돌돔","벵에돔","쥐치","말쥐치","우럭","광어","양태","성대","노래미","쏨뱅이","농어","방어","부시리","삼치","황다랑어"];
Object.assign(profiles,{"날치":[18,40,0.06,0.7],"만새기":[45,150,0.9,32],"꼬치삼치":[40,155,0.4,30],"학공치":[20,45,0.025,0.24],"꽁치":[20,40,0.04,0.22],"전갱이":[15,45,0.04,1.1],"고등어":[20,55,0.09,2],"청어":[16,40,0.04,0.7],"정어리":[12,28,0.016,0.18],"멸치":[8,16,0.006,0.035],"숭어":[25,80,0.18,5],"샛줄멸":[9,17,0.006,0.04],"돌돔":[25,70,0.32,6.5],"벵에돔":[20,60,0.17,4],"말쥐치":[17,45,0.09,1.5],"양태":[25,75,0.12,3],"성대":[20,55,0.08,1.8],"노래미":[16,45,0.07,1.4],"쏨뱅이":[16,40,0.08,1.3],"황다랑어":[55,190,3.2,115],"폭풍돛새치":[120,310,8,120]});
function randomFraction() {return crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;}
const cors = {
  'Access-Control-Allow-Origin': 'https://lee36848759-hub.github.io',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey',
  'Vary': 'Origin',
};
function response(body: unknown, status=200) { return new Response(JSON.stringify(body), {status,headers:{...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}}); }
const SESSION_SECONDS = 2 * 60 * 60;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const encoder = new TextEncoder();
type Member = { id: string, nickname: string, canResetQuota: boolean };

function decodePart(value: string) {
  if (!/^[\w-]+$/.test(value)) throw Error('Invalid encoding');
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function encodePart(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}
function encodeJson(value: object) { return encodePart(encoder.encode(JSON.stringify(value))); }
async function signingKey() {
  const secret = Deno.env.get('BABA_GAME_SIGNING_KEY');
  if (!secret) throw Error('SERVER_KEY_NOT_CONFIGURED');
  return crypto.subtle.importKey('raw', encoder.encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);
}

async function verifiedMember(token: unknown, kind: 'launch' | 'session', key: CryptoKey): Promise<Member> {
  const isLaunch = kind === 'launch';
  const failure = isLaunch ? 'INVALID_OR_EXPIRED_LAUNCH_TOKEN' : 'GAME_SESSION_EXPIRED';
  try {
    if (typeof token !== 'string' || token.length > 4096) throw Error();
    const parts = token.split('.');
    if (parts.length !== 3) throw Error();
    const [h, p, sig] = parts;
    const valid = await crypto.subtle.verify('HMAC', key, decodePart(sig), encoder.encode(h + '.' + p));
    if (!valid) throw Error();
    const header = JSON.parse(new TextDecoder().decode(decodePart(h)));
    const claims = JSON.parse(new TextDecoder().decode(decodePart(p)));
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'HS256' || header.typ !== 'JWT' || claims.status !== 'active'
        || claims.iss !== (isLaunch ? 'team-baba-gas' : 'baba-game-edge')
        || claims.aud !== (isLaunch ? 'baba-game' : 'baba-game-session')
        || typeof claims.sub !== 'string' || !claims.sub || !Number.isInteger(claims.iat) || !Number.isInteger(claims.exp)
        || claims.iat > now + 30 || claims.exp <= now || claims.exp <= claims.iat
        || claims.exp - claims.iat > (isLaunch ? 300 : SESSION_SECONDS)) throw Error();
    return {id: claims.sub, nickname: String(claims.nickname || '회원').slice(0, 50), canResetQuota: claims.canResetQuota === true};
  } catch {
    throw Error(failure);
  }
}

async function openSession(member: Member, key: CryptoKey) {
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_SECONDS;
  const claims = {iss: 'baba-game-edge', aud: 'baba-game-session', sub: member.id, nickname: member.nickname,
    status: 'active', canResetQuota: member.canResetQuota, iat: now, exp: expiresAt};
  const unsigned = encodeJson({alg: 'HS256', typ: 'JWT'}) + '.' + encodeJson(claims);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(unsigned));
  return response({ok: true, sessionToken: unsigned + '.' + encodePart(new Uint8Array(signature)), expiresAt});
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  if (req.method !== 'POST') return response({error: 'METHOD_NOT_ALLOWED'}, 405);
  try {
    const input = await req.json().catch(() => null);
    if (!input || typeof input !== 'object') return response({error: 'INVALID_REQUEST'}, 400);
    const {action, version} = input;
    if (version !== 4 && version !== 5) return response({error: 'GAME_UPDATE_REQUIRED'}, 409);
    const key = await signingKey();
    if (version === 5 && action === 'openSession') {
      if(typeof input.launchToken==='string' && /^club1_[0-9a-f]{64}$/.test(input.launchToken)){
        const redeemed=await fetch('https://tzcuagoxfydrbtdqorlp.supabase.co/functions/v1/baba-club/redeem-game-ticket',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket:input.launchToken})
        });
        if(!redeemed.ok) return response({error:'INVALID_OR_EXPIRED_LAUNCH_TOKEN'},401);
        const member=await redeemed.json();
        if(typeof member.id!=='string'||!member.id||typeof member.nickname!=='string'||typeof member.canResetQuota!=='boolean')
          return response({error:'INVALID_OR_EXPIRED_LAUNCH_TOKEN'},401);
        return openSession(member,key);
      }
      return openSession(await verifiedMember(input.launchToken, 'launch', key), key);
    }
    const member = version === 4 ? await verifiedMember(input.launchToken, 'launch', key)
      : await verifiedMember(input.sessionToken, 'session', key);
    if (action === 'resetAllQuota' && (version !== 5 || !member.canResetQuota)) return response({error: 'ADMIN_REQUIRED'}, 403);
    const url = Deno.env.get('SUPABASE_URL'), secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !secret) return response({error: 'SERVER_DATABASE_NOT_CONFIGURED'}, 503);
    const db = createClient(url, secret, {auth: {persistSession: false, autoRefreshToken: false}});
    const day = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
    const month = day.slice(0, 7);
    if(action==='diceStatus'){
      const {data,error}=await db.from('baba_dice_daily').select('rounds').eq('member_id',member.id).eq('play_day',day).maybeSingle();
      if(error)throw error;
      return response({ok:true,diceCount:data?.rounds||0,diceDay:day});
    }
    if(action==='lotteryStatus'){
      const {data,error}=await db.from('baba_lottery_daily').select('tickets').eq('member_id',member.id).eq('play_day',day).maybeSingle();
      if(error)throw error;
      return response({ok:true,lotteryCount:data?.tickets||0,lotteryDay:day});
    }
    if(action==='portNews'){
      const {data,error}=await db.from('baba_port_news').select('nickname,game,amount').order('created_at',{ascending:false}).limit(5);
      if(error)throw error;
      return response({ok:true,news:data});
    }
    if(action==='treasureNews'){
      const {data,error}=await db.from('baba_rpg_treasure_news')
        .select('nickname,item_id,found_at').order('found_at',{ascending:false})
        .order('play_id',{ascending:false}).limit(10);
      if(error)throw error;
      return response({ok:true,news:data});
    }
    if(action==='grantMembers'||action==='grantMember'){
      if(version!==5||!member.canResetQuota)return response({error:'ADMIN_REQUIRED'},403);
      if(action==='grantMembers'){
        const offset=input.offset??0;
        if(!Number.isSafeInteger(offset)||offset<0)return response({error:'INVALID_REQUEST'},400);
        const {data,error}=await db.from('baba_admin_game_roster').select('member_id,nickname,active,experience,coins')
          .order('nickname').order('member_id').range(offset,offset+99);
        if(error)throw error;
        const members=data.map(({member_id,nickname,active,experience,coins})=>({
          member_id,nickname,active,coins,characters:Object.entries(experience).filter(([id])=>Object.hasOwn(RPG.heroes,id))
            .map(([id,xp])=>({id,level:RPG.level({xp:Number(xp)||0})}))
        }));
        return response({ok:true,members});
      }
      if(typeof input.requestId!=='string'||!uuid.test(input.requestId)||typeof input.target!=='string'||
        typeof input.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.day)||
        ![input.trips,input.coins].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=2147483647)||
        !(input.trips||input.coins))return response({error:'INVALID_REQUEST'},400);
      const {error}=await db.rpc('baba_rpg_member_grant',{p_admin:member.id,p_request:input.requestId,
        p_member:input.target,p_day:input.day,p_trips:input.trips,p_coins:input.coins});
      if(error){
        if(error.message.includes('RESET_DAY_CHANGED'))return response({error:'RESET_DAY_CHANGED'},409);
        if(error.code==='23503'||error.message.includes('INVALID_REQUEST'))return response({error:'INVALID_REQUEST'},400);
        throw error;
      }
      return response({ok:true});
    }
    if(action==='launchGift'){
      if(version!==5||!member.canResetQuota)return response({error:'ADMIN_REQUIRED'},403);
      if(typeof input.requestId!=='string'||!uuid.test(input.requestId))return response({error:'INVALID_REQUEST'},400);
      const {data,error}=await db.rpc('baba_rpg_pay_coins',{admin_id:member.id,request_id:input.requestId});
      if(error)throw error;
      return response({ok:true,paid:data});
    }
    if(['status','port','rpg','start','saveCatch'].includes(action)){
      const read=async()=>{
        const {data,error}=await db.rpc('baba_rpg_read',{m:member.id});
        if(error)throw error;
        const state=data.state||RPG.fresh();RPG.poolInventory(state);for(const c of Object.values(state.crew||{})){const r=RPG.goods[c.rod],e=RPG.goods[c.reel];if(r?.style&&e?.style&&r.style!==e.style)c.reel=null;}return {...data,state};
      };
      const view=({state,revision,giftOpen})=>({rpg:{active:state.active,crew:state.crew},revision,giftOpen,ticketCount:state.ticketDay===day?state.ticketCount||0:0});
      const usedBeforeStamina=async state=>{
        if(state.staminaDay===day)return 0;
        const midnight=new Date(day+'T00:00:00+09:00');
        const tomorrow=new Date(midnight.getTime()+86400000);
        const {count,error}=await db.from('baba_game_plays_v3').select('id',{count:'exact',head:true})
          .eq('member_id',member.id).gte('started_at',midnight.toISOString()).lt('started_at',tomorrow.toISOString());
        if(error)throw error;
        return count||0;
      };
      if(action==='status'){
        const profile=await read();
        const stamina=RPG.remaining(profile.state,await usedBeforeStamina(profile.state),day);
        const {data:quota,error}=await db.rpc('baba_rpg_member_quota',{p_member:member.id,p_name:member.nickname});
        if(error)throw error;
        return response({ok:true,memberId:member.id,version:5,limit:20,...quota,stamina,day,month,canResetQuota:member.canResetQuota,...view(profile)});
      }
      const id=(action==='rpg'||action==='port')?input.requestId:input.playId;
      if(typeof id!=='string'||!uuid.test(id))return response({error:'INVALID_REQUEST'},400);
      for(let attempt=0;attempt<3;attempt++){
        const {revision,state}=await read();
        const {data:receipt,error:receiptError}=await db.from('baba_rpg_receipts').select('result').eq('member_id',member.id).eq('action',action).eq('request_id',id).maybeSingle();
        if(receiptError)throw receiptError;
        if(receipt)return response({ok:true,...receipt.result,...view(await read())});
        if((action==='rpg'||action==='port'||action==='start')&&input.expectedHero!==state.active)
          return response({error:'RPG_HERO_CHANGED'},409);
        let payload={};
        if(action==='port'){
          if(input.day!==day)return response({error:'RESET_DAY_CHANGED'},409);
          try{payload=RPG.portTrade(state,input.op,input.choice,input.qty,day,randomFraction)}
          catch(e){return response({error:String(e.message)},400)}
          const {data,error}=await db.rpc('baba_port_commit',{m:member.id,n:member.nickname,rev:revision,body:state,id,
            kind:input.op,quantity:input.qty,trade_day:day,payload});
          if(error?.message?.includes('LOTTERY_DAILY_LIMIT'))return response({error:'LOTTERY_DAILY_LIMIT'},409);
          if(error?.message?.includes('DICE_DAILY_LIMIT'))return response({error:'DICE_DAILY_LIMIT'},409);
          if(error?.message?.includes('RPG_CONFLICT'))continue;
          if(error)throw error;
          return response({ok:true,...data,...view(await read())});
        }
        if(action==='rpg'){try{RPG.command(state,input.op,input.id,input.slot)}catch(e){return response({error:String(e.message)},400)}}
        if(action==='start'){
          if(!Object.hasOwn(waters,input.location)||!RPG.current(state))return response({error:'캐릭터와 포인트를 선택해 주세요.'},400);
          if(!RPG.tackleReady(RPG.current(state)))return response({error:RPG.tackleMessage},409);
          const used=await usedBeforeStamina(state);
          try{RPG.spendStamina(state,used,day)}catch(e){return response({error:String(e.message)},409)}
          const {data:master,error:masterError}=await db.from('baba_masters').select('location')
            .eq('member_id',member.id).eq('location',input.location).maybeSingle();
          if(masterError)throw masterError;
          const f=RPG.roll(state,input.location,waters,profiles,randomFraction,Boolean(master));
          payload={playId:id,catch:f,stamina:state.stamina};state.trips[id]=f;
          // Old unfinished casts cannot remain creditable indefinitely.
          for(const key of Object.keys(state.trips).slice(0,-50))delete state.trips[key]
        }
        if(action==='saveCatch'){if(!state.trips[id])return response({error:'INVALID_OR_EXPIRED_PLAY'},400);
          if(state.trips[id].overload)return response({error:'물고기의 돌진을 낚시대가 버티지 못했어요.'},409);
          RPG.land(state,state.trips[id]);delete state.trips[id]}
        const {data,error}=await db.rpc('baba_rpg_commit',{m:member.id,n:member.nickname,rev:revision,body:state,op:action,id,payload});
        if(error?.message?.includes('RPG_CONFLICT'))continue;
        if(error)return response({error:['DAILY_LIMIT_REACHED','INVALID_OR_EXPIRED_PLAY','INVALID_PLAY'].find(code=>error.message.includes(code))||'TRANSACTION_FAILED'},409);
        return response({ok:true,...data,...view(await read())});
      }
      return response({error:'다시 시도해 주세요.'},409)
    }
    if(action==='journal'){
      const {data,error}=await db.rpc('baba_journal',{p_member:member.id});
      if(error)throw error;
      return response({ok:true,nickname:member.nickname,...data});
    }
    if (action === 'resetAllQuota') {
      if (typeof input.requestId !== 'string' || !uuid.test(input.requestId)
          || typeof input.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.day)) return response({error: 'INVALID_RESET_REQUEST'}, 400);
      const {data, error} = await db.rpc('baba_v335_reset_all', {p_request_id: input.requestId, p_admin: member.id, p_day: input.day});
      if (error) {
        if (error.message.includes('RESET_DAY_CHANGED')) return response({error: 'RESET_DAY_CHANGED'}, 409);
        if (error.message.includes('INVALID_RESET_REQUEST')) return response({error: 'INVALID_RESET_REQUEST'}, 400);
        throw error;
      }
      return response({ok: true, ...data});
    }
    if (action === 'leaderboard') {
      const selected = input.month || month;
      if (typeof selected !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(selected) || selected < '2000-01' || selected > month)
        return response({error: 'INVALID_MONTH'}, 400);
      if (input.species && !Object.hasOwn(profiles, input.species)) return response({error: 'INVALID_SPECIES'}, 400);
      const {data, error} = await db.rpc('baba_v3_rank', {p_member: member.id, p_month: selected + '-01', p_species: input.species || null});
      if (error) throw error;
      return response({ok: true, month: selected, ...data});
    }
    return response({error: 'UNKNOWN_ACTION'}, 400);
  } catch (error) {
    const message = String((error as Error)?.message || error);
    if (message === 'INVALID_OR_EXPIRED_LAUNCH_TOKEN' || message === 'GAME_SESSION_EXPIRED') return response({error: message}, 401);
    if (message === 'SERVER_KEY_NOT_CONFIGURED') return response({error: message}, 503);
    console.error('baba-game request failed', message);
    return response({error: 'SERVER_ERROR'}, 500);
  }
});
