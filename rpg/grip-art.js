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
 // In the spinning poses the original handle was cut out between the thumb
 // and the curled fingers. Close the hand behind the actual blank, in the
 // same 512px cell as the foreground. The heel extends farther on open poses.
 const palms={
  sanji:{shade:'#995435',skin:'#d9966d',outline:'#46231a',
   back:'M307 28 Q341 65 367 110 L387 202 238 306 157 211 Z'},
  robin:{shade:'#9e5b43',skin:'#e5a98a',outline:'#482318',
   back:'M301 25 Q341 65 367 110 L364 194 230 289 154 200 Z'},
  nami: {shade:'#a96146',skin:'#e5a181',outline:'#50251d',back:'M308 30 Q341 65 367 110 L362 235 306 351 217 337 164 207 Z'},
  luffy:{shade:'#954625',skin:'#cb8052',outline:'#471b0e',back:'M308 44 Q341 65 367 110 L376 254 243 315 179 191 Z'},
  zoro: {shade:'#8b482b',skin:'#c48154',outline:'#452013',back:'M305 28 Q341 65 367 110 L358 214 238 269 179 154 Z'},
  usopp:{shade:'#84401c',skin:'#bd7742',outline:'#482211',back:'M313 22 Q341 65 367 110 L367 217 226 286 174 157 Z'}
 };
 // Bend the thumb over the index knuckle in the spinning cells only.
 // Thumb base height, fingertip height, horizontal scale and cel colours.
 const thumbs={
  robin:[115,210,1,'#fbc5a4','#d08e6c','#ffc6b2'],
  sanji:[82,205,1.03,'#fbc298','#d89369','#fac3ac'],
  nami:[61,212,1.01,'#fbc097','#d78d69','#fcbfa3'],
  luffy:[56,204,1.02,'#fbb17c','#c6774f','#fbbb96'],
  zoro:[96,204,1.02,'#f6b27f','#c58056','#f8b98c'],
  usopp:[94,192,1.05,'#f2ac6c','#b57343','#f3b47a']
 };
 function closeGrip(p,hero,column){
  const [top,tip,width,skin,shade,nail]=thumbs[hero],ink=palms[hero].outline;
  p.save();
  p.transform(0,1,-1,0,column+cellWidth,0);
  p.save();
  p.beginPath();p.moveTo(0,0);p.lineTo(210,0);p.lineTo(210,top+9);
  p.lineTo(137,top+32);p.lineTo(89,146);p.lineTo(0,146);p.closePath();
  p.clip();p.clearRect(0,0,210,180);p.restore();
  const paint=(path,color)=>{p.fillStyle=color;p.fill(new Path2D(path))};
  const line=(path,color,weight)=>{p.strokeStyle=color;p.lineWidth=weight;p.stroke(new Path2D(path))};
  p.lineJoin=p.lineCap='round';
  // Blend the pinky into the fleshy heel and taper its crease before the edge.
  if(hero==='robin'||hero==='sanji'){
   p.save();
   if(hero==='sanji')p.translate(24,2);
   const color=p.createLinearGradient(237,318,263,351);
   color.addColorStop(0,hero==='robin'?'#ae644b':'#a45a3c');color.addColorStop(.82,shade);color.addColorStop(1,shade);
   const edge='M190 378 C229 377 244 373 263 362 C279 352 286 338 310 330';
   p.save();p.globalCompositeOperation='destination-over';
   paint(edge+' L312 282 229 232 168 321 Z',color);p.restore();
   paint(edge+' Q286 318 254 280 C251 312 245 319 220 341 L213 350 Q229 363 190 378',color);
   paint('M255 282 Q278 315 301 327 Q283 321 255 282',ink);
   paint('M215 345 Q224 362 232 364 L214 351 L208 351 Z',ink);
   paint('M263 308 Q265 326 279 335 Q266 320 263 308','rgba(255,213,170,.46)');
   line(edge,ink,4);
   p.restore();
  }
  p.translate(210,top);p.scale(width,(tip-top)/110);p.translate(-210,0);
  const outline='M211 1 C184 -10 152 -16 127 -18 Q106 -21 93 -6 Q77 12 56 48 C44 68 37 81 44 96 C51 113 75 115 92 100 Q109 85 121 68 Q136 66 152 70';
  paint('M42 95 Q55 131 99 106 Q110 95 129 75 Q153 75 170 84 L150 57 97 36 Z','rgba(66,24,9,.42)');
  paint(outline+' Q178 79 198 78 L222 34 210 6 Z',skin);
  paint('M119 -17 Q163 -14 209 1 L223 13 Q200 11 181 9 Q145 7 119 -17',shade);
  paint('M44 93 Q55 107 76 91 Q89 82 100 60 L96 51 Q107 61 125 46 L116 59 Q142 58 173 82 Q146 69 122 69 Q72 137 44 93',shade);
  paint('M44 73 Q47 58 62 39 Q68 37 79 46 Q83 50 79 57 L60 79 Q49 85 44 73',nail);
  line('M45 74 Q50 84 60 79 Q74 65 80 55 Q85 46 64 39','#a46144',2.7);
  paint('M99 18 Q105 38 127 42 Q106 42 99 18 M99 34 Q106 45 119 47 Q105 48 99 34',shade);
  line(outline,ink,4);
  paint('M118 69 Q127 59 135 52 L125 66 Q145 63 166 76 Q148 69 139 69 Z',ink);
  if(hero==='nami'||hero==='luffy')paint('M147 68 Q183 80 202 90 Q173 81 158 74 Z',ink);
  p.restore();
 }
 function posePainter(hero){
  const pose=palms[hero];
  if(!pose)return;
  return pose.compose??=p=>{
   closeGrip(p,hero,0);
   if(hero==='usopp')closeGrip(p,hero,columns.spinLeft*cellWidth);
  };
 }
 function innerPalm(ctx,hero,scene){
  const pose=palms[hero]||palms.luffy;
  const path=pose.path??=new Path2D(pose.back);
  const fill=ctx.createLinearGradient(213,112,285,308);
  fill.addColorStop(0,pose.shade);fill.addColorStop(1,pose.skin);
  ctx.fillStyle=fill;ctx.fill(path);
  const light=BabaArt.lights[scene]||BabaArt.lights.fishing;
  ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha*=light.strength*.90;
  ctx.fillStyle=light.ambient;ctx.fill(path);ctx.restore();
  ctx.strokeStyle=pose.outline;ctx.lineJoin='round';ctx.lineWidth=4;ctx.stroke(path);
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
  const pose=({back:'bait',knobLeft:'knob',spinLeft:'spin',spinBack:'spin'})[kind]||kind;
  return (registrations[hero]||registrations.luffy)[pose];
 }
 function edgeDistance(value,direction,limit,margin){
  if(Math.abs(direction)<1e-6)return Infinity;
  return ((direction>0?limit+margin:-margin)-value)/direction;
 }
 function draw(ctx,hero,kind,at,size,rotation,flip,scene,rightBait=false){
  const plainPalm=hero==='usopp'&&kind==='bait'&&!rightBait;
  const src=plainPalm?BabaArt.image('rpg/hands/cel/usopp-rod-palm.webp'):prepare(hero);
  if(!BabaArt.ready(src)||!Number.isFinite(size)||size<=0)return false;
  const [ax,ay,,,split,end,elbowX,drift]=marks(hero,kind);
  ctx.save();ctx.translate(...at);ctx.rotate(rotation);ctx.scale(flip*size,size);ctx.translate(-ax,-ay);
  if(kind==='spinBack'){
   innerPalm(ctx,hero,scene);ctx.restore();return true;
  }
  const art=BabaArt.material(src,scene,.90,plainPalm?undefined:posePainter(currentHero)),column=plainPalm?0:columns[kind]*cellWidth;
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
 function hoof(ctx,kind,at,width,rotation,scene){
  return draw(ctx,'chopper',kind,at,width/marks('chopper',kind)[2],rotation,1,scene);
 }
 function rod(ctx,hero,at,axis,diameter,mirror,scene,back=false){
  if(hero==='chopper')return !back&&hoof(ctx,'hoofRod',at,diameter*2.25,axis+(mirror?0:-Math.PI/2),scene);
  const [, ,width,direction]=marks(hero,'spin'),flip=mirror?-1:1;
  const kind=back?'spinBack':hero==='usopp'&&mirror?'spinLeft':'spin';
  return draw(ctx,hero,kind,at,diameter/width,axis-(mirror?Math.PI-direction:direction),flip,scene);
 }
 function palm(ctx,hero,at,axis,spoolHeight,scene,back=false,rightBait=false){
  const [,,height,direction]=marks(hero,'bait');
  return draw(ctx,hero,back?'back':'bait',at,spoolHeight/height,rightBait?axis-direction:axis+direction,rightBait?1:-1,scene,rightBait);
 }
 function knob(ctx,hero,at,width,mirrored,scene,roll=0,rightBait=false){
  if(hero==='chopper')return hoof(ctx,'hoofKnob',at,width*.72,(rightBait?-.64:mirrored?-1.03:.66)+roll,scene);
  const [,,diameter,direction]=marks(hero,'knob');
  return draw(ctx,hero,hero==='usopp'&&!rightBait?'knobLeft':'knob',at,width/diameter,(mirrored?-direction:direction)+roll,mirrored?-1:1,scene,rightBait);
 }
 return {prepare,rod,palm,knob,hoof};
})();
