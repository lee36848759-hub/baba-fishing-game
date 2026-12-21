// Coordinates in this rig are relative to the reel seat. Positive X runs down the rod toward the player.
const FightRig = (() => {
 const angle = Math.atan2(.76, .65), cs = Math.cos(angle), sn = Math.sin(angle);
 const gripStart=-219,gripEnd=123,fallbackEnd=177;
 const seat = [206 - cs * gripStart, 172 - sn * gripStart];
 // Original-resolution illustrated perspectives. Never reuse a different model's
 // views as a generic substitute. All coordinates are relative to each atlas cell.
 const angleSets={
  electricReel:{path:'rpg/angles/electric-reel-hd.webp?v=2',fallback:'rpg/angles/electric-reel.webp',cols:3,views:[
   // In the first-person grip the right hand supplies the knob, leaving the original crank.
   {foot:[.32,.90],outlet:[.30,.52],clip:[[0,0],[.755,0],[.755,1],[0,1]]},
   {foot:[.27,.89],outlet:[.25,.49]},
   {foot:[.27,.90],outlet:[.23,.46]}]},
  ...BabaArt.reels
 };
 function angleKey(key){return String(key||'').replace(/High$/,'');}
 function viewKey(gear){
  const key=angleKey(gear.reel);
  return angleSets[key]?key:angleKey(gear.artKey||(gear.bait?'toyB':'toyS'));
 }
 function prepareAngles(key){
  if(angleKey(key)==='reelB1')return BabaArt.image(blueMountPath);
  const meta=angleSets[angleKey(key)];return meta?BabaArt.image(meta.path,meta.fallback):null;
 }
 // The mounting foot stays on the original rod. Turn the left-side artwork
 // about that foot so its levelwind faces the first guide.
 // All three cameras use the same mounting shoe, spool, and left-side crank.
 // The coordinates below are landmarks on the approved full assembly, in source pixels.
 const blueMountPath='rpg/rig/grips/blue-bait-mounted.webp?v=1';
 const blueParts={
  whole:[0,0,945,565,248,214,1312,785],body:[0,569,798,550,420,214,1140,785],
  knob:[804,580,211,122,259,343,232,134],upper:[816,717,125,169,468,343,132,178],
  lower:[804,892,187,184,516,450,205,202],nut:[816,1085,59,54,514,470,59,54]
 };
 const blueFoot=[861,540],blueSpool=[902,350],blueOutlet=[651,337];
 const blueShaft=[548,500],bluePins=[[484,380],[696,608]];
 const blueRear=Math.atan2(889-41,1471-32);
 function blueImage(gear){
  return angleKey(gear.artKey||gear.reel)==='reelB1'?BabaArt.image(blueMountPath):null;
 }
 function blueFrame(x,y,rear,width){
  const turn=rear-blueRear,scale=width/505,dx=Math.cos(turn)*scale,dy=Math.sin(turn)*scale;
  const tx=x-dx*blueFoot[0]+dy*blueFoot[1],ty=y-dy*blueFoot[0]-dx*blueFoot[1];
  return {dx,dy,tx,ty,scale,point:([u,v])=>[tx+dx*u-dy*v,ty+dy*u+dx*v]};
 }
 function bluePart(ctx,art,part){ctx.drawImage(art,...blueParts[part]);}
 function bluePin(index,phase){
  const c=Math.cos(phase),s=Math.sin(phase),sign=index?1:-1;
  return [590+sign*(106*c+85*s),494+sign*(114*c-79*s)];
 }
 function blueLever(ctx,art,part,rest,pin){
  const [cx,cy]=blueShaft,ax=rest[0]-cx,ay=rest[1]-cy,bx=pin[0]-cx,by=pin[1]-cy;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.atan2(by,bx));
  ctx.scale(Math.hypot(bx,by)/Math.hypot(ax,ay),1);ctx.rotate(-Math.atan2(ay,ax));ctx.translate(-cx,-cy);
  bluePart(ctx,art,part);ctx.restore();
 }
 function drawBlue(ctx,image,gear,frame,phase=0){
  const {dx,dy,tx,ty}=frame,art=equipmentImage(image,gear.scene,.8);
  ctx.save();ctx.transform(dx,dy,-dy,dx,tx,ty);
  forgeReelAura(ctx,gear.reelGlow,248,214,1312,785);
  if(gear.reelGlow==='rainbow')glow(ctx);
  if(Math.abs(phase)<.001){bluePart(ctx,art,'whole');}
  else{
   const top=bluePin(0,phase),bottom=bluePin(1,phase);
   ctx.lineCap='round';
   stroke(ctx,659,471,...blueShaft,'#32363a',32);stroke(ctx,657,465,550,495,'#989e9f',12);
   bluePart(ctx,art,'body');
   blueLever(ctx,art,'upper',bluePins[0],top);blueLever(ctx,art,'lower',bluePins[1],bottom);
   for(const [index,pin] of [top,bottom].entries()){
    ctx.save();ctx.translate(...pin);if(index)ctx.scale(1.12,1.12);ctx.translate(-bluePins[0][0],-bluePins[0][1]);
    bluePart(ctx,art,'knob');ctx.restore();
   }
   bluePart(ctx,art,'nut');
  }
  ctx.restore();
 }
 function blueFight(ctx,image,gear,hero,guide,phase){
  const width=127+1.5*Math.min(12,gear.rank||0),frame=blueFrame(...seat,angle,width);
  const thumb=frame.point(blueSpool),cloven=hero==='chopper';
  if(!cloven)GripArt.palm(ctx,hero,thumb,-angle,width*.42,gear,true);
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  stroke(ctx,-222,0,-90,0,gear.color,gear.rod?11:9);stroke(ctx,-222,-2,-90,-2,gear.trim,1.7);
  ctx.restore();
  stroke(ctx,...frame.point(blueOutlet),...guide,'rgba(233,245,235,.82)',1.25);
  drawBlue(ctx,image,gear,frame,phase);
  if(cloven)GripArt.hoof(ctx,'hoofRod',frame.point([976,589]),width*.48,-1.06,gear);
  else GripArt.palm(ctx,hero,thumb,-angle,width*.42,gear);
  const [px,py]=bluePin(1,phase);
  const contact=cloven?[px-157,py+29]:[px-25,py+7];
  GripArt.knob(ctx,hero,frame.point(contact),width*(cloven?.34:.37),false,gear,Math.sin(phase)*.08);
 }
 const rightBaitAtlas={path:'rpg/rig/grips/bait-b1.webp',cols:4,bodyView:3,rightFacing:true,views:[{foot:[.49,.70636],outlet:[.35,.42385],axle:[.49,.57376]},{foot:[.25,.65447],outlet:[.21,.48727],axle:[.59,.52187]},{foot:[.26,.65447],outlet:[.22,.45844],axle:[.61,.53916],grip:[.3,.37196]},{foot:[.305,.881],outlet:[.21,.578],axle:[.894,.648],grip:[.415,.376]}]};
 function manualBait(gear){return gear.bait&&gear.reel!=='electricReel';}
 // The horizontal foot slides inside the rod seat. Keep a narrow, flared
 // stem at the anchor, then expose the entire reel below the shoe.
 // Build the path in units of reel width, without moving the hand or axle.
 function clipSpinningFoot(ctx,x,y,w,h,tilt,depth){
  ctx.save();ctx.translate(x,y);ctx.scale(w,h);ctx.rotate(tilt);
  ctx.beginPath();
  ctx.moveTo(-2,depth);ctx.lineTo(-.080,depth);
  ctx.lineTo(-.084,-.022);ctx.lineTo(.084,-.022);
  ctx.lineTo(.080,depth);ctx.lineTo(2,depth);
  ctx.lineTo(2,2);ctx.lineTo(-2,2);ctx.closePath();
  ctx.restore();ctx.clip();
 }
 function modelView(ctx,gear,view,width,bodyOnly=false,mountOffset=gear.bait?-8:8,beforeBody,poseAngle=0,rightBait=false){
  const key=viewKey(gear),blueRight=rightBait&&angleKey(gear.artKey||gear.reel)==='reelB1';
  const meta=blueRight?rightBaitAtlas:angleSets[key],img=blueRight?BabaArt.image(rightBaitAtlas.path):prepareAngles(key);
  if(!meta||!img?.naturalWidth)return null;
  const tileWidth=img.naturalWidth/meta.cols,tileHeight=img.naturalHeight,height=width*tileHeight/tileWidth;
  const index=bodyOnly&&view===2&&meta.bodyView!=null?meta.bodyView:Math.max(0,Math.min(2,Math.round(view)));
  const v=meta.views[index],[ax,ay]=v.foot,sgn=(v.flip?-1:1)*(rightBait&&!meta.rightFacing?-1:1);
  // Rigidly rotate the entire product about its mounting shoe, including every
  // contact point. The spool, rotor, bail and gearbox always share one frame.
  const correction=poseAngle-(v.tilt||0)*sgn,c=Math.cos(correction),s=Math.sin(correction);
  const point=([u,y])=>{
   const dx=(u-ax)*width*sgn,dy=(y-ay)*height;
   return [dx*c-dy*s,mountOffset+dx*s+dy*c];
  };
  const art=equipmentImage(img,gear.scene,.80);
  mountReel(ctx,gear.reelGlow,width,height,()=>{
   ctx.translate(0,mountOffset);ctx.rotate(correction);ctx.scale(sgn,1);ctx.translate(-ax*width,-ay*height);
  },()=>{
   if(!gear.bait&&key!=='electricReel')clipSpinningFoot(ctx,ax*width,ay*height,width,width,v.tilt||0,.094);
   if(bodyOnly&&v.clip){
    ctx.beginPath();v.clip.forEach(([u,y],i)=>i?ctx.lineTo(u*width,y*height):ctx.moveTo(u*width,y*height));ctx.closePath();ctx.clip();
   }
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   ctx.drawImage(art,index*tileWidth,0,tileWidth,tileHeight,0,0,width,height);
  },beforeBody,point,v.grip,bodyOnly&&!gear.bait);
  if(meta.bareThird&&view===2&&!bodyOnly){
   ctx.save();
   const hub=point(v.axle);
   doubleHandle(ctx,hub,-width*.095,width*.22,gear.scene,false,Math.PI);
   ctx.restore();
  }
  return {point,outlet:v.outlet,axle:v.axle,grip:v.grip,neutral:v.neutral};
 }
 function rainbowBlank(ctx,x,y,tipX,tipY,seconds=0){
  const coat=ctx.createLinearGradient(x,y,tipX,tipY);
  const hues=[355,27,51,131,186,222,282];
  for(let i=0;i<hues.length;i++){
   const highlight=(1+Math.cos(seconds*1.8-i*.92))/2;
   coat.addColorStop(i/(hues.length-1),'hsl('+hues[i]+' 88% '+(54+18*highlight)+'%)');
  }
  return coat;
 }
 function equipmentColor(color,scene){
  if(scene!=='cabin'&&BabaArt.tackleColor)return BabaArt.tackleColor(color,scene);
  const light=BabaArt.lights[scene]||BabaArt.lights.fishing,tint=light.ambient,amount=light.strength*.66;
  const blend=i=>Math.round(parseInt(color.slice(i,i+2),16)*(1-amount+amount*parseInt(tint.slice(i,i+2),16)/255)).toString(16).padStart(2,'0');
  return '#'+[1,3,5].map(blend).join('');
 }
 function equipmentImage(img,scene,intensity,compose){
  return BabaArt.material(img,scene,intensity,compose,'tackle');
 }
 function prepare(hero){return GripArt.prepare(hero);}
 function prepareGear(gear,hero){
  if(gear.reel==='electricReel'||gear.rod==='staffUpper')GripArt.prepareHeld(hero,gear.sleeves,gear.scene);
  if(gear.rod==='staffUpper'){
   const plate=staffPlate();
   BabaArt.prime?.(plate,gear.scene,.90,undefined,'tackle');
   staffArt(hero);BabaArt.image('rpg/rig/staff-views.webp');return;
  }
  if(!gear.bait)GripArt.prepareSpin(hero,gear.sleeves,gear.scene);
  GripArt.prepare(hero,gear.bait);
  if(blueImage(gear)){BabaArt.image(rightBaitAtlas.path);paddles();BabaArt.image('rpg/rig/grips/trigger-seat.webp');return;}
  prepareAngles(viewKey(gear));
  if(gear.bait&&gear.reel!=='electricReel'){paddles();BabaArt.image('rpg/rig/grips/trigger-seat.webp');}
  else BabaArt.image('rpg/rig/rod-seats.webp');
 }
 function project(x,y){return [seat[0]+cs*x-sn*y,seat[1]+sn*x+cs*y];}
 function stroke(ctx, x1,y1,x2,y2,color,width) {
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
 }
 // Source landmarks on the rod sprite; all cameras place the reel foot at the seat.
 const royalRodFit={blank:.35,foregrip:.60,seat:.83,fightHeight:24,spinHeight:36.5};
 let royalSprite,fusionSprite,crystalSprite,obsidianSprite;
 const fusionMaterials=new WeakSet();
 function royalRodImage(art){
  if(art==='obsidianRod')return obsidianSprite??=BabaArt.image('rpg/volcano/shaft.webp');
  if(art==='crystalRod')return crystalSprite??=BabaArt.image('rpg/castle/crystalShaft.webp');
  if(art==='fusionRod')return fusionSprite??=BabaArt.image('rpg/island/fusionRod.webp');
  if(art!=='royalRod')return null;
  return royalSprite??=BabaArt.image('rpg/rig/royal-rod.webp');
 }
 // The atlas runs from the tip on the left to the butt on the right.
 function royalSpan(ctx,art,tip,base,from,to,height,overlap=0){
  const dx=base.x-tip.x,dy=base.y-tip.y;
  ctx.save();ctx.translate(tip.x,tip.y);ctx.rotate(Math.atan2(dy,dx));
  // Fusion's blank occupies less of the atlas than its grip. Taper the
  // transverse correction into the seat without moving the rod joints.
  const fusion=fusionMaterials.has(art),length=Math.hypot(dx,dy);
  const slices=fusion&&to>.60&&from<.78?8:1;
  for(let i=0;i<slices;i++){
   const step=(to-from)/slices,start=from+i*step,t=start+step/2;
   const scale=fusion?2.3-.95*Math.min(1,Math.max(0,(t-.60)/.18)):1;
   const h=height*scale;
   ctx.drawImage(art,art.width*start,0,art.width*step,art.height,
    length*i/slices,-h*.5,length/slices+(i===slices-1?overlap:.5),h);
  }
  ctx.restore();
 }
 // Use the same joints as the line guides so the pattern bends with the blank.
 function royalFlex(ctx,art,nodes,baseFraction,height){
  const count=nodes.length-1,step=baseFraction/count;
  for(let i=1;i<=count;i++){
   royalSpan(ctx,art,nodes[i],nodes[i-1],(count-i)*step,(count-i+1)*step,height,.5);
  }
 }
 function royalFieldArt(gear){
  if(!gear.rodImage?.naturalWidth)return null;
  const art=equipmentImage(gear.rodImage,gear.scene,.8);
  if(art&&gear.rodImage===fusionSprite)fusionMaterials.add(art);
  return art;
 }
 // One guide with a metal foot, two support legs and a dark ceramic insert.
 function royalGuide(ctx,x,y,axis,side,r,edge,spin=false){
  const center=side*(edge+r*1.30);
  ctx.save();ctx.translate(x,y);ctx.rotate(axis);
  ctx.lineWidth=Math.max(.6,r*.23);ctx.strokeStyle='#4c5261';
  ctx.beginPath();ctx.moveTo(-r*1.45,side*edge);ctx.lineTo(-r*.36,center);ctx.moveTo(r*.36,center);ctx.lineTo(r*.95,side*edge);ctx.stroke();
  ctx.beginPath();ctx.ellipse(0,center,r*.57,r,0,0,Math.PI*2);
  ctx.strokeStyle='#3f4550';ctx.lineWidth=Math.max(1,r*.40);ctx.stroke();
  ctx.strokeStyle=spin?finish(ctx.createLinearGradient(0,center-r,0,center+r),brass):'#d6d8da';
  ctx.lineWidth=spin?Math.max(.6,r*.24):Math.max(.45,r*.15);ctx.stroke();
  ctx.restore();return [x-Math.sin(axis)*center,y+Math.cos(axis)*center];
 }
 const spinForeshortening=.72,spinThickness=1.16;
 const [jointX,jointY]=project(gripStart*spinForeshortening,0);
 const spinJoint={x:jointX,y:jointY};
 function royalStrippingGuide(ctx,spinning=false){
  const center=project(-143*(spinning?spinForeshortening:1),0);
  return royalGuide(ctx,...center,angle,1,6,3.1,spinning);
 }
 function royalStage(ctx,art,hx,hy,tx,ty,tail,height,bend=0,rise=0,side=1,sGrade=false,forged=false,obsidian=false,time){
  const dx=tx-hx,dy=ty-hy,span=Math.hypot(dx,dy);
  if(span<1)return;
  const ux=dx/span,uy=dy/span;
  const grip={x:hx,y:hy},butt={x:hx-ux*tail,y:hy-uy*tail};
  // Keep the jewel inside a short, rigid foregrip even when the blank foreshortens.
  const fore=Math.min(span*.19,tail*.83),joint={x:hx+ux*fore,y:hy+uy*fore};
  const nodes=[];
  for(let i=0;i<=10;i++){
   const t=i/10,u=1-t,bow=3*u*t;
   nodes.push({x:joint.x+(tx-joint.x)*t+bow*(u*.25+t)*bend,y:joint.y+(ty-joint.y)*t-bow*(u*.012+t*.025)*rise});
  }
  if(sGrade||forged)rodAura(ctx,butt,nodes,height,forged);
  if(obsidian)rodFlames(ctx,butt,nodes,height,time);
  royalFlex(ctx,art,nodes,royalRodFit.foregrip,height);
  royalSpan(ctx,art,joint,grip,royalRodFit.foregrip,royalRodFit.seat,height);
  royalSpan(ctx,art,grip,butt,royalRodFit.seat,1,height);
  const guides=[];
  for(const i of [1,3,5,7,9,10]){
   const node=nodes[i],prev=nodes[i-1],t=i/10;
   const tangent=Math.atan2(node.y-prev.y,node.x-prev.x);
   guides.push(royalGuide(ctx,node.x,node.y,tangent,side,Math.max(.65,height*(.27-.18*t)),height*.22*(1-t)));
  }
  ctx.save();ctx.strokeStyle='rgba(225,236,229,.68)';ctx.lineWidth=Math.max(.5,height*.045);
  ctx.beginPath();for(const [i,point] of guides.entries())i?ctx.lineTo(...point):ctx.moveTo(...point);
  ctx.stroke();ctx.restore();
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
 // Share the inventory gem across the three camera views without moving the grip.
 function rodFinish(rod,assets){
  if(rod?.art!=='cursedRod')return rod;
  return {...rod,blank:'#373541',trim:'#ae8ec1',collar:assets.cursedRod};
 }
 function drawCollar(ctx,gear,width){
  if(!gear.collar?.naturalWidth)return;
  const art=equipmentImage(gear.collar,gear.scene,.8);
  // The eye is centred at (29%,70.4%) on the diagonal rod icon.
  const span=width*.26,side=span*3.54;
  ctx.save();ctx.translate(-width*.46,0);
  ctx.beginPath();ctx.rect(-span*.5,-span*.25,span,span*.5);ctx.clip();
  ctx.rotate(-2.35);
  ctx.drawImage(art,-side*.29,-side*.704,side,side);ctx.restore();
 }
 function stageGrip(ctx,gear,x,y,axis,size,view){
  if(blueImage(gear)?.naturalWidth)return;
  ctx.save();ctx.translate(x,y);ctx.rotate(axis);ctx.scale(-1,1);
  drawCollar(ctx,gear,size*.255);
  gripTexture(ctx,gear,size*.255,view);ctx.restore();
 }
 // Keep the equipped paint under the clear coat. Ribbons follow the
 // normal to the bent blank so that reflections never break at a joint.
 const gloss=[
  [-1,1,'#07152945'],[-1,-.88,'#42251ba3'],[-.88,-.74,'#f5bc5eaa'],
  [-.74,-.12,'#fff6d318'],[-.69,-.37,'#fff1d82e'],[-.62,-.48,'#fffbf1da'],
  [.06,.76,'#020e2285'],[.72,.90,'#82e7ff55'],[.94,1,'#27172c99']
 ];
 function blankRadius(gear){
  return gear.rod?5.5*Math.sqrt(gear.diameter||1):4.5;
 }
 function spinBlank(ctx,gear,nodes,coat){
  const n=nodes.length-1,root=blankRadius(gear)*spinThickness;
  const edges=nodes.map(({x,y},i)=>{
   const a=nodes[Math.max(0,i-1)],b=nodes[Math.min(n,i+1)];
   const r=((root-.72)*(1-i/n)**1.18+.72)/Math.hypot(a.x-b.x,a.y-b.y);
   return {x,y,dx:(b.y-a.y)*r,dy:(a.x-b.x)*r};
  });
  function ribbon(lo,hi,color){
   ctx.fillStyle=color;ctx.beginPath();
   for(let i=0;i<=n;i++){
    const p=edges[i];ctx.lineTo(p.x+lo*p.dx,p.y+lo*p.dy);
   }
   for(let i=n;i>=0;i--){
    const p=edges[i];ctx.lineTo(p.x+hi*p.dx,p.y+hi*p.dy);
   }
   ctx.closePath();ctx.fill();
  }
  ribbon(-1,1,coat);
  for(const band of gloss)ribbon(...band);
 }
 function spinBase(ctx,gear){
  const r=blankRadius(gear);
  ctx.fillStyle=gear.color;ctx.fillRect(gripStart,-r,160,2*r);
  for(const [lo,hi,color] of gloss){
   ctx.fillStyle=color;ctx.fillRect(gripStart,r*lo,160,r*(hi-lo));
  }
  const metal=finish(ctx.createLinearGradient(0,-r,0,r),metalIn(gear.scene,brass));
  for(const [x,w] of [[-216,3],[-208,1.6],[-150,2],[-144,5],[-136,2],[-110,4]]){
   ctx.fillStyle=gear.trim||'#291b15';ctx.fillRect(x-1,-r-.4,w+2,2*r+.8);
   ctx.fillStyle=metal;ctx.fillRect(x,-r-.6,w,2*r+1.2);
  }
 }
 function rodGrip(ctx,gear){
  const royal=royalFieldArt(gear);
  if(royal){
   // Match the spinning seat's diameter at the fingers. Keep the guides,
   // reel foot and flexible part of the rod at their original positions.
   const h=gear.bait?royalRodFit.fightHeight:royalRodFit.spinHeight,handleHeight=royalRodFit.fightHeight*1.34;
   royalSpan(ctx,royal,{x:gripStart,y:0},{x:-93,y:0},royalRodFit.blank,royalRodFit.foregrip,h,.5);
   royalSpan(ctx,royal,{x:-93,y:0},{x:0,y:0},royalRodFit.foregrip,royalRodFit.seat,handleHeight,.5);
   royalSpan(ctx,royal,{x:0,y:0},{x:gripEnd,y:0},royalRodFit.seat,1,handleHeight);
   return;
  }
  if(gear.bait){
   stroke(ctx,gripStart,0,fallbackEnd,0,gear.color,gear.rod?11:9);
   stroke(ctx,gripStart,-2,145,-2,gear.trim,1.7);
   for(const x of [-199,-192,-157])stroke(ctx,x,-5,x,5,gear.trim,2);
  }else spinBase(ctx,gear);
  const width=gear.rod==='electricRod'?352:gear.bait?316:285;
  drawCollar(ctx,gear,width);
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
  mobidon:{foot:[300/540,15/534],axle:[311/540,317/534],line:[46/540,268/534],width:169,
   clip:[[0,0],[1,0],[1,.8],[.65,.8],[.607,.714],[.615,.657],[.546,.61],[.48,.68],[.382,.82],[0,.82]]},
  crystal:{foot:[.53,.049],axle:[441/550,284/550],line:[105/550,421/550],width:167},
  toyS:{foot:[.60,.080],axle:[.64,.77],line:[.12,.66],width:144,shear:.30,shoe:.09},
  // Clip the stationary crank only during reeling. Preserve the spool and bail.
  cursed:{foot:[.58,.043],axle:[.832,.554],line:[.338,.27],width:146,
   clip:[[0,0],[1,0],[1,.61],[.923,.624],[.842,.605],[.776,.578],[.744,.567],[.69,.602],[.622,.65],[.57,.75],[0,.75]]},
  spin:{foot:[.63,.071],axle:[.81,.55],line:[.33,.27],width:146,shear:-.27,shoe:.075,clip:[[0,0],[1,0],[1,.53],[.87,.65],[.65,.76],[0,.76]]},
  toyB:{foot:[.53,.91],axle:[.22,.56],line:[.37,.51],width:134},
  low:{foot:[0.725,.665],axle:[0.3,.46],line:[0.81,.35],width:155,clip:[[1.0,0.0],[0.35,0.0],[0.31,0.2],[0.28,0.34],[0.24,0.47],[0.33,0.62],[0.46,0.78],[1.0,0.78]]},
  round:{foot:[0.765,.59],axle:[0.2,.43],line:[0.88,.39],width:153,clip:[[1.0,0.0],[0.27,0.0],[0.26,0.23],[0.15,0.34],[0.14,0.47],[0.24,0.56],[0.44,0.67],[1.0,0.71]]}
 };
 function profile(gear) {
  if(gear.artKey==='mobidonReel')return profiles.mobidon;
  if(gear.artKey==='crystalReel')return profiles.crystal;
  if(gear.artKey==='cursedReel'||gear.reel==='cursedReel')return profiles.cursed;
  if(gear.artKey==='fusionReel')return {foot:[.58,.055],axle:[.76,.61],line:[.08,.50],width:146,shear:-.05,shoe:.07,clip:[[0,0],[1,0],[1,.61],[.82,.68],[.65,.722],[.57,.78],[0,.83]]};
  if(gear.reel==='electricReel')return {foot:[.33,.84],width:154,line:[.16,.39]};
  if(!gear.reel)return gear.bait?profiles.toyB:profiles.toyS;
  if(!gear.bait)return profiles.spin;
  const model=String(gear.artKey||gear.reel).match(/reelB(\d+)/);return model&&Number(model[1])<4?profiles.low:profiles.round;
 }
 function reelGeometry(gear,p,width,mount,poseAngle=0,reflect=false) {
  const img=gear.img;
  const height=img?.naturalWidth?width*img.naturalHeight/img.naturalWidth:width;
  const [u0,v0,slope]=mount||[...p.foot,0],footY=gear.bait?-8:8;
  const sign=reflect?-1:1,turn=poseAngle-Math.atan(slope*sign),c=Math.cos(turn),s=Math.sin(turn);
  const point=([u,v])=>{
   const dx=(u-u0)*width*sign,dy=(v-v0)*height;
   return [dx*c-dy*s,footY+dx*s+dy*c];
  };
  return {span:width,height,turn,footY,u0,v0,point,sign,spinning:!gear.bait&&gear.reel!=='electricReel'};
 }
 const steadyGlow=window.matchMedia('(prefers-reduced-motion: reduce)');
 function glow(ctx){
  const pulse=steadyGlow.matches ? 0.5 : (1+Math.sin(performance.now()*Math.PI/2800))/2;
  ctx.shadowColor='#ffd36c';
  ctx.shadowBlur=3+5*pulse;
 }
 function reelGlow(reel){
  if(reel?.forgeLevel===7)return 'forge';
  if(reel?.grade==='S')return 'epic';
  return reel?.art==='rainbowReel'?'rainbow':null;
 }
 function epicPulse(){
  return steadyGlow.matches ? .65 : (1-Math.cos(performance.now()*2*Math.PI/2600))*.5;
 }
 // Reuse seven soft lights along the blank or around the reel's housing.
 function forgeLights(ctx){
  const phase=steadyGlow.matches?0:(performance.now()*.06)%360;
  return Array.from({length:7},(_,i)=>{
   const hue=Math.round(phase+i*360/7),light=ctx.createRadialGradient(0,0,0,0,0,1);
   light.addColorStop(0,'#e2fcff');
   light.addColorStop(.24,'hsla('+hue+',100%,68%,.98)');
   light.addColorStop(.58,'hsla('+hue+',100%,55%,.52)');
   light.addColorStop(1,'hsla('+hue+',100%,58%,0)');
   return light;
  });
 }
 function forgeReelAura(ctx,mode,x,y,w,h,spin=false){
  if(mode!=='forge')return;
  ctx.save();ctx.translate(x+w*.5,y+h*.5);ctx.scale(w,h);
  const lights=forgeLights(ctx),spread=spin?.275+.06*epicPulse():.35+.09*epicPulse();
  ctx.globalAlpha*=spin?.45:.8;
  lights.forEach((light,i)=>{
   const angle=i*2*Math.PI/lights.length;
   ctx.save();ctx.translate(.37*Math.cos(angle),.37*Math.sin(angle));ctx.scale(spread,spread);
   ctx.fillStyle=light;ctx.fillRect(-1,-1,2,2);ctx.restore();
  });
  ctx.restore();
 }
 // Overlap soft radial lights at even distances along the actual rod, including
 // the rigid grip. Keep their positions fixed as the glow pulses.
 function rodAura(ctx,butt,nodes,height,forged=false,spin=false){
  const pulse=epicPulse(),unit=Math.max(4,height),radius=unit*(1.5+.95*pulse),step=unit*.60;
  ctx.save();
  const lights=forged&&forgeLights(ctx);
  let index=0;
  if(!lights){
   const light=ctx.createRadialGradient(0,0,0,0,0,1);
   light.addColorStop(0,'#e2fcff');light.addColorStop(.22,'rgba(133,231,255,.88)');
   light.addColorStop(.46,'rgba(51,185,255,.55)');light.addColorStop(.72,'rgba(23,145,255,.18)');
   light.addColorStop(1,'rgba(23,145,255,0)');
   ctx.fillStyle=light;
  }
  ctx.globalAlpha*=spin&&forged?.11+.04*pulse:.25+.10*pulse;
  function stamp(x,y){
   ctx.save();ctx.translate(x,y);ctx.scale(radius,radius);
   if(lights)ctx.fillStyle=lights[Math.floor(index++/5)%lights.length];
   ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  let from=butt,next=0;
  for(const to of nodes){
   const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
   for(;next<length;next+=step)stamp(from.x+dx*next/length,from.y+dy*next/length);
   next-=length;from=to;
  }
  // Weight the final step by its length so the tip stays steady during a cast.
  ctx.globalAlpha*=1-next/step;
  stamp(from.x,from.y);
  ctx.restore();
 }
 // Sample the whole blank by arc length. Keep a fixed number of flames so
 // foreshortening during a cast doesn't restart the animation at the tip.
 function rodFlames(ctx,butt,nodes,height,seconds){
  const cycle=steadyGlow.matches?0:((seconds??performance.now()/1000)%2.5)/2.5;
  const phase=cycle*Math.PI*2;
  const count=24,segments=[];
  let from=butt,length=0;
  for(const to of nodes){
   const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy);
   if(len>0)segments.push({x:from.x,y:from.y,dx:dx/len,dy:dy/len,start:length});
   length+=len;from=to;
  }
  if(length<1)return;
  // Gravity in rod space, including the cabin's rotation and the fight wrist.
  const m=ctx.getTransform(),mag=Math.hypot(m.b,m.d)||1,upX=-m.b/mag,upY=-m.d/mag;
  const step=length/count,unit=Math.min(step*1.6,Math.max(3,height));
  ctx.save();
  const glow=ctx.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,'#ffb92acc');glow.addColorStop(.26,'#ff4800a6');
  glow.addColorStop(.64,'#ff14003b');glow.addColorStop(1,'#ff000000');
  ctx.fillStyle=glow;
  const tongues=[],sparks=[];
  let k=0;
  for(let i=0;i<count;i++){
   const f=(i+.5)/count,s=f*length;
   while(k+1<segments.length&&segments[k+1].start<=s)k++;
   const a=segments[k],u=a.dx,v=a.dy;
   const x=a.x+u*(s-a.start),y=a.y+v*(s-a.start);
   const size=unit*(1-.46*f**3),radius=size*(2.32+.22*Math.sin(phase*2-i*.62));
   ctx.save();ctx.translate(x,y);ctx.scale(radius,radius);ctx.fillRect(-1,-1,2,2);ctx.restore();
   const wind=upX*u+upY*v;
   for(const side of [-1,1]){
    const nx=side*v,ny=-side*u,lift=upX*nx+upY*ny;
    const beat=Math.sin(phase*3-i*1.34+side*1.89),flicker=Math.sin(phase*5+i*3.71+side);
    const h=size*(1.85+.78*lift)*(.93+.32*beat+.26*flicker+.17*Math.sin(i*8.91));
    const sweep=h*(.29+.43*wind+.23*Math.sin(phase*3+side*2-i*1.8));
    const sway=.32*Math.sin(phase*3+side-i*2.37),curl=.22*flicker-.38;
    const w=step*(.85+.17*beat);
    tongues.push({x,y,dx:u*w,dy:v*w,hx:h*nx+sweep*u,hy:h*ny+sweep*v,sway,curl});
   }
   const age=(i*.618+cycle*(3+i%3))%1;
   const loft=size*(1.2+age*3.17),drift=size*(.35*Math.sin(phase*3+i)+age*.8);
   const spread=size*.88*Math.sin(i*21.6),r=Math.max(.69,size*(i%3?.062:.093))*Math.sin(age*Math.PI);
   const curl=.52*Math.sin(phase*3+i*5.97);
   const dx=(upX-upY*curl)*r,dy=(upY+upX*curl)*r;
   sparks.push({x:x+upX*loft+u*drift-v*spread,y:y+upY*loft+v*drift+u*spread,dx,dy,span:i%3?1.8:4.6});
  }
  // Layer all tongues in a few compound paths instead of blurring each
  // particle. The actual shaft, guide rings, hands and reel draw above this.
  function layer(color,reach,width){
   ctx.beginPath();
   for(const a of tongues){
    const {x,y}=a,dx=a.dx*width,dy=a.dy*width;
    const hx=a.hx*reach,hy=a.hy*reach;
    const mx=x+dx*a.sway,my=y+dy*a.sway,tx=x+dx*a.curl,ty=y+dy*a.curl;
    ctx.moveTo(x-dx,y-dy);
    ctx.bezierCurveTo(x-dx*.88+hx*.24,y-dy*.88+hy*.24,mx-dx*.44+hx*.21,my-dy*.44+hy*.21,mx-dx*.38+hx*.42,my-dy*.38+hy*.42);
    ctx.bezierCurveTo(mx-dx*.32+hx*.63,my-dy*.32+hy*.63,tx-dx*.49+hx*.77,ty-dy*.49+hy*.77,x+hx,y+hy);
    ctx.bezierCurveTo(tx+dx*.14+hx*.81,ty+dy*.14+hy*.81,mx+dx*.37+hx*.66,my+dy*.37+hy*.66,mx+dx*.37+hx*.42,my+dy*.37+hy*.42);
    ctx.bezierCurveTo(mx+dx*.37+hx*.18,my+dy*.37+hy*.18,x+dx*.95+hx*.19,y+dy*.95+hy*.19,x+dx,y+dy);
    ctx.closePath();
   }
   ctx.fillStyle=color;ctx.fill();
  }
  layer('#f31903b5',1,1.24);layer('#ff5300e8',.91,1.13);
  layer('#ffb009e6',.73,1);layer('#fff899f2',.48,.92);
  // Embers narrow and drift as they detach. No random rolls or frame state.
  for(const edge of [true,false]){
   ctx.beginPath();
   const scale=edge?1.65:1;
   for(const p of sparks){
    const {x,y}=p,u=p.dx*scale,v=p.dy*scale;
    const tx=u*p.span,ty=v*p.span;
    ctx.moveTo(x-u,y-v);
    ctx.bezierCurveTo(x+v*2,y-u*2,x+tx*.5-v,y+ty*.5+u,x+tx,y+ty);
    ctx.bezierCurveTo(x+tx*.5-v*2,y+ty*.5+u*2,x-v,y+u,x-u,y-v);
   }
   ctx.fillStyle=edge?'#ff4000c9':'#fff894';ctx.fill();
  }
  ctx.restore();
 }
 function fightRodEnd(gear){
  // The two atlases have different transparent margins after the end cap.
  return gear.rodImage?.naturalWidth?gripEnd-(gear.rodImage===fusionSprite?9:2):(gear.bait?fallbackEnd:162);
 }
 function fightRodAura(ctx,gear,nodes,time){
  const [x,y]=project(fightRodEnd(gear)*(gear.bait?1:spinForeshortening),0);
  if(gear.sGradeRod||gear.forgeRod)rodAura(ctx,{x,y},nodes,royalRodFit.fightHeight,gear.forgeRod,!gear.bait);
  if(gear.obsidian)rodFlames(ctx,{x,y},nodes,royalRodFit.fightHeight,time);
 }
 // Both reel projections share one depth order. Put the halo behind the
 // hand and rod, then return to the same reel transform for its body.
 function mountReel(ctx,mode,w,h,position,drawBody,beforeBody,point,grip,spin=false){
  const rim=mode==='epic'||mode==='rainbow';
  if(mode==='forge'||rim){
   ctx.save();position();
   if(mode==='forge')forgeReelAura(ctx,mode,0,0,w,h,spin);
   if(mode==='epic'){
    ctx.save();
    const pulse=epicPulse(),spread=.58+.35*pulse;
    ctx.translate(w*.51,h*.52);ctx.scale(w*spread,h*spread*.88);
    ctx.globalAlpha*=.24+.58*pulse;
    const light=ctx.createRadialGradient(0,0,0,0,0,1);
    light.addColorStop(0,'#fff5b8');light.addColorStop(.36,'rgba(255,214,113,.66)');
    light.addColorStop(.70,'rgba(255,177,47,.20)');light.addColorStop(1,'rgba(255,177,47,0)');
    ctx.fillStyle=light;ctx.fillRect(-1,-1,2,2);ctx.restore();
    ctx.shadowColor='#ffefa8';ctx.shadowBlur=2+5*pulse;
   }
   if(mode==='rainbow')glow(ctx);
   // The edge light is cast by the actual silhouette. Keep that pass
   // behind the grip as well, including the reel foot on narrow rods.
   if(rim)drawBody();
   ctx.restore();
   if(rim&&!beforeBody)return;
  }
  if(beforeBody)beforeBody(point,grip);
  ctx.save();position();drawBody();ctx.restore();
 }
 // Crystal reel coordinates refer to the 550px inventory portrait. The exposed
 // sector above the crank supplies the teeth hidden behind the crank and pinion.
 const wheelCache=new WeakMap();
 function crystalWheel(art){
  if(wheelCache.has(art))return wheelCache.get(art);
  const wheel=document.createElement('canvas');wheel.width=wheel.height=152;
  const ink=wheel.getContext('2d');
  ink.translate(76,76);
  for(let i=0;i<3;i++){
   ink.save();ink.rotate(i*2*Math.PI/3);
   ink.beginPath();ink.moveTo(0,0);ink.arc(0,0,75,-1.98,.15);ink.closePath();ink.clip();
   ink.scale(75/69,1);ink.drawImage(art,-412,-274);ink.restore();
  }
  wheelCache.set(art,wheel);return wheel;
 }
 const spoolTravel=phase=>steadyGlow.matches?0:7*(1-Math.cos(phase));
 function crystalDrive(ctx,art,phase){
  // Seat and gearbox stay fixed. The wound spool travels along the polished
  // spindle. Keep the front of the housing joined at both extremes of travel.
  const travel=spoolTravel(phase);
  ctx.save();ctx.scale(1/550,1/550);
  ctx.beginPath();ctx.moveTo(-15,0);ctx.lineTo(550,0);ctx.lineTo(550,370);
  ctx.lineTo(427,363);ctx.lineTo(397,372);ctx.lineTo(300,402);ctx.lineTo(265,450);
  ctx.lineTo(-15,450);ctx.closePath();ctx.clip();
  ctx.drawImage(art,201,0,349,550,201,0,349,550);
  ctx.drawImage(art,197,0,5,550,197-travel,0,5+travel,550);
  ctx.drawImage(art,0,0,198,550,-travel,0,198,550);
  // Continue the faceted lower rim underneath the removed portrait handle.
  ctx.save();ctx.transform(1,-.22,0,1,403,341);
  ctx.drawImage(art,351,345,28,24,0,0,33,31);ctx.restore();
  // The main bevel turns with the crank, behind the pinion and amethyst axle.
  ctx.save();ctx.translate(412,274);ctx.scale(69/75,1);
  ctx.beginPath();ctx.arc(0,0,75,0,2*Math.PI);ctx.arc(0,0,45,0,2*Math.PI,true);ctx.clip();
  ctx.rotate(phase);ctx.drawImage(crystalWheel(art),-76,-76);ctx.restore();
  ctx.drawImage(art,320,229,49,35,320,229,49,35);
  ctx.beginPath();ctx.arc(441,284,18,0,Math.PI*2);ctx.clip();
  ctx.drawImage(art,422,265,38,38,422,265,38,38);
  ctx.restore();
 }
 function reelBody(ctx,img,p,geometry,clipCrank,scene,mode,beforeBody,phase=0,heartbeat=null) {
  if(!img?.naturalWidth){if(beforeBody)beforeBody(geometry.point);return;}
  const art=equipmentImage(img,scene);
  const {span,height,turn,footY,u0,v0,sign=1}=geometry;
  mountReel(ctx,mode,1,1,()=>{
   ctx.translate(0,footY);ctx.rotate(turn);ctx.scale(span*sign,height);ctx.translate(-u0,-v0);
  },()=>{
   // The single-view artwork has a shallower shoe and a crank close to the seat.
   if(geometry.spinning)clipSpinningFoot(ctx,u0,v0,1,span/height,-turn,.074);
   if(clipCrank&&p===profiles.crystal){crystalDrive(ctx,art,phase);return;}
   if(clipCrank&&p===profiles.cursed){
    // Back the cut-out with the underside of the housing, behind the turning hub.
    const shell=ctx.createLinearGradient(0,.55,0,.65);
    shell.addColorStop(0,'#17131d');shell.addColorStop(.76,'#494151');shell.addColorStop(1,'#191920');
    ctx.fillStyle=shell;ctx.beginPath();
    ctx.ellipse(.77,.545,.166,.103,-.09,0,2*Math.PI);ctx.fill();
   }
   if(clipCrank&&p.clip){
    ctx.beginPath();p.clip.forEach(([u,v],i)=>i?ctx.lineTo(u,v):ctx.moveTo(u,v));ctx.closePath();ctx.clip();
   }
   ctx.drawImage(art,0,0,1,1);
   if(clipCrank&&p===profiles.mobidon&&typeof Heartbeat!=='undefined'){
    Heartbeat.reel(ctx,art,heartbeat?.state,heartbeat?.time??0,phase,steadyGlow.matches);
   }
  },beforeBody,geometry.point,undefined,clipCrank&&geometry.spinning);
 }
 // Spool centre and line outlet in the source image, measured for each bait reel.
 const baitFacing={
  toyB:[[.59,.48],[.48,.70]],
  reelB0:[[0.66,0.16],[0.81,0.4]],reelB1:[[0.66,0.16],[0.81,0.4]],
  reelB2:[[0.76,0.35],[0.8,0.51]],reelB3:[[0.76,0.35],[0.8,0.51]],
  reelB4:[[0.75,0.3],[0.77,0.48]],reelB5:[[0.75,0.32],[0.78,0.49]],
  reelB6:[[0.75,0.31],[0.78,0.49]],reelB7:[[0.75,0.31],[0.78,0.49]],
  reelB8:[[0.74,0.34],[0.76,0.52]],reelB9:[[0.74,0.34],[0.76,0.52]]
 };
 // Reel foot is fixed to the seat; the spool never rotates the reel body.
 const baitAxles={
  toyB:[.24,.56],reelB0:[0.3,0.46],reelB1:[0.3,0.46],reelB2:[0.3,0.49],reelB3:[0.28,0.49],reelB4:[0.29,0.48],
  reelB5:[0.2,0.43],reelB6:[0.2,0.45],reelB7:[0.2,0.45],reelB8:[0.2,0.45],reelB9:[0.2,0.43]
 };
 function baitKey(gear){const key=String(gear.artKey||gear.reel||'toyB').replace(/High$/,'');return baitFacing[key]?key:'toyB';}
 function aimBaitReel(ctx,gear,p,geometry,beforeBody){
  const key=baitKey(gear),outlet=key==='toyB'&&geometry.sign===-1?[.82,.51]:baitFacing[key][1];
  // Preserve the original perspective and mounting-foot alignment. Positive local X
  // points toward the player; negative Y is above the rod for baitcasting.
  reelBody(ctx,gear.img,p,geometry,true,gear.scene,gear.reelGlow,beforeBody);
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
 function doubleHandle(ctx,center,vx,vy,scene,held=true,knobAxis=0,knobWidth=Math.hypot(vx,vy)*.64){
  const art=paddles(),radius=Math.hypot(vx,vy);
  if(radius<1)return;
  const [cx,cy]=center,bladeWidth=radius/.441;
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
 // The staff remains a single 3:4 layer registered at the original tip and
 // butt. Narrow the shaft across its axis. Each jewel keeps its proportions.
 let staffShaft,staffCache;
 function staffPlate(){
  return staffShaft??=BabaArt.image('rpg/rig/staff-shaft.webp');
 }
 function slimPlate(p,shaft,ratio){
  const theta=Math.atan2(1177,688);
  p.save();p.translate(92,8);p.rotate(theta);
  function span(from,to,start,end,thickness){
   p.save();p.beginPath();p.rect(start,-220,end-start+.65,440);p.clip();
   p.translate(start,0);p.scale((end-start)/(to-from),thickness);
   p.translate(-from,0);p.rotate(-theta);p.translate(-92,-8);
   p.drawImage(shaft,0,0,960,1280);
   p.restore();
  }
  span(-100,341,-78,266,.78);
  span(341,1267,266,1297,ratio);
  span(1267,1500,1297,1460,.70);
  p.restore();
 }
 function paintedStaff(hero,scene,sleeves,ratio){
  const shaft=staffPlate();
  const pair=GripArt.held(hero,scene,sleeves,true);
  if(!pair||!BabaArt.ready(shaft))return null;
  const art=equipmentImage(shaft,scene,.90);
  if(staffCache?.art===art&&staffCache.pair===pair&&staffCache.ratio===ratio)return staffCache.canvas;
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1344;
  const p=canvas.getContext('2d');
  p.imageSmoothingEnabled=true;p.imageSmoothingQuality='high';
  p.translate(288,0);
  // Shadow inside the lower fist, behind the thinner shaft.
  p.beginPath();p.ellipse(668,955,32,73,-.48,0,Math.PI*2);
  p.fillStyle=pair.hoof?"#422611":"#62331d";p.fill();
  slimPlate(p,art,ratio);
  p.beginPath();p.moveTo(255,239);p.quadraticCurveTo(490,445,478,595);
  p.strokeStyle='#253343';p.lineWidth=5;p.stroke();p.strokeStyle='#d8d0b2';p.lineWidth=2;p.stroke();
  GripArt.staffPalms(p,pair);
  staffCache={canvas,pair,art,ratio};return canvas;
 }
 function illustratedStaff(ctx,hero,w,h,contact,pose,scene,forged=false,discharge=null,sleeves){
  const width=Math.min(w*.93,h*.69),height=width*4/3;
  // Match a standard spinning rod at the base on any screen. The raw
  // shaft is 52 pixels wide in the staff’s 960-pixel coordinate space.
  const blank=2*blankRadius({rod:true})*spinThickness*Math.min(h*.00122,w*.00217);
  let art=paintedStaff(hero,scene,sleeves,blank*960/(52*width));
  const padded=!!art;
  if(!art){
   const portrait=staffArt(hero);
   if(!BabaArt.ready(portrait))return false;
   art=equipmentImage(portrait,scene,.90,sleeves?.staff);
  }
  const left=w<h?(w-width)*.5:w*.57-width*.5;
  const pivotX=left+width*.76,pivotY=h+height*.016;
  const rotation=Math.max(-.055,Math.min(.055,(pose.lift||0)*.22+(pose.roll||0)*.30));
  const localX=-width*.76,localY=-height;
  const sx=localX+width*.10,sy=localY+height*.013;
  const x=pivotX+sx*Math.cos(rotation)-sy*Math.sin(rotation),y=pivotY+sx*Math.sin(rotation)+sy*Math.cos(rotation);
  const mid={x:(x+contact.x)/2,y:(y+contact.y)/2+12*(1-(pose.load||0))};
  ctx.save();ctx.strokeStyle='rgba(246,250,227,.82)';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x,y);
  ctx.quadraticCurveTo(mid.x,mid.y,contact.x,contact.y);ctx.stroke();
  ctx.translate(pivotX,pivotY);ctx.rotate(rotation);
  if(forged)rodAura(ctx,{x:0,y:0},[{x:sx,y:sy}],width*.05,true);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  // The original 960 × 1280 frame starts 288 pixels inside the padded plate.
  if(padded)ctx.drawImage(art,localX-width*.3,localY,width*1.6,height*1.05);
  else ctx.drawImage(art,localX,localY,width,height);
  ctx.restore();
  if(discharge){
   const grip=(u,v)=>{
    const dx=localX+width*u,dy=localY+height*v;
    return {x:pivotX+dx*Math.cos(rotation)-dy*Math.sin(rotation),y:pivotY+dx*Math.sin(rotation)+dy*Math.cos(rotation)};
   };
   discharge([contact,mid,{x,y}],[{x,y},grip(.29,.23),grip(.46,.46),grip(.65,.72)],1);
  }
  return true;
 }
 function poweredRig(ctx,gear,hero,guide){
  // The first cell looks down onto the control panel. Its top points toward
  // the rod tip, and the crank projects to the angler's right.
  const pair=GripArt.held?.(hero,gear.scene,gear.sleeves);
  const hoof=hero==='chopper',narrow=hero==='luffy'||hero==='robin'||hero==='zoro';
  const palmAxis=narrow ? .36 : .30,palmHeight=narrow?43:46;
  const mount=(point,pad,feed)=>{
   const thumb=point(pad);
   if(!hoof&&!pair){
    // The rear half of the palm must stop at the blank.
    ctx.save();ctx.beginPath();ctx.rect(-140,0,280,135);ctx.clip();
    GripArt.palm(ctx,hero,thumb,palmAxis-angle,palmHeight,gear,true,true);
    ctx.restore();
   }
   rodGrip(ctx,gear);
   // Run the line from behind the housing, so it never crosses the display.
   const dx=guide[0]-seat[0],dy=guide[1]-seat[1];
   stroke(ctx,...point(feed),dx*cs+dy*sn,dy*cs-dx*sn,'rgba(230,242,230,.8)',1.25);
  };
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  const pad=narrow?[.29,.61]:[.395,.65];
  const view=modelView(ctx,gear,0,184,!!pair||!hoof,-7,point=>mount(point,pad,[.39,.22]),-Math.PI/2);
  let point=view?.point,thumb=pad,knob=[.742,.72];
  if(!view){
   // The inventory illustration has different proportions and its own shoe.
   const p=profile(gear),base=reelGeometry(gear,p,p.width,reelMount(gear),-1.35);
   point=base.point;thumb=narrow?[.26,.52]:[.36,.56];knob=[.72,.72];
   reelBody(ctx,gear.img,{...p,clip:[[0,0],[.726,0],[.726,1],[0,1]]},base,!!pair||!hoof,gear.scene,gear.reelGlow,
    point=>mount(point,thumb,[.36,.21]));
  }
  ctx.restore();
  const at=uv=>project(...point(uv));
  const contact=at(knob);
  if(pair)GripArt.motorSupport(ctx,pair,at(hoof?[.23,.80]:thumb));
  else if(hoof)GripArt.hoof(ctx,'hoofRod',at([.23,.80]),63,.62,gear);
  else GripArt.palm(ctx,hero,at(thumb),palmAxis,palmHeight,gear,false,true);
  // The motor retrieves line with a stationary handle. Both hands stay
  // registered to the same frame through drag, strikes and rod recoil.
  // The hoof sits on the knob itself. Usopp's grip is registered at the wrist-side edge.
  if(hoof)knob=view?[.88,.74]:[.87,.78];
  if(hero==='usopp')knob=view?[.95,.93]:[.94,.84];
  if(pair)GripArt.motorKnob(ctx,pair,at(knob),contact);
  else GripArt.knob(ctx,hero,at(knob),38,true,gear,.14,true);
 }
 // The spindle projects toward the player's left. Local +Y points left
 // once the rod is upright. The crank turns in the perpendicular plane.
 function crankPose(phase){
  const a=phase+Math.PI*.78,c=Math.cos(a),s=Math.sin(a);
  const reach=36;
  return {x:reach*c,y:reach*.57*s,depth:.82*s};
 }
 const brass=['#47200c','#995021','#ffe494','#fff6ca','#e19330','#8a481a'];
 const nickel=['#252531','#525564','#c8e2ec','#ffffff','#979fa6','#454752'];
 const litMetals=new Map();
 function metalIn(scene,metal){
  if(scene==='cabin'||!BabaArt.tackleColor)return metal;
  let palette=litMetals.get(scene);
  if(!palette){palette=new Map();litMetals.set(scene,palette)}
  if(!palette.has(metal))palette.set(metal,metal.map(color=>BabaArt.tackleColor(color,scene)));
  return palette.get(metal);
 }
 function finish(g,metal){
  const stops=[0,.13,.33,.44,.66,1];
  metal.forEach((c,i)=>g.addColorStop(stops[i],c));return g;
 }
 function collar(ctx,x,y,r,metal){
  ctx.save();ctx.translate(x,y);ctx.scale(.86,1);
  const g=ctx.createRadialGradient(-r*.35,r*.22,r*.045,0,0,r);
  ctx.fillStyle=finish(g,metal);
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=metal[0];ctx.lineWidth=.85;ctx.stroke();ctx.restore();
 }
 function spindle(ctx,x,y,length,r,metal){
  const side=finish(ctx.createLinearGradient(x-r,0,x+r,0),metal);
  ctx.fillStyle=side;ctx.fillRect(x-r,y,2*r,length);
  stroke(ctx,x-r,y,x-r,y+length,metal[0],.8);
  stroke(ctx,x+r,y,x+r,y+length,metal[0],.8);
 }
 function singleHandle(ctx,axle,gear,phase){
  const [x,y]=axle,crank=crankPose(phase);
  const metal=metalIn(gear.scene,gear.artKey==='toyS'||/^reelS[0-3]/.test(gear.artKey)?nickel:brass);
  const neck=25,armY=y+neck,ex=x+crank.x,ey=armY+crank.y;
  const scale=1+.08*crank.depth;
  // The two steel pivots and raised lip give the arm depth as it sweeps
  // in front of the side plate. The knob itself turns freely in the palm.
  collar(ctx,x,y,10,metal);
  spindle(ctx,x,y,neck,5.5,metal);
  spindle(ctx,x,y+4,3,7.8,metal);
  const span=Math.hypot(crank.x,crank.y);
  ctx.save();ctx.translate(x,armY);ctx.rotate(Math.atan2(crank.y,crank.x));
  const bend=4*Math.cos(phase+.6);
  ctx.beginPath();ctx.moveTo(0,-4.6);
  ctx.bezierCurveTo(.38*span,bend-2.9,.61*span,bend-2.4,span,-3.9);
  ctx.lineTo(span,3.9);
  ctx.bezierCurveTo(.61*span,bend+2.4,.38*span,bend+2.9,0,4.6);
  ctx.closePath();ctx.fillStyle=finish(ctx.createLinearGradient(0,-6,0,6),metal);
  ctx.fill();ctx.strokeStyle=metal[0];ctx.lineWidth=.9;ctx.stroke();
  ctx.beginPath();ctx.moveTo(0,-2);
  ctx.bezierCurveTo(.38*span,bend-1,.61*span,bend-1,span,-2);
  ctx.strokeStyle=metal[3];ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
  collar(ctx,x,armY,7.6,metal);
  collar(ctx,ex,ey,5*scale,metal);
  spindle(ctx,ex,ey,36,4.5*scale,metal);
  spindle(ctx,ex,ey+23,7,6*scale,metal);
  spindle(ctx,ex,ey+30,3,6*scale,metalIn(gear.scene,nickel));
  return {point:project(ex,ey+32),scale};
 }
 function paint(ctx,gear,hero,guide,phase,wrist=0,heartbeat=null){
  if(gear.reel==='electricReel'){poweredRig(ctx,gear,hero,guide);return;}
  const rightBait=manualBait(gear);
  // Image sources were left-sideplate views: reflect their lateral axis in rod space,
  // without flipping the foot vertically or rotating the levelwind away from the tip.
  const p=profile(gear),poseAngle=0;
  const geometry=reelGeometry(gear,p,p.width,reelMount(gear),poseAngle,rightBait);
  const footY=gear.bait ? -10 : gear.rodImage ? 6 : 8;
  let thumb,palmSize;
  const modelWidth=(gear.bait?127:149)+(gear.bait?1.5:2.35)*Math.min(12,gear.rank||0);
  // Paint the rod and its mounting shoe between the palm and the fingers.
  const spinView={scene:gear.scene,sleeves:gear.sleeves,spinView:true};
  const painted=!gear.bait&&GripArt.spinning?.(hero,gear);
  function spinHand(back){
   if(!painted)GripArt.rod(ctx,hero,[0,0],0,21,false,spinView,back);
   else if(!back)GripArt.spinningRod(ctx,painted);
  }
  const mount=(point,ref)=>{
   if(!gear.bait)spinHand(true);
   else if(hero!=='chopper'){
    const pad=ref||baitThumb(gear);
    thumb=point([pad[0],pad[1]+.045]);
    // Both palm layers share a stable reel-relative size.
    palmSize=Math.min(66,modelWidth*.39);
    GripArt.palm(ctx,hero,thumb,.62-angle,palmSize,gear,true,true);
   }
   ctx.save();
   if(!gear.bait)ctx.scale(spinForeshortening,spinThickness);
   rodGrip(ctx,gear);
   ctx.restore();
  };
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  const illustrated=modelView(ctx,gear,2,modelWidth,true,footY,mount,poseAngle,rightBait);
  const facing=illustrated||(gear.bait?aimBaitReel(ctx,gear,p,geometry,mount):null);
  if(!facing)reelBody(ctx,gear.img,p,geometry,true,gear.scene,gear.reelGlow,mount,phase,heartbeat);
  const point=facing?facing.point:geometry.point;
  const outlet=p===profiles.crystal?[p.line[0]-spoolTravel(phase)/550,p.line[1]]:p.line;
  const axle=point(facing?.axle||p.axle),feed=project(...point(facing?.outlet||outlet));
  const c=Math.cos(phase),s=Math.sin(phase);
  let stub,vx,vy;
  if(gear.bait){
   // The hub is anchored on the actual spindle in the bare side-plate illustration.
   // Project the double crank's orbit into the player's view independently of the rod.
   const extension=baitKey(gear)==='toyB'?22:20;
   stub=[axle[0]+cs*extension,axle[1]-sn*extension];
   const radius=modelWidth*.275;
   const sx=radius*(.13*c+.54*s),sy=radius*(.99*c-.08*s);
   vx=cs*sx+sn*sy;vy=-sn*sx+cs*sy;
  }
  ctx.restore();
  stroke(ctx,...feed,...guide,'rgba(233,245,235,.82)',1.25);
  if(gear.bait){
   if(hero==='chopper'){
    const pad=point(facing?.grip||baitThumb(gear));
    GripArt.hoof(ctx,'hoofRod',project(pad[0],pad[1]+12),modelWidth*.47,.68,gear);
   }else GripArt.palm(ctx,hero,project(...thumb),.62,palmSize,gear,false,true);
  }
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  if(!gear.bait)spinHand(false);
  if(p===profiles.cursed){
   const hub=ctx.createRadialGradient(axle[0]-3,axle[1]-4,0,...axle,10);
   hub.addColorStop(0,'#fff5c7');hub.addColorStop(.65,'#94663b');hub.addColorStop(.86,'#d6b17d');hub.addColorStop(1,'#332125');
   ctx.beginPath();ctx.arc(...axle,10,0,2*Math.PI);ctx.fillStyle=hub;ctx.fill();
  }
  if(!gear.bait){
   const handle=singleHandle(ctx,axle,gear,phase);
   ctx.restore();
   // Counter-rotate the forearm as the right wrist raises the rod. Both
   // fingertips and the knob use the same projected endpoint, even on a strike.
   if(painted){
    GripArt.spinningCrank(ctx,painted,handle.point,handle.scale,.31-wrist+s*.058);
    return;
   }
   const roll=-wrist+(hero==='chopper'?0:-.08)+s*.068;
   if(hero==='chopper')drawKnob(ctx,...handle.point,25,.66+roll,gear.scene);
   GripArt.knob(ctx,hero,handle.point,36*handle.scale,false,spinView,roll);
   return;
  }
  stroke(ctx,...axle,...stub,'#303238',8);stroke(ctx,axle[0],axle[1]-2,stub[0],stub[1]-2,'#ccd0cb',3);
  const cloven=hero==='chopper',roll=Math.sin(phase)*.08;
  const knobAxis=.015-angle;
  doubleHandle(ctx,stub,vx,vy,gear.scene,!cloven,knobAxis,modelWidth*.19);
  ctx.restore();
  const crank=project(stub[0]+vx,stub[1]+vy);
  if(cloven){
   // Seat the split hoof on the actual knob's midpoint at every crank angle.
   const face=knobAxis+angle;
   const width=modelWidth*.19;
   crank[0]+=Math.cos(face)*width*.72;crank[1]+=Math.sin(face)*width*.72;
  }
  GripArt.knob(ctx,hero,crank,36,rightBait,gear,roll,rightBait);
 }
 function stageReel(ctx,gear,x,y,axis,size,view=0){
  if(!gear.img?.naturalWidth&&!prepareAngles(viewKey(gear))?.naturalWidth)return;
  const p=profile(gear),width=size*(.090+gear.rank*.001);
  const blue=blueImage(gear);
  if(blue?.naturalWidth){drawBlue(ctx,blue,gear,blueFrame(x,y,axis+Math.PI,width));return;}
  const geometry=reelGeometry(gear,p,p.width,reelMount(gear),manualBait(gear)&&baitKey(gear)==='toyB'?1.20:0);
  // Grip is on the rod, not the centre of the reel. Mount just aft of the hand.
  const offset=(gear.rodImage||gear.bait) ? .008 : .045;
  ctx.save();ctx.translate(x-Math.cos(axis)*size*offset,y-Math.sin(axis)*size*offset);ctx.rotate(axis);
  const manual=manualBait(gear);
  if(angleSets[viewKey(gear)]){
   ctx.save();if(!manual)ctx.scale(-1,1);
   const drawn=modelView(ctx,gear,view,width*1.16,false,size*(gear.bait ? -.007 : gear.rodImage ? .010 : .007));ctx.restore();
   if(drawn){ctx.restore();return;}
  }
  ctx.scale((manual?1:-1)*width/p.width,width/p.width);
  reelBody(ctx,gear.img,p,geometry,false,gear.scene,gear.reelGlow);
  if(manual&&baitKey(gear)==='toyB')doubleHandle(ctx,geometry.point(baitAxles.toyB),-10,25,gear.scene,false,Math.PI);
  ctx.restore();
 }
 // Reel-foot center and edge slope measured in the source art.
 const reelMounts={
  mobidonReel:[...profiles.mobidon.foot,0],
  cursedReel:[...profiles.cursed.foot,0],
  crystalReel:[...profiles.crystal.foot,0],
  fusionReel:[.58,.055,-.01],
  electricReel:[.36,.85,.02],
  toyB:[.62,.92,-.04],toyS:[.60,.075,-.02],
  reelB0:[0.76,0.69,-0.16],reelB1:[0.78,0.68,-0.13],reelB2:[0.76,0.72,-0.1],reelB3:[0.75,0.73,-0.09],reelB4:[0.8,0.71,-0.12],
  reelB5:[0.76,0.61,-0.15],reelB6:[0.77,0.64,-0.09],reelB7:[0.77,0.66,-0.1],reelB8:[0.71,0.69,-0.13],reelB9:[0.71,0.7,-0.1],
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
  return family===profiles.round?[.58,.42]:[.57,.38];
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
  const {img,bait}=gear,blue=blueImage(gear);
  if(blue?.naturalWidth){
   const frame=blueFrame(x,y,Math.PI,size);
   drawBlue(ctx,blue,gear,frame);return frame.point(blueSpool);
  }
  const view=viewKey(gear),image=prepareAngles(view),manual=manualBait(gear);
  const sign=manual?1:-1;
  if(image?.naturalWidth){
   ctx.save();ctx.translate(x,y);ctx.scale(sign,1);
   const painted=modelView(ctx,gear,0,size*1.18,false,0);ctx.restore();
   if(painted){
    if(!bait)return;
    const [tx,ty]=painted.point(painted.grip||[.45,.33]);return [x+sign*tx,y+ty];
   }
  }
  if(!img?.naturalWidth)return;
  const width=size*img.naturalWidth/img.naturalHeight;
  const geometry=reelGeometry(gear,profile(gear),width,reelMount(gear),manual&&baitKey(gear)==='toyB'?1.20:0);
  ctx.save();ctx.translate(x,y);ctx.scale(sign,1);ctx.translate(0,-geometry.footY);
  reelBody(ctx,img,profile(gear),geometry,false,'windmill',gear.reelGlow);
  if(manual&&baitKey(gear)==='toyB')doubleHandle(ctx,geometry.point(baitAxles.toyB),-width*.07,width*.18,'windmill',false,Math.PI);
  ctx.restore();
  if(bait){
   const [tx,ty]=geometry.point(baitThumb(gear));
   return [x+sign*tx,y+ty-geometry.footY];
  }
 }
 function staff(ctx,img,x,y,axis,length,view=0,scene='fishing',forged=false,hero,sleeves,thickness){
  const atlas=BabaArt.image('rpg/rig/staff-views.webp'),ready=!!atlas.naturalWidth;
  const source=ready?atlas:img;if(!source?.naturalWidth)return;
  const sw=source.naturalWidth/(ready?3:1),sh=source.naturalHeight;
  const height=length*1.18,width=height*sw/sh*.46,col=ready?view:0;
  if(forged){
   ctx.save();ctx.translate(x,y);ctx.rotate(axis+Math.PI/2);
   rodAura(ctx,{x:0,y:height-length},[{x:0,y:-length}],height*.036,true);
   ctx.restore();
  }
  if(hero)staffHands(ctx,hero,x,y,axis,length,scene,true,sleeves);
  ctx.save();ctx.translate(x,y);ctx.rotate(axis+Math.PI/2);
  const art=equipmentImage(source,scene,.82);
  if(ready){
   // Match the blank in the field and cabin without flattening either jewel.
   const shaft=thickness||Math.max(1.6,height*.011);
   const head=Math.min(height*.15,shaft*18),tail=Math.min(height*.085,shaft*10);
   const column=col*sw;
   function section(top,bottom,dy,dh,dw){
    ctx.drawImage(art,column,sh*top,sw,sh*(bottom-top),-dw*.5,dy,dw,dh);
   }
   section(.25,.87,-length+head-.5,height-head-tail+1,shaft*sw/40);
   section(0,.25,-length,head,head*sw/(.25*sh));
   section(.87,1,-length+height-tail,tail,tail*sw/(.13*sh));
  }else ctx.drawImage(art,0,0,sw,sh,-width*.5,-length,width,height);
  ctx.restore();
  if(hero)staffHands(ctx,hero,x,y,axis,length,scene,false,sleeves);
 }
 function staffHands(ctx,hero,x,y,axis,length,scene='fishing',behind=false,sleeves){
  const view={scene,sleeves};
  const reach=Math.min(126,length*.34);
  const front=[x+reach*Math.cos(axis),y+reach*Math.sin(axis)];
  const back=[x-Math.min(50,length*.12)*Math.cos(axis),y-Math.min(50,length*.12)*Math.sin(axis)];
  GripArt.rod(ctx,hero,front,axis+Math.PI,19,true,view,behind);
  GripArt.rod(ctx,hero,back,axis+Math.PI,21,false,view,behind);
 }
 return {seat,spinJoint,spinBlank,rodFinish,royalRodFit,royalGuide,royalStrippingGuide,royalRodImage,royalFieldArt,royalFlex,royalStage,reelGlow,rodAura,rodFlames,fightRodAura,reducedMotion:steadyGlow,rainbowBlank,staff,staffHands,illustratedStaff,paint,prepare,prepareGear,prepareAngles,stageReel,stageGrip,cabinReel,equipmentColor,equipmentImage,drawThumb,handColors};
})();
