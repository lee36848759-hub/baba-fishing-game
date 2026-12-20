// Seri's island is a still sea. Only the light reflected on it moves.
const WitchScene=(()=>{
 'use strict';
 let island;
 const preload=()=>island??=BabaArt.image('rpg/witch/island.webp');
 const ready=()=>BabaArt.ready(preload());
 const {sin,cos,PI,min,max}=Math;
 // Keep the moon round in landscape. Blend the island into a longer
 // horizon using the same night clouds and water colours at either side.
 let coast,cloud;
 function feather(x,y,width,height,margin,vertical=false){
  const surface=document.createElement('canvas');
  surface.width=width;surface.height=height;
  const c=surface.getContext('2d');
  c.drawImage(island,x,y,width,height,0,0,width,height);
  c.globalCompositeOperation='destination-in';
  for(const up of vertical?[false,true]:[false]){
   const fade=c.createLinearGradient(0,0,up?0:width,up?height:0);
   fade.addColorStop(0,'transparent');fade.addColorStop(margin,'#000');
   fade.addColorStop(1-margin,'#000');fade.addColorStop(1,'transparent');
   c.fillStyle=fade;c.fillRect(0,0,width,height);
  }
  return surface;
 }
 function twilight(c,w,h,line,t){
  const sky=c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#020d37');sky.addColorStop(line*.48,'#092983');
  sky.addColorStop(line*.78,'#4a4bb0');sky.addColorStop(line-.01,'#778eef');
  sky.addColorStop(line,'#98b0ff');sky.addColorStop(line+.001,'#3653af');
  sky.addColorStop(line+.11,'#0a3188');sky.addColorStop(.78,'#051954');sky.addColorStop(1,'#073583');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  c.save();
  if(cloud){
   const side=min(w*.47,h*.59);
   for(let i=0;i<2;i++){
    const x=w-side*(i?.8:.93),y=h*(i?.045:.013);
    c.globalAlpha=i?.59:.73;
    c.drawImage(cloud,x,y,side,h*.403);
    c.save();c.translate(0,h*line);c.scale(1,-.45);
    c.globalAlpha=.16;
    c.drawImage(cloud,x,y-h*line,side,h*.403);c.restore();
    c.translate(w,0);c.scale(-1,1);
   }
  }
  c.fillStyle='#c6efff';
  for(let i=0;i<200;i++){
   const u=(i*.61803399)%1,v=(i*.74117)%1;
   const r=h*(.00068+.00078*(i%3));
   c.globalAlpha=(.67+.22*sin(1.3*t+i))*(1-v);
   c.fillRect(u*w,v*h*line,r,r);
   c.globalAlpha=.13*(1-v);
   c.fillRect(u*w,h*(line+.002+v*v*.21),r*(4+v*12),r*.66);
  }
  c.restore();
 }
 function shore(c,w,h,t,reduced){
  const loaded=ready(),iw=loaded?island.naturalWidth:941,ih=loaded?island.naturalHeight:1672;
  // Row 716 sits just under the pier. Anchor it in both cameras.
  const line=.428,seam=ih*line,horizon=h*line;
  const fit=max(h/ih,min(1.08*h/ih,w/iw)),span=iw*fit,left=(w-span)*.5;
  const sy=seam-horizon/fit;
  const view={sx:-left/fit,sy,iw,ih,fit,horizon,castX:w*.55,castY:h*.605};
  if(loaded&&left>0&&typeof document!=='undefined'){
   coast??=feather(0,0,iw,ih,.095);
   cloud??=feather(713,81,228,346,.23,true);
  }
  if(!loaded||left>0)twilight(c,w,h,line,t);
  if(!loaded)return view;
  const art=left>0&&coast?coast:island;
  c.drawImage(art,left,-sy*fit,span,ih*fit);
  // Thin ribbons of the painted reflections catch light at different
  // distances. Keep the stone pier and the shore completely still.
  if(!reduced){
   c.globalAlpha=.76;
   for(let i=0;i<24;i++){
    const y=seam+ih*(.013+i*.0097);
    const shift=sin(t*(1.1+.04*(i%5))+i*4.2)*(1.5+(i%4)*.86);
    const stripe=1.7+(i%3)*1.1;
    c.drawImage(art,8+shift,y,iw-16,stripe,left+8*fit,(y-sy)*fit,span-16*fit,stripe*fit);
   }
   c.globalAlpha=1;
  }
  return view;
 }
 function glow(c,x,y,r,opacity,warm){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffbe9');g.addColorStop(.16,warm?'#ffc484':'#9efaff');
  g.addColorStop(.44,warm?'#ff814c47':'#648cff63');g.addColorStop(1,'#795bff00');
  c.globalAlpha=opacity;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
 }
 function lights(c,w,h,t,view,fight){
  const {fit,sx,sy,horizon}=view,unit=min(w,h);
  c.globalCompositeOperation='lighter';
  // Keep the glow aligned with lanterns in the painting.
  for(const [x,y] of [[340,659],[371,675],[188,445],[270,442],[639,429],[765,679]]){
   const pulse=.26+.06*cos(t*2.5+x)+.03*sin(t*4.4+y);
   glow(c,(x-sx)*fit,(y-sy)*fit,fit*33,pulse,true);
  }
  for(let i=0;i<16;i++){
   const u=(i*.618+t*(.034+.007*(i%4)))%1;
   const x=w*((i*.337+.085)%1)+unit*.028*sin(i+u*7);
   const y=horizon+h*(.232-u*.39)+unit*.013*cos(i*17+u*11);
   const r=unit*(.008+.006*(i%3));
   const opacity=sin(u*PI)**2*(.66+.22*sin(i+2*t))*(fight?.58:1);
   glow(c,x,y,r,opacity,i%4===0);
  }
  // Points of light on the water widen towards the camera.
  for(let i=0;i<29;i++){
   const p=(i*.422)%1,shine=max(0,sin(t*(1.37+i%4*.17)+i*13))**6;
   if(shine<.02)continue;
   const x=w*((i*.754+.092)%1),y=horizon+h*(.025+p*.237),r=unit*(.004+.014*p);
   c.fillStyle=i%3?'#8de4ff':'#ffdb85';c.globalAlpha=shine*.72;
   c.beginPath();c.ellipse(x,y,r,r*.09,0,0,PI*2);c.fill();
   c.beginPath();c.ellipse(x,y,r*.072,r*.62,0,0,PI*2);c.fill();
  }
 }
 function draw(c,w,h,time,{fight=false,reduced=false}={}){
  const t=reduced?0:time;
  c.save();
  const view=shore(c,w,h,t,reduced);
  lights(c,w,h,t,view,fight);
  c.restore();
  // The lower camera sees the brass tip but not the cut edge of the sail.
  if(fight){
   c.save();c.beginPath();c.rect(0,h*.85,w,h*.15);c.clip();
  }
  view.deckY=SailingShip.bow(c,w,h,'witchIsland',fight).ground;
  if(fight)c.restore();
  return view;
 }
 return {preload,ready,draw};
})();
