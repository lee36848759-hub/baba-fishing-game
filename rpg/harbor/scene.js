// The roadstead fills the upper half of the painting. Keep both great ships
// visible even on a narrow phone and give the two anglers separate water.
const HarborScene=(()=>{
 'use strict';
 const {cos,sin,PI,max,min}=Math;
 const clamp=x=>min(1,max(0,x)),tau=2*PI;
 let port,crew,wharf;
 function preload(){
  if(!port){
   const load=name=>BabaArt.image('rpg/harbor/'+name+'.webp');
   port=load('harbor');
   crew=['sailor1','sailor2','sailor3','robinson'].map(load);
  }
  return port;
 }
 const ready=()=>BabaArt.ready(preload());
 function wash(c,x1,y1,x2,y2,...colors){
  const g=c.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
 }
 function oval(c,x,y,rx,ry,color,rotation=0){
  c.beginPath();c.ellipse(x,y,rx,ry,rotation,0,tau);
  c.fillStyle=color;c.fill();
 }
 function roadstead(c,w,h,t,still){
  const aspect=w/h,iw=1254,ih=1254,cut=682;
  // Crop a little sky on wide screens. The moving water starts below both
  // figureheads, clear of the stone quay and the three moored hulls.
  const y=h*min(.54,max(.345,aspect*.52)),sw=iw*min(1,.74+.31*aspect);
  const sx=(iw-sw)/2,sy=max(0,cut-sw*y/w*1.13);
  if(!ready()){
   c.fillStyle=wash(c,0,0,0,y,'#1877b5','#fff4cf');c.fillRect(0,0,w,y);
   c.fillStyle=wash(c,0,y,0,h,'#36a6bd','#0a6480');c.fillRect(0,y,w,h-y);
  }else{
   c.drawImage(port,sx,sy,sw,cut-sy,0,0,w,y+1);
   c.drawImage(port,sx,cut,sw,ih-cut,0,y,w,h-y);
   if(!still){
    c.save();
    for(let i=0;i<22;i++){
     const k=(i+.5)/23,z=k*(.49+.51*k);
     const wave=sin((1.22+k)*t+i*2.9)*(1.55+k*3);
     c.globalAlpha=.62;
     c.drawImage(port,sx+6+wave,cut+(ih-cut)*z,sw-12,1.3+k*2,w*6/sw,y+(h-y)*z,w*(1-12/sw),(1.3+k*2)*(h-y)/(ih-cut));
    }
    c.globalCompositeOperation='lighter';
    for(let i=0;i<38;i++){
     const v=(.31+i*.618)%1;
     const glow=max(0,cos(i*2.77+t*(2+v)))**8;
     if(glow<.03)continue;
     const x=w*((.236*i+.19)%1+.007*sin(t*1.4+i)),py=y+(h-y)*v*.90;
     c.globalAlpha=.76*glow;
     oval(c,x,py,(.011+.006*v)*min(w,h),.55+v*.7,'#ffd79b',.05*sin(t+i));
    }
    c.restore();
   }
  }
  return {sx,sy,iw,ih,fit:w/sw,horizon:y*.92,castX:w*.51,castY:h*.665};
 }

 // A single baked timber surface for the two viewing angles. Keep the front
 // lip at y=200 and the water at y=310 so the boots and splash stay aligned.
 let deckArt;
 function jetty(wood){
  const tile=document.createElement('canvas');
  tile.width=960;tile.height=354;
  const c=tile.getContext('2d');
  // Local brush noise must never spend a combat roll.
  let seed=183;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function stroke(x,y,X,Y,width,color){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function grain(x,y,w,h,vertical){
   for(let i=0;i<110;i++){
    const u=x+w*rand(),v=y+h*rand(),d=rand()**2;
    stroke(u,v,vertical?u+rand()-0.5:min(u+w*d*.36,x+w),
     vertical?min(v+h*d*.48,y+h):v+rand()*2-1,rand()*2+.5,i%3?'#201e302e':'#ffd38d37');
   }
  }
  c.lineCap='round';
  // The water is visible through the piles. Break the shadow up in the
  // same short, horizontal strokes as the painted reflections behind it.
  c.fillStyle=wash(c,0,218,0,329,'#071e31e8','#08354591','#007d9200');
  c.fillRect(0,215,901,114);
  for(let i=0;i<180;i++){
   const x=rand()*910,y=264+rand()*62;
   oval(c,x,y,rand()*52,rand()*3,i%4?'#103a543f':'#4dc4c94a',rand()*.09-.045);
  }
  for(const x of [62,457,848]){
   const dir=x>500?-1:1;
   stroke(x,296,x+dir*112,216,29,'#1b2b3a');
   stroke(x,291,x+dir*112,211,17,'#735347');
   stroke(x,284,x+dir*112,204,4,'#b78860');
   c.fillStyle=wash(c,x-38,0,x+38,0,'#312f37','#957354','#745040','#383747','#202739');
   c.fillRect(x-38,203,76,107);
   grain(x-38,215,76,95,true);
   c.fillStyle=wash(c,0,233,0,311,'#231623be','#3737460b','#007f9dab');
   c.fillRect(x-38,233,76,78);
   // Water-darkened iron collar and reflected light.
   stroke(x-38,263,x+38,263,12,'#203449');
   stroke(x-38,258,x+35,258,2.5,'#a49078');
   stroke(x-38,269,x+35,269,2,'#377f89');
   // Salt-stained rope around the piles.
   for(const y of [241,250]){
    stroke(x-39,y+3,x+39,y-1,10,'#3e3232');
    stroke(x-40,y+1,x+40,y-3,7,'#97694b');
    for(let j=-38;j<40;j+=7)stroke(x+j,y-j*.05-3,x+j-3,y-j*.05+1,3,'#e2b57d');
   }
   for(let i=0;i<45;i++){
    const u=x+(rand()-.5)*135,v=rand()*35;
    oval(c,u,307+v,rand()*42,rand()*3.9,i%4?'#18354f65':'#45bdc575',.06*sin(i));
    if(i%3===0)stroke(u-12,307+v*.6,u+rand()*30,306+v*.6,rand()*2+1,'#c1f7ecbd');
   }
   stroke(x-48,307,x+12,306,3,'#ffefc4c9');
  }
  // The apron catches reflected turquoise from underneath.
  c.fillStyle=wash(c,0,196,0,245,'#241e2a','#835b48','#614238','#345062','#172d41');
  c.fillRect(0,195,923,50);
  if(wood){
   c.save();c.translate(0,204);c.rotate(-PI/2);c.globalAlpha=.44;
   c.drawImage(wood,792,568,47,361,-32,0,32,923);c.restore();
  }
  grain(0,205,923,31,false);
  for(const x of [62,457,848]){
   c.fillStyle=wash(c,x-29,0,x+29,0,'#372f37','#776555','#393740','#283847');
   c.fillRect(x-29,198,58,47);grain(x-27,201,54,42,true);
   stroke(x-28,204,x-28,241,3,'#ad8963');
   for(const u of [-14,14]){
    oval(c,x+u,221,6,4,'#211b26');
    oval(c,x+u-1,219,4,2.5,'#c5a878');
   }
  }
  // Reuse the actual hand-painted deck grain. Looking along the individual
  // boards gives the jetty a vanishing point instead of horizontal stripes.
  c.save();
  c.beginPath();c.moveTo(0,8);c.lineTo(889,0);c.lineTo(927,198);
  c.lineTo(0,205);c.closePath();c.clip();
  c.fillStyle='#a47e5c';c.fillRect(0,0,930,206);
  if(wood)c.drawImage(wood,440,646,670,292,0,0,935,206);
  else for(let x=0;x<1000;x+=72){
   stroke(x*.75+133,0,x,207,3,'#4a3530');
   grain(x,0,70,200,true);
  }
  c.fillStyle=wash(c,0,0,75,205,'#b4d3cf55','#8f919034','#67485343','#2a414960');
  c.fillRect(0,0,930,206);
  c.fillStyle=wash(c,0,167,890,0,'#27395451','#2d344c14','#f5dfa830','#17405660','#a0c6c156');
  c.fillRect(0,0,930,206);
  for(let i=0;i<180;i++){
   const x=rand()*923,y=rand()*204;
   stroke(x,y,x+(x-550)*.012,y+rand()*8,rand()*4,i%2?'#f8ddac53':'#3e354737');
  }
  c.restore();
  stroke(890,2,927,198,6,'#473633');
  stroke(885,6,921,198,3,'#eac093');
  stroke(0,205,926,198,6,'#493331');
  stroke(0,201,926,194,4,'#b99470');
  for(let i=0;i<25;i++){
   const x=rand()*853;
   stroke(x,200-x*.0075,x+rand()*60,199-x*.0075,rand()*3,'#ffe1a89c');
  }
  return tile;
 }
 function stageDock(c,w,h,left){
  const edge=h*(left?.719:.546),depth=min(h*.11,w*.21);
  const length=w*(left?.52:.37);
  c.save();
  if(!left){c.translate(w,0);c.scale(-1,1);}
  deckArt??=BabaArt.image('rpg/sail/bow.webp?v=bad58eb2');
  const textured=BabaArt.ready(deckArt);
  if(!wharf||(!wharf.textured&&textured)){
   wharf=jetty(textured?deckArt:null);
   wharf.textured=textured;
  }
  c.drawImage(wharf,0,edge-depth,length,depth*354/200);
  c.restore();
  return {edge,depth,water:edge+depth*.55};
 }

 // Coordinates are on the trimmed artwork, measured from the top left.
 // Pivot around the loaded boot. The brass eye and the game line share the
 // same rigid transform, including when the angler loses their footing.
 const rig=[
  [.41,.976,.079,.425,.437],
  [.407,.981,.083,.451,.447],
  [.44,.977,.070,.455,.431],
  [.468,.983,.103,.49,.462]
 ];
 function opponent(c,stage,x,y,height,angle,flip,t,working,shadow){
  const img=crew[stage-1],hasArt=BabaArt.ready(img);
  const [foot,eyeX,eyeY,reelX,reelY]=rig[stage-1];
  const width=height*(hasArt?img.naturalWidth/img.naturalHeight:.8);
  const dx=(flip?-1:1)*(eyeX-foot)*width,dy=(eyeY-.988)*height;
  if(shadow){
   c.save();c.translate(x,y);c.scale(width,height);
   const shade=c.createRadialGradient(-.05,-.018,0,-.05,-.018,.48);
   shade.addColorStop(0,'#27182590');shade.addColorStop(.78,'#29182f58');shade.addColorStop(1,'#211b3400');
   c.save();c.scale(1,.16);oval(c,-.05,-.018,.48,.48,shade);c.restore();
   for(const u of [-1,1])oval(c,u*.25,-.003,.108,.014,'#29162984');
   c.restore();
  }
  c.save();c.translate(x,y);c.rotate(angle);if(flip)c.scale(-1,1);
  c.translate(-foot*width,-.988*height);
  if(hasArt){
   c.drawImage(img,0,0,width,height);
   if(working){
    // A rotating crank pin follows the reel, even on a mirrored portrait.
    const r=height*.022;
    oval(c,width*reelX+cos(t*9)*r,height*reelY+sin(t*9)*r,r*.43,r*.38,'#62310d');
    oval(c,width*reelX+cos(t*9)*r,height*reelY+sin(t*9)*r-1,r*.23,r*.18,'#ffe4a2');
   }
  }
  c.restore();
  return {x:x+cos(angle)*dx-sin(angle)*dy,y:y+sin(angle)*dx+cos(angle)*dy,tug:true};
 }
 function race(c,w,h,t,stage,working){
  const dock=stageDock(c,w,h,false);
  const size=min(h*(w<h?.188:.265),w*.334);
  const x=.814*w,y=dock.edge-.31*dock.depth;
  const eye=opponent(c,stage,x,y,size,working?-.029*sin(t*3):0,true,t,working,true);
  if(!working)return;
  const bob=.665*h+min(w,h)*sin(3*t)*.009;
  c.beginPath();c.moveTo(eye.x,eye.y);
  c.quadraticCurveTo(eye.x-size*.07,bob-size*.12,w*.589,bob);
  c.strokeStyle='#283543b8';c.lineWidth=2.35;c.stroke();
  c.strokeStyle='#fff5d2';c.lineWidth=1;c.stroke();
  for(let i=0;i<3;i++){
   const life=(t*.83+i/3)%1;
   c.globalAlpha=1-life;c.beginPath();
   c.ellipse(.589*w,bob,life*size*.13,life*size*.036,0,0,tau);c.stroke();
  }
  c.globalAlpha=1;
 }
 // Droplets follow ballistic paths. The wake persists after the last
 // spray, so the winner remains apparent on the frozen result frame.
 function splash(c,x,y,size,elapsed){
  if(elapsed<0)return;
  c.save();c.translate(x,y);c.scale(size,size);
  const k=clamp(elapsed/1.3);
  for(let i=0;i<4;i++){
   const r=.24+.14*i+k*(.78+.1*i);
   c.beginPath();c.ellipse(0,0,r,r*.21,0,0,tau);
   c.strokeStyle=i%2?'#fff8dfdb':'#1694b8bd';c.lineWidth=.025*(1-k*.85);c.stroke();
  }
  for(let i=0;i<77;i++){
   const a=i*2.399963,life=elapsed/(.39+(i*.317)%1*.64);
   if(life<0||life>1)continue;
   const reach=(.68+(i*.571)%1*.62)*life;
   const px=cos(a)*reach,py=sin(a)*reach*.23-(.41+.78*((i*.148)%1))*4*life*(1-life);
   const r=(.021+.04*((i*.77)%1))*(1-life*.78);
   oval(c,px,py,r,r*(2.4-1.4*life),i%3?'#e8ffff':'#8cdde8',cos(a)*(.93-life*1.94));
  }
  for(let i=0;i<18;i++){
   const px=sin(i*2.4)*(.21+k*.47),py=.08*cos(i*2.4)*(.6+k);
   oval(c,px,py,(1-k)*.12,(1-k)*.052,i%3?'#e0fcffb3':'#88e4efda');
  }
  c.restore();
 }
 function plunge(c,w,h,age){
  const sink=clamp((age-.18)/.53);
  const surface=h*(1.06-1.12*sink*sink);
  if(sink<1)splash(c,w*.49,h*.96,min(w,h)*.61,age-.16);
  c.beginPath();c.moveTo(0,h);
  for(let i=0;i<=40;i++)c.lineTo(w*i/40,surface+h*.023*sin(age*9+i*.28));
  c.lineTo(w,h);c.closePath();c.clip();
  c.fillStyle=wash(c,0,surface,0,surface+h,'#d1fffff9','#10aabfdb','#005c81ed','#032e53');
  c.fillRect(0,0,w,h);
  for(let i=0;i<38;i++){
   const r=min(w,h)*(.005+.017*((i*.363)%1));
   const x=w*((i*.618)%1+.015*sin(i+age*7)),y=h*(1.04+(i*.441)%1-age*(.55+.34*(i%3)));
   oval(c,x,y,r,r*.91,'#bcfbff48');
   oval(c,x-r*.36,y-r*.48,r*.31,r*.15,'#f1ffffde',-.59);
  }
 }
 function tug(c,w,h,t,{stage,progress=.5,run,reel,drag,load=0,phase,won,age=0,reduced}){
  const end=phase==='outcome',over=end&&won;
  const score=end?(won?1:0):clamp(progress);
  const dock=stageDock(c,w,h,true),wide=w>=h;
  const size=min(h*(wide?.368:.248),w*.49)*(stage===4?1:.90)*(.9+.19*score);
  const slip=over?(reduced?1:clamp(age/.68)):0;
  const x=w*(wide?.373:.225)+score*size*.137+slip*size*.29;
  const foot=dock.edge-dock.depth*(.81-.78*score);
  const y=foot+slip*slip*size*.92;
  const effort=reduced||end?0:(run?-.039:drag?-.025:reel?.029:0)+.022*sin(t*(run?6:3.2))*(.65+load);
  const angle=effort+slip*.97;
  c.save();
  if(over){c.beginPath();c.rect(0,0,w,dock.water);c.clip();}
  const tip=opponent(c,stage,x,y,size,angle,false,t,!end&&!reduced,slip<.18);
  c.restore();
  if(over)splash(c,x,dock.water,size*.58,reduced?.95:age-.27);
  if(end&&!won){
   if(reduced)splash(c,w*.49,h*.95,min(w,h)*.55,.49);
   else plunge(c,w,h,age);
  }
  if(!end){
   oval(c,tip.x,tip.y,2.9,2.9,'#442a19');
   oval(c,tip.x,tip.y,1.8,1.8,'#ffe798');
   return tip;
  }
 }
 function draw(c,w,h,time,options={}){
  const {phase='menu',stage=1,reduced=false}=options;
  const t=reduced?0:time,battle=phase==='fight',outcome=phase==='outcome';
  const duel=stage>=3&&(battle||outcome);
  c.save();
  const view=roadstead(c,w,h,t,reduced);
  if(duel){
   view.tugTip=tug(c,w,h,t,options);
   if(!outcome)SailingShip.bow(c,w,h,'tradeHarbor',true);
  }else{
   const standby=phase==='menu';
   if(!standby&&stage<3)race(c,w,h,t,stage,battle||phase==='waiting'||phase==='bite');
   view.deckY=SailingShip.bow(c,w,h,'tradeHarbor',battle).ground;
   if(standby){
    // Leave the top controls and gift label clear. The captain's 560×648
    // artwork extends from the boot pivot to the tip of the rod on the right.
    const feet=view.deckY-h*.009;
    const size=min(w*.70,h*.80,max(h*.55,feet-82));
    const width=size*560/648,pivot=rig[3][0];
    const x=min(w*.71,w*.985-width*(1-pivot));
    view.stanceX=(x-width*pivot)*.54;
    view.anglerHeight=min(h*.45,size/1.5);
    opponent(c,4,x,feet,size,0,false,t,false,true);
    view.captain={x,top:feet-size,size};
   }
  }
  c.restore();
  return view;
 }
 return {preload,ready,draw,wallView:roadstead};
})();
