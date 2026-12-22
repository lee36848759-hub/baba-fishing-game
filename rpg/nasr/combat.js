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
   const guard=RPG.crystalStats(hero).reflectGuard;
   if(guard>0&&rand()<guard){f.sinkGuardUntil=age+1.5;return 'guard';}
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
 // Three different silhouettes rise offshore. The fourth is a close arm
 // folding over the gunwale. Each row after the anchor is a cubic segment.
 const curves=[
  [[0,52],[-4,-80,-93,-140,-61,-272],[-36,-375,65,-411,85,-343],[105,-276,25,-259,43,-325]],
  [[0,52],[-4,-75,84,-121,50,-246],[23,-344,-72,-295,-69,-388],[-68,-435,-5,-471,11,-422]],
  [[0,52],[16,-66,-67,-143,-52,-248],[-43,-307,27,-302,42,-345],[58,-391,0,-436,-49,-410]],
  [[-106,155],[4,49,0,-201,136,-214],[259,-226,226,10,148,51],[78,88,61,3,111,-15]]
 ];
 const arms=[],armScales=[.00109,.00098,.00084,.00094,.00076,.00068];
 function paintArm(kind){
  const canvas=document.createElement('canvas'),near=kind===3,curve=curves[kind];
  canvas.width=near?450:380;canvas.height=near?490:602;
  const c=canvas.getContext('2d'),points=[];
  c.translate(near?155:190,near?292:500);
  for(let i=0;i<=150;i++){
   const part=Math.min(2,Math.floor(i/50)),t=i/50-part,u=1-t,k=i/150;
   const [ax,ay]=curve[part].slice(-2),[bx,by,cx,cy,dx,dy]=curve[part+1];
   const x=ax*u**3+3*bx*u*u*t+3*cx*u*t*t+dx*t**3;
   const y=ay*u**3+3*by*u*u*t+3*cy*u*t*t+dy*t**3;
   const angle=Math.atan2((by-ay)*u*u+2*(cy-by)*u*t+(dy-cy)*t*t,
    (bx-ax)*u*u+2*(cx-bx)*u*t+(dx-cx)*t*t);
   const r=(near?77:51)*(1-k)**.89*(1+.044*Math.sin(k*29)) + 1.8;
   points.push({x,y,r,nx:-Math.sin(angle),ny:Math.cos(angle),angle,k});
  }
  // Follow the changing normal with strips of shaded skin. Each arm is
  // painted once at its own resolution, including the double row of cups.
  function band(left,right,color){
   c.beginPath();
   for(const p of points)c.lineTo(p.x+p.nx*p.r*left,p.y+p.ny*p.r*left);
   for(let i=points.length-1;i>=0;i--){
    const p=points[i];c.lineTo(p.x+p.nx*p.r*right,p.y+p.ny*p.r*right);
   }
   c.closePath();c.fillStyle=color;c.fill();
  }
  for(let i=6;i<143;i+=4){
   const p=points[i],r=p.r*(.215+.078*Math.sin(i*34));
   c.save();c.translate(p.x-p.nx*p.r*.97,p.y-p.ny*p.r*.97);c.rotate(p.angle);
   c.beginPath();c.moveTo(-.82*r,.4*r);c.quadraticCurveTo(0,-r*.3,r*1.14,-r);
   c.lineTo(.42*r,.41*r);c.fillStyle='#601a31';c.fill();
   c.strokeStyle='#ffa55e';c.lineWidth=.76;c.stroke();c.restore();
  }
  const stops=[[34,12,30],[55,21,47],[142,10,28],[226,53,35],[172,21,34],[138,15,36],
    [84,12,37],[58,8,22],[124,36,46],[178,68,62],[111,31,42],[29,16,35]];
  band(-1.04,1.04,'#190c1f');
  for(let i=0;i<stops.length-1;i++){
   const a=stops[i],b=stops[i+1];
   for(let j=0;j<6;j++){
    const x=(i+j/6)*2/(stops.length-1)-1;
    const rgb=a.map((v,ch)=>Math.floor(v+(b[ch]-v)*j/6));
    band(x,1,'rgb('+rgb.join(',')+')');
   }
  }
  band(-1,-.981,'#ff9662');band(-.94,-.895,'#de4849a4');
  for(let i=0;i<2040;i++){
   const p=points[(i*37)%150],s=Math.sin(i*832.5)*.94,l=p.r*(.004+.039*Math.sin(i*7)**4);
   oval(c,p.x+p.nx*p.r*s,p.y+p.ny*p.r*s,l*(1.5+2*s*s),l,
    i%5===0?'#ffce986b':i%3?'#480e2273':'#fe8f744d',p.angle+.13*Math.sin(i));
  }
  for(let i=2;i<145;i++){
   const p=points[i],v=-.49+.057*Math.sin(p.k*21);
   if(Math.sin(i*.41)>.18)oval(c,p.x+p.nx*p.r*v,p.y+p.ny*p.r*v,p.r*.11,p.r*.024,'#ffdab391',p.angle);
  }
  let last=points[0],n=0;
  for(const p of points){
   if(Math.hypot(p.x-last.x,p.y-last.y)<p.r*.59)continue;
   last=p;
   const twist=.21*Math.sin(p.k*9+kind);
   for(const offset of [.21,.68]){
    const s=offset+twist,r=p.r*(.235+.014*Math.sin(n++*7)),height=r*Math.sqrt(1-s*s);
    c.save();c.translate(p.x+p.nx*p.r*s,p.y+p.ny*p.r*s);c.rotate(p.angle);
    c.scale(r,height);
    oval(c,-.22,.16,1.25,1.23,'#24061fcd');
    const rim=c.createLinearGradient(0,-1,0,1);
    rim.addColorStop(0,'#fff1be');rim.addColorStop(.28,'#ffbf96');rim.addColorStop(.91,'#cd6855');rim.addColorStop(1,'#803133');
    oval(c,0,0,1.04,1.04,'#9a4643');oval(c,.04,-.07,.98,.98,rim);
    const cup=c.createRadialGradient(-.12,-.04,.035,0,0,.62);
    cup.addColorStop(0,'#441325');cup.addColorStop(.6,'#9a3638');cup.addColorStop(1,'#ea8764');
    oval(c,0,-.08,.62,.64,'#6e2230');oval(c,-.01,.04,.61,.6,cup);
    oval(c,.35,-.73,.29,.098,'#fff4c7',-.38);
    c.restore();
   }
  }
  // Wet red highlights give way to the cooler shadow beneath the foam.
  const shade=c.createLinearGradient(0,near?-230:-405,0,near?94:22);
  shade.addColorStop(0,'#12083010');shade.addColorStop(.54,'#110b2712');shade.addColorStop(1,'#1b072486');
  c.globalCompositeOperation='source-atop';c.fillStyle=shade;c.fillRect(-190,-500,485,730);
  return canvas;
 }
 function arm(c,kind,x,y,scale,flip,angle){
  const sprite=arms[kind]??=paintArm(kind);
  c.save();c.translate(x,y);c.scale(scale*flip,scale);c.rotate(angle);
  c.drawImage(sprite,kind===3?-155:-190,kind===3?-292:-500);
  c.restore();
 }
 function foam(c,x,y,size,t,strength){
  c.save();c.translate(x,y);c.scale(size,size);
  oval(c,0,0,1.05,.145,'#06283fa8');
  for(let i=0;i<30;i++){
   const k=i*2.4+t*1.9,dx=Math.cos(k),dy=Math.sin(k)*.13;
   const r=.075+.05*Math.sin(k*4+i);
   oval(c,dx*.86,dy,r*1.85,r*.45,i%3?'#c4f9ffbf':'#7ccde7aa',dy);
   if(!strength)continue;
   const f=(i*.472+t*1.32)%1,v=(i%2===0?-1:1)*(.40+.85*f);
   const py=-4*f*(1-f)*(.24+i%9*.13)*strength;
   oval(c,v,py,.011+.018*(1-f),.015+.098*strength*(1-f),'#f2ffffdc',v*(1-f*2));
   if(f<.52)oval(c,v*.88,py*.69,.024,.066,'#9edcf699',v);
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
   for(let i=5;i>=0;i--){
    const kind=Math.floor(i/2),flip=i%2?-1:1;
    const k=age-(.25+.19*i),rise=smooth(k/.76)*smooth((4.05-age-kind*.16)/.85);
    if(rise<=0)continue;
    const x=w*(.5-flip*(.403-.158*kind)),y=horizon+h*(.195-.04*kind)+s*.014*Math.sin(t*5+i);
    const scale=s*armScales[i];
    c.save();c.beginPath();c.rect(0,0,w,y);c.clip();
    const height=still?1:rise;c.globalAlpha=(still?rise:1)*(1-.085*kind);
    arm(c,kind,x,y+(1-height)*scale*462,scale,flip,.052*Math.sin(t*2.8+i*2));
    c.restore();
    foam(c,x,y,s*(.094-kind*.014),t,still?0:1-rise*.44);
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
 function grip(c,w,h,y,p,t){
  const s=Math.min(w,h),scale=Math.min(w*.00113,h*.00117);
  for(const flip of [1,-1]){
   const x=(flip>0?0:w)-flip*(1-p)*s*.32;
   arm(c,3,x,y+(1-p)*s*.12,scale*(flip===1?1:.92),flip,.07*Math.cos(t*3+flip)+.07*flip);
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
    grip(c,w,h,view?.railY??h*.83,still?1:p,still?0:age);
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
  grip(c,w,h,h*(.75+p*.18),1,t);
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
 return {failure,attack,rushFactor,status,surface,overlay,impact,sink,shield};
})();
