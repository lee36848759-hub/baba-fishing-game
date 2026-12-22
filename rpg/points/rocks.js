// Background swells and a wild amberjack. Only the scenery clock drives them.
const RockyCoast=(()=>{
 'use strict';
 const {PI,sin,min}=Math;
 const cycle=x=>x-Math.floor(x);
 const breakers=[];
 let amberjack;

 // Cache the broken white lip, translucent face and shadow of each swell.
 // The stretching and shoaling of the group happen in the scene, below.
 function breaker(seed){
  const tile=document.createElement('canvas');
  tile.width=400;tile.height=52;
  const c=tile.getContext('2d');
  const fade=x=>sin(PI*x/400)**2;
  const top=x=>25+4*sin(x*.021+seed)-fade(x)*(16+3*sin(x*.064+seed)+sin(x*.17));
  const face=c.createLinearGradient(0,5,0,49);
  face.addColorStop(0,'#a6f5ff');
  face.addColorStop(.24,'#50d9eae0');
  face.addColorStop(.56,'#045e95c0');
  face.addColorStop(.74,'#002860b8');
  face.addColorStop(1,'#00316b00');
  c.fillStyle=face;
  c.beginPath();
  for(let x=0;x<=400;x+=2)c.lineTo(x,top(x));
  c.lineTo(400,52);c.lineTo(0,52);c.fill();
  // Light breaks into small, irregular streaks across the curling crest.
  for(let i=0;i<430;i++){
   const x=cycle(i*.618+seed*.17)*400,r=cycle(sin(i*19+seed)*357);
   c.fillStyle=i%3?'#f7ffff':'#81e4fc';
   c.globalAlpha=(.52+.25*sin(x*.074+seed))*r+.22;
   c.beginPath();
   c.ellipse(x,top(x)+(i%4===0?-6:11)*r*r,1+5*r,1+i%3*.45,.18*sin(i),0,2*PI);
   c.fill();
  }
  c.globalAlpha=1;
  c.globalCompositeOperation='destination-in';
  const edge=c.createLinearGradient(0,0,400,0);
  edge.addColorStop(0,'#0000');edge.addColorStop(.5,'#000');edge.addColorStop(1,'#0000');
  c.fillStyle=edge;c.fillRect(0,0,400,52);
  return tile;
 }
 function swells(c,view,w,t){
  const {sx,sy,iw,ih,fit}=view;
  for(let i=0;i<8;i++){
   const age=t/(5.4+i%3*.68)+i*.425;
   const p=cycle(age),seed=i*3.2+Math.floor(age)*2.1;
   const span=iw*(.155+.08*p+.018*sin(seed));
   const x=iw*(.306+i*.083+.019*sin(seed)+.033*(p-.5))-span*.5;
   if(x+span<sx||x>sx+w/fit)continue;
   const y=ih*(.468+.061*p*p+.014*p+.004*sin(seed));
   const strength=sin(PI*p);
   const height=ih*(.022+.034*p)*(.88+.12*sin(seed+5*p));
   c.globalAlpha=strength*(.85+.14*sin(seed+3*p));
   const tile=breakers[i%3]??=breaker(i%3);
   c.drawImage(tile,(x-sx)*fit,(y-sy)*fit,span*fit,height*fit);
  }
  c.globalAlpha=1;
 }

 // A small crown of spray falls back into an expanding, flattened wake.
 function splash(c,x,y,size,age){
  if(age<=0||age>=1)return;
  c.save();c.translate(x,y);c.scale(size,size);
  c.globalAlpha=(1-age)**1.6;
  const r=.12+1.28*age;
  c.lineWidth=.035;c.strokeStyle='#d4fdff';c.beginPath();
  c.ellipse(0,0,r,r*.15,0,-.19*PI,.54*PI);
  c.moveTo(-r,0);c.ellipse(0,0,r,r*.15,0,PI,1.68*PI);
  c.stroke();
  c.fillStyle='#a9efffc9';c.beginPath();
  c.ellipse(0,0,r*(1-age),r*.11,0,0,2*PI);c.fill();
  c.fillStyle='#edffff';c.beginPath();
  for(let i=0;i<23;i++){
   const u=age/(.28+.27*cycle(i*.61));
   if(u>=1)continue;
   const dx=sin(i*7.1),px=dx*(.07+u*.53),py=4*u*(u-1)*(.18+.37*cycle(i*.39));
   const radius=.013+.017*cycle(i*.583);
   c.moveTo(px,py);c.ellipse(px,py,radius,radius*2.1,dx*.45,0,2*PI);
  }
  c.fill();c.restore();
 }

 function leap(c,view,w,t){
  amberjack??=BabaArt.image('game-art/f22179a06bc44906.webp','game-art/672c85feb8c6397e.png');
  if(!BabaArt.ready(amberjack))return;
  const n=Math.floor(t/7.3),age=t-7.3*n-2-.75*sin(n*3.81);
  if(age<-.65||age>1.5)return;
  const {ih,sy,fit}=view,scale=ih*fit;
  const left=n%3===1,dir=n%2?-1:1;
  const mid=w*((left ? .206 : .69)+.021*sin(n*5.1));
  const water=scale*(left ? .594 : .579)-sy*fit;
  const length=min(w*.092,scale*.083),reach=length*2.38;
  const rise=length*(left ? .77 : 1.04),flight=left ? .8 : .94;
  const u=.5+age/flight;
  const x=mid+dir*reach*(u-.5),y=water-rise*4*u*(1-u);
  if(y<water+length*.55){
   c.save();
   c.beginPath();c.rect(x-length,water-2*length,2*length,2*length);c.clip();
   c.translate(x,y);c.scale(dir,1);
   c.rotate(Math.atan2(4*rise*(2*u-1),reach));
   // Flex just the fork of the tail, pivoting at the caudal peduncle.
   const iw=amberjack.naturalWidth,fh=amberjack.naturalHeight,cut=.164*iw;
   const h=length*fh/iw,pivot=-.336*length;
   c.drawImage(amberjack,cut,0,iw-cut,fh,pivot,-.55*h,.836*length,h);
   c.translate(pivot,0);c.rotate(.21*sin(u*17));
   c.drawImage(amberjack,0,0,cut+1,fh,-.164*length,-.55*h,.166*length,h);
   c.restore();
  }
  splash(c,mid-dir*reach*.5,water,length*.79,age+flight*.5+.07);
  splash(c,mid+dir*reach*.5,water,length,age-flight*.5+.075);
 }
 function draw(c,view,w,t,phase){
  c.save();
  swells(c,view,w,t);
  if(phase!=='bite'&&phase!=='fight')leap(c,view,w,t);
  c.restore();
 }
 return {draw};
})();
