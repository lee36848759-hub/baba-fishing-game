'use strict';
// All coordinates follow the current sprite cell. Each pose needs just one
// small alpha read, regardless of the camera zoom, character size or lift.
// Each set owns its tinted pose cache and lazily built particle textures.
function createSetAura(tone){
 const platinum=tone==='platinum',crimson=tone===true;
 const {min,max,sin,cos,PI,floor,round,exp}=Math;
 const frames=new WeakMap(),rows=192,pad=29;
 const glintColors=platinum?['#fffef5','#ffeaca','#bfdbff9b','#829dff00']:
  crimson?['#fff1e6','#ff9a83','#ff271582','#ff071100']:['#e6fff5','#88ffca','#03ff9d82','#00ff7900'];
 const glowColors=platinum?['#fff3d9d0','#f6faff9f','#bed7fa60','#afcffe00']:
  crimson?['#ffd0bced','#ff3325bf','#fc0b1976','#e5001900']:['#bdffdbed','#25ffacbf','#03ef8076','#00dc7200'];
 let textures;
 function surface(w,h){
  const tile=typeof document!=='undefined'&&document.createElement?document.createElement('canvas'):
   typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null;
  if(!tile?.getContext)return;
  tile.width=w;tile.height=h;
  return tile;
 }
 function trace(img,frame,sw){
  const sh=img.naturalHeight||img.height;
  if(!(sw>0&&sh>0)||img.complete===false)return;
  const width=max(1,min(240,round(rows*sw/sh))),w=width+2*pad,h=rows+2*pad;
  const tile=surface(w,h),c=tile?.getContext('2d');
  if(!c?.getImageData)return;
  let pixels;
  try{
   c.drawImage(img,frame*sw,0,sw,sh,pad,pad,width,rows);
   pixels=c.getImageData(0,0,w,h);
  }catch{return}
  const data=pixels.data,dist=new Uint16Array(w*h).fill(1024);
  const left=new Float32Array(rows),right=new Float32Array(rows);
  let first=rows,last=-1;
  for(let y=0;y<rows;y++){
   let a=width,b=-1;
   for(let x=0,i=(y+pad)*w+pad;x<width;x++,i++){
    if(data[i*4+3]<72)continue;
    dist[i]=0;a=min(x,a);b=x;
   }
   if(b<0)continue;
   first=min(y,first);last=y;
   left[y]=a/width-.5;right[y]=(b+1)/width-.5;
  }
  if(last<0)return;
  // A two-pass distance transform gives even light around fingers, hair
  // and open spaces between limbs without a per-frame blur filter.
  for(let y=1;y<h-1;y++)for(let x=1,i=w*y+1;x<w-1;x++,i++)
   dist[i]=min(dist[i],dist[i-1]+3,dist[i-w]+3,dist[i-w-1]+4,dist[i-w+1]+4);
  for(let y=h-2;y>0;y--)for(let x=w-2,i=w*y+x;x>0;x--,i--)
   dist[i]=min(dist[i],dist[i+1]+3,dist[i+w]+3,dist[i+w+1]+4,dist[i+w-1]+4);
  // A hot inner rim, a saturated band just outside it and a soft falloff.
  const ramp=new Uint8ClampedArray(3*pad*4);
  for(let i=0;i<3*pad;i++){
   const d=i/3,hot=exp(-d*d*.126);
   const bright=205+50*exp(-d*d*.0044);
   ramp[i*4]=platinum?183+72*hot:crimson?bright:175*hot;
   ramp[i*4+1]=platinum?210+42*hot:crimson?178*hot+29*exp(-d*.21):bright;
   ramp[i*4+2]=platinum?255-31*hot:crimson?25+140*hot:101+122*hot+31*exp(-d*.14);
   ramp[i*4+3]=150*exp(-d*d*.026)+141*exp(-d*d*.0058);
  }
  const rgb=new Uint32Array(ramp.buffer),out=new Uint32Array(data.buffer,data.byteOffset,w*h);
  for(let i=0;i<out.length;i++)out[i]=rgb[dist[i]]||0;
  c.putImageData(pixels,0,0);
  return {tile,width,left,right,first,last};
 }
 function contour(img,frame,sw){
  if(!img||img.complete===false)return;
  let cache=frames.get(img);
  const url=img.currentSrc||img.src;
  if(!cache||cache.url!==url||cache.sw!==sw){
   cache={url,sw,cells:[]};frames.set(img,cache);
  }
  if(cache.cells[frame]===undefined)cache.cells[frame]=trace(img,frame,sw)||null;
  return cache.cells[frame];
 }
 function makeTextures(){
  const spark=surface(48,48),stream=surface(88,152);
  const a=spark?.getContext('2d'),b=stream?.getContext('2d');
  if(!a||!b?.createImageData)return {};
  const g=a.createRadialGradient(24,24,0,24,24,24);
  g.addColorStop(0,'#ffffff');g.addColorStop(.14,glintColors[0]);
  g.addColorStop(.2,glintColors[1]);g.addColorStop(.34,glintColors[2]);g.addColorStop(1,glintColors[3]);
  a.fillStyle=g;a.fillRect(0,0,48,48);
  // Taper two curling strands from one broad base towards a split tip.
  const pixels=b.createImageData(88,152),d=pixels.data;
  for(let y=0,k=0;y<152;y++){
   const v=1-y/151,fade=sin(PI*v),bend=sin(7*v-1.1)*.14;
   for(let x=0;x<88;x++,k+=4){
    const dx=(x/87-.5-bend)/(.07+.19*(1-v));
    const ribbon=exp(-dx*dx*1.9),glint=exp(-dx*dx*29);
    const curl=dx+sin(6*v)*1.05;
    const split=exp(-curl*curl*18)*fade;
    const light=glint+split;
    d[k]=platinum?187+66*light:crimson?255:75*light;
    d[k+1]=platinum?210+37*light:crimson?13+104*light:255;
    d[k+2]=platinum?255-24*light:crimson?23+53*light:125+65*light;
    d[k+3]=fade*(112*ribbon+100*glint+88*split+39*exp(-dx*dx*.8));
   }
  }
  b.putImageData(pixels,0,0);
  return {spark,stream};
 }
 function draw(ctx,x,top,width,height,time,reduce=false,alpha=1,img,frame=0,sw=img?.naturalWidth||img?.width){
  if(!(width>0&&height>0&&alpha>0))return;
  const mask=contour(img,frame,sw),t=reduce?.72:time||0;
  const pulse=.92+.075*sin(t*2.66),unit=min(height,width*2.4);
  const opacity=ctx.globalAlpha*min(1,alpha);
  const {spark,stream}=textures??=makeTextures();
  ctx.save();ctx.translate(x,top);ctx.globalAlpha=opacity*pulse;
  if(mask){
   const dx=pad*width/mask.width,dy=pad*height/rows;
   ctx.drawImage(mask.tile,-width*.5-dx,-dy,width+2*dx,height+2*dy);
  }else{
   ctx.save();ctx.translate(0,height*.5);ctx.scale(width*.76,height*.71);
   const g=ctx.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,glowColors[0]);g.addColorStop(.42,glowColors[1]);
   g.addColorStop(.66,glowColors[2]);g.addColorStop(1,glowColors[3]);
   ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  if(stream&&spark){
   for(let i=0;i<48;i++){
    const wisp=i<14,side=i%2?-1:1;
    const seed=(i+.5)*.618034,phase=seed-floor(seed);
    const q=phase+t*(wisp?.39:.255)*(1+.24*sin(i*9)),age=q-floor(q);
    const life=sin(PI*age),sway=sin(t*2.5+i*7.6);
    const anchor=(i+.5)*.282691,y0=anchor-floor(anchor);
    const row=mask?floor(mask.first+(mask.last-mask.first)*y0):0;
    const edge=mask?(side>0?mask.right[row]:mask.left[row]):side*Math.sqrt(y0*(1-y0));
    const u=edge*width+side*unit*(.012+age*(wisp?.041:.135)+.024*sway);
    const v=(mask?row/rows:y0)*height-unit*age*(wisp?.108:.226);
    if(wisp){
     const length=unit*(.115+.071*phase+.075*age),span=unit*(.077+.045*phase);
     ctx.globalAlpha=opacity*life*(.56+.28*phase);
     ctx.save();ctx.translate(u,v);ctx.scale(side,1);ctx.rotate(.10+.16*sway);
     ctx.drawImage(stream,-span*.5,-length*.82,span,length);ctx.restore();
    }else{
     const radius=unit*(.009+.028*phase*phase);
     ctx.globalAlpha=opacity*life*(.82+.18*cos(i*2.9+t*6));
     ctx.drawImage(spark,u-radius,v-radius,2*radius,2*radius);
    }
   }
  }
  ctx.restore();
 }
 return {draw};
}
const PoseidonAura=createSetAura(false);
const CaptainAura=createSetAura(true);
const PlatinumAura=createSetAura('platinum');
