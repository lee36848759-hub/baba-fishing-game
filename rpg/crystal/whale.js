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
  // A broken wake and a shadow keep the whale in the painted sea.
  const shadow=c.createRadialGradient(x,water,0,x,water,width*.49);
  shadow.addColorStop(0,'#05223f93');shadow.addColorStop(1,'#10345300');
  c.save();c.translate(x,water);c.scale(1,.14);c.translate(-x,-water);
  c.fillStyle=shadow;c.fillRect(x-width*.5,water-width*.5,width,width);
  c.restore();
  c.save();c.beginPath();c.rect(0,0,w,water);c.clip();
  c.translate(x,water+height*(.38-.67*lift));c.rotate(calm?0:(p-.55)*.49);
  c.globalAlpha=.91;
  c.drawImage(sprite,-width/2,-height/2,width,height);c.globalAlpha=1;
  const stars=[[-.365,-.28],[-.412,-.15],[-.114,-.17],[.035,-.22],[.154,-.285],[.317,-.285],[-.039,.16]];
  stars.forEach(([a,b],i)=>{
   const intensity=calm?.5:Math.pow(Math.sin(p*7-1.3*i),4);
   flare(c,width*a,height*b,width*(.019+.049*intensity));
  });
  c.restore();
  for(let i=0;i<86;i++){
   const u=(i*.61803)%1-.5;
   const ripple=calm?0:p;
   const dx=width*u*(.72+.28*lift),y=water+width*((i%5)*.007+.007*Math.sin(u*24+ripple*6));
   const length=width*(.009+(i%9)*.004);
   c.lineWidth=(i%4+1)*width*.0014;
   c.strokeStyle=['#306fa884','#83c8e6af','#cfedffbf','#fff5dcba'][i%4];
   c.beginPath();c.moveTo(x+dx,y);c.quadraticCurveTo(x+dx+length*.43,y-width*.007,x+dx+length,y-width*.002);c.stroke();
  }
  if(!calm)for(let i=0;i<56;i++){
   const q=(p*1.8+i*.38)%1,side=i%2?1:-1;
   const dx=width*side*(.08+(i%13)*.024+q*.12),dy=height*q*(1-q)*(.16+(i%7)*.11);
   c.fillStyle=i%3?'#fffbefc9':'#91cdedbc';
   c.beginPath();c.arc(x+dx,water-dy,Math.max(.8,width*(.001+i%4*.00085)),0,Math.PI*2);c.fill();
  }
  if(p>.72)flare(c,x+width*.19,water-height*.1,width*(calm?.035:.32*(p-.72)));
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
