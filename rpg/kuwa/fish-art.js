// Differentiate Kuwa's reef and open-water fish without replacing the original
// island art. Each material has its own cache key. No sprites load on startup.
const KuwaFish=(()=>{
 const palette=[[255,102,126],[255,166,62],[255,224,79],[87,226,146],[57,223,248],[95,147,255],[190,109,255]];
 function finish(canvas,img,portrait){
  const w=canvas.width=img.naturalWidth,h=canvas.height=img.naturalHeight;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0);
  const pixels=ctx.getImageData(0,0,w,h),d=pixels.data;
  // Curve the bands along the flank. Preserve the original alpha, markings,
  // dark pupil and lightest highlights. Tint midtones most strongly.
  const phase=(portrait*.61803398875%1)*palette.length;
  const slope=portrait%2===0?1:-1;
  const wave=Array.from({length:w},(_,x)=>phase+7.8*x/w+.42*Math.sin(10*x/w+phase));
  for(let y=0,p=0;y<h;y++){
   const v=y/h-.5;
   const shift=v*(2.65*slope+4*v)+.19*Math.sin(13*v+phase);
   for(let x=0;x<w;x++,p+=4){
    if(!d[p+3])continue;
    const light=(d[p]*.25+d[p+1]*.625+d[p+2]*.125)/255;
    const tone=(wave[x]+shift+7)%7,i=Math.floor(tone),blend=tone-i;
    const a=palette[i],b=palette[(i+1)%7];
    const scale=4*light*(1-light);
    for(let c=0;c<3;c++){
     const hue=a[c]+(b[c]-a[c])*blend;
     d[p+c]+=scale*((hue-147)*.62+15);
    }
   }
  }
  ctx.putImageData(pixels,0,0);
 }
 function register(data,sources,poses){
  for(const {name,portrait,power,color,note} of kuwaSpecies){
   const source='rpg/island/fish/'+String(portrait).padStart(3,'0')+'.webp';
   const key=source+'?v=island-art-1#kuwa';
   const islandStyle=/가오리$|넙치$|가자미$/.test(name)?'flat':/곰치$|장어$/.test(name)?'eel':
    /갈치$|학공치$/.test(name)?'ribbon':/바리$|능성어$|그루퍼$/.test(name)?'grouper':
    /만새기$|다랑어$|새치$|삼치$|부시리$|방어$|고등어$|날치$/.test(name)?'speed':'standard';
   data[name]={power,color,note,max:profiles[name][3],islandStyle};
   sources[name]=key;
   poses[key]=poses[source];
   fishArtClips.set(key,(canvas,img)=>finish(canvas,img,portrait));
  }
 }
 let flash;
 // A moving strip of interference colour on the landed catch only. The mask
 // and the flash share one reusable small canvas even for a double catch.
 function shimmer(ctx,sprite,x,y,width,height,time){
  if(!sprite?.naturalWidth||!sprite.dataset.landingArt?.endsWith('#kuwa'))return;
  if(!flash){
   flash=document.createElement('canvas');
   flash.width=256;flash.height=128;
  }
  const c=flash.getContext('2d'),t=(time*.46)%1;
  if(t>.9)return;
  const edge=t*430-85;
  c.clearRect(0,0,256,128);
  c.drawImage(sprite,0,0,256,128);
  c.globalCompositeOperation='source-in';
  const g=c.createLinearGradient(edge-47,0,edge+43,34);
  g.addColorStop(0,'rgba(255,151,250,0)');
  g.addColorStop(.28,'rgba(255,199,115,.19)');
  g.addColorStop(.5,'rgba(255,254,235,.44)');
  g.addColorStop(.68,'rgba(53,235,255,.23)');
  g.addColorStop(1,'rgba(129,162,255,0)');
  c.fillStyle=g;c.fillRect(0,0,256,128);
  c.globalCompositeOperation='source-over';
  ctx.drawImage(flash,x,y,width,height);
 }
 return {register,shimmer};
})();
