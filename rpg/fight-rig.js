// Coordinates in this rig are relative to the reel seat. Positive X runs down the rod toward the player.
const FightRig = (() => {
 const angle = Math.atan2(.76, .65), cs = Math.cos(angle), sn = Math.sin(angle);
 const seat = [206 + cs * 219, 172 + sn * 219];
 const hands = {};
 const lighting={
  fishing:['#6699b0',.13],rocks:['#75a5b9',.19],deep:['#426e8e',.23],
  mystery:['#333b72',.31],windmill:['#c8a877',.16]
 };
 const litArt=new WeakMap();
 function equipmentColor(color,scene){
  const [tint,amount]=lighting[scene]||lighting.fishing;
  const blend=i=>Math.round(parseInt(color.slice(i,i+2),16)*(1-amount)+parseInt(tint.slice(i,i+2),16)*amount).toString(16).padStart(2,'0');
  return '#'+[1,3,5].map(blend).join('');
 }
 function equipmentImage(img,scene){
  if(!img?.naturalWidth)return img;
  let variants=litArt.get(img);
  if(!variants){variants=new Map();litArt.set(img,variants);}
  if(!variants.has(scene)){
   const canvas=document.createElement('canvas');
   canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   const layer=canvas.getContext('2d'),[color,amount]=lighting[scene]||lighting.fishing;
   if(!layer)return img;
   layer.drawImage(img,0,0);
   layer.globalCompositeOperation='source-atop';
   layer.globalAlpha=amount;
   layer.fillStyle=color;
   layer.fillRect(0,0,canvas.width,canvas.height);
   variants.set(scene,canvas);
  }
  return variants.get(scene);
 }
 function prepare(hero) {
  if (!hands[hero]) {
   const image = new Image();
   image.src = 'rpg/hands/' + hero + '.webp';
   hands[hero] = image;
  }
  return hands[hero];
 }
 function project(x, y) { return [seat[0] + cs*x - sn*y, seat[1] + sn*x + cs*y]; }
 function hand(ctx, hero, left, point, tilt) {
  const art = prepare(hero);
  if (!art.naturalWidth) return;
  const hoof = hero === 'chopper', col = left ? 384 : 0;
  const pinch = left ? (hoof ? [255,76] : [278,65]) : (hoof ? [91,54] : [67,70]);
  const factor = hoof ? .66 : .72, cut = 200;
  if(hoof) tilt += left ? -.62 : .34;
  // Continue the forearm along its own diagonal past the edge of the viewport.
  ctx.save();ctx.translate(...point);ctx.rotate(tilt);ctx.scale(factor,factor);ctx.translate(-pinch[0],-pinch[1]);
  ctx.save();ctx.translate(0,cut-1);ctx.transform(1,0,left?-1.08:1.18,1,0,0);
  ctx.drawImage(art,col,cut-1,384,1,0,0,384,1500);ctx.restore();
  ctx.drawImage(art,col,0,384,cut,0,0,384,cut);
  ctx.restore();
 }
 function stroke(ctx, x1,y1,x2,y2,color,width) {
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
 }
 function rodGrip(ctx, gear) {
  const wood=!gear.rod, dark=wood?'#7c512f':'#242a2e';
  stroke(ctx,-219,0,183,0,dark,wood?10:12);
  stroke(ctx,-218,-1.5,165,-1.5,gear.color,wood?6:7);
  stroke(ctx,-72,0,170,0,dark,wood?18:22);
  stroke(ctx,-70,-3,167,-3,wood?'#aa7747':'#40464c',wood?9:12);
  if(wood){
   for (const x of [-146,-102,-65,82,113,149]) stroke(ctx,x,-4,x+2,5,'#795235',2);
  }else{
   for(const x of [-190,-110,-70,95,166])stroke(ctx,x,-6,x,6,gear.trim,4);
  }
 }
 // Profiles measured on the actual reel bitmaps. Exclude the baked crank from the moving assembly.
 const profiles={
  toyS:{foot:[.60,.080],axle:[.64,.77],line:[.12,.66],width:144,shear:.30,shoe:.09},
  spin:{foot:[.63,.071],axle:[.81,.55],line:[.33,.27],width:146,shear:-.27,shoe:.075,clip:[[0,0],[1,0],[1,.53],[.87,.65],[.65,.76],[0,.76]]},
  toyB:{foot:[.53,.91],axle:[.22,.56],line:[.37,.51],width:134,mountSlope:.035},
  low:{foot:[.275,.665],axle:[.59,.41],line:[.19,.35],width:155,mountSlope:-.14,clip:[[0,0],[.67,0],[.72,.17],[.70,.33],[.64,.56],[.57,.72],[0,.73]]},
  round:{foot:[.235,.59],axle:[.78,.37],line:[.12,.39],width:147,mountSlope:-.12,clip:[[0,0],[.81,0],[.82,.25],[.89,.34],[.86,.45],[.68,.53],[.49,.62],[0,.65]]}
 };
 function profile(gear) {
  if(!gear.reel)return gear.bait?profiles.toyB:profiles.toyS;
  if(!gear.bait)return profiles.spin;
  return +gear.reel.slice(-1)<5?profiles.low:profiles.round;
 }
 function reelGeometry(gear,p,width,mount=false) {
  const img=gear.img;
  const height=img?.naturalWidth?width*img.naturalHeight/img.naturalWidth:width;
  const span=width;
  const rise=((p.shear||0)+(mount?(p.mountSlope||0):0))*span;
  const footY=gear.bait?-8:8;
  const point=([u,v])=>[(u-p.foot[0])*span,footY+(v-p.foot[1])*height+(u-p.foot[0])*rise];
  return {span,height,rise,point};
 }
 function reelBody(ctx,img,p,geometry,clipCrank,scene) {
  if(!img?.naturalWidth)return;
  const art=equipmentImage(img,scene);
  const {span,height,rise,point}=geometry;
  const [x,y]=point([0,0]);
  ctx.save();
  ctx.transform(span,rise,0,height,x,y);
  if(clipCrank&&p.clip){
   ctx.beginPath();p.clip.forEach(([u,v],i)=>i?ctx.lineTo(u,v):ctx.moveTo(u,v));ctx.closePath();ctx.clip();
  }
  if(p.shoe){ctx.beginPath();ctx.rect(0,p.shoe,1,1-p.shoe);ctx.clip();}
  ctx.drawImage(art,0,0,1,1);
  ctx.restore();
  if(p.shoe){
   // Keep the flat mounting foot parallel to the rod while correcting the spool axis.
   const [soleX,soleY]=point([0,p.shoe]);
   const cutoff=Math.max(1,Math.round(img.naturalHeight*p.shoe));
   ctx.drawImage(art,0,0,img.naturalWidth,cutoff,soleX,soleY+p.foot[0]*rise-cutoff*height/img.naturalHeight,span,cutoff*height/img.naturalHeight+.8);
  }
 }
 function paint(ctx,gear,hero,guide,phase) {
  const p=profile(gear),geometry=reelGeometry(gear,p,p.width);
  const footY=gear.bait?-8:8,axle=geometry.point(p.axle),feed=project(...geometry.point(p.line));
  const radius=hero==='chopper'?32:43;
  const offset=gear.bait?48:31;
  const neck=project(axle[0],axle[1]+offset);
  const crank=project(axle[0]+Math.cos(phase+2.65)*radius,axle[1]+offset+Math.sin(phase+2.65)*radius*.70);
  const hub=project(...axle),right=project(gear.bait?49:29,0);
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);rodGrip(ctx,gear);
  reelBody(ctx,gear.img,p,geometry,true,gear.scene);
  stroke(ctx,-21,footY,21,footY,'#454443',5);
  for(const x of [-21,21])stroke(ctx,x,-9,x,9,gear.rod?gear.trim:'#ac9978',4);
  ctx.restore();
  stroke(ctx,...feed,...guide,'rgba(230,242,230,.8)',1.25);
  stroke(ctx,...hub,...neck,'#535254',7);
  stroke(ctx,...neck,...crank,'#353c43',7);
  stroke(ctx,neck[0],neck[1]-1,crank[0],crank[1]-1,'#c5bca7',3);
  ctx.fillStyle=gear.bait?'#343333':'#514537';ctx.beginPath();ctx.ellipse(...crank,12,9,-.4,0,Math.PI*2);ctx.fill();
  hand(ctx,hero,false,right,gear.bait?.04:.12);
  hand(ctx,hero,true,crank,.045*Math.sin(phase));
 }
 function stageReel(ctx,gear,x,y,angle,size){
  if(!gear.img?.naturalWidth)return;
  const p=profile(gear),width=size*(.070+gear.rank*.001);
  const geometry=reelGeometry(gear,p,p.width);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale((gear.bait&&gear.reel?1:-1)*width/p.width,width/p.width);
  reelBody(ctx,gear.img,p,geometry,false,gear.scene);ctx.restore();
 }
 function cabinReel(ctx,gear,x,y,size){
  const p=profile(gear);
  if(gear.bait){
   // In cabin coordinates, positive X runs toward the tip. The line guide is forward.
   const width=size*.91,round=p===profiles.round||p===profiles.toyB;
   ctx.save();ctx.translate(x,y);ctx.scale(width,size);
   ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=.045;ctx.strokeStyle='#262322';
   ctx.fillStyle='#4a4540';
   ctx.beginPath();ctx.roundRect(-.44,-.15,.88,.16,.04);ctx.fill();ctx.stroke();
   const metal=ctx.createLinearGradient(0,-.93,0,-.16);
   metal.addColorStop(0,p===profiles.toyB?'#c68b54':'#aaa29a');
   metal.addColorStop(.45,'#635c56');metal.addColorStop(1,'#333236');
   ctx.fillStyle=metal;
   ctx.beginPath();ctx.roundRect(-.56,-.87,1.12,.73,round?.30:.20);ctx.fill();ctx.stroke();
   ctx.fillStyle='#2e2928';ctx.beginPath();ctx.roundRect(-.23,-.74,.54,.39,.13);ctx.fill();
   ctx.fillStyle=round?'#a69169':'#8d4e40';
   ctx.beginPath();ctx.roundRect(-.14,-.70,.34,.30,.08);ctx.fill();
   ctx.strokeStyle='#beb1a1';ctx.beginPath();ctx.moveTo(.44,-.62);ctx.lineTo(.58,-.62);ctx.stroke();
   ctx.strokeStyle='#87817a';ctx.lineWidth=.10;ctx.beginPath();ctx.moveTo(-.37,-.44);ctx.lineTo(-.72,-.62);ctx.stroke();
   ctx.fillStyle='#302b2a';ctx.beginPath();ctx.ellipse(-.74,-.65,.16,.085,-.2,0,Math.PI*2);ctx.fill();
   ctx.restore();return;
  }
  const geometry=reelGeometry(gear,p,p.width,true),scale=size/geometry.height;
  ctx.save();
  ctx.translate(x,y);
  // The cabin rod's positive X points toward the tip, opposite the fight rig.
  ctx.scale(-scale,scale);
  ctx.translate(0,gear.bait?8:-8);
  reelBody(ctx,gear.img,p,geometry,false,'windmill');
  ctx.restore();
 }
 return {paint,prepare,stageReel,cabinReel,equipmentColor,equipmentImage};
})();
