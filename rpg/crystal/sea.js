// Coordinates are attached to the cut stones in the original 1672 × 941 painting.
const CrystalGateSea=(()=>{
 const W=1672,H=941,water=514,axis=834;
 let scene,deck,leaf,flare;
 function layout(w,h){
  // A tall phone keeps both guard towers and the entire central arch.
  const width=Math.max(w,h*1.15,Math.min(w*2.46,h*1.56));
  return {x:(w-width)/2,width,horizon:h*.48};
 }
 function surface(w,h){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;
 }
 // One mirrored panel. Its leaded panes, bevels and lock are cached at 1.5×.
 function glass(){
  const panel=surface(168,426),c=panel.getContext('2d');
  c.scale(1.5,1.5);
  const gradient=(x1,y1,x2,y2,...colors)=>{
   const g=c.createLinearGradient(x1,y1,x2,y2);
   colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
  };
  const metal=gradient(12,27,67,265,'#a16c3f','#ffe7a3','#fffffd','#d0a36a','#fff4bf','#c88b4e','#fffcd8','#ffe4a0');
  function shape(path,paint,edge,width=1){
   const p=new Path2D(path);
   if(paint){c.fillStyle=paint;c.fill(p)}
   if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
  }
  function trim(path,width=3){
   shape(path,null,'#0635668e',width+2);
   shape(path,null,metal,width);
   shape(path,null,'#ffffef',.7);
  }
  c.lineJoin='round';
  c.fillStyle=gradient(0,0,11,284,'#0c299b','#1f7eea','#44dfff','#1376cf','#1063b9','#44e9fb');
  c.fillRect(0,0,112,284);
  // Vertical prisms and the reflected sunlit band across their faces.
  for(const [x,w] of [[5,22],[28,20],[49,18],[68,21],[90,22]]){
   c.fillStyle=gradient(x,0,x+w,0,'#0d3685ac','#00affc72','#99fcff97','#236bb259','#efffffbc');
   c.fillRect(x,0,w,284);
   shape('M'+x+' 278l'+w+' -132v-38Z','#ebfeff7a');
   shape('M'+x+' 108l'+w+' 130v-66Z','#03287257');
  }
  shape('M0 134L112 44V84L0 154Z M0 258L112 168V181L0 265Z','#edfdff55');
  shape('M0 228L112 143V155L0 237Z',gradient(38,196,44,204,'#ff95e570','#fff7bdb3','#80e7fe44'));
  trim('M2 0V284M107 0V284M0 279H112',4);
  trim('M10 280V55Q60 90 61 156V211Q59 251 10 267 M99 280V131Q64 167 64 211Q65 251 99 267',2);
  trim('M0 29Q91 85 93 153 M0 42Q75 93 76 170 M0 273Q38 273 63 241Q76 267 107 272',1.5);
  trim('M107 165Q73 163 50 189Q66 131 107 115 M106 182Q79 175 59 206Q80 182 106 200',2);
  shape('M87 209L97 229L87 248L77 229Z','#0361c7',metal,2);
  shape('M87 211V229H78ZM87 246V229H96Z','#dbffff');
  shape('M87 211V229H96ZM87 246V229H78Z','#0af6fb');
  // The golden compass seal splits down its centre as the doors slide apart.
  c.translate(0,165);
  for(const [r,width] of [[48,1.8],[41,3.6],[34,1.1]]){
   trim('M0 -'+r+'A'+r+' '+r+' 0 0 1 0 '+r,width);
  }
  for(let j=0;j<12;j++){
   c.save();c.rotate(j*Math.PI/6);
   shape('M0 -50L-2.7 -45L0 -41L2.7 -45Z','#fff6ce','#794619',.7);c.restore();
  }
  trim('M0 -93Q4 -16 69 0Q4 16 0 93',3);
  shape('M0 -63L32 0L0 63Z','#113881',metal,4);
  shape('M0 -50L24 0L0 50Z','#62eefe','#ffffdc',1.3);
  shape('M0 -44L19 0L0 -8Z','#eaffff');
  shape('M0 -8L21 0L0 40Z','#0077f2');
  shape('M0 -8L9 0L0 14Z','#fffde4');
  return panel;
 }
 function doors(c,open,t){
  if(open>=1)return;
  leaf??=glass();
  const slide=112*open;
  c.save();c.translate(axis,230);
  c.beginPath();c.moveTo(-112,284);c.lineTo(-112,143);
  c.bezierCurveTo(-109,77,-55,24,2,1);
  c.bezierCurveTo(56,25,109,78,112,143);
  c.lineTo(112,284);c.closePath();c.clip();
  c.globalAlpha=.94;
  c.drawImage(leaf,slide,0,112,284);c.scale(-1,1);c.drawImage(leaf,slide,0,112,284);
  c.restore();
  // Broken reflection lets the wake beneath the seal move independently.
  c.save();c.translate(axis,water);
  for(let i=0;i<12;i++){
   const y=i*(i+2)*.86,x=Math.sin(t*2+i*1.7)*(3+i);
   c.globalAlpha=(1-i/12)*.44;
   for(const sign of [1,-1]){
    c.scale(sign,1);
    c.drawImage(leaf,0,1.5*(279-y*1.5),168,5,slide+sign*x,y,112-slide,2+i*.5);
    c.scale(sign,1);
   }
  }
  c.restore();
 }
 // A pin of white light with an aquamarine halo and diffraction rays.
 function star(){
  const cv=surface(128,128),c=cv.getContext('2d');
  c.translate(64,64);
  const g=c.createRadialGradient(0,0,0,0,0,60);
  g.addColorStop(0,'white');g.addColorStop(.15,'#fff9cdbb');g.addColorStop(.45,'#8bffff4a');g.addColorStop(1,'#6d9eff00');
  c.fillStyle=g;c.fillRect(-64,-64,128,128);
  for(let i=0;i<8;i++){
   const r=i%2?27:i%4?48:64;
   c.rotate(Math.PI/4);c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(-1,-6,0,-r);
   c.quadraticCurveTo(1,-6,6,0);c.closePath();c.fillStyle=i%2?'#fffffff5':'#ffedb7d8';c.fill();
  }
  return cv;
 }
 const lights=[[41,257],[137,323],[231,393],[299,201],[347,146],[444,354],[525,216],[570,326],[569,46],
  [654,348],[701,365],[752,137],[804,140],[836,58],[837,158],[913,128],[970,364],[1018,330],[1100,44],
  [1100,327],[1147,216],[1263,349],[1340,149],[1443,391],[1504,301],[1597,257],[275,465],[409,435],
  [601,417],[738,467],[936,462],[1060,426],[1390,430],[1544,482]];
 function shine(c,w,h,view,t,open){
  flare??=star();
  const unit=Math.min(w,h),sx=view.width/W,sy=view.horizon/water;
  c.save();c.globalCompositeOperation='lighter';
  function glint(x,y,s,a){
   const dx=view.x+sx*x;
   if(dx < -s||dx>w+s||a<.02)return;
   c.globalAlpha=a;c.drawImage(flare,dx-s,y-s,s*2,s*2);
  }
  for(let i=0;i<lights.length;i++){
   const [x,y]=lights[i],beat=Math.sin(t*(1.12+i%5*.21)+i*7.1)**12;
   glint(x,y*sy,unit*(.012+.056*beat),beat*.92);
  }
  const pulse=Math.sin(open*Math.PI);
  if(open<1){
   const a=.45+.32*Math.sin(t*2.3);
   for(const side of [-1,1])glint(axis+side*open*112,395*sy,unit*(.048+.032*a),a*.59);
  }
  if(pulse>.01){
   for(let i=0;i<27;i++){
    const d=((i*.618+open*1.4)%1);
    glint(axis+(i%2?-1:1)*(16+open*104+d*54),(515-d*251)*sy,unit*.028,pulse*Math.sin(d*Math.PI));
   }
  }
  // Sea flashes are flattened as they recede towards the castle.
  for(let i=0;i<34;i++){
   const y=(i*.618)%1,x=w*((i*.3829+.12)%1),a=Math.sin(t*(1.6+i%3*.29)+i*1.76)**8;
   if(a<.03)continue;
   c.globalAlpha=a*.72;
   const s=unit*(.009+y*.035),dy=view.horizon+h*(.009+.38*y+.002*y*Math.sin(t*2+i));
   c.drawImage(flare,x-s,dy-s*.39,s*2,s*.78);
  }
  c.restore();
 }
 function bow(c,w,h){
  deck??=BabaArt.image('assets/newsea/boat-deck.webp');
  const width=Math.max(w*1.02,h*.60),height=Math.min(width*724/1120,h*.66),rim=h*.73;
  if(BabaArt.ready(deck)){
   c.drawImage(BabaArt.material(deck,'crystalGate',1.15),(w-width)/2,rim-height*185/724,width,height);return;
  }
  // Keep the bow under the angler while its shared deck texture decodes.
  c.save();
  c.beginPath();c.moveTo(0,rim+.07*h);c.quadraticCurveTo(w*.5,rim-.07*h,w,rim+.07*h);
  c.lineTo(w,h);c.lineTo(0,h);c.closePath();
  const wood=c.createLinearGradient(0,rim,0,h);
  wood.addColorStop(0,'#edc38c');wood.addColorStop(.25,'#94653f');wood.addColorStop(1,'#603f34');
  c.fillStyle=wood;c.fill();c.clip();
  c.lineWidth=4;c.strokeStyle='#ffd598';c.stroke();
  c.fillStyle='#3a223f80';
  for(let i=0;i<6;i++)c.fillRect(0,rim+h*(.075+.027*i+.002*i*i),w,1.5);
  c.restore();
 }
 function draw(c,w,h,time,options={},opening=0){
  const {fight=false,reduced=false}=typeof options==='boolean'?{reduced:options}:options;
  const view=layout(w,h),{x,width,horizon}=view;
  const open=Math.max(0,Math.min(1,opening)),t=reduced?0:time;
  scene??=BabaArt.image('rpg/crystal/gate.webp');
  if(BabaArt.ready(scene)){
   c.drawImage(scene,0,0,W,water,x,0,width,horizon+1);
   c.drawImage(scene,0,water,W,H-water,x,horizon,width,h-horizon);
   c.save();c.translate(x,0);c.scale(width/W,horizon/water);doors(c,open,t);c.restore();
   shine(c,w,h,view,t,open);
  }else{
   c.fillStyle='#79cfff';c.fillRect(0,0,w,h);
   c.fillStyle='#178cd2';c.fillRect(0,horizon,w,h-horizon);
  }
  if(!fight)bow(c,w,h);
  return horizon;
 }
 return {draw,layout};
})();
