// Kuwa is a fixed, shore-side timber pier, outside the sailing ship renderer.
// Draw the sea and the jetty separately. Both cameras use the same planks,
// but the fighting camera sees only the near lip and its mooring post.
const KuwaScene=(()=>{
 'use strict';
 const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
 let island,pier,flock;
 // Two pairs at different depths. Their clock is the scenery clock, never
 // the slingshot round's seeded target simulation.
 const birds=[
  {right:true, offset:.17,level:.414,size:.065,hz:3.3,fruit:false},
  {right:true, offset:.48,level:.487,size:.077,hz:3.1,fruit:true},
  {right:false,offset:.46,level:.69,size:.118,hz:2.6,fruit:true},
  {right:false,offset:.14,level:.748,size:.092,hz:2.9,fruit:false}
 ];
 const strokes=[2,3,2,1,0,1];
 function drawFlock(c,w,h,horizon,t,fight){
  if(!BabaArt.ready(flock))return;
  const cell=flock.naturalWidth/4,unit=Math.min(w,horizon*1.65)*(fight?.78:1);
  for(const bird of birds){
   // Wrap only after both wingtips are off screen, even at full extension.
   const u=(bird.offset+t/(bird.right?15:10.5))%1;
   const x=w*(1.16*(bird.right?u:1-u)-.08);
   const size=unit*bird.size;
   if(x<-size*.6||x>w+size*.6)continue;
   const arc=u*9+bird.offset*19,beat=(t*bird.hz+bird.offset*13)%10;
   // Eight strokes then a short glide with wings outstretched.
   const stroke=beat<8?beat%1:0,frame=strokes[Math.floor(stroke*strokes.length)];
   // In portrait the fight meters cover the treetops. Bring the closer
   // pair down toward the village, just above the reel prompt.
   const lowPass=fight&&w<h&&!bird.right;
   const level=lowPass?Math.min(h*.297,horizon*(bird.level+.14)):horizon*bird.level;
   const y=level+horizon*(lowPass?.017:.032)*Math.sin(arc)+size*.028*Math.cos(2*Math.PI*stroke);
   c.save();
   c.translate(x,y);if(bird.right)c.scale(-1,1);
   c.rotate(-.12*Math.cos(arc));
   c.globalAlpha*=bird.right?.88:1;
   c.drawImage(flock,frame*cell,bird.fruit?0:cell,cell,cell,-size/2,-size/2,size,size);
   c.restore();
  }
 }
 function bay(c,w,h,horizon,t,reduced){
  const span=Math.min(w,h);
  if(!BabaArt.ready(island)){
   const wash=c.createLinearGradient(0,0,0,h);
   wash.addColorStop(0,'#2379d8');wash.addColorStop(horizon/h,'#fff0bb');
   wash.addColorStop(horizon/h,'#2ddac8');wash.addColorStop(1,'#09508f');
   c.fillStyle=wash;c.fillRect(0,0,w,h);return;
  }
  // The cove's waterline lies directly below the house roofs. On wider
  // screens move the camera down into the cove rather than flatten the sea.
  const iw=island.naturalWidth,ih=island.naturalHeight,seam=ih*.421;
  const sw=clamp(w*seam/horizon,iw*.824,iw),sx=(iw-sw)*.54;
  const sky=Math.min(seam,sw*horizon/w*1.22);
  const depth=Math.min(ih-seam,sw*(h-horizon)/w*1.15);
  c.drawImage(island,sx,seam-sky,sw,sky,0,0,w,horizon+1);
  c.drawImage(island,sx,seam,sw,depth,0,horizon,w,h-horizon);
  if(reduced)return;
  // Only sunlit wavelets move. The houses, pier and trees stay anchored.
  const sea=h-horizon;
  for(let i=0;i<23;i++){
   const p=.021+i*.042,y=horizon+p*sea;
   const dx=Math.sin(t*(1.15+p)+1.17*i)*(.95+2.8*p);
   c.drawImage(island,sx+sw*.025+dx,seam+p*depth,sw*.95,2,w*.025,y,w*.95,2*sea/depth);
  }
  c.fillStyle='#fffdea';
  for(let i=0;i<42;i++){
   const pulse=Math.sin(i*1.27+t*(1.19+i%4*.25))**12;
   if(pulse<.12)continue;
   const p=(i*.41773)%1,x=w*((i*.618+.031)%1);
   const y=horizon+sea*(.023+.91*p*p)+span*.002*Math.sin(t+i);
   const r=span*(.003+.011*p)*pulse;
   c.globalAlpha=pulse*.92;
   c.beginPath();c.ellipse(x,y,r*1.6,r*.14,0,0,Math.PI*2);c.fill();
   c.beginPath();c.ellipse(x,y,r*.08,r,0,0,Math.PI*2);c.fill();
  }
  // Pink blossoms drift away from the grove beside the waterfall.
  c.fillStyle='#ffccd7';
  for(let i=0;i<12;i++){
   const u=(i*.722+t*(.041+i%3*.015))%1;
   const x=w*((i*.364+u*.39+.028*Math.sin(13*u+i))%1);
   const y=horizon*.42+h*.6*u;
   const r=span*(.004+.002*(i%3));
   c.globalAlpha=.91*Math.sin(u*Math.PI);
   c.beginPath();c.ellipse(x,y,r,r*(.34+.27*Math.cos(i+4*t)),5*u+i+Math.sin(t*2.1+i),0,Math.PI*2);c.fill();
  }
  c.globalAlpha=1;
 }
 function clip(c,view){
  const {x,y,width,height}=view.pier;
  c.beginPath();
  c.moveTo(x+width*.15,y+height*.315);
  c.lineTo(x+width*.85,y+height*.315);
  c.lineTo(x+width,y+height*.67);
  c.lineTo(x+width,y+height);
  c.lineTo(x,y+height);
  c.lineTo(x,y+height*.67);
  c.closePath();c.clip();
 }
 function draw(c,w,h,t,{fight=false,reduced=false}={}){
  island??=BabaArt.image('rpg/kuwa/cove.webp','rpg/kuwa/island.webp');
  pier??=BabaArt.image('rpg/kuwa/pier.webp');
  flock??=BabaArt.image('rpg/kuwa/flock.webp');
  const horizon=h*clamp(.421+(w/h-.56)*.17-(fight?.066:0),.348,.49);
  // The outermost plank begins at 31.5% of the sprite height. Keep the
  // mooring posts visible while leaving open water clear in first person.
  const edge=h*(fight?.881:.762),height=clamp(w*.594,h*.365,h*.555);
  const width=w*(fight?1.093:1.024),x=(w-width)*.5,y=edge-height*.315;
  const view={horizon,castX:w*.698,castY:horizon+(h*.69-horizon)*.74,
   deckY:edge+height*(fight?.11:.247),stanceX:w*.337,pier:{x,y,width,height}};
  c.save();
  bay(c,w,h,horizon,t,reduced);
  // The fallback illustration already has birds painted in the clouds.
  if(BabaArt.ready(island)&&!island.currentSrc?.endsWith('/island.webp')){
   drawFlock(c,w,h,horizon,reduced?0:t,fight);
  }
  if(BabaArt.ready(pier))c.drawImage(pier,x,y,width,height);
  else{
   clip(c,view);
   c.fillStyle='#aa7040';c.fillRect(0,edge,w,h-edge);
   c.fillStyle='#633c2a';
   for(let i=0;i<10;i++)c.fillRect(0,edge+height*.065*i,w,1);
  }
  c.restore();
  return view;
 }
 return {draw,clip};
})();
