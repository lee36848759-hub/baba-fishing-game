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
 function draw(ctx,hero,kind,at,size,rotation,flip,scene,rightBait=false){
  const plainPalm=hero==='usopp'&&kind==='bait'&&!rightBait;
  const src=plainPalm?BabaArt.image('rpg/hands/cel/usopp-rod-palm.webp'):prepare(hero);
  if(!BabaArt.ready(src)||!Number.isFinite(size)||size<=0)return false;
  const [ax,ay,,,split,end,elbowX,drift]=marks(hero,kind);
  const art=BabaArt.material(src,scene,.90),column=plainPalm?0:columns[kind]*cellWidth;
  ctx.save();ctx.translate(...at);ctx.rotate(rotation);ctx.scale(flip*size,size);ctx.translate(-ax,-ay);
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
 function rod(ctx,hero,at,axis,diameter,mirror,scene){
  if(hero==='chopper')return hoof(ctx,'hoofRod',at,diameter*2.25,axis+(mirror?0:-Math.PI/2),scene);
  const [, ,width,direction]=marks(hero,'spin'),flip=mirror?-1:1;
  return draw(ctx,hero,hero==='usopp'&&mirror?'spinLeft':'spin',at,diameter/width,axis-(mirror?Math.PI-direction:direction),flip,scene);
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
