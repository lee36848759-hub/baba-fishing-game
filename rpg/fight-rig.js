// Coordinates in this rig are relative to the reel seat. Positive X runs down the rod toward the player.
const FightRig = (() => {
 const angle = Math.atan2(.76, .65), cs = Math.cos(angle), sn = Math.sin(angle);
 const seat = [206 + cs * 219, 172 + sn * 219];
 const hands = {};
 const lighting={
  fishing:['#6699b0',.13],rocks:['#75a5b9',.19],deep:['#426e8e',.23],
  egghead:['#dcab89',.12],mystery:['#333b72',.31],windmill:['#c8a877',.16]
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
  toyB:{foot:[.53,.91],axle:[.22,.56],line:[.37,.51],width:134},
  low:{foot:[.275,.665],axle:[.59,.41],line:[.19,.35],width:155,clip:[[0,0],[.67,0],[.72,.17],[.70,.33],[.64,.56],[.57,.72],[0,.73]]},
  round:{foot:[.235,.59],axle:[.78,.37],line:[.12,.39],width:147,clip:[[0,0],[.81,0],[.82,.25],[.89,.34],[.86,.45],[.68,.53],[.49,.62],[0,.65]]}
 };
 function profile(gear) {
  if(gear.reel==='electricReel')return {foot:[.33,.84],width:154,line:[.16,.39]};
  if(!gear.reel)return gear.bait?profiles.toyB:profiles.toyS;
  if(!gear.bait)return profiles.spin;
  const model=String(gear.artKey||gear.reel).match(/reelB(\d+)/);return model&&Number(model[1])<5?profiles.low:profiles.round;
 }
 function reelGeometry(gear,p,width,mount) {
  const img=gear.img;
  const height=img?.naturalWidth?width*img.naturalHeight/img.naturalWidth:width;
  const span=width;
  const [u0,v0,slope]=mount||[...p.foot,0];
  const rise=((p.shear||0)-slope)*span;
  const footY=gear.bait?-8:8;
  const point=([u,v])=>[(u-u0)*span,footY+(v-v0)*height+(u-u0)*rise];
  return {span,height,rise,point,u0};
 }
 const steadyGlow=window.matchMedia('(prefers-reduced-motion: reduce)');
 function glow(ctx){
  const pulse=steadyGlow.matches ? 0.5 : (1+Math.sin(performance.now()*Math.PI/2800))/2;
  ctx.shadowColor='#ffd36c';
  ctx.shadowBlur=3+5*pulse;
 }
 function reelBody(ctx,img,p,geometry,clipCrank,scene,glowing) {
  if(!img?.naturalWidth)return;
  const art=equipmentImage(img,scene);
  const {span,height,rise,point,u0}=geometry;
  const [x,y]=point([0,0]);
  ctx.save();
  if(glowing)glow(ctx);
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
   ctx.drawImage(art,0,0,img.naturalWidth,cutoff,soleX,soleY+u0*rise-cutoff*height/img.naturalHeight,span,cutoff*height/img.naturalHeight+.8);
  }
 }
 // Spool centre and line outlet in the source image, measured for each bait reel.
 const baitFacing={
  toyB:[[.59,.48],[.48,.70]],
  reelB0:[[.34,.16],[.19,.40]],reelB1:[[.34,.16],[.19,.40]],
  reelB2:[[.24,.35],[.20,.51]],reelB3:[[.24,.35],[.20,.51]],
  reelB4:[[.25,.30],[.23,.48]],reelB5:[[.25,.32],[.22,.49]],
  reelB6:[[.25,.31],[.22,.49]],reelB7:[[.25,.31],[.22,.49]],
  reelB8:[[.26,.34],[.24,.52]],reelB9:[[.26,.34],[.24,.52]]
 };
 function aimBaitReel(ctx,gear,p,geometry,guide){
  const [spool,outlet]=baitFacing[gear.artKey||gear.reel]||baitFacing.toyB;
  const origin=geometry.point(spool),end=geometry.point(outlet);
  const centre=[-24,-31],world=project(...centre);
  const aim=Math.atan2(guide[1]-world[1],guide[0]-world[0])-angle;
  const raw=aim-Math.atan2(end[1]-origin[1],end[0]-origin[0]);
  const turn=Math.max(-.16,Math.min(.16,Math.atan2(Math.sin(raw),Math.cos(raw))));
  const c=Math.cos(turn),s=Math.sin(turn);
  function point(uv){
   const [x,y]=geometry.point(uv),dx=x-origin[0],dy=y-origin[1];
   return [centre[0]+c*dx-s*dy,centre[1]+s*dx+c*dy];
  }
  stroke(ctx,-39,-8,1,-8,'#484743',7);
  stroke(ctx,-22,-9,centre[0],centre[1],'#535352',8);
  ctx.save();ctx.translate(...centre);ctx.rotate(turn);ctx.translate(-origin[0],-origin[1]);
  reelBody(ctx,gear.img,p,geometry,true,gear.scene,gear.glowing);ctx.restore();
  return {point,outlet};
 }
 // The powered reel's integral crank stays parked. The hands support the grips on either side.
 function supportHand(ctx,hero,point){
  ctx.save();ctx.translate(...point);ctx.scale(-1,1);
  hand(ctx,hero,false,[0,0],.1);ctx.restore();
 }
 // Draw a continuous forearm and a closed grip around an actual contact point.
 // Every grip uses the same coordinates as the tackle; no rectangular sprite extensions.
 const cuffColors={luffy:'#ad3028',zoro:'#365549',sanji:'#242b37',nami:'#e8c9a0',robin:'#563758',usopp:'#9a7744',chopper:'#b87165'};
 function gripArt(ctx,hero,at,side,axis,mode='rod',scene='fishing'){
  const hoof=hero==='chopper',scale=hoof?.74:1;
  const [dark,light]=(handColors[hero]||handColors.luffy).map(color=>equipmentColor(color,scene));
  const sx=side<0?-1:1;
  // Aim the wrist toward the corresponding lower corner, rather than rotating a whole hand bitmap.
  const exit=[side<0?-110:720,850],dx=exit[0]-at[0],dy=exit[1]-at[1];
  const theta=Math.atan2(dy,dx)-Math.PI/2,reach=Math.max(220,Math.hypot(dx,dy)+100);
  ctx.save();ctx.translate(...at);ctx.rotate(theta);ctx.scale(scale,scale);
  const grad=ctx.createLinearGradient(-45,0,45,0);grad.addColorStop(0,dark);grad.addColorStop(.42,light);grad.addColorStop(.78,light);grad.addColorStop(1,dark);
  ctx.fillStyle=grad;ctx.strokeStyle=equipmentColor('#694737',scene);ctx.lineWidth=1.7;ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(-28,8);ctx.bezierCurveTo(-33,28,-26,43,-27,63);ctx.bezierCurveTo(-29,100,-43,reach*.47,-56,reach);ctx.lineTo(59,reach);ctx.bezierCurveTo(46,reach*.48,26,99,25,66);ctx.bezierCurveTo(25,44,36,27,32,9);ctx.closePath();ctx.fill();ctx.stroke();
  if(hero==='sanji'||hero==='robin'||hero==='usopp'||hero==='zoro'){
   const sleeve=equipmentColor(cuffColors[hero],scene);ctx.fillStyle=sleeve;ctx.strokeStyle=equipmentColor('#343039',scene);ctx.beginPath();ctx.moveTo(-32,94);ctx.quadraticCurveTo(0,107,32,94);ctx.lineTo(59,reach);ctx.lineTo(-56,reach);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.strokeStyle='rgba(255,255,255,.20)';ctx.beginPath();ctx.moveTo(-18,115);ctx.quadraticCurveTo(-9,reach*.58,-19,reach*.85);ctx.stroke();
  }else if(!hoof){ctx.strokeStyle='rgba(255,255,255,.28)';ctx.beginPath();ctx.moveTo(-11,49);ctx.bezierCurveTo(-18,85,-15,115,-27,reach*.7);ctx.stroke();}
  ctx.restore();
  // Rotate the knuckles independently of the forearm so fingers wrap across the rod axis.
  ctx.save();ctx.translate(...at);ctx.rotate(axis);ctx.scale(scale,scale);
  const palm=ctx.createLinearGradient(-30,-25,28,28);palm.addColorStop(0,light);palm.addColorStop(.55,light);palm.addColorStop(1,dark);
  ctx.fillStyle=palm;ctx.strokeStyle=equipmentColor('#694737',scene);ctx.lineWidth=1.7;
  if(hoof){ctx.beginPath();ctx.roundRect(-24,-23,48,46,14);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-1,-19);ctx.quadraticCurveTo(-4,1,2,20);ctx.stroke();ctx.restore();return;}
  const reverse=side<0?-1:1;ctx.scale(1,reverse);
  const width=mode==='knob'?23:30;
  ctx.beginPath();ctx.moveTo(-width,-12);ctx.bezierCurveTo(-width-3,7,-width+3,24,-13,29);ctx.bezierCurveTo(6,34,width,22,width,7);ctx.lineTo(width,-8);ctx.quadraticCurveTo(10,-18,-width,-12);ctx.closePath();ctx.fill();ctx.stroke();
  // Four connected, rounded fingers cross the grip; the thumb closes opposite them.
  const fingerWidth=mode==='knob'?11:13;
  for(let i=0;i<4;i++){const x=(i-1.5)*fingerWidth,len=[22,27,26,19][i]*(mode==='knob'?.85:1);
   ctx.fillStyle=palm;ctx.beginPath();ctx.roundRect(x-fingerWidth*.53,-len,fingerWidth+1,len+12,5);ctx.fill();ctx.stroke();
   ctx.strokeStyle='rgba(255,255,255,.27)';ctx.beginPath();ctx.moveTo(x-fingerWidth*.22,-len+4);ctx.lineTo(x-fingerWidth*.22,-len+10);ctx.stroke();ctx.strokeStyle=equipmentColor('#694737',scene);
  }
  ctx.save();ctx.translate(-width*.70,9);ctx.rotate(-.60);ctx.fillStyle=palm;ctx.beginPath();ctx.roundRect(-7,-21,15,32,7);ctx.fill();ctx.stroke();ctx.restore();ctx.restore();
 }
 function poweredRig(ctx,gear,hero,guide){
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);rodGrip(ctx,gear);
  stroke(ctx,-160,0,-89,0,'#262b2d',21);
  stroke(ctx,-157,-4,-91,-4,'#484848',5);
  for(const x of [-160,-90])stroke(ctx,x,-8,x,8,gear.trim,3);
  ctx.restore();
  const p=profile(gear),geometry=reelGeometry(gear,p,p.width,reelMount(gear));
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  reelBody(ctx,gear.img,p,geometry,false,gear.scene,gear.glowing);ctx.restore();
  const feed=project(...geometry.point(p.line));stroke(ctx,...feed,...guide,'rgba(230,242,230,.8)',1.25);
  gripArt(ctx,hero,project(-124,0),-1,angle,'rod',gear.scene);
  gripArt(ctx,hero,project(84,0),1,angle,'rod',gear.scene);
 }
 function paint(ctx,gear,hero,guide,phase) {
  if(gear.reel==='electricReel'){poweredRig(ctx,gear,hero,guide);return;}
  const p=profile(gear),geometry=reelGeometry(gear,p,p.width,reelMount(gear));
  const footY=gear.bait?-8:8;
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);rodGrip(ctx,gear);
  const facing=gear.bait?aimBaitReel(ctx,gear,p,geometry,guide):null;
  if(!facing)reelBody(ctx,gear.img,p,geometry,true,gear.scene,gear.glowing);
  ctx.restore();
  const point=facing?facing.point:geometry.point;
  const axle=point(p.axle),feed=project(...point(facing?facing.outlet:p.line));
  const radius=hero==='chopper'?32:43;
  const offset=gear.bait?58:31;
  const crankAxis=axle[0]-(gear.bait?10:0);
  const neck=project(crankAxis,axle[1]+offset);
  const crank=project(crankAxis+Math.cos(phase+2.65)*radius,axle[1]+offset+Math.sin(phase+2.65)*radius*.70);
  const hub=project(...axle),right=project(gear.bait?8:-46,gear.bait?-5:0);
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  stroke(ctx,-21,footY,21,footY,'#454443',5);
  for(const x of [-21,21])stroke(ctx,x,-9,x,9,gear.rod?gear.trim:'#ac9978',4);
  ctx.restore();
  stroke(ctx,...feed,...guide,'rgba(230,242,230,.8)',1.25);
  stroke(ctx,...hub,...neck,'#535254',7);
  stroke(ctx,...neck,...crank,'#353c43',7);
  stroke(ctx,neck[0],neck[1]-1,crank[0],crank[1]-1,'#c5bca7',3);
  ctx.fillStyle=gear.bait?'#343333':'#514537';ctx.beginPath();ctx.ellipse(...crank,12,9,-.4,0,Math.PI*2);ctx.fill();
  const crankSide=crank[0]<right[0]?-1:1;
  gripArt(ctx,hero,right,-crankSide,angle,gear.bait?'palm':'rod',gear.scene);
  gripArt(ctx,hero,crank,crankSide,angle+.20*Math.sin(phase),'knob',gear.scene);
  if(gear.bait&&hero!=='chopper'){
   const rest=project(...point(baitThumb(gear)));
   drawThumb(ctx,hero,[right[0]+6,right[1]-8],rest,11);
  }
 }
 function stageReel(ctx,gear,x,y,angle,size){
  if(!gear.img?.naturalWidth)return;
  const p=profile(gear),width=size*(.070+gear.rank*.001);
  const geometry=reelGeometry(gear,p,p.width);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale((gear.bait&&gear.reel?1:-1)*width/p.width,width/p.width);
  reelBody(ctx,gear.img,p,geometry,false,gear.scene,gear.glowing);ctx.restore();
 }
 // Reel-foot center and edge slope measured in the source art.
 const reelMounts={
  electricReel:[.33,.84,0],
  toyB:[.62,.92,-.04],toyS:[.60,.075,-.02],
  reelB0:[.24,.69,.16],reelB1:[.22,.68,.13],reelB2:[.24,.72,.10],reelB3:[.25,.73,.09],reelB4:[.20,.71,.12],
  reelB5:[.24,.61,.15],reelB6:[.23,.64,.09],reelB7:[.23,.66,.10],reelB8:[.29,.69,.13],reelB9:[.29,.70,.10],
  reelS0:[.65,.046,.03],reelS1:[.62,.049,0],reelS2:[.62,.050,0],reelS3:[.61,.052,0],reelS4:[.62,.048,0],
  reelS5:[.63,.049,0],reelS6:[.62,.051,0],reelS7:[.63,.048,0],reelS8:[.64,.051,0],reelS9:[.65,.051,0]
 };
 const handColors={
  luffy:['#dfa06d','#f6c994'],zoro:['#ca8b5e','#ebbb88'],sanji:['#e4a678','#f7cdab'],
  nami:['#eaab83','#fbd0ae'],robin:['#e4a17a','#f8cba6'],usopp:['#b97a52','#e0a97b'],chopper:['#5f4333','#9c7555']
 };
 function reelMount({bait,reel,artKey}){
  return reelMounts[artKey||reel]||reelMounts[bait?'toyB':'toyS'];
 }
 function baitThumb(gear){
  if(!gear.reel)return [.60,.55];
  const family=profile(gear);
  return family===profiles.round?[.42,.42]:[.43,.38];
 }
 function drawThumb(ctx,hero,root,tip,width){
  const length=Math.hypot(tip[0]-root[0],tip[1]-root[1]);
  if(length<1)return;
  const [shaded,lit]=handColors[hero]||handColors.luffy;
  ctx.save();
  ctx.translate(...root);ctx.rotate(Math.atan2(tip[1]-root[1],tip[0]-root[0]));
  const light=ctx.createLinearGradient(0,-width*.5,0,width*.55);
  light.addColorStop(0,lit);light.addColorStop(1,shaded);
  ctx.fillStyle=light;ctx.strokeStyle='#754a39';ctx.lineWidth=Math.max(.7,width*.085);
  ctx.beginPath();ctx.moveTo(0,-width*.44);
  ctx.bezierCurveTo(length*.36,-width*.53,length-width*.47,-width*.52,length-width*.18,-width*.37);
  ctx.quadraticCurveTo(length+width*.16,-width*.08,length-width*.08,width*.23);
  ctx.quadraticCurveTo(length-width*.43,width*.57,0,width*.46);
  ctx.fill();ctx.stroke();
  ctx.restore();
 }
 function cabinReel(ctx,gear,x,y,size){
  const {img,bait}=gear;
  if(!img?.naturalWidth)return;
  const [u,v,slope]=reelMount(gear);
  const width=size*img.naturalWidth/img.naturalHeight;
  const art=equipmentImage(img,'windmill');
  // The face on the left of the source points toward the tip (positive cabin X).
  ctx.save();
  ctx.translate(x,y);
  if(gear.glowing)glow(ctx);
  ctx.transform(-1,-slope,0,1,0,0);
  ctx.drawImage(art,-width*u,-size*v,width,size);
  ctx.restore();
  if(bait){
   const [tu,tv]=baitThumb(gear),dx=(tu-u)*width;
   return [x-dx,y+(tv-v)*size-slope*dx];
  }
 }
 function staff(ctx,img,x,y,angle,length){
  if(!img?.naturalWidth)return;
  const height=length*1.18,width=height*img.naturalWidth/img.naturalHeight;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle+Math.PI/2);
  ctx.drawImage(img,-width/2,-length,width,height);ctx.restore();
 }
 function staffHands(ctx,hero,x,y,axis,length,scene='fishing'){
  const reach=Math.min(126,length*.34);
  const front=[x+reach*Math.cos(axis),y+reach*Math.sin(axis)];
  const back=[x-Math.min(50,length*.12)*Math.cos(axis),y-Math.min(50,length*.12)*Math.sin(axis)];
  gripArt(ctx,hero,front,-1,axis,'rod',scene);
  gripArt(ctx,hero,back,1,axis,'rod',scene);
 }
 return {staff,staffHands,paint,prepare,stageReel,cabinReel,equipmentColor,equipmentImage,drawThumb,handColors};
})();
