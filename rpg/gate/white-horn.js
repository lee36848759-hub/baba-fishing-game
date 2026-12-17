// The whale is part of the sea. Lens water is drawn in screen coordinates after the camera.
const WhiteHorn = (() => {
 const species='성문지기 백각일각고래',tau=2*Math.PI;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
 const curve=(a,b,x)=>ease((x-a)/(b-a));
 const noise=n=>{const v=Math.sin(n*78.233+5.7)*43758.5453;return v-Math.floor(v)};
 const isWhale=f=>f?.name===species;
 function track(){
  let struck,at,lead,raidId;
  function reset(){struck=null;at=-Infinity;lead=0;raidId=null}
  reset();
  function hit(id,now){
   if(id===struck)return false;
   at=now;struck=id;return true;
  }
  function solo(age,cycle,burst,number,repeat,running,stunned){
   const second=repeat&&cycle>=burst+1;
   const ahead=second?burst+1.7-cycle:1-cycle;
   lead=!stunned&&!running&&ahead>0?clamp(1-ahead/(second?.7:1)):0;
   return running&&!stunned&&hit(number*2+Number(second),age);
  }
  function raid(g,now){
   if(g.stage!==2||g.boss!==species){reset();return}
   if(raidId!==g.id){reset();raidId=g.id}
   if(g.rush>g.t&&g.stun<=g.t)hit(g.wave,now);
  }
  function frame(now,g,received=now){
   const age=now-at;
   let rise=lead;
   if(g){
    if(g.stage!==2||g.boss!==species)return null;
    const ticks=g.next-g.t;
    // Interpolate the approach between updates. A splash requires a confirmed rush.
    rise=g.stun<=g.t&&g.rush<=g.t&&ticks>0?clamp(1-ticks/5+Math.min(.65,Math.max(0,now-received))/1.25):0;
   }
   if(!rise&&!(age>=0&&age<3))return null;
   return {rise,age,seed:struck||0};
  }
  return {reset,solo,raid,frame};
 }
 function oval(c,x,y,rx,ry,color,angle=0){
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);c.fillStyle=color;c.fill();
 }
 function ramp(c,x,y,u,v,...stops){
  const a=c.createLinearGradient(x,y,u,v);
  stops.forEach((color,i)=>a.addColorStop(i/(stops.length-1),color));return a;
 }
 function ripple(c,x,y,r,t,alpha){
  c.save();c.translate(x,y);c.lineCap='round';
  for(let j=0;j<4;j++){
   const q=(t+j/4)%1,rx=r*(.34+.74*q);
   c.globalAlpha=alpha*(1-q);
   for(let k=0;k<6;k++){
    const start=k*tau/6+.24*Math.sin(j*7+k);
    c.beginPath();c.ellipse(0,0,rx,rx*.135,.02*Math.sin(j),start,start+.45+.5*noise(k+j));c.strokeStyle=j%2?'#84ebff':'#f2ffff';c.lineWidth=1.3+1.7*(1-q);c.stroke();
   }
  }
  c.restore();
 }
 // Local coordinates are relative to the waterline in a 1,000 unit wide field.
 function silhouette(c,p,dive,clock){
  const lift=curve(0,.53,p),a=lift*(1-dive);
  c.save();c.globalAlpha=a*.93;
  c.translate(-12*(1-lift)+dive*120,56*(1-lift)+dive*78);
  const arch=10*Math.sin(clock*4),tail=curve(.42,.76,p),root=25*(1-tail);
  c.beginPath();c.moveTo(-232,root);
  c.bezierCurveTo(-129,root+10,-85,8+arch,60,8);
  c.bezierCurveTo(144,-3,224,3,242,49);
  c.bezierCurveTo(253,78,230,109,176,122);
  c.bezierCurveTo(104,140,33,137,-37,113);
  c.bezierCurveTo(-108,99,-129,root+41,-204,root+32);
  c.quadraticCurveTo(-226,root+28,-232,root);c.closePath();
  c.fillStyle=ramp(c,0,-4,0,146,'#10445c','#011a30','#001629','#064363');c.fill();
  c.save();c.clip();
  for(let i=0;i<24;i++){
   const x=-250+noise(i)*486,y=6+noise(i+60)*128,bend=5*Math.sin(clock*4+i);
   c.beginPath();c.moveTo(x-60,y);c.quadraticCurveTo(x,y+bend,x+60,y-1);
   c.strokeStyle=i%2?'#5ee1ff25':'#488dbe30';c.lineWidth=1+noise(91+i)*4;c.stroke();
  }
  c.restore();
  c.beginPath();c.moveTo(75,86);c.bezierCurveTo(52,94,-23,142,-52,165);
  c.bezierCurveTo(-15,172,62,146,115,114);c.fillStyle='#021f35';c.fill();
  if(tail<1){
   c.save();c.globalAlpha*=1-tail;
   c.beginPath();c.moveTo(-205,root+7);c.quadraticCurveTo(-276,root-31,-333,root-16);
   c.quadraticCurveTo(-287,root+10,-265,root+21);
   c.quadraticCurveTo(-312,root+24,-358,root+60);
   c.quadraticCurveTo(-284,root+60,-206,root+31);c.fill();c.restore();
  }
  c.beginPath();c.moveTo(-149,38);c.bezierCurveTo(-18,15,79,-3,164,13);c.lineWidth=3;c.strokeStyle='#5bcbd56b';c.stroke();
  // Refracted part of the tusk is visible only through the water.
  c.beginPath();c.moveTo(162,40);c.lineTo(193,0);c.lineTo(210,0);c.lineTo(174,44);c.fillStyle='#6ecbd284';c.fill();
  c.restore();
 }
 function tusk(c,p,alpha){
  const lift=curve(.08,.57,p),tilt=.79+.20*lift-.48*curve(.75,1,p);
  const span=287*lift*(1-curve(.78,1,p));
  if(span<1)return;
  c.save();c.translate(201,0);c.rotate(-tilt);c.scale(span/287,Math.sqrt(span/287));
  c.globalAlpha=alpha;
  c.beginPath();c.moveTo(-6,-15);c.bezierCurveTo(55,-16,231,-6,287,0);
  c.bezierCurveTo(199,5,67,15,-6,15);c.closePath();
  c.fillStyle=ramp(c,0,-15,0,15,'#7cbad8','#efffff','#fff6d9','#c9b996','#416884');c.fill();
  c.strokeStyle='#b7edff';c.lineWidth=1.6;c.stroke();
  c.save();c.clip();
  for(let j=0;j<17;j++){
   const u=1-(1-j/17)**1.5,x=286*u,r=16*(1-u)+1;
   c.beginPath();c.moveTo(x-r,-r);c.bezierCurveTo(x-r*.08,-r*.76,x+r*.4,r*.7,x+r,r);
   c.strokeStyle='#776e68a8';c.lineWidth=.5+r*.27;c.stroke();
   c.translate(2,0);c.strokeStyle='#fffffaca';c.lineWidth=.4+r*.17;c.stroke();c.translate(-2,0);
  }
  c.restore();
  c.fillStyle='#ffffff';c.beginPath();c.moveTo(0,-11);c.lineTo(280,-.4);c.lineTo(2,-6);c.fill();
  for(let i=0;i<6;i++){
   const k=(p*2.3+.32*i)%1;
   oval(c,(i+1)*27,14*(1-i/7)+k*k*32,1.55,2+k*3,'#dcfaffb5',tilt);
  }
  c.restore();ripple(c,201,0,108,p*1.7,alpha);
 }
 function flukes(c,p,alpha){
  const lift=curve(.42,.83,p)*(1-curve(.84,1,p));
  if(lift<.01)return;
  c.save();c.translate(-212,0);c.globalAlpha=alpha;
  c.beginPath();c.rect(-250,-230,500,231);c.clip();
  c.translate(0,127*(1-lift));c.rotate(-.11+.24*lift);
  c.beginPath();c.moveTo(-23,32);c.bezierCurveTo(-28,-18,-45,-30,-86,-42);
  c.bezierCurveTo(-146,-59,-167,-96,-173,-137);
  c.bezierCurveTo(-142,-111,-102,-127,-56,-112);
  c.quadraticCurveTo(-15,-101,0,-78);
  c.bezierCurveTo(48,-136,104,-100,161,-147);
  c.bezierCurveTo(150,-88,129,-65,71,-43);c.quadraticCurveTo(22,-25,26,32);c.closePath();
  c.fillStyle=ramp(c,0,-140,0,21,'#5397be','#1b496d','#0c233e','#246082');c.fill();
  c.strokeStyle='#9bdff6';c.lineWidth=2.7;c.stroke();
  c.save();c.clip();
  for(let side of [-1,1]){
   c.save();c.scale(side,1);
   c.beginPath();c.moveTo(3,-79);c.quadraticCurveTo(40,-113,163,-132);c.quadraticCurveTo(55,-100,3,-79);
   c.fillStyle='#d3f9ffb0';c.fill();
   c.beginPath();c.moveTo(10,0);c.bezierCurveTo(25,-65,94,-56,160,-133);c.quadraticCurveTo(89,-66,42,-71);c.fillStyle='#76bdd64a';c.fill();
   for(let i=0;i<37;i++)oval(c,noise(i+8)*152,-113+noise(i+52)*46,1+noise(i)*3,1.6,'#cdedff55',-.4);
   c.restore();
  }
  c.restore();c.restore();
  for(let j=0;j<18;j++){
   const d=(j%2?1:-1)*(45+noise(j)*110),k=(p*3+noise(40+j))%1;
   const y=-(50+Math.abs(d)*.32)*lift+k*k*90;
   if(y<0)oval(c,-212+d,y,1.3,2+4*k,'#cefbffcc');
  }
  ripple(c,-212,0,164,p*1.3,alpha);
 }
 function spray(c,t,seed,calm){
  if(t<0||t>=1.18)return;
  c.save();c.translate(-212,0);
  const a=1-curve(.24,1.18,t);
  ripple(c,0,0,110+284*t,t*.8,a);
  c.globalAlpha=a;c.lineCap='round';
  const fan=Math.min(1,(t+.06)*3.4),height=1-curve(.28,.7,t);
  if(height>0){
   const grad=ramp(c,0,-270*fan*height,0,26,'#f2ffffa6','#b0f5ff80','#28b9d993','#d6ffffdf');
   for(let j=0;j<26;j++){
    const s=j/25*2-1,dx=s*(144+231*fan),dy=-(.38+.6*noise(76+j))*(285-112*s*s)*fan*height;
    const mid=dx*.50+s*21,lip=dx+37*s,top=dy*.89;
    c.beginPath();c.moveTo(s*89-23,2);
    c.bezierCurveTo(mid-11,dy*.42,dx-34,dy,dx,dy);
    c.quadraticCurveTo(lip,dy-3,lip,top);
    c.bezierCurveTo(dx-8,dy-17,mid+30,dy*.52,s*94+25,3);
    c.fillStyle=grad;c.fill();
    c.beginPath();c.moveTo(mid,dy*.31);c.quadraticCurveTo(dx-34,dy-10,lip,top);
    c.lineWidth=1+noise(j)*3;c.strokeStyle='#c8ffff85';c.stroke();
    for(let i=0;i<4;i++){
     const r=noise(j*8+i)*8;
     oval(c,dx+(noise(j*4+i)-.5)*66,dy+(noise(j+i*6)-.5)*21,r,r*.56,'#c6ffff9e');
    }
   }
  }
  for(let j=0;j<(calm?45:125);j++){
   const q=j+seed*31,life=.42+noise(q+50)*.79,k=t/life;
   if(k>1)continue;
   const v=(noise(q+227)-.5)*2,x=v*(70+380*k),y=4*k*(k-1)*(74+noise(q+228)*315);
   const r=(1-k)*(1.3+5.9*noise(q+90));
   oval(c,x,y,r,r*(1+2*Math.abs(2*k-1)),j%4?'#e2ffffd9':'#89dff4cc',Math.atan2(v,1-2*k));
  }
  for(let j=0;j<48;j++){
   const x=(2*noise(j)-1)*(145+200*t),y=(noise(j+133)-.6)*28;
   oval(c,x,y,(6+noise(j+199)*21)*a,1.5+noise(j+276)*6,'#e7ffffbe');
  }
  c.restore();
 }
 function surface(c,w,h,focus,f,calm=false){
  if(!f)return;
  const p=f.rise,impact=f.age;
  if(!p&&impact>=1.18)return;
  const s=Math.min(w*.00105,h*.00129);
  const x=w*.5+Math.max(-.058*w,Math.min(.058*w,(focus.x-w*.5)*.53));
  c.save();c.translate(x,focus.y);c.scale(s,s);c.lineJoin='round';
  if(p>0||impact<.42){
   const phase=p||1,dive=p?0:curve(0,.42,impact);
   silhouette(c,phase,dive,calm?0:phase);
   ripple(c,57,34,304,phase*1.5,curve(0,.48,phase)*.57*(1-dive));
   if(p>0){tusk(c,p,curve(.08,.33,p));flukes(c,p,1)}
  }
  spray(c,impact,f.seed,calm);
  c.restore();
 }
 let sample;
 function lens(c,w,h,f,calm=false){
  if(!f||!(f.age>=0&&f.age<3))return;
  const t=f.age,d=Math.min(w,h),opacity=1-curve(2.04,3,t);
  c.save();
  // One low-resolution scene snapshot supplies the refraction of the large drops.
  if(!calm&&typeof document!=='undefined'&&c.canvas){
   if(!sample)sample=document.createElement('canvas');
   const scale=Math.min(1,460/Math.max(w,h));
   const sw=Math.max(1,Math.round(w*scale)),sh=Math.max(1,Math.round(h*scale));
   if(sample.width!==sw||sample.height!==sh){sample.width=sw;sample.height=sh}
   const sc=sample.getContext('2d');
   sc.clearRect(0,0,sw,sh);sc.drawImage(c.canvas,0,0,sw,sh);
  }
  const wash=curve(0,.18,t)*(1-curve(.22,.82,t));
  if(wash>0){
   c.globalAlpha=wash*(calm?.18:.62);
   const fade=c.createRadialGradient(.36*w,.55*h,0,.36*w,.55*h,Math.max(w,h)*.78);
   fade.addColorStop(0,'#c4faff96');fade.addColorStop(.55,'#a0efffd9');fade.addColorStop(1,'#209acb70');
   c.fillStyle=fade;c.fillRect(0,0,w,h);
   if(!calm){
    // Water fans out from the tail towards the viewer.
    const x=w*.5-.212*Math.min(w*1.05,h*1.29),y=h*.59;
    for(let i=0;i<66;i++){
     const a=noise(i+45)*tau,q=clamp((t-.045*noise(i))*1.86);
     const r=(.14+noise(12+i)*.92)*q*(1.8-q)*Math.max(w,h);
     oval(c,x+Math.cos(a)*r,y+Math.sin(a)*r+.25*d*t*t,d*(.002+.01*noise(i)),r*.165,'#edffffa1',a+Math.PI/2);
    }
   }
  }
  c.globalAlpha=.1*opacity*curve(0,.2,t);c.fillStyle='#67d4f5';c.fillRect(0,0,w,h);
  const count=calm?46:Math.min(162,96+Math.floor(w*h/12000));
  for(let i=0;i<count;i++){
   const k=i+f.seed*263,large=i<16;
   const born=.028+.22*noise(k+90),life=t-born;
   if(life<=0)continue;
   const x0=noise(k+2)*w,y0=noise(k+59)*h;
   const run=calm?0:Math.max(0,life-.28-1.45*noise(k+104));
   const shift=run*run*(large?.057:.013)*h*(.35+noise(k+72));
   const x=x0+Math.sin(k+run*4)*Math.min(shift*.078,1.7),y=y0+shift;
   const r=d*(large?.011+.019*noise(k+81):.0017+.0065*noise(k+81))*curve(0,.1,life);
   if(r<.18||y>h+r*14)continue;
   const ry=r*(1.07+.36*noise(k+32)+Math.min(run*.4,.77));
   const a=opacity*(calm?.54:.9);
   if(large&&shift>r){
    const from=Math.max(y0,y-r*13);
    c.globalAlpha=a*.63;
    c.beginPath();c.moveTo(x0,from);c.quadraticCurveTo(x+r*.19,(y+from)/2,x,y);
    c.lineCap='round';c.lineWidth=r*.7;c.strokeStyle=ramp(c,0,from,0,y,'#b6f3ff00','#97edff48','#84defcb0');c.stroke();
    c.lineWidth=r*.15;c.strokeStyle='#ccfaff55';c.stroke();
   }
   if(y-ry>h)continue;
   c.save();c.translate(x,y);c.globalAlpha=a;
   if(large){
    c.beginPath();c.moveTo(0,-ry);
    c.bezierCurveTo(.82*r,-.84*ry,1.42*r,.52*ry,.48*r,.91*ry);
    c.bezierCurveTo(-1.43*r,1.52*ry,-1.27*r,-.95*ry,0,-ry);c.closePath();
    c.save();c.clip();
    if(sample&&!calm){
     c.globalAlpha=a*.84;
     c.drawImage(sample,(x-.56*r)*sample.width/w,(y-.27*ry)*sample.height/h,
      r*1.35*sample.width/w,ry*1.33*sample.height/h,-r,-ry,r*2,ry*2);
    }
    const coat=ramp(c,0,-ry,0,ry,'#05314bad','#0c304d4a','#c7f8ff1f','#9deaffcc','#edffffec');
    c.fillStyle=coat;c.fillRect(-r*1.3,-ry*1.2,2.6*r,ry*2.4);
    c.restore();c.lineWidth=Math.max(.55,r*.076);c.strokeStyle='#e8ffffa8';c.stroke();
    oval(c,-r*.31,-ry*.62,r*.36,ry*.116,'#fcffffee',-.60);
    oval(c,r*.26,ry*.72,r*.25,ry*.07,'#f5ffffdb',-.33);
   }else{
    oval(c,0,0,r,ry,'#0020397a');
    oval(c,0,.17*ry,r*.89,.84*ry,'#a9ebff8a');
    oval(c,-.28*r,-.5*ry,.49*r,.27*ry,'#f9ffffea',-.5);
   }
   c.restore();
  }
  c.restore();
 }
 return {isWhale,track,surface,lens};
})();
