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

 // The far jetty is painted once. Its front edge (y=200) and the
 // intersection of the piles with the surface (y=310) anchor the fall.
 function jetty(){
  const tile=document.createElement('canvas');
  tile.width=960;tile.height=354;
  const c=tile.getContext('2d');
  c.fillStyle=wash(c,0,228,0,346,'#042e44cf','#07395000');
  c.fillRect(0,226,907,120);
  c.fillStyle='#372634';c.fillRect(0,174,929,81);
  c.lineCap='round';
  for(const x of [55,344,634,874]){
   c.fillStyle=wash(c,x-22,0,x+22,0,'#472c26','#946644','#603b29','#312330');
   c.fillRect(x-22,205,44,105);
   c.fillStyle='#122438aa';c.fillRect(x-22,260,44,50);
   c.fillStyle='#142f3f';c.fillRect(x-22,285,44,9);
   oval(c,x,309,49,5,'#bdeee889');
   oval(c,x+8,315,30,2,'#d7fffc99');
   c.beginPath();c.moveTo(x+10,290);c.lineTo(x+74,242);
   c.strokeStyle='#352130';c.lineWidth=20;c.stroke();
   c.strokeStyle='#84503a';c.lineWidth=9;c.stroke();
  }
  c.fillStyle=wash(c,0,196,0,252,'#492721','#995434','#935138','#44272b');c.fillRect(0,193,929,54);
  for(let i=0;i<8;i++){
   const y=8+24*i;
   const right=822+i*14;
   c.fillStyle='#502b23';c.fillRect(0,y-4,right,31);
   c.fillStyle=wash(c,0,y,0,y+23,'#fac781',i%3?'#c98953':'#e49c5b','#ad633e');
   c.fillRect(0,y,right,23);
   for(let j=1;j<34;j++){
    const x=(i*105+j*311)%832,py=y+3+(j*7)%19;
    c.fillStyle=j%3?'#7e361a59':'#ffde9c80';
    c.fillRect(x,py,min(max(0,right-x),40+(j*31)%127),1+j%2);
   }
   for(const x of [96,371,663,right-18])oval(c,x,y+11,4.7,3.4,'#532f23');
   c.fillStyle='#ffcc81';c.fillRect(0,y,right,2);
  }
  for(const x of [55,344,634,874]){
   c.fillStyle=wash(c,x-24,0,x+24,0,'#172733','#506579','#36404b','#1a2633');
   c.fillRect(x-24,200,48,53);
   for(const u of [-12,12]){
    oval(c,x+u,224,6,6,'#553620');
    oval(c,x+u-1,222,4.5,4,'#e4ae61');
   }
  }
  c.fillStyle='#ffc46e';c.fillRect(0,198,928,3);
  return tile;
 }
 function stageDock(c,w,h,left){
  const edge=h*(left?.719:.546),depth=min(h*.11,w*.21);
  const length=w*(left?.52:.37);
  c.save();
  if(!left){c.translate(w,0);c.scale(-1,1);}
  wharf??=jetty();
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
   oval(c,x-height*.027,y-height*.006,width*.42,height*.041,'#31182755');
   for(const u of [-1,1])oval(c,x+u*width*.25,y,width*.101,height*.014,'#29162984');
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
    const size=min(h*.427,w*.471);
    opponent(c,4,w*.74,view.deckY-h*.009,size,0,false,t,false,true);
   }
  }
  c.restore();
  return view;
 }
 return {preload,ready,draw};
})();
