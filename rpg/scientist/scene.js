// The bottom of the laboratory pier is row 677 in the 1122 x 1402 illustration.
const ScienceScene=(()=>{
 'use strict';
 const {min,max,PI,sin}=Math,sea=677/1402;
 let island,coast;
 const preload=()=>island??=BabaArt.image('rpg/scientist/island.webp');
 const ready=()=>BabaArt.ready(preload());
 // In wide views continue the clouds and open water past the painted coast.
 // Feather only the thin outer strip, leaving both towers in focus.
 function softEdges(width,height){
  const plate=document.createElement('canvas');
  plate.width=width;plate.height=height;
  const c=plate.getContext('2d');
  c.drawImage(island,0,0,width,height);
  const sides=c.createLinearGradient(0,0,width,0);
  sides.addColorStop(0,'transparent');sides.addColorStop(.048,'black');
  sides.addColorStop(.952,'black');sides.addColorStop(1,'transparent');
  c.globalCompositeOperation='destination-in';
  c.fillStyle=sides;c.fillRect(0,0,width,height);
  return plate;
 }
 function sky(c,w,h){
  const paint=c.createLinearGradient(0,0,0,h);
  paint.addColorStop(0,'#086c95');paint.addColorStop(.22,'#46b7cd');
  paint.addColorStop(.4,'#fee4b9');paint.addColorStop(sea,'#f4f1e1');
  paint.addColorStop(sea+.002,'#167aab');paint.addColorStop(.75,'#075d90');
  paint.addColorStop(1,'#009ea8');
  c.fillStyle=paint;c.fillRect(0,0,w,h);
 }
 function extend(c,w,h,left,iw,ih,span){
  const rim=Math.ceil(left+span*.05),line=sea*h;
  sky(c,w,h);
  c.save();
  for(let i=0;i<2;i++){
   c.translate(w,0);c.scale(-1,1);
   // Sample open sky and water away from the sun and its reflection.
   const skyWidth=max(rim,line*.87),waterWidth=max(rim,(h-line)*.58);
   c.drawImage(island,i?0:iw*.80,i?0:ih*.05,iw*.20,ih*.177,rim-skyWidth,0,skyWidth,line);
   c.drawImage(island,iw*.03,ih*sea,iw*.34,ih*(1-sea),rim-waterWidth,line,waterWidth,h-line);
  }
  c.restore();
 }
 function animate(c,w,h,t,left,span,iw,ih,art){
  const unit=min(w,h),fit=h/ih,sx=span/iw;
  // Displace thin strips of reflected light only below the timber pier.
  c.globalAlpha=.74;
  for(let i=0;i<27;i++){
   const y=ih*(sea+.009+.004*i+.00023*i*i);
   const shift=(1+i*.13)*sin(t*1.75+i*3.44);
   const thickness=1.1+i*.094;
   c.drawImage(art,8+shift,y,iw-16,thickness,left+8*sx,y*fit,span-16*sx,thickness*fit);
  }
  c.globalCompositeOperation='lighter';
  c.fillStyle='#fff4ba';
  for(let i=0;i<42;i++){
   const strength=max(0,sin(t*(1.3+.18*(i%5))+i*11))**5;
   if(strength<.025)continue;
   const depth=(i*.43271)%1,spread=i%3===0?1:.33;
   const x=w*(.5+(.625-.5)*min(1,span/w)+((i*.75421)%1-.5)*spread)+sin(t+i)*unit*.008;
   const y=h*(sea+.009+depth*.31),r=unit*(.005+depth*.015);
   c.globalAlpha=strength*.85;
   c.beginPath();c.ellipse(x,y,r,r*.085,0,0,PI*2);c.fill();
   c.beginPath();c.ellipse(x,y,r*.08,r*.6,0,0,PI*2);c.fill();
  }
  // Alternate between the two charged terminals without flashing the sky.
  for(const [x,y] of [[265,205],[814,212]]){
   const cx=left+x/1122*span,cy=h*y/1402,r=h*.046;
   const flare=c.createRadialGradient(cx,cy,0,cx,cy,r);
   flare.addColorStop(0,'#e5ffff');flare.addColorStop(.3,'#71ddff');
   flare.addColorStop(1,'#3427dc00');
   c.globalAlpha=.16+.38*max(0,sin(2.3*t+x))**5;
   c.fillStyle=flare;c.fillRect(cx-r,cy-r,2*r,2*r);
  }
 }
 function draw(c,w,h,time,{fight=false,reduced=false}={}){
  const loaded=ready(),iw=loaded?island.naturalWidth:1122,ih=loaded?island.naturalHeight:1402;
  const fit=h/ih,span=max(iw*fit,min(w,h*1.01)),left=(w-span)/2;
  const view={sx:-left*iw/span,sy:0,fit,iw,ih,horizon:h*sea,castX:w*.565,castY:h*.603};
  c.save();
  if(!loaded)sky(c,w,h);
  else{
   let art=island;
   if(left>0){
    extend(c,w,h,left,iw,ih,span);
    art=coast??=softEdges(iw,ih);
   }
   c.drawImage(art,left,0,span,h);
   if(!reduced)animate(c,w,h,time,left,span,iw,ih,art);
  }
  c.restore();
  c.save();
  if(fight){c.beginPath();c.rect(0,h*.85,w,h*.15);c.clip()}
  view.deckY=SailingShip.bow(c,w,h,'scientistIsland',fight).ground;
  c.restore();
  return view;
 }
 return {preload,ready,draw};
})();
