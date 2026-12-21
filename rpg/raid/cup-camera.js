'use strict';
// Only visual state lives here. Replays use ticks and controls, never frame timing.
function createCupPainter({fishingGear,animateRodMotion,paintFirstPerson,calmMotion}){
 let previous,gear,pose,arena,stamp=0,nextPaint=-Infinity,wave=-1,kick=0,lastFlash=null;
 let swimmingAt=0;
 const splashes=[];
 const strokes=new Set(['power','max','doubleMax','moonMax','critical']);
 return function drawFishing(canvas,g){
  const clock=performance.now(),reduced=calmMotion.matches;
  if(previous===g&&(reduced?clock-stamp<65:clock+2<nextPaint))return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const angler=g.config.angler;
  if(previous!==g){
   previous=g;stamp=0;nextPaint=-Infinity;wave=-1;lastFlash=null;kick=0;
   pose={age:0,crank:0,spool:0};
   splashes.length=0;
   gear=fishingGear(angler,'fishing');
   FightRig.prepareGear(gear,angler.hero);
   arena=BabaArt.image('rpg/raid/baba-cup.webp');
  }
  // Keep a stable cadence despite fractional display intervals. Never replay a missed frame.
  const period=1000/60;
  nextPaint=(clock-nextPaint>=period?clock:nextPaint)+period;
  const scale=Math.min(2,window.devicePixelRatio||1,Math.sqrt(1600000/(w*h)));
  const cw=Math.round(w*scale),ch=Math.round(h*scale);
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
  const ctx=canvas.getContext('2d');
  ctx.setTransform(cw/w,0,0,ch/h,0,0);
  ctx.clearRect(0,0,w,h);
  const dt=stamp?Math.min(.08,(clock-stamp)/1000):.016;
  stamp=clock;
  const time=reduced?0:clock/1000;
  // Keep the base of the trophy above the line contact, including on wide phones.
  let horizon=h*.40;
  if(arena.naturalWidth&&arena.naturalHeight){
   const iw=arena.naturalWidth,ih=arena.naturalHeight;
   const fit=Math.max(w/iw,h/ih),sw=w/fit,sh=h/fit;
   const sx=(iw-sw)*.58,sy=Math.max(0,Math.min(ih-sh,ih*.375-sh*(w>h?.52:.405)));
   horizon=(ih*.375-sy)*fit;
   ctx.drawImage(arena,sx,sy,sw,sh,0,0,w,h);
  }
  if(wave!==g.wave){wave=g.wave;pose.age=0;kick=0}
  const stage=ContestEngine.stage(g),run=stage==='rush',drag=!g.wait&&g.mode===2;
  const reel=!g.wait&&g.mode===1&&!g.reelMiss,critical=stage==='critical';
  if(g.flash!==lastFlash){
   lastFlash=g.flash;
   if(!reduced&&strokes.has(lastFlash?.key)&&g.t-lastFlash.at<6)kick=1;
  }
  const near=Math.max(0,Math.min(1,1-g.distance/g.initial));
  const frozen=!g.wait&&!critical&&g.t<g.rewindUntil;
  if(!frozen)swimmingAt=time;
  const aim=pose.aim;
  const side=(g.index%2?1:-1)*(.7+.24*Math.sin(swimmingAt*1.45));
  animateRodMotion(pose,dt,time,gear,g.wait?0:g.tension,run?1.5:0,
    drag,reel,critical,kick,side);
  if(frozen&&aim!=null)pose.aim=aim;
  kick=Math.max(0,kick-2.3*dt);
  const point={x:w*(.5+.085*pose.aim+.013*Math.sin(swimmingAt*1.3)),
   y:horizon+(h-horizon)*(.23+.16*near+.018*Math.sin(swimmingAt*.82))};
  for(let i=splashes.length-1;i>=0;i--){
   const drop=splashes[i];
   drop.life-=dt;
   if(drop.life<=0){splashes.splice(i,1);continue}
   drop.x+=drop.vx*dt;drop.y+=drop.vy*dt;drop.vy+=265*dt;
  }
  if(!reduced&&(run||kick>.45)&&splashes.length<32){
   for(let i=0;i<2;i++){
    const a=Math.sin(clock*.034+i*7);
    splashes.push({x:point.x,y:point.y,vx:(i?1:-1)*(42+30*a),
     vy:-80-33*a,life:.42+.12*a,r:1+.35*a});
   }
  }
  const frame={ctx,heartbeat:g.kit?.heartbeat,span:Math.min(w,h),time,drag,critical,splashes,
   glow:Math.min(1,(g.glow||0)/(12*g.config.rate)),
   burst:lastFlash?.key==='doubleMax'&&g.t-lastFlash.at<12};
  paintFirstPerson(ctx,w,h,time,pose,gear,angler,point,point,null,frame);
  if(frozen)SeriRewind.draw(ctx,w,h,2-(g.rewindUntil-g.t)/g.config.rate,reduced);
 };
}
