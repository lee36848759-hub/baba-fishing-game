// The health kit belongs to the whole fight (including multi-stage catches).
// Charge only under load. Spare time in one rush carries to the next rush.
const Heartbeat=(()=>{
 function advance(kit,rush,drag,dt,time){
  if(!kit)return false;
  const beat=kit.heartbeat??={charge:0,turns:0,armedAt:null};
  if(beat.armedAt!=null)return false;
  if(rush){
   if(drag)beat.charge=Math.min(1,beat.charge+dt);
   return false;
  }
  if(beat.charge<1-1e-9)return false;
  beat.turns=3;beat.armedAt=time;
  return true;
 }
 // Called only when a regular winding turn actually succeeds.
 function consume(kit,time){
  const beat=kit?.heartbeat;
  if(!beat?.turns)return false;
  beat.turns--;beat.spentAt=time;
  return true;
 }
 // Two damped valve sounds with audible harmonics for small phone speakers.
 function sound(audio){
  const rate=audio.sampleRate,buffer=audio.createBuffer(1,Math.ceil(rate*.54),rate);
  const samples=buffer.getChannelData(0);
  for(const [offset,hz,gain,decay] of [[0,79,.73,19],[.176,103,.52,23]]){
   const start=Math.round(offset*rate);
   for(let i=start;i<samples.length;i++){
    const t=(i-start)/rate;
    const phase=2*Math.PI*hz*(t+.018*(1-Math.exp(-46*t)));
    samples[i]+=gain*Math.min(1,t/.006)*Math.exp(-decay*t)*
      (Math.sin(phase)+.38*Math.sin(2*phase)+.18*Math.sin(3*phase));
   }
  }
  return buffer;
 }

 const tau=Math.PI*2;
 function disc(ctx,x,y,r,color){
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=color;ctx.fill();
 }
 function light(ctx,x,y,r,hot){
  disc(ctx,x,y,r+1,'#3d160b');
  disc(ctx,x,y,r,'#efb057');
  disc(ctx,x,y,r-.6,hot?'#ff3134':'#4c2432');
  if(hot)disc(ctx,x-.3,y-.6,r*.56,'#fff2b7');
 }
 // Rotate the painted brass spokes inside each exposed pinion, keeping the
 // fixed bridge, its screws, the glass heart and the winding arm on top.
 const gears=new WeakMap();
 function pinion(ctx,art,x,y,r,a){
  let wheel=gears.get(art);
  if(!wheel){
   // Only the top half of the six-spoke wheel is exposed in the portrait.
   // Reconstruct the hidden spokes once so no piece of the crank rotates.
   wheel=document.createElement('canvas');wheel.width=wheel.height=68;
   const face=wheel.getContext('2d');
   face.translate(34,34);
   for(let i=0;i<2;i++){
    face.save();face.beginPath();face.arc(0,0,33,-Math.PI-.02,.02);face.closePath();face.clip();
    face.drawImage(art,-351,-219,540,534);face.restore();face.rotate(Math.PI);
   }
   gears.set(art,wheel);
  }
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  ctx.drawImage(wheel,-r,-r,2*r,2*r);ctx.restore();
 }
 // All landmarks are local to the 540 x 534 reel painting, before the
 // wrist, crank, active hand or camera transforms are applied.
 function reel(ctx,art,beat,time,phase,reduced){
  const left=beat?.turns||0;
  const spent=beat?.armedAt!=null&&!left;
  // The two fixed-tick simulators express the same charge in 20 Hz ticks.
  const charge=spent?0:left?1:Math.min(1,beat?.charge??((beat?.dragTicks||0)/20));
  const pulse=reduced?.5:Math.pow(Math.max(0,Math.cos(time*7.8)),5);
  const flash=!reduced&&beat?.spentAt!=null?Math.max(0,1-(time-beat.spentAt)*5):0;
  const intensity=Math.min(1,charge*(.60+.40*pulse)+flash*.60);
  ctx.save();ctx.scale(1/540,1/534);
  if(!reduced){
   const a=phase+(left?3*time:0);
   ctx.save();ctx.beginPath();ctx.moveTo(271,157);ctx.lineTo(394,157);ctx.lineTo(394,220);
   ctx.lineTo(368,220);ctx.lineTo(342,247);ctx.lineTo(342,259);ctx.lineTo(273,259);ctx.closePath();ctx.clip();
   pinion(ctx,art,351,219,32,a);ctx.restore();
   ctx.save();ctx.beginPath();ctx.rect(280,243,53,34);ctx.clip();
   pinion(ctx,art,315,274,26,-a*1.2);ctx.restore();
  }
  if(intensity>0){
   ctx.save();ctx.globalCompositeOperation='lighter';
   const halo=ctx.createRadialGradient(402,267,7,402,267,83);
   halo.addColorStop(0,'#ff9b53');halo.addColorStop(.43,'#f32710bb');halo.addColorStop(1,'#df001000');
   ctx.globalAlpha*=intensity;disc(ctx,402,267,83,halo);ctx.restore();
  }
  for(let i=0;i<3;i++){
   const a=(i-1)*.44,hot=left?i<left:charge*3>=i+1;
   const x=402+66*Math.cos(a),y=262+66*Math.sin(a);
   disc(ctx,x,y,10,'#391808');disc(ctx,x,y,8.7,'#ffd479');
   disc(ctx,x,y,7,hot?'#ff201f':'#401725');
   disc(ctx,x-1,y-1.5,4,hot?'#fff9bf':'#7e4c49');
  }
  ctx.restore();
 }
 function banner(ctx,w,h,beat,time,reduced){
  if(beat?.armedAt==null)return;
  const age=time-beat.armedAt;
  if(age<0||age>1.45)return;
  const size=Math.min(1.18,w/355,h/390);
  ctx.save();ctx.translate(w*.5,h*.43);ctx.scale(size,size);
  if(!reduced)ctx.globalAlpha*=Math.min(1,.35+age*6,(1.45-age)*4);
  const plate=ctx.createLinearGradient(0,-21,0,21);
  plate.addColorStop(0,'#812633');plate.addColorStop(.5,'#460e24');plate.addColorStop(1,'#170f1f');
  ctx.beginPath();ctx.moveTo(-113,0);ctx.lineTo(-96,-21);ctx.lineTo(96,-21);
  ctx.lineTo(113,0);ctx.lineTo(96,21);ctx.lineTo(-96,21);ctx.closePath();
  ctx.fillStyle=plate;ctx.fill();ctx.lineWidth=1.4;ctx.strokeStyle='#f6c571';ctx.stroke();
  ctx.font='italic 900 22px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fff4bd';ctx.fillText('HEART BEAT!',0,-3,175);
  for(let i=0;i<3;i++)light(ctx,(i-1)*15,13,3,i<beat.turns);
  ctx.restore();
 }
 return {advance,consume,reel,banner,sound};
})();
