// The ship is camera-relative. The sea behind it can pan without sliding
// either angler's feet across the planks.
const SailingShip=(()=>{
 // Source waterline, last unobstructed row (above old rails), horizontal
 // point of interest, and minimum visible width on portrait screens.
 const plates={
  deep:        [.375,1,   .355,.30],
  windmill:    [.245,.59, .585,.285],
  mystery:     [.524,1,   .55,.49],
  scylla:      [.29, .66, .46,.31],
  egghead:     [.246,.88, .55,.77],
  kingdom:     [.245,1,   .81,.41],
  lighthouse:  [.55, 1,   .80,.345],
  dreamIsland: [.32, .68, .53,.31],
  blackRoad:   [.36, .70, .48,.32],
  blackSea:    [.49, .735,.50,.34]
 };
 const waters=new Set([...Object.keys(plates),'darkSea','poseidonSea','ghostIsland','crystalGate']);
 const aboard=point=>waters.has(point);
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 let deck,tender,hosts;
 function water(c,bg,point,w,h,t,fight){
  const [line,cut,focus,minWidth]=plates[point];
  const iw=bg.width,ih=bg.height;
  // Use the original horizon for the distant scenery. Only stretch the
  // nearby water to fill the space formerly occupied by painted boats.
  const aspect=w*ih/(h*iw);
  // The tall harbour illustration contains several screens of water.
  // Zoom into its skyline on landscape phones so the domes stay round.
  const harbour=point==='egghead';
  const top=harbour?clamp((aspect-1.55)*.021,0,.044):0;
  const aim=harbour?aspect*(line-top):Math.min(line+(w<h?.055:.025),line*aspect*1.19/minWidth);
  const target=clamp(aim-(fight?.035:0),.31,.505);
  const horizon=h*target;
  const span=clamp(aspect*line/target,minWidth,1);
  const sw=span*iw,pan=iw-sw;
  const sx=clamp(pan*focus+Math.sin(t*.22)*Math.min(2.5,pan*.12),0,pan);
  const seam=ih*line,sy=ih*top,sea=harbour?Math.min(ih*(cut-line),sw*(h-horizon)/w*1.12):ih*(cut-line);
  c.drawImage(bg,sx,sy,sw,seam-sy,0,0,w,horizon+1);
  c.drawImage(bg,sx,seam,sw,sea,0,horizon,w,h-horizon);
  // Displace only strips of open water. Nothing samples below the old
  // gunwale, even when the camera pushes forward to first person.
  const x1=Math.max(iw*.18,sx),x2=Math.min(iw*.82,sx+sw);
  if(x1<x2)for(let i=0;i<15;i++){
   const p=.21+i*.047;
   const wave=Math.sin(t*(1.1+.3*p)+i*.83)*(.5+p)*(point==='windmill'?4:1.9);
   c.drawImage(bg,x1+wave,seam+p*sea,x2-x1,1.6,(x1-sx)*w/sw,horizon+p*(h-horizon),(x2-x1)*w/sw,1.6*(h-horizon)/sea);
  }
  return {horizon,sx,sy,iw,ih,fit:w/sw,skyScale:horizon/(seam-sy),castY:horizon+(h*.694-horizon)*.67};
 }
 function layout(w,h,fight){
  // In the 1672 x 941 sprite, row 389 is the brass tip. The timber
  // starts at row 554 at the stem and below row 681 at the sides.
  const tip=h*(fight?.881:.677),height=(h-tip+h*.012)*941/(941-389);
  const width=w*(fight?1.46:1.024);
  return {x:(w-width)*.5,y:tip-height*389/941,width,height,tip,ground:h*.91};
 }
 function bow(c,w,h,point,fight=false){
  const box=layout(w,h,fight);
  const {x,y,width,height,tip}=box;
  deck??=BabaArt.image('rpg/sail/bow.webp');
  if(!BabaArt.ready(deck)){
   // The floor must already support both people while WebP decodes.
   c.save();
   const wood=c.createLinearGradient(0,tip,0,h);
   wood.addColorStop(0,'#543226');wood.addColorStop(.6,'#ad6c3f');wood.addColorStop(1,'#734526');
   c.fillStyle=wood;c.strokeStyle='#c59553';c.lineWidth=Math.max(2,h*.009);
   c.beginPath();c.moveTo(x,h);c.lineTo(x,tip+height*.247);
   c.lineTo(w*.5,tip);c.lineTo(w-x,tip+height*.247);c.lineTo(w-x,h);
   c.closePath();c.fill();c.stroke();c.restore();
   return box;
  }
  const texture=BabaArt.material(deck,point,1.48);
  // At the fighting camera the bow is below the water target and both
  // stays are out of frame. At the standing camera they run off the top.
  if(fight)c.drawImage(texture,x,y,width,height);
  else{
   const hem=Math.min(h*.235,width*.16),join=y+height*330/941;
   c.drawImage(texture,0,0,1672,244,x,0,width,hem+.5);
   c.drawImage(texture,0,244,1672,86,x,hem,width,join-hem+.5);
   c.drawImage(texture,0,330,1672,611,x,join,width,height*611/941);
  }
  return box;
 }
 function passengers(c,point,mid,foot,height){
  const width=height*hosts.naturalWidth/hosts.naturalHeight;
  c.save();
  const shade=c.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#201211b8');shade.addColorStop(1,'#20121100');
  c.translate(mid,foot-height*.019);c.scale(width*.52,height*.044);
  c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
  c.drawImage(BabaArt.material(hosts,point,.86),mid-width*.5,foot-height,width,height);
 }
 function guests(c,w,h,point,view,time){
  hosts??=BabaArt.image('game-art/bungman-couple.webp');
  if(!BabaArt.ready(hosts)||!view)return;
  if(aboard(point)){
   const {ground}=layout(w,h,false);
   const height=Math.min(h*.405,w*.53,300);
   passengers(c,point,.5*w+Math.min(w*.255,h*.43),ground-.035*h,height);
   return;
  }
  // On shore the event boat stays afloat, offshore of the unchanged
  // pier, rock or stone step. The host and the hull bob as a single unit.
  tender??=BabaArt.image('rpg/sail/tender.webp');
  if(!BabaArt.ready(tender))return;
  const line=({fishing:.669,rocks:.598,sunkenGate:.595,descendantsSea:.67})[point];
  if(!line)return;
  const width=Math.min(w*.347,h*.415,280),height=width*tender.naturalHeight/tender.naturalWidth;
  const x=Math.min(w-width-6,w*.5+Math.min(w*.128,h*.32));
  const base=clamp((line*view.ih-view.sy)*view.fit,h*.43,h*.70)+Math.sin(time*1.65)*Math.min(2,h*.003);
  const y=base-height*.986;
  c.drawImage(BabaArt.material(tender,point,1.08),x,y,width,height);
  passengers(c,point,x+.35*width,y+.748*height,width*.739);
  c.save();c.lineWidth=Math.max(1,width*.009);
  for(let i=0;i<8;i++){
   const a=x+width*(.09+i*.102+.016*Math.sin(time*2+i));
   const b=base+width*.011*Math.cos(time*1.5+i);
   c.strokeStyle=i%3?'#c9ebffe6':'#578eacbd';
   c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a+.05*width,b+.012*width,a+.105*width,b);c.stroke();
  }
  c.restore();
 }
 return {aboard,water,layout,bow,guests};
})();
