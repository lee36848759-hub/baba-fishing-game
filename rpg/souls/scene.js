// The final two destinations share a guide, but only the server awards the quest.
const SoulsScene=(()=>{
 'use strict';
 const {sin,cos,PI,min,max}=Math,turn=2*PI;
 const images={},paths={
  sky:'rpg/souls/sky.webp',angel:'rpg/souls/michael.webp',storm:'rpg/nasr/sea.webp',
  shore:'rpg/scene-hd/fishing.webp',crowd:'rpg/souls/crowd.webp',seri:'rpg/witch/house.webp'
 };
 const asset=id=>images[id]??=BabaArt.image(paths[id]);
 function preload(spot='lostSouls'){
  if(spot==='lostSouls'){asset('sky');asset('angel')}
  if(spot==='homecoming'){asset('crowd');asset('seri');asset('shore')}
 }
 function cover(c,img,w,h,focal=.5){
  if(!BabaArt.ready(img))return;
  const iw=img.naturalWidth,ih=img.naturalHeight,fit=max(w/iw,h/ih);
  const sx=(iw-w/fit)*focal,sy=(ih-h/fit)*.44;
  c.drawImage(img,sx,sy,w/fit,h/fit,0,0,w,h);
  return {sx,sy,fit,iw,ih};
 }
 function light(c,x,y,r,color){
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
 }
 function angel(c,w,h,t,portrait=false){
  const img=asset('angel');
  if(!BabaArt.ready(img))return;
  const ratio=img.naturalWidth/img.naturalHeight;
  const height=portrait?min(1.4*h,.82*w/ratio):min(.48*h,.395*w/ratio);
  const x=w*(portrait?.5:.785),y=h*(portrait?1.38:.575)+.012*height*sin(1.65*t);
  c.save();light(c,x,y-height*.7,height*.55,'#fff5baed');
  c.translate(x,y);c.drawImage(img,-height*ratio*.5,-height,height*ratio,height);
  c.restore();
 }
 function draw(c,w,h,time,{fight=false,reduced=false,phase}={}){
  const t=reduced?0:time,size=min(w,h);
  // Keep the sun above Michael's halo when the wide plate is cropped in portrait.
  const view=cover(c,asset('sky'),w,h,.77);
  if(!view){
   const g=c.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#72b9dd');g.addColorStop(.51,'#fff1c6');g.addColorStop(1,'#deb8a0');
   c.fillStyle=g;c.fillRect(0,0,w,h);
  }
  c.save();
  if(!fight&&phase!=='outcome')angel(c,w,h,t);
  // Warm motes rise above the cloud bank, keeping the line and fish readable.
  for(let i=0;i<36;i++){
   const u=(i*.618+t*(.025+.006*(i%5)))%1;
   const x=((i*.373+.024*cos(u*turn+i))%1)*w,y=h*(.99-.84*u);
   const r=size*(.0018+.0008*(i%4));
   c.globalAlpha=sin(PI*u)**2*(fight?.35:.82);
   c.fillStyle=i%4?'#fffdeb':'#f5b550';
   c.beginPath();c.ellipse(x,y,r,r*.43,i+t*.85,0,turn);c.fill();
   if(!(i%6)){
    c.beginPath();c.ellipse(x,y,.23*r,2.7*r,i+t*.85,0,turn);c.fill();
   }
  }
  c.restore();
  return {...(view||{sx:0,sy:0,fit:1,iw:w,ih:h}),horizon:.424*h,castY:.565*h,castX:.50*w,
   deckY:.89*h,anglerHeight:min(.62*h,.55*w)};
 }
 // A perspective circle on the water. The moving marks rotate in the plane
 // of the surface, not in screen space.
 function rune(c,x,y,r,t){
  c.save();c.translate(x,y);c.scale(1,.27);
  light(c,0,0,r*1.4,'#d4abffcc');
  c.lineWidth=max(1,r*.025);c.strokeStyle='#7350d3d4';
  for(const radius of [1,.92,.68]){
   c.beginPath();c.arc(0,0,r*radius,0,turn);c.stroke();
   c.strokeStyle='#fff5ffec';
  }
  c.rotate(t*.27);
  c.lineWidth=max(1,r*.012);c.strokeStyle='#ecd7ff';
  for(let i=0;i<12;i++){
   c.rotate(PI/6);
   c.beginPath();c.moveTo(.7*r,0);c.lineTo(.8*r,-.048*r);c.lineTo(.9*r,0);
   c.lineTo(.8*r,.048*r);c.closePath();c.stroke();
   if(i%2)continue;
   c.beginPath();c.moveTo(.68*r,0);c.lineTo(-.34*r,.589*r);c.stroke();
  }
  c.restore();
 }
 function seri(c,x,y,r,t){
  const img=asset('seri');
  if(!BabaArt.ready(img))return;
  c.save();c.translate(x,y+.075*r*sin(1.7*t));
  light(c,0,0,r*1.56,'#dfa0ffed');
  c.beginPath();c.arc(0,0,r,0,turn);
  c.save();c.clip();
  // The portrait comes from Seri's own workshop painting.
  c.drawImage(img,481,53,597,597,-r,-r,2*r,2*r);
  const lens=c.createRadialGradient(0,0,r*.47,0,0,r);
  lens.addColorStop(0,'transparent');lens.addColorStop(.79,'#8538dd4f');lens.addColorStop(1,'#bbd6ffde');
  c.fillStyle=lens;c.fillRect(-r,-r,2*r,2*r);c.restore();
  c.lineWidth=max(1.5,r*.045);c.strokeStyle='#f0e1ff';c.stroke();
  c.beginPath();c.arc(-.035*r,-.035*r,.81*r,PI*1.14,PI*1.38);c.stroke();
  c.restore();
 }
 function villagers(c,w,h,view,t,won){
  const img=asset('crowd');
  if(!BabaArt.ready(img))return;
  // Follow the edge of the original wooden pier as its camera crops in.
  const {iw,ih,sx,sy,fit}=view;
  const ratio=img.naturalWidth/img.naturalHeight;
  for(let i=0;i<2;i++){
   const depth=i?.875:.813,ground=min(.88*h,(depth*ih-sy)*fit);
   const inset=.327-.28*(depth-.735)/.266;
   const edge=i?w-((1-inset)*iw-sx)*fit:(inset*iw-sx)*fit;
   const left=max(-w*.012,edge),width=min(.34*h*ratio,(i?.373:.318)*w,(i?.434:.383)*w-left);
   if(width<1)continue;
   const height=width/ratio,jump=won?height*.067*max(0,sin(t*8+i*2)):0;
   c.save();
   if(!i){c.translate(2*left+width,0);c.scale(-1,1)}
   else c.translate(w-width-2*left,0);
   c.fillStyle='#38223266';c.beginPath();c.ellipse(left+.5*width,ground-.01*height,width*.48,height*.033,0,0,turn);c.fill();
   c.drawImage(img,left,ground-height-jump,width,height);
   c.restore();
  }
 }
 function home(c,w,h,time,view,{fight=false,reduced=false,won=false,phase='menu'}={}){
  if(!view)return;
  const t=reduced?0:time,unit=min(w,h);
  // Match the original spot's cast target at 80% of the distance from the horizon.
  view.castY=(view.ih*.565-view.sy)*view.fit;
  view.castX=w*.61;
  view.stanceX=w*.43;
  const target=(view.ih*(.474+.8*(.565-.474))-view.sy)*view.fit;
  rune(c,view.castX,max(.13*h,min(.73*h,target)),unit*(fight?.097:.127),t);
  if(fight)return;
  villagers(c,w,h,view,t,won&&!reduced);
  // In portrait play the sound, pause and exit buttons occupy the upper right.
  if(phase!=='menu'&&w<h)seri(c,w*.566,h*.268,w*.094,t);
  else seri(c,w*.785,h*.236,min(.106*w,.119*h),t);
  if(won){
   c.save();
   for(let i=0;i<62;i++){
    const f=(t*(.27+.03*(i%5))+i*.617)%1;
    c.fillStyle=['#fff1a4','#f39f64','#ad77e7','#fefbdf'][i%4];
    const size=max(2,unit*.008);
    c.beginPath();c.ellipse(w*((.733*i+.028*sin(9*f+i))%1),h*f,size,size*.36,i+6*t,0,turn);c.fill();
   }
   c.restore();
  }
 }
 // Prologue in the story window, before the player sees the cloud sea.
 function squall(c,w,h,t){
  cover(c,asset('storm'),w,h);
  const fog=c.createLinearGradient(0,0,0,h);
  fog.addColorStop(0,'#17293dc9');fog.addColorStop(.52,'#bac5cec7');fog.addColorStop(1,'#26384b69');
  c.fillStyle=fog;c.fillRect(0,0,w,h);
  c.save();c.lineCap='round';
  for(let i=0;i<90;i++){
   const u=i/90,r=w*(.02+.35*(1-u)**3),x=w*(.56+.047*sin(5*u+.55*t)),y=h*(.01+.67*u);
   c.strokeStyle=i%4?'#25384e43':'#edf3ff39';c.lineWidth=1+h*.028;
   const start=i*.052+3.8*t;
   c.beginPath();c.ellipse(x,y,r,.16*r,-.084,start,start+PI*(i%3?1.9:1.1));c.stroke();
  }
  for(let i=0;i<31;i++){
   const f=(i*.273+t*.67)%1;
   c.strokeStyle='rgba(244,249,255,'+(1-f)*.56+')';c.lineWidth=1+h*.006;
   c.beginPath();c.ellipse(w*.529,h*(.685-.1*f),w*(.025+.09*f),h*.022,-.06,i+t*6,i+t*6+1.2);c.stroke();
  }
  c.restore();
 }
 const intros={
  lostSouls:[
   ['짙은 안개','빈 나스르와 작별하고 북극성을 따라가던 밤, 갑자기 짙은 안개가 끼었다. 멀리서 물기둥이 솟구치더니 순식간에 배를 덮쳤다. “토네이도다!”','storm'],
   ['구름 위로','배가 가라앉았다. 바다에 빠지기 직전 날개가 활짝 펴졌다. 서로 손을 맞잡은 우리는 거센 회오리를 타고 구름 위로 솟아올랐다.','sky'],
   ['대천사 미카엘','“사람이 어떻게 여기까지 왔죠? 아, 등에 날개가 있군요!” 태양 옆에서 우리를 돌아보던 미카엘이 한숨을 내쉬었다.','angel'],
   ['대천사 미카엘','“구름 속에 천사의 묵주를 떨어뜨렸어요. 아무리 찾아도 보이질 않아요.” 그때 구름 속에서 은빛 꼬리가 펄쩍 뛰었다. “저희가 낚아 드릴게요!”','angel']
  ],
  homecoming:[
   ['3년 만의 귀향','미카엘의 손끝이 지도를 짚자 익숙한 풍차 소리가 들려왔다. 고향이었다. 마을 사람들에게 보석과 장신구를 하나씩 보여 주며 3년 동안 겪은 일을 밤새 들려주었다.','shore'],
   ['다시 낚시터로','“구름 속에서도 물고기를 낚았다고? 그럼 우리한테도 한번 보여 줘!” 아침부터 온 마을 사람들이 부두에 모여들었다.','pier'],
   ['꼬마 마녀 세리','“내가 너희를 도와줄게! 자, 마법진 안에 낚싯줄을 던져 봐. 여행 내내 만났던 물고기들이 여기에 다 모일 거야!”','seri']
  ]
 };
 let sync=()=>{},introduce=async()=>true;
 function setup({refresh,member=()=>'',available=()=>true}={}){
  const $=id=>document.getElementById(id);
  if($('soulGuide'))return;
  const tap=document.createElement('button');
  tap.id='soulGuide';tap.type='button';tap.hidden=true;
  tap.setAttribute('aria-haspopup','dialog');tap.setAttribute('aria-controls','soulStory');
  $('islandStage').append(tap);
  const dialog=document.createElement('dialog');
  dialog.id='soulStory';dialog.setAttribute('aria-labelledby','soulSpeaker');
  dialog.setAttribute('aria-describedby','soulLine');
  dialog.innerHTML=`
   <canvas width="832" height="426" aria-hidden="true"></canvas>
   <section>
    <small></small><h2 id="soulSpeaker"></h2><p id="soulLine"></p>
    <p role="status"></p>
    <footer><button type="button" class="later">나중에</button><button type="button" class="next" autofocus>다음</button></footer>
   </section>`;
  const style=document.createElement('style');
  style.textContent=`
   #soulGuide[hidden],#soulStory [hidden]{display:none!important}
   #soulGuide{position:absolute;left:78.5%;top:57.5%;transform:translateX(-50%);min-height:34px;
    width:max-content;max-width:40%;padding:6px 11px;pointer-events:auto;touch-action:manipulation;
    border:1px solid #fff1b1;border-radius:8px;background:linear-gradient(#2b5476,#132e50);
    box-shadow:0 1px 4px #23161a99,inset 0 0 0 2px #142036;color:#fff3cc;font:600 13px/1.3 "Board Body",sans-serif;
    word-break:keep-all;text-shadow:0 1px 2px #201725}
   #soulGuide::before{content:'';position:absolute;bottom:100%;left:0;width:100%;height:clamp(42px,16vmin,180px)}
   #soulGuide[data-spot=homecoming]{top:36%;background:linear-gradient(#663d91,#31245a)}
   #soulGuide[data-state=pending]{color:#462714;text-shadow:none;background:linear-gradient(#fff2b0,#efac4b);box-shadow:0 0 12px #ffe798}
   #soulStory{padding:0;width:min(435px,93vw);max-height:90dvh;overscroll-behavior:contain;overflow:auto;text-align:left;
    background:linear-gradient(150deg,#173753,#14233f 76%,#241835);border:2px solid #dcc07e;border-radius:16px;
    box-shadow:0 12px 36px #0009;color:#fff6df;font:400 16px/1.62 "Board Body",system-ui,sans-serif;word-break:keep-all}
   #soulStory::backdrop{background:#09132cba}
   #soulStory canvas{display:block;width:100%;height:auto;border-bottom:1px solid #c4ab73;background:#395a7c}
   #soulStory section{padding:16px 20px 19px}
   #soulStory small{color:#abddf4;font-size:13px}
   #soulStory h2{font:400 24px/1.3 "Board Heading",system-ui,sans-serif;margin:4px 0 10px;color:#ffe3a2}
   #soulStory p{margin:0}
   #soulStory [role=status]:not(:empty){margin-top:10px;color:#acdff2;font-size:14px;white-space:pre-line}
   #soulStory footer{display:flex;gap:8px;margin-top:18px}
   #soulStory button{min-height:43px;border:1px solid #a4b8d0;background:#11213a;border-radius:8px;box-shadow:none;padding:8px 12px;
    font:600 14px/1.35 "Board Body",sans-serif;color:#f6f6ff}
   #soulStory .next{flex:1;background:linear-gradient(#ffe6a7,#e8ac58);color:#3b2309;border-color:#f4dfa7}
   @media(orientation:landscape) and (max-height:550px){
    #soulStory[open]{display:grid;width:min(93vw,800px);grid-template-columns:43% 1fr;align-items:center}
    #soulStory canvas{border:0}
    #soulStory section{padding:14px}
    #soulStory p{font-size:14px}
    #soulStory footer{margin-top:10px}
   }`;
  document.head.append(style);document.body.append(dialog);
  const el=q=>dialog.querySelector(q),next=el('.next'),later=el('.later'),note=el('[role=status]');
  const canvas=el('canvas'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const seen=new Set();
  const ownerKey=spot=>['baba-story',spot,BABA.testPlay?'test':member(),BABA.hero()?.hero].join(':');
  let spot,owner,resolveIntro,step,mode,frame,previous='',busy=false,request;
  function illustrate(kind){
   cancelAnimationFrame(frame);
   let last=-1;
   const paint=stamp=>{
    if(!dialog.open)return;
    if(stamp-last<34&&last>=0){frame=requestAnimationFrame(paint);return}
    last=stamp;
    const t=reduce.matches?0:stamp/1000;
    c.fillStyle='#426589';c.fillRect(0,0,w,h);
    if(kind==='storm')squall(c,w,h,t);
    if(kind==='sky'||kind==='angel'){
     cover(c,asset('sky'),w,h);
     if(kind==='angel')angel(c,w,h,t,true);
    }
    if(kind==='shore'||kind==='pier'){
     const v=cover(c,asset('shore'),w,h);
     if(v&&kind==='pier')villagers(c,w,h,v,t,false);
    }
    if(kind==='seri')cover(c,asset('seri'),w,h);
    const moving=!reduce.matches&&['storm','angel'].includes(kind);
    if(moving||Object.values(images).some(img=>!img.complete||img.naturalWidth&&!BabaArt.ready(img)))
     frame=requestAnimationFrame(paint);
   };
   frame=requestAnimationFrame(paint);
  }
  function show(kind,title,words,picture,label,help=''){
   mode=kind;
   el('small').textContent=(spot==='lostSouls'?'29. 잃어버린 영혼':'30. 집으로')+
    (kind==='intro'?'   ·   '+(step+1)+' / '+intros[spot].length:'');
   el('h2').textContent=title;el('#soulLine').textContent=words;note.textContent=help;
   later.hidden=kind!=='claim'&&kind!=='intro';
   later.textContent=kind==='intro'?'건너뛰기':'나중에';
   next.textContent=label;
   if(!dialog.open)dialog.showModal();
   illustrate(picture);
   next.focus({preventScroll:true});dialog.scrollTop=0;
  }
  function close(ok=false){
   cancelAnimationFrame(frame);
   const done=resolveIntro;resolveIntro=null;
   dialog.close();done?.(ok);
  }
  function remember(){
   seen.add(owner);
   try{if(!BABA.testPlay)localStorage.setItem(owner,'1')}catch{}
  }
  function introPage(){
   const [speaker,words,picture]=intros[spot][step];
   const last=step===intros[spot].length-1;
   const help=spot==='lostSouls'?'구름 속에서 천사의 묵주를 찾아 미카엘에게 돌려주세요.':'도감과 아이템은 각 어종의 원래 포인트를 따릅니다.';
   show('intro',speaker,words,picture,last?(resolveIntro?'낚시 준비':'확인'):'다음',last?help:'');
  }
  function valid(){
   return owner===ownerKey(spot)&&$('location').value===spot&&available();
  }
  function guide(){
   const hero=BABA.hero();
   if(spot==='homecoming'){
    const info=RPG.hasPolarSeal(hero)?(RPG.canSummon(hero)?'별의 인도 · 오늘 보스를 한 번 소환할 수 있어.':'오늘은 이미 별의 인도를 사용했어.'):
     RPG.isMaster(hero)?'마스터 칸에 북극성의 증표를 장착해 봐.':'Lv.200에 1~29번 어종도감을 모두 완성하면 마스터가 돼.';
    show('done','꼬마 마녀 세리','“마법진에 낚싯줄을 던져 봐. 전에는 먼바다까지 나가야 만날 수 있던 물고기와 보스들이 여기서도 나타날 거야!”','seri','확인',
     '도감과 보상은 원래 포인트를 따릅니다. 일회성 의뢰 보상은 제외됩니다.\n'+info);
   }else if(hero.soulQuest==='pending'){
    if(RPG.canFinishJourney(hero))show('claim','대천사 미카엘','“찾아오셨군요! 그 빛은 틀림없이 제 묵주예요. 여러분이 돌아갈 곳을 알 수 있게 지도와 나침반도 보여 주시겠어요?”','angel','묵주 돌려주기','로빈슨의 지도와 나침반은 그대로 보관됩니다.');
    else show('done','대천사 미카엘','“안전하게 집으로 보내 드리고 싶어요. 돌아갈 곳을 알려 줄 지도와 나침반이 필요합니다.”','angel','확인','천사의 묵주를 보관 중입니다. 거대 무역항에서 로빈슨 선장에게 지도와 나침반을 받으세요.');
   }else if(hero.soulQuest==='claimed'){
    show('done','대천사 미카엘','“묵주를 찾아 줘서 고마워요. 여러분의 고향이 저 아래로 보이네요.”','angel','확인','의뢰 완료 · Lv.199부터 ‘집으로’에서 출조할 수 있습니다.');
   }else introPage();
  }
  function begin(key){
   spot=key;owner=ownerKey(spot);step=0;
  }
  introduce=key=>{
   if(!Object.hasOwn(intros,key))return Promise.resolve(true);
   if(dialog.open||busy||!BABA.hero())return Promise.resolve(false);
   begin(key);
   if(seen.has(owner)||(key==='lostSouls'&&BABA.hero().soulQuest))return Promise.resolve(true);
   try{if(!BABA.testPlay&&localStorage.getItem(owner)==='1')return Promise.resolve(true)}catch{}
   return new Promise(resolve=>{resolveIntro=resolve;introPage()});
  };
  tap.onclick=()=>{
   const key=$('location').value;
   if(!available()||busy||dialog.open||!Object.hasOwn(intros,key)||!BABA.hero())return;
   begin(key);
   const lock=RPG.pointLevelLock(BABA.hero(),key);
   if(lock){show('done',key==='lostSouls'?'대천사 미카엘':'꼬마 마녀 세리',lock,key==='lostSouls'?'angel':'seri','확인');return}
   guide();
  };
  sync=(key,visible)=>{
   const hero=visible&&Object.hasOwn(intros,key)&&available()&&BABA.hero();
   const state=hero?key==='lostSouls'?hero.soulQuest||'intro':'home':'';
   const identity=state?key+':'+state:'';
   if(previous===identity)return;
   previous=identity;tap.hidden=!state;
   if(!state)return;
   tap.dataset.spot=key;tap.dataset.state=state;
   tap.textContent=state==='home'?'세리':state==='pending'?'묵주 돌려주기':state==='claimed'?'미카엘 · 완료':'미카엘';
  };
  later.onclick=()=>{
   if(busy)return;
   if(mode==='intro'&&valid()){remember();close(true)}
   else close();
  };
  dialog.oncancel=e=>{e.preventDefault();if(!busy)close()};
  next.onclick=async()=>{
   if(busy)return;
   if(!valid()){close();return}
   if(mode==='intro'){
    if(++step<intros[spot].length){introPage();return}
    remember();close(true);return;
   }
   if(mode==='receipt'){
    close();
    const target=$('location');
    target.value='homecoming';target.dispatchEvent(new Event('change',{bubbles:true}));return;
   }
   if(mode!=='claim'){close();return}
   const id=BABA.hero().hero;
   if(request?.owner!==owner)request={owner,order:{op:'returnRosary',id,expectedHero:id,requestId:crypto.randomUUID()}};
   busy=true;next.disabled=later.disabled=true;next.textContent='확인 중…';
   try{
    await BABA.api('rpg',request.order);
    if(!valid()){close();return}
    if(BABA.hero()?.soulQuest!=='claimed')throw Error('묵주 반환 기록을 확인해 주세요.');
    request=null;refresh?.();
    show('receipt','대천사 미카엘','“고마워요. 이제 여러분을 집으로 보내 드릴게요.” 미카엘이 지도를 펼치고 나침반을 맞췄다. “여기군요. 저 풍차가 보이나요?”','shore','집으로 돌아가기','의뢰 완료 · ‘집으로’는 Lv.199부터 출조할 수 있습니다.');
   }catch(e){
    note.textContent=e.message;next.textContent='다시 확인';
   }finally{busy=false;next.disabled=later.disabled=false}
  };
 }
 return {draw,home,preload,setup,sync:(...args)=>sync(...args),introduce:key=>introduce(key)};
})();
