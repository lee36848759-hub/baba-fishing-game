// Coordinates in this rig are relative to the reel seat. Positive X runs down the rod toward the player.
const FightRig = (() => {
 const angle = Math.atan2(.76, .65), cs = Math.cos(angle), sn = Math.sin(angle);
 const seat = [206 + cs * 219, 172 + sn * 219];
 const hands = {};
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
  const pinch = left ? (hoof ? [255,76] : [278,65]) : (hoof ? [91,54] : [82,61]);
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
  toyS:{foot:[.62,.036],axle:[.68,.78],line:[.18,.59],width:144},
  spin:{foot:[.63,.031],axle:[.81,.55],line:[.19,.41],width:146,clip:[[0,0],[1,0],[1,.53],[.87,.65],[.65,.76],[0,.76]]},
  toyB:{foot:[.53,.94],axle:[.22,.56],line:[.23,.40],width:134},
  low:{foot:[.275,.665],axle:[.59,.41],line:[.14,.33],width:155,clip:[[0,0],[.67,0],[.72,.17],[.70,.33],[.64,.56],[.57,.72],[0,.73]]},
  round:{foot:[.235,.59],axle:[.78,.37],line:[.13,.29],width:147,clip:[[0,0],[.81,0],[.82,.25],[.89,.34],[.86,.45],[.68,.53],[.49,.62],[0,.65]]}
 };
 function profile(gear) {
  if(!gear.reel)return gear.bait?profiles.toyB:profiles.toyS;
  if(!gear.bait)return profiles.spin;
  return +gear.reel.slice(-1)<5?profiles.low:profiles.round;
 }
 function paint(ctx,gear,hero,guide,phase) {
  const p=profile(gear),img=gear.img, width=p.width,height=img?.naturalWidth?width*img.naturalHeight/img.naturalWidth:width;
  const side=gear.bait?-1:1,footY=side*8;
  // Present the crank side of the mounted baitcaster to the left hand.
  const bitmapWidth=gear.bait&&gear.reel?-width:width;
  const local=([u,v])=>[(u-p.foot[0])*bitmapWidth,footY+(v-p.foot[1])*height];
  const [left,top]=local([0,0]),axle=local(p.axle),feed=project(...local(p.line));
  const radius=hero==='chopper'?32:43;
  const offset=gear.bait?48:31;
  const neck=project(axle[0],axle[1]+offset);
  const crank=project(axle[0]+Math.cos(phase+2.65)*radius,axle[1]+offset+Math.sin(phase+2.65)*radius*.70);
  const hub=project(...axle),right=project(gear.bait?31:9,gear.bait?-8:4);
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);rodGrip(ctx,gear);
  if(img?.naturalWidth){
   ctx.save();ctx.translate(left,top);ctx.scale(bitmapWidth,height);
   if(p.clip){ctx.beginPath();p.clip.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();}
   ctx.drawImage(img,0,0,1,1);ctx.restore();
  }
  stroke(ctx,-21,footY,21,footY,'#454443',5);
  for(const x of [-21,21])stroke(ctx,x,-9,x,9,gear.rod?gear.trim:'#ac9978',4);
  ctx.restore();
  stroke(ctx,...feed,...guide,'rgba(230,242,230,.8)',1.25);
  stroke(ctx,...hub,...neck,'#535254',7);
  stroke(ctx,...neck,...crank,'#353c43',7);
  stroke(ctx,neck[0],neck[1]-1,crank[0],crank[1]-1,'#c5bca7',3);
  ctx.fillStyle=gear.bait?'#343333':'#514537';ctx.beginPath();ctx.ellipse(...crank,12,9,-.4,0,Math.PI*2);ctx.fill();
  hand(ctx,hero,false,right,gear.bait?-.14:.02);
  hand(ctx,hero,true,crank,.045*Math.sin(phase));
 }
 function stageReel(ctx,gear,x,y,angle,size){
  if(!gear.img?.naturalWidth)return;
  const p=profile(gear),width=size*(.070+gear.rank*.001),height=width*gear.img.naturalHeight/gear.img.naturalWidth;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(-1,1);
  ctx.drawImage(gear.img,-width*p.foot[0],-height*p.foot[1],width,height);ctx.restore();
 }
 return {paint,prepare,stageReel};
})();
