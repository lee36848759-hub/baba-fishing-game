'use strict';
// One illustration per item; the same transparent art is used in the wardrobe,
// source guide, craft receipt, market and enhancement preview.
const GlacierTailor=(()=>{
 function icon(id){
  return 'rpg/glacier/items/'+id+'.webp';
 }
 // Paint only the fabric on each existing standby illustration. The pose mask
 // is indexed in source pixels and cached with the scene-lit sprite by BabaArt.
 const cuts={
  luffy:[259,465,'M0 0H160V40Q107 89 34 79H0Z M0 114L83 90L111 86L122 91Q103 117 131 131L149 151L174 209L215 303L207 314L137 328L116 330L44 315L0 296Z M0 430L14 439L17 448Q34 459 65 443L70 465H0Z M179 446Q211 461 229 429L255 437L259 465H177Z'],
  zoro:[337,462,'M0 55L86 78L147 72L222 73L202 144L183 165L206 217L238 230L337 248V462H0Z'],
  sanji:[149,469,'M0 76L24 69L42 66L64 71H149V180L135 185L124 201L104 181L123 229H149V469H0Z'],
  nami:[224,484,'M86 134L110 127Q130 156 137 183L162 243L105 250L49 245L57 200L83 192L90 169L86 162L85 157L96 150L88 150L92 142Z M0 423L47 425L39 436L0 432Z M0 474L11 457L32 456L41 467V484H0Z M156 431L199 422L199 435L157 439Z M159 454L187 458Q202 460 195 444L224 454V484H159Z'],
  robin:[194,479,'M102 71L130 72L137 101L117 110L149 184L123 176L103 175L83 180L94 158L81 139L96 103Z M72 196Q107 172 149 192L167 230L185 343L169 398L109 407L57 413L33 406L0 392V264Z M0 422L58 424L29 437L14 431L9 440L16 443L50 454V479H0Z M115 421H167V431L148 427L187 464V479H117L111 446L127 446L150 455L144 429H110Z'],
  usopp:[342,472,'M110 0H193L188 33L173 41L129 48Z M98 131L144 120L164 90Q151 120 180 134L194 167L223 185L212 218L246 256L320 299L294 343L239 376L190 345L118 378L53 350L15 338L30 223L96 175Z M0 391L69 404L163 431L257 396L326 393L342 402V472H0Z'],
  chopper:[167,285,'M39 24L67 0L115 0L132 26L136 58H167V99L135 101L134 91L66 136L25 156L10 124L23 95Q66 107 56 74L53 49Z M0 140L114 133Q98 143 103 168L116 163L139 176L147 174L160 221L148 233L119 244L99 236L85 244L50 235L26 214Z M98 195L121 166L139 192Z M43 272L53 265L53 277L78 277V285H43ZM123 278L150 279L151 261L167 268V285H124Z']
 };
 const coat=Object.fromEntries(Object.entries(cuts).map(([hero,[width,height,path]])=>[hero,ctx=>{
  const w=ctx.canvas.width,h=ctx.canvas.height;
  let data;
  try{data=ctx.getImageData(0,0,w,h)}catch{return}
  const area=document.createElement('canvas');area.width=w;area.height=h;
  const mask=area.getContext('2d');
  mask.scale(w/width,h/height);mask.fill(new Path2D(path));
  const alpha=mask.getImageData(0,0,w,h).data,p=data.data;
  for(let i=0;i<p.length;i+=4){
   if(!p[i+3]||!alpha[i+3])continue;
   const r=p[i],g=p[i+1],b=p[i+2],y=i/(4*w*h);
   // Retain warm skin highlights at the seams and uncovered toes.
   if(r>g*1.11&&g>b*1.07&&r>175&&g>115&&b>65&&
      (hero==='robin'&&(y<.39||y>.85)||hero==='usopp'&&y>.125&&y<.255||
       hero==='chopper'&&y>.49||hero==='nami'&&(y>.515||y<.4)||hero==='luffy'&&y>.64||hero==='zoro'&&y<.47))continue;
   const light=.36*r+.45*g+.19*b;
   // Keep linework and folds on both dark wool and highly saturated fabrics.
   const tone=hero==='sanji'||hero==='zoro'&&Math.max(r,g,b)-Math.min(r,g,b)<16?1.75:1;
   const t=Math.min(1,Math.max(0,(light*tone-14)/35));
   // Stable fine fibres follow the source pixels. Draw blue in the fold
   // shadows and reflected dawn light across the raised fabric.
   const lit=1-Math.exp(-Math.max(light*tone-32,0)/54);
   const fibre=(((Math.imul(i>>2,2654435761)>>>24)/255)-.5)*11;
   const pearl=144+108*lit+fibre,amount=alpha[i+3]/255*t;
   p[i]=r*(1-amount)+(pearl-15+19*lit)*amount;
   p[i+1]=g*(1-amount)+(pearl+2)*amount;
   p[i+2]=b*(1-amount)+(pearl+20-18*lit)*amount;
  }
  ctx.putImageData(data,0,0);
 }]));
 function aurora(ctx,p,time,reduced){
  const H=p.height,W=Math.max(H*.41,p.width),clock=reduced?0:time;
  ctx.save();
  ctx.translate(0,-H*.009);ctx.scale(W,H);
  const glow=ctx.createRadialGradient(0,0,0,0,0,.78);
  glow.addColorStop(0,'#e9ffff');glow.addColorStop(.44,'#55f8ffbb');
  glow.addColorStop(.67,'#47b6ff64');glow.addColorStop(1,'#498dff00');
  ctx.save();ctx.scale(1,.18);ctx.fillStyle=glow;ctx.fillRect(-.82,-.8,1.64,1.6);ctx.restore();
  ctx.lineWidth=.0048;
  for(let j=0;j<3;j++){
   const radius=.51+.07*j+.03*Math.sin(clock*2+j);
   ctx.beginPath();ctx.ellipse(0,0,radius,.038+.013*j,0,0,Math.PI*2);
   ctx.strokeStyle=['#eaffffcf','#6dffffaa','#81deff77'][j];ctx.stroke();
  }
  const mist=ctx.createLinearGradient(0,-.35,0,.03);
  mist.addColorStop(0,'#4bdeff00');mist.addColorStop(.75,'#6ceaff68');mist.addColorStop(1,'#ebffffcf');
  for(let i=0;i<16;i++){
   const x=Math.sin(i*2.3+clock*.6)*.6;
   const rise=.23+.12*Math.sin(clock*1.7+i*4);
   ctx.fillStyle=mist;ctx.beginPath();ctx.moveTo(x,.01);
   ctx.quadraticCurveTo(x+.085,-rise*.6,x-.03,-rise);
   ctx.quadraticCurveTo(x+.023,-rise*.37,x-.04,.01);ctx.fill();
  }
  ctx.restore();
  ctx.save();ctx.fillStyle='#ffffff';ctx.lineWidth=Math.max(.75,H*.004);
  for(let i=0;i<24;i++){
   const u=(clock*(.10+.016*(i%6))+i*.618034)%1;
   const x=W*(i%2?1:-1)*(.37+.26*Math.cos(i*5.3+u*4));
   ctx.globalAlpha=.81*Math.sin(Math.PI*u);
   ctx.save();ctx.translate(x,H*(u-1.015));ctx.rotate(i+clock*.3);
   const r=H*(.008+.005*(i%3));
   if(i%3){
    ctx.beginPath();ctx.arc(0,0,r*.41,0,Math.PI*2);ctx.fill();
   }else{
    ctx.strokeStyle='#e9ffff';ctx.beginPath();
    for(let j=0;j<6;j++){
     ctx.moveTo(0,0);ctx.lineTo(0,r*2);ctx.moveTo(-r*.61,r*1.7);ctx.lineTo(0,r);ctx.lineTo(r*.61,r*1.7);ctx.rotate(Math.PI/3);
    }
    ctx.stroke();
   }
   ctx.restore();
  }
  ctx.restore();
 }
 function setup({BABA,RPG}){
  const $=id=>document.getElementById(id);
  const npc=document.createElement('button');
  npc.type='button';npc.id='glacierTailor';npc.hidden=true;
  npc.setAttribute('aria-label','이누이트 장인에게 설원 방한복 제작');
  npc.setAttribute('aria-haspopup','dialog');npc.setAttribute('aria-controls','snowWorkshop');
  npc.innerHTML='<img loading="lazy" alt="" src="rpg/glacier/tailor.webp"><span>방한복 제작</span>';
  $('islandStage').append(npc);
  const dialog=document.createElement('dialog');
  dialog.id='snowWorkshop';dialog.setAttribute('aria-labelledby','snowTitle');
  dialog.innerHTML=`
   <div class="snowHeading"><div><h2 id="snowTitle">설원 방한복</h2><small id="snowOwner"></small></div>
    <button type="button" id="snowClose">닫기</button></div>
   <section id="snowMain">
    <p class="snowIntro">“고래가죽과 고래수염을 하나씩 가져오면 원하는 부위부터 만들어 드리지요.”</p>
    <div id="snowOptions" role="group" aria-label="부위 선택"></div>
    <div class="snowDetail"><b id="snowName"></b><p id="snowStats"></p></div>
    <div id="snowSet"><b></b><p>2부위　체력 소모 −10%</p><p>3부위　파워후킹 MAX 확률 +50%</p><p>4부위　결빙 면역 · 파워후킹 재사용 −1초</p></div>
    <div id="snowMaterials"></div>
    <button type="button" class="snowPrimary" id="snowCraft"></button>
   </section>
   <section id="snowCheck" hidden>
    <img alt=""><h3></h3><p></p><div><button type="button" id="snowCancel">취소</button>
    <button type="button" class="snowPrimary" id="snowConfirm">제작 확정</button></div>
   </section>
   <div role="status" aria-live="polite" id="snowMessage"></div>`;
  document.body.append(dialog);
  const close=$('snowClose'),confirm=$('snowCheck'),cancel=$('snowCancel'),accept=$('snowConfirm'),
   craft=$('snowCraft'),status=$('snowMessage'),main=$('snowMain'),options=$('snowOptions'),materials=$('snowMaterials');
  const here=()=>!!BABA.hero()&&$('location').value==='glacierRoad'&&RPG.level(BABA.hero())>=123;
  const available=()=>here()&&BABA.canSwitchPreset()&&!BABA.bagBusy()&&$('rpgPanel').hidden;
  let selected=RPG.glacierRecipes[0],request=null,busy=false;
  function sync(){npc.hidden=!here()}
  let lastFoot,lastSize;
  sync.place=(height,ground,h)=>{
   if(!(h>0))return;
   const foot=Math.round(1000*(1-ground/h)),size=Math.round(1000*height/h);
   if(lastSize!==size){lastSize=size;npc.style.setProperty('--tailor-size',size/10+'%')}
   if(lastFoot!==foot){lastFoot=foot;npc.style.setProperty('--tailor-foot',foot/10+'%')}
  };
  function show(checking){
   main.hidden=checking;confirm.hidden=!checking;dialog.scrollTop=0;status.replaceChildren();
  }
  for(const id of RPG.glacierRecipes){
   const b=document.createElement('button');
   b.type='button';b.dataset.part=id;b.innerHTML='<img loading="lazy" alt=""><b></b><small></small>';
   b.querySelector('img').src=BABA.shopImage(id);
   b.querySelector('b').textContent=RPG.goods[id].name;
   b.onclick=()=>{if(!busy&&!request){selected=id;render()}};
   options.append(b);
  }
  for(const id of RPG.glacierMaterials){
   const m=document.createElement('div');m.dataset.part=id;
   m.innerHTML='<img loading="lazy" alt=""><span><b></b><small></small></span><strong></strong>';
   m.querySelector('img').src=BABA.shopImage(id);
   m.querySelector('b').textContent=RPG.goods[id].name;
   m.querySelector('small').textContent=id==='whaleLeather'?'범고래':'흰긴수염고래';
   materials.append(m);
  }
  function render(){
   const c=BABA.hero();
   if(!c){dialog.close();return}
   const count=RPG.snowCount(c),gear=RPG.goods[selected];
   show(false);
   $('snowOwner').textContent=RPG.heroes[c.hero][0]+' · Lv.'+RPG.level(c)+' · 이누이트 장인의 작업실';
   for(const node of options.children){
    const id=node.dataset.part;
    node.setAttribute('aria-pressed',String(id===selected));
    node.querySelector('small').textContent=c[RPG.goods[id].type]===id?'착용 중':'보유 '+(c.bag[id]||0)+'개';
   }
   $('snowName').textContent=gear.name+' · 에픽 · Lv.'+gear.level;
   $('snowStats').textContent=gear.effect.split(' · 설원 2부위')[0].replace(/^에픽 의류 · /,'');
   $('snowSet').querySelector('b').textContent='착용 '+count+'/4 · 누적 효과'+(count===4?' · 빙하의 가호':'');
   [...$('snowSet').querySelectorAll('p')].forEach((line,i)=>line.classList.toggle('active',count>=i+2));
   const missing=[];
   for(const node of materials.children){
    const id=node.dataset.part,have=c.bag[id]||0;
    node.querySelector('strong').textContent=have+' / 1';node.classList.toggle('short',!have);
    if(!have)missing.push(RPG.goods[id].name);
   }
   craft.disabled=missing.length>0;
   craft.textContent=gear.name+' 제작하기';
   if(missing.length)status.textContent=missing.join(' · ')+' 부족';
  }
  npc.onclick=()=>{
   if(!available()||dialog.open)return;
   if(request?.expectedHero!==BABA.hero().hero)request=null;
   if(!request){
    selected=RPG.glacierRecipes.find(id=>!BABA.hero().bag[id])||selected;
    render();
   }
   dialog.showModal();dialog.scrollTop=0;
  };
  craft.onclick=()=>{
   if(!available()||busy||request||craft.disabled)return;
   const c=BABA.hero(),name=RPG.goods[selected].name;
   request={op:'glacierCraft',id:selected,expectedHero:c.hero,requestId:crypto.randomUUID()};
   show(true);
   confirm.querySelector('img').src=BABA.shopImage(selected);
   confirm.querySelector('h3').textContent=name+' 제작';
   confirm.querySelector('p').textContent=(c.bag[selected]?'이미 '+c.bag[selected]+'개 보유 중입니다. ':'')+
    '고래가죽과 고래수염을 1개씩 사용해 '+name+' 1개를 만듭니다.';
   cancel.textContent='취소';accept.textContent='제작 확정';cancel.focus();
  };
  cancel.onclick=()=>{if(!busy){request=null;render();craft.focus()}};
  accept.onclick=async()=>{
   if(!request||busy)return;
   if(!available()||BABA.hero().hero!==request.expectedHero){request=null;dialog.close();return}
   busy=close.disabled=accept.disabled=cancel.disabled=true;
   status.textContent='한 땀씩 바느질하고 있습니다…';
   try{
    const task=request;
    const result=await BABA.api('rpg',task);
    request=null;render();
    if(result.crafted!==task.id)throw Error('보관함에서 제작 결과를 확인해 주세요.');
    status.textContent=RPG.goods[result.crafted].name+' 제작 완료 · 보관함에서 착용하세요.';
    BABA.notifyCrafted(result.crafted,status);
   }catch(error){
    if(request&&['NETWORK','TRANSACTION_FAILED','SERVER_ERROR'].includes(error.code)){
     accept.textContent='같은 요청 재확인';cancel.textContent='돌아가기';
     status.textContent='응답이 끊겼어요. 같은 요청을 재확인해도 재료는 한 번만 차감됩니다.';
    }else{request=null;render();status.textContent=error.message}
   }finally{busy=close.disabled=accept.disabled=cancel.disabled=false}
  };
  close.onclick=()=>{if(!busy)dialog.close()};
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
  dialog.addEventListener('close',()=>{if(accept.textContent==='제작 확정')request=null;sync()});
  $('location').addEventListener('change',sync);
  sync();return sync;
 }
 return {icon,setup,aurora,coat};
})();
