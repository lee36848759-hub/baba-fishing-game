const BABA = (() => {
 const $=id=>document.getElementById(id), store='baba.rpg.local.1', assets={}, labels={rod:'로드',reel:'릴',jig:'지그',acc:'장신구'};
 for(const key of ['toyS','toyB','metalS','metalB',...Object.keys(RPG.goods).filter(k=>k.startsWith('reel')),...Object.keys(RPG.heroes),...Object.keys(RPG.goods).filter(id=>/^[aj]\d/.test(id))]){
  const img=new Image();img.src='rpg/art/'+key+'.webp'+(/^j[0-4]$/.test(key)?'?v=metal-jigs':/^a[0-6]$/.test(key)?'?v=transparent1':'');assets[key]=img;
 }
 for(const [id,g] of Object.entries(RPG.goods))if(g.art||g.type==='reel'&&g.treasure)assets[id]=assets[g.art||'reelS9'];
 assets.rustReel=assets.reelS0;
 const breadArt=Object.fromEntries([...Object.keys(RPG.breads),...Object.keys(RPG.events)].map((id,i)=>{
  const art='bread-'+id;
  const base=['#a55b28','#bb7033','#a46632','#a45c35','#be793d','#9e5734'][i%6];
  const mark={
   plain:'<circle cx="75" cy="45" r="12" fill="#287d53"/><path d="M75 38v14m-7-7h14" stroke="white" stroke-width="3"/>',
   power:'<circle cx="75" cy="45" r="12" fill="#a73236"/><path d="m76 35-8 12h6l-1 8 9-12h-6z" fill="#ffe282"/>',
   luck:'<circle cx="75" cy="45" r="12" fill="#6944a0"/><path d="m75 35 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff0a8"/>'
  }[id]||'<circle cx="75" cy="45" r="12" fill="#216b87"/><path d="m69 47 6-6 6 6m-12 5 6-6 6 6" fill="none" stroke="white" stroke-width="2"/>';
  const top=['#f7b969','#ffd17a','#ffc968','#f3a774'][i%4];
  const shape=i%3===0?'M14 50C13 37 25 26 48 26s36 11 35 24c0 10-13 15-35 15s-34-5-34-15Z':i%3===1?'M14 52Q13 30 31 28q14-10 29-1 21 2 23 24-1 12-35 13-32 0-34-12Z':'M11 52Q17 33 47 28q32-3 40 18l-3 10-13-5-9 9-15-7-13 10-13-9Z';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 16 96 56"><path fill="'+base+'" stroke="#653314" stroke-width="2" d="'+shape+'"/><path d="M25 44q8-13 20-6m-7 5q10-13 22-6m-6 5q10-10 17-4" fill="none" stroke="'+top+'" stroke-width="5" stroke-linecap="round"/>'+mark+'</svg>';
  assets[art]={src:'data:image/svg+xml,'+encodeURIComponent(svg)};return [id,art];
 }));
 let crewOrigin='main';
 let lastRevision=-1;
 let state=RPG.fresh(),section='crew',category='rod',slot=0,style='S',picker=false,busy=false;
 const local=document.documentElement.dataset.preview==='true';
 const hero=()=>RPG.current(state);
 const name=id=>RPG.goods[id]?.name||'';
 function day(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10)}
 function thumbnail(id,g){
  if(id==='rustRod')g={type:'rod',rank:0,diameter:.82,blank:'#864b2e',trim:'#b7683d'};
  if(g.type==='reel'||g.art)return id;
  if(g.type!=='rod')return id;
  if(assets[id])return id;
  const cv=document.createElement('canvas');cv.width=108;cv.height=134;
  const pen=cv.getContext('2d');pen.translate(17,120);pen.rotate(-.98);
  const length=114+g.rank*.8;
  function stroke(color,width,x1,y1,x2,y2){pen.strokeStyle=color;pen.lineWidth=width;pen.beginPath();pen.moveTo(x1,y1);pen.lineTo(x2,y2);pen.stroke()}
  pen.lineCap='round';
  if(id==='starterRod'){
   stroke('#80512d',5,0,0,35,0);stroke('#b98243',3,33,0,86,1);stroke('#dcb77b',2,85,1,119,0);
   for(const x of [8,19,31])stroke('#574337',2,x,-2,x,2);
   stroke('#e7ddbb',1,117,1,98,12);assets[id]={src:cv.toDataURL()};return id
  }
  stroke('#111c24',6,0,0,35,0);stroke('#b1a181',3,10,0,26,0);
  stroke('#aebfc9',3.4,30,0,length,0);stroke(g.blank,2.5*g.diameter,30,0,length,0);
  for(const wrap of [9,26,34,41,62,81,97])stroke(g.trim,1.6,wrap,-1.6,wrap,1.6);
  stroke('#232c33',4,2,0,12,0);stroke(g.trim,2.1,25,0,29,0);
  for(const x of [41,62,81,97,length-4]){const side=g.style==='B'?-1:1;pen.strokeStyle='#d1b578';pen.lineWidth=1.3;pen.beginPath();pen.ellipse(x,side*2,1.6,2.5,0,0,2*Math.PI);pen.stroke()}
  assets[id]={src:cv.toDataURL()};return id
 }
 // Grip positions are measured against each trimmed, front-facing character sprite.
 const cabinGrip={
  luffy:[.9283,.3314],zoro:[.9288,.3248],sanji:[.9237,.3214],nami:[.9251,.3320],
  robin:[192/206,136/487],usopp:[.9349,.2892],chopper:[.8362,.5567]
 };
 const portrait=$('cabinHero'),tackle=$('cabinTackle'),room=tackle.parentElement;
 let paintPending=false;
 function scheduleTackle(){
  if(section!=='bag'||$('rpgPanel').hidden||paintPending)return;
  paintPending=true;requestAnimationFrame(()=>{paintPending=false;paintTackle()})
 }
 function paintTackle(){
  const c=hero(),area=room.getBoundingClientRect(),frame=portrait.getBoundingClientRect();
  if(!area.width||!area.height||section!=='bag')return;
  const dpr=Math.min(devicePixelRatio||1,2);
  tackle.width=Math.round(area.width*dpr);tackle.height=Math.round(area.height*dpr);
  const ctx=tackle.getContext('2d');ctx.scale(dpr,dpr);
  if(!c||!portrait.complete||!portrait.naturalWidth)return;
  const scale=Math.min(frame.width/portrait.naturalWidth,frame.height/portrait.naturalHeight);
  const w=portrait.naturalWidth*scale,h=portrait.naturalHeight*scale,[gx,gy]=cabinGrip[c.hero];
  const x=frame.left-area.left+(frame.width-w)/2+w*gx,y=frame.bottom-area.top-h+h*gy;
  const rod=RPG.goods[c.rod],reel=RPG.goods[c.reel],bait=(reel?.style||rod?.style)==='B';
  const panel=$('rpgTitle').closest('.modal').getBoundingClientRect();
  const edge=panel.top>=area.bottom-12?area.width:panel.left-area.left;
  // Keep the blank aligned with the curled fingers even when the bag changes layout.
  const desired=h*.76*(rod?.length||.93);
  const tipRise=Math.max(1,Math.min(desired,y-12));
  const tipRun=Math.min(tipRise*.42,edge-x-Math.max(10,h*.027));
  const angle=Math.atan2(-tipRise,tipRun),cos=Math.cos(angle),sin=Math.sin(angle);
  const len=Math.hypot(tipRise,tipRun);
  const tipX=x+len*cos,tipY=y+len*sin;
  function line(x1,y1,x2,y2,color,width){
   ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.lineCap='round';
  const thickness=Math.max(2,h*.007)*(rod?.diameter||.95),blank=rod?.blank||'#9d6f3b',trim=rod?.trim||'#e0b574';
  line(-h*.13,0,len*.51,0,blank,thickness);
  line(len*.50,0,len*.84,-1,blank,thickness*.70);line(len*.83,-1,len,-1,blank,thickness*.43);
  const gripWidth=Math.max(2.8,h*.013),seat=h*(bait?.020:.004);
  line(-h*.13,0,seat+h*.034,0,rod?'#282b2a':'#805531',gripWidth);
  line(-h*.127,-gripWidth*.19,h*.082,-gripWidth*.19,rod?'#555652':'#bc8c52',gripWidth*.30);
  line(-h*.132,0,-h*.124,0,'#382b20',gripWidth*1.10);
  const side=bait?-1:1;
  for(const ratio of [.26,.48,.66,.82,.97]){
   const r=Math.max(1,h*.007*(1-ratio*.65));
   ctx.beginPath();ctx.ellipse(len*ratio,side*r,r*.65,r,0,0,Math.PI*2);ctx.strokeStyle=trim;ctx.lineWidth=1;ctx.stroke()
  }
  const img=assets[c.reel]||assets[bait?'toyB':'toyS'];
  let thumbRest;
  if(img?.naturalWidth){
   const size=h*(c.hero==='chopper'?.077:bait?.095:.084);
   thumbRest=FightRig.cabinReel(ctx,{img,bait,reel:c.reel,artKey:!c.reel?(bait?'toyB':'toyS'):RPG.goods[c.reel]?.treasure?'reelS9':c.reel},seat,side*gripWidth*.44,size);
  }
  // Lock the reel foot to the same seat as the rod. The portrait in front
  // naturally masks the section of handle inside the hand.
  const halfFoot=h*.019;
  line(seat-halfFoot,side*gripWidth*.39,seat+halfFoot,side*gripWidth*.39,'#454647',gripWidth*.55);
  for(const collar of [seat-halfFoot,seat+halfFoot]){
   line(collar,-gripWidth*.48,collar,gripWidth*.58,rod?trim:'#bbab84',Math.max(1.2,h*.0036));
  }
  ctx.restore();
  const jig=assets[c.jig],drop=h*.17,jh=Math.max(13,h*({j0:.052,j1:.058,j2:.083,j3:.067,j4:.044}[c.jig]||.052));
  line(tipX,tipY-1,tipX-1,tipY+drop,'rgba(238,238,210,.90)',1);
  if(jig?.naturalWidth){const jw=jh*jig.naturalWidth/jig.naturalHeight;ctx.drawImage(jig,tipX-1-jw*.72,tipY+drop,jw,jh)}
  // Restore the original curled fingers over the seat, in portrait coordinates.
  // Each outline is relative to the grip, in units of 6% of the portrait height.
  const hand=h*.06;
  ctx.save();ctx.translate(x,y);ctx.scale(hand,hand);
  ctx.beginPath();
  if(c.hero==='chopper'){
   ctx.moveTo(-.57,-.13);ctx.bezierCurveTo(-.51,-.92,.55,-.99,.71,-.34);
   ctx.bezierCurveTo(.95,.31,.57,.85,-.17,.74);ctx.quadraticCurveTo(-.61,.60,-.57,-.13);
  }else{
   ctx.moveTo(-.47,-.14);ctx.quadraticCurveTo(-.44,-.72,-.12,-.70);
   ctx.bezierCurveTo(.08,-.82,.54,-.68,.59,-.43);
   ctx.quadraticCurveTo(.67,.13,.46,.43);ctx.quadraticCurveTo(.18,.73,-.26,.58);
   ctx.quadraticCurveTo(-.46,.40,-.47,-.14);
  }
  ctx.closePath();ctx.clip();ctx.drawImage(portrait,-w*gx/hand,-h*gy/hand,w/hand,h/hand);
  ctx.restore();
  if(thumbRest&&c.hero!=='chopper'){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   FightRig.drawThumb(ctx,c.hero,[gripWidth*.48,-gripWidth*.10],thumbRest,gripWidth*.99);
   ctx.restore();
  }
 }
 portrait.addEventListener('load',scheduleTackle);
 for(const [key,img] of Object.entries(assets))if(/^(reel|toy|j[0-4])/.test(key))img.addEventListener('load',scheduleTackle);
 const cabinObserver=new ResizeObserver(scheduleTackle);cabinObserver.observe(room);cabinObserver.observe(portrait);
 function medals(c){return Object.keys(waters).filter(k=>waters[k].every(n=>c.seen[k+'/'+n]))}
 function localOp(action,p){
  let s=JSON.parse(localStorage.getItem(store)||'null')||RPG.fresh();
  RPG.poolInventory(s);
  if(s.day!==day()){s.day=day();s.used=0}
  let out={};
  if(action==='lotteryStatus')out={lotteryCount:s.lotteryDay===s.day?s.lotteryCount||0:0,lotteryDay:s.day};
  if(action==='diceStatus')out={diceCount:s.diceDay===s.day?s.diceCount:0,diceDay:s.day};
  if(action==='portNews')out={news:s.portNews||[]};
  if(action==='port'){
   if(s.lastPort?.id===p.requestId)out=s.lastPort.result;
   else{
    const used=s.diceDay===s.day?s.diceCount||0:0;
    if(p.op==='dice'&&used>=10)throw Object.assign(Error('오늘 주사위 10판을 모두 사용했어.'),{code:'DICE_DAILY_LIMIT'});
    const purchased=s.lotteryDay===s.day?s.lotteryCount||0:0;
    if(p.op==='lottery'&&purchased+p.qty>10)throw Object.assign(Error('오늘 구매 가능한 복권 수량을 초과했어.'),{code:'LOTTERY_DAILY_LIMIT'});
    out=RPG.portTrade(s,p.op,p.choice,p.qty,s.day,Math.random);
    if(p.op==='lottery'){s.lotteryDay=s.day;s.lotteryCount=purchased+p.qty;out.lotteryCount=s.lotteryCount;out.lotteryDay=s.day}
    if(p.op==='dice'){s.diceDay=s.day;s.diceCount=used+1;out.diceCount=s.diceCount;out.diceDay=s.day}
    s.lastPort={id:p.requestId,result:out};
    const amount=p.op==='dice'?out.prize-p.qty:p.op==='lottery'?Math.max(...out.tickets):0;
    if(amount>=1000)s.portNews=[{nickname:'테스트',game:p.op,amount},...(s.portNews||[])].slice(0,5);
   }
  }
  if(action==='rpg')RPG.command(s,p.op,p.id,p.slot);
  if(action==='start'){
   let f=s.trips[p.playId];if(!f){if(s.used>=20+(s.ticketDay===s.day?s.ticketCount:0))throw Object.assign(Error('하루 20회를 모두 사용했습니다.'),{code:'DAILY_LIMIT_REACHED'});RPG.spendStamina(s,s.used,s.day,0);f=RPG.roll(s,p.location,waters,profiles,Math.random,medals(RPG.current(s)).includes(p.location));s.trips[p.playId]=f;s.used++;for(const key of Object.keys(s.trips).slice(0,-80))delete s.trips[key]}out={playId:p.playId,catch:f}
  }
  if(action==='saveCatch'){const f=s.trips[p.playId];if(!f)throw Error('기록을 찾을 수 없어요.');if(!f.landed){RPG.land(s,f);f.landed=true;const month=day().slice(0,7);s.history??={};const perHero=s.history[month]??={};const catches=perHero[f.hero]??={};const prev=catches[f.name];if(!prev||f.score>prev.score)catches[f.name]={species:f.name,weight_kg:f.kg,length_cm:f.cm,score:f.score,nickname:RPG.heroes[f.hero][0],hero:f.hero}}out.saved=true}
  if(action==='journal'){const c=RPG.current(s);out={nickname:c?RPG.heroes[c.hero][0]:'',caught:Object.keys(c?.seen||{}).map(k=>{const [location,species]=k.split('/');return {location,species}}),badges:c?medals(c):[],roster:Object.values(s.crew).map(h=>({nickname:RPG.heroes[h.hero][0],badges:medals(h)}))}}
  if(action==='leaderboard'){
   const rows=Object.values(s.history?.[p.month]||{}).flatMap(Object.values).sort((a,b)=>b.score-a.score);
   const mine=rows.filter(f=>f.hero===s.active);out={mine,top:rows.slice(0,10),speciesTop:rows.filter(f=>f.species===p.species).sort((a,b)=>b.weight_kg-a.weight_kg).slice(0,10),myOverall:mine.length?{...mine[0],rank:rows.indexOf(mine[0])+1}:null}
  }
  localStorage.setItem(store,JSON.stringify(s));return {...out,memberId:'device',version:5,limit:20,stamina:RPG.remaining(s,s.used,s.day,0),ticketCount:s.ticketDay===s.day?s.ticketCount:0,dailyLimit:20+(s.ticketDay===s.day?s.ticketCount:0),remaining:Math.max(0,20+(s.ticketDay===s.day?s.ticketCount:0)-s.used),day:s.day,ok:true,rpg:s}
 }
 async function request(action,p,remote){
  const data=local?await (navigator.locks?navigator.locks.request(store,()=>localOp(action,p)):localOp(action,p)):await remote();
  if(data.rpg&&(local||data.revision>=lastRevision)){lastRevision=data.revision??-1;state=data.rpg;refresh()}return data
 }
 function renderBreadQuota(){
  const quota=$('babaQuota'),c=hero();
  const dinner=$('mealNextTrip');
  if(dinner){const meal=c?.meal;dinner.hidden=!meal?.left;
   dinner.textContent=meal?.left?'해달비 · '+RPG.meals[meal.id][0]+' | '+RPG.meals[meal.id][1]+' +20% · 남은 출조 '+meal.left+'회':''}
  if(!quota||quota.dataset.remaining===undefined)return;
  const special=c?RPG.specialtyBread(c):null;
  const id=special||'plain',name=RPG.breads[id][0],stock=c?RPG.breadStock(c,id):0;
  const stamina=special?(RPG.buffTrips(c,id)||5)+'/5':quota.dataset.stamina?quota.dataset.stamina+'/20':'–';
  quota.textContent='오늘 남은 출조 '+quota.dataset.remaining+'/'+(quota.dataset.limit||20)+'회 · 스태미나 '+stamina+' · '+name+' '+stock+'개';
 }
 function refresh(){
  renderBreadQuota();
  const c=hero(),breadStatus=$('breadNextTrip');
  if(breadStatus){
   breadStatus.hidden=!c;breadStatus.replaceChildren();
   if(c){
    const special=RPG.specialtyBread(c);
    if(special){
     const line=document.createElement('span');
     line.textContent=RPG.breads[special][0]+' · '+(special==='luck'?'대어 확률 +50%':'파워후킹 성공률 +15%p');
     breadStatus.append(line);
    }
    for(const [id,[title,,,effect]] of Object.entries(RPG.events)){
     const count=RPG.benefit(c,id);
     if(!count)continue;
     const line=document.createElement('span');
     line.textContent=title+' 먹음 · 영구 강화 '+count+'/5 · '+effect+' (1개당)';
     breadStatus.append(line);
    }
    breadStatus.hidden=!breadStatus.childElementCount;
   }
  }
 $('rpgShop').textContent='상점 · 미정산 '+(c?.fish.length||0)+'마리';if(!$('rpgPanel').hidden)render()}
 async function act(op,id,where){if(busy)return;busy=true;try{await BABA.api('rpg',{op,id,slot:where,requestId:crypto.randomUUID()});if(['select','create','buyBread'].includes(op))await BABA.api('status');picker=false;
 const event=RPG.events[id],bread=RPG.breads[id];
 $('rpgMsg').textContent=op==='eatBread'
  ?(event?event[0]+' 사용 · 영구 적용: '+event[3]:bread[0]+' 사용 · 출조 5회 · '+bread[2])
  :'';
 if((op==='select'||op==='create')&&section==='crew'&&crewOrigin==='bag')open('bag')
 }catch(e){$('rpgMsg').textContent=e.message}finally{busy=false;render()}}
 const button=(text,fn,disabled=false)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.onclick=fn;return b};
 function render(){
 if(!document.getElementById('cabinAbilityCSS')){const style=document.createElement('style');style.id='cabinAbilityCSS';style.textContent=".cabinAbilityPanel{background:linear-gradient(145deg,#133842,#0a252e);border:1px solid #c7a66c;border-radius:12px;padding:9px;color:#f5ead0;text-align:left;margin:6px 0}.cabinAbilityHead{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px}.cabinAbilityHead strong{margin-left:auto;background:#3a245d;border:1px solid #bc8ae2;border-radius:7px;padding:4px 8px;color:#ffe28c}.cabinAbilityPanel button{padding:5px 8px!important;min-width:0!important;border-radius:6px!important;font-size:12px!important;box-shadow:none!important;background:#d4e9ef!important;color:#15343f!important}.cabinAbilityTable{display:grid;grid-template-columns:1.3fr repeat(4,minmax(0,1fr)) 1.2fr;align-items:stretch;font-size:clamp(10px,1vw,13px);border:1px solid #51717a;border-radius:7px;overflow:hidden}.cabinAbilityTable>span,.cabinAbilityTable>b{padding:5px 2px;border-bottom:1px solid #45616a;text-align:center;min-width:0;overflow-wrap:anywhere;display:flex;align-items:center;justify-content:center}.abilityLabel{background:#244650}.abilityGear{color:#8be68e}.abilityBread{color:#efabef}.abilityTotal{color:#ffdf77}.abilityControl{gap:3px}.abilityNote{display:block;margin-top:6px;font-size:11px;color:#c9dfe5}.cabinBreadGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:5px;font-size:12px;margin-top:6px;color:#efabef}.cabinBreadGrid span{padding:5px;background:#ffffff08;border-radius:4px}@media(max-width:600px){.cabinAbilityPanel{padding:5px}.cabinAbilityTable{font-size:10px}.cabinAbilityPanel button{padding:4px!important;font-size:10px!important}}";document.head.append(style);}
 
 const c=hero(),box=$('rpgRows'),tabs=$('rpgTabs');
 $('rpgPanel').dataset.section=section;
 const illustration=$('storeIllustration');
 const shopArt=section==='bakery'||section==='papa';
 illustration.hidden=!shopArt;
 if(shopArt&&illustration.dataset.shop!==section){
  illustration.dataset.shop=section;
  illustration.alt=section==='bakery'?'항구 제과점 내부':'피싱파파 매장 내부와 로고';
  illustration.src='rpg/scenes/'+section+'.webp?v=store-art4';
 }
 const actor=$('cabinHero');actor.parentElement.hidden=section!=='bag'||!c;
 $('rpgPanel').dataset.hero=c?.hero||'';
 if(section==='bag'&&c){if(actor.parentElement.dataset.hero!==c.hero){actor.src='rpg/front/'+c.hero+'.webp?v=grip2';actor.parentElement.dataset.hero=c.hero}}
 scheduleTackle();box.replaceChildren();tabs.replaceChildren();box.classList.toggle('displayCase',section==='bag'&&!!c);box.classList.toggle('heroPicker',section==='crew'&&(!c||picker));
 $('rpgTitle').textContent=({crew:'내 캐릭터',bag:'통나무집 공용 보관함',shop:'항구 낚시 상점',bakery:'제과점',papa:'피싱파파'})[section];$('rpgSub').textContent=c?RPG.heroes[c.hero][0]+' · Lv.'+RPG.level(c)+' · 공용 '+c.coins.toLocaleString()+'코인':'첫 낚시꾼을 골라 주세요';
 function row(title,sub,actions=[],image){const r=document.createElement('article');if(image&&assets[image]){const img=new Image();img.src=assets[image].src;img.alt='';if(image==='rustReel')img.style.filter='sepia(.85) saturate(.72) brightness(.77)';r.append(img)}const d=document.createElement('div');d.className='rpgDetail';const t=document.createElement('b'),small=document.createElement('small');t.textContent=title;small.textContent=sub;d.append(t,small);r.append(d,...actions);box.append(r)}
 if(section==='crew'){
  $('rpgTitle').textContent='캐릭터 선택';
  if(crewOrigin==='bag')tabs.append(button('보관함으로',()=>open('bag')));
  for(const h of Object.keys(state.crew)){const x=state.crew[h];row(RPG.heroes[h][0]+' · Lv.'+RPG.level(x),x.count+'마리',[button(h===state.active?'선택됨':'선택',()=>act('select',h),h===state.active)],h)}
  if(c&&Object.keys(state.crew).length<Object.keys(RPG.heroes).length)tabs.append(button(picker?'생성 목록 닫기':'＋ 새 캐릭터 만들기',()=>{picker=!picker;render()}));
  if(picker||!c){$('rpgSub').textContent='캐릭터 '+Object.keys(state.crew).length+' / '+Object.keys(RPG.heroes).length+' · 코인과 보관함은 계정 공유';for(const [h,[n,k,w,t]] of Object.entries(RPG.heroes))if(!state.crew[h])row(n,'후킹 '+k+' · 릴링 '+w+' · 버티기 '+t+'초',[button('육성 시작',()=>act('create',h))],h)}

  return
 }
 if(!c){row('캐릭터를 먼저 생성해 주세요.','',[button('캐릭터 선택',()=>open('crew'))]);return}
 if(section==='bag'){
  const change=button('다른 캐릭터 선택',()=>{open('crew','bag')});
  change.className='crewSwitch';$('rpgSub').append(change)
 }
 if(section==='bakery'){
  row('빵 보관 '+RPG.breadCount(c)+' / 100','일반 빵은 스태미나가 떨어지면 자동 사용');
  for(const [id,[title,price,effect]] of Object.entries(RPG.breads)){
   const limit=Math.min(100-RPG.breadCount(c),Math.floor(c.coins/price));
   const input=document.createElement('input');input.type='number';input.min=1;input.max=Math.max(1,limit);input.value=1;input.setAttribute('aria-label',title+' 구매 수량');
   row(title,effect+(id==='plain'?'':' · 출조 5회')+' · '+price+'코인 · 보유 '+RPG.breadStock(c,id),[input,button('구매',()=>act('buyBread',id,input.valueAsNumber),limit<1)],breadArt[id]);
  }
  for(const [id,[title,species,need,effect]] of Object.entries(RPG.events)){
   const progress=c.deposits?.[id]||0,index=c.fish.findIndex(f=>f.name===species);
   row(title,species+' '+progress+'/'+need+' · '+effect,[button('1마리 적립',()=>act('deposit',species,index),index<0||progress>=need),button('빵 받기',()=>act('claimBread',id),progress<need||RPG.breadCount(c)>=100)],breadArt[id]);
  }
  return;
 }
 if(section==='papa'){
  const banner=document.createElement('a');banner.className='papaBanner';banner.href='https://smartstore.naver.com/pa-pa';banner.target='_blank';banner.rel='noopener noreferrer';
  const logo=new Image();logo.src='rpg/scenes/papa-logo.png';logo.alt='';banner.append(logo,'피싱파파 스마트스토어 ↗');box.append(banner);
  row('피싱파파 사용권 '+(c.papaPasses||0)+'장','상품 구매 시 사용권 1장 소모');
  for(const tab of ['rod','reel','jig','sell']){const b=button(labels[tab]||'매입',()=>{category=tab;render()});b.classList.toggle('chosen',category===tab);tabs.append(b)}
  if(category==='sell'){
   const goods=Object.entries(RPG.goods);
   const groups=[
    ['보물 낚싯대',goods.filter(([,g])=>g.treasure&&g.type==='rod')],
    ['보물 릴',goods.filter(([,g])=>g.treasure&&g.type==='reel')],
    ['녹슨 장비',goods.filter(([,g])=>g.type==='scrap')],
    ['일반 장비',goods.filter(([id,g])=>!g.treasure&&g.type!=='acc'&&g.price&&c.bag[id])]
   ];
   for(const [title,items] of groups){
    if(!items.length)continue;
    const heading=document.createElement('h3');heading.textContent=title;box.append(heading);
    for(const [id,g] of items){
     const qty=c.bag[id]||0,price=Math.floor(g.price*.4);
     const holders=RPG.wearers(state,id);
     const detail='매입가 '+price.toLocaleString('ko-KR')+'코인 · 보유 '+qty+'개'+(holders.length?' · '+holders.map(h=>RPG.heroes[h.hero][0]).join(', ')+' 착용 중':'');
     row(g.name,detail,[button('판매',()=>act('papaSell',id),qty<=holders.length)],thumbnail(id,g));
    }
   }
   return;
  }
  for(const [id,g] of Object.entries(RPG.goods)){
   const qty=c.bag[id]||0;
   if(g.treasure||!g.price||g.type!==category)continue;
   const price=RPG.papaPrice(g);
   row(g.name,[g.effect,price+'코인',g.style==='B'?'베이트':g.style==='S'?'스피닝':''].filter(Boolean).join(' · '),[button('구매',()=>act('papaBuy',id),!!qty||!c.papaPasses||c.coins<price)],thumbnail(id,g));
  }
  return;
 }
 const groups=section==='shop'?['fish','rod','reel','jig','acc']:['status','rod','reel','jig','acc','bread'];
 for(const k of groups){const b=button(k==='fish'?'정산':k==='status'?'상태':k==='bread'?'빵':labels[k],()=>{category=k;render()});b.classList.toggle('chosen',category===k);tabs.append(b)}
 if(section==='bag'&&category==='bread'){
  for(const [id,[title,,effect]] of Object.entries({...RPG.breads,...Object.fromEntries(Object.entries(RPG.events).map(([id,[title,,,effect]])=>[id,[title,0,effect]]))})){
   const count=RPG.breadStock(c,id),event=RPG.events[id];
   const selected=(RPG.specialtyBread(c)||'plain')===id;
   const trips=RPG.buffTrips(c,id);
   const actions=event?[button('영구 강화',()=>act('eatBread',id),!count||RPG.benefit(c,id)>=5)]
    :[button(selected?'사용 중':'이 빵으로 교체',()=>act('selectBread',id),selected||id!=='plain'&&!count&&!trips)];
   const state=event?' · 영구 효과 '+RPG.benefit(c,id)+'/5':id==='plain'?' · 스태미나 0일 때 자동 사용':trips?' · 남은 스태미나 '+trips+'/5':' · 출조 5회 적용';
   row(title,effect+' · 보유 '+count+'개'+state,actions,breadArt[id]);
  }return;
 }
 if(section==='bag'){
  renderShelves(c,box,tabs);
  return
 }
 if(category==='fish'){const total=c.fish.reduce((v,f)=>v+f.price,0);row('미정산 '+c.fish.length+'마리',total.toLocaleString()+'코인',[button('일괄 정산',()=>act('settle'),!total)]);for(let i=c.fish.length-1;i>=0;i--){const f=c.fish[i];row(f.name,f.cm+'cm · '+f.kg+'kg · '+f.price+'코인',[button('이 물고기 판매',()=>act('sellFish',f.name,i))]);};return}
 if(['rod','reel'].includes(category)){
  for(const v of ['S','B'])tabs.append(button(v==='S'?'스피닝':'베이트',()=>{style=v;render()},style===v))
 }
 for(const [id,g] of Object.entries(RPG.goods)){if(g.type!==category||g.papa||g.treasure&&!c.bag[id]||g.style&&g.style!==style)continue;
 const count=c.bag[id]||0,on=RPG.equipped(c,id);
 const actions=[];if(!g.treasure)actions.push(button('구매',()=>act('buy',id),c.coins<g.price||g.type!=='acc'&&count>0));if(g.type!=='jig'&&count>RPG.wearers(state,id).length)actions.push(button('판매 '+Math.floor(g.price*.4),()=>act('sell',id)))
 const effect=g.type==='acc'?['큰 개체 확률 ×1.15','보스 출현 ×1.3','보물 발견 ×1.2','미등록 어종 ×1.5','정산액 +15%','후킹 거리 +10%','5마리당 성장 +1'][Number(id.slice(1))]:g.type==='jig'?jigEffect(id):g.type==='rod'?g.value+'g · 후킹 +'+g.rank*3:g.value+'cm/회전 · 릴링 +'+Math.round(g.rank*2+g.value/12);
 row(g.name,(g.brand&&!g.name.startsWith(g.brand)?g.brand+' · ':'')+effect+' · 보유 '+count+(section==='shop'?' · '+g.price.toLocaleString()+'코인':'')+(g.level>1?' · Lv.'+g.level:''),actions,thumbnail(id,g))
 }
 }
 function jigEffect(id){
  const standard={j0:'저층 외 어종 선택 가중치 ×1.15',j1:'저층 어종 선택 가중치 ×2',j2:'저층 외 어종 선택 가중치 ×2',j3:'균형형 · 어종별 가중치 보정 없음',j4:'최소 체장 30cm 미만 어종 선택 가중치 ×2'};
  return standard[id]||RPG.goods[id]?.effect||'';
 }
 function renderShelves(c,box,tabs){
  const level=RPG.level(c);
  const element=(tag,cls,value)=>{const e=document.createElement(tag);e.className=cls;if(value)e.textContent=value;return e};
  function shelf(title){
   const rack=element('section','gearRack');
   rack.setAttribute('aria-label',title);rack.append(element('h3','rackLabel',title));
   const grid=element('div','rackGrid');rack.append(grid);box.append(rack);return grid
  }
  function display(grid,title,imgKey,detail,fn,effect){
   const tile=fn?button('',fn):document.createElement('div');tile.className='gearTile';
   const stage=element('span','gearDisplay');
   if(imgKey){const img=new Image();img.src=assets[imgKey].src;img.alt='';stage.append(img)}
   else stage.append(element('span','emptyHook'));
   tile.append(stage,element('b','gearName',title));
   if(effect)tile.append(element('small','gearInfo',effect));
   tile.append(element('small','gearInfo',detail));grid.append(tile)
  }
  const starterRod=thumbnail('starterRod',{type:'rod',rank:0});
  const itemArt=id=>thumbnail(id,RPG.goods[id]);
  const changeTab=(key,i)=>{category=key;if(i!==undefined)slot=i;render()};
  if(category==='status'){
   const stats=RPG.stats(c),fight=RPG.fightStats(c),next=Math.ceil(level**2/3.55),start=Math.ceil((level-1)**2/3.55);
   const growth=element('div','cabinGrowth');
   growth.append(element('b','',level===60?'최고 레벨':'다음 레벨까지 '+(next-c.xp)+' 경험치'),element('span','','누적 '+c.count+'마리'));
   if(level<60){const bar=element('progress','heroProgress');bar.max=next-start;bar.value=c.xp-start;bar.setAttribute('aria-label','다음 레벨 진행도');growth.append(bar)}
   box.append(growth);
   const points=Math.max(0,level-1-c.stats.reduce((a,b)=>a+b,0));
   const panel=element('section','cabinAbilityPanel');
   const head=element('div','cabinAbilityHead');
   head.append(element('b','','능력치 정보'),element('strong','','성장 포인트 '+points+' P'),button('재분배',()=>act('reset'),busy));
   panel.append(head);
   const table=element('div','cabinAbilityTable');
   const bare={...c,rod:null,reel:null,slots:[null,null],breadEffects:{}};
   const base=RPG.stats(bare),withoutBread={...c,breadEffects:{}},baseFight=RPG.fightStats(bare),gearFight=RPG.fightStats(withoutBread);
   const pct=n=>Math.round(n*100)+'%';
   const delta=(n,unit='%p')=>{const v=Math.round(n*100);return (v>0?'+':'')+v+unit};
   const fields=[['후킹',base.hook,stats.hook,stats.hook,0],['릴링',base.wind,stats.wind,stats.wind,1],['드랙 방출',baseFight.line,gearFight.line,fight.line,2],['릴링 미스',baseFight.reelMiss,gearFight.reelMiss,fight.reelMiss,null],['후킹 미스',baseFight.hookMiss,gearFight.hookMiss,fight.hookMiss,null]];
   for(const label of ['능력치','캐릭터','장비','빵','합계','배분'])table.append(element('b','abilityLabel',label));
   for(const [label,a,b,d,i] of fields){
    table.append(element('span','abilityName',label),element('span','',pct(a)),element('span','abilityGear',delta(b-a)),element('span','abilityBread',delta(d-b)),element('b','abilityTotal',pct(d)));
    const cell=element('span','abilityControl');
    if(i!==null){cell.append(element('small','','+'+c.stats[i]),button('+1',()=>act('stat',null,i),busy||points<1));}else cell.textContent='—';
    table.append(cell);
   }
   panel.append(table,element('small','abilityNote','버티기 '+stats.hold.toFixed(2)+'초 · 장비 특화 '+delta(fight.trait)+' · 미스/줄 방출은 낮을수록 유리'));
   box.append(panel);
   const gear=shelf('착용 장비');
   display(gear,name(c.rod)||'막대기 낚싯대',c.rod?itemArt(c.rod):starterRod,c.rod?'후킹 +'+(RPG.goods[c.rod].rank*3)+'%p':'기본 로드',()=>changeTab('rod'));
   display(gear,name(c.reel)||'장난감 릴',c.reel?itemArt(c.reel):'toyS',c.reel?'릴링 +'+Math.round(RPG.goods[c.reel].rank*2+RPG.goods[c.reel].value/12)+'%p':'기본 릴',()=>changeTab('reel'));
   display(gear,name(c.jig),c.jig,jigEffect(c.jig),()=>changeTab('jig'));
   const accessories=shelf('장신구');
   c.slots.forEach((id,i)=>display(accessories,name(id)||'미장착',id,i?'오른쪽 슬롯':'왼쪽 슬롯',()=>changeTab('acc',i)));
   const breads=element('section','cabinAbilityPanel');
   breads.append(element('b','','빵 효과'));
   const breadGrid=element('div','cabinBreadGrid');
   for(const [id,[title,,,effect]] of Object.entries(RPG.events)){
    const count=RPG.benefit(c,id);if(count)breadGrid.append(element('span','',title+' · '+count+'/5 · '+effect.replace(/([+−])([0-9]+)(%p?)/,(_,sign,n,unit)=>sign+(Number(n)*count)+unit)));
   }
   if(!breadGrid.childElementCount)breadGrid.append(element('span','','획득한 영구 효과 없음'));
   breads.append(breadGrid);box.append(breads);return
  }
  if(category==='jig'){
   const base=RPG.goods[c.rod]?.value||60;
   for(const n of [-1,0,1])tabs.append(button(Math.round(base*(1+n*.2))+'g',()=>act('grams',null,n),n===c.grams))
  }
  if(category==='acc'){
   const slots=shelf('장착 위치');
   c.slots.forEach((id,i)=>display(slots,name(id)||'미장착',id,(i?'오른쪽':'왼쪽')+(slot===i?' · 선택됨':' · 선택'),()=>changeTab('acc',i)));
   if(c.slots[slot])tabs.append(button((slot?'오른쪽':'왼쪽')+' 해제',()=>act('clear',null,slot)))
  }
  const stock=shelf('보유 '+labels[category]);
  if(category==='rod'||category==='reel'){
   const equipped=c[category],isRod=category==='rod';
   display(stock,isRod?'막대기 낚싯대':'장난감 릴',isRod?starterRod:'toyS',equipped?'기본 장비 장착':'장착 중',equipped?()=>act('unequip',equipped):null)
  }
  for(const [id,count] of Object.entries(c.bag)){
   const g=RPG.goods[id];if(!count||!g||g.type!==category)continue;
   const on=RPG.equipped(c,id);
   const detail=on?'장착 중':level<g.level?'Lv.'+g.level+' 필요':category==='acc'?(slot?'오른쪽':'왼쪽')+'에 장착':'장착';
   const holders=RPG.wearers(state,id);
   const from=!on&&holders.length>=count?holders[0]:null;
   const use=()=>from?act('transfer',id,{from:from.hero,slot}):act('equip',id,slot);
   const move=from?' · '+RPG.heroes[from.hero][0]+'에게서 옮기기':'';
   display(stock,g.name,itemArt(id),detail+move+(count>1?' · '+count+'개':''),!on&&level>=g.level?use:null,category==='jig'?jigEffect(id):null)
  }
  if(!stock.childElementCount)display(stock,'보유 장신구 없음',null,'빈 진열대')
 }
 function open(v,origin='main'){crewOrigin=origin;section=v;category=v==='shop'?'fish':v==='bag'?'status':'rod';picker=false;$('rpgMsg').textContent='';$('rpgPanel').hidden=false;render()}
 return {local,assets,request,hero,open,refresh,renderBreadQuota,api:null};
})();
