// Keep the wreck and the moon together even when the menu changes aspect ratio.
const GhostIslandSea=(()=>{
 let portrait,landscape,deck;
 function layout(w,h){
  if(w/h>=1){
   const width=Math.max(h*2,w),height=Math.min(width*.5,h*1.28);
   const horizon=h*.52,x=Math.max((w-width)*.5,.05*w-.216*width);
   return {wide:true,width,height,x,y:horizon-height*.52,horizon};
  }
  const width=w*1.08,height=width*1.5,horizon=h*(w/h<.8?.51:.49);
  return {wide:false,width,height,x:(w-width)*.5,y:horizon-height*.43,horizon};
 }
 function shore(c,bg,h,{width,height,x,y}){
  if(y<=0){
   c.drawImage(bg,x,y,width,height);
   return;
  }
  // On tall screens only extend the upper sky and near water.
  const iw=bg.naturalWidth,ih=bg.naturalHeight;
  const top=y+height*.115,water=y+height*.68;
  c.drawImage(bg,0,0,iw,ih*.115,x,0,width,top+.5);
  c.drawImage(bg,0,ih*.115,iw,ih*.565,x,top,width,water-top+.5);
  c.drawImage(bg,0,ih*.68,iw,ih*.32,x,water,width,h-water);
 }
 function wake(c,w,h,{x,width,height,horizon,wide},t,still){
  // Wisps skim the reef, leaving the ship's lanterns and the moon unobscured.
  c.save();
  c.globalCompositeOperation='screen';
  const span=Math.max(.38*w,.44*width);
  c.translate(w*.5,horizon-.021*height);c.scale(1,.105);
  for(let i=0;i<3;i++){
   const dx=w*((i-1)*.37+.074*Math.sin(t*.16+i*2));
   const p=c.createRadialGradient(dx,0,0,dx,0,span);
   p.addColorStop(0,'rgba(128,230,255,.18)');p.addColorStop(1,'rgba(100,197,245,0)');
   c.fillStyle=p;c.fillRect(dx-span,-span,span*2,span*2);
  }
  c.restore();
  if(still)return;
  c.save();
  c.globalCompositeOperation='lighter';
  const unit=Math.min(w,h),rise=height*.109;
  for(let i=0;i<13;i++){
   const age=(i*.618+t*(.11+i%4*.015))%1;
   const dx=x+width*(.14+.69*((.382*i)%1)+.012*Math.sin(t*1.2+i));
   const dy=horizon+height*(.017+.009*Math.sin(i))-rise*age;
   c.globalAlpha=Math.sin(age*Math.PI)*.76;
   c.fillStyle='#71f5ed';c.shadowColor='#16ebff';c.shadowBlur=7;
   c.beginPath();c.ellipse(dx,dy,unit*.0024,unit*.0033,0,0,Math.PI*2);c.fill();
  }
  c.shadowBlur=0;c.lineWidth=Math.max(.8,unit*.002);c.strokeStyle='#cafbff';
  for(let i=0;i<22;i++){
   const p=(i*.382+t*.037)%1;
   const dx=x+width*((wide?.56:.585)+(wide?.06:.13)*Math.sin(i*7.4+p*6.28));
   const dy=horizon+h*(.045+p*.34);
   c.globalAlpha=.32*Math.sin(p*Math.PI)*(.5+.5*Math.sin(t*2.6+i));
   c.beginPath();c.moveTo(dx,dy);c.lineTo(dx+unit*(.008+p*.039),dy-.6);c.stroke();
  }
  c.restore();
 }
 function bow(c,w,h){
  deck??=BabaArt.image('assets/newsea/boat-deck.webp');
  const width=Math.max(w*1.02,h*.60),height=Math.min(width*724/1120,h*.66),rim=h*.73;
  if(BabaArt.ready(deck)){
   c.drawImage(BabaArt.material(deck,'ghostIsland',1.5),(w-width)/2,rim-height*185/724,width,height);
   return;
  }
  // A floor is present even before the deck has decoded.
  c.save();
  c.beginPath();c.moveTo(0,rim+.07*h);c.quadraticCurveTo(w*.5,rim-.07*h,w,rim+.07*h);
  c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.clip();
  const wood=c.createLinearGradient(0,rim,0,h);
  wood.addColorStop(0,'#6583a0');wood.addColorStop(.06,'#152a40');
  wood.addColorStop(.2,'#253042');wood.addColorStop(1,'#10142a');
  c.fillStyle=wood;c.fillRect(0,rim,w,h-rim);
  c.fillStyle='#0c192b';for(let i=0;i<9;i++)c.fillRect(0,rim+(.07+i*.032)*h,w,1.4);
  c.restore();
 }
 function draw(c,w,h,time,{fight=false,reduced=false}={}){
  const view=layout(w,h);
  const island=view.wide?(landscape??=BabaArt.image('rpg/ghost/island-wide.webp')):(portrait??=BabaArt.image('rpg/ghost/island.webp'));
  if(BabaArt.ready(island)){
   shore(c,island,h,view);
   wake(c,w,h,view,reduced?0:time,reduced);
  }else{
   c.fillStyle='#101839';c.fillRect(0,0,w,h);
   c.fillStyle='#092347';c.fillRect(0,view.horizon,w,h-view.horizon);
  }
  if(!fight)bow(c,w,h);
  return view.horizon;
 }
 return {draw,layout};
})();
