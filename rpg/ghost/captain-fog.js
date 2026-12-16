// A bank of sea mist catches the light along its curling upper edge.
// Build the density field once during the captain's approach. Each frame
// thereafter is just a few translucent, independently drifting canvas draws.
const CaptainFog=(()=>{
 let mist,prepare,wasRunning,onset,stop,release,side,last;
 function reset(){
  wasRunning=false;onset=stop=last=-1;release=0;side=-1;
 }
 reset();
 const clamp=n=>Math.min(1,Math.max(0,n));
 const ease=n=>{const t=clamp(n);return t*t*(3-2*t)};
 function texture(){
  const w=448,h=224,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d'),pixels=g.createImageData(w,h),a=pixels.data;
  const field=new Float32Array(256*256);
  let seed=72891;
  for(let i=0;i<field.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   field[i]=seed/4294967296-.5;
  }
  function noise(x,y){
   const ix=Math.floor(x),iy=Math.floor(y);
   const u=x-ix,v=y-iy,tx=u*u*(3-2*u),ty=v*v*(3-2*v);
   const l=ix&255,r=(ix+1)&255,b=(iy&255)<<8,t=((iy+1)&255)<<8;
   const low=field[b+l]*(1-tx)+field[b+r]*tx;
   return low+(field[t+l]*(1-tx)+field[t+r]*tx-low)*ty;
  }
  let next=0;
  // Warm up over 28 otherwise idle frames, without rerolling the texture.
  return function advance(running){
   const end=running?h:Math.min(next+8,h);
   for(let j=next;j<end;j++){
    const v=j/h;
    for(let i=0;i<w;i++){
     const u=i/w,k=(j*w+i)*4;
     const x=u*6.3,y=v*3.1;
     const drift=noise(x*.73+4,y+11),lift=noise(x+17,y*.8+4);
     const dx=x+.73*drift,dy=y+.84*lift;
     const n=noise(dx,dy)+.55*noise(dx*2.1,dy*2.2)+.27*noise(dx*4.3,dy*4.5)
      +.13*noise(dx*8.9,dy*9)+.06*noise(dx*18,dy*19);
     const crest=.33+.13*Math.sin(u*9+2)+.2*lift-.23*n;
     const edge=ease(u*5)*ease((1-u)*4)*ease(v*7)*ease((1-v)*4.5);
     const veil=ease((v-crest+.16)/.36)*ease((.94-v+.13*n)/.33);
     const light=clamp(.4+.73*n+.34*drift+(.61-v)*.83);
     a[k]=116+117*light;a[k+1]=170+82*light;a[k+2]=199+56*light;
     a[k+3]=255*edge*veil*clamp(.58+.72*n+.21*lift);
    }
   }
   next=end;
   if(next===h){
    g.putImageData(pixels,0,0);
    mist=canvas;prepare=null;
   }
  };
 }
 function draw(ctx,w,h,age,running,reduced){
  if(age<last)reset();
  last=age;
  if(!mist){prepare??=texture();prepare(running)}
  if(running&&!wasRunning){onset=age;side=-side}
  const elapsed=age-onset;
  const rise=ease(elapsed/(reduced?.12:.64));
  if(!running&&wasRunning){stop=age;release=rise}
  wasRunning=!!running;
  const alpha=running?rise:release*(1-ease((age-stop)/.37));
  if(alpha<=0)return;
  const t=reduced?0:elapsed,up=reduced?1:1-(1-clamp(elapsed/.95))**3;
  const wide=w>h,thickness=h*(wide?.63:.51);
  const base=h*(.54+(1-up)*.28);
  ctx.save();
  if(side<0){ctx.translate(w,0);ctx.scale(-1,1)}
  const opacity=ctx.globalAlpha*alpha;
  function bank(x,y,width,height,weight){
   ctx.globalAlpha=opacity*weight;
   ctx.drawImage(mist,w*(x-width*.5),base+h*y-height*.5,width*w,height);
  }
  bank(.31+.062*Math.sin(.54*t),-.011-.034*Math.sin(.75*t),.96,thickness,.88);
  bank(.48-.085*Math.sin(.38*t+.7),.023+.03*Math.cos(.84*t),.68,thickness*.77,.69);
  ctx.translate(w,0);ctx.scale(-1,1);
  bank(.09+.057*Math.cos(.47*t),.078+.029*Math.sin(.78*t),.76,thickness*.83,.76);
  ctx.restore();
 }
 return {draw,reset};
})();
