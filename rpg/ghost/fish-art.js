// Ghost Island field guide. Each living specimen and its skeleton share the
// same spine, head profile, fins, ray origins, proportions and landing pose.
const GhostFishArt=(()=>{
 const held=new Map();
 const byName=new Map();
 for(const fish of ghostSpecies){
  byName.set(fish.name,{...fish,ghost:false});
  byName.set(fish.ghostName,{...fish,ghost:true});
 }
 const captain='해적선장';
 // Back, flank, ornaments, reflected sky. Four distinct schools per family.
 const swatches=[
  ['243868 158ac5 fbd866 a3eff3','5c1632 e84f4a ffd36f ffbb7e','17273f 7c96a0 feb860 e1f6f0','83501a e2a32d fff394 f8f5bc'],
  ['0d1b56 107ecd fbc841 94fdfd','203e37 399293 ffd044 c6f3b5','251c4f 4549a8 ff825c 77cbe9','153963 4ba8b4 b2f3d8 e6fcff'],
  ['211652 3565b8 7dedff 90c4ff','1d2548 356596 ff5a2e ffb15c','302042 6c4e66 f69b45 f8d499','183257 248ea5 f6f3ef b6ffff'],
  ['251539 8a3fb4 ff85c3 b497ff','092d43 137d83 72ffe8 9defc9','4a2621 b44d28 ffd648 f5ad59','381026 892046 ff503b e7566d'],
  ['5d1026 d63c38 fff3bb ff9851','231c54 6e54a2 f6cbfa 76f3ff','80224b e65567 ffd16c fff193','2f1b51 6263a2 f89536 e9b277'],
  ['073443 078e85 bbe563 78ead5','13173c 343477 6adaff 929afe','241553 5b43ad fa78be 58f2ed','66143b d4443a ffd66b f3a643'],
  ['173c57 70a8b8 f04836 d8f9ff','331743 7e539e ff665f d7bcf9','122459 317ec0 40f2ec aeebff','6a1650 c1417c ffce65 ffd0b4'],
  ['532932 bb6532 f3d663 ffd896','162842 34517b d69654 6dcbd1','4f2436 a34432 ffa54e ffc586','172439 245e6a efbf59 b5e8cf'],
  ['291a3c 833552 e9944c eca187','171330 2d3550 71d69a a3c2a0','21435d 4b9092 ffcb73 e2f6bf','382032 8c4932 e09f49 fcd889'],
  ['192137 456e92 a6d9f5 ddf9ff','152c4f 719ba9 e7d795 e5fff0','101d43 1e4563 46fbd4 66cbe1','161524 302b46 cd354c b1b8d3']
 ];
 const wraith=['7df5f2','96ffcd','82cdfc','aabcff','ecacff','87f8db','80ddff','a2f3df','9bddff','73eafa'];
 // Tail insertion, nose, half-depth, tail spread, jaw position, spine curl.
 const dimensions=[
  [174,770,109,91,.706,9],[158,770,74,127,.750,14],
  [135,622,50,109,.752,17],[152,765,108,72,.594,20],
  [146,760,87,84,.670,18],[149,766,68,92,.728,13],
  [98,767,39,53,.819,47],[162,764,83,89,.703,17],
  [139,763,89,91,.646,25],[178,765,70,124,.658,16]
 ];
 const fixed=n=>Math.round(n*10)/10;
 const pt=([x,y])=>fixed(x)+','+fixed(y);
 const lerp=(a,b,t)=>a+(b-a)*t;
 const between=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
 const offset=(a,x,y)=>[a[0]+x,a[1]+y];
 const steps=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1),i));
 function smooth(points){
  if(points.length<3)return 'M'+points.map(pt).join(' L');
  let d='M'+pt(points[0]);
  for(let i=0;i<points.length-1;i++){
   const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d2=points[Math.min(points.length-1,i+2)];
   d+=' C'+pt(offset(b,(c[0]-a[0])/6,(c[1]-a[1])/6))+' '+pt(offset(c,(b[0]-d2[0])/6,(b[1]-d2[1])/6))+' '+pt(c);
  }
  return d;
 }
 function anatomy(f){
  const F=f.family,P=f.pattern;
  const [tx,nose,depth,spread,face,curl]=dimensions[F];
  const h=depth*[1,.88,1.08,.95][P],tail=spread*[.93,1.14,.89,1.05][P];
  const x=t=>lerp(tx,nose,t);
  const y=t=>214+curl*([1,-1,.66,-.68][P])*Math.sin(t*Math.PI*(F===6?2.38:1.24)+P*.55)*(1-.4*t)
    +((F===2||F===3)?12:0)-(F===4?8:0);
  const width=(t,s)=>{
   const tailStock=F===6?.18:F===3?.157:.125;
   const lead=F===3?2.35:F===6?.66:F===9?.86:1.23;
   const fall=F===3?.34:F===6?.36:F===9?.74:F===8?.47:.61;
   const peak=lead/(lead+fall);
   const v=Math.pow(t/peak,lead)*Math.pow((1-t)/(1-peak),fall);
   return h*(tailStock*(1-t)+v)*(s<0?1+(F===0?.12:F===4?.04:0):.85+(F===3?.21:F===6?.12:0));
  };
  const at=(t,v=0)=>[x(t),y(t)+width(t,v)*v];
  const tooth=[3,8,9].includes(F);
  const mouth=at(1),lip=[nose-4,mouth[1]+[7,3,1,-4,7,5,4,6,4,12][F]];
  const eye=at(F===9?.841:F===3?.839:F===6?.932:.887,-.32),r=(F===9?10:F===6?11:F===2?10:F===3?23:17)*[1,.95,1.08,1][P];
  return {F,P,tx,nose,h,tail,face,x,y,at,tooth,mouth,lip,eye,r};
 }
 function pose(name){
  if(name===captain)return [.5,.095,0,1.04];
  const f=byName.get(name);if(!f)return;
  const {lip,tx}=anatomy(f);
  return [lip[0]/800,lip[1]/430,270,(lip[0]-Math.max(14,tx-144))/800];
 }
 function paint(f){
  const {F,P,tx,nose,h,tail,face,x,y,at,tooth,mouth,lip,eye,r}=anatomy(f);
  const ghost=f.ghost;
  const [back,side,accent,ice]=swatches[F][P].split(' ').map(c=>'#'+c);
  const halo=P===0?'#'+wraith[F]:['','#c9a1ff','#8cffc4','#ffb59b'][P],rim=ghost?halo:ice;
  const soul=['#7efbff','#dcadff','#a2ff86','#ff734a'][P];
  const ink=ghost?'#11495c':'#131f37';
  const ref=id=>'url(#'+id+')';
  const grad=(id,cols,extra='x1="0" y1="0" x2="0" y2="1"')=>'<linearGradient id="'+id+'" '+extra+'>'+
   cols.map(([stop,color,a=1])=>'<stop offset="'+stop+'" stop-color="'+color+'" stop-opacity="'+a+'"/>').join('')+'</linearGradient>';
  const path=(d,fill='none',stroke='none',sw=1,op=1,extra='')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" opacity="'+op+'" '+extra+'/>';
  const circle=(pos,radius,fill,stroke='none',sw=1,op=1)=>'<circle cx="'+fixed(pos[0])+'" cy="'+fixed(pos[1])+'" r="'+fixed(radius)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" opacity="'+op+'"/>';
  const line=(a,b)=>'M'+pt(a)+'L'+pt(b);
  const arc=(a,b,c)=>'M'+pt(a)+'Q'+pt(b)+' '+pt(c);
  const joint=(a,b,c,d)=>'M'+pt(a)+'C'+pt(b)+' '+pt(c)+' '+pt(d);
  const segment=(a,b,c)=>arc(a,b,c)+'Z';
  const group=(inside,attrib)=>'<g '+attrib+'>'+inside+'</g>';
  const rimline=(d,sw,lit=1)=>path(d,'none',ink,sw+2,.95)+path(d,'none',halo,sw,.82)+path(d,'none','#ecffff',Math.max(1,sw*.45),lit);
  const glint=(a,size,opacity=1)=>path('M'+pt(offset(a,0,-size))+'q.9 '+size+' '+size+' '+size+'q-'+(size-.9)+' 0 -'+size+' '+size+'q-.9 -'+size+' -'+size+' -'+size+'q'+(size-.9)+' 0 '+size+' -'+size+'Z','#fff','none',0,opacity);
  const poly=ps=>'M'+ps.map(pt).join('L')+'Z';
  const surface=(a,b,v,n=17)=>steps(n,t=>at(lerp(a,b,t),v));
  const hull=smooth([...surface(0,1,-1,28),...surface(.998,0,1,28)])+'Z';
  let defs=grad('skin',[[0,back],[.18,side],[.47,side],[.70,ice],[.85,'#fff8e2'],[1,side]])+
   grad('fin',[[0,back],[.52,accent],[.85,accent],[1,'#ffefd2']],'x1="1" y1=".35" x2=".1" y2=".6"')+
   grad('sheen',[[0,'#fff',.7],[.12,'#fff',.1],[.52,'#fff',0],[.6,back,.29],[.82,'#fff',0],[1,back,.52]])+
   grad('bone',[[0,'#ffffff'],[.39,'#d6fffc'],[.67,halo],[1,'#24536e']])+
   '<radialGradient id="aura"><stop stop-color="#fff"/><stop offset=".16" stop-color="'+rim+'"/><stop offset=".5" stop-color="'+rim+'" stop-opacity=".55"/><stop offset="1" stop-color="'+rim+'" stop-opacity="0"/></radialGradient>'+
   '<clipPath id="hull">'+path(hull,'#fff')+'</clipPath>'+
   '<pattern id="scales" width="21" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-4)">'+
    '<path d="M0 0 Q8 4 0 8 M10 8Q18 12 10 16" fill="none" stroke="#10152d" stroke-width="1.8" opacity=".34"/>'+
    '<path d="M2 1Q5 4 2 6 M12 9Q15 12 12 14" fill="none" stroke="#efffff" stroke-width="1.5" opacity=".65"/></pattern>';
  // Each fin is laid over a shared set of curved rays. Only the rays survive.
  function fan(rays,scallop=0,pigment=ref('fin'),features=0){
   const edges=[],shadow=[],lit=[],web=[],spots=[];
   const seam=(a,b)=>'Q'+pt(a[1])+' '+pt(b);
   let d='M'+pt(rays[0][0])+seam(rays[0],rays[0][2]);
   rays.forEach((ray,i)=>{
    const [base,mid,tip]=ray;
    if(i){
     const prev=rays[i-1][2],m=between(prev,tip,.5);
     d+='Q'+pt(between(m,base,scallop))+' '+pt(tip);
     const half=ray.map((p,k)=>between(p,rays[i-1][k],.5));
     web.push(arc(half[0],half[1],between(half[2],half[0],scallop*.5)));
    }
    const l=arc(base,mid,tip);
    if(i%2===0||!ghost)edges.push(l);
    else shadow.push(l);
    if((features===2&&i%3===1)||(features===1&&i%2===0)){
     const m=between(between(base,mid,.71),between(mid,tip,.71),.71);
     if(ghost)spots.push(circle(m,2,'#efffff'));
     else spots.push(circle(m,features===2?6:4.5,back,ice,1.5,.95)+circle(m,2.1,accent));
    }
    if(!ghost)lit.push(arc(between(base,mid,.6),between(mid,tip,.34),tip));
   });
   const last=rays.at(-1);
   d+=seam(last,last[0])+rays.slice().reverse().map(ray=>'L'+pt(ray[0])).join('')+'Z';
   if(ghost)return rimline(edges.join(''),3.5,.96)+rimline(shadow.join(''),2.1,.7)+spots.join('');
   return path(d,pigment,ink,3.8)+path(web.join(''),'none',back,2.3,.32)+path(edges.join(''),'none',ink,2.9,.74)+
    path(lit.join(''),'none',ice,1.6,.86)+spots.join('');
  }
  function ray(root,tip,dx=0,dy=0){return[root,offset(between(root,tip,.5),dx,dy),tip]}
  function sail(start,end,sign,height,lean,count,kind){
   const rays=steps(count,(u,i)=>{
    const t=lerp(start,end,u),root=at(t,sign*.93);
    const crest=kind==='frill'?.55+.45*Math.sin(u*Math.PI):
     kind==='fin'?.23+.77*Math.pow(u,.85):
     kind==='spine'?.34+.65*u+.22*Math.sin(i*1.15):
     kind==='sail'?.18+.82*Math.pow(Math.sin(u*Math.PI*.77),.62):.45+.55*u;
    const tEdge=at(t,sign);
    if(ghost){
     root[0]-=t*tail*.48;
     root[1]=lerp(y(t),root[1],.82);
    }
    const tip=offset(tEdge,-lean*(1.18-u*.52),sign*height*crest);
    tip[1]=Math.max(17,Math.min(413,tip[1]));
    return ray(root,tip,Math.min(lean*.24,14),sign*height*.12);
   });
   const joint=ghost?rimline(smooth(rays.map(s=>s[0])),3.2):'';
   return joint+fan(rays,kind==='spine'?.64:kind==='frill'?.18:.055,ref('fin'),kind==='sail'?2:kind==='spine'?1:0);
  }
  function caudal(){
   const fork=[.57,.81,.79,.08,.2,.66,.44,.15,.17,.78][F];
   const origin=at(.015);
   const W=tx-[29,16,33,21][P],z=F===9?1.3:1;
   const rays=steps(17,u=>{
    const v=2*u-1;
    const rad=v<0?z:1/z;
    const forkShape=Math.max(.08,fork-.10-.072*P);
    const d=W*(1-forkShape+forkShape*Math.pow(Math.abs(v),1.68+P*.08))*(1-.05*Math.cos(u*4*Math.PI));
    const span=F===7?.82+.24*Math.cos(u*4*Math.PI):1;
    const tip=[Math.max(15,tx-d*span),origin[1]+v*tail*rad-12*Math.cos(P*1.2)];
    return ray(at(.02,.81*v),tip,-W*.19,v*tail*.05);
   });
   const socket=ghost?rimline(line(offset(origin,-17,0),at(.044)),6):
    path(poly([offset(origin,-24,-3),offset(origin,-24,3),at(.052,.85),at(.052,-.85)]),side,back,2);
   return fan(rays,[3,4,8].includes(F)?.18:.066,ref('fin'),[0,3,4,5,7].includes(F)?2:0)+socket;
  }
  function fins(){
   let out=caudal();
   const upper=[
    [[.24,.76,58,44,14,'spine']],
    [[.28,.42,29,39,6,'fin'],[.47,.69,67,44,8,'fin']],
    [[.15,.78,122,49,18,'sail']],
    [[.21,.57,45,39,10,'frill']],
    [[.17,.73,86,57,12,'spine']],
    [[.22,.57,38,51,10,'fin']],
    [[.06,.88,35,32,24,'frill'],[.80,.897,87,48,6,'spine']],
    [[.22,.40,38,33,8,'fin'],[.48,.72,54,46,9,'frill']],
    [[.15,.68,48,38,19,'spine']],
    [[.20,.32,31,18,5,'fin'],[.43,.595,96,31,7,'fin']]
   ][F];
   for(const [a,b,H,L,n,k] of upper){
    const tipShape=(P===3&&k==='spine')?'frill':k;
    const lift=F===2?[1,.82,.52,1.08][P]:[.85,1.07,.8,.93][P];
    out+=sail(a,b,-1,H*lift,L*[1.1,.7,1.21,1][P],n+P-1,tipShape);
   }
   if([1,2].includes(F)){
    const finlets=[];
    for(let i=0;i<5;i++)for(const side of [-1,1]){
     const t=.05+i*.035;
     const bend=offset(at(t,side),-8,side*13);
     if(ghost)finlets.push(line(at(t,side*.83),bend));
     else finlets.push(poly([at(t-.015,side*.94),bend,at(t+.019,side*.94)]));
    }
    out+=ghost?rimline(finlets.join(''),3):path(finlets.join(''),accent,ink,1.9);
   }
   if(F!==6)out+=sail(.19,.395,1,F===4?54:35,38,7,F===4?'spine':'fin');
   if(F!==2&&F!==5)out+=sail(F===6?.72:.463,F===6?.813:.573,1,F===6?78:51,49,6,'fin');
   return out;
  }
  const gillTop=at(face+.055,-.91),jaw=at(face+.035,.68);
  const cheek=arc(gillTop,at(face-.10,-.096),jaw);
  function sideFin(){
   if(ghost&&![4,5,6,9].includes(F))return '';
   const base=at(face-.017,.118);
   const big=F===5||F===4;
   const long=[120,143,185,95,151,226,106,94,92,157][F]*[1,.9,1.07,.96][P];
   const rays=steps(big?14:7,u=>{
    const a=offset(base,(u-.5)*15,u*11);
    const sweep=big?-.36+u*1.46:.05+u*.63;
    const length=long*(big?.76+.24*Math.sin(u*Math.PI):1-u*.49);
    const tip=offset(a,-Math.cos(sweep)*length,Math.sin(sweep)*length);
    return ray(a,tip,-17,16);
   });
   return fan(rays,F===4?.38:.09,big?ref('fin'):ref('skin'),big?2:0);
  }
  function decorations(){
   const bands=[],dots=[],etch=[],spots=[];
   for(let i=0;i<11;i++){
    const t=.11+i*(face-.133)/10,k=(i+P*2)%4;
    const end=P===1&&F===0?.81:.1+k*.16;
    bands.push(joint(at(t,-1.34),at(t-.087,-.54),at(t+.031,-.16),at(t-.035,end))+
     'Q'+pt(at(t-.034,-.04))+' '+pt(at(t+.031,-1.2))+'Z');
    etch.push(arc(at(t-.052,-.67),at(t+.01,-.45),at(t-.047,-.27)));
   }
   for(let i=0;i<22;i++){
    const t=.14+i*(face-.14)/22;
    const v=.43*Math.cos(i*.83)-.26;
    const p=at(t,v);
    const rad=(3+(i*7+P*17)%9)*(.45+.59*t/face);
    dots.push(circle(p,rad,back,ice,1.25)+circle(p,rad*.4,accent));
    spots.push(circle(at(t,((i*7)%11)/7-.84),rad*.6,ice,'none',0,.95));
   }
   const marker=[0,1,2,3,2,3,1,0,3,0][F]+P;
   const motif=marker%4;
   let out=path(hull,ref('scales'),'none',0,.75);
   if(motif===0||F===4||F===9&&P===1){
    out+=path(bands.join(''),F===4?accent:back,'none',1,F===4?.96:.74);
    out+=spots.join('');
   }else if(motif===1){
    out+=path(etch.join(''),'none',back,6,.8);
    out+=path(smooth(surface(.01,.96,.08)),'none',accent,9,.95);
    out+=path(smooth(surface(.02,.72,.35)),'none',back,4,.71);
   }else if(motif===2){
    out+=dots.join('')+path(smooth(surface(.07,.90,-.80)),'none',accent,6,.92);
    out+=path(smooth(surface(.05,.87,.51)),'none',back,3,.46);
   }else{
    out+=path(smooth(surface(.01,.95,-.15)),'none',accent,6,.9)+
     path(smooth(surface(.03,.95,-.4)),'none',ice,4,.86);
    out+=path(smooth(surface(.03,.92,.22)),'none',back,7,.68)+spots.join('');
   }
   if(F===7)for(let i=0;i<10;i++){
    const p=at(.085+i*.065,-.53);
    out+=path(poly([offset(p,-20,-5),offset(p,6,-24),offset(p,13,-1),offset(p,-3,13)]),ref('fin'),back,2.4)+
     path(arc(offset(p,-16,-6),p,offset(p,4,-18)),'none','#fffad9',2.4);
   }
   if(F===9)out+=path(smooth(surface(.03,.92,.31))+' L773 395 L70 399 Z','#f8fbeb','none',0,.76);
   const high=smooth(surface(.09,.89,-.66));
   out+=path(high,'none',ice,12,.32)+path(high,'none','#fff',2.6,.86);
   out+=path(smooth(surface(.065,.7,.66)),'none','#fff9e5',4,.78);
   return out;
  }
  function skin(){
   const plate=cheek+' L'+pt(offset(jaw,0,80))+'L811,391 L811 42 L'+pt(offset(gillTop,0,-49))+'Z';
   let shine=decorations();
   shine+=path(plate,ref('skin'),'none',0,.84);
   const seam=arc(offset(gillTop,10,15),at(face+.017,.06),offset(jaw,5,-11));
   shine+=path(seam,'none',back,5,.63);
   const cheekSpot=at(face+.092,.18);
   if(F!==6&&F!==9){
    const p=offset(cheekSpot,1,3);
    shine+=path(segment(offset(p,-21,-8),offset(p,-6,19),offset(p,29,-1)),back,'none',0,.38);
    shine+=path(arc(offset(p,-18,-5),offset(p,-9,5),offset(p,20,0)),'none',ice,3.4,.88);
    for(let i=0;i<5;i++){
     const root=at(face+.07+i*.016,-.31+.13*Math.cos(i*2));
     shine+=circle(root,i%2?1.7:2.6,accent,'none',0,.9);
    }
   }
   const nostril=between(eye,mouth,.73);
   shine+=path(segment(offset(nostril,-7,-1),offset(nostril,0,-6),offset(nostril,5,2)),ink,back,1.2);
   shine+=path(arc(offset(nostril,-8,-3),offset(nostril,-3,-6),offset(nostril,4,-2)),'none',ice,1.6,.87);
   if(P===2||P===0)shine+=path(arc(offset(eye,-r*1.7,r),offset(eye,3,r*1.87),offset(eye,26,12)),'none',accent,5,.8);
   shine+=path(arc(offset(gillTop,7,1),at(face-.07,-.13),offset(jaw,26,-6)),'none',ice,11,.92);
   shine+=path(cheek,'none',back,8)+path(cheek,'none',accent,2.7);
   if(F===9){
    for(let i=0;i<5;i++){
     const t=face+.003+i*.018;
     shine+=path(segment(at(t,-.42),at(t-.022,.12),at(t+.003,.51)),back,ink,1.5);
    }
   }
   shine+=path(arc(at(face+.07,-.52),offset(eye,-23,20),offset(eye,14,23)),'none',back,3,.48);
   shine+=path(arc(at(.78,.35),at(.78,.55),at(.84,.37)),'none',ice,4,.65);
   shine+=path(hull,ref('sheen'))+path(smooth(surface(.03,.994,-.966)),'none',ice,3.8,.78);
   let out=path(hull,ref('skin'),ink,6)+group(shine,'clip-path="url(#hull)"')+path(hull,'none',ink,3);
   for(let i=0;i<7;i++){
    const t=.24+.068*i;
    out+=glint(at(t,-.5+.25*Math.cos(i*2+P)),i%3===0?6:3,.86);
   }
   return out;
  }
  // Vertebral centra, paired neural spines and ribs follow the same width
  // function that defines the original fish, through its tail and skull.
  function skeleton(){
   const high=[],low=[],centres=[],shines=[],skeleton=[];
   const count=(F===6?26:F===2?15:F===3?12:18)+P-1;
   let out='';
   for(let i=0;i<count;i++){
    const t=i*face/count,a=at(t),b=at(t+face/count*.99);
    const size=3+5*t/face;
    const anterior=at(t,-.96),posterior=at(t,.95);
    const sweep=t*tail*.58+9;
    const ribRoot=offset(a,3,0);
    const rib=offset(posterior,-sweep*.85,-2);
    const spike=offset(anterior,-sweep*.55,0);
    high.push(arc(ribRoot,offset(between(a,spike,.65),8,0),spike));
    low.push(arc(ribRoot,offset(between(a,rib,.66),12,13),rib));
    if(F===7&&i%2===0)shines.push(circle(spike,4.5,'#fcfff0',ink,1));
    if(P===1&&i%2===0&&i>1){
     const p=between(ribRoot,spike,.68);
     shines.push(circle(p,8,soul,ink,1.8)+circle(p,3.2,'#fff'));
    }
    if(P===2&&i%2===1&&i>0){
     const q=offset(ribRoot,-2,-8);
     shines.push(path(poly([offset(q,-15,0),offset(q,1,-9),offset(q,11,1),offset(q,-1,9)]),soul,ink,1.8)+circle(q,2.5,'#fff'));
    }
    if(P===3&&i%3===0&&i>2){
     shines.push(circle(rib,11,ref('aura'))+circle(rib,5.5,soul,'#ffd9a1',1.5));
    }
    if(i%3===2)shines.push(circle(rib,2.6,halo));
    const outline=poly([offset(a,0,-size),offset(between(a,b,.5),0,-size*.55),offset(b,-2,-size),
     offset(b,-1,size),offset(between(a,b,.52),0,size*.66),offset(a,0,size)]);
    centres.push(path(outline,ref('bone'),ink,1.8)+circle(a,size*.72,'#e3ffff',ink,1.55));
    if(i%2===0)skeleton.push(arc(a,at(t,-.52),offset(anterior,-7,4)));
   }
   out+=rimline(high.join(''),F===6?3.7:4.9)+rimline(low.join(''),F===6?4:5.8)+path(skeleton.join(''),'none',halo,2.2,.79);
   out+=rimline(smooth(surface(.003,face+.015,0)),7.6)+centres.join('')+shines.join('');
   return out;
  }
  function skull(){
   const crown=smooth(surface(face+.03,1,-.92,12));
   const rear=at(face,-.13),temple=at(face+.076,-.52);
   const chin=at(face+.065,.66);
   const muzzle=offset(lip,-15,2);
   const skull=crown+'L'+pt(muzzle)+'Q'+pt(offset(eye,0,41))+' '+pt(chin)+
    'Q'+pt(offset(rear,-26,13))+' '+pt(offset(rear,-21,-4))+'L'+pt(temple)+'Z';
   let out=path(skull,ref('bone'),ink,4);
   const bone=joint(offset(rear,-12,0),offset(chin,-27,-16),offset(chin,-24,9),offset(chin,0,6));
   out+=rimline(bone,9);
   out+=path(crown,'none','#f8ffff',3.5);
   if(P===1){
    for(let i=0;i<3;i++){
     const crownBase=at(.748+i*.04,-.82);
     const tip=offset(crownBase,-16+i*4,-33+i*3);
     out+=path(segment(crownBase,offset(tip,4,28),tip),soul,halo,3.4)+circle(tip,5,soul,'#faf6ff',2.5);
    }
   }
   if(P===2){
    const forehead=at(.884,-.64);
    out+=path(poly([forehead,offset(forehead,12,6),offset(forehead,14,-35),offset(forehead,-9,-6)]),ref('bone'),ink,2.8);
   }
   if(P===3){
    const peak=at(.86,-.64);
    out+=rimline(joint(peak,offset(peak,-8,-28),offset(peak,-62,-10),offset(peak,-84,-44)),7.2);
    out+=rimline(arc(offset(peak,-39,-17),offset(peak,-53,-31),offset(peak,-43,-42)),4);
   }
   const hollow=joint(offset(rear,7,0),offset(rear,22,-15),offset(eye,-r*1.50,-10),offset(eye,-r*1.64,r*.51))+
    'Q'+pt(offset(chin,20,5))+' '+pt(offset(chin,-3,-3))+'Z';
   out+=path(hollow,'#102844',halo,2,.97);
   for(let i=1;i<4;i++){
    const p=between(rear,offset(eye,-r*1.64,1),i*.22),q=between(chin,offset(eye,-r,r*1.36),i*.21);
    out+=rimline(arc(p,offset(between(p,q,.5),-4,0),q),4.4);
   }
   out+=rimline(joint(chin,offset(chin,20,2),offset(eye,-r*1.4,r*1.42),offset(eye,0,r*1.36)),5);
   if(F!==2&&F!==6){
    const crack=at(face+.12,-.68);
    out+=path(poly([offset(crack,-15,-7),offset(crack,11,1),offset(crack,21,12),offset(crack,4,6)]),ink,'none',0,.72);
    out+=path('M'+pt(offset(crack,18,5))+'l6 -9 -10 -3 2 -9','none',ink,1.65,.85);
   }
   const nose=between(eye,mouth,.76);
   out+=path(poly([offset(nose,-10,-4),offset(nose,7,-2),offset(nose,-5,5)]),'#051631');
   out+=rimline(arc(offset(rear,-7,1),offset(eye,-29,-45),offset(eye,4,-r*1.15)),5);
   if(F!==6&&F!==2)out+=path(arc(at(face+.08,-.66),at(face+.10,-.46),offset(eye,-r*1.54,-10)),'none',ink,2.5,.84);
   return out;
  }
  function jaws(){
   const reach=[54,64,45,147,84,46,47,76,105,109][F];
   const gape=tooth?[0,0,0,39,0,0,0,0,27,23][F]:(ghost?12:6);
   const base=offset(lip,-reach,3+gape*.38);
   const fang=F===3?13:9;
   const hinge=offset(base,-12,6);
   const jaw=offset(lip,-6,gape);
   const brow=between(base,lip,.54);
   const under=offset(brow,0,gape+9);
   let out=path(arc(base,offset(brow,0,-8),lip)+'Q'+pt(under)+' '+pt(hinge)+'Z',ghost?'#071529':'#41192b',ink,3);
   if(ghost||tooth){
    const teeth=[];
    for(let i=0;i<fang;i++){
     const t=i/fang,b=between(base,lip,t),c=between(base,lip,t+.7/fang);
     const tip=offset(between(b,c,.5),-2,(.53+.45*(i%2))*gape*.72);
     teeth.push(poly([b,c,tip]));
     if(i%2===1){
      const m=t=>between(between(hinge,under,t),between(under,jaw,t),t);
      teeth.push(poly([m(t),m(t+.68/fang),offset(m(t+.26/fang),-2,-gape*.46)]));
     }
    }
    out+=path(teeth.join(''),'#fff1cf',ink,1.3);
   }
   const mandible=arc(hinge,under,jaw);
   out+=ghost?rimline(mandible,7)+rimline(arc(base,brow,lip),5):
    path(mandible,'none',ink,9)+path(mandible,'none',ice,5)+path(arc(base,offset(brow,0,-3),lip),'none',back,4);
   return out;
  }
  function gaze(){
   const p=eye;
   let out='';
   if(ghost){
    out+=circle(p,r*1.42,'#07142a',ink,3)+circle(p,r*1.17,'#040b22',halo,1.4);
    out+=circle(p,r*1.72,ref('aura'),'none',0,.51)+circle(p,r*.66,soul,'#fbffff',1.7);
    if(P===1)out+=circle(offset(p,r*.27,-r*.13),r*.59,'#1c1334');
    if(P===2)out+=path(poly([offset(p,0,-r*.91),offset(p,r*.34,0),offset(p,0,r*.91),offset(p,-r*.34,0)]),'#0c313d');
    if(P===3)out+=circle(p,r*.26,'#fff')+circle(p,r*.98,'none',soul,2.4);
    if(P===0)out+=circle(p,r*.32,'#fff')+glint(p,r*1.17);
   }else{
    out+=circle(p,r*1.18,back,ice,2.1)+circle(p,r,accent,ink,1.8)+circle(offset(p,1,1),r*.81,ink)+circle(offset(p,2,-1),r*.68,'#02091b');
    out+=circle(offset(p,-r*.28,-r*.37),r*.235,'#fff')+circle(offset(p,r*.45,r*.4),r*.10,ice);
    const brow=arc(offset(p,-r*1.72,-r*1.57),offset(p,r*.02,-r*1.22),offset(p,1.54*r,-.48*r));
    if(tooth||F===7)out+=path(brow,'none',ink,5)+path(brow,'none',accent,2);
   }
   return out;
  }
  function whiskers(){
   let out='';
   if(F===2){
    const root=offset(lip,-27,-5);
    const tip=[780,lip[1]-[11,35,4,20][P]];
    const blade=poly([offset(root,-14,-5),tip,offset(root,1,8)]);
    out+=path(blade,ghost?ref('bone'):ref('skin'),ink,3)+path(line(root,tip),'none',ice,2.2);
   }
   if(F===3){
    const stalk=at(.789,-.83);
    const bulb=[738+P*8,80+P*10];
    const beam=joint(stalk,offset(stalk,-52,-96),offset(bulb,-17,-68),bulb);
    out+=ghost?rimline(beam,5):path(beam,'none',back,10)+path(beam,'none',ice,4);
    out+=circle(bulb,48,ref('aura'))+circle(bulb,14,ghost?halo:accent,ink,2)+circle(bulb,9,'#ffffed')+glint(bulb,21);
   }
   if([5,6,7].includes(F))for(let i=0;i<2;i++){
    const root=offset(lip,-21-i*7,5),end=offset(root,-(F===6?192:86)-i*24,53+i*13);
    const thread=joint(root,offset(root,-14,51),offset(end,75,35),end);
    out+=ghost?rimline(thread,2.4):path(thread,'none',back,5)+path(thread,'none',accent,3);
   }
   return out;
  }
  let sprite=fins();
  sprite+=ghost?skeleton()+skull():skin();
  sprite+=sideFin()+whiskers()+jaws()+gaze();
  if(ghost){
   defs+='<filter id="mist" x="-15%" y="-25%" width="130%" height="150%"><feGaussianBlur stdDeviation="6"/></filter>';
   sprite='<g id="rays">'+sprite+'</g>';
   sprite='<use href="#rays" opacity=".74" filter="url(#mist)"/>'+sprite;
   for(let i=0;i<13;i++){
    const p=offset(at((i+.4)/14,i%2===0?.88:-.88),-3,(i%2?1:-1)*(13+12*Math.cos(i+P)));
    sprite+=circle(p,12+(i*5)%16,ref('aura'),'none',0,.62)+glint(p,3+(i*7)%6,.82);
   }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="430" viewBox="0 0 800 430" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs>'+sprite+'</svg>';
 }
 function src(name){
  if(name===captain)return 'rpg/ghost/pirateCaptain.webp';
  const f=byName.get(name);
  if(!f)return '';
  if(!held.has(name)){
   const svg=paint(f);
   held.set(name,typeof btoa==='function'?'data:image/svg+xml;base64,'+btoa(svg):'data:image/svg+xml,'+encodeURIComponent(svg));
  }
  return held.get(name);
 }
 return {src,pose};
})();
