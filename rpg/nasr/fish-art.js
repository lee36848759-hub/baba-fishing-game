// These paintings keep the original scale marks, linework and jaw anchors.
// A shared cool undertone, individual flank colour and warm reflected light
// pull the five source palettes together. Only paint once on first display.
function finishNasrPortrait(canvas,image,color){
 const w=canvas.width=image.naturalWidth,h=canvas.height=image.naturalHeight;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(image,0,0);
 const pixels=ctx.getImageData(0,0,w,h),d=pixels.data;
 const rgb=parseInt(color.slice(1),16);
 const r=rgb>>16,g=rgb>>8&255,b=rgb&255,mid=.25*r+.625*g+.125*b;
 for(let y=0,p=0;y<h;y++){
  const v=y/h;
  const warmth=Math.max(0,Math.min(1,(v-.38)*3.2));
  // Back and belly are shaded against the sky and the hull respectively.
  const red=.82*(r-mid)-21+35*warmth;
  const green=.82*(g-mid)+4;
  const blue=.82*(b-mid)+21-32*warmth;
  for(let x=0;x<w;x++,p+=4){
   if(!d[p+3])continue;
   const l=.25*d[p]+.625*d[p+1]+.125*d[p+2];
   // Preserve ink outlines, pupils and specular highlights at both extremes.
   const body=l*(255-l)/16256.25;
   d[p]+=body*(red+.47*(l-d[p]));
   d[p+1]+=body*(green+.47*(l-d[p+1]));
   d[p+2]+=body*(blue+.47*(l-d[p+2]));
  }
 }
 ctx.putImageData(pixels,0,0);
}

// Register after the source atlases. Use the normal clip cache so the journal,
// inventory and catch animation display the same portrait at every resolution.
function registerNasrFish(data,art,poses){
 for(const {name,portrait,power,color,note,number,islandStyle,boss} of nasrSpecies){
  data[name]={power,color,note,number,islandStyle,max:profiles[name][3]};
  if(boss){
   art[name]='rpg/nasr/zahhak.webp';
   poses[art[name]]=[.5,.08,0,1];
   continue;
  }
  const source='rpg/'+portrait.replace('/','/fish/')+'.webp';
  const key=source+'?v=nasr-1#nasr';
  art[name]=key;
  poses[key]=poses[source];
  fishArtClips.set(key,(canvas,image)=>finishNasrPortrait(canvas,image,color));
 }
}
