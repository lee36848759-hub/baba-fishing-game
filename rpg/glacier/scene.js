// Morning in the drifting ice. The background and each moving mass of ice
// have independent canvases so that the sea, boats and reflections can move
// at different speeds on low-resolution phones.
((root)=>{
 'use strict';
 const TAU=Math.PI*2, {sin,cos}=Math, clamp=x=>Math.max(0,Math.min(1,x));
 function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 }
 function layer(w,h,scale=1){
  const cv=document.createElement('canvas');
  cv.width=Math.max(1,Math.round(w*scale));cv.height=Math.max(1,Math.round(h*scale));
  const c=cv.getContext('2d');c.scale(cv.width/w,cv.height/h);
  c.lineCap=c.lineJoin='round';return c;
 }
 function linear(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));return g;
 }
 function poly(c,color,pts){
  c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let j=2;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);
  c.closePath();c.fill();
 }
 function line(c,color,width,pts){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let j=2;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);
  c.stroke();
 }
 function oval(c,color,x,y,r,s){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,s,0,0,TAU);c.fill();
 }
 function glow(c,color,x,y,w,h){
  c.save();c.translate(x,y);c.scale(w,h);
  const halo=c.createRadialGradient(0,0,0,0,0,1);
  halo.addColorStop(0,color);halo.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=halo;c.fillRect(-1,-1,2,2);c.restore();
 }
 function glint(c,x,y,r,alpha){
  c.save();c.translate(x,y);c.scale(r,r);c.globalAlpha=alpha;
  poly(c,'#fffefc',[0,-1,.065,-.09,.71,0,.065,.09,0,1,-.065,.09,-.71,0,-.065,-.09]);c.restore();
 }
 // A sequence of ridges. Each peak has its own snow field, windward face
 // and a broken ridge line which faces into the sun.
 function fjord(c,w,h,rand,n,level,high,dark,light){
  const step=w/n;
  for(let i=0;i<=n;i++){
   const x=step*(i+rand()*.45-.18),a=step*(.62+rand()*.85);
   const H=high*(.65+rand()*.55)*(.31+Math.abs(x/w-.57)*1.6),y=level-H;
   const dir=x<w*.57?1:-1;
   c.save();c.translate(x,y);c.scale(a*dir,H);
   poly(c,dark,[-1.25,1.03,-.87,.67,-.77,.63,-.54,.32,-.41,.28,-.3,.17,-.26,.19,-.1,.04,0,0,.36,.36,.5,.4,.7,.72,1.12,1.03]);
   poly(c,light,[0,0,.36,.36,.5,.4,.7,.72,1.12,1.03,.29,1,.18,.77,.35,.86,.02,.49,.16,.53,-.09,.32,-.22,.43]);
   poly(c,light,[-.75,.61,-.55,.32,-.4,.28,-.3,.17,-.48,.56,-.46,.4]);
   for(let k=0;k<10;k++){
    const r=rand()*.43,z=.02+rand()*.12;
    poly(c,k%2?'#ffffff50':'#4d639133',[r,r*1.2,r+z,r*1.35+.15,r+z*.83,r+.09,r+.29,r+.44]);
   }
   c.restore();
  }
 }
 function background(w,h,r){
  const c=layer(w,h,r),rand=random(41209),Y=.425*h,s=Math.min(w,h),sun=w*.574,sy=h*.312;
  c.fillStyle=linear(c,0,0,0,Y,'#1f3768','#3970a7','#80c4e3','#eabdc2','#ffcf90');
  c.fillRect(0,0,w,Y+1);
  glow(c,'#fff3d790',sun,sy,w*.6,h*.27);
  // Bands of thin, side-lit stratus.
  for(let i=0;i<38;i++){
   let x=rand()*w,y=Y*(.2+.67*rand()),span=(.12+rand()*.36)*w,k=rand()*h*.014;
   c.save();c.translate(x,y);c.rotate(-.05+rand()*.08);
   const opacity=y<Y*.49?.18:.39;
   c.globalAlpha=opacity;
   for(let j=0;j<17;j++){
    const p=rand()-.5,q=1-4*p*p;
    oval(c,j<6?'#ffddd2':j<13?'#fcfcff':'#ffe6c7',p*span,-q*k*rand(),(.03+rand()*.3)*span,(.04+rand()*.35)*k);
   }
   c.restore();
  }
  // Polaris is still visible above the dawn.
  for(let i=0;i<54;i++)oval(c,'#deffffff',rand()*w,rand()*Y*.41,.25+rand()*.4,.46);
  glow(c,'#95edff9c',.403*w,.168*h,s*.063,s*.063);
  glow(c,'#fff39cb0',sun,sy,.31*s,.31*s);
  glow(c,'#fff9c9',sun,sy,.1*s,.1*s);
  oval(c,'#fffef2',sun,sy,.038*s,.038*s);
  glow(c,'#fff7d592',sun,sy,.37*s,.015*s);
  fjord(c,w,h,rand,13,Y,.13*h,'#99a6cb','#fff2ee');
  fjord(c,w,h,rand,8,Y,.093*h,'#6b8dbc','#eadff0');
  c.fillStyle=linear(c,0,Y-h*.091,0,Y,'#ffefe500','#fff1e29b');
  c.fillRect(0,Y-h*.091,w,h*.091);
  glow(c,'#ffecbac2',sun,Y*.97,w*.48,h*.086);
  c.fillStyle=linear(c,0,Y,0,h,'#a4deec','#39a0c1','#1c749d','#205980','#113756','#0e2f50');
  c.fillRect(0,Y,w,h-Y);
  glow(c,'#fff8dc98',sun,Y+h*.012,.16*w,h*.37);
  // Sea texture shrinks towards the horizon, down to a satin band of light.
  for(let i=0;i<1750;i++){
   const p=rand()**1.46,x=rand()*w,y=Y+(h-Y)*p;
   const l=(.003+rand()*.057)*s*(.26+p),d=(.2+rand()*.003*s)*(.37+p);
   const white=Math.abs(x-sun)<(1.8*p+.2)*s*.105*rand();
   const shade=white?'#fff7d9c0':i%3===0?'#b7fcff53':i%3===1?'#10598637':'#3576a233';
   poly(c,shade,[x-l,y,x-l*.4,y-d*.35,x,y-d,x+l,y+.42*d,x+.17*l,y+.24*d]);
  }
  for(let i=0;i<138;i++){
   const p=rand()**2,x=sun+(rand()-.5)*(.08+.25*p)*s;
   const y=Y+(h-Y)*p*.76;
   oval(c,i%2?'#fff1c677':'#fffcdfab',x,y,s*(.002+rand()*.025),.32+rand()*.9);
  }
  return c.canvas;
 }

 // Local berg coordinates are 0..360 from left to right, 0..215 down
 // to the waterline. Keep the blue seams and broken seracs with the ice.
 function glacier(seed,arch=false){
  const c=layer(360,220,1.4),rand=random(seed);
  const silhouette=arch?[[0,212],[14,189],[46,176],[55,109],[84,97],[101,48],[133,35],[154,47],[181,21],[205,23],[219,14],[270,45],[281,79],[321,86],[334,173],[360,214]]:
    [[0,214],[24,109],[57,66],[78,60],[91,21],[123,32],[136,14],[168,24],[206,91],[222,103],[253,99],[261,145],[290,166],[316,170],[335,198],[360,214]];
  const rim=[];
  for(let i=1;i<silhouette.length;i++){
   const [x,y]=silhouette[i-1],[u,v]=silhouette[i];
   rim.push([x,y]);
   for(let j=1;j<4;j++)rim.push([x+(u-x)*j/4,y+(v-y)*j/4+(rand()-.5)*6]);
  }
  rim.push([360,214]);
  const top=rim.map(([x,y])=>[x,y+Math.min(215-y,10+rand()*19)]);
  const face=linear(c,0,32,0,215,'#ecfcff','#95d8f2','#5698ca','#2c6ca8','#41e6ea');
  poly(c,face,[0,218,...rim.flat(),360,218]);c.save();c.clip();
  for(let j=1;j<top.length;j++){
   const [x,y]=top[j-1],[u,v]=top[j];
   const k=(rand()-.59)*42,shade=['#11489656','#44bcc761','#f1ffff46','#2372c576','#e6f8ff96','#0d487976'][j%6];
   poly(c,shade,[x,y,u+1,v,u+k*.37,v+45,u+k,217,x+k,184,x+k*.2,y+17]);
   if(j%3===0)poly(c,'#2258a28c',[x,y,x+2,y+31,x+k*.72,192,x-5,y+52]);
   if(j%2)poly(c,'#d8fbff99',[x,y-12,u,v,x+k*.56,y+(215-y)*rand()]);
  }
  for(let j=0;j<56;j++){
   const x=rand()*360,y=95+rand()*120;
   poly(c,j%2?'#c6ffff49':'#2399be35',[x,y,x+rand()*53,y-rand()*18,x+11,y-rand()*10]);
  }
  // Directional light on the right face; this sprite is mirrored across the channel.
  poly(c,'#c7f5ff4f',[160,30,382,85,380,222,278,222,193,161,216,157,173,90]);
  if(arch){
   const cave=linear(c,0,75,0,218,'#5289c1','#164987','#053865','#13bac6');
   poly(c,cave,[74,222,87,201,97,143,122,113,143,97,170,96,196,113,222,172,235,216,236,220]);
   poly(c,'#aadfff6e',[74,222,87,201,97,143,122,113,143,97,170,96,131,117,109,159,104,191]);
   poly(c,'#85ebff83',[142,98,170,96,196,113,208,138,221,188,193,139,160,110]);
   for(let i=0;i<9;i++){
    const x=122+i*7,y=102+Math.abs(155-x)*.56;
    poly(c,'#92d7ff96',[x,y-16,x+4,y-19,x+1,y+20*rand()]);
   }
  }
  poly(c,linear(c,0,0,0,210,'#fffbf0','#daf3ff','#f1ffff'),[...rim.flat(),...top.slice().reverse().flat()]);
  for(let j=2;j<top.length;j+=3){
   const [x,y]=top[j-2],[u,v]=top[j];
   poly(c,j%2?'#abd1efb5':'#fafdff',[x,y,u,v,(x+u)*.5,y-15]);
   line(c,'#fffffcbd',2.1,[...rim[j-1],...rim[j]]);
  }
  c.restore();
  line(c,'#e4ffffc4',3.1,[3,215,47,216,93,214,146,216,259,213,356,215]);
  return c.canvas;
 }
 // Bake the broken rows in a smaller reflection sprite. Only its scale,
 // lateral drift and ripples change each frame as the swell passes.
 function reflection(img,vessel){
  const rows=vessel?6:15,dy=vessel?.124:.052,base=vessel?.8:.92;
  const c=layer(288,120);
  for(let i=0;i<rows;i++){
   c.globalAlpha=(1-i/rows)*(vessel?.43:.39);
   c.drawImage(img,0,img.height*(base-i*dy),img.width,img.height*dy,
    Math.round(5+sin(i*1.87)*4),i*120/rows,278,120/rows-1);
  }
  return [img,c.canvas];
 }
 function iceberg(c,[img,mirror],x,y,w,h,t,dir){
  c.save();c.translate(x,y);c.scale(dir,1);
  c.drawImage(mirror,-w*.518+sin(t)*w*.01,0,w*1.036,h*(.55+.036*sin(t*.78)));
  c.globalAlpha=1;c.drawImage(img,-w*.5,-h*.978,w,h);
  for(let i=0;i<15;i++){
   const p=(i*.618)%1;
   oval(c,'#c6f9ffc1',(p-.5)*w,(.011+i%5*.013)*h+sin(i+t)*.55,.033*w*(.6+.5*sin(t+i)),.62);
  }
  c.restore();
 }

 // The two hoods, fur trims, bent elbows and sewn hull are static.
 // Rods, tips, suspended lines and the water beneath them move independently.
 const coats=[['#bd5130','#6b2a2b'],['#23697c','#193547'],['#df9838','#85442b']];
 function crew(c,x,dir,index){
  const [coat,dark]=coats[index];c.save();c.translate(x,0);c.scale(dir,1);
  const ink='#1d3545';
  poly(c,ink,[-26,-19,-22,-43,-17,-55,-8,-59,11,-58,20,-42,27,-20]);
  poly(c,linear(c,-20,-39,16,-39,dark,coat,coat),[-24,-18,-19,-44,-13,-52,8,-58,16,-45,21,-18]);
  line(c,'#f5d49d',3,[6,-54,14,-27,13,-23]);
  line(c,'#c4cfcb',6,[-16,-51,-7,-45,8,-45,15,-50]);
  oval(c,ink,-5,-62,21,21);oval(c,dark,-5,-62,19.4,19.4);
  oval(c,coat,-4,-64,17.8,17.4);
  for(let i=0;i<16;i++){
   const a=i*TAU/16;
   oval(c,i<9?'#e2d6b7':'#fff3ca',2+13*cos(a),-63+15*sin(a),5.4,4.5);
  }
  oval(c,'#4b3938',3,-63,11,13);
  oval(c,'#b96242',6,-62,8,10);
  oval(c,'#efa974',8,-60,6.4,7.8);
  poly(c,'#efa974',[13,-63,16,-59,13,-58]);
  line(c,ink,1.8,[9,-63,12,-63]);
  line(c,ink,14,[-2,-40,7,-32,26,-38]);
  line(c,coat,11,[-2,-40,7,-32,26,-38]);
  line(c,'#e0cdb0',4,[21,-41,24,-32]);
  oval(c,ink,29,-38,6.8,5);
  line(c,'#edc396',1.8,[27,-40,31,-41]);c.restore();
 }
 function vessel(n){
  const c=layer(260,97,1.3);c.translate(130,91);
  const frame='#322c35';
  poly(c,frame,[-128,-42,-111,-34,-51,-30,62,-30,109,-36,129,-48,108,-12,-94,-13]);
  poly(c,'#7d5138',[-109,-30,-48,-28,61,-28,105,-34,80,-16,-81,-16]);
  crew(c,-42,-1,n);crew(c,38,1,(n+1)%3);
  poly(c,frame,[-129,-42,-80,-26,-30,-23,45,-24,90,-29,128,-48,107,-13,83,-3,20,1,-79,-2,-104,-10]);
  poly(c,linear(c,0,-30,0,0,'#e8a568','#a75f32','#6b3a2e'),[-119,-35,-87,-27,-35,-21,58,-22,101,-30,121,-41,104,-14,77,-6,-78,-5,-100,-12]);
  line(c,'#fff0c3',3.5,[-123,-40,-87,-28,-33,-23,44,-24,91,-29,125,-46]);
  line(c,'#572e2a',2,[-105,-20,-71,-15,49,-13,85,-18,112,-28]);
  for(let i=-4;i<=4;i++){
   const x=19*i;
   line(c,'#553b32',1.6,[x,-21-Math.abs(i),x+3,-7]);
   line(c,'#edc587',1,[x+2,-21-Math.abs(i),x+5,-7]);
  }
  line(c,'#b78656',4,[-9,-29,-37,-7]);
  line(c,'#e7b176',7,[-37,-6,-51,2]);return c.canvas;
 }
 function boat(c,[img,mirror],x,y,size,t,n){
  c.save();c.translate(x,y);c.scale(size/260,size/260);
  oval(c,'#0c466c80',0,3,123,7);
  c.drawImage(mirror,-135+3*sin(t*1.34),0,270,34+sin(1.9*t)*2);
  c.globalAlpha=1;c.rotate(sin(1.14*t+n)*.022);
  c.drawImage(img,-130,-91,260,97);
  for(const d of [-1,1]){
   const grip=d===1?68:-71;
   const pull=sin(t*.84+n*1.8+d*.94)**14;
   const tipX=grip+d*(91-pull*19),tipY=-66-pull*30+sin(t*2.3+d)*3;
   const lineX=grip+d*(87+sin(t*.84+d)*7),lineY=11+sin(t+d)*3;
   c.beginPath();c.moveTo(grip,-39);c.quadraticCurveTo(grip+58*d,-96-pull*14,tipX,tipY);
   c.strokeStyle='#172948';c.lineWidth=2.6;c.stroke();
   c.beginPath();c.moveTo(tipX,tipY);
   c.quadraticCurveTo(tipX+4*sin(t+n),-25,lineX,lineY);c.strokeStyle='#ffeec9';c.lineWidth=1.3;c.stroke();
   oval(c,'#fff6dbcb',lineX,lineY,7+4*pull,1.5);oval(c,'#ed5227',lineX,lineY-2,2.9,3.1);
   for(let i=0;i<4;i++)oval(c,'#dbfaffca',d*(27+i*21)+5*sin(t+i),1+i%2*4,12+5*sin(t+i),1.15);
  }
  c.restore();
 }
 function floe(c,x,y,a){
  c.save();c.translate(x,y);c.scale(a,a);
  poly(c,'#4acbd4a6',[-.55,0,-.02,.11,.49,.07,.39,.015]);
  poly(c,'#89c3de',[-.5,-.033,-.22,.027,.26,.01,.48,-.051,.23,-.11]);
  poly(c,'#fffcf3',[-.5,-.036,-.19,-.098,.17,-.08,.22,-.15,.48,-.05,.29,-.035,-.21,-.02]);
  c.restore();
 }
 let landscape,ice,boats;
 function draw(c,w,h,time,{reduced=false}={}){
  const t=reduced?0:time,s=Math.min(w,h),Y=.425*h;
  if(w<=0||h<=0)return Y;
  if(landscape?.w!==w||landscape?.h!==h){
   const scale=Math.min(root.devicePixelRatio||1,2,1450/Math.max(w,h));
   landscape={w,h,image:background(w,h,scale)};
  }
  ice??=[glacier(7),glacier(32,true),glacier(9251)].map(img=>reflection(img,false));
  boats??=[vessel(0),vessel(1),vessel(2)].map(img=>reflection(img,true));
  c.save();c.drawImage(landscape.image,0,0,w,h);
  glint(c,.403*w,.168*h,s*(.018+.003*sin(t*1.8)),.91);
  // Separate drift and swell periods prevent a repeating group roll.
  const tall=w<h;
  iceberg(c,ice[2],w*(.31+.036*sin(t*.08)),.446*h+s*.0014*sin(t*.76),.226*w,Math.min(h*.125,s*.163),t,1);
  iceberg(c,ice[0],w*(.084+.045*sin(t*.069+.18)),.485*h+s*.003*sin(t*.57),w*.451,Math.min(h*.30,s*.39),t,1);
  iceberg(c,ice[1],w*(.875+.029*sin(t*.075+1.8)),.467*h+s*.0023*sin(.74*t),w*.55,Math.min(h*.27,s*.37),t,-1);
  for(let i=0;i<24;i++){
   const x=(.093+i*.61803+t*(.0022+i%6*.00067))%1,p=(i*.45782)%1;
   const y=Y+h*(.019+.28*p*p)+.003*s*sin(t+i);
   if((x<.35||x>.66||y<h*.476)&&(y>.49*h||x>.4&&x<.69))
    floe(c,w*x,y,s*(.018+.115*p*p));
  }
  boat(c,boats[1],w*(.516+.063*sin(.135*t)),.462*h+s*.002*sin(1.5*t+1),Math.min(w*.164,h*.216),t,1);
  boat(c,boats[2],w*(.816+.017*sin(.087*t+.55)),.505*h+s*.0031*sin(1.73*t),Math.min(w*.24,h*.286),t,2);
  boat(c,boats[0],w*(.184+.012*sin(.111*t+2)),.554*h+s*.004*sin(1.53*t+3),Math.min(w*.279,h*.338),t,0);
  // Sun path and the wind blowing across it.
  for(let i=0;i<32;i++){
   const p=i/32,x=w*.574+s*(.09+.26*p)*((i*.618)%1-.5);
   const y=Y+h*(.007+p*.345)+s*.0019*sin(i+1.4*t);
   const pulse=sin(t*(1.2+i%4*.28)+i*1.75)**10;
   if(pulse<.025)continue;
   c.globalAlpha=pulse*.89;oval(c,'#fffddf',x,y,s*(.005+p*.018),s*(.001+p*.0018));
   glint(c,x,y,s*.013,pulse*.89);
  }
  c.globalAlpha=1;
  if(!reduced){
   for(let i=0;i<(tall?23:40);i++){
    const x=((i*.618+t*(.013+.007*(i%3)))%1)*w;
    const y=((i*.307+t*(.018+.008*(i%4)))%1)*h;
    const size=.51+.31*(i%4);
    oval(c,'#f8ffff98',x+sin(t+i)*8,y,size,size);
   }
  }
  c.restore();return Y;
 }

 // A crystal grows in a family of axes sixty degrees apart. Rasterize
 // the vein network once, then reveal it from the corners towards the line.
 function hoarfrost(w,h,r){
  const c=layer(w,h,r),rand=random(842),s=Math.min(w,h);
  c.fillStyle=linear(c,0,0,w,h,'#dbfbffe0','#6cc1e5b0','#74ceffc0','#509bd8a8','#ebffffe0');
  c.fillRect(0,0,w,h);
  function vein(x,y,a,len,depth){
   const dx=cos(a),dy=sin(a),u=x+dx*len,v=y+dy*len,b=.16+len*.024;
   poly(c,depth?'#baf9ff95':'#dcfaff9a',[x+dy*b,y-dx*b,u,v,x-dy*b,y+dx*b]);
   line(c,depth?'#ffffffcc':'#ffffff86',.42+len*.005,[x,y,u,v]);
   if(!depth)return;
   for(let j=0;j<7;j++){
    const p=.115*(j+1),k=(.45-.33*p)*len;
    const X=x+dx*p*len,Y=y+dy*p*len;
    for(const side of [-1,1]){
     if(rand()<.16)continue;
     vein(X,Y,a+side*(1.047+rand()*.09),k*(.5+.63*rand()),depth>1&&j%2===0?1:0);
    }
   }
  }
  for(let side=0;side<4;side++){
   const span=side%2?h:w,a=side*Math.PI/2,reach=side%2?w:h;
   c.save();c.translate(side===1||side===2?w:0,side>=2?h:0);c.rotate(a);
   c.fillStyle=linear(c,0,0,0,reach*.23,'#f4ffffe3','#cef8ff46','#7cd4ff00');
   c.fillRect(0,0,span,reach*.23);
   for(let i=0;i<45;i++){
    const x=rand()*span,d=rand()*.38*reach,off=(rand()-.5)*s*.39;
    const wide=(.017+rand()*.14)*span;
    poly(c,i%2?'#ffffff36':'#236dba33',[x,0,x+off,d,x+wide,0]);
    line(c,'#ebffff70',.64,[x,0,x+off,d]);
   }
   for(let i=0;i<17;i++){
    const x=(i+rand())*span/17,y=(rand()**2)*.31*reach;
    const angle=.99+rand()*1.25;
    vein(x,y,angle,s*(.08+rand()*.25),i%3===0?2:1);
   }
   c.restore();
  }
  for(let i=0;i<22;i++){
   const x=rand()*w,y=rand()*h,a=rand()*TAU,l=(.012+rand()*.083)*s;
   glow(c,'#ecffffb9',x,y,l*1.3,l*1.3);
   for(let j=0;j<6;j++)vein(x,y,a+j*Math.PI/3,l,1);
  }
  for(let i=0;i<1040;i++){
   const x=rand()*w,y=rand()*h;
   oval(c,'#ffffffa6',x,y,.3+rand()*.9,.64);
   if(i%28===0)glint(c,x,y,.003*s+rand()*.011*s,.85);
  }
  return c.canvas;
 }
 let frostCache;
 function frost(c,w,h,ratio,time=0){
  const p=clamp(ratio);
  if(!p||w<=0||h<=0)return;
  if(frostCache?.w!==w||frostCache?.h!==h){
   const scale=Math.min(root.devicePixelRatio||1,1.55,1180/Math.max(w,h));
   frostCache={w,h,sheet:hoarfrost(w,h,scale),cut:layer(w,h,scale),mask:layer(256,256),step:-1};
  }
  const {sheet,cut,mask}=frostCache;
  // Only the soft eroding edge must be recomputed. Keep the crystals
  // fixed to the lens even while the angler's camera twists and surges.
  const step=Math.floor(p*600);
  if(step!==frostCache.step){
   frostCache.step=step;
   cut.save();cut.clearRect(0,0,w,h);cut.drawImage(sheet,0,0,w,h);
   if(p<1){
    cut.globalCompositeOperation='destination-out';
    mask.clearRect(0,0,256,256);
    const radius=1.32*(1-p)**.76;
    const g=mask.createRadialGradient(128,128,Math.max(0,radius-.29)*128,128,128,radius*128);
    g.addColorStop(0,'#000');g.addColorStop(.74,'#0004');g.addColorStop(1,'#0000');
    cut.globalAlpha=clamp((1-p)*24);
    mask.fillStyle=g;mask.fillRect(0,0,256,256);cut.drawImage(mask.canvas,0,0,w,h);
   }
   cut.restore();
  }
  c.save();c.globalAlpha=clamp(p*6)*(.65+.35*p);c.drawImage(cut.canvas,0,0,w,h);
  if(p>.95){c.fillStyle='#bfefff';c.globalAlpha=(p-.95)*5;c.fillRect(0,0,w,h)}
  if(time>0)for(let j=0;j<35;j++){
   const x=(.14+j*.75488)%1,y=(.03+j*.38197)%1;
   if((x-.5)**2+(y-.5)**2<.43*(1-p)**1.52)continue;
   const pulse=sin(time*1.7+j*4.575)**12;
   if(pulse>.1)glint(c,x*w,y*h,Math.min(w,h)*.021,pulse*clamp(p*4));
  }
  c.restore();
 }
 root.GlacierScene={draw,frost};
})(typeof window==='object'?window:globalThis);
