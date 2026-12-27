// Entitlement, cooldown and gear are computed by the shared game rules.
// Only the welcome message is remembered on this device.
const MasterUI=(()=>{
 'use strict';
 let selector,picker,visit,chosenBy,announced='',cached=null,qualified=false,sealed=false,showMaster=false;
 const numerals=['','I','II','III','IV','V'];
 const noticed=new Set();
 const style=document.createElement('style');
 style.textContent=`
 @media(min-width:681px),(orientation:landscape){
  #rpgPanel[data-section="bag"] .roomActor.withMasterSeal{max-height:calc((97% - 40px) / var(--crew-height,1))}
 }
 .masterTitle{font:bold 15px Georgia,serif;color:#ffdf82;text-shadow:0 1px 3px #170803,0 0 8px #ffb82f87;-webkit-text-stroke:.3px #582c0a}
 #rpgRows .masterSlot,#menu .modal .guidance{color:#fce6b2;border:1px solid #dab275;border-radius:10px;
  background:radial-gradient(ellipse at top left,#23516c,#12233d 76%);box-shadow:inset 0 0 0 2px #100b0855;
  grid-column:1/-1;padding:10px 12px;margin:6px 0;display:block;text-align:left;font:14px/1.5 "Board Body",system-ui,sans-serif;word-break:keep-all}
 #rpgRows .masterSlot>div{display:flex;align-items:center;gap:10px}
 #rpgRows .masterSlot img{width:52px;height:52px;object-fit:contain;filter:drop-shadow(0 1px 5px #68baff99)}
 #rpgRows .masterSlot button{margin-left:auto;min-height:39px;width:auto;flex:none;padding:6px 12px;color:#ffecbd;background:#143557;border:1px solid #cdac6b;border-radius:7px}

 #rpgRows .titleSlots .earnedMarks summary{cursor:pointer;min-height:44px;line-height:24px;padding:10px 0;color:#ffe5a1;font-weight:700}
 #rpgRows .titleSlots .earnedMarks>div{display:grid;gap:6px;max-height:min(42dvh,310px);overflow:auto;touch-action:pan-y}
 #rpgRows .titleSlots .earnedMarks button{display:grid;width:100%;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:6px;text-align:left;font-size:13px;padding:6px}
 #rpgRows .titleSlots .earnedMarks button[aria-pressed=true]{background:#25575a;border-color:#ffc877}
 #rpgRows .titleSlots>div{min-height:44px;gap:8px;justify-content:space-between}
 #rpgRows .titleSlots>div+div{padding-top:9px;margin-top:9px;border-top:1px solid #dbbc7c66}
 #rpgRows .titleSlots .masterTitle{font-size:19px}
 #rpgRows .titleSlots button{min-height:44px;padding-inline:13px}
 #rpgRows .titleSlots button:disabled{opacity:.62}
 #rpgRows .titleSlots .royalRank {
  display:inline-block;white-space:nowrap;font-weight:900;
  color:#ffdd6b;text-shadow:none;filter:drop-shadow(0 1px 1px #351502)
}
#rpgRows .titleSlots .royalRank>span {font:bold 1.28em/1.1 Georgia,"Times New Roman",serif;letter-spacing:.025em}
@supports (background-clip:text) or (-webkit-background-clip:text) {
  #rpgRows .titleSlots .royalRank {
    background-image:linear-gradient(110deg,transparent 40%,#fffdeb 50%,transparent 60%),
      linear-gradient(#fffbd4 10%,#ffe885 32%,#ffc033 56%,#ffeb86 72%,#e9a028 95%);
    background-size:300% 100%,100% 100%;background-position:100% 0,0 0;
    -webkit-background-clip:text;background-clip:text;color:transparent
  }
  @media(prefers-reduced-motion:no-preference) {
    #rpgRows .titleSlots .royalRank {animation:babaRoyalLustre 2.8s ease-in-out infinite}
    @keyframes babaRoyalLustre {
      0% {background-position:100% 0,0 0}
      50%,100% {background-position:0 0,0 0}
    }
  }
}
 @media(max-width:360px){
  #rpgRows .masterSlot:not(.titleSlots)>div{gap:5px}
  #rpgRows .masterSlot:not(.titleSlots) img{width:34px;height:34px}
  #rpgRows .masterSlot>div>div{min-width:0;overflow-wrap:anywhere}
 }
 #menu .modal .guidance[hidden]{display:none!important}
 #menu .modal .guidance select{display:block;width:100%;color:#fff6de;padding:7px 8px;min-height:39px;margin:4px 0;background:#101c32;border:1px solid #a28f68;border-radius:6px;font-size:15px}
 #menu .modal .guidance small,#rpgRows .masterSlot small{display:block;color:#dcedff;font-size:13px}
 #masterWelcome{width:min(410px,92vw);padding:20px 24px 22px;border:1px solid #ebcd84;border-radius:18px;
   background:radial-gradient(ellipse at 50% 21%,#285878,#112741 46%,#09172c);color:#edf6ff;
   box-shadow:inset 0 0 0 4px #0a1930,0 12px 60px #0008;text-align:center;word-break:keep-all;font:15px/1.6 "Board Body",system-ui,sans-serif}
 #masterWelcome::backdrop{background:#07101cd4}
 #masterWelcome img{display:block;width:min(150px,26vh);margin:0 auto;filter:drop-shadow(0 0 13px #cbeffe6b)}
 #masterWelcome strong{color:#ffdf8f;font:bold 23px Georgia,serif;letter-spacing:.23em}
 #masterWelcome h2{font-size:19px;line-height:1.4;margin:6px 0 12px;color:#fff1c3}
 #masterWelcome p{margin:12px 0}#masterWelcome small{display:block;color:#a6d8f8;font-size:14px}
 #masterWelcome button{background:linear-gradient(#ffeba7,#e9ab51);color:#2d1b0d;border-radius:9px;margin-top:15px;min-height:45px;width:100%;border:1px solid #fbdf9c}
 `;
 document.head.append(style);
 function welcome(key){
  if(announced===key||noticed.has(key))return;
  try{if(!BABA.testPlay&&localStorage.getItem(key)){announced=key;return}}catch{}
  if(document.querySelector('dialog[open]')||document.getElementById('menu').classList.contains('hidden'))return;
  const dialog=document.createElement('dialog');
  dialog.id='masterWelcome';dialog.setAttribute('aria-labelledby','masterHeading');
  dialog.innerHTML=`<strong>MASTER</strong><img src="rpg/souls/polarSeal.webp" alt="북극성의 증표">
   <h2 id="masterHeading">대물낚시의 마스터가 되었습니다</h2>
   <small>세리의 목소리</small>
   <p>“드디어 해냈구나! 그동안 너희가 북극성을 따라 여행했다고 생각했지? 사실은 북극성도 줄곧 너희를 지켜보고 있었어. 이제는 너희가 누군가의 길을 밝혀 줄 차례야.”</p>
   <b>전설 · 북극성의 증표 획득</b><small>보관함의 상태 화면에 마스터 전용 슬롯이 열렸습니다.</small>
   <button type="button" autofocus>다시 낚시터로</button>`;
  document.body.append(dialog);
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
  announced=key;noticed.add(key);
  try{if(!BABA.testPlay)localStorage.setItem(key,'1')}catch{}
 }
 function mount(box,c,act,busy){
  const master=RPG.isMaster(c),place=RPG.monthlyTitlePlace(c);
  const earned=typeof PointBadges==='undefined'?[]:RPG.earnedPointBadges(c);
  if(!master&&!place&&!earned.length)return;
  const titles=document.createElement('section');
  titles.className='masterSlot titleSlots';
  titles.setAttribute('aria-label','호칭');
  function add(name,caption,kind,on){
   const row=document.createElement('div'),info=document.createElement('div');
   const line=document.createElement('b'),detail=document.createElement('small');
   const label=on?'해제':'장착';
   if(kind==='MonthlyTitle'){
    line.className='royalRank';
    const number=document.createElement('span');
    number.textContent=numerals[place];
    line.append('대물왕 ',number);
   }else{
    const icon=document.createElement('span');
    icon.className='masterTitle';icon.textContent='M';
    line.append(icon,' 마스터');
   }
   detail.textContent=caption+' · '+(on?'장착 중':'보관 중');
   info.append(line,detail);
   const b=document.createElement('button');
   b.type='button';b.textContent=label;b.disabled=busy;
   b.setAttribute('aria-label',name+' 호칭 '+label);
   b.onclick=()=>act((on?'unequip':'equip')+kind);
   row.append(info,b);titles.append(row);
  }
  if(master)add('마스터','영구 호칭','MasterTitle',RPG.hasMasterTitle(c));
  if(place)add('대물왕 '+place+'위','월간 호칭','MonthlyTitle',!!RPG.activeMonthlyTitle(c));
  if(earned.length){
   const picker=document.createElement('details'),caption=document.createElement('summary');
   picker.className='earnedMarks';
   const field=document.createElement('div'),names=new Map(Array.from(document.getElementById('location')?.options||[],o=>[o.value,o.label]));
   const worn=earned.includes(c.pointBadge)&&c.pointBadge;
   if(worn)caption.append(PointBadges.mark(worn,names.get(worn)||worn),' ');
   caption.append('포인트 배지 · '+earned.length+'개');
   if(worn)caption.append(' · 장착 중');
   picker.append(caption,field);
   for(const id of PointBadges.ids.filter(k=>earned.includes(k))){
    const button=document.createElement('button'),label=names.get(id)||id,active=id===worn;
    button.type='button';button.disabled=busy;
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label',label+' 배지 '+(active?'해제':'장착'));
    button.append(PointBadges.mark(id,label),document.createTextNode(label),document.createElement('b'));
    button.lastChild.textContent=active?'해제':'장착';
    button.onclick=()=>act(active?'unequipPointBadge':'equipPointBadge',id);
    field.append(button);
   }
   titles.append(picker);
  }
  box.append(titles);
  if(!master)return;
  const row=document.createElement('section'),on=RPG.hasPolarSeal(c);
  row.className='masterSlot';
  row.innerHTML=`<div><img src="rpg/souls/polarSeal.webp" alt=""><div><small>마스터 전용 슬롯 · ${on?'장착 중':'보관 중'}</small><b>북극성의 증표</b></div>
   <button type="button">${on?'해제':'장착'}</button></div><small></small>`;
  row.lastChild.textContent=RPG.goods.polarSeal.effect;
  const b=row.querySelector('button');b.disabled=busy;
  b.setAttribute('aria-label','북극성의 증표 '+(on?'해제':'장착'));
  b.onclick=()=>act(on?'unequipSeal':'equipSeal');
  box.append(row);
 }
 function guidance(){
  selector=document.createElement('label');selector.className='guidance';
  selector.innerHTML='<b>✦ 별의 인도</b> · 한국 시간 자정에 초기화<select aria-label="별의 인도로 소환할 보스"></select><small>보스를 선택하고 캐스팅하면 출조권 1장과 오늘의 소환 기회를 사용합니다. 실패해도 돌려받을 수 없어요.</small>';
  picker=selector.querySelector('select');
  picker.add(new Option('일반 출조 · 소환하지 않음',''));
  for(const boss of RPG.homeBosses(waters))picker.add(new Option(boss,boss));
  document.getElementById('start').before(selector);
 }
 function clear(){if(picker)picker.value=''}
 function check(c){
  // The game replaces the hero object on every accepted state revision.
  if(cached!==c){
   cached=c;
   qualified=RPG.isMaster(c);sealed=qualified&&RPG.hasPolarSeal(c);
   showMaster=qualified&&(RPG.hasMasterTitle?.(c)??true);
  }
 }
 function sync(spot,visible,member){
  const c=BABA.hero();check(c);
  if(visit!==spot||chosenBy!==c?.hero){clear();visit=spot;chosenBy=c?.hero}
  if(qualified&&visible&&member)welcome('baba:polaris:'+member+':'+c.hero+(BABA.testPlay?':test':''));
  const eligible=sealed&&spot==='homecoming'&&visible&&RPG.canSummon(c)&&!BABA.testPlay?.bossAt(spot);
  if(eligible&&!selector)guidance();
  if(selector&&selector.hidden===!!eligible)selector.hidden=!eligible;
 }
 function choice(spot,c){
  if(spot==='homecoming'&&chosenBy===c?.hero&&RPG.canSummon(c)&&!BABA.testPlay?.bossAt(spot))return picker?.value||undefined;
 }
 function star(ctx,x,y,r){
  ctx.beginPath();
  for(let i=0;i<8;i++){
   const t=i*Math.PI/4,a=i%2?r*.24:r;
   ctx.lineTo(x+Math.cos(t)*a*.78,y+Math.sin(t)*a);
  }
  ctx.closePath();ctx.fill();
 }
 // Layer the engraved M into the original seal once. Fade the entire mark
 // together at draw time, so the intersecting strokes stay translucent.
 let medallion;
 function masterSeal(){
  if(medallion)return medallion;
  const art=BABA.assets.polarSeal;
  if(!art?.complete||!art.naturalWidth)return null;
  const icon=document.createElement('canvas');
  icon.width=icon.height=420;
  const pen=icon.getContext('2d');
  pen.drawImage(art,0,0,420,420);
  // Deepen the blue enamel under the lettering, keeping the compass tips.
  const shade=pen.createRadialGradient(213,216,48,213,216,127);
  shade.addColorStop(0,'#021436ef');shade.addColorStop(.68,'#071c46c9');shade.addColorStop(1,'#06274a00');
  pen.fillStyle=shade;pen.fillRect(0,0,420,420);
  const m=new Path2D('M112 141H173L214 228L255 141H316V155L300 160V270L316 275V290H245V275L260 270V190L217 288H204L159 190V270L174 275V290H112V275L128 270V160L112 155Z');
  pen.lineJoin='round';pen.strokeStyle='#05112c';pen.lineWidth=22;pen.stroke(m);
  pen.strokeStyle='#864208';pen.lineWidth=9;pen.stroke(m);
  const gold=pen.createLinearGradient(0,141,0,290);
  gold.addColorStop(0,'#fffad8');gold.addColorStop(.36,'#ffd464');
  gold.addColorStop(.57,'#fff6c1');gold.addColorStop(1,'#efa32b');
  pen.fillStyle=gold;pen.fill(m);
  pen.strokeStyle='#fff8c8';pen.lineWidth=4;pen.stroke(m);
  medallion=icon;
  return icon;
 }
 // Use the scene clock so pausing or reducing motion also holds the glint.
 function drawRank(ctx,rank,x,y,width,h,time){
  const phase=(time%2.8)/2.8;
  const sweep=Math.min(1,phase*2);
  const shine=x+(width+h)*(sweep-.5);
  const gold=ctx.createLinearGradient(shine-h*.5,y-h*.15,shine+h*.5,y+h*.15);
  gold.addColorStop(0,'#ffbf34');gold.addColorStop(.30,'#ffdb53');
  gold.addColorStop(.50,'#ffffe9');gold.addColorStop(.70,'#ffe985');gold.addColorStop(1,'#ffd24a');
  ctx.fillStyle=gold;
  ctx.shadowColor='#ffb62a94';ctx.shadowBlur=3;
  ctx.fillText(numerals[rank],x,y+1,width);
  // A brief star on the rim after the reflection crosses the numeral.
  const glint=Math.sin(Math.PI*Math.min(1,Math.max(0,(phase-.30)/.27)));
  if(glint>.01){
   ctx.fillStyle='#ffffd5';ctx.shadowColor='#ffd154';ctx.shadowBlur=3;
   star(ctx,x+width*.42,y-h*.42,glint*h*.14);
  }
  ctx.shadowBlur=0;
 }
 // One 22px slot per mark regardless of character, costume or Roman numeral.
 function headRow(ctx,center,top,master,title,point,set,time){
  const size=22,step=size+3,n=+!!master + +!!title + +!!point + +!!set;
  const half=(Math.max(1,n)*step-3)/2;
  const screen=ctx.canvas?ctx.canvas.width/Math.abs(ctx.getTransform().a||1):Infinity;
  const x=Math.max(half+2,Math.min(screen-half-2,center))-half+size/2;
  const y=Math.max(2,Math.round(top-size-5)),cy=y+size/2;
  let at=x+(master?step:0);
  if(title){
   ctx.save();
   const fill=ctx.createLinearGradient(0,y,0,y+size);
   fill.addColorStop(0,'#204568');fill.addColorStop(1,'#08162c');
   ctx.beginPath();
   for(const [dx,dy] of [[-7,-10],[7,-10],[10,-7],[10,7],[7,10],[-7,10],[-10,7],[-10,-7]])ctx.lineTo(at+dx,cy+dy);
   ctx.closePath();ctx.fillStyle=fill;ctx.fill();
   ctx.strokeStyle='#13111c';ctx.lineWidth=2;ctx.stroke();
   ctx.strokeStyle='#ffcf61';ctx.lineWidth=1;ctx.stroke();
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 14px Georgia,"Times New Roman",serif';
   drawRank(ctx,title,at,cy,18,size,time);
   ctx.restore();at+=step;
  }
  if(point){PointBadges.paint(ctx,point,at,cy,size);at+=step}
  if(set)PointBadges.paint(ctx,set,at,cy,size);
  return {x,y,size};
 }
 function draw(ctx,c,p,time,reduced){
  check(c);
  const rank=RPG.activeMonthlyTitle?.(c)||0;
  const set=typeof PointBadges!=='undefined'&&document.body?.dataset.phase!=='fight'?PointBadges.setFor(c):'';
  const point=typeof PointBadges!=='undefined'&&c?.pointBadge&&
   (!c.journalBadges||c.journalBadges.includes(c.pointBadge))?c.pointBadge:'';
  if(!showMaster&&!rank&&!sealed&&!set&&!point)return;
  const [u=.5,chin=0]=BabaArt.headSocket(p)||[];
  let extent=p.bodyHeight;
  if(p.height&&chin&&RPG.goods[c.hat]?.art==='overlordHelm'){
   const rise=p.hero==='chopper'?.69:.266;
   extent=Math.max(extent,p.height*(p.baseline-chin+rise));
  }
  const top=p.ground-p.lift-extent,t=reduced?0:time;
  const center=p.x+(u-.5)*(p.width||0);
  const {x,y,size}=headRow(ctx,center,top,showMaster,rank,point,set,t);
  if(!showMaster&&!sealed)return;
  const icon=showMaster&&masterSeal(),alpha=ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha=alpha*.76;
  ctx.shadowColor='#ffe69eaf';ctx.shadowBlur=4;
  if(icon){
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   ctx.drawImage(icon,x-size*.51,y,size,size);
  }else if(showMaster&&BABA.assets.polarSeal?.complete){
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+size*.52+'px Georgia,serif';
   ctx.strokeStyle='#261936';ctx.lineWidth=2;ctx.strokeText('M',x,y+size*.53);
   ctx.fillStyle='#ffdf82';ctx.fillText('M',x,y+size*.53);
  }
  if(sealed){
   ctx.shadowOffsetY=0;ctx.shadowColor='#f6b634';ctx.shadowBlur=6;ctx.fillStyle='#fff2ac';
   if(icon)star(ctx,x+size*.31,y+size*.29,size*(.095+.025*Math.cos(t*3)));
   for(let i=0;i<12;i++){
    const a=(i*.618+t*.22)%1;
    ctx.globalAlpha=alpha*.86*Math.sin(a*Math.PI);
    star(ctx,p.x+(i%2?1:-1)*p.bodyHeight*(.19+.09*Math.sin(i*14+t)),p.ground-p.lift-p.bodyHeight*a,size*(.025+.04*a));
   }
  }
  ctx.restore();
 }
 function burst(ctx,contact,age,reduced){
  ctx.save();ctx.fillStyle='#fff4a4';ctx.shadowColor='#ffc542';ctx.shadowBlur=8;
  ctx.globalAlpha=Math.max(0,Math.min(1,(1-age)*1.7));
  for(let i=0;i<7;i++){
   const t=(i+.5)*Math.PI/7,r=reduced?38:24+43*age;
   star(ctx,contact.x+Math.cos(t)*r,contact.y-Math.sin(t)*r,i===3?13:6);
  }
  ctx.restore();
 }
 return {mount,sync,choice,clear,draw,burst};
})();
