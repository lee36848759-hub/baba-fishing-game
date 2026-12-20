// The wake, schools and spray only read the scenery clock. They never consume
// rolls from the timed fishing challenge.
const OceanScene=(()=>{
 'use strict';
 const {sin,cos,PI,min,max}=Math;
 const cycle=x=>x-Math.floor(x);
 let sea,fish;
 function preload(){
  sea??=BabaArt.image('rpg/ocean/sea.webp');
  fish??=['001','016','021','036','027','007'].map(id=>BabaArt.image('rpg/ocean/fish/'+id+'.webp'));
  return sea;
 }
 const ready=()=>BabaArt.ready(preload());

 // Preserve the whole width of the two leaping fish. Crop the open sea
 // below them and the dark sky above Polaris first when the view widens.
 function background(c,w,h){
  const loaded=ready(),iw=loaded?sea.naturalWidth:941,ih=loaded?sea.naturalHeight:1672;
  const horizon=h*.281,seam=ih*.281,sky=min(seam,max(ih*.19,iw*horizon/w));
  const sy=seam-sky,depth=min(ih-seam,max(ih*.369,iw*(h-horizon)/w));
  if(loaded){
   c.drawImage(sea,0,sy,iw,sky,0,0,w,horizon+.5);
   c.drawImage(sea,0,seam,iw,depth,0,horizon,w,h-horizon);
  }else{
   const g=c.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#10134a');g.addColorStop(.21,'#7468b7');
   g.addColorStop(.281,'#ffbc91');g.addColorStop(.281,'#3079ce');
   g.addColorStop(.55,'#086daa');g.addColorStop(1,'#041647');
   c.fillStyle=g;c.fillRect(0,0,w,h);
  }
  return {sx:0,sy,iw,ih,fit:w/iw,horizon,starY:(ih*.14-sy)*horizon/sky,
   leftY:horizon+ih*(.474-.281)*(h-horizon)/depth,
   rightY:horizon+ih*(.45-.281)*(h-horizon)/depth};
 }

 // The caudal fin pivots at the narrow part of the tail. Keep the rest
 // of the painting rigid so the eye, dorsal fin and bill retain their shape.
 function body(c,img,len,sail,beat){
  const iw=img.naturalWidth,ih=img.naturalHeight,height=len*ih/iw;
  const y=-height*(sail?.64:.535),joint=sail?.124:.151;
  const cut=joint*iw,pivot=(joint-.5)*len;
  c.drawImage(img,cut,0,iw-cut,ih,pivot,y,len*(1-joint),height);
  c.save();c.translate(pivot,0);c.rotate(.125*sin(beat));
  c.drawImage(img,0,0,cut+1,ih,-len*joint,y,len*(joint+1/iw),height);
  c.restore();
 }
 function waterline(c,x,y,r,p){
  c.beginPath();c.moveTo(x-r,y-r);c.lineTo(x+r,y-r);
  c.lineTo(x+r,y);
  for(let i=1;i<=6;i++){
   c.lineTo(x+r*(1-i/3),y+r*.015*sin(p+i*2.74));
  }
  c.clip();
 }
 // A pair of broken foam trails fans out from the immersed flank.
 function wake(c,x,y,dir,len,t,foam){
  c.save();c.translate(x,y);c.scale(dir,1);c.rotate(-.175);
  c.globalCompositeOperation='lighter';
  c.globalAlpha*=foam;
  c.lineWidth=max(.65,len*.017);c.strokeStyle='#93e1ffb0';
  c.beginPath();
  for(let i=0;i<4;i++){
   const p=cycle(t*1.43+i*.275),u=.07+.78*p;
   const v=(i%2?1:-1)*(.025+u*.09);
   c.moveTo(len*(.25-u),len*v);
   c.quadraticCurveTo(len*(.35-u),len*(v+.017),len*(.58-u),len*v*.68);
  }
  c.stroke();
  c.fillStyle='#dbf6ffae';c.beginPath();
  for(let i=0;i<13;i++){
   const u=cycle(t*(1.2+.13*(i%4))+.382*i);
   const xx=len*(sin(i*23)*.36-.21*u),yy=-len*(.04+.093*cycle(i*.39))*4*u*(1-u);
   const r=len*(.007+.005*cycle(i*.317))*sin(u*PI);
   c.moveTo(xx,yy);c.ellipse(xx,yy,r,r*1.86,.4,0,PI*2);
  }
  c.fill();c.restore();
 }
 // The tuna and sailfish launch into separate arcs from the two plumes.
 // Normalized time is allowed to extend before launch and after impact
 // so the nose breaks the surface first and the tail enters last.
 function leap(c,w,h,view,t,wave,sail){
  const img=fish[sail?4:0];
  if(!BabaArt.ready(img))return;
  const dir=sail?-1:1,period=sail?3.71:2.97,flight=sail?1.72:1.51;
  const age=t+flight*((sail?.354:.381)+.4);
  const n=Math.floor(age/period),u=cycle(age/period)*period/flight-.4;
  const base=sail?view.rightY:view.leftY;
  const unit=min(w,h*.995),len=unit*(sail?.498:.432);
  const travel=unit*((sail?.271:.277)+.018*sin(n*3.62));
  const rise=unit*((sail?.173:.178)+.014*sin(n*5.3))*(wave?1.09:1);
  const origin=(sail?.874:.116)*w+unit*.017*sin(n*2.07);
  const water=base+unit*.016*sin(n*4.31);
  const x=origin+dir*travel*u,y=water-4*rise*u*(1-u);
  const angle=Math.atan2(4*rise*(2*u-1),travel);
  const launch=max(0,1-Math.abs(u-.16)*1.4);
  const impact=max(0,1-Math.abs(u-.98)*2.26);
  if(y<water+len*.6){
   c.save();
   waterline(c,x,water,len,t*4.2);
   c.translate(x,y);c.scale(dir,1);c.rotate(angle);
   body(c,img,len,sail,t*12.7+(sail?.8:0));
   // Sunlit rim across the shoulder, with a flash as the fish banks.
   c.globalCompositeOperation='lighter';
   const sx=(sail?.083:.127)*len,sy=(sail?-.044:-.127)*len;
   glow(c,sx,sy,len*.149,len*.044,'#ffbd65e8');
   c.fillStyle='#fff3b9';glint(c,sx,sy,len*(.015+.012*cos(t*6)),2.1);
   c.restore();
  }
  const size=unit*(wave?.216:.155);
  c.save();c.globalCompositeOperation='lighter';
  spray(c,origin-dir*unit*.029,water,size*(.57+launch*.59),t+(sail?.34:0),wave);
  if(impact>0){
   const entry=origin+dir*(travel+unit*(1-u)*.12);
   spray(c,entry,water,size*impact,t+.25,wave);
   wake(c,entry,water,dir,len*.91,t,impact);
  }
  c.restore();
 }

 // Each lane specifies its initial horizontal position, distance down
 // the light path, length, passage time and heading. The distant rows
 // converge on the vanishing point and the near rows throw white wakes.
 const lanes=[
  [.26,.87,.295,8.4,1],[.58,.86,.248,8.0,1],[.055,.81,.157,7.2,1],
  [.938,.775,.188,7.7,-1],[.46,.766,.155,8.7,1],[.854,.89,.125,9.2,-1],
  [.318,.66,.216,7.9,1],[.58,.606,.208,8.6,1],[.773,.613,.147,7.5,-1],
  [.646,.496,.118,8.8,-1],[.431,.447,.127,8.5,1],[.296,.503,.106,8.1,1],
  [.58,.373,.087,8.7,1],[.467,.327,.084,7.2,1],[.636,.307,.066,7.5,-1],
  [.393,.228,.066,7.6,1],[.527,.215,.053,8.4,-1],[.51,.124,.044,7.9,1]
 ];
 function school(c,w,h,view,t,wave,near,submerged){
  const span=h*.344,unit=min(w,h*.98);
  for(let i=0;i<lanes.length;i++){
   const [start,d0,size,period,dir]=lanes[i],d=cycle(d0-t/period);
   const water=view.horizon+span*d;
   if((water>=view.rightY)!==near)continue;
   const img=fish[i%3===0?5:i%4===1?1:0];
   if(!BabaArt.ready(img))continue;
   const beat=i*5.02+t*(3.4+.24*(i%5)),progress=d0-d;
   const spread=Math.pow((d+.035)/(d0+.035),.6);
   const x=w*(.5+(start-.5)*spread+dir*progress*d*.39)+unit*.011*sin(beat)*d;
   const len=unit*min(.317,size*(d+.074)/(d0+.074)*1.085);
   if(x<-.65*len||x>w+.65*len)continue;
   const breach=.5+.5*cos(beat);
   const y=water+len*(.069-.092*breach);
   const opacity=min(1,11*d,13*(1-d));
   c.save();c.globalAlpha*=opacity;
   if(submerged){
    // Keep the moving lanes in the fight, with the surface visible over
    // each back. Reserve the aerial arcs and breaking wakes for the approach.
    c.globalAlpha*=.22+.07*breach;
    c.translate(x,water+len*(.42+.035*sin(beat)));
    c.scale(dir,1);c.rotate(-.12-.07*sin(beat));
    body(c,img,len,false,beat*3);
    c.restore();
    continue;
   }
   c.save();waterline(c,x,water,len,t*5+i);
   c.translate(x,y);c.scale(dir,1);c.rotate(-.354-.081*sin(beat));
   if(len>unit*.16)body(c,img,len,false,beat*3);
   else c.drawImage(img,-len*.5,-len*.29,len,len*img.naturalHeight/img.naturalWidth);
   c.globalCompositeOperation='lighter';
   if(near)glow(c,len*.056,-len*.13,len*.185,len*.046,'#ffb552ee');
   c.fillStyle='#ffdaa2';glint(c,len*.056,-len*.121,len*(.016+.035*breach),2);
   c.restore();
   wake(c,x,water,dir,len,t+i*.175,(wave?1:.89)*(.72+breach*.28));
   c.restore();
  }
 }

 // Swim in loose groups, banking into a gentle climb. The second school
 // trails just below, so both pass under the rod rather than the sky.
 const shoals=[
  // source, phase, depth, body length, crossing time
  [0,.28,.751,.386,8.5],[1,.037,.69,.27,8.5],[0,.67,.735,.31,8.5],
  [2,.373,.858,.407,7.2],[3,.75,.838,.319,7.2],[0,.954,.764,.29,7.2]
 ];
 function swim(c,w,h,t,wave){
  const unit=min(w,h*1.04);
  for(const [id,phase,depth,size,period] of shoals){
   const img=fish[id];
   if(!BabaArt.ready(img))continue;
   const length=size*unit,height=length*img.naturalHeight/img.naturalWidth;
   const beat=t*8.3+phase*14,u=cycle(phase+t/period+.0018*sin(beat));
   const x=(w+unit*.44)*u-unit*.22;
   if(x<-length*.55||x>w+length*.55)continue;
   const arc=u*PI*2+phase*8;
   const y=h*depth+unit*(.042*(.5-u)+.019*sin(arc));
   c.save();
   c.translate(x,y);c.rotate(-.13+.087*cos(arc)+.019*sin(beat));
   // These fish catch the light from below the surface, preserving the
   // blue shadows and white foam of the water crossing over their scales.
   c.globalAlpha*=(wave?.516:.402)+.111*cos(arc);
   c.drawImage(img,-length*.5,-height*.5,length,height);
   c.restore();
  }
 }
 function glow(c,x,y,rx,ry,color){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const glow=c.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,color);glow.addColorStop(1,'#00000000');
  c.fillStyle=glow;c.fillRect(-1,-1,2,2);c.restore();
 }
 function glint(c,x,y,r,stretch){
  const core=r*.075;
  c.beginPath();c.moveTo(x,y-r);c.lineTo(x+core,y-core);
  c.lineTo(x+r*stretch,y);c.lineTo(x+core,y+core);
  c.lineTo(x,y+r);c.lineTo(x-core,y+core);
  c.lineTo(x-r*stretch,y);c.lineTo(x-core,y-core);c.fill();
 }
 function path(c,w,h,view,t,wave){
  const {horizon,starY}=view,x=w*.5,unit=min(w,h);
  const pulse=.88+.12*sin(t*3.3),r=unit*pulse*(wave?.098:.057);
  glow(c,x,starY,r*1.5,r*1.5,wave?'#98deffe3':'#90c8ff80');
  c.fillStyle='#fff6f4';glint(c,x,starY,r,.86);
  glow(c,x,horizon,r*2.6,r*.51,wave?'#ffcc70e0':'#ffad653f');
  if(wave){
   // Scattered gold light widens towards the player.
   const gap=horizon-starY;
   glow(c,x,starY+gap*.46,unit*.018,gap*.75,'#ffe6d49f');
   glow(c,x,horizon+h*.12,unit*.115,h*.19,'#ffcd70bf');
   glow(c,x,horizon+h*.285,unit*.25,h*.26,'#ff982a98');
   glow(c,x,horizon+h*.36,unit*.38,h*.19,'#ff920839');
   // A moving succession of bright crests catches the north star.
   c.strokeStyle='#ffbf548f';c.lineWidth=unit*.004;
   c.beginPath();
   for(let i=0;i<15;i++){
    const u=cycle(i*.618+t*.27),p=u*u,r=unit*p*.1*sin(PI*u);
    const dx=r*sin(i*20.5),y=horizon+h*.435*p;
    c.moveTo(x+dx-r,y);c.quadraticCurveTo(x+dx,y+r*.08,x+dx+r,y-r*.04);
   }
   c.stroke();
  }
  for(let i=0;i<(wave?65:32);i++){
   const u=cycle(i*.618+t*.086),p=u*u;
   const flash=sin(i*2.17+t*(2.6+i%4));
   if(flash<0)continue;
   const dx=sin(i*42.1+t*.14)*unit*(.019+p*.35);
   const y=horizon+h*(.008+p*.55);
   const size=unit*(.002+.008*u)*flash*(wave?1.6:1)*sin(PI*u);
   c.fillStyle=i%3?'#ffdf90':'#8febff';
   glint(c,x+dx,y,size,2.5);
  }
  if(!wave)return;
  // Golden mist rises from the schools, even on the far side of the wake.
  c.fillStyle='#ffce53';
  for(let i=0;i<32;i++){
   const p=cycle(t*(.31+.04*(i%4))+i*.607);
   const dx=sin(i*13.8)*(.05+.23*p)+.02*sin(p*5+i);
   const y=horizon+h*(.32*cycle(i*.318)-.1*p);
   const size=unit*(.002+.0015*(i%3))*sin(PI*p);
   glint(c,x+dx*unit,y,size*3,1);
  }
 }
 function spray(c,x,y,r,t,wave){
  const drops=wave?55:32,alpha=c.globalAlpha;
  glow(c,x,y,r*.94,r*.33,wave?'#b9eeffa8':'#8bcaff50');
  c.strokeStyle=wave?'#e1fffdcc':'#b4f2ff88';
  c.lineWidth=max(.7,r*.012);
  for(let i=0;i<3;i++){
   const p=cycle(i/3+t*.75);
   c.globalAlpha=alpha*sin(PI*p);
   c.beginPath();c.ellipse(x,y,r*(.4+p),r*(.07+.14*p),0,.3+i*.4,2.97+i*.5);c.stroke();
  }
  // Each droplet follows its own ballistic arc, fanning out from the
  // point where the tail breaks the surface.
  c.globalAlpha=alpha;c.fillStyle='#b5ebffbd';
  c.beginPath();
  for(let i=0;i<14;i++){
   const u=cycle(t*1.74+i*.382),dx=r*sin(i*23.7)*(.17+.53*u);
   const lift=r*sin(PI*u)*(.18+.5*cycle(i*.137));
   c.moveTo(x+dx*.4,y);
   c.quadraticCurveTo(x+dx*.58,y-lift*.85,x+dx,y-lift);
   c.quadraticCurveTo(x+dx*.61,y-lift*.68,x+dx*.49,y);
  }
  c.fill();
  c.fillStyle='#d9f6ff';
  c.beginPath();
  for(let i=0;i<drops;i++){
   const p=cycle(i*.618+t*(1.1+.13*(i%5))),v=sin(i*47.3);
   const px=x+r*(v*(p+.13)),py=y-4*r*p*(1-p)*(.2+.72*cycle(i*.295));
   const s=r*(.005+.012*cycle(i*.447))*sin(PI*p);
   c.moveTo(px,py);c.ellipse(px,py,s,s*(1.3+4*Math.abs(.5-p)),v*(1.5-3*p),0,PI*2);
  }
  c.fill();
 }
 function draw(c,w,h,time,{fight=false,wave=false,reduced=false}={}){
  const t=reduced?0:time;
  c.save();
  const view=background(c,w,h);
  c.globalCompositeOperation=fight?'source-over':'lighter';
  swim(c,w,h,t,wave);
  c.globalCompositeOperation='lighter';
  path(c,w,h,view,t,wave);
  c.globalCompositeOperation='source-over';
  school(c,w,h,view,t,wave,false,fight);
  if(!fight){
   leap(c,w,h,view,t,wave,true);
   leap(c,w,h,view,t,wave,false);
  }else if(wave){
   spray(c,w*.5,view.horizon+h*.1,min(w,h)*.12,t,true);
  }
  school(c,w,h,view,t,wave,true,fight);
  c.restore();
  const box=SailingShip.bow(c,w,h,'oceanLight',fight);
  return {...view,castX:w*.55,castY:view.horizon+(h*.69-view.horizon)*.68,deckY:box.ground};
 }
 return {draw,preload,ready};
})();
