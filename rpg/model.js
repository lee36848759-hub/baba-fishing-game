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
 const fresh=()=>({active:null,crew:{},trips:{},day:'',used:0});
 const current=s=>s.crew[s.active];
 const level=c=>Math.min(60,1+Math.floor(Math.sqrt(c.xp*3.55)));
 const equipped=(c,id)=>[c.rod,c.reel,c.jig,...c.slots].includes(id);
 function stats(c){const h=heroes[c.hero],r=goods[c.rod],e=goods[c.reel];return {hook:(h[1]+2*c.stats[0]+(r?.rank||0)*3)/100*(equipped(c,'a5')?1.1:1),wind:(h[2]+c.stats[1]+(e?e.rank*2+e.value/12:0))/100,hold:h[3]+.04*c.stats[2],slip:1/(1+.05*c.stats[2]+.06*(r?.rank||0))}}
 function command(s,op,id,slot){
  const c=current(s),g=Object.hasOwn(goods,id)?goods[id]:null;
  const fail=m=>{throw Error(m)};
  if(op==='create'){
   if(!Object.hasOwn(heroes,id)||s.crew[id]||Object.keys(s.crew).length>=3)fail('캐릭터 슬롯을 확인해 주세요.');
   s.crew[id]={hero:id,xp:0,count:0,coins:0,stats:[0,0,0],bag:{j0:1},rod:null,reel:null,jig:'j0',slots:[null,null],grams:0,fish:[],seen:{},book:0};s.active=id;return
  }
  if(op==='select'&&Object.hasOwn(s.crew,id)){s.active=id;return}
  if(!c)fail('먼저 캐릭터를 만들어 주세요.');
  if(op==='settle'){c.coins+=c.fish.reduce((a,f)=>a+f.price,0);c.fish=[];return}
  if(op==='reset'){c.stats=[0,0,0];return}
  if(op==='stat'&&[0,1,2].includes(slot)&&c.stats.reduce((a,b)=>a+b,0)<level(c)-1){c.stats[slot]++;return}
  if(op==='grams'&&[-1,0,1].includes(slot)){c.grams=slot;return}
  if(op==='clear'&&[0,1].includes(slot)){c.slots[slot]=null;return}
  if(!g)fail('선택한 항목을 확인해 주세요.');
  if(op==='buy'){
   if(c.coins<g.price||g.type!=='acc'&&c.bag[id])fail('잔액 또는 보유 상태를 확인해 주세요.');
   c.coins-=g.price;c.bag[id]=(c.bag[id]||0)+1;return
  }
  if(!c.bag[id])fail('보유한 아이템이 없습니다.');
  if(op==='sell'&&g.type!=='jig'&&c.bag[id]>Number(equipped(c,id))){c.bag[id]--;c.coins+=Math.floor(g.price*.4);return}
  if(op==='unequip'&&['rod','reel'].includes(g.type)){c[g.type]=null;return}
  if(op==='equip'&&level(c)>=g.level){
   if(g.type==='acc'){if(![0,1].includes(slot)||c.slots[1-slot]===id)fail('같은 장신구는 하나만 장착할 수 있어요.');c.slots[slot]=id}
   else {const other=goods[c[g.type==='rod'?'reel':'rod']];if(g.style&&other&&other.style!==g.style)fail('반대 방식 장비를 먼저 해제해 주세요.');c[g.type]=id}
   return
  }
  fail('장착 레벨 또는 여분 수량을 확인해 주세요.')
 }
 function roll(s,loc,pools,profiles,rand=Math.random){
  const c=current(s),lv=level(c),pool=pools[loc];if(!pool||!c)throw Error('포인트와 캐릭터를 선택해 주세요.');
  const boss=rand()<Math.min(.01,.001+lv*.00034)*(equipped(c,'a1')?1.3:1);
  const bottom=/우럭|광어|바리|대구|문어|오징어|쥐치|양태|노래미|쏨뱅이|돌돔/;
  const weights=pool.slice(1).map(n=>{const deep=bottom.test(n);let v=c.jig==='j1'&&deep||c.jig==='j2'&&!deep||c.jig==='j4'&&profiles[n][0]<30?2:c.jig==='j0'&&!deep?1.15:1;return v*(1+(deep?1:-1)*c.grams*.17)*(equipped(c,'a3')&&!c.seen[loc+'/'+n]?1.5:1)});
  let ticket=rand()*weights.reduce((a,b)=>a+b,0),index=0;while(index<weights.length-1&&ticket>=weights[index])ticket-=weights[index++];
  const name=pool[boss?0:index+1],[lo,hi,light,heavy]=profiles[name],large=rand()<.12*(equipped(c,'a0')?1.15:1),trophy=!boss&&lv>=30&&rand()<.005;
  const cap=Math.min(1,.40+lv*.021),low=Math.min(lo,hi*cap*.85);
  const length=trophy?hi*(.98+.08*rand()):boss?lo+(hi-lo)*rand():low+(hi*cap-low)*(large?.78+.22*rand():rand()**1.6);
  const scale=loc==='mystery'?2.09:1,cm=Math.max(1,Math.round(length*scale)),exp=Math.log(heavy/light)/Math.log(hi/lo);
  let kg=Math.max(.01,Math.round(light*(length/lo)**exp*scale**2.4*100)/100);

  const rate=/다금바리|돗돔|크라켄/.test(name)?180:/참돔|돌돔|능성어/.test(name)?140:/고등어|정어리|멸치/.test(name)?80:100;
  const price=Math.max(5,Math.round((19+23*Math.log1p(kg)+58*length/hi+Math.min(60,lv)*1.2)*(rate/100)*(boss?4:trophy?2:large?1.3:1)*(equipped(c,'a4')?1.15:1)));
  const pick=rand()/(equipped(c,'a2')?1.2:1),cuts=[.002,.0025,.003,.0034,.0038,.0042,.0046],i=cuts.findIndex(v=>pick<v);
  return {name,kg,cm,score:Math.round(kg*100)+cm*10,price,boss,trophy,loc,hero:c.hero,drop:i<0?null:'a'+i,book:equipped(c,'a6')};
 }
 function land(s,f){const c=s.crew[f.hero];c.count++;c.xp++;if(f.book&&++c.book%5===0)c.xp++;c.fish.push({name:f.name,kg:f.kg,cm:f.cm,price:f.price});c.seen[f.loc+'/'+f.name]=true;if(f.drop)c.bag[f.drop]=(c.bag[f.drop]||0)+1}
 return {heroes,goods,fresh,current,level,stats,equipped,command,roll,land}
})();
