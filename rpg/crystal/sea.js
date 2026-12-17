// Crystal, caustics and the seal share the painted gate's source coordinates.
const CrystalGateSea=(()=>{
 const W=1672,H=941,water=598,axis=836,top=231,half=122,height=water-top;
 const sunPeriod=6;
 let scene,deck,leaf,seal,flare,passage,facets;
 function layout(w,h){
  // Include the clear side walls on a phone, and keep open water for casting.
  const width=Math.max(w,Math.min(w*2.02,h*1.55));
  const horizon=h*(.505+.067*Math.min(1,Math.max(0,(w/h-.55)/1.1)));
  return {x:(w-width)/2,width,horizon};
 }
 function surface(w,h){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;
 }
 // Only the edges and bevels have colour. The sea behind them stays in place
 // as the leaves slide apart; each prism samples a slightly offset view.
 function glass(){
  const panel=surface(half*2,height*2),c=panel.getContext('2d');
  c.scale(2,2);
  function gradient(x,y,X,Y,colors){
   const g=c.createLinearGradient(x,y,X,Y);
   colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  }
  const brass=gradient(0,0,29,height,['#795332','#ffe5ae','#b67840','#fff2bc','#a57551','#ffe9b4','#956135','#ffedc3']);
  function path(d,fill,stroke,width){
   const shape=new Path2D(d);
   if(fill){c.fillStyle=fill;c.fill(shape)}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(shape)}
  }
  function trim(d,width=2){
   path(d,null,'#112d4ca6',width+1.65);
   path(d,null,brass,width);
   path(d,null,'#fff6deca',.8);
  }
  c.fillStyle=gradient(0,10,0,height,['#16529055','#99cdef3f','#9ee9fe32','#548bd53a','#38bacb4c']);
  c.fillRect(0,0,half,height);
  for(const [x,w] of [[0,14],[14,45],[59,48],[107,15]]){
   c.fillStyle=gradient(x,0,x+w,0,['#34599756','#e1f8ff40','#b5daff04','#95d7f119','#e3f9ff7c']);
   c.fillRect(x,0,w,height);
   path('M'+x+' 333l'+w+' -103v-30Z','#eefcff31');
  }
  // Oblique sun reflections pass over the field of the glass.
  path('M0 132L122 4V44L0 171Z M0 289L122 163V174L0 302Z M0 298L122 183V212L0 317Z',
   gradient(4,151,110,221,['#fffde665','#e9faff15','#f6f4ff5b','#c3d9ff14']));
  path('M0 291L122 168V176L0 302Z',gradient(37,249,46,258,['#ffbaef28','#ffe9a67a','#87edfb24']));
  trim('M2 0V367 M116 0V367 M0 361H122',3.7);
  trim('M13 354V48Q99 103 105 163V354H13Z',1.9);
  trim('M1 107Q62 134 65 196T116 275 M2 292Q55 259 66 204T117 133',1.9);
  trim('M12 350Q52 349 65 307Q75 349 106 350 M59 172V113',1.5);
  path('M65 292L75 309L65 326L55 309Z','#5d94aeae',brass,2);
  path('M65 294V310H56ZM65 324V310H73Z','#fffff4cd');
  return panel;
 }
 function doors(c,open,t,aspect){
  if(open>=1)return;
  leaf??=glass();
  const shift=half*open;
  c.save();c.clip(passage);
  for(const side of [-1,1]){
   c.save();c.translate(axis+side*shift,top);c.scale(side,1);
   // The panels refract a piece of the fixed horizon, never a copy of the wall.
   for(const [a,b,offset,dy] of [[0,13,-2,6],[13,59,-5,-3],[59,107,3,3],[107,122,-6,-4]]){
    const span=Math.min(b,half-shift)-a;
    if(span<=0)continue;
    const x=axis+side*(shift+a+offset);
    c.save();
    if(side<0){c.translate(2*a+span,0);c.scale(-1,1)}
    c.drawImage(scene,side<0?x-span:x,top+dy,span,height,a,0,span,height);
    c.restore();
   }
   c.drawImage(leaf,0,0,half,height);
   c.restore();
  }
  if(BabaArt.ready(seal)){
   // The two engraved whales separate with their respective doors.
   const r=Math.min(79,87/aspect),ry=r*aspect;
   for(const side of [-1,1]){
    const right=side>0;
    c.drawImage(seal,right?seal.width/2:0,0,seal.width/2,seal.height,
     axis+side*shift-(right?0:r),top+183-ry,r,2*ry);
   }
  }
  c.restore();
  c.save();c.translate(axis,water);
  for(let i=0;i<10;i++){
   const y=i*(i+2)*.87,x=Math.sin(t*2+i*1.7)*(2+i);
   c.globalAlpha=(1-i/10)*.4;
   for(const side of [1,-1]){
    c.scale(side,1);
    c.drawImage(leaf,0,2*(height-5-y),2*(half-shift),6,shift+side*x,y,half-shift,2+i*.46);
    c.scale(side,1);
   }
  }
  c.restore();
 }
 function star(){
  const cv=surface(128,128),c=cv.getContext('2d');
  c.translate(64,64);
  const g=c.createRadialGradient(0,0,0,0,0,62);
  g.addColorStop(0,'#fff');g.addColorStop(.17,'#fff2cab5');g.addColorStop(.53,'#f9d0a536');g.addColorStop(1,'#b9edff00');
  c.fillStyle=g;c.fillRect(-64,-64,128,128);
  for(let i=0;i<8;i++){
   const r=i%2?23:i%4?53:62;
   c.rotate(Math.PI/4);c.beginPath();c.moveTo(-4,0);c.quadraticCurveTo(-.8,-4,0,-r);
   c.quadraticCurveTo(.8,-4,4,0);c.closePath();c.fillStyle=i%2?'#fffadaaa':'#fffffef7';c.fill();
  }
  return cv;
 }
 // Pins sit on mullions, roof tips, the pointed arch and its inlaid jewels.
 const lights=[[50,391],[116,321],[220,382],[244,562],[342,129],[360,302],[395,220],
  [478,168],[496,402],[539,286],[570,48],[621,552],[642,238],[686,359],[753,126],
  [744,259],[794,126],[836,59],[839,159],[882,177],[920,127],[960,372],[1013,319],
  [1082,559],[1086,286],[1100,45],[1173,178],[1186,303],[1306,367],[1336,126],
  [1439,395],[1530,580],[1609,249],[1630,387]];
 // A narrow sun reflection traverses the glass once per cycle. Clip it to
 // the actual wall and exclude the exposed channel, even during opening.
 function sunlight(c,t,open){
  const along=(t%sunPeriod)/3.8;
  if(along>=1)return;
  facets??=new Path2D('M0 331L365 294L496 293V243L551 194L635 243V296L694 249L837 126L982 249L1039 296V244L1100 183L1174 243V294L1314 296L1672 332V598H0Z');
  const x=along*(W+368)-185;
  c.save();c.clip(facets);
  if(open>0){
   const outside=new Path2D();
   outside.rect(0,0,axis-half*open,water);outside.rect(axis+half*open,0,W,water);
   c.clip(outside);
  }
  c.globalAlpha=Math.min(1,along*12,(1-along)*12);
  c.translate(x,390);c.transform(1,0,-.39,1,0,0);
  const beam=c.createLinearGradient(-125,0,125,0);
  for(const [p,color] of [[0,'#c0f6ff00'],[.32,'#fff2b51b'],[.47,'#fff5c546'],[.49,'#fffdf590'],[.54,'#ffedb433'],[.71,'#ffcee720'],[.74,'#c7f6ff49'],[.78,'#d8faff17'],[1,'#c6eaff00']])beam.addColorStop(p,color);
  c.fillStyle=beam;c.fillRect(-125,-400,250,650);c.restore();
 }
 function shine(c,w,h,view,t,open,reduced){
  flare??=star();
  const unit=Math.min(w,h),sx=view.width/W,sy=view.horizon/water;
  c.save();c.globalCompositeOperation='screen';
  function glint(x,y,s,a){
   const dx=view.x+sx*x;
   if(dx < -s||dx>w+s||a<.02)return;
   c.globalAlpha=Math.min(1,a);c.drawImage(flare,dx-s,y-s,s*2,s*2);
  }
  const wave=t%sunPeriod;
  function sun(x,y){
   const peak=(x+.39*(y-390)+185)/(W+368)*3.8;
   return Math.max(0,1-Math.abs(wave-peak)/.43)**2;
  }
  for(let i=0;i<lights.length;i++){
   const [x,y]=lights[i],beat=Math.sin(t*(.89+i%5*.14)+i*7.1)**16;
   const hit=reduced?0:sun(x,y);
   glint(x,y*sy,unit*(.015+.026*beat+.051*hit),beat*.55+hit);
  }
  if(open<1){
   for(const side of [-1,1]){
    const x=axis+side*(half*open+8),y=404,hit=reduced?0:sun(x,y);
    glint(x,sy*y,unit*(.023+.055*hit),(.32+.16*Math.sin(t*2.3)+hit)*(1-open));
   }
  }
  const pulse=Math.sin(open*Math.PI);
  if(pulse>.01){
   for(let i=0;i<25;i++){
    const d=(i*.618+open*1.4)%1;
    glint(axis+(i%2?-1:1)*(14+open*115+d*47),(596-d*312)*sy,unit*.028,pulse*Math.sin(d*Math.PI));
   }
  }
  // Small warm reflections between the troughs of the open sea.
  for(let i=0;i<32;i++){
   const y=(i*.618)%1,x=w*((i*.3829+.12)%1),a=Math.sin(t*(1.6+i%3*.29)+i*1.76)**10;
   if(a<.03)continue;
   c.globalAlpha=a*.6;
   const s=unit*(.008+y*.027),dy=view.horizon+h*(.009+.33*y+.002*y*Math.sin(t*2+i));
   c.drawImage(flare,x-s,dy-s*.33,s*2,s*.66);
  }
  c.restore();
 }
 function bow(c,w,h){
  deck??=BabaArt.image('assets/newsea/boat-deck.webp');
  const width=Math.max(w*1.02,h*.60),height=Math.min(width*724/1120,h*.66),rim=h*.73;
  if(BabaArt.ready(deck)){
   c.drawImage(BabaArt.material(deck,'crystalGate',1.15),(w-width)/2,rim-height*185/724,width,height);return;
  }
  // Keep the bow under the angler while its shared deck texture decodes.
  c.save();
  c.beginPath();c.moveTo(0,rim+.07*h);c.quadraticCurveTo(w*.5,rim-.07*h,w,rim+.07*h);
  c.lineTo(w,h);c.lineTo(0,h);c.closePath();
  const wood=c.createLinearGradient(0,rim,0,h);
  wood.addColorStop(0,'#edc38c');wood.addColorStop(.25,'#94653f');wood.addColorStop(1,'#603f34');
  c.fillStyle=wood;c.fill();c.clip();
  c.lineWidth=4;c.strokeStyle='#ffd598';c.stroke();
  c.fillStyle='#3a223f80';
  for(let i=0;i<6;i++)c.fillRect(0,rim+h*(.075+.027*i+.002*i*i),w,1.5);
  c.restore();
 }
 function draw(c,w,h,time,options={},opening=0){
  const {fight=false,reduced=false}=typeof options==='boolean'?{reduced:options}:options;
  const view=layout(w,h),{x,width,horizon}=view;
  const open=Math.max(0,Math.min(1,opening)),t=reduced?0:time;
  scene??=BabaArt.image('rpg/crystal/gate.webp?v=glass-2');
  if(open<1)seal??=BabaArt.image('rpg/crystal/whale-seal.webp?v=1');
  if(BabaArt.ready(scene)){
   c.drawImage(scene,0,0,W,water,x,0,width,horizon+1);
   c.drawImage(scene,0,water,W,H-water,x,horizon,width,h-horizon);
   c.save();c.translate(x,0);c.scale(width/W,horizon/water);
   passage??=new Path2D('M714 598V373C718 313 773 257 837 231C902 258 954 318 958 373V598Z');
   doors(c,open,t,(width/W)/(horizon/water));
   if(!reduced)sunlight(c,t,open);
   c.restore();
   shine(c,w,h,view,t,open,reduced);
  }else{
   c.fillStyle='#82bceb';c.fillRect(0,0,w,h);
   c.fillStyle='#195783';c.fillRect(0,horizon,w,h-horizon);
  }
  if(!fight)bow(c,w,h);
  return horizon;
 }
 return {draw,layout,sunPeriod};
})();
