// Entitlement, cooldown and gear are computed by the shared game rules.
// Only the welcome message is remembered on this device.
const MasterUI=(()=>{
 'use strict';
 let selector,picker,visit,chosenBy,announced='',cached=null,qualified=false,sealed=false;
 const noticed=new Set();
 const style=document.createElement('style');
 style.textContent=`
 .masterTitle{font:bold 15px Georgia,serif;color:#ffdf82;text-shadow:0 1px 3px #170803,0 0 8px #ffb82f87;-webkit-text-stroke:.3px #582c0a}
 #rpgRows .masterSlot,#menu .modal .guidance{color:#fce6b2;border:1px solid #dab275;border-radius:10px;
  background:radial-gradient(ellipse at top left,#23516c,#12233d 76%);box-shadow:inset 0 0 0 2px #100b0855;
  grid-column:1/-1;padding:10px 12px;margin:6px 0;display:block;text-align:left;font:14px/1.5 "Board Body",system-ui,sans-serif;word-break:keep-all}
 #rpgRows .masterSlot>div{display:flex;align-items:center;gap:10px}
 #rpgRows .masterSlot img{width:52px;height:52px;object-fit:contain;filter:drop-shadow(0 1px 5px #68baff99)}
 #rpgRows .masterSlot button{margin-left:auto;min-height:39px;width:auto;flex:none;padding:6px 12px;color:#ffecbd;background:#143557;border:1px solid #cdac6b;border-radius:7px}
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
  const row=document.createElement('section'),on=RPG.hasPolarSeal(c);
  row.className='masterSlot';
  row.innerHTML=`<div><img src="rpg/souls/polarSeal.webp" alt=""><div><small>마스터 전용 슬롯 · ${on?'장착 중':'보관 중'}</small><b>북극성의 증표</b></div>
   <button type="button">${on?'해제':'장착'}</button></div><small></small>`;
  row.lastChild.textContent=RPG.goods.polarSeal.effect;
  const b=row.querySelector('button');b.disabled=busy;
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
 function draw(ctx,c,p,time,reduced){
  check(c);if(!qualified)return;
  const size=Math.min(32,Math.max(17,p.bodyHeight*.128)),t=reduced?0:time;
  const x=p.x,y=Math.max(size*1.1,p.ground-p.lift-p.bodyHeight-size*.36);
  ctx.save();
  ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.font='bold '+size+'px Georgia,serif';
  ctx.lineJoin='round';ctx.strokeStyle='#2b180c';ctx.lineWidth=Math.max(2,size*.16);
  ctx.strokeText('M',x,y);
  const g=ctx.createLinearGradient(x-size*.24,y-size,x+size*.24,y);
  g.addColorStop(0,'#fff0b6');g.addColorStop(.44+.24*Math.sin(2*t),'#fffce2');g.addColorStop(.78,'#f9ba2f');g.addColorStop(1,'#ffd770');
  ctx.fillStyle=g;ctx.shadowColor='#f6b634';ctx.shadowBlur=6;ctx.fillText('M',x,y);
  if(sealed){
   ctx.fillStyle='#fff2ac';star(ctx,x+size*.75,y-size*.75,size*(.22+.06*Math.cos(t*3)));
   for(let i=0;i<12;i++){
    const a=(i*.618+t*.22)%1;
    ctx.globalAlpha=.86*Math.sin(a*Math.PI);
    star(ctx,x+(i%2?1:-1)*p.bodyHeight*(.19+.09*Math.sin(i*14+t)),p.ground-p.lift-p.bodyHeight*a,size*(.05+.08*a));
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
