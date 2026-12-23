'use strict';
// These are garment layers. The game continues to use each hero's own art,
// sprite dimensions, grips, wing anchors and animation frames.
const SoulOutfit=(()=>{
 // Per-pose tailoring marks in the same units as GlacierTailor.patterns.
 // Shoulder x/y, shoulder span, belt x/y, hem x/y, hem span.
 // Entries are front, back, then the four seaward poses.
 const marks={
  nami:[
   [97,112,82,98,198,98,451,190],[109,98,70,108,188,110,434,207],
   [72,87,55,68,146,67,320,130],[78,99,51,64,159,67,319,129],
   [69,80,55,64,144,68,318,131],[65,86,52,61,144,69,316,129]
  ],
  robin:[
   [91,87,93,91,187,89,425,179],[115,76,73,113,178,81,409,170],
   [68,76,68,68,147,68,308,124],[65,77,67,63,152,69,309,125],
   [63,69,66,64,146,66,303,124],[59,77,65,55,147,60,306,116]
  ],
  sanji:[
   [100,95,135,101,239,101,416,189],[53,74,103,66,191,65,401,127],
   [62,65,83,63,155,63,302,120],[57,74,82,57,157,61,302,118],
   [57,65,84,62,152,63,300,120],[52,69,81,59,152,63,303,117]
  ],
  luffy:[
   [116,109,121,116,231,116,410,197],[98,89,82,118,188,117,380,200],
   [71,79,68,76,155,74,293,137],[69,90,69,72,165,73,296,136],
   [64,80,69,70,152,72,294,136],[57,86,68,68,154,72,293,137]
  ],
  zoro:[
   [121,94,149,121,220,121,405,212],[124,78,132,151,193,145,377,249],
   [84,66,97,87,151,84,293,154],[80,73,97,83,159,84,295,154],
   [76,66,97,76,151,80,291,154],[100,78,94,84,151,83,290,154]
  ],
  usopp:[
   [117,102,120,117,206,117,400,199],[153,93,98,153,184,156,376,235],
   [86,97,81,87,164,84,299,144],[79,106,79,81,170,78,302,141],
   [76,95,76,87,163,84,297,145],[79,107,73,92,166,86,297,145]
  ],
  chopper:[
   [117,165,87,118,219,118,270,116],[81,141,81,99,199,87,258,134],
   [119,180,84,119,252,119,318,148],[119,185,86,116,251,113,317,148],
   [131,173,84,136,242,128,312,149],[111,180,83,109,246,106,315,145]
  ]
 };
 const layers={},painters=new Map();
 let loading,decoded=false;
 function ready(){
  if(!loading)loading=Promise.all(['bodice','skirt','armor','cape'].map(async name=>{
   const image=new Image();
   try{
    image.src='rpg/souls/'+name+'.webp';
    await image.decode();
    layers[name]=image;
   }catch{/* Keep the underlying fabric if an image cannot be loaded. */}
  })).then(()=>{decoded=true});
  return loading;
 }
 // Fit the folds between shoulder, belt and hem without distorting the
 // character underneath. Only garment pixels are resampled, once per atlas.
 function drape(ctx,img,rows,scale){
  if(!img)return;
  const w=img.naturalWidth,h=img.naturalHeight;
  for(let j=1;j<rows.length;j++){
   const [a,y0,x0,w0]=rows[j-1],[b,y1,x1,w1]=rows[j];
   const step=(b-a)*h/((y1-y0)*scale);
   for(let i=Math.round(y0*scale);i<Math.round(y1*scale);i++){
    const t=Math.max(0,(i/scale-y0)/(y1-y0)),width=w0+(w1-w0)*t,x=x0+(x1-x0)*t;
    ctx.drawImage(img,0,(a+(b-a)*t)*h,w,step,x-width/2,i/scale,width,1/scale);
   }
  }
 }
 function dress(ctx,hero,view,count){
  const pattern=GlacierTailor.patterns[view][hero],cast=view==='cast',front=view==='front';
  const width=pattern[0],height=cast?360:pattern[1],paths=pattern.slice(cast?1:2);
  const ivory=hero==='nami'||hero==='robin';
  const w=ctx.canvas.width,h=ctx.canvas.height,cell=w/count,sx=cell/width,sy=h/height;
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const stencil=mask.getContext('2d');
  stencil.scale(sx,sy);
  for(let j=0;j<count;j++){
   stencil.fill(new Path2D(paths[j]),view==='back'?'nonzero':'evenodd');
   if(cast){
    const [gx,gy]=BabaArt.poses[hero][j].grip;
    stencil.save();stencil.globalCompositeOperation='destination-out';
    stencil.beginPath();stencil.arc(gx*width,gy*height,.026*height,0,2*Math.PI);stencil.fill();
    stencil.restore();
   }
   stencil.translate(width,0);
  }
  const cloth=stencil.getImageData(0,0,w,h).data;
  const before=ctx.getImageData(0,0,w,h),base=before.data;
  const poses=marks[hero].slice(front?0:cast?2:1);
  // Underlayers are tinted only inside the existing clothing seams. Exclude
  // the original hat and hair even where other sets have a matching hat.
  for(let j=0;j<count;j++){
   const top=Math.ceil(poses[j][1]*sy);
   for(let y=top;y<h;y++)for(let x=j*cell;x<(j+1)*cell;x++){
    const i=(y*w+x)*4;
    if(!base[i+3]||!cloth[i+3])continue;
    const r=base[i],g=base[i+1],b=base[i+2];
    if(r>158&&g>96&&b>54&&r>g*1.11&&g>b*1.07&&b>g*.51&&(!ivory||y<poses[j][4]*sy||y>poses[j][6]*sy))continue;
    const l=(r*.36+g*.45+b*.19),a=cloth[i+3]/255;
    const v=ivory?Math.min(252,1.36*l+49):Math.min(235,l*.75+14);
    base[i]+=a*(v-r);base[i+1]+=a*(v*(ivory?.91:.74)-g);base[i+2]+=a*(v*(ivory?.75:.57)-b);
   }
  }
  ctx.putImageData(before,0,0);
  for(let j=0;j<count;j++){
   const [x,y,span,bx,by,hx,hy,hem]=poses[j],length=by-y;
   ctx.save();ctx.translate(j*cell,0);ctx.scale(sx,sy);
   ctx.beginPath();ctx.rect(0,y,width,height-y);ctx.clip();
   if(cast){
    const [gx,gy]=BabaArt.poses[hero][j].grip;
    ctx.beginPath();ctx.rect(0,0,width,height);
    ctx.moveTo(gx*width+.026*height,gy*height);
    ctx.arc(gx*width,gy*height,.026*height,0,2*Math.PI);ctx.clip('evenodd');
   }
   if(ivory){
    ctx.globalCompositeOperation='source-atop';
    drape(ctx,layers.bodice,[[0,y,x,span],[.49,y+length*.49,(x+bx)/2,span*.99],[1,by+6,bx,span*.93]],sy);
    ctx.globalCompositeOperation='source-over';
    const belt=span*.74;
    drape(ctx,layers.skirt,[[0,by-4,bx-belt*.08,belt*4.2],[.12,by+length*.38,bx-belt*.08,belt*3.95],
     [.31,by+(hy-by)*.31,bx,hem*1.59],[.58,by+(hy-by)*.58,(bx+hx)/2,hem*1.22],[1,hy,hx,hem]],sy);
   }else{
    if(front)ctx.globalCompositeOperation='destination-over';
    drape(ctx,layers.cape,[[0,y,x-span*.09,span*1.86],[.47,by,bx-span*.05,span*1.52],[1,hy,hx,hem]],sy);
    if(front){
     ctx.globalCompositeOperation='source-over';
     drape(ctx,layers.armor,[[0,y,x,span],[.56,by,bx,span*1.08],[1,by+length*.83,bx,span*1.06]],sy);
    }
   }
   ctx.restore();
  }
  // Keep hair over the shoulders and the original arms, hands and rod grip
  // over the garment. Below the hips the dress and cape may flare freely.
  const result=ctx.getImageData(0,0,w,h),out=result.data;
  for(let j=0;j<count;j++){
   const [x,y,span,bx,by]=poses[j],end=Math.min(h,Math.ceil((by+span*.8)*sy));
   for(let row=Math.floor(y*sy);row<end;row++)for(let col=0;col<cell;col++){
    const i=(row*w+j*cell+col)*4;
    if(base[i+3]<32||cloth[i+3]>127)continue;
    const dy=row/sy-by,offset=Math.abs(col/sx-(dy>=0?bx:bx+(x-bx)*dy/(y-by)));
    if(ivory){
     if(dy>0&&offset<span*.59)continue;
    }else{
     if(dy>span*.3&&!front)continue;
     const hair=hero==='usopp'&&!front&&row/sy<y+span*.28&&base[i]<115;
     if(offset<span*.34&&!hair)continue;
    }
    out[i]=base[i];out[i+1]=base[i+1];out[i+2]=base[i+2];out[i+3]=base[i+3];
   }
  }
  ctx.putImageData(result,0,0);
 }
 function dyeFor({hero,front,original,inStrip}){
  if(!marks[hero])return;
  ready();
  const view=front?'front':original?'back':'cast',count=view==='cast'&&inStrip?4:1;
  // Changing the callback once after decoding invalidates the temporary tint.
  const key=hero+'/'+view+'/'+count+'/'+decoded;
  if(!painters.has(key))painters.set(key,ctx=>dress(ctx,hero,view,count));
  return painters.get(key);
 }
 return {ready,dyeFor};
})();
