// Each illustration is registered on the actual grip, thumb pad or crank pin.
// The template rod and reel have been removed from the transparent artwork.
const GripArt = (() => {
 const registrations = {
  robin:{"spin":[256.0,160.8,63.03,2.26576,477,633,252.3,-0.0138],"bait":[256.0,31.8,154.19,0.0034,435,633,241.8,0.0767],"knob":[256.0,14.5,134.46,0.90697,429,633,186.5,0.3584]},
  nami:{"spin":[256.0,204.8,79.06,2.23568,492,633,277.1,-0.2034],"bait":[256.0,26.4,129.04,-0.2267,433,633,253.2,0.0222],"knob":[256.0,10.7,130.56,0.87187,428,633,201.7,0.2596]},
  zoro:{"spin":[256.0,162.9,61.93,2.38892,478,633,232.6,0.1442],"bait":[256.0,23.2,142.13,-0.03466,432,633,259.0,0.0128],"knob":[256.0,8.8,121.05,0.84835,427,633,192.6,0.3186]},
  sanji:{"spin":[256.0,187.4,63.05,2.27819,486,633,256.8,-0.0498],"bait":[256.0,25.6,134.17,0.03731,418,612,268.2,-0.0228],"knob":[256.0,16.8,140.16,0.88718,430,633,203.9,0.2517]},
  luffy:{"spin":[256.0,199.3,72.37,2.31439,490,633,266.6,-0.1284],"bait":[256.0,33.7,159.38,0.06352,435,633,241.8,0.0647],"knob":[256.0,4.1,146.11,0.89925,425,633,211.1,0.216]},
  usopp:{"spin":[256.0,183.0,66.89,2.34731,485,633,250.5,0.0321],"bait":[256.0,20.3,153.83,0.00645,431,633,263.4,-0.0312],"knob":[256.0,153.7,141.63,0.57591,475,633,236.8,0.077]},
  chopper:{hoofRod:[256,84,208,0,465,627,254,0],hoofKnob:[256,84,163,0,465,627,256,0]}
 };
 const columns = {spin:0,bait:1,knob:2,back:3,knobLeft:4,spinLeft:5,hoofRod:0,hoofKnob:1};
 const cellWidth=512;
 // In this frame the handle runs vertically down the palm. Register the
 // fingertips and thumb independently on either side of its centreline.
 // The lower contour follows the actual nails and little finger of each cel.
 const poses={
  robin:{grasp:65,thumb:23,curl:0,
   skin:'#db9673',shade:'#9e593e',ink:'#482318',
   fingers:'L109 -150 L108 52',edge:'107 77 Q140 103 137 145 Q131 193 57 188 Q110 213 98 262 Q85 317 25 304 C-66 296 -177 283 -226 264 Q-302 239 -300 162',
   side:'L117 -164 L120 33 Q156 107 159 157 L97 339',
   heel:'Q-299 395 -80 427 L129 490'},
  sanji:{grasp:69,thumb:16,curl:.02,
   skin:'#d89369',shade:'#995435',ink:'#46231a',
   fingers:'L122 -120 L124 30',edge:'123 42 Q161 92 133 136 Q116 167 60 166 Q124 209 93 260 Q66 303 -3 292 L-170 269 Q-290 249 -314 174',
   side:'L140 -165 L135 18 Q169 128 150 195 L103 336',
   heel:'Q-312 406 -73 436 L139 511'},
  nami:{grasp:48,thumb:15,curl:0,
   skin:'#d78d69',shade:'#a96146',ink:'#50251d',
   fingers:'L99 -131 L111 -23 Q143 10 128 108',edge:'69 115 Q125 125 100 175 Q78 219 -66 218 Q-258 221 -282 143',
   side:'L134 -151 L137 91 Q157 153 97 229 L44 299',
   heel:'Q-261 293 -63 309 Q14 318 128 380'},
  luffy:{grasp:116,thumb:26,curl:.19,
   skin:'#c6774f',shade:'#954625',ink:'#471b0e',
   fingers:'L129 -106 L133 11',edge:'132 12 Q204 22 199 74 Q198 110 146 124 Q199 145 159 202 Q141 233 90 239 L-97 266 Q-258 286 -290 204',
   side:'L154 -172 L161 -12 Q261 82 193 221 L110 351',
   heel:'Q-289 286 -109 348 L181 458'},
  zoro:{grasp:68,thumb:18,curl:.02,
   skin:'#c58056',shade:'#8b482b',ink:'#452013',
   fingers:'L98 -134 L98 26',edge:'97 32 Q144 56 135 107 Q129 133 94 147 Q149 166 128 211 Q107 249 -69 278 Q-209 304 -267 250 Q-308 216 -317 157',
   side:'L125 -108 L125 19 Q173 97 151 214 L40 343',
   heel:'Q-245 380 -90 369 Q42 353 144 439'},
  usopp:{grasp:67,thumb:10,curl:.04,
   skin:'#be7a46',shade:'#84401c',ink:'#482211',
   fingers:'L76 -110 L73 -5',edge:'78 8 Q156 22 144 63 Q136 94 78 108 Q144 113 124 157 Q111 203 -99 231 Q-259 241 -285 149',
   side:'L118 -160 L119 -9 Q199 60 153 200 L31 297',
   heel:'Q-249 307 -89 343 Q4 343 153 443'}
 };
 // Apply the clip in handle space, then return to the original cel coordinates
 // for drawing. Only the upper thumb and the curled fingers cross the shaft.
 function spinPlane(ctx,id,layer,scene){
  const [ax,ay,width,dir]=registrations[id].spin;
  const pose=poses[id];
  ctx.translate(ax,ay);ctx.rotate(dir-Math.PI/2);ctx.scale(width/190,width/190);
  ctx.translate(layer==='tips'?-pose.grasp:-pose.thumb,56);
  if(layer==='tips'){
   ctx.rotate(pose.curl);
   pose.tips??=new Path2D('M-465 -670 L35 -670 '+pose.fingers+' L'+pose.edge+' L-480 121 Z');
   pose.contour??=new Path2D('M'+pose.edge);
   ctx.strokeStyle=pose.ink;ctx.lineWidth=12;ctx.lineCap='round';ctx.stroke(pose.contour);
   ctx.clip(pose.tips);
  }else if(layer==='thumb'){
   pose.pad??=new Path2D('M41 -879 L401 -871 L370 -278 L104 -282 L51 -438 Z');
   ctx.clip(pose.pad);
  }else{
   pose.palm??=new Path2D('M-315 130 '+pose.heel+' L252 263 L286 8 L187 -423 Q-81 -416 -207 -447 L-341 -21 Z');
   // Leave room for the lengthened sleeve beyond the wrist on wide screens.
   pose.wrist??=new Path2D('M42 -830 L46 -392 '+pose.side+' L45 438 L-500 1100 L-500 30000 L30000 30000 L30000 -830 Z');
   const shade=ctx.createLinearGradient(-105,75,17,436);
   shade.addColorStop(0,pose.shade);shade.addColorStop(.84,pose.skin);shade.addColorStop(1,pose.shade);
   ctx.fillStyle=shade;ctx.fill(pose.palm);
   const light=BabaArt.lights[scene]||BabaArt.lights.fishing;
   ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha*=light.strength*.9;
   ctx.fillStyle=light.ambient;ctx.fill(pose.palm);ctx.restore();
   ctx.strokeStyle=pose.ink;ctx.lineWidth=9;ctx.stroke(pose.palm);
   ctx.clip(pose.wrist);
  }
  ctx.scale(190/width,190/width);ctx.rotate(Math.PI/2-dir);ctx.translate(-ax,-ay);
 }
 let currentHero,currentImage;
 function prepare(hero,bait=false){
  const id=Object.hasOwn(registrations,hero)?hero:'luffy';
  if(currentHero!==id){currentHero=id;currentImage=BabaArt.image('rpg/hands/cel/'+(id==='chopper'?'chopper-hooves':id)+'.webp');}
  if(bait&&id==='usopp')BabaArt.image('rpg/hands/cel/usopp-rod-palm.webp');
  BabaArt.ready(currentImage);
  return currentImage;
 }
 function marks(hero,kind){
  const pose=({back:'bait',knobLeft:'knob',spinLeft:'spin'})[kind]||kind;
  return (registrations[hero]||registrations.luffy)[pose];
 }
 function edgeDistance(value,direction,limit,margin){
  if(Math.abs(direction)<1e-6)return Infinity;
  return ((direction>0?limit+margin:-margin)-value)/direction;
 }
 function draw(ctx,hero,kind,at,size,rotation,flip,view,rightBait=false,behindRod=false){
  const {scene,sleeves}=view;
  const plainPalm=hero==='usopp'&&kind==='bait'&&!rightBait;
  const src=plainPalm?BabaArt.image('rpg/hands/cel/usopp-rod-palm.webp'):prepare(hero);
  if(!BabaArt.ready(src)||!Number.isFinite(size)||size<=0)return false;
  const [ax,ay,,,split,end,elbowX,drift]=marks(hero,kind);
  ctx.save();ctx.translate(...at);ctx.rotate(rotation);ctx.scale(flip*size,size);ctx.translate(-ax,-ay);
  const spin=kind==='spin'||kind==='spinLeft';
  const art=BabaArt.material(src,scene,.90,sleeves?.grip),column=plainPalm?0:columns[kind]*cellWidth;
  if(spin){
   if(!behindRod){
    for(const plane of ['tips','thumb']){
     ctx.save();spinPlane(ctx,currentHero,plane,scene);
     ctx.drawImage(art,column,0,cellWidth,split,0,0,cellWidth,split);
     ctx.restore();
    }
    ctx.restore();return true;
   }
   spinPlane(ctx,currentHero,'palm',scene);
  }
  if(kind==='back'){
   ctx.drawImage(art,column,0,cellWidth,split,0,0,cellWidth,split);ctx.restore();return true;
  }
  const m=ctx.getTransform(),dx=m.a*drift+m.c,dy=m.b*drift+m.d;
  const screenX=m.a*elbowX+m.c*split+m.e,screenY=m.b*elbowX+m.d*split+m.f;
  const margin=100*Math.hypot(m.a,m.b)+4;
  const reach=Math.min(edgeDistance(screenX,dx,ctx.canvas.width,margin),edgeDistance(screenY,dy,ctx.canvas.height,margin));
  const extension=Math.max(1,Number.isFinite(reach)?reach/(end-split):1);
  // Keep the visible wrist and sleeve sharp: stretch only the final edge of the arm.
  const tail=Math.min(64,Math.floor((end-split)*.45)),seam=end-tail;
  const extra=(end-split)*(extension-1);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  // The distal forearm can reach the screen boundary. The hand, wrist and
  // illustrated grip keep one rigid transform at every aspect ratio.
  ctx.save();ctx.translate(0,seam);ctx.transform(1,0,drift*extra/tail,1+extra/tail,0,0);
  ctx.drawImage(art,column,seam,cellWidth,tail,0,0,cellWidth,tail);ctx.restore();
  ctx.drawImage(art,column,0,cellWidth,seam+.5,0,0,cellWidth,seam+.5);ctx.restore();
  return true;
 }
 function hoof(ctx,kind,at,width,rotation,view){
  return draw(ctx,'chopper',kind,at,width/marks('chopper',kind)[2],rotation,1,view);
 }
 function rod(ctx,hero,at,axis,diameter,mirror,view,back=false){
  if(hero==='chopper')return !back&&hoof(ctx,'hoofRod',at,diameter*2.25,axis+(mirror?0:-Math.PI/2),view);
  const [, ,width,direction]=marks(hero,'spin'),flip=mirror?-1:1;
  const kind=hero==='usopp'&&mirror?'spinLeft':'spin';
  // The opened grip spans a wider part of the cel than a closed fist.
  return draw(ctx,hero,kind,at,diameter*.88/width,axis-(mirror?Math.PI-direction:direction),flip,view,false,back);
 }
 function palm(ctx,hero,at,axis,spoolHeight,view,back=false,rightBait=false){
  const [,,height,direction]=marks(hero,'bait');
  return draw(ctx,hero,back?'back':'bait',at,spoolHeight/height,rightBait?axis-direction:axis+direction,rightBait?1:-1,view,rightBait);
 }
 // Difference between the lit grip and the matching portrait skin after
 // .roomActor's sepia and brightness filters. Keep ink and deep shadows intact.
 const cabinSkin={
  robin:[-10,6,9],nami:[-10,9,18],sanji:[-13,-4,-1],
  luffy:[-10,7,14],zoro:[-5,5,9],usopp:[-6,14,29]
 };
 // Render at a fixed portrait scale so resizing needs no new pixel pass.
 const handSize=240,portraitHeight=2000;
 let cabinCache;
 function shadeCabinHand(ctx,hero,back){
  const [r,g,b]=cabinSkin[hero]||cabinSkin.luffy;
  let pixels;
  try{pixels=ctx.getImageData(0,0,handSize,handSize)}catch{return}
  const data=pixels.data;
  for(let i=0;i<data.length;i+=4){
   if(!data[i+3])continue;
   const skin=Math.max(0,Math.min(1,(data[i]-85)/145,(data[i]-data[i+2])/55));
   data[i]+=r*skin;data[i+1]+=g*skin;data[i+2]+=b*skin;
   // Feather only the small overlap with the portrait at the wrist.
   if(back){
    const x=((i/4)%handSize-handSize/2)/portraitHeight;
    const y=(Math.floor(i/4/handSize)-handSize/2)/portraitHeight;
    if(x<-.025&&y>0){
     const fade=Math.min(1,(-x-.025)/.014)*Math.min(1,y/.014);
     data[i+3]*=1-fade;
    }
   }
  }
  ctx.putImageData(pixels,0,0);
 }
 // Reuse the fight layers, with the portrait supplying the forearm and sleeve.
 function cabinLayer(hero,axis,back){
  const tile=document.createElement('canvas');
  tile.width=tile.height=handSize;
  const ctx=tile.getContext('2d'),h=portraitHeight;
  ctx.save();ctx.translate(handSize/2,handSize/2);
  if(back){
   // The wrist stays on the portrait even when the rod tilts inward.
   ctx.save();ctx.scale(h,h);ctx.beginPath();ctx.moveTo(-.039,.014);
   ctx.bezierCurveTo(-.033,.010,-.037,-.008,-.019,-.023);
   ctx.lineTo(.022,-.055);ctx.lineTo(.05,-.05);ctx.lineTo(.05,.042);ctx.lineTo(-.003,.036);
   ctx.bezierCurveTo(-.029,.029,-.034,.026,-.039,.014);
   ctx.closePath();ctx.restore();ctx.clip();
  }
  ctx.rotate(axis+Math.PI);ctx.scale(1,-1);
  rod(ctx,hero,[0,0],0,h*.0155,false,{scene:'cabin'},back);
  ctx.restore();
  shadeCabinHand(ctx,hero,back);
  return tile;
 }
 function cabinRod(ctx,hero,x,y,axis,h,back){
  // The aura repaints frequently, but it never changes the hand lighting.
  if(cabinCache?.hero!==hero||cabinCache.axis!==axis)cabinCache={hero,axis};
  const tile=cabinCache[back?'palm':'fingers']??=cabinLayer(hero,axis,back);
  const size=handSize*h/portraitHeight;
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(tile,x-size/2,y-size/2,size,size);ctx.restore();
 }
 function knob(ctx,hero,at,width,mirrored,view,roll=0,rightBait=false){
  if(hero==='chopper')return hoof(ctx,'hoofKnob',at,width*.72,(rightBait?-.64:mirrored?-1.03:.66)+roll,view);
  const [,,diameter,direction]=marks(hero,'knob');
  return draw(ctx,hero,hero==='usopp'&&!rightBait?'knobLeft':'knob',at,width/diameter,(mirrored?-direction:direction)+roll,mirrored?-1:1,view,rightBait);
 }
 return {prepare,rod,cabinRod,palm,knob,hoof};
})();
