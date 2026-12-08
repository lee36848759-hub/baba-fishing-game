// Coordinates in this rig are relative to the reel seat. Positive X runs down the rod toward the player.
const FightRig = (() => {
 const angle = Math.atan2(.76, .65), cs = Math.cos(angle), sn = Math.sin(angle);
 const seat = [206 + cs * 219, 172 + sn * 219];
 const hands = {};
 const lighting={
  fishing:['#6699b0',.13],rocks:['#75a5b9',.19],deep:['#426e8e',.23],
  egghead:['#dcab89',.12],mystery:['#333b72',.31],windmill:['#c8a877',.16],scylla:['#386d83',.22],kingdom:['#397c86',.22],lighthouse:['#2d4266',.36],sunkenGate:['#42697d',.29]
 };
 const litArt=new WeakMap();
 // Original-resolution illustrated perspectives. Never reuse a different model's
 // views as a generic substitute. All coordinates are relative to each atlas cell.
 const angleSets={
  electricReel:{path:'rpg/angles/electric-reel-hd.webp?v=2',cols:3,views:[
   {foot:[.32,.90],outlet:[.30,.52]},
   {foot:[.27,.89],outlet:[.25,.49]},
   {foot:[.27,.90],outlet:[.23,.46]}]},
  reelS9:{path:'rpg/angles/spinning-reel-s9.webp?v=1',cols:3,views:[
   {foot:[.52,.060],outlet:[.13,.64],axle:[.63,.69]},
   {foot:[.29,.075],outlet:[.67,.48],axle:[.30,.72],flip:true},
   {foot:[.36,.090],outlet:[.14,.68],axle:[.56,.54],clip:[[0,0],[.70,0],[.70,.43],[.65,.50],[.62,.60],[.59,.90],[.44,1],[0,1]]}]},
  reelB1:{path:'rpg/angles/bait-reel-b1.webp?v=1',cols:3,views:[
   {foot:[.49,.86],outlet:[.35,.37],axle:[.49,.63]},
   {foot:[.25,.77],outlet:[.21,.48],axle:[.59,.54]},
   {foot:[.26,.77],outlet:[.22,.43],axle:[.61,.57],grip:[.30,.28],clip:[[0,0],[.61,0],[.64,.29],[.65,.43],[.66,.59],[.60,.70],[.49,.79],[0,.79]]}]}
 };
 const angleImages=new Map();
 function angleKey(key){return String(key||'').replace(/High$/,'');}
 function prepareAngles(key){
  key=angleKey(key);const set=angleSets[key];if(!set)return null;
  if(!angleImages.has(key)){const image=new Image();image.decoding='async';image.src=set.path;angleImages.set(key,image);}
  return angleImages.get(key);
 }
 function modelView(ctx,gear,view,width,bodyOnly=false,mountOffset=gear.bait?-8:8){
  const key=angleKey(gear.reel),meta=angleSets[key],img=prepareAngles(key);
  if(!meta||!img?.naturalWidth)return null;
  const tileWidth=img.naturalWidth/meta.cols,tileHeight=img.naturalHeight,height=width*tileHeight/tileWidth;
  const index=Math.max(0,Math.min(meta.cols-1,Math.round(view))),v=meta.views[index];
  const [ax,ay]=v.foot,sgn=v.flip?-1:1,footY=mountOffset;
  const point=([u,y])=>[(u-ax)*width*sgn,footY+(y-ay)*height];
  const [x,y]=point([0,0]);
  ctx.save();if(gear.glowing)glow(ctx);
  ctx.translate(x,y);ctx.scale(sgn,1);
  if(bodyOnly&&v.clip){ctx.beginPath();v.clip.forEach(([u,z],i)=>i?ctx.lineTo(u*width,z*height):ctx.moveTo(u*width,z*height));ctx.closePath();ctx.clip();}
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(equipmentImage(img,gear.scene,.45),index*tileWidth,0,tileWidth,tileHeight,0,0,width,height);
  ctx.restore();
  return {point,outlet:v.outlet,axle:v.axle,grip:v.grip};
 }
 function equipmentColor(color,scene){
  const [tint,amount]=lighting[scene]||lighting.fishing;
  const blend=i=>Math.round(parseInt(color.slice(i,i+2),16)*(1-amount)+parseInt(tint.slice(i,i+2),16)*amount).toString(16).padStart(2,'0');
  return '#'+[1,3,5].map(blend).join('');
 }
 function equipmentImage(img,scene,tintScale=1){
  if(!img?.naturalWidth)return img;
  let variants=litArt.get(img);
  if(!variants){variants=new Map();litArt.set(img,variants);}
  const cacheKey=scene+':'+tintScale;
  if(!variants.has(cacheKey)){
   const canvas=document.createElement('canvas');
   canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   const layer=canvas.getContext('2d'),[color,amount]=lighting[scene]||lighting.fishing;
   if(!layer)return img;
   layer.drawImage(img,0,0);
   layer.globalCompositeOperation='source-atop';
   layer.globalAlpha=amount*tintScale;
   layer.fillStyle=color;
   layer.fillRect(0,0,canvas.width,canvas.height);
   if(variants.size>=3)variants.delete(variants.keys().next().value);
   variants.set(cacheKey,canvas);
  }
  return variants.get(cacheKey);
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
  const span=width;
  const [u0,v0,slope]=mount||[...p.foot,0];
  const rise=-slope*span;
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
 // The powered reel's integral crank stays parked. The hands support the grips on either side.
 function supportHand(ctx,hero,point){
  ctx.save();ctx.translate(...point);ctx.scale(-1,1);
  hand(ctx,hero,false,[0,0],.1);ctx.restore();
 }
 // Use the original character-specific painted hand and forearm sprites, not flat vector fists.
 // The fist and crank grip have different contact anchors and are mirrored only as needed.
 function gripArt(ctx,hero,at,side,axis,mode='rod',scene='fishing'){
  const src=prepare(hero);
  if(!src.naturalWidth)return;
  const art=equipmentImage(src,scene,.45),hoof=hero==='chopper',knob=mode==='knob';
  const col=knob?384:0,anchor=knob?(hoof?[255,76]:[278,65]):(hoof?[91,54]:[89,70]);
  const scale=hoof?.60:.66;
  const flip=knob?(side>0?-1:1):(side<0?-1:1);
  const exit=[side<0?-200:800,900],dx=exit[0]-at[0],dy=exit[1]-at[1];
  const desired=Math.atan2(dy,dx);
  const original=Math.atan2(256-anchor[1],flip*((knob?95:330)-anchor[0]));
  const delta=Math.atan2(Math.sin(desired-original),Math.cos(desired-original));
  const rotation=Math.max(-.66,Math.min(.66,delta));
  const exitX=anchor[0]+(dx*Math.cos(rotation)+dy*Math.sin(rotation))/(flip*scale);
  const exitY=anchor[1]+(-dx*Math.sin(rotation)+dy*Math.cos(rotation))/scale;
  ctx.save();ctx.translate(...at);ctx.rotate(rotation);ctx.scale(flip*scale,scale);ctx.translate(-anchor[0],-anchor[1]);
  // Keep the fingers at native proportions. Extend the full lower forearm
  // rather than turning two pixel rows into a long blurred sleeve.
  const split=180,lower=256-split;
  const extend=Math.max(1,Math.min(13,(exitY-split)/lower));
  const slope=Math.max(-12,Math.min(12,(exitX-(knob?95:330))/lower));
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.save();ctx.translate(0,split);ctx.transform(1,0,slope,extend,0,0);
  ctx.drawImage(art,col,split,384,256-split,0,0,384,256-split);ctx.restore();
  ctx.drawImage(art,col,0,384,split,0,0,384,split);ctx.restore();
 }
 // The approved transparent illustration fixes both hands and the staff into one perspective.
 const staffPortrait=new Image();
 staffPortrait.decoding='async';
 staffPortrait.onerror=()=>{staffPortrait.onerror=()=>{staffPortrait.onerror=null;staffPortrait.src='rpg/hands/staff-illustrated.webp?v=1';};staffPortrait.src='rpg/hands/staff-illustrated-hd.avif?v=1';};
 staffPortrait.src='rpg/hands/staff-illustrated-full.avif?v=1';
 function illustratedStaff(ctx,hero,w,h,contact,pose,scene){
  if(hero!=='robin'||!staffPortrait.naturalWidth)return false;
  const art=equipmentImage(staffPortrait,scene,.12);
  const width=Math.min(w*.93,h*.69),height=width*staffPortrait.naturalHeight/staffPortrait.naturalWidth;
  const left=w<h?(w-width)*.5:w*.57-width*.5;
  const pivotX=left+width*.76,pivotY=h+height*.016;
  const rotation=Math.max(-.055,Math.min(.055,(pose.lift||0)*.22+(pose.roll||0)*.30));
  const localX=-width*.76,localY=-height;
  const sx=localX+width*.17,sy=localY+height*.055;
  const x=pivotX+sx*Math.cos(rotation)-sy*Math.sin(rotation),y=pivotY+sx*Math.sin(rotation)+sy*Math.cos(rotation);
  ctx.save();ctx.strokeStyle='rgba(246,250,227,.82)';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo((x+contact.x)/2,(y+contact.y)/2+12*(1-(pose.load||0)),contact.x,contact.y);ctx.stroke();
  ctx.translate(pivotX,pivotY);ctx.rotate(rotation);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(art,localX,localY,width,height);ctx.restore();return true;
 }
 function poweredRig(ctx,gear,hero,guide){
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);rodGrip(ctx,gear);
  stroke(ctx,-160,0,-89,0,'#262b2d',21);
  stroke(ctx,-157,-4,-91,-4,'#484848',5);
  for(const x of [-160,-90])stroke(ctx,x,-8,x,8,gear.trim,3);
  ctx.restore();
  const p=profile(gear),geometry=reelGeometry(gear,p,p.width,reelMount(gear));
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  const view=modelView(ctx,gear,2,188);
  if(!view)reelBody(ctx,gear.img,p,geometry,false,gear.scene,gear.glowing);
  ctx.restore();
  const feed=project(...(view?view.point(view.outlet):geometry.point(p.line)));stroke(ctx,...feed,...guide,'rgba(230,242,230,.8)',1.25);
  gripArt(ctx,hero,project(-124,0),-1,angle,'rod',gear.scene);
  gripArt(ctx,hero,project(84,0),1,angle,'rod',gear.scene);
 }
 function paint(ctx,gear,hero,guide,phase) {
  if(gear.reel==='electricReel'){poweredRig(ctx,gear,hero,guide);return;}
  const p=profile(gear),geometry=reelGeometry(gear,p,p.width,reelMount(gear));
  const footY=gear.bait?-8:8;
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);rodGrip(ctx,gear);
  const illustrated=modelView(ctx,gear,2,gear.bait?192:183,true);
  const facing=illustrated||(gear.bait?aimBaitReel(ctx,gear,p,geometry,guide):null);
  if(!facing)reelBody(ctx,gear.img,p,geometry,true,gear.scene,gear.glowing);
  ctx.restore();
  const point=facing?facing.point:geometry.point;
  const axle=point(facing?.axle||p.axle),feed=project(...point(facing?facing.outlet:p.line));
  const radius=hero==='chopper'?32:43;
  const offset=gear.bait?12:18;
  const crankAxis=axle[0]+(gear.bait?12:0);
  const neck=project(crankAxis,axle[1]+offset);
  const crank=project(crankAxis+Math.cos(phase+2.65)*radius,axle[1]+offset+Math.sin(phase+2.65)*radius*.70);
  const hub=project(...axle),right=gear.bait?project(...point(facing?.grip||[.43,.34])):project(-46,0);
  ctx.save();ctx.translate(...seat);ctx.rotate(angle);
  stroke(ctx,-21,footY,21,footY,'#454443',5);
  for(const x of [-21,21])stroke(ctx,x,-9,x,9,gear.rod?gear.trim:'#ac9978',4);
  ctx.restore();
  stroke(ctx,...feed,...guide,'rgba(230,242,230,.8)',1.25);
  stroke(ctx,...hub,...neck,'#535254',7);
  stroke(ctx,...neck,...crank,'#353c43',7);
  stroke(ctx,neck[0],neck[1]-1,crank[0],crank[1]-1,'#c5bca7',3);
  ctx.fillStyle=gear.bait?'#343333':'#514537';ctx.beginPath();ctx.ellipse(...crank,12,9,-.4,0,Math.PI*2);ctx.fill();
  const crankSide=hub[0]<right[0]?-1:1;
  gripArt(ctx,hero,right,-crankSide,angle,gear.bait?'palm':'rod',gear.scene);
  gripArt(ctx,hero,crank,crankSide,angle+.20*Math.sin(phase),'knob',gear.scene);
  // Bait grip uses the painted hand itself; no flat vector thumb pasted on top.
 }
 function stageReel(ctx,gear,x,y,axis,size,view=0){
  if(!gear.img?.naturalWidth&&!prepareAngles(gear.reel)?.naturalWidth)return;
  const p=profile(gear),width=size*(.090+gear.rank*.001);
  const geometry=reelGeometry(gear,p,p.width,reelMount(gear));
  // Grip is on the rod, not the centre of the reel. Mount just aft of the hand.
  const offset=gear.bait?.008:.045;
  ctx.save();ctx.translate(x-Math.cos(axis)*size*offset,y-Math.sin(axis)*size*offset);ctx.rotate(axis);
  if(angleSets[angleKey(gear.reel)]){
   ctx.save();ctx.scale(-1,1);
   const drawn=modelView(ctx,gear,view,width*1.16,false,size*(gear.bait?-.007:.007));ctx.restore();
   if(drawn){ctx.restore();return;}
  }
  ctx.scale(-width/p.width,width/p.width);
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
 return {staff,staffHands,illustratedStaff,paint,prepare,prepareAngles,stageReel,cabinReel,equipmentColor,equipmentImage,drawThumb,handColors};
})();
