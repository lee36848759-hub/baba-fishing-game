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
  const cv=typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas');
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
 // Start each ellipse on its own subpath so a whole group of ripples or
 // snowflakes can be filled in one pass without lines between them.
 function addOval(c,x,y,r,s){
  c.moveTo(x+r,y);c.ellipse(x,y,r,s,0,0,TAU);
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

 // The still is shared with the picker and log. Keep it on screen until
 // the water, three hulls and ice floes have all decoded, then animate.
 let layers,scene;
 function prepare(){
  if(scene)return scene;
  if(!layers){
   const load=name=>BabaArt.image('rpg/glacier/'+name+'.webp');
   layers={still:load('voyage'),dawn:load('dawn'),
    boats:[1,2,3].map(i=>load('boat'+i)),ice:[1,2,3].map(i=>load('ice'+i))};
  }
  const {dawn,boats,ice}=layers;
  if(BabaArt.ready(dawn)&&boats.every(img=>BabaArt.ready(img))&&ice.every(img=>BabaArt.ready(img))){
   scene={dawn,boats:boats.map(img=>reflection(img,true)),ice:ice.map(img=>reflection(img,false))};
  }
  return scene;
 }

 // Keep the horizon at the game's original height. Preserve the proportions
 // of the low sun even when the sky grows taller on a portrait screen.
 function sunrise(c,img,w,h,Y,t){
  const iw=img.naturalWidth,ih=img.naturalHeight;
  const span=Math.max(.79,Math.min(1,w/h*1.13));
  const sx=iw*(1-span)*.57,sw=iw*span,scale=w/span;
  const band=Math.min(Y,.16*scale);
  const top=Math.max(0,.38-Y/scale);
  if(Y>band)c.drawImage(img,sx,0,sw,ih*.22,0,0,w,Y-band+.5);
  c.drawImage(img,sx,ih*Math.max(top,.22),sw,ih*band/scale,0,Y-band,w,band+.5);
  const depth=Math.min(.62,(h-Y)/scale*1.2);
  c.drawImage(img,sx,ih*.38,sw,ih*depth,0,Y,w,h-Y);
  // A handful of narrow water strips move in opposite directions.
  for(let i=0;i<18;i++){
   const p=.05+i*.048,y=Y+p*(h-Y);
   const dx=sin(t*(.71+p)+i*1.92)*(1+p*2);
   c.drawImage(img,sx+sw*.04+dx,ih*(.38+p*depth),sw*.92,2,w*.04,y,w*.92,2*(h-Y)/(ih*depth));
  }
  if(Y>band){
   const starX=(.386*iw-sx)/sw*w,starY=.041/.22*(Y-band);
   glint(c,starX,starY,Math.min(w,h)*(.019+.004*sin(t*1.8)),.9);
  }
  return (.655*iw-sx)/sw*w;
 }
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
  c.fillStyle='#c6f9ffc1';c.beginPath();
  for(let i=0;i<15;i++){
   const p=(i*.618)%1;
   addOval(c,(p-.5)*w,(.011+i%5*.013)*h+sin(i+t)*.55,.033*w*(.6+.5*sin(t+i)),.62);
  }
  c.fill();
  c.restore();
 }


 // Each skiff has two seated anglers. The rod in each painting ends at
 // the edge of its frame. Pivot the line from this tip as the hull rolls.
 function boat(c,[img,mirror],x,y,size,t,n){
  const H=img.naturalHeight/img.naturalWidth*size;
  c.save();c.translate(x,y);
  oval(c,'#082e5080',0,size*.014,size*.47,size*.033);
  c.drawImage(mirror,-size*.518+1.7*sin(t*1.34),0,size*1.036,H*(.36+.028*sin(1.9*t)));
  c.rotate(sin(1.14*t+n)*.022);
  c.drawImage(img,-size*.5,-H*.978,size,H);
  const d=n===1?1:-1;
  const tipX=size*.493*d,tipY=-H*(n===1?.94:.894);
  const lineX=d*size*(.542+.026*sin(t*.82+n)),lineY=size*.078+sin(t*1.3+n);
  c.beginPath();c.moveTo(tipX,tipY);
  c.quadraticCurveTo(tipX+size*.028*d,-H*.51,lineX,lineY);
  c.strokeStyle='#fff5d9cb';c.lineWidth=Math.max(.5,size*.0045);c.stroke();
  oval(c,'#fff6dbcc',lineX,lineY,size*.033,size*.0075);
  oval(c,'#da461b',lineX,lineY-size*.012,size*.009,size*.014);
  c.fillStyle='#e1f9ffce';c.beginPath();
  for(let i=0;i<11;i++){
   const shift=(i/11-.43)*size+sin(t+i)*size*.013;
   addOval(c,shift,i%2*size*.018,size*(.037+sin(t+i)*.018),size*.005);
  }
  c.fill();
  c.restore();
 }
 function draw(c,w,h,time,{reduced=false,warmFrost=false,fightHeight=h}={}){
  const t=reduced?0:time,s=Math.min(w,h),Y=.425*h;
  if(w<=0||h<=0)return Y;
  if(warmFrost)prepareFrost(w,fightHeight||h,true);
  const view=prepare();
  c.save();
  if(!view){
   if(BabaArt.ready(layers.still))c.drawImage(layers.still,0,0,w,h);
   else{
    c.fillStyle=linear(c,0,0,0,Y,'#224995','#82c1e7','#ffddae');c.fillRect(0,0,w,Y+1);
    c.fillStyle=linear(c,0,Y,0,h,'#4e9fc5','#0a5094','#10366e');c.fillRect(0,Y,w,h-Y);
   }
   c.restore();return Y;
  }
  const {ice,boats,dawn}=view,tall=w<h;
  const sun=sunrise(c,dawn,w,h,Y,t);
  // Separate drift and swell periods prevent a repeating group roll.
  iceberg(c,ice[2],w*(.358+.038*sin(t*.08)),.422*h+s*.0014*sin(t*.76),s*.109,s*.062,t,1);
  iceberg(c,ice[0],w*(.057+.045*sin(t*.069+.18)),.463*h+s*.003*sin(t*.57),s*.215,s*.156,t,1);
  iceberg(c,ice[1],w*(.878+.061*sin(t*.075+1.8)),.457*h+s*.0023*sin(.74*t),s*.236,s*.075,t,-1);
  for(let i=0;i<12;i++){
   const x=(.093+i*.61803+t*(.0022+i%6*.00067))%1,p=(i*.45782)%1;
   const y=Y+h*(.019+.275*p*p)+.003*s*sin(t+i),size=s*(.023+.103*p*p);
   if((x<.35||x>.66||y<h*.476)&&(y>.558*h||x>.4&&x<.69))
    c.drawImage(ice[1][0],w*x-size*.5,y-size*.10,size,size*.14);
  }
  // In the near-square standby view the wings and the tailor's hood
  // fill much of the horizon. Keep the crews in the openings between them.
  const gap=clamp(Math.min((w/h-.70)*4,(1.68-w/h)*2));
  boat(c,boats[1],w*(.543+.065*gap+(.041-.027*gap)*sin(.135*t)),(.477-.024*gap)*h+s*.002*sin(1.5*t+1),Math.min(w*.148,h*.183),t,1);
  boat(c,boats[2],w*(.803-.147*gap+.012*sin(.087*t+.55)),(.529+.038*gap)*h+s*.0031*sin(1.73*t),Math.min(w*(.234-.056*gap),h*.234),t,2);
  boat(c,boats[0],w*(.189-.041*gap+.009*sin(.111*t+2)),(.584+.035*gap)*h+s*.004*sin(1.53*t+3),Math.min(w*(.264-.044*gap),h*.278),t,0);
  // Sun path and the wind blowing across it.
  for(let i=0;i<32;i++){
   const p=i/32,x=sun+s*(.09+.26*p)*((i*.618)%1-.5);
   const y=Y+h*(.007+p*.345)+s*.0019*sin(i+1.4*t);
   const pulse=sin(t*(1.2+i%4*.28)+i*1.75)**10;
   if(pulse<.025)continue;
   c.globalAlpha=pulse*.89;oval(c,'#fffddf',x,y,s*(.005+p*.018),s*(.001+p*.0018));
   glint(c,x,y,s*.013,pulse*.89);
  }
  c.globalAlpha=1;
  if(!reduced){
   c.fillStyle='#f8ffff98';c.beginPath();
   for(let i=0;i<(tall?23:40);i++){
    const x=((i*.618+t*(.013+.007*(i%3)))%1)*w;
    const y=((i*.307+t*(.018+.008*(i%4)))%1)*h;
    const size=.51+.31*(i%4);
    addOval(c,x+sin(t+i)*8,y,size,size);
   }
   c.fill();
  }
  c.restore();return Y;
 }

 // A crystal grows in a family of axes sixty degrees apart. Rasterize
 // the vein network once, then reveal it from the corners towards the line.
 function* hoarfrost(w,h,r){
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
    if(i%15===14)yield;
   }
   for(let i=0;i<17;i++){
    const x=(i+rand())*span/17,y=(rand()**2)*.31*reach;
    const angle=.99+rand()*1.25;
    vein(x,y,angle,s*(.08+rand()*.25),i%3===0?2:1);
    yield;
   }
   c.restore();
  }
  for(let i=0;i<22;i++){
   const x=rand()*w,y=rand()*h,a=rand()*TAU,l=(.012+rand()*.083)*s;
   glow(c,'#ecffffb9',x,y,l*1.3,l*1.3);
   for(let j=0;j<6;j++)vein(x,y,a+j*Math.PI/3,l,1);
   yield;
  }
  for(let i=0;i<1040;i++){
   const x=rand()*w,y=rand()*h;
   oval(c,'#ffffffa6',x,y,.3+rand()*.9,.64);
   if(i%28===0)glint(c,x,y,.003*s+rand()*.011*s,.85);
   if(i%64===63)yield;
  }
  return c.canvas;
 }
 // Use this same script as a one-shot worker. Rasterizing the finished
 // artwork can otherwise block the very first frame that draws it.
 if(typeof WorkerGlobalScope!=='undefined'&&root instanceof WorkerGlobalScope){
  root.onmessage=({data:{w,h,scale}})=>{
   const parts=hoarfrost(w,h,scale);
   let part;
   do{part=parts.next()}while(!part.done);
   const sheet=part.value.transferToImageBitmap();
   root.postMessage(sheet,[sheet]);
  };
  return;
 }
 let frostCache,building,workerURL=root.document?.currentScript?.src;
 const now=()=>root.performance?.now()??Date.now();
 function useSheet(job,sheet){
  if(job!==building){sheet.close?.();return}
  const {w,h,scale,warming}=job;
  const fadeStart=warming||frostCache?null:now();
  frostCache?.sheet.close?.();
  frostCache={w,h,sheet,cut:layer(w,h,scale),mask:layer(256,256),step:-1,fadeStart};
  building=null;
 }
 function startWorker(job){
  if(!workerURL||!root.Worker||!root.OffscreenCanvas)return;
  try{
   const worker=job.worker=new root.Worker(workerURL);
   worker.onmessage=e=>{worker.terminate();useSheet(job,e.data)};
   worker.onerror=e=>{
    e.preventDefault();worker.terminate();job.worker=null;workerURL=null;
   };
   worker.postMessage({w:job.w,h:job.h,scale:job.scale});
  }catch{job.worker?.terminate();job.worker=null;workerURL=null}
 }
 function prepareFrost(w,h,warming=false){
  if(building&&(building.w!==w||building.h!==h)){
   building.worker?.terminate();building=null;
  }
  if(frostCache?.w===w&&frostCache.h===h)return;
  if(!building){
   const scale=Math.min(root.devicePixelRatio||1,1.55,1180/Math.max(w,h));
   building={w,h,scale,warming,parts:hoarfrost(w,h,scale),started:now()};
   startWorker(building);
  }
  building.warming=warming;
  if(building.worker){
   if(now()-building.started<2000)return;
   building.worker.terminate();building.worker=null;workerURL=null;
  }
  // Older WebViews use one short slice per frame, even on coarse clocks.
  // A resize keeps the last complete texture visible until its replacement is ready.
  const deadline=now()+1;
  for(let i=0;i<5;i++){
   const part=building.parts.next();
   if(part.done){useSheet(building,part.value);return}
   if(now()>=deadline)return;
  }
 }
 // Paint a translucent film across the whole view even if the detailed
 // crystals haven't finished loading when the hook lands.
 let firstIce;
 function initialFrost(){
  if(firstIce)return firstIce;
  const c=layer(192,192),rand=random(842);
  c.fillStyle=linear(c,0,0,192,192,'#dffbff8a','#86dbff57','#bcf3ff7a');
  c.fillRect(0,0,192,192);
  for(let i=0;i<12;i++){
   const x=22+rand()*148,y=18+rand()*156,r=3+rand()*10;
   for(let j=0;j<6;j++){
    const a=i+j*TAU/6;
    line(c,'#e8ffff99',.65,[x,y,x+r*cos(a),y+r*sin(a)]);
   }
  }
  for(let side=0;side<4;side++){
   c.fillStyle=linear(c,0,0,0,35,'#ecffffef','#9fe2ff69','#84defe00');
   c.fillRect(0,0,192,35);
   for(let i=0;i<16;i++){
    const x=12*i,tip=x+rand()*24-6,y=9+rand()*26;
    poly(c,'#d7fbff65',[x,0,tip,y,x+12,0]);
    line(c,'#f2ffffaf',.6,[x,0,tip,y]);
   }
   c.translate(192,0);c.rotate(Math.PI/2);
  }
  return firstIce=c.canvas;
 }
 function frost(c,w,h,progress,time=0){
  if(w<=0||h<=0)return;
  const p=clamp(progress);
  prepareFrost(w,h);
  const fade=!frostCache?0:frostCache.fadeStart===null?1:clamp((now()-frostCache.fadeStart)/160);
  if(fade<1){
   c.save();c.globalAlpha=(1-fade)*(.46+.4*p);
   c.drawImage(initialFrost(),0,0,w,h);c.restore();
   if(!fade)return;
  }else frostCache.fadeStart=null;
  const {sheet,cut,mask,w:sw,h:sh}=frostCache;
  // Only the soft eroding edge must be recomputed. Keep the crystals
  // fixed to the lens even while the angler's camera twists and surges.
  const step=Math.floor(p*600);
  if(step!==frostCache.step){
   frostCache.step=step;
   cut.save();cut.clearRect(0,0,sw,sh);cut.drawImage(sheet,0,0,sw,sh);
   // From the first frame leave some of the crystals over the line, too.
   // The frosted area and its density increase together until the gauge caps.
   cut.globalCompositeOperation='destination-out';
   mask.clearRect(0,0,256,256);
   const radius=.96-.46*p;
   const g=mask.createRadialGradient(128,128,(radius-.29)*128,128,128,radius*128);
   g.addColorStop(0,'#000');g.addColorStop(.74,'#0004');g.addColorStop(1,'#0000');
   cut.globalAlpha=.70-.22*p;
   mask.fillStyle=g;mask.fillRect(0,0,256,256);cut.drawImage(mask.canvas,0,0,sw,sh);
   cut.restore();
  }
  c.save();c.globalAlpha=fade*(.54+.30*p);c.drawImage(cut.canvas,0,0,w,h);
  if(time>0)for(let j=0;j<35;j++){
   const x=(.14+j*.75488)%1,y=(.03+j*.38197)%1;
   if((x-.5)**2+(y-.5)**2<.43*(1-p)**1.52)continue;
   const pulse=sin(time*1.7+j*4.575)**12;
   if(pulse>.1)glint(c,x*w,y*h,Math.min(w,h)*.021,fade*pulse*clamp(p*4));
  }
  c.restore();
 }
 root.GlacierScene={draw,frost};
})(typeof window==='object'?window:globalThis);
