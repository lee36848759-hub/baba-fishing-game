// Project the original sea lord through the surface of the water. The camera
// moves in depth, but the face, cape and armour retain their painted proportions.
const SeaGod=(()=>{
 const {sin,cos,PI,abs,min,max,floor}=Math;
 const sat=n=>min(1,max(0,n)), smooth=n=>n*n*(3-2*n);
 const url='rpg/poseidon/lord.webp';
 let lord,loading,wake,failedAt=0;

 // A visit to the other fishing grounds never downloads the final encounter.
 function prepare(){
  if(lord)return Promise.resolve(true);
  if(loading)return loading;
  if(typeof Image!=='function')return Promise.resolve(false);
  loading=new Promise(resolve=>{
   const img=new Image();
   img.onload=()=>{
    img.onload=img.onerror=null;
    if((img.naturalWidth??img.width)>0&&(img.naturalHeight??img.height)>0)lord=img;
    resolve(!!lord);
   };
   img.onerror=()=>{img.onload=img.onerror=null;resolve(false)};
   img.decoding='async';
   img.src=url;
  }).catch(()=>false).then(ok=>{
   loading=null;
   if(ok){try{wake=foamTexture()}catch{wake=null}}
   else failedAt=Date.now();
   return ok;
  });
  return loading;
 }

 function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 }
 function glow(c,x,y,w,h,a,b){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,a);g.addColorStop(.46,b);g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
 }
 // A small, reusable strip of turbulent sea foam. Wind-blown air above the
 // crest is transparent, cooler submerged streaks dissolve into the background.
 function foamTexture(){
  const w=458,h=143;
  let image;
  if(typeof document!=='undefined'&&document.createElement)image=document.createElement('canvas');
  else if(typeof OffscreenCanvas!=='undefined')image=new OffscreenCanvas(w,h);
  if(!image?.getContext)return null;
  image.width=w;image.height=h;
  const c=image.getContext('2d');
  if(!c?.createImageData||!c.putImageData)return null;
  const pixels=c.createImageData(w,h),p=pixels.data;
  const rand=random(93),field=Float32Array.from({length:16384},rand);
  function ripple(x,y){
   const i=floor(x),j=floor(y);
   const u=smooth(x-i),v=smooth(y-j),left=i&127,right=(i+1)&127;
   const upper=(j&127)<<7,lower=((j+1)&127)<<7;
   return (1-v)*((1-u)*field[upper+left]+u*field[upper+right])+
    v*((1-u)*field[lower+left]+u*field[lower+right])-.5;
  }
  for(let x=0;x<w;x++){
   const u=x/w,side=smooth(sat(min(u,1-u)*5));
   const crest=.49-.20*sin(PI*u)**2+.085*cos(13*u)+.17*ripple(16*u,5)+.06*ripple(50*u,21);
   for(let y=0,k=x*4;y<h;y++,k+=4*w){
    const v=y/h,d=v-crest;
    const twist=ripple(14*u-2*v,v*6);
    const eddy=ripple(42*u+twist*2,v*17);
    const fleck=ripple(124*u+v*8,v*65+eddy*3);
    const noise=twist*.17+eddy*.20+fleck*.18+(rand()-.5)*.08;
    const gap=d+noise;
    const cap=sat(1-abs(gap)*5);
    const swell=sat(.76-gap*1.15+twist*.6);
    const foam=sat(.85*cap+eddy*.68+fleck*.57+twist*.33)*sat(1.34-d*2);
    const opacity=sat(.74+gap*7+noise*1.6)*sat((1-v)*3.7)*sat(.85-gap+foam+.2);
    p[k]=7+21*swell+194*foam;
    p[k+1]=27+51*swell+153*foam;
    p[k+2]=35+44*swell+145*foam;
    p[k+3]=255*opacity*side;
   }
  }
  c.putImageData(pixels,0,0);
  return image;
 }

 // World-space ballistic spray. Each droplet is born near a shoulder and
 // falls back into the surf, with an extra outward impulse on the first rush.
 const rng=random(614);
 const spray=Array.from({length:320},(_,i)=>({
  side:i%2?1:-1,phase:rng(),speed:.68+rng()*.84,start:88+rng()*227,
  vx:54+rng()*337,peak:14+rng()**2*122,size:.9+2.8*rng()**4
 }));
 function water(c,t,force,reduced){
  glow(c,0,32,634,125,'#00101fce','#00192566');
  if(wake){
   for(let i=0;i<3;i++){
    const q=t*2.2+i*1.74;
    const width=i===2?880:750+52*cos(q);
    const height=(i===2?129:208)+force*(i===2?36:152)+21*sin(q);
    c.save();
    c.translate((i===0?-244:i===1?189:0)+28*cos(q),16*sin(q+i)+i*9);
    c.scale(i===0?-1:1,1);
    c.globalAlpha*=i===2?.71:.96;
    c.drawImage(wake,-width*.5,-height*.49,width,height);
    c.restore();
   }
  }
  for(let j=0;j<spray.length;j+=reduced?3:1){
   const d=spray[j],p=(d.phase+t*d.speed)%1;
   const v=d.peak*(1+1.2*force);
   const x=d.side*(d.start+p*d.vx),y=-4*p*(1-p)*v+sin(d.phase*73)*28+6;
   const r=d.size*(.7+.32*force);
   c.beginPath();c.ellipse(x,y,r*.66,r*(1+2*abs(p-.5)),Math.atan2(d.side*d.vx,4*v*(1-2*p)),0,2*PI);
   c.fillStyle=j%4===0?'#e8faffc9':j%5===1?'#a7d3d790':'#cedee668';c.fill();
  }
  // Thin highlights along ripples spreading away from the plunge.
  for(let i=0;i<3;i++){
   const p=(i/3+t*.58)%1;
   c.save();c.globalAlpha*=(1-p)*.44;
   c.lineWidth=1.6+2*p;c.strokeStyle='#d3ece9';c.beginPath();
   for(let j=0;j<70;j++){
    const q=.15+j*.041;
    const x=cos(q)*(382+319*p);
    const y=(66+122*p)*sin(q)+3*cos(x*.11+t*4)+5*sin(x*.027-t*4);
    if(j%6===0)c.moveTo(x,y);else c.lineTo(x,y);
   }
   c.stroke();c.restore();
  }
 }
 function storm(c,attack,t,reduced){
  const flicker=reduced?0:.18*(1+sin(t*17));
  const rand=random(56+floor(t*5));
  c.save();c.globalAlpha*=attack*(.56+flicker);
  // Forks converge near the shoulders, leaving the face clear.
  for(const side of [-1,1]){
   c.beginPath();
   for(let i=0;i<=28;i++){
    const f=i/28,x=side*(730-359*f+(rand()-.5)*95+50*sin(8*f));
    const y=-1320+f*1100;
    c.lineTo(x,y);
    if(i%5===1){
     for(let k=1;k<=5;k++)c.lineTo(x+side*(k*18+rand()*49),y+k*24+rand()*19);
     c.moveTo(x,y);
    }
   }
   for(const [size,tint] of [[36,'#a5dcff26'],[13,'#9edcff66'],[3.5,'#ecfdff']]){
    c.lineWidth=size;c.strokeStyle=tint;c.stroke();
   }
  }
  glow(c,-238,-640,1175,958,'#fff8dae6','#e1eaff68');
  c.restore();
 }
 function voice(c,t,power,attack){
  // Light skims the brow with each phrase. At dialogue distance only the
  // small gap between the lips animates; the portrait is never stretched.
  if(power>0){
   c.save();c.globalAlpha*=.22+.77*power;
   glow(c,520,212,225,246,'#ffcf8544','#ffc47411');
   c.beginPath();
   c.moveTo(547,341);c.quadraticCurveTo(568,334,591,340);
   c.quadraticCurveTo(569,340+16*power,547,341);
   c.fillStyle='#230f11';c.fill();
   c.restore();
  }
  const glint=.34+attack*.55+.12*sin(t*3)+.1*power;
  c.save();c.globalAlpha*=sat(glint);
  for(const [x,y] of [[537,268],[599,267]]){
   glow(c,x,y,17,10,attack>.5?'#ffe9a9':'#b6edfc','#75d6ff53');
   glow(c,x,y,6,5,'#fffcf1','#8df3f999');
  }
  c.restore();
 }
 function draw(c,w,h,time,opts={}){
  const reduced=!!opts.reduced,rise=sat(opts.rise??1),opacity=sat(opts.opacity??1);
  if(!(w>0&&h>0&&rise>0&&opacity>0))return;
  if(!lord){if(!loading&&(!failedAt||Date.now()-failedAt>=8000))prepare();return}
  const attack=sat(opts.attack??0),speak=sat(opts.speak??0);
  const t=reduced?.7:max(0,time||0),amplitude=reduced?0:1;
  const lift=sin(PI*rise),travel=smooth(rise);
  const ratio=min(1,sat(1.22-w/h)*1.7);
  const plane=h*(.48+(.213-.093*ratio)*travel+attack*.036*amplitude);
  const bob=(sin(2.18*t)+.36*cos(t*4.19))*7*amplitude;
  const full=min(h*.908,w*1.062)*(1+(.103*attack+.008*speak)*amplitude);
  const scale=full*(.236+.764*travel)/1254;
  const anchor=567+ratio*52;
  const x=w*.5+scale*(567-anchor+7*sin(t*.86)*amplitude);
  const depth=883*smooth(sat(rise*1.18))-bob+attack*18*amplitude;
  const effect=lift*.95+attack;
  c.save();c.globalAlpha*=opacity*sat(rise*7);
  c.translate(x,plane);c.scale(scale,scale);
  glow(c,7,-275,776,551,'#fcf2ceb3','#b8dbe526');
  if(attack>.01)storm(c,attack,t,reduced);
  // The forward side of the swell occludes him as he rises from the gate.
  c.save();c.beginPath();c.moveTo(-760,-1460);c.lineTo(790,-1460);
  for(let j=0;j<=100;j++){
   const u=790-15.5*j;
   c.lineTo(u,23+8*sin(t*2.2+u*.027)+4*sin(u*.081-t*3.4)+3*cos(u*.21));
  }
  c.closePath();c.clip();
  c.translate(-567,-depth);
  c.drawImage(lord,0,0,1254,1254);
  voice(c,t,speak,attack);
  const shine=.52+attack*.35+.11*sin(t*2.7);
  c.save();c.globalAlpha*=shine;
  glow(c,158,45,79,104,'#fff2a896','#ffba336e');
  glow(c,228,305,87,76,'#ffdf86bd','#ffad493e');
  if(attack>.05)glow(c,550,601,438,451,'#e0ffff53','#77caff12');
  c.restore();
  c.restore();
  water(c,t,effect,reduced);
  c.restore();
 }
 return {prepare,draw};
})();
