// Skill time comes from the fight clock so pausing also freezes the hands.
const SeriRewind=(()=>{
 'use strict';
 const turn=Math.PI*2;
 const marks=Array.from({length:60},(_,i)=>[Math.sin(i*turn/60),-Math.cos(i*turn/60)]);
 function ring(c,r){
  c.moveTo(r,0);c.arc(0,0,r,0,turn);
 }
 function star(c,x,y,r){
  c.moveTo(x,y-r);
  c.lineTo(x+r*.19,y-r*.19);c.lineTo(x+r*.77,y);c.lineTo(x+r*.19,y+r*.19);
  c.lineTo(x,y+r);c.lineTo(x-r*.19,y+r*.19);c.lineTo(x-r*.77,y);c.lineTo(x-r*.19,y-r*.19);
  c.closePath();
 }
 function dial(c){
  const aura=c.createRadialGradient(0,0,0,0,0,130);
  aura.addColorStop(0,'#5914c840');aura.addColorStop(.5,'#3408702b');
  aura.addColorStop(.59,'#a74bfa66');aura.addColorStop(.67,'#29054eb3');
  aura.addColorStop(.745,'#6522c0ba');aura.addColorStop(.78,'#bd65fe9c');
  aura.addColorStop(.87,'#9037f941');aura.addColorStop(1,'#6025fa00');
  c.fillStyle=aura;c.fillRect(-130,-130,260,260);
  c.beginPath();ring(c,99);ring(c,77);
  c.strokeStyle='#592390';c.lineWidth=4.4;c.stroke();
  c.strokeStyle='#ffe2a0';c.lineWidth=1.8;c.stroke();
  c.beginPath();ring(c,95);ring(c,73);
  for(let i=0;i<60;i++){
   if(i%5===0)continue;
   const [x,y]=marks[i];
   c.moveTo(89*x,89*y);c.lineTo(93*x,93*y);
  }
  c.strokeStyle='#ead3ff';c.lineWidth=1.4;c.stroke();
  c.beginPath();
  for(let i=0;i<60;i+=5){
   const [x,y]=marks[i],r=i%15?4:6;
   c.moveTo(96*x,96*y);c.lineTo(88*x-r*y,88*y+r*x);
   c.lineTo(76*x,76*y);c.lineTo(88*x+r*y,88*y-r*x);c.closePath();
  }
  c.fillStyle='#ffe4ad';c.fill();
  c.beginPath();
  for(let i=0;i<60;i+=15)star(c,100*marks[i][0],100*marks[i][1],13);
  c.fillStyle='#fff6d9';c.fill();
 }
 function hand(c,angle,length,color){
  c.save();c.rotate(angle);
  c.beginPath();c.moveTo(0,15);c.lineTo(2,8);c.lineTo(2,14-length);
  c.lineTo(4.5,17-length);c.lineTo(0,-length);c.lineTo(-4.5,17-length);
  c.lineTo(-2,14-length);c.lineTo(-2,8);c.closePath();
  c.strokeStyle='#40166b';c.lineWidth=3;c.stroke();
  c.fillStyle=color;c.fill();c.restore();
 }
 function draw(c,w,h,age,reduced=false){
  if(!(age>=0&&age<2&&w>0&&h>0))return;
  const t=reduced?0:age;
  const radius=Math.min(w*.22,h*.20,138);
  c.save();
  c.translate(w*.5,h*(w<h?.55:.5));
  c.scale(radius/100,radius/100);
  c.globalAlpha*=Math.min(1,.35+age*5,(2-age)*4);
  c.lineCap=c.lineJoin='round';
  dial(c);
  // Rotating arcs and stars orbit the fixed hour markers in reverse.
  c.save();c.rotate(.37-t*.8);
  c.beginPath();
  for(let i=0;i<6;i++){
   const start=i*turn/6;
   c.moveTo(108*Math.cos(start),108*Math.sin(start));
   c.arc(0,0,108,start,start+turn*.12);
  }
  c.strokeStyle='#d6a0ff';c.lineWidth=1.6;c.stroke();
  c.beginPath();
  for(let i=0;i<6;i++){
   const [x,y]=marks[(15+i*10)%60];
   star(c,108*x,108*y,6.5);
   star(c,119*x+20*y,119*y-20*x,2.7);
  }
  c.fillStyle='#fff5ff';c.fill();c.restore();
  hand(c,1.25-t*turn/12,48,'#ffd58c');
  hand(c,-.98-t*turn,69,'#fff5ff');
  c.beginPath();star(c,0,0,11);
  c.fillStyle='#c276ff';c.fill();c.strokeStyle='#ffeda4';c.lineWidth=2;c.stroke();
  c.restore();
 }
 return {draw};
})();
