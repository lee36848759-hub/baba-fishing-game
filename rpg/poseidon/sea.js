// The submerged gate. Architecture is painted in stone-block units, with the
// waterline as its origin. Only the water, surf and eyes change each frame.
const PoseidonSea=(()=>{
 const {PI,ceil,floor,min,max,sin,cos,sqrt,abs}=Math,turn=2*PI;
 const clamp=n=>min(1,max(0,n));
 const smooth=n=>n*n*(3-2*n);
 function generator(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 }
 let table,normal,scene;
 function field(x,y){
  const ix=floor(x),iy=floor(y),a=ix&255,b=(ix+1)&255,c=(iy&255)<<8,d=(c+256)&65535;
  const u=smooth(x-ix),v=smooth(y-iy);
  return (table[c+a]*(1-u)+table[c+b]*u)*(1-v)+(table[d+a]*(1-u)+table[d+b]*u)*v;
 }
 function vapor(x,y){
  let v=0,k=.535;
  for(let i=0;i<5;i++){
   v+=field(x,y)*k;
   const u=x;x=x*1.875+y*.88+7;y=y*1.875-u*.88+19;k*=.495;
  }
  return v;
 }
 function layer(w,h){
  const image=typeof document!=='undefined'&&document.createElement?document.createElement('canvas'):
   typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null;
  if(!image?.getContext)return null;
  image.width=w;image.height=h;
  return image.getContext('2d')?image:null;
 }
 function rect(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
 function path(c,xy,fill,stroke,width=1){
  c.beginPath();c.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function oval(c,x,y,rx,ry,fill,rot=0){
  c.beginPath();c.ellipse(x,y,rx,ry,rot,0,turn);c.fillStyle=fill;c.fill();
 }
 function shade(g,stops){for(const [k,v] of stops)g.addColorStop(k,v);return g}
 function ramp(c,x1,y1,x2,y2,stops){return shade(c.createLinearGradient(x1,y1,x2,y2),stops)}
 function aura(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  rect(c,-1,-1,2,2,shade(c.createRadialGradient(0,0,0,0,0,1),[[0,color],[1,color.substring(0,7)+'00']]));
  c.restore();
 }
 function sky(c,w,h,rand){
  rect(c,0,0,w,h,ramp(c,0,0,0,h,[[0,'#0e2039'],[.45,'#274c65'],[.82,'#70bbca'],[1,'#dffbe6']]));
  const sx=w*.31,sy=h*.33;
  aura(c,sx,sy,w*.42,h*.82,'#e2ffffd9');
  // Illuminate a break in the clouds, preserving the dim silhouettes overhead.
  const width=min(468,ceil(w*.63)),height=min(204,ceil(h*.55));
  const clouds=layer(width,height),b=clouds?.getContext('2d');
  if(b?.createImageData){
   const image=b.createImageData(width,height),data=image.data;
   const depth=new Float32Array(width*(height+1));
   for(let j=0,k=0;j<=height;j++){
    const v=j/height;
    for(let i=0;i<width;i++,k++){
     const u=i/width,x=(u-.31)*w/h,y=v-.33;
     const l=1/(1+6*x*x+11*y*y),warp=.16*sin(x*3.8)+.07*sin(y*12+x*5);
     const n=vapor(16+x*1.53,15+v*4.2+warp);
     depth[k]=clamp((n+.12-.26*l-.05*v*v-.36)*4.4);
    }
   }
   for(let j=0,k=0;j<height;j++){
    const v=j/height,y=v-.33;
    for(let i=0;i<width;i++,k++){
     const x=(i/width-.31)*w/h;
     const d=depth[k],sun=1/(1+1.8*x*x+3*y*y),edge=clamp((d-depth[k+width])*2.7);
     const rim=sun*(.68*(1-d)+edge*.65+.05)+v*.17;
     data[k*4]=9+rim*180;data[k*4+1]=20+rim*207;data[k*4+2]=39+rim*222;
     data[k*4+3]=252*d*clamp((1-v)*3.45);
    }
   }
   b.putImageData(image,0,0);c.drawImage(clouds,0,0,w,h);
  }
  aura(c,sx,sy,w*.16,h*.27,'#e6fff388');
  const beams=ramp(c,0,h*.32,0,h,[[0,'#dcffe700'],[.46,'#dcffe715'],[1,'#e9fff72c']]);
  for(let i=0;i<10;i++){
   const u=rand()-.5,dx=h*(u*.9-.35),dx0=h*u*.21;
   path(c,[sx+dx0,sy,sx+dx,h,sx+dx+h*rand()*.137,h,sx+dx0+h*.013,sy],beams);
  }
  // Distant cliffs reflected in the water beyond the columns.
  for(let j=0;j<3;j++){
   const ridge=[0,h];
   for(let i=0;i<=254;i++){
    const x=i/254,v=field(1+j*23,x*11)*.48+field(93+j,x*38)*.27+field(12+j,x*76)*.19+rand()*.06;
    ridge.push(x*w,h-h*(.23+j*.13)*v*(.42+abs(x-.5)*1.7));
   }
   ridge.push(w,h);
   path(c,ridge,['#6491a9','#376580cc','#204060ab'][j]);
   aura(c,w*.4,h,w*.82,h*(.13+.014*j),'#b5ede4ac');
  }
  for(let i=0;i<13;i++){
   const x=w*(.18+.155*rand()),y=h*(.31+.29*rand()),r=h*(.004+.009*rand());
   path(c,[x-r,y-r*.35,x-r*.35,y-r*.3,x,y,x+r*.55,y-r*.52,x+r*1.4,y-r*.57,x+r*.6,y-r*.32,x,y+r*.28,x-r*.35,y-r*.12],'#19293ba9');
  }
 }
 // Irregular rock planes. The pale left faces pick up the cold skylight.
 function rock(c,rand,x,y,w,h,depth){
  const side=x<0?-1:1,dx=(rand()-.5)*w*.32;
  const a=x-w*.27+dx,b=x+w*.18+dx,top=y-h;
  const colors=[
   ['#162839','#294655','#527181','#304c5f','#91bbbc'],
   ['#071727','#0f2738','#274351','#172f40','#64888e'],
   ['#041323','#092132','#183845','#0e2a3b','#3c686f']
  ][depth];
  const z=x+w*.07,t=top+h*.19,rx=x+w*.43,lx=x-w*.39;
  const wing=top+h*(.3+.33*rand()),tip=top+h*(.04+.07*rand());
  path(c,[x-w*.62,y,lx,wing,a,tip,b,top,rx,top+h*.41,x+w*.58,y],colors[0]);
  path(c,[x-w*.52,y,lx,wing,a,tip,z,t,x-w*.16,y],colors[1]);
  path(c,[lx,wing,a,tip,b,top,z,t,x-w*.14,t+h*.084],colors[2]);
  path(c,[z,t,b,top,rx,top+h*.41,x+w*.16,y],colors[3]);
  path(c,[lx,wing,a,tip,b,top,a+w*.066,tip+h*.018],colors[4]);
  for(let i=0;i<4;i++){
   const f=rand(),u=a+(b-a)*f,v=tip+(top-tip)*f;
   const by=v+rand()*h*.44;
   path(c,[u,v,u-w*.087,by,u-w*.018,by+h*.087],i===2?'#9abfc022':'#0413255a');
  }
  if(side>0)path(c,[rx,top+h*.41,x+w*.58,y,x+w*.4,y],colors[4]);
 }
 function block(c,x,y,w,h,face,edge){
  rect(c,x,y,w,h,face);
  path(c,[x,y,x+w,y,x+w-2,y+2,x+1,y+2],edge||'#a3bdb6');
  rect(c,x,y+h-2,w,2,'#06142399');
 }
 function column(c,rand,x,y,w,h,broken=false){
  const x0=x-w*.5;
  block(c,x-w*.85,y-w*.27,w*1.7,w*.27,'#182d39');
  block(c,x-w*.7,y-w*.5,w*1.4,w*.245,'#394d5a');
  const foot=y-w*.48,head=y-h+w*.52;
  const marble=ramp(c,x0,0,x0+w,0,[[0,'#496070'],[.08,'#93afb1'],[.22,'#778e92'],[.49,'#48606b'],[.72,'#26394b'],[.96,'#132436'],[1,'#426373']]);
  rect(c,x0,head,w,foot-head,marble);
  for(let i=0;i<9;i++){
   const t=(1-cos((i+.5)/9*PI))*.5;
   const sw=sin((i+.5)/9*PI)*w*.11,u=x0+t*w-sw*.5;
   rect(c,u,head+1,sw,foot-head-1,'#01152b57');
   rect(c,u+sw*.66,head+1,sw*.24,foot-head-1,'#ceeeec4b');
  }
  for(let by=foot-1;by>head;by-=w*(.61+.2*rand())){
   rect(c,x0,by,w,1.35,'#03132792');
   if(rand()<.7){
    const k=x0+rand()*w*.55;
    path(c,[k,by,k+4,by-6,k+2,by-9,k+9,by-16,k+3,by-9,k+7,by-5,k+5,by],'#04172990');
   }
  }
  if(broken){
   path(c,[x0,head,x0+w*.26,head-w*.28,x0+w*.59,head-w*.21,x0+w*.81,head-w*.4,x0+w,head,x,head+w*.07],'#91b0ae');
   return;
  }
  const top=y-h;
  rect(c,x0,head,w,w*.82,ramp(c,0,head,0,head+w*.82,[[0,'#041325d9'],[1,'#04132500']]));
  block(c,x-w*.56,top+w*.44,w*1.12,w*.11,'#988050','#fce9aa');
  path(c,[x-w*.52,top+w*.42,x-w*.76,top+w*.15,x+w*.76,top+w*.15,x+w*.52,top+w*.42],'#283c47');
  for(const side of [-1,1]){
   const cx=x+side*w*.525,cy=top+w*.28;
   oval(c,cx,cy,w*.186,w*.16,'#102736');oval(c,cx,cy,w*.132,w*.137,'#af9d6f');
   oval(c,cx,cy,w*.105,w*.104,'#2b3e46');oval(c,cx,cy,w*.044,w*.044,'#edf4c8');
  }
  block(c,x-w*.85,top,w*1.7,w*.165,'#34454e');
 }
 function frieze(c,x,y,width,size){
  block(c,x,y,width,size*1.34,'#162938','#877754');
  const count=max(1,floor(width/size)),d=width/count;
  for(let i=0;i<count;i++){
   const l=x+i*d;
   path(c,[l,y+size,l,y+size*.28,l+d*.76,y+size*.28,l+d*.76,y+size*.8,l+d*.4,y+size*.8,l+d*.4,y+size*.55],null,'#c2b581',size*.13);
  }
 }
 function wall(c,rand,side){
  c.save();c.scale(side,1);
  for(let i=0;i<39;i++){
   const x=215+rand()*490;
   rock(c,rand,x,20,65+rand()*135,130+rand()*235-(x-215)*.38,0);
  }
  for(let i=0;i<6;i++){
   const x=258+i*60,y=-49+i*8,w=28-i*1.45;
   const ruined=(i===2&&side===1)||i===4||i===5;
   if(ruined){
    c.save();c.translate(x,y);c.rotate((rand()-.4)*.48);
    column(c,rand,0,0,w,120+rand()*78,true);c.restore();
   }else column(c,rand,x,y,w,208-i*8);
  }
  const end=side===-1?407:353;
  block(c,245,-262,end-245,18,'#193542');
  frieze(c,245,-275,end-245,10);
  block(c,234,-280,end-226,7,'#405364');
  path(c,[end,-280,end+11,-265,end-4,-258,end+7,-244,end-13,-244],'#0c1e2d');
  for(let i=0;i<29;i++)rock(c,rand,223+rand()*323,20,52+rand()*114,34+rand()*120,1);
  c.restore();
 }
 function stoneRing(c,r0,r1,y,pieces,colors,stroke='#0a1d2d'){
  for(let i=0;i<pieces;i++){
   const a=PI+i*PI/pieces,b=a+PI/pieces;
   c.beginPath();c.arc(0,y,r1,a,b);c.arc(0,y,r0,b,a,true);c.closePath();
   c.fillStyle=colors[i%colors.length];c.fill();c.strokeStyle=stroke;c.lineWidth=.87;c.stroke();
  }
 }
 function opening(c,r,center,paint){
  c.beginPath();c.moveTo(-r,5);c.lineTo(-r,center);c.arc(0,center,r,PI,turn);c.lineTo(r,5);c.closePath();
  c.fillStyle=paint;c.fill();
 }
 function temple(c,rand){
  wall(c,rand,-1);wall(c,rand,1);
  // Courses of basalt around the massive arch.
  rect(c,-234,-301,468,320,'#0e2431');
  for(let row=0;row<14;row++)for(let j=0;j<9;j++){
   const x=-259+j*60-(row%2)*25,y=-301+row*22;
   rect(c,x,y,59,21,['#2c424d','#2f4755','#213747','#27404e'][floor(rand()*4)]);
   rect(c,x,y,59,1.4,'#acc6be59');
   if(rand()<.64)path(c,[x,y+21,x+rand()*19,y+9,x+rand()*56,y+21],'#0014252a');
  }
  rect(c,-233,-290,466,122,ramp(c,0,-290,0,-168,[[0,'#021224dd'],[1,'#02122400']]));
  for(const s of [-1,1]){
   column(c,rand,s*224,0,38,279);
   column(c,rand,s*178,0,31,276);
  }
  // Pediment and descending cornices.
  path(c,[-275,-309,0,-402,275,-309],'#526675','#a6c8bf',3);
  path(c,[-254,-308,0,-390,254,-308],'#172c3d','#c2b080',3);
  path(c,[-221,-312,0,-383,221,-312],'#39505b');
  path(c,[-190,-313,0,-375,190,-313],'#1f3342');
  for(let i=-12;i<=12;i++){
   const y=-366+4.1*abs(i);
   path(c,[i*12,y,i*13,-315,i*12+6,-315],'#acd3cc3b');
  }
  block(c,-267,-313,534,13,'#435d68','#d1ead5');
  frieze(c,-258,-301,516,13);
  block(c,-261,-284,522,9,'#314952','#c9aa66');
  for(let i=0;i<43;i++)rect(c,-253+i*12,-276,6,6,'#283d46');
  // Oxidised bronze three-pronged crown in the gable.
  oval(c,0,-338,40,40,'#162732');oval(c,0,-338,34,34,'#887f54');
  oval(c,0,-338,31,31,'#193448');
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   path(c,[0,-302,5,-302,5,-324,18,-329,22,-347,27,-344,22,-359,12,-349,17,-350,12,-334,4,-332,3,-354,8,-353,0,-371],
    '#cfb775','#f8e5a4',1);
   path(c,[45,-330,66,-342,79,-333,94,-335,130,-320,93,-329,79,-326,66,-336],'#9d9369');
   c.restore();
  }
  oval(c,0,-331,4,6,'#a4ffff');
  // Deep lightless tunnel, with an illuminated waterline.
  const center=-104;
  opening(c,175,center,'#071321');
  stoneRing(c,126,164,center,23,['#435563','#647a7e','#516973','#304c58']);
  stoneRing(c,165,170,center,23,['#9f9267','#c8b584','#76684f']);
  stoneRing(c,146,149,center,23,['#b8a97b']);
  stoneRing(c,123,127,center,23,['#b8d8d0','#819796','#b7ad8d']);
  for(let i=0;i<23;i++){
   const a=PI+(i+.5)*PI/23;
   c.save();c.translate(136*cos(a),center+136*sin(a));c.rotate(a);
   path(c,[-5,0,0,-3,5,0,0,3],i%2?'#112535':'#bbc692');
   c.restore();
  }
  path(c,[-14,-290,14,-290,19,-269,10,-224,0,-212,-10,-224,-19,-269],'#183a4a','#dab975',3);
  path(c,[0,-276,9,-254,0,-228,-9,-254],'#37d7ce','#cde7c1',1.5);
  path(c,[0,-276,9,-254,0,-228],'#0a726d');
  aura(c,0,-251,46,46,'#1fe7df66');
  for(const s of [-1,1]){
   column(c,rand,s*143,3,34,112);
   column(c,rand,s*273,0,28,200,true);
  }
  opening(c,122,center,'#061322');
  stoneRing(c,105,120,center,25,['#152d3d','#102638','#142939'],'#03101e');
  opening(c,105,center,'#030919');
  stoneRing(c,87,91,center,18,['#08192b']);
  opening(c,87,center,'#02060f');
  aura(c,0,2,188,111,'#13869070');
  for(let i=0;i<5;i++){
   const w=104+i*9;
   block(c,-w,-23+i*5,w*2,5,'#0d2632','#75b5ae88');
  }
  for(const s of [-1,1]){
   for(let i=0;i<12;i++)rock(c,rand,s*(155+rand()*129),15,44+rand()*78,22+rand()*53,1);
   const left=s*176;
   // Cyan beacon reflecting from rough rock on either side of the arch.
   block(c,left-11,-82,22,43,'#162936');
   block(c,left-16,-89,32,9,'#594e43','#c1ad81');
   path(c,[left-10,-90,left-5,-101,left-3,-99,left+3,-114,left+6,-99,left+10,-93,left+9,-89],'#14dbdf');
   aura(c,left,-94,59,65,'#0bdde0af');
   oval(c,left,-94,6,7,'#e6fff6');
  }
  for(let i=0;i<67;i++){
   const s=rand()<.5?-1:1;
   rock(c,rand,s*(194+rand()*513),23,34+rand()*128,23+rand()*94,2);
  }
  aura(c,-270,-178,275,330,'#88b7c32d');
  aura(c,0,-3,560,63,'#1cdde750');
  for(let i=0;i<1650;i++){
   const x=rand()*460-230,y=rand()*273-273;
   if(abs(x)<126&&y>-106-sqrt(max(0,126*126-x*x)))continue;
   rect(c,x,y,rand()*3,rand()*2,rand()>.5?'#acc9bb45':'#02081959');
  }
 }
 function gaze(c,s,t,opacity){
  c.save();c.translate(.5*s.w,s.horizon);c.scale(s.unit,s.unit);
  c.globalAlpha*=opacity*(.92+.08*sin(t*2.47));
  for(const side of [-1,1]){
   c.save();c.scale(side,1);c.translate(35,-145);
   aura(c,0,0,59,36,'#ff141077');
   aura(c,0,0,39,12,'#ff2000cc');
   aura(c,0,0,77,2.7,'#ff200099');
   c.beginPath();c.moveTo(-22,5);
   c.quadraticCurveTo(0,-1,26,-11);c.quadraticCurveTo(9,12,-22,5);
   c.closePath();c.fillStyle='#ff331a';c.fill();
   oval(c,3,0,12,2.4,'#ffdb94',-.28);
   oval(c,4,-.3,3.7,3.1,'#fff8de');
   c.restore();
  }
  c.restore();
 }
 function normals(){
  const tex=new Float32Array(65536);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const k=x+y*256;
   tex[k]=(field(x*.0625,y*.125)-.5)*1.48+(field(x*.125,y*.25)-.5)*.73+
    (field(x*.25,y*.5)-.5)*.43+(table[k]-.5)*.14;
  }
  return tex;
 }
 function build(w,h){
  table??=Float32Array.from({length:65536},generator(21091));
  const horizon=.48*h,unit=min(h/920,w/580),rand=generator(1962);
  const scale=min(1.52,1540/w,700/horizon);
  const island=layer(ceil(w*scale),ceil(horizon*scale));
  const waterScale=min(1.1,sqrt(109000/(w*(h-horizon))));
  const pool=layer(ceil(w*waterScale*.67),ceil((h-horizon)*waterScale));
  const canvas=pool?.getContext('2d'),image=canvas?.createImageData?.(pool.width,pool.height);
  if(image&&!normal)normal=normals();
  let map;
  if(island){
   const b=island.getContext('2d');b.save();
   b.scale(island.width/w,island.height/horizon);
   sky(b,w,horizon,rand);
   b.translate(.5*w,horizon);b.scale(unit,unit);
   temple(b,rand);b.restore();
   // Sample the geometry of the island once for the disturbed mirror below.
   if(image){
    const reflected=layer(pool.width,pool.height),g=reflected.getContext('2d');
    if(g.getImageData){
     g.drawImage(island,0,0,pool.width,pool.height);
     map=g.getImageData(0,0,pool.width,pool.height).data;
    }
   }
  }
  return {w,h,unit,horizon,island,pool,canvas,image,map,frame:-1};
 }
 function water(s,t,eyes,strength){
  const {image,map}=s,{width:w,height:h,data}=image;
  const aspect=s.w/(s.h-s.horizon),size=s.unit*h/(s.h-s.horizon);
  const tex=normal;
  let k=0;
  for(let y=0;y<h;y++){
   const v=(y+.5)/h,z=v+.19,inv=1/z,forward=129*inv;
   const scaleX=aspect*73*inv/w;
   let u=forward*.146-w*scaleX*.5+5*sin(t*.28+forward*.21),u2=u*1.59;
   const a=forward+t*12,b=forward*1.74-t*18;
   const r0=(floor(a)&255)<<8,r1=(r0+256)&65535,f0=a-floor(a);
   const r2=(floor(b)&255)<<8,r3=(r2+256)&65535,f1=b-floor(b);
   const swell=sin(forward*.31+t*1.3)*.084;
   const surf=1/(1+v*v*410),red=eyes/(1+(y-145*size)**2/(h*h*.0023));
   const edge=.85-v*.57,deep=1-v*.74,rippleX=h*(.041+.11*v),rippleY=h*(.091+.23*v);
   const shine=1.2+strength*.35;
   const unit=s.w/(s.unit*w);
   for(let x=0;x<w;x++,u+=scaleX,u2+=scaleX*1.59){
    const iu=floor(u),j=iu&255,l=floor(u2)&255,j1=(j+1)&255,dx=u-iu;
    const p=(tex[r0+j]*(1-f0)+tex[r1+j]*f0)*(1-dx)+(tex[r0+j1]*(1-f0)+tex[r1+j1]*f0)*dx;
    const q=tex[r2+l]*(1-f1)+tex[r3+l]*f1;
    const n=p*.78+q*.48+swell;
    const a0=clamp(n+.4),glint=clamp((n-.32)*5.9);
    const foam=clamp((n-.53)*7.5)*clamp(.25+q+v)*deep;
    const rise=clamp(.35+.65*p+q);
    const dist=(x-w*.5)*unit,d=abs(dist+p*36+q*17);
    const beam=1/(1+((d-176)/43)**2);
    const beacon=beam*(.12+rise*rise*1.28)*deep*deep;
    const hot=clamp((glint*glint*.47+foam*1.41)*shine);
    const white=hot*deep*(.5+.6*rise);
    const splash=surf*(.28+rise+.35*glint);
    const fire=red*(1/(1+((d-36)/15)**2))*(.12+1.1*glint);
    let mr=0,mg=0,mb=0;
    if(map){
     const cx=min(w-1,max(0,(x+p*rippleX)|0));
     const cy=min(h-1,max(0,(h-1-y+(n-.12)*rippleY)|0));
     const offset=(cx+cy*w)*4;
     const r=edge*clamp(.62-q*.44);
     mr=map[offset]*r;mg=map[offset+1]*r;mb=map[offset+2]*r;
    }
    data[k++]=2+mr*.54+white*189+beacon*16+splash*39+fire*215;
    data[k++]=14+mg*.71+white*225+beacon*112+splash*116+deep*a0*64+fire*13;
    data[k++]=30+mb*.76+white*224+beacon*101+splash*111+deep*a0*59;
    data[k++]=255;
   }
  }
  s.canvas.putImageData(image,0,0);
 }
 function breakers(c,s,t,intensity){
  const rand=generator(704);
  c.save();c.translate(.5*s.w,s.horizon);c.scale(s.unit,s.unit);
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   for(let j=0;j<6&&j*96<s.w/(2*s.unit);j++){
    const x=105+j*96+rand()*20,y=rand()*11-1;
    const a=t*1.93+rand()*turn,u=(a/turn)%1;
    const f=clamp(1-abs(u-.36)*2.5);
    const height=(18+rand()*19)*f*(1+intensity*.55);
    const width=41+42*u;
    aura(c,x,y,width,4+height,'#bdffff5a');
    const crest=[x-width,y];
    for(let i=0;i<=19;i++){
     const dx=i/19-.5,h=height*(1-abs(dx)*2)*(.24+rand()*.52);
     crest.push(x+dx*width*2,y-h+sin(dx*8+a)*3);
    }
    path(c,crest,'#91f9fc73','#d5fff69c',1.8);
    for(let i=0;i<11;i++){
     const f0=(u+rand()*.21)%1;
     const dx=(rand()-.5)*(34+f0*90);
     const cy=y-height*rand()*4*f0*(1-f0);
     oval(c,x+dx,cy,rand()*1.4+.42,rand()*1.9+.56,'#d9fffbcd');
    }
   }
   c.restore();
  }
  c.restore();
 }
 function draw(c,w,h,timeSeconds,opts={}){
  if(!(w>0&&h>0))return;
  if(!scene||scene.w!==w||scene.h!==h)scene=build(w,h);
  const s=scene,t=opts.reduced?.36:max(0,timeSeconds||0),eyes=clamp(opts.eyes??1),intensity=clamp(opts.intensity??0);
  c.save();
  if(s.island)c.drawImage(s.island,0,0,w,s.horizon+1);
  else{
   sky(c,w,s.horizon,generator(1962));c.save();
   c.translate(w*.5,s.horizon);c.scale(s.unit,s.unit);temple(c,generator(172));c.restore();
  }
  if(eyes>0)gaze(c,s,t,eyes);
  if(s.image){
   const frame=floor(t*18);
   if(frame!==s.frame||(eyes===0)!==(s.eyes===0)||opts.reduced&&(eyes!==s.eyes||intensity!==s.intensity)){
    water(s,frame/18,eyes,intensity);s.frame=frame;s.eyes=eyes;s.intensity=intensity;
   }
   c.drawImage(s.pool,0,s.horizon,w,h-s.horizon);
  }else rect(c,0,s.horizon,w,h-s.horizon,ramp(c,0,s.horizon,0,h,[[0,'#19808c'],[.16,'#0b4555'],[1,'#07182e']]));
  breakers(c,s,t,intensity);
  c.restore();
 }
 return {draw};
})();
