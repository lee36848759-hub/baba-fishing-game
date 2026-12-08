// Coordinates in this rig are relative to the reel seat. Positive X runs down the rod toward the player.
const FightRig = (() => {
 const angle = Math.atan2(.76, .65), cs = Math.cos(angle), sn = Math.sin(angle);
 const seat = [206 + cs * 219, 172 + sn * 219];
 // Original-resolution illustrated perspectives. Never reuse a different model's
 // views as a generic substitute. All coordinates are relative to each atlas cell.
 const angleSets={
  electricReel:{path:'rpg/angles/electric-reel-hd.webp?v=2',cols:3,views:[
   {foot:[.32,.90],outlet:[.30,.52]},
   {foot:[.27,.89],outlet:[.25,.49]},
   {foot:[.27,.90],outlet:[.23,.46]}]},
  reelB1:{path:'rpg/rig/grips/bait-b1.webp',cols:4,bodyView:3,views:[{"foot":[0.49,0.70636],"outlet":[0.35,0.42385],"axle":[0.49,0.57376]},{"foot":[0.25,0.65447],"outlet":[0.21,0.48727],"axle":[0.59,0.52187]},{"foot":[0.26,0.65447],"outlet":[0.22,0.45844],"axle":[0.61,0.53916],"grip":[0.3,0.37196]},{"foot":[0.305,0.881],"outlet":[0.21,0.578],"axle":[0.894,0.648],"grip":[0.415,0.376]}]},
  ...BabaArt.reels
 };
 function angleKey(key){return String(key||'').replace(/High$/,'');}
 function viewKey(gear){
  const key=angleKey(gear.reel);
  return angleSets[key]?key:angleKey(gear.artKey||(gear.bait?'toyB':'toyS'));
 }
 function prepareAngles(key){
  const meta=angleSets[angleKey(key)];return meta?BabaArt.image(meta.path):null;
 }
 function leftCrankView(foot,outlet){
  const dx=outlet[0]-foot[0],dy=outlet[1]-foot[1],length2=dx*dx+dy*dy;
  if(!length2)return new DOMMatrix();
  const a=(dx*dx-dy*dy)/length2,b=2*dx*dy/length2;
  return new DOMMatrix([a,b,b,-a,foot[0]-a*foot[0]-b*foot[1],foot[1]-b*foot[0]+a*foot[1]]);
 }
 function through(matrix,point){
  if(!matrix)return point;
  const [x,y]=point;return [matrix.a*x+matrix.c*y+matrix.e,matrix.b*x+matrix.d*y+matrix.f];
 }
 function modelView(ctx,gear,view,width,bodyOnly=false,mountOffset=gear.bait?-8:8,beforeBody){
  const key=viewKey(gear),meta=angleSets[key],img=prepareAngles(key);
  if(!meta||!img?.naturalWidth)return null;
  const tileWidth=img.naturalWidth/meta.cols,tileHeight=img.naturalHeight,height=width*tileHeight/tileWidth;
  const index=bodyOnly&&view===2&&meta.bodyView!=null?meta.bodyView:Math.max(0,Math.min(2,Math.round(view)));
  const v=meta.views[index],[ax,ay]=v.foot,sgn=v.flip?-1:1;
  // Rigidly rotate the entire product about its mounting shoe, including every
  // contact point. The spool, rotor, bail and gearbox always share one frame.
  const correction=-(v.tilt||0)*sgn,c=Math.cos(correction),s=Math.sin(correction);
  const point=([u,y])=>{
   const dx=(u-ax)*width*sgn,dy=(y-ay)*height;
   return [dx*c-dy*s,mountOffset+dx*s+dy*c];
  };
  const reflection=gear.bait&&gear.reel!=='electricReel'&&!bodyOnly?leftCrankView(point(v.foot),point(v.outlet)):null;
  ctx.save();if(reflection)ctx.transform(reflection.a,reflection.b,reflection.c,reflection.d,reflection.e,reflection.f);
  if(beforeBody)beforeBody(point,v.grip);
  ctx.save();if(gear.glowing)glow(ctx);
  ctx.translate(0,mountOffset);ctx.rotate(correction);ctx.scale(sgn,1);ctx.translate(-ax*width,-ay*height);
  if(bodyOnly&&v.clip){
   ctx.beginPath();v.clip.forEach(([u,y],i)=>i?ctx.lineTo(u*width,y*height):ctx.moveTo(u*width,y*height));ctx.closePath();ctx.clip();
  }
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(equipmentImage(img,gear.scene,.80),index*tileWidth,0,tileWidth,tileHeight,0,0,width,height);
  ctx.restore();
  if(meta.bareThird&&view===2&&!bodyOnly){
   const hub=point(v.axle);
   doubleHandle(ctx,hub,width*.125,width*.19,gear.scene,false);
  }
  ctx.restore();
  return {point:ref=>through(reflection,point(ref)),outlet:v.outlet,axle:v.axle,grip:v.grip,neutral:v.neutral};
 }
 function equipmentColor(color,scene){
  const light=BabaArt.lights[scene]||BabaArt.lights.fishing,tint=light.ambient,amount=light.strength*.66;
  const blend=i=>Math.round(parseInt(color.slice(i,i+2),16)*(1-amount+amount*parseInt(tint.slice(i,i+2),16)/255)).toString(16).padStart(2,'0');
  return '#'+[1,3,5].map(blend).join('');
 }
 const equipmentImage=BabaArt.material;
 function prepare(hero){return GripArt.prepare(hero);}
 function prepareGear(gear,hero){
  if(gear.rod==='staffUpper'){staffArt(hero);BabaArt.image('rpg/rig/staff-views.webp');return;}
  GripArt.prepare(hero,gear.bait);
  prepareAngles(viewKey(gear));
  if(gear.bait&&gear.reel!=='electricReel'){paddles();BabaArt.image('rpg/rig/grips/trigger-seat.webp');}
  else BabaArt.image('rpg/rig/rod-seats.webp');
 }
 function project(x,y){return [seat[0]+cs*x-sn*y,seat[1]+sn*x+cs*y];}
 function stroke(ctx, x1,y1,x2,y2,color,width) {
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
 }
 function gripTexture(ctx,gear,width,view){
  if(gear.bait&&gear.reel!=='electricReel'){
   const seatArt=BabaArt.image('rpg/rig/grips/trigger-seat.webp');
   if(seatArt.naturalWidth){
    const h=width*164/800;
    ctx.drawImage(equipmentImage(seatArt,gear.scene,.8),0,164*view,800,164,-width*.402,-h*64/164,width,h);
    return true;
   }
  }
  const atlas=BabaArt.image('rpg/rig/rod-seats.webp');if(!atlas.naturalWidth)return false;
  const family=gear.rod==='electricRod'?2:gear.bait?1:0;
  const row=family*3+view,rh=atlas.naturalHeight/9,height=width*rh/atlas.naturalWidth;
  ctx.drawImage(equipmentImage(atlas,gear.scene,.8),0,row*rh,atlas.naturalWidth,rh,-width*.38,-height*.5,width,height);
  return true;
 }
 function stageGrip(ctx,gear,x,y,axis,size,view){
  ctx.save();ctx.translate(x,y);ctx.rotate(axis);ctx.scale(-1,1);
  gripTexture(ctx,gear,size*.255,view);ctx.restore();
 }
 function rodGrip(ctx,gear){
  stroke(ctx,-219,0,177,0,gear.color,gear.rod?11:9);
  stroke(ctx,-219,-2,145,-2,gear.trim,1.7);
  for(const x of [-199,-192,-157])stroke(ctx,x,-5,x,5,gear.trim,2);
  const width=gear.rod==='electricRod'?352:gear.bait?316:285;
  const stretch=gear.bait&&gear.reel!=='electricReel'?1.04:1.35;
  ctx.save();ctx.scale(1,stretch);
  if(!gripTexture(ctx,gear,width,2)){
   stroke(ctx,-75,0,168,0,gear.rod?'#383b40':'#a17c53',19);
   for(const x of [-68,-17,20,145])stroke(ctx,x,-8,x,8,gear.trim,3);
  }
  ctx.restore();
 }
 // Profiles measured on the actual reel bitmaps. Exclude the baked crank from the moving assembly.
 const profiles={
  toyS:{foot:[.60,.080],axle:[.64,.77],line:[.12,.66],width:144,shear:.30,shoe:.09},
  spin:{foot:[.63,.071],axle:[.81,.55],line:[.33,.27],width:146,shear:-.27,shoe:.075,clip:[[0,0],[1,0],[1,.53],[.87,.65],[.65,.76],[0,.76]]},
  toyB:{foot:[.53,.91],axle:[.22,.56],line:[.37,.51],width:134},
  low:{foot:[.275,.665],axle:[.70,.46],line:[.19,.35],width:155,clip:[[0,0],[.65,0],[.69,.20],[.72,.34],[.76,.47],[.67,.62],[.54,.78],[0,.78]]},
  round:{foot:[.235,.59],axle:[.80,.43],line:[.12,.39],width:153,clip:[[0,0],[.73,0],[.74,.23],[.85,.34],[.86,.47],[.76,.56],[.56,.67],[0,.71]]}
 };
 function profile(gear) {
  if(gear.reel==='electricReel')return {foot:[.33,.84],width:154,line:[.16,.39]};
  if(!gear.reel)return gear.bait?profiles.toyB:profiles.toyS;
  if(!gear.bait)return profiles.spin;
  const model=String(gear.artKey||gear.reel).match(/reelB(\d+)/);return model&&Number(model[1])<4?profiles.low:profiles.round;
 }
 function reelGeometry(gear,p,width,mount) {
  const img=gear.img;
  const height=img?.naturalWidth?width*img.naturalHeight/img.naturalWidth:width;
  const [u0,v0,slope]=mount||[...p.foot,0],footY=gear.bait?-8:8;
  const turn=-Math.atan(slope),c=Math.cos(turn),s=Math.sin(turn);
  const point=([u,v])=>{
   const dx=(u-u0)*width,dy=(v-v0)*height;
   return [dx*c-dy*s,footY+dx*s+dy*c];
  };
  return {span:width,height,turn,footY,u0,v0,point};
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
  const {span,height,turn,footY,u0,v0}=geometry;
  ctx.save();if(glowing)glow(ctx);
  ctx.translate(0,footY);ctx.rotate(turn);ctx.scale(span,height);ctx.translate(-u0,-v0);
  if(clipCrank&&p.clip){
   ctx.beginPath();p.clip.forEach(([u,v],i)=>i?ctx.lineTo(u,v):ctx.moveTo(u,v));ctx.closePath();ctx.clip();
  }
  ctx.drawImage(art,0,0,1,1);ctx.restore();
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
 // Reel foot is fixed to the seat; the spool never rotates the reel body.
 const baitAxles={
  toyB:[.24,.56],reelB0:[.70,.46],reelB1:[.70,.46],reelB2:[.70,.49],reelB3:[.72,.49],reelB4:[.71,.48],
  reelB5:[.80,.43],reelB6:[.80,.45],reelB7:[.80,.45],reelB8:[.80,.45],reelB9:[.80,.43]
 };
 function baitKey(gear){const key=String(gear.artKey||gear.reel||'toyB').replace(/High$/,'');return baitFacing[key]?key:'toyB';}
 function aimBaitReel(ctx,gear,p,geometry,guide){
  const key=baitKey(gear),outlet=baitFacing[key][1];
  // Preserve the original perspective and mounting-foot alignment. Positive local X
  // points toward the player; negative Y is above the rod for baitcasting.
  reelBody(ctx,gear.img,p,geometry,true,gear.scene,gear.glowing);
  return {point:geometry.point,outlet,axle:baitAxles[key]};
 }
 let paddleImage;
 function paddles(){
  return paddleImage??=BabaArt.image('rpg/rig/grips/paddles.webp');
 }
 function drawKnob(ctx,x,y,width,axis,scene){
  const art=paddles();
  ctx.save();ctx.translate(x,y);ctx.rotate(axis);
  if(art.naturalWidth)ctx.drawImage(equipmentImage(art,scene,.8),552,10,184,100,-width*.045,-width*.272,width,width*100/184);
  else{ctx.fillStyle='#26282b';ctx.beginPath();ctx.ellipse(width*.45,0,width*.48,width*.21,0,0,Math.PI*2);ctx.fill();}
  ctx.restore();
 }
 function doubleHandle(ctx,center,vx,vy,scene,held=true,knobAxis=0){
  const art=paddles(),radius=Math.hypot(vx,vy);
  if(radius<1)return;
  const [cx,cy]=center,bladeWidth=radius/.441,knobWidth=radius*.64;
  const tint=art.naturalWidth?equipmentImage(art,scene,.8):null;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.atan2(vy,vx));
  if(tint){
   const h=bladeWidth*120/552;
   ctx.drawImage(tint,0,0,552,120,-bladeWidth/2,-h/2,bladeWidth,h);
  }else{
   stroke(ctx,-radius,0,radius,0,'#48505a',radius*.20);
   stroke(ctx,-radius,0,radius,0,'#b6bfc5',radius*.10);
  }
  ctx.restore();
  for(const sign of held?[-1]:[-1,1]){
   drawKnob(ctx,cx+sign*vx,cy+sign*vy,knobWidth,knobAxis,scene);
  }
 }
 let staffHero,staffPortrait;
 function staffArt(hero){
  if(staffHero!==hero||!staffPortrait){
   staffHero=hero;
   staffPortrait=hero==='robin'?BabaArt.image('rpg/hands/staff-illustrated-full.avif?v=1','rpg/hands/staff/robin.webp'):BabaArt.image('rpg/hands/staff/'+hero+'.webp');
  }
  return staffPortrait;
 }
 function illustratedStaff(ctx,hero,w,h,contact,pose,scene){
  const portrait=staffArt(hero);
  if(!BabaArt.ready(portrait))return false;
  const art=equipmentImage(portrait,scene,.90);
  const width=Math.min(w*.93,h*.69),height=width*portrait.naturalHeight/portrait.naturalWidth;
  const left=w<h?(w-width)*.5:w*.57-width*.5;
  const pivotX=left+width*.76,pivotY=h+height*.016;
  const rotation=Math.max(-.055,Math.min(.055,(pose.lift||0)*.22+(pose.roll||0)*.30));
  const localX=-width*.76,localY=-height;
  const sx=localX+width*.10,sy=localY+height*.013;
  const x=pivotX+sx*Math.cos(rotation)-sy*Math.sin(rotation),y=pivotY+sx*Math.sin(rotation)+sy*Math.cos(rotation);
  ctx.save();ctx.strokeStyle='rgba(246,250,227,.82)';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo((x+contact.x)/2,(y+contact.y)/2+12*(1-(pose.load||0)),contact.x,contact.y);ctx.stroke();
  ctx.translate(pivotX,pivotY);ctx.rotate(rotation);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(art,localX,localY,width,height);ctx.restore();return true;
 }
 function poweredRig(ctx,gear,hero,guide){
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);rodGrip(ctx,gear);
  const p=profile(gear),geometry=reelGeometry(gear,p,p.width,reelMount(gear));
  const view=modelView(ctx,gear,2,180);
  if(!view)reelBody(ctx,gear.img,p,geometry,false,gear.scene,gear.glowing);
  ctx.restore();
  const feed=project(...(view?view.point(view.outlet):geometry.point(p.line)));
  stroke(ctx,...feed,...guide,'rgba(230,242,230,.8)',1.25);
  GripArt.rod(ctx,hero,project(-116,0),angle,20,true,gear.scene);
  GripArt.rod(ctx,hero,project(68,0),angle,24,false,gear.scene);
 }
 function singleHandle(ctx,stub,vx,vy,gear){
  const [x,y]=stub,ex=x+vx,ey=y+vy;
  ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);
  ctx.bezierCurveTo(x+vx*.20+5,y+vy*.20,x+vx*.72-4,y+vy*.80,ex,ey);
  ctx.strokeStyle='#30343b';ctx.lineWidth=7;ctx.stroke();
  ctx.strokeStyle=gear.artKey==='knightReel'?'#ce9d4b':'#b4bcbd';ctx.lineWidth=3.8;ctx.stroke();
  ctx.strokeStyle='#e1e2dd';ctx.lineWidth=1;ctx.stroke();
 }
 function paint(ctx,gear,hero,guide,phase){
  if(gear.reel==='electricReel'){poweredRig(ctx,gear,hero,guide);return;}
  const p=profile(gear),geometry=reelGeometry(gear,p,p.width,reelMount(gear));
  const footY=gear.bait?-10:8;
  let thumb,palmSize;
  const modelWidth=(gear.bait?127:149)+(gear.bait?1.5:2.35)*Math.min(12,gear.rank||0);
  const mount=(point,ref)=>{
   if(gear.bait&&hero!=='chopper'){
    const pad=ref||baitThumb(gear);
    thumb=point([pad[0]-.028,pad[1]+.078]);
    // Both palm layers share a stable reel-relative size.
    palmSize=Math.max(38,Math.min(74,Math.max(modelWidth*.34,-thumb[1])));
    GripArt.palm(ctx,hero,thumb,0,palmSize,gear.scene,true);
   }
   rodGrip(ctx,gear);
  };
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  const illustrated=modelView(ctx,gear,2,modelWidth,true,footY,mount);
  if(!illustrated)mount(geometry.point);
  const facing=illustrated||(gear.bait?aimBaitReel(ctx,gear,p,geometry,guide):null);
  if(!facing)reelBody(ctx,gear.img,p,geometry,true,gear.scene,gear.glowing);
  const point=facing?facing.point:geometry.point;
  const axle=point(facing?.axle||p.axle),feed=project(...point(facing?.outlet||p.line));
  // The toy's axle is inset in its flat side plate; its small crank projects past that rim.
  const toyBait=gear.bait&&baitKey(gear)==='toyB';
  const outboard=toyBait?52:26;
  const stub=[axle[0]+(gear.bait?12:10),axle[1]+(gear.bait?-outboard:4)];
  const home=!gear.bait&&facing?.neutral?point(facing.neutral):[stub[0]+(toyBait?30:gear.bait?38:-8),stub[1]+(gear.bait?-9:39)];
  const radiusX=home[0]-stub[0],radiusY=home[1]-stub[1],depth=gear.bait?.71:.86;
  const c=Math.cos(phase),s=Math.sin(phase);
  const vx=radiusX*c-radiusY*s/depth,vy=depth*radiusX*s+radiusY*c;
  ctx.restore();
  stroke(ctx,...feed,...guide,'rgba(233,245,235,.82)',1.25);
  if(gear.bait){
   if(hero==='chopper')GripArt.hoof(ctx,'hoofRod',project(28,0),55,angle,gear.scene);
   else GripArt.palm(ctx,hero,project(...thumb),angle,palmSize,gear.scene);
  }else{
   // Align the reel stem with the space between the loaded middle and ring finger.
   GripArt.rod(ctx,hero,project(0,0),angle,19,false,gear.scene);
  }
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  stroke(ctx,...axle,...stub,'#303238',8);stroke(ctx,axle[0],axle[1]-2,stub[0],stub[1]-2,'#ccd0cb',3);
  const cloven=hero==='chopper',roll=Math.sin(phase)*.08;
  const knobAxis=cloven?(-angle+(gear.bait?-1.03:.66)+roll):-angle-.13;
  if(gear.bait)doubleHandle(ctx,stub,vx,vy,gear.scene,!cloven,knobAxis);
  else singleHandle(ctx,stub,vx,vy,gear);
  ctx.restore();
  const crank=project(stub[0]+vx,stub[1]+vy);
  if(cloven){
   // Seat the split hoof on the actual knob's midpoint at every crank angle.
   const face=knobAxis+angle;
   const width=gear.bait?Math.hypot(vx,vy)*.64:25;
   if(!gear.bait)drawKnob(ctx,...crank,width,face,gear.scene);
   crank[0]+=Math.cos(face)*width*.46;crank[1]+=Math.sin(face)*width*.46;
  }
  GripArt.knob(ctx,hero,crank,gear.bait?39:32,gear.bait,gear.scene,roll);
 }
 function stageReel(ctx,gear,x,y,axis,size,view=0){
  if(!gear.img?.naturalWidth&&!prepareAngles(viewKey(gear))?.naturalWidth)return;
  const p=profile(gear),width=size*(.090+gear.rank*.001);
  const geometry=reelGeometry(gear,p,p.width,reelMount(gear));
  // Grip is on the rod, not the centre of the reel. Mount just aft of the hand.
  const offset=gear.bait?.008:.045;
  ctx.save();ctx.translate(x-Math.cos(axis)*size*offset,y-Math.sin(axis)*size*offset);ctx.rotate(axis);
  if(angleSets[viewKey(gear)]){
   ctx.save();ctx.scale(-1,1);
   const drawn=modelView(ctx,gear,view,width*1.16,false,size*(gear.bait?-.007:.007));ctx.restore();
   if(drawn){ctx.restore();return;}
  }
  ctx.scale(-width/p.width,width/p.width);
  if(gear.bait&&gear.reel!=='electricReel'){
   const m=leftCrankView([0,geometry.footY],geometry.point(baitFacing[baitKey(gear)][1]));
   ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);
  }
  reelBody(ctx,gear.img,p,geometry,false,gear.scene,gear.glowing);ctx.restore();
 }
 // Reel-foot center and edge slope measured in the source art.
 const reelMounts={
  electricReel:[.36,.85,.02],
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
  return reelMounts[angleKey(artKey||reel)]||reelMounts[bait?'toyB':'toyS'];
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
  const view=viewKey(gear),image=prepareAngles(view);
  if(image?.naturalWidth){
   ctx.save();ctx.translate(x,y);ctx.scale(-1,1);
   const painted=modelView(ctx,gear,0,size*1.18,false,0);ctx.restore();
   if(painted){
    if(!bait)return;
    const [tx,ty]=painted.point(painted.grip||[.45,.33]);return [x-tx,y+ty];
   }
  }
  if(!img?.naturalWidth)return;
  const [u,v,slope]=reelMount(gear);
  const width=size*img.naturalWidth/img.naturalHeight;
  const art=equipmentImage(img,'windmill');
  // The face on the left of the source points toward the tip (positive cabin X).
  ctx.save();
  ctx.translate(x,y);
  if(gear.glowing)glow(ctx);
  ctx.scale(-1,1);ctx.rotate(-Math.atan(slope));
  let mirror=null;
  if(bait&&gear.reel!=='electricReel'){
   const [ox,oy]=baitFacing[baitKey(gear)][1];mirror=leftCrankView([0,0],[(ox-u)*width,(oy-v)*size]);
   ctx.transform(mirror.a,mirror.b,mirror.c,mirror.d,0,0);
  }
  ctx.drawImage(art,-width*u,-size*v,width,size);
  ctx.restore();
  if(bait){
   const [tu,tv]=baitThumb(gear),[dx,dy]=through(mirror,[(tu-u)*width,(tv-v)*size]);
   const turn=-Math.atan(slope);
   return [x-dx*Math.cos(turn)+dy*Math.sin(turn),y+dx*Math.sin(turn)+dy*Math.cos(turn)];
  }
 }
 function staff(ctx,img,x,y,axis,length,view=0,scene='fishing'){
  const atlas=BabaArt.image('rpg/rig/staff-views.webp'),ready=!!atlas.naturalWidth;
  const source=ready?atlas:img;if(!source?.naturalWidth)return;
  const sw=source.naturalWidth/(ready?3:1),sh=source.naturalHeight;
  const height=length*1.18,width=height*sw/sh,col=ready?view:0;
  ctx.save();ctx.translate(x,y);ctx.rotate(axis+Math.PI/2);
  ctx.drawImage(equipmentImage(source,scene,.82),col*sw,0,sw,sh,-width*.5,-length,width,height);
  ctx.restore();
 }
 function staffHands(ctx,hero,x,y,axis,length,scene='fishing'){
  const reach=Math.min(126,length*.34);
  const front=[x+reach*Math.cos(axis),y+reach*Math.sin(axis)];
  const back=[x-Math.min(50,length*.12)*Math.cos(axis),y-Math.min(50,length*.12)*Math.sin(axis)];
  GripArt.rod(ctx,hero,front,axis+Math.PI,19,true,scene);
  GripArt.rod(ctx,hero,back,axis+Math.PI,21,false,scene);
 }
 return {staff,staffHands,illustratedStaff,paint,prepare,prepareGear,prepareAngles,stageReel,stageGrip,cabinReel,equipmentColor,equipmentImage,drawThumb,handColors};
})();
