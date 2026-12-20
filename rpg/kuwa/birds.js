'use strict';
const KuwaBirds=(()=>{
 const W=540,H=960,flight=KuwaFlight;
 let sky,sprites;
 function preload(){
  if(!sky){
   sky=new Image();sprites=new Image();
   sky.src='rpg/kuwa/sky.webp';sprites.src='rpg/kuwa/birds.webp';
  }
  return Promise.allSettled([sky.decode(),sprites.decode()]);
 }
 const ready=img=>img.complete&&img.naturalWidth>0;
 // Even on an interrupted asset download the targets remain playable.
 function fallback(ctx,fruit,angry){
  function oval(x,y,w,h,color){
   ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,2*Math.PI);ctx.fill();
  }
  oval(0,-3,39,36,'#b72429');oval(-2,-8,36,32,'#f3483c');
  oval(5,7,26,22,'#fff3d9');oval(-29,0,17,12,'#ce2520');
  oval(15,-12,7,angry?3:8,'#36170b');oval(34,-3,13,6,'#ffa619');
  if(fruit){oval(40,23,13,19,'#ffa000');oval(37,21,9,14,'#ffdc40');oval(33,5,10,4,'#57ad25')}
 }
 function drawBird(ctx,b,t,angry=false){
  const index=angry?2:b.fruit?0:1;
  ctx.save();ctx.translate(b.x*W,b.y*H);
  const size=W*b.size,beat=Math.sin(t*.024+b.slot*3);
  ctx.scale(b.dir*size/100,size/100);ctx.rotate(.06*beat);
  if(ready(sprites)){
   ctx.scale(-1,1);
   const sw=sprites.naturalWidth/3,sh=sprites.naturalHeight,h=100*sh/sw;
   ctx.drawImage(sprites,sw*index,0,sw,sh,-50,-h/2,100,h);
  }else fallback(ctx,b.fruit,angry);
  ctx.restore();
 }
 function effect(ctx,shot,age,hit){
  if(age>460)return;
  // Release from the fork, following a short arc toward the touch point.
  if(age<125){
   const u=age/125;
   ctx.save();
   for(let i=7;i>=0;i--){
    const p=Math.max(0,u-i*.045);
    const x=W*(.439+(shot.x-.439)*p);
    const y=H*(.592+(shot.y-.592)*p)-58*p*(1-p);
    ctx.fillStyle=i?'#ffed9e':'#fff9db';
    ctx.globalAlpha=(8-i)/8;
    ctx.beginPath();ctx.arc(x,y,(10-i)*(1-.46*p),0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
   return;
  }
  ctx.save();ctx.translate(shot.x*W,shot.y*H);
  const u=(age-125)/335;
  ctx.globalAlpha=1-u;
  ctx.lineWidth=4;ctx.strokeStyle=hit?'#ffd041':'#fff';
  ctx.beginPath();ctx.arc(0,0,10+40*u,0,2*Math.PI);ctx.stroke();
  if(hit){
   ctx.fillStyle='#ffdf62';
   for(let i=0;i<9;i++){
    const d=18+u*(54+i%3*13),a=i*2*Math.PI/9;
    ctx.beginPath();ctx.arc(Math.cos(a)*d,Math.sin(a)*d+u*14,5,0,2*Math.PI);ctx.fill();
   }
  }
  ctx.textAlign='center';ctx.fillStyle=hit?'#ffde67':'white';
  ctx.font='bold 29px system-ui';ctx.shadowColor='#352307';ctx.shadowBlur=4;
  ctx.fillText(hit?'+1':'빗나감',0,-24-55*u);
  ctx.restore();
 }
 function play({seed,tone=()=>{},vibrate=()=>{}}){
  if(document.getElementById('kuwaBirds'))throw Error('이미 새총에 도전 중입니다.');
  preload();
  const modal=document.createElement('dialog');
  modal.id='kuwaBirds';modal.setAttribute('aria-label','빨강쿠와새 새총 도전');
  modal.innerHTML='<div class="ku-air"><canvas width="1080" height="1920" tabindex="0" aria-label="열매를 문 새를 터치하세요. 키보드는 방향키로 조준하고 스페이스로 발사하세요."></canvas>'+
   '<div class="ku-readout"><span>열매 <b>0/5</b></span><span>시간 <time>30</time>초</span><span>새총 <b>8</b>발</span><i></i></div>'+
   '<div class="ku-hint" role="status">황금 열매를 문 새 5마리를 터치하세요</div></div>';
  const canvas=modal.querySelector('canvas'),ctx=canvas.getContext('2d');
  const bar=modal.querySelector('.ku-readout'),clock=bar.querySelector('time'),meter=bar.querySelector('i');
  const [hits,ammo]=bar.querySelectorAll('b'),hint=modal.querySelector('.ku-hint');
  const shots=[],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start=performance.now(),now=()=>Math.floor(performance.now()-start);
  let state=flight.evaluate(seed,shots),end=null,raf,aim;
  ctx.scale(2,2);
  document.body.append(modal);modal.showModal();canvas.focus({preventScroll:true});
  return new Promise(resolve=>{
   function finish(t){
    if(end!==null)return;
    end=t;
    hint.dataset.result=state.success?'ok':'fail';
    hint.textContent=state.success?'5마리 명중!':state.reason==='flock'?'화난 쿠와새가 몰려와요!':state.reason==='empty'?'새총을 모두 썼어요':'시간이 다 됐어요';
    tone(state.success?'landHigh':'warning');
    vibrate(state.success?[45,65,85]:state.reason==='flock'?[150,55,150,65,280]:120);
    setTimeout(()=>{
     cancelAnimationFrame(raf);
     modal.close();modal.remove();
     resolve({shots});
    },state.reason==='flock'?1180:760);
   }
   function fire(x,y){
    const t=now();
    if(end!==null||t>=flight.duration||x<0||x>1||y<0||y>1||
      (state.lastTime!==null&&t-state.lastTime<flight.reload))return;
    shots.push({x,y,t});
    state=flight.evaluate(seed,shots);
    hits.textContent=state.hits+'/'+flight.goal;
    ammo.textContent=flight.capacity-shots.length;
    if(state.success||state.failed){finish(t);return}
    if(state.fastAt!==null){
     hint.toggleAttribute('data-fast',true);
     hint.textContent='새들이 빨라졌어요!  '+(flight.goal-state.hits)+'마리 남음';
    }
    tone(state.lastBird===null?'miss':'bite');vibrate(state.lastBird===null?18:40);
   }
   function paint(){
    const t=now();
    if(t>=flight.duration&&end===null)finish(flight.duration);
    const ms=end??t,left=Math.max(0,flight.duration-ms),secs=String(Math.ceil(left/1000));
    if(clock.textContent!==secs)clock.textContent=secs;
    bar.toggleAttribute('data-hot',left<=5000);
    meter.style.transform='scaleX('+(left/flight.duration)+')';
    ctx.clearRect(0,0,W,H);
    if(ready(sky))ctx.drawImage(sky,0,0,W,H);
    const flock=flight.frame(seed,ms,state);
    if(state.reason==='flock'){
     const u=reduced?.36:Math.min(1,(t-end)/890);
     for(const b of flock){
      const leading=b.id===state.lastBird;
      const dx=leading?.5:.5+.40*Math.cos(b.slot*2.7);
      const dy=leading?.42:.42+.31*Math.sin(b.slot*2.7);
      b.x+=(dx-b.x)*u;b.y+=(dy-b.y)*u;b.size+=u*u*(leading?1.02:.39);
     }
     flock.sort((a,b)=>a.size-b.size);
    }
    for(const bird of flock)drawBird(ctx,bird,t,state.reason==='flock');
    if(shots.length&&state.reason!=='flock')effect(ctx,shots.at(-1),t-state.lastTime,state.lastBird!==null);
    if(aim&&end===null){
     ctx.beginPath();ctx.arc(aim.x*W,aim.y*H,22,0,2*Math.PI);
     ctx.strokeStyle='#07364c';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke();
    }
    raf=requestAnimationFrame(paint);
   }
   canvas.addEventListener('pointerdown',e=>{
    e.preventDefault();if(!e.isPrimary||e.button!==0)return;
    const r=canvas.getBoundingClientRect();aim=null;
    fire((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
   });
   modal.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code))return;
    e.preventDefault();aim??={x:.5,y:.33};
    if(e.code==='Space'||e.code==='Enter'){if(!e.repeat)fire(aim.x,aim.y);return}
    const dx=(e.code==='ArrowRight')-(e.code==='ArrowLeft'),dy=(e.code==='ArrowDown')-(e.code==='ArrowUp');
    aim.x=Math.min(1,Math.max(0,aim.x+dx*.046));aim.y=Math.min(1,Math.max(0,aim.y+dy*.027));
   });
   modal.addEventListener('cancel',e=>e.preventDefault());
   paint();
  });
 }
 return {preload,play};
})();
