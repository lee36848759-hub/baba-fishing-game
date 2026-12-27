// All timings use the fight clock, including the opening and the brief spell
// effects. Painting never draws from the game's random stream.
const NasrCombat=(()=>{
 const failure='침몰 · 자하크의 촉수가 무역선을 심해로 끌어당겼습니다.';
 // Ease into each charge on the fight clock. The cast's base power stays
 // intact, so the second charge and subsequent cycles never compound.
 function rushFactor(f,age){
  const elapsed=Math.max(0,age-(f.rushStartedAt??0));
  const ramp=.2+.8*Math.min(1,elapsed/.5);
  return .60*ramp*(age<f.diveUntil?2:1);
 }
 function attack(f,charge,age,energy,hero,rand=Math.random){
  if(!f.zahhak||f.skillRush===charge)return null;
  f.skillRush=charge;
  f.rushStartedAt=age;
  // Reserve one entire charge for the dive. Crossing both thresholds in
  // one MAX hook cannot fire a second attack on top of the dive.
  if(energy<=50&&f.diveUntil==null){
   f.diveUntil=age+6;
   return 'dive';
  }
  const roll=rand();
  if(roll<.20){f.inkUntil=age+4;return 'ink';}
  if(roll<.35)return 'bind';
  if(roll<.45){f.slamUntil=age+1.4;return 'slam';}
  if(energy<=30&&roll<.53){
   if(RPG.blocksCounter(hero,rand)){f.sinkGuardUntil=age+1.5;return 'guard';}
   return 'sink';
  }
  return null;
 }
 function status(f,age){
  if(age<f.sinkGuardUntil)return '카운터 무효 · 침몰 방어!';
  if(age<f.slamUntil)return '선체 강타 · 최대 체력의 20% 피해';
  if(age<f.inkUntil)return '먹물 분사 '+Math.ceil(f.inkUntil-age)+'초 · 장력을 살피세요';
  if(age<f.coilUntil)return '촉수 속박 '+Math.ceil(f.coilUntil-age)+'초 · 릴 회수 −70% · 장력 +30%';
  if(age<f.diveUntil)return '심해 잠항 '+Math.ceil(f.diveUntil-age)+'초 · 돌진력 2배!';
  return '';
 }

 const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
 function smooth(x){x=clamp(x);return x*x*(3-2*x);}
 function oval(c,x,y,rx,ry,color,a=0){
  c.beginPath();c.ellipse(x,y,rx,ry,a,0,tau);c.fillStyle=color;c.fill();
 }
 // Texture columns store three distinct coils of the same creature, each
 // registered at the thick end. Cache the water bounce and haze per depth.
 const anatomy=[
  [8,314,130,[130,150,174,175,142,113,98,112,151,204,221]],
  [330,280,455,[455,439,476,510,492,434,405,459,502,484,460]],
  [615,337,770,[770,788,831,845,795,722,700,729,767,825,840]]
 ];
 let skin;
 const layers=[];
 function preload(){return skin??=BabaArt.image('rpg/nasr/zahhak-arms.webp');}
 function texture(k,depth){
  const id=k+3*depth;
  if(layers[id])return layers[id];
  const img=preload();
  if(!BabaArt.ready(img))return;
  const [left,width]=anatomy[k];
  const tile=document.createElement('canvas');tile.width=width;tile.height=616;
  const g=tile.getContext('2d');
  g.drawImage(img,left,0,width,616,0,0,width,616);
  g.globalCompositeOperation='source-atop';
  const light=g.createLinearGradient(0,20,0,616);
  light.addColorStop(0,'rgba(255,186,79,.07)');
  light.addColorStop(.42,'rgba(19,30,67,.065)');
  light.addColorStop(.83,'rgba(16,44,76,.19)');
  light.addColorStop(1,'rgba(7,43,69,.56)');
  g.fillStyle=light;g.fillRect(0,0,width,616);
  if(depth){g.fillStyle='rgba(45,82,114,'+(.085*depth)+')';g.fillRect(0,0,width,616);}
  layers[id]=tile;return tile;
 }
 // A travelling bend passes up the arm with a delayed flick at its tip.
 // Integrate fixed-length links in 3D, projected into the water plane.
 // The anchor stays submerged while the rest of the arm flexes independently.
 function coil(c,k,depth,x,y,height,side,t,id,still,reach=1){
  const sprite=texture(k,depth);
  if(!sprite)return x;
  const [left,width,root,spine]=anatomy[k],scale=height/552;
  const beat=t*(3.09+.19*(id%4))+id*2.27;
  const n=22,L=616/n;
  let a=0,b=0,z=0,hit=x;
  c.save();c.translate(x,y+height*(1-reach));c.scale(side*scale,scale);
  for(let j=0;j<n;j++){
   const u=(j+.5)/n;
   const bend=still?0:.31*Math.sin(beat-4.6*u)+.16*Math.sin(1.68*beat-6.6*u)+
    .29*u*u*u*Math.sin(2.05*beat-7*u)+.085*Math.cos(id*4.1);
   const pitch=still?0:.23*Math.cos(beat*.86-u*3+id);
   const da=L*Math.sin(bend)*Math.cos(pitch),db=L*Math.cos(bend)*Math.cos(pitch),dz=L*Math.sin(pitch);
   const zoom=1+z/2200;
   if(b<=552*(1-reach)&&b+db>=552*(1-reach)){
    const v=Math.min(9.99,Math.max(0,(1-reach)*10)),m=Math.floor(v);
    const center=spine[m]+(spine[m+1]-spine[m])*(v-m);
    hit=x+side*scale*(a+(center-root)*zoom);
   }
   if(b+db>=552*(1-reach)-3){
    c.save();c.transform(zoom,0,-da/L,db/L,a,-b);
    // Slight overlap prevents antialiasing cracks at fractional pixel sizes.
    const h=L+(j?1.6:0);
    c.drawImage(sprite,0,(n-j-1)*L,width,h,left-root,-L,width,h);
    c.restore();
   }
   a+=da;b+=db;z+=dz;
  }
  c.restore();
  return hit;
 }
 function wash(c,x,y,size,t,strength,still){
  c.save();c.translate(x,y);c.scale(size,size);
  const g=c.createRadialGradient(0,0,.07,0,0,1.3);
  g.addColorStop(0,'#03172fc9');g.addColorStop(1,'#07355800');
  c.save();c.scale(1,.215);oval(c,0,0,1.3,1.3,g);c.restore();

  // Oblique broken wave crests, with dense froth at the contact line.
  c.lineCap='round';
  for(let j=0;j<4;j++){
   const a=still?.32:(t*.91+j/4)%1;
   c.globalAlpha=.75*(1-a);
   for(let dir=-1;dir<=1;dir+=2){
    c.beginPath();
    for(let i=0;i<=17;i++){
     const u=i/17,dx=dir*(u*(.7+.72*a)+.12);
     const dy=.033+.105*a+.022*Math.sin(21*u+j*9+t*2)+.021*Math.sin(u*31-j);
     c.lineTo(dx,dy-.1*u*u);
    }
    c.strokeStyle=j%2?'#9bdcf4':'#ffe4b5';c.lineWidth=.015+.038*(1-a);c.stroke();
   }
  }
  c.globalAlpha=1;
  for(let i=0;i<28;i++){
   const dx=.9*Math.sin(i*33.4),dy=.015+.046*Math.sin(i*6.9+t*3.6);
   const r=.04+.048*Math.sin(i*8.7+t*1.8)**2;
   oval(c,dx,dy,r*1.92,r*(.4+.22*strength),i%3?'#bce0e8cd':'#fff3d9cc',dy*3);
  }
  for(let i=0;i<34;i++){
   const f=(i*.618+t*(1.23+.07*(i%6)))%1,dir=i%2?1:-1;
   const px=dir*(.39+.27*Math.sin(i*13)+f*(.58+.12*Math.cos(i)));
   const py=.086*Math.cos(i*5)-4*f*(1-f)*(.07+.81*Math.sin(i*45)**6)*strength;
   oval(c,px,py,.015+.032*(1-f),.014+.054*strength*(1-f),i%4?'#e4ffffcc':'#80ccebad',dir*(1-2*f));
  }
  c.restore();
 }
 // Draw below the first-person rod and line. The arms pierce the water
 // one pair at a time and pull back under the waves after the countdown.
 function surface(c,w,h,view,f,age,still){
  const s=Math.min(w,h),horizon=view?.horizon??h*.395,t=still?0:age;
  const intro=age<4.1,dive=age<f.diveUntil;
  if(!intro&&!dive)return;
  const darkness=intro?smooth(age/.55)*smooth((4.1-age)/.95):smooth((f.diveUntil-age)/.6);
  c.save();
  const shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'#0d092a91');shade.addColorStop(.36,'#0e103b83');shade.addColorStop(1,'#000e21b3');
  c.globalAlpha=darkness;c.fillStyle=shade;c.fillRect(0,0,w,h);c.globalAlpha=1;
  if(intro){
   // Six staggered arms offshore, two grabbing the rail. Their stagger,
   // scale and motion are independent of the combat and control timers.
   const slots=[
    [.109,.196,.41,0,1],[.899,.178,.374,2,-1],
    [.284,.138,.267,1,1],[.732,.145,.302,1,-1],
    [.417,.094,.20,2,1],[.60,.104,.239,0,-1]
   ];
   for(let i=5;i>=0;i--){
    const [u,v,ratio,kind,side]=slots[i],depth=i>>1;
    const rise=smooth((age-.25-.19*i)/.76)*smooth((4.05-age-depth*.16)/.85);
    if(rise<=0)continue;
    const x=u*w,y=horizon+h*v+(still?0:s*.011*Math.sin(t*4.3+i*2.4));
    const extent=s*ratio;
    c.save();c.beginPath();c.rect(0,0,w,y);c.clip();
    c.globalAlpha=still?rise:1;
    const base=coil(c,kind,depth,x,y,extent,side,t,i,still,still?1:rise);
    c.restore();
    c.save();c.globalAlpha=smooth(rise*5);
    wash(c,base,y,extent*(.135+.16*rise),still?0:t+i*.17,still?0:.39+.78*(1-rise),still);
    c.restore();
   }
  }else{
   c.globalAlpha=darkness;
   c.translate(w*.5,horizon+h*.16);c.scale(s,s*.34);
   const deep=c.createRadialGradient(0,0,0,0,0,.43);
   deep.addColorStop(0,'#030624');deep.addColorStop(.32,'#000527bf');deep.addColorStop(.7,'#0e98ba5c');deep.addColorStop(1,'#09cbed00');
   oval(c,0,0,.43,.43,deep);
   const inward=t*.29%1;
   for(let i=0;i<54;i++){
    const radius=.035+.39*((i/54+1-inward)%1),start=t*3.8+i*2.4;
    c.beginPath();
    for(let j=0;j<14;j++){
     const a=start+j*.077,r=radius*(1-.02*j)+.005*Math.sin(j*3+i);
     c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    c.strokeStyle=i%3?'#9cdcF266':'#e0fcffbf';c.lineWidth=.003+.018*radius;c.stroke();
   }
  }
  c.restore();
 }
 function grip(c,w,h,y,p,t,still=false){
  const s=Math.min(w,h);
  // Keep the root below the gunwale and the open tips clear of the reel.
  for(const side of [1,-1]){
   const id=side>0?6:7;
   const reach=side>0?.47:.43;
   const x=(side>0?0:w)+side*s*(.023-.32*(1-p));
   const base=Math.max(h+.05*s,y+.16*s)+s*.19*(1-p);
   coil(c,side>0?2:0,0,x,base,s*reach,side,t,id,still);
  }
 }
 function ink(c,w,h,left,still){
  const elapsed=4-left,s=Math.max(w,h),p=still?1:smooth(elapsed/.43);
  c.save();c.globalAlpha=smooth(left/.65)*p;
  c.fillStyle='#07062179';c.fillRect(0,0,w,h);
  for(let i=0;i<26;i++){
   const a=i*2.4,k=.13+.42*((i*7)%26)/26;
   const x=w*(.5+Math.sin(a)*k*p),y=h*(.44+Math.cos(a)*k*p+(still?0:elapsed*.024));
   const r=(.043+.134*Math.sin(i*14)**2)*s;
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,'#09021cb3');g.addColorStop(.53,'#10082097');g.addColorStop(1,'#13072b00');
   oval(c,x,y,r,r,g);
   oval(c,x+r*.56,y+r*.65,r*.055,r*.066,'#03041f8f');
  }
  c.restore();
 }
 function overlay(c,w,h,view,f,age,still){
  const left=Math.max(3.84-age,(f.coilUntil??0)-age,(f.slamUntil??0)-age);
  if(left>0){
   const elapsed=age<f.coilUntil?5-left:age<f.slamUntil?1.4-left:age-1.08;
   const p=smooth(elapsed/.46)*smooth(left/.52);
   if(p>0){
    c.save();c.globalAlpha=still?p:1;
    if(view?.tilt||view?.lift)NasrScene.roll(c,w,h,view);
    grip(c,w,h,view?.railY??h*.83,still?1:p,still?0:age,still);
    c.restore();
   }
  }
  if(age<f.inkUntil)ink(c,w,h,f.inkUntil-age,still);
 }
 function impact(c,w,h,left){
  const k=(left/1.4)**2,zoom=1+k*.095;
  c.translate(w*.5+k*w*.014*Math.cos(left*40),h*.5+k*h*.019*Math.sin(left*51));
  c.scale(zoom,zoom);c.rotate(.017*k*Math.sin(left*27));c.translate(-w*.5,-h*.5);
 }
 function sink(c,w,h,age,still){
  const t=still?0:age,p=still ? .73 : smooth(age/1.32);
  grip(c,w,h,h*(.75+p*.18),1,t,still);
  c.save();
  const water=c.createLinearGradient(0,h*(1-p),0,h);
  water.addColorStop(0,'#1795bcca');water.addColorStop(.34,'#084666c9');water.addColorStop(1,'#021428f5');
  function crest(x,offset){return h*(1-p+offset*.016+.033*Math.sin(10*x+5*t+offset)+.012*Math.sin(42*x-9*t)+.004*Math.sin(90*x+8*t));}
  for(let offset=-1;offset<=1;offset++){
   c.beginPath();c.moveTo(0,h);
   for(let i=0;i<=120;i++)c.lineTo(w*i/120,crest(i/120,offset));
   c.lineTo(w,h);c.lineWidth=offset?1:3;c.strokeStyle=offset?'#83dcea96':'#d2f9ff';c.stroke();
   c.fillStyle=offset?'#0b75a03c':water;c.fill();
  }
  for(let i=0;i<100;i++){
   const x=(i*.4357)%1,bubble=(i*7.67+t*.53)%1,r=1+2*Math.sin(i)**2;
   const y=crest(x,0)+(i%3?bubble*h:h*.006*Math.cos(i*27+t*3));
   oval(c,x*w,y,r*(i%3?1:3),r,i%3?'#c2ecff57':'#d6ffffbf');
  }
  c.restore();
 }
 function shield(c,w,h,left,still){
  const s=Math.min(w,h),p=still?1:smooth((2-left)/.18);
  c.save();c.globalAlpha=p*smooth(left/.55);
  const light=c.createRadialGradient(w*.5,h*.46,0,w*.5,h*.46,h*.60);
  light.addColorStop(0,'#fbcc4b00');light.addColorStop(.55,'#ffac100e');light.addColorStop(1,'#ffcd56b5');
  c.fillStyle=light;c.fillRect(0,0,w,h);
  c.translate(w*.5,h*.41);c.scale(s*.1*p,s*.1*p);
  const glow=c.createRadialGradient(0,0,0,0,0,2);
  glow.addColorStop(0,'#fff3a6');glow.addColorStop(.45,'#ffcf66c8');glow.addColorStop(1,'#ffdf5800');
  oval(c,0,0,2,2,glow);
  c.rotate(still?0:left*.3);
  for(let i=0;i<8;i++){
   c.rotate(tau/8);
   c.lineWidth=.049;c.strokeStyle='#ffeda6';c.fillStyle='#096554';
   c.beginPath();c.moveTo(.42,0);c.lineTo(.76,.2);c.lineTo(1.08,0);c.lineTo(.76,-.2);c.closePath();c.fill();c.stroke();
   oval(c,1.29,0,.044,.044,'#fff6c4');
  }
  oval(c,0,0,.45,.45,'#ffe082');oval(c,0,0,.37,.37,'#06493f');oval(c,.045,.06,.29,.29,'#0db288');
  oval(c,-.10,-.13,.135,.085,'#d0ffea',-.48);c.restore();
 }
 return {preload,failure,attack,rushFactor,status,surface,overlay,impact,sink,shield};
})();
