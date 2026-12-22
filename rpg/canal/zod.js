'use strict';
// A conversation never spends a trip or collects the toll. Only the explicit
// belt order goes to the server. The catch itself opens the strait.
function setupCanalZod({BABA,RPG,api,member,available,refresh}){
 const tap=document.createElement('button');
 tap.id='canalZod';tap.type='button';tap.hidden=true;
 tap.setAttribute('aria-haspopup','dialog');tap.setAttribute('aria-controls','canalVisit');
 const tag=document.createElement('span');tap.append(tag);
 document.getElementById('islandStage').append(tap);
 const dialog=document.createElement('dialog');
 dialog.id='canalVisit';dialog.setAttribute('aria-labelledby','zodTitle');dialog.setAttribute('aria-describedby','zodSpeech');
 dialog.innerHTML=`
  <div class="captainArt"><img loading="lazy" src="rpg/canal/zod.webp" alt=""></div>
  <section>
   <small>타락한 기사들의 쉼터</small><h2 id="zodTitle"></h2>
   <p id="zodSpeech"></p>
   <figure hidden><img alt=""><figcaption></figcaption></figure>
   <p class="captainNote" role="status"></p>
   <footer><button type="button" class="later">나중에</button><button type="button" class="accept" autofocus></button></footer>
  </section>`;
 document.body.append(dialog);
 const el=q=>dialog.querySelector(q),next=el('.accept'),back=el('.later'),note=el('.captainNote');
 const need=RPG.canalRecipe.serpentLeather,fee=RPG.canalCraftCost;
 const intro=[
  ['어이, 거기 멈춰! 이 수로를 지나려면 통행료를 내야지. 딱 1억 코인만 내면 보내 주겠다.','대답하기','“1억 코인이라고요? 저희한테는 그런 돈이 없는데요.”'],
  ['으하하하하! 돈도 없는 녀석들이 해협을 건너겠다고? 그럼 못 지나가지!','방법 묻기','수로 양쪽에서 기사들의 웃음소리가 터져 나왔다.'],
  ['뭐… 방법이 하나 있긴 하지. 수로 깊은 곳에 커다란 바다뱀 한 놈이 살고 있어. 그놈 때문에 우리도 마음 편히 낚시를 못 한다고.','계속 듣기'],
  ['네놈들이 그 녀석을 없애 준다면 통행료 없이 보내 주마. 물론 살아 돌아올 수 있다면 말이지. 하하하!','도전하기','울트라급 거대 바다뱀을 낚으면 해협이 열립니다.']
 ];
 const open=()=>BABA.shopState()?.canalUnlocked===true;
 const parts=()=>BABA.hero()?.bag?.serpentLeather||0;
 const key=kind=>'baba-canal-'+kind+':'+(BABA.testPlay?'test:':'')+member();
 const seen=new Map();
 function read(kind){
  const id=key(kind);
  if(!seen.has(id)){
   let saved=false;
   try{saved=!BABA.testPlay&&localStorage.getItem(id)==='1'}catch{}
   seen.set(id,saved);
  }
  return seen.get(id);
 }
 function mark(kind){
  seen.set(key(kind),true);
  try{if(!BABA.testPlay)localStorage.setItem(key(kind),'1')}catch{}
 }
 let sprite,box,previous,busy=false,step='',index=0,resume=null,order=null;
 function preload(){sprite??=BabaArt.image('rpg/canal/zod.webp');return sprite}
 function paint(ctx,r){
  if(!r||!BabaArt.ready(preload()))return;
  const width=r.size*sprite.naturalWidth/sprite.naturalHeight;
  const y=r.feet-r.size*.013;
  ctx.save();ctx.translate(r.x,y);ctx.scale(width*.51,r.size*.043);
  const shade=ctx.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'rgba(45,21,11,.64)');shade.addColorStop(1,'rgba(48,25,8,0)');
  ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  ctx.drawImage(sprite,r.x-width/2,r.top,width,r.size);
 }
 function sync(r){
  const state=!r||!available()?'':open()?(!read('clear')?'통행 허가':parts()>=need?'벨트 제작':'조드'):parts()>=need?'벨트 제작':'조드';
  if(previous!==state){
   previous=state;tap.hidden=!state;tag.textContent=state;
   tap.toggleAttribute('data-pending',state!==''&&state!=='조드');
   tap.setAttribute('aria-label','타락한 기사 조드와 대화하기');
  }
  if(!state||box&&box.x===r.x&&box.top===r.top&&box.size===r.size)return;
  box=r;
  Object.assign(tap.style,{left:r.x+'px',top:r.top+'px',height:r.size+'px',width:r.size*.77+'px'});
 }
 function show(mode,speech,button,info='',gear=''){
  step=mode;dialog.dataset.step=mode;
  const result=mode==='result';
  el('.captainArt').hidden=!!gear;el('figure').hidden=!gear;
  el('h2').textContent=result?'가죽벨트 제작 완료':'타락한 기사 조드';
  el('#zodSpeech').textContent='“'+speech+'”';note.textContent=info;
  if(gear){
   el('figure img').src=BABA.shopImage(gear);
   el('figcaption').textContent=RPG.canalItems.serpentBelt.name+' · Lv.188';
  }
  next.textContent=button;back.hidden=result;next.disabled=false;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;next.focus({preventScroll:true});
 }
 function page(){
  const [speech,button,info]=intro[index];
  show('intro',speech,!resume&&index===intro.length-1?'알겠습니다':button,info);
 }
 function workshop(){
  const c=BABA.hero(),available=parts()>=need&&c.coins>=fee&&RPG.level(c)>=188;
  const status='가죽조각 '+parts()+' / '+need+'개 · 제작비 '+fee.toLocaleString('ko-KR')+'코인';
  show('craft','가죽조각 다섯 개면 튼튼한 벨트 한 줄은 나오지. 솜씨야 늘 좋지만 가죽마다 성질이 달라.',
    available?'10만 코인으로 제작':'확인',status+'\n'+(available?'제작할 때마다 옵션별 수치가 무작위로 정해집니다.':
     RPG.level(c)<188?'Lv.188부터 제작할 수 있습니다.':parts()<need?'거대 바다뱀 1마리당 가죽조각 1개를 얻습니다.':'제작비가 부족합니다.'),'serpentBelt');
  if(!available){step='done';back.hidden=true}
 }
 function finish(accepted=false){
  const resolve=resume;resume=null;
  dialog.close();resolve?.(accepted);
 }
 function introduce(){
  if(open()||read('intro'))return Promise.resolve(true);
  if(dialog.open||busy)return Promise.resolve(false);
  return new Promise(resolve=>{resume=resolve;index=0;page()});
 }
 tap.onclick=()=>{
  if(!available()||!BABA.hero()||dialog.open||busy)return;
  if(open()&&!read('clear')){
   show('clear','뭐야… 정말 그놈을 잡았다고? 믿을 수가 없군. 좋다. 약속은 약속이니 길을 열어 주지. 어이! 저 녀석들 배가 지나갈 수 있게 문을 열어라!','계속 듣기','해협으로 가는 수문이 열렸습니다.');
  }else if(open()||parts()>=need)workshop();
  else {index=0;page()}
 };
 dialog.oncancel=e=>{e.preventDefault();if(!busy)finish()};
 back.onclick=()=>{if(!busy)finish()};
 next.onclick=async()=>{
  if(busy)return;
  if(step==='intro'){
   if(++index<intro.length){page();return}
   mark('intro');finish(true);return;
  }
  if(step==='clear'){
   show('offer','아참, 바다뱀의 가죽조각은 버리지 마라. 다섯 조각만 가져오면 내가 쓸 만한 벨트 하나 만들어 주지.','제작 살펴보기','보유한 가죽조각 '+parts()+'개');
   mark('clear');return;
  }
  if(step==='offer'){workshop();return}
  if(step!=='craft'){finish();return}
  const expectedHero=BABA.hero()?.hero;
  if(!expectedHero||!available()){finish();return}
  if(order?.expectedHero!==expectedHero)order={op:'canalCraft',id:'serpentBelt',requestId:crypto.randomUUID(),expectedHero};
  busy=true;next.disabled=back.disabled=true;next.textContent='제작 중…';
  try{
   const result=await api('rpg',order),gear=RPG.goods[result.crafted];
   if(gear?.canalKind!=='serpentBelt')throw Error('제작 기록을 확인하지 못했습니다. 다시 확인해 주세요.');
   order=null;
   show('result','자, 허리에 한번 둘러 봐. 이 정도면 놈이 몸을 감아 와도 버틸 만할 거다.','확인',gear.effect+'\n남은 가죽조각 '+parts()+'개',result.crafted);
   refresh();
  }catch(e){
   // A lost response must not charge a second fee.
   note.textContent=e.message;next.textContent='다시 확인';
  }finally{busy=false;next.disabled=back.disabled=false}
 };
 return {preload,paint,sync,introduce};
}
