// All deadlines use fight time, so pausing cannot skip the blackout.
const GlassWhale=(()=>{
 const rise=1.85,night=3;
 const tracks=new WeakMap();
 function frame(fish,age,stunned,random=Math.random){
  let track=tracks.get(fish);
  if(!track){
   track={next:5+random()*5};
   tracks.set(fish,track);
  }
  if(age<track.next)return null;
  if(track.start===undefined){
   if(stunned)return null;
   track.start=age;
  }
  const t=age-track.start;
  if(t<rise)return {rising:true,p:t/rise};
  if(t<rise+night)return {dark:true,left:rise+night-t};
  track.next=age+10+random()*8;
  delete track.start;
  return null;
 }
 function flare(c,x,y,r){
  c.save();c.translate(x,y);
  const light=c.createRadialGradient(0,0,0,0,0,r);
  light.addColorStop(0,'#fff');light.addColorStop(.4,'#cfffffb8');light.addColorStop(1,'#79d5ff00');
  c.fillStyle=light;c.fillRect(-r,-r,2*r,2*r);
  c.beginPath();
  for(let i=0;i<4;i++){
   c.lineTo(r,0);c.quadraticCurveTo(.07*r,.07*r,0,r);c.rotate(Math.PI/2);
  }
  c.fillStyle='#fff';c.fill();c.restore();
 }
 function surface(c,w,h,{p},sprite,calm){
  if(!sprite?.naturalWidth)return;
  const width=Math.min(w*.94,h*.8),height=width*sprite.naturalHeight/sprite.naturalWidth;
  const x=w*(calm?.5:.43+.14*p),water=h*.61;
  const lift=calm?.67:Math.sin(Math.PI*(.04+.9*p));
  c.save();
  c.lineWidth=Math.max(1.3,width/180);
  for(let i=0;i<3;i++){
   c.beginPath();
   c.ellipse(x,water,width*(.27+i*.095+p*.05),width*(.016+i*.017),0,0,2*Math.PI);
   c.strokeStyle=['#76fdff','#e0ffff','#baffff80'][i];c.stroke();
  }
  c.save();c.beginPath();c.rect(0,0,w,water);c.clip();
  c.translate(x,water+height*(.38-.67*lift));c.rotate(calm?0:(p-.55)*.49);
  c.drawImage(sprite,-width/2,-height/2,width,height);
  const stars=[[-.31,-.04],[-.05,-.27],[.09,-.08],[.22,-.24],[.34,-.07],[.25,.1],[-.15,.04]];
  stars.forEach(([a,b],i)=>{
   const intensity=calm?.5:Math.pow(Math.sin(p*7-1.3*i),4);
   flare(c,width*a,height*b,width*(.028+.068*intensity));
  });
  c.restore();
  if(!calm)for(let i=0;i<44;i++){
   const q=(p*1.8+i*.38)%1,side=i%2?1:-1;
   const dx=width*side*(.08+(i%13)*.024+q*.12),dy=height*q*(1-q)*(.16+(i%7)*.11);
   c.fillStyle=i%3?'#efffffcb':'#8eefff';
   c.beginPath();c.arc(x+dx,water-dy,Math.max(.8,width*(.002+i%4*.0015)),0,Math.PI*2);c.fill();
  }
  if(p>.72)flare(c,x+width*.19,water-height*.1,width*(calm?.07:.5*(p-.72)));
  c.restore();
 }
 function eclipse(c,w,h,{left},locked=false){
  // Cover the playfield only. The angler can still reel or release drag.
  c.save();
  c.fillStyle='#000';c.fillRect(0,0,w,h);
  const size=Math.max(15,Math.min(w*.046,h*.05,23));
  if(locked)c.translate(0,h*(w>h?-.22:.23));
  c.fillStyle='#ccf6ff';c.textAlign='center';c.font='bold '+size+'px system-ui,sans-serif';
  c.fillText('유리 고래  ·  암흑 '+Math.ceil(left)+'초',w*.5,h*.43);
  c.fillStyle='#224458';c.fillRect(w*.3,h*.46,w*.4,2);
  c.fillStyle='#96eeff';c.fillRect(w*.3,h*.46,w*.4*left/night,2);
  c.restore();
 }
 return {frame,surface,eclipse};
})();
