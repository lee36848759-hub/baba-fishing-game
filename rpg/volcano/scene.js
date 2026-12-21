// The village pier ends at row 562 of the painted 1122 × 1402 coast.
// Reserve the nearest water for the ship and keep both cameras on the same horizon.
const VolcanoScene=(()=>{
 'use strict';
 const {min,max,sin,PI}=Math;
 const iw=1122,ih=1402,height=1220,shore=562;
 let island,margins;
 const preload=()=>island??=BabaArt.image('rpg/volcano/island.webp');
 const ready=()=>BabaArt.ready(preload());

 function fallback(c,w,h){
  const paint=c.createLinearGradient(0,0,0,h);
  paint.addColorStop(0,'#1168bd');paint.addColorStop(.34,'#ffbc7c');
  paint.addColorStop(shore/height,'#ffe9c7');
  paint.addColorStop((shore+2)/height,'#bf5445');
  paint.addColorStop(.64,'#196b8f');paint.addColorStop(1,'#054c6c');
  c.fillStyle=paint;c.fillRect(0,0,w,h);
 }
 // Only wide stages need side plates. Keep the original volcano and houses
 // in the centre and continue open sky and blue water past the headlands.
 function margin(east){
  const tile=document.createElement('canvas');
  tile.width=480;tile.height=height;
  const c=tile.getContext('2d');
  if(!east){c.translate(480,0);c.scale(-1,1)}
  c.drawImage(island,east?881:0,0,241,east?206:186,0,0,480,528);
  const mist=c.createLinearGradient(0,180,0,528);
  mist.addColorStop(0,'#daf4ff00');mist.addColorStop(.74,'#d7ecff84');
  mist.addColorStop(1,east?'#fff6ed':'#fff1c4');
  c.fillStyle=mist;c.fillRect(0,180,480,349);
  c.drawImage(island,east?856:0,shore+3,266,height-shore-3,0,527,480,height-527);
  const fog=c.createLinearGradient(0,527,0,613);
  fog.addColorStop(0,'#7293c7');fog.addColorStop(1,'#adc9ef00');
  c.fillStyle=fog;c.fillRect(0,527,480,86);
  const blend=c.createLinearGradient(0,0,48,0);
  blend.addColorStop(0,'transparent');blend.addColorStop(1,'black');
  c.globalCompositeOperation='destination-in';c.fillStyle=blend;c.fillRect(0,0,480,height);
  return tile;
 }
 // Landmarks along the winding channel stop above the stone bridge.
 const flow=[[628,198],[648,242],[578,269],[596,292],[543,302],[519,329],
             [476,348],[546,368],[619,389],[646,413],[589,435],[549,450],[548,464]];
 function eruption(c,t){
  c.globalCompositeOperation='lighter';
  // Each ember follows a short ballistic arc from the crater.
  for(let i=0;i<18;i++){
   const f=(i*.619+t*(.47+.036*(i%7)))%1;
   const x=560+((i%2?1:-1)*(66+19*(i%6)))*f;
   const y=140+f*36-f*(1-f)*(245+(i%5)*51);
   const r=1.1+(i%3)*.55;
   c.globalAlpha=sin(PI*f)*.9;
   c.fillStyle='#ff6333';c.beginPath();c.arc(x,y,r*2.1,0,2*PI);c.fill();
   c.fillStyle='#fff393';c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
  }
  c.fillStyle='#ffb22e';
  for(let i=0;i<5;i++){
   const p=(t*1.7+i*2.4)%(flow.length-1),k=Math.floor(p),f=p-k;
   const [ax,ay]=flow[k],[bx,by]=flow[k+1];
   c.globalAlpha=.33*sin(p*PI/(flow.length-1));
   c.beginPath();
   c.ellipse(ax+(bx-ax)*f,ay+(by-ay)*f,7,2.4,Math.atan2(by-ay,bx-ax),0,2*PI);c.fill();
  }
 }
 function currents(c,t){
  // Ripple only open water. Keep the jetty and the moored boats still.
  c.globalAlpha=.72;
  for(let i=0;i<24;i++){
   const y=shore+14+i*(6+i*.56),depth=1+i*.135;
   const offset=sin(t*1.35+i*1.67)*depth;
   c.drawImage(island,6+offset,y,iw-12,depth,6,y,iw-12,depth);
  }
  c.globalCompositeOperation='lighter';
  c.fillStyle='#ffdd96';
  for(let i=0;i<28;i++){
   const glint=max(0,sin(2.2*t+i*13.78))**5;
   if(glint<.03)continue;
   const z=(i*.382)%1;
   const x=563+sin(i*5.71)*(36+95*z)+sin(t+i)*8,y=shore+18+z*420;
   c.globalAlpha=.68*glint;
   c.beginPath();c.ellipse(x,y,5+13*z,1+z,0,0,2*PI);c.fill();
  }
 }
 function draw(c,w,h,time,{fight=false,reduced=false,hud=false}={}){
  const fit=h/height,span=max(iw*fit,min(w,h*1.06)),side=(w-span)*.5;
  // In portrait standby the readouts obscure the centre of the sky.
  // Frame the eruption in the gap between the readouts and sound controls.
  const left=side+(hud&&side<0?min(-side,w*.19):0);
  const view={sx:-left*iw/span,sy:0,fit,iw,ih,horizon:h*shore/height,castX:w*.565,castY:h*.603};
  c.save();
  if(!ready())fallback(c,w,h);
  else{
   c.drawImage(island,0,0,iw,height,left,0,span,h);
   if(side>0){
    margins??=[margin(false),margin(true)];
    const width=max(side/.9,h*.38);
    c.drawImage(margins[0],side-width*.9,0,width,h);
    c.drawImage(margins[1],w-side-width*.1,0,width,h);
   }
   if(!reduced){
    c.translate(left,0);c.scale(span/iw,fit);
    currents(c,time);eruption(c,time);
   }
  }
  c.restore();
  c.save();
  if(fight){c.beginPath();c.rect(0,h*.85,w,h*.15);c.clip()}
  view.deckY=SailingShip.bow(c,w,h,'volcanoIsland',fight).ground;
  c.restore();
  return view;
 }
 return {preload,ready,draw};
})();
