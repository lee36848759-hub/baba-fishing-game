// The captain lands on the deck. Only a companion fish hangs from the line.
// Never mutate the server ticket: it also drives the receipt and both result cards.
const GhostCaptain=(()=>{
 const duration=3.45,cell=384;
 let sheet,glass;
 function count(f){
  if((f?.witchSource||f?.loc)!=='ghostIsland')return 0;
  return Number(!!f.boss)+Number(!!(f.doubleHit&&f.secondFish?.boss));
 }
 function onLine(f){
  if(!count(f))return f;
  if(f.boss)return f.doubleHit&&f.secondFish&&!f.secondFish.boss?f.secondFish:null;
  return {...f,doubleHit:false,secondFish:null};
 }
 function prepare(){
  if(!sheet)sheet=BabaArt.image('rpg/ghost/captain-kneel.webp');
 }
 function layout(w,h,n,paired){
  const unit=Math.min(w,h*.91),mid=w*.5;
  const angler=mid-unit*(paired?.27:n===2?.302:.227);
  const spots=n===2?
   [[mid-.026*unit,h*.863,.37*unit],[mid+.276*unit,h*.925,.435*unit]]:
   [[mid+(paired?.230:.213)*unit,h*.92,unit*(paired?.550:.605)]];
  return {angler,spots};
 }
 function ease(t){
  const s=Math.min(1,Math.max(0,t));
  return s*s*(3-2*s);
 }
 // Timed poses are registered on the planted boot. The other leg folds under
 // the coat, then the captain bows. The six frames share a transparent atlas.
 const poses=[
  [0,129,490,1],[.58,119,490,1],[.70,100,487,.985],
  [.79,121,479,.94],[.87,94,479,.93],[1.10,90,479,.93]
 ];
 function pose(age){
  let i=0;
  while(i+1<poses.length&&age>=poses[i+1][0])i++;
  return i;
 }
 function glow(c,x,y,rx,ry,color,alpha){
  c.save();c.translate(x,y);c.scale(rx,ry);
  c.globalAlpha*=alpha;
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(8,100,197,0)');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
 }
 function sprite(c,i,x,y,size){
  c.drawImage(sheet,(i%3)*cell,Math.floor(i/3)*cell,cell,cell,x,y,size,size);
 }
 // Dissolve only the sprite's painted pixels, keeping the deck and the
 // negative spaces in the coat visible through the light.
 function dissolve(c,x,y,size,t){
  if(!glass){
   glass=document.createElement('canvas');glass.width=glass.height=cell;
  }
  const p=glass.getContext('2d');
  p.clearRect(0,0,cell,cell);
  p.save();sprite(p,5,0,0,cell);
  p.globalCompositeOperation='source-atop';
  p.fillStyle='rgba(32,187,252,'+(.68*t)+')';p.fillRect(0,0,cell,cell);
  const edge=cell*(1.12-1.08*t);
  p.beginPath();
  for(let u=0;u<=cell;u+=2){
   const v=edge+12*Math.sin(u*.043+11*t)+8*Math.cos(u*.091-7*t)+4*Math.sin(.32*u+t*15);
   if(u)p.lineTo(u,v);else p.moveTo(u,v);
  }
  p.shadowColor='#12bfff';p.shadowBlur=19;p.strokeStyle='#35cfff';p.lineWidth=19;p.stroke();
  p.shadowBlur=0;p.strokeStyle='#dcffff';p.lineWidth=5;p.stroke();
  p.lineTo(cell,cell);p.lineTo(0,cell);p.closePath();
  p.globalCompositeOperation='destination-out';p.fillStyle='#fff';p.fill();
  p.restore();c.drawImage(glass,x,y,size,size);
 }
 // Each spirit follows its own curved path with a tapering blue wake.
 function soul(c,index,t,s){
  if(t<=0||t>=1)return;
  const drift=[-.20,.13,-.08,.19,-.15][index];
  const x=u=>s*((index-2)*.066+u*drift+.070*Math.sin(u*7+index*2.4));
  const y=u=>-s*(.19+index*.074+u*(.88+.076*index)+u*u*.16);
  const r=s*(.035+.009*(index%3))*(1-.32*t);
  c.save();c.globalAlpha*=ease(t*6)*ease((1-t)*4);
  glow(c,x(t),y(t),r*3.5,r*4.5,'#168aff',.90);
  for(let j=12;j>0;j--){
   const u=t-j*.014;
   if(u<0)continue;
   c.lineWidth=r*1.48*(1-j/13);c.lineCap='round';
   c.strokeStyle='rgba(73,208,255,'+(.85-j*.058)+')';
   c.beginPath();c.moveTo(x(u),y(u));c.lineTo(x(u+.015),y(u+.015));c.stroke();
  }
  c.translate(x(t),y(t));c.rotate(Math.atan2(x(t)-x(t-.01),y(t-.01)-y(t)));
  c.fillStyle='#bcffff';c.beginPath();c.ellipse(0,0,r,r*1.15,0,0,Math.PI*2);c.fill();
  c.fillStyle='#0a669e';
  for(const sign of [-1,1]){
   c.beginPath();c.ellipse(sign*r*.36,-r*.18,r*.15,r*.28,0,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
 function scatter(c,s,age){
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<78;i++){
   const seed=(i*.61803399)%1,t=(age-1.45-.89*seed)/(.56+.40*((i*.3821)%1));
   if(t<=0||t>=1)continue;
   const x=s*((.27+.19*t)*Math.sin(18.3*i)+.086*Math.cos(i+t*6));
   const y=-s*(seed*.53+.075+t*(.38+.48*((i*.137)%1)));
   const r=s*(.0024+.004*(i%4)/3);
   c.globalAlpha=Math.sin(t*Math.PI)*.97;
   c.fillStyle=i%3?'#4ac6ff':'#c2ffff';
   c.beginPath();c.ellipse(x,y,r,r*(1.3+t*1.7),.32*Math.sin(i),0,Math.PI*2);c.fill();
  }
  c.restore();
  for(let j=0;j<5;j++)soul(c,j,(age-1.48-j*.148)/1.28,s);
 }
 function figure(c,spot,age,still){
  const [x,y,s]=spot;
  c.save();c.translate(x,y);
  const i=still?5:pose(age);
  const [,toe,sole,scale]=poses[i],size=s*scale;
  const foot=-s*.254,dx=foot-toe/512*size,dy=-sole/512*size;
  const burn=still?0:ease((age-1.45)/1.10);
  const alpha=still?1-ease((age-1.68)/.54):ease((age-.07)/.24)*(1-ease((age-2.32)/.23));
  if(alpha>0){
   c.save();c.globalAlpha=alpha;
   glow(c,-s*.03,0,s*.432,s*.068,'#02051b',.88*(1-burn));
   c.save();c.globalCompositeOperation='lighter';
   glow(c,0,-s*.32,s*.48,s*.51,'#056acc',.24+burn*.44);
   glow(c,0,-s*.009,s*.45,s*.052,'#19cfff',.37);
   c.restore();
   if(!still){
    const impact=(age-.86)/.58;
    if(impact>=0&&impact<1){
     c.save();c.globalAlpha*=1-impact;c.strokeStyle='#76efff';c.lineWidth=s*.008*(1-impact);
     c.beginPath();c.ellipse(0,0,(.12+impact*.4)*s,(.016+impact*.07)*s,0,0,2*Math.PI);c.stroke();c.restore();
    }
   }
   if(BabaArt.ready(sheet)){
    if(burn>0)dissolve(c,dx,dy,size,burn);
    else sprite(c,i,dx,dy,size);
   }else{
    const fallback=document.querySelector('#captainArrival img');
    if(fallback?.naturalWidth){
     c.globalAlpha*=1-burn;c.drawImage(fallback,-s*.29,-s*.87,s*.58,s*.87);
    }
   }
   c.restore();
  }
  if(!still&&age>1.45)scatter(c,s,age);
  c.restore();
 }
 function draw(ctx,stage,age,still){
  prepare();
  stage.spots.forEach((spot,i)=>figure(ctx,spot,age-i*.08,still));
 }
 return {count,onLine,prepare,layout,draw,duration};
})();
