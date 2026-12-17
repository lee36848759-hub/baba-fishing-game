'use strict';
const WingArt=(()=>{
 const url=id=>'rpg/wings/'+id+'.webp?v=3.20.0';
 const brooch={strike:[.503,.672],harmony:[.499,.684],strength:[.503,.591],wisdom:[.500,.587]};
 // One row per sprite: rear, front, then the four casting cells.
 // [upper spine x, upper spine y, lean in radians, far wing foreshortening].
 // Angles are measured in the original art, before the cast cell is fitted.
 const sockets={
  luffy:   [[.391,.269,-.190,.26],[.468,.269,0,0],    [.460,.287,-.014,0],[.440,.314,-.077,.10],[.405,.276,-.190,.16],[.380,.305,-.030,.20]],
  zoro:    [[.356,.251,-.245,.26],[.453,.260,.012,0], [.481,.267,-.010,0],[.449,.278,-.145,.10],[.403,.260,-.193,.10],[.500,.296, .190,.16]],
  sanji:   [[.317,.240,-.170,.26],[.428,.253,.008,0], [.454,.260,-.010,0],[.373,.276,-.100,.10],[.379,.253,-.200,.16],[.362,.280,-.040,.20]],
  nami:    [[.393,.274,-.220,.26],[.419,.271,-.012,0],[.483,.283,-.015,0],[.454,.307,-.165,.20],[.454,.265,-.230,.16],[.402,.303, .120,.26]],
  robin:   [[.483,.233,-.190,.32],[.442,.238,-.012,0],[.488,.274,-.010,0],[.442,.280,-.120,.16],[.442,.256,-.175,.16],[.396,.291, .133,.26]],
  usopp:   [[.423,.274,-.135,.26],[.445,.265,0,0],    [.491,.298,-.008,0],[.458,.327,-.120,.10],[.448,.294,-.213,.10],[.486,.341, .145,.16]],
  chopper: [[.450,.581, .165,.32],[.506,.617,-.022,0],[.500,.601,0,0],    [.466,.601, .199,.26],[.534,.579, .105,.10],[.416,.590, .215,.26]]
 };
 const images=new Map(),roots=new WeakMap(),views=new WeakMap(),cabinTextures=new WeakMap();
 function load(id){
  if(!images.has(id)){
   const img=new Image();img.decoding='async';img.src=url(id);images.set(id,img);
  }
  return images.get(id);
 }
 // The far shoulder recedes when an angler turns. Keep the clasp undistorted
 // and join at whole source pixels so the goldwork never has a vertical gap.
 function project(texture,id,turn){
  if(!turn)return texture;
  let cache=views.get(texture);
  if(!cache){cache=new Map();views.set(texture,cache)}
  if(cache.has(turn))return cache.get(turn);
  const w=texture.width,h=texture.height;
  const joint=Math.round(w*(brooch[id][0]-.045)),cut=Math.round(joint*turn);
  const c=document.createElement('canvas');c.width=w-cut;c.height=h;
  const g=c.getContext('2d');
  g.drawImage(texture,0,0,joint,h,0,0,joint-cut,h);
  g.drawImage(texture,joint,0,w-joint,h,joint-cut,0,w-joint,h);
  cache.set(turn,c);
  return c;
 }
 // Only the inner feathers and clasp wrap onto the back. The outer plumes
 // stay behind the arms, fishing rod and long hair.
 function mantle(texture,x,y,span){
  if(roots.has(texture))return roots.get(texture);
  const c=document.createElement('canvas'),g=c.getContext('2d');
  const w=c.width=texture.width,h=c.height=texture.height;
  g.drawImage(texture,0,0);g.globalCompositeOperation='destination-in';
  g.translate(x,y);g.scale(span*.173,h*.254);
  const mask=g.createRadialGradient(0,0,0,0,0,1);
  mask.addColorStop(0,'#000');mask.addColorStop(.50,'#000');mask.addColorStop(1,'transparent');
  g.fillStyle=mask;g.fillRect(-1,-1,2,2);roots.set(texture,c);return c;
 }
 function position(c,p,limit){
  const id=RPG.activeWing(c);
  if(!id||p.hero!==c.hero)return;
  const img=load(id);
  if(!BabaArt.ready(img))return;
  const cell=p.front?1:p.original?0:2+p.frame;
  const [u,v,lean,turn]=sockets[p.hero][cell];
  const stretch=p.sourceWidth?p.width*p.img.naturalHeight/(p.height*p.sourceWidth):1;
  const roll=Math.atan(Math.tan(lean)*stretch);
  const dx=p.width*(u-.5),dy=p.height*(v-p.baseline);
  const small=p.hero==='chopper';
  const span=Math.min(limit,p.bodyHeight*(small?1.29:.96)*(p.casting&&p.frame===1?.93:1));
  const height=span*(small?.52:.58)*(cell===5?.93:1);
  return {id,img,dx,dy,span,height,roll,turn,front:p.front,hair:['nami','robin'].includes(p.hero)};
 }
 function draw(ctx,pose,scene,part,aura=null,time=0,reduce=false){
  if(!pose||part==='mantle'&&(pose.front||pose.hair))return;
  const {id,img,dx,dy,span,height,roll,turn}=pose;
  const [u,v]=brooch[id];
  let source;
  if(part==='shadow')source=BabaArt.silhouette(img);
  else if(scene==='cabin'){
   // The cabin and the world can be visible in the same render loop.
   source=cabinTextures.get(img);
   if(!source){source=BabaArt.material(img,scene,1);cabinTextures.set(img,source)}
  }else source=BabaArt.material(img,scene,1);
  if(!source)return;
  const texture=project(source,id,turn);
  const width=span*texture.width/source.width;
  const x=span*(1-u)-width,y=-height*v;
  ctx.save();ctx.translate(dx,dy);ctx.rotate(roll);
  // Trace the same projected feathers that are about to be painted. The
  // set effect uses this cached silhouette and the same clock as the body.
  if(part==='back'&&aura)aura.draw(ctx,x+width*.5,y,width,height,time,reduce,.96,texture);
  if(part==='mantle'){
   ctx.shadowColor='rgba(20,14,25,.58)';ctx.shadowBlur=Math.max(1,span*.009);ctx.shadowOffsetY=span*.007;
   const root=mantle(texture,texture.width-(1-u)*source.width,texture.height*v,source.width);
   ctx.drawImage(root,x,y,width,height);
  }else ctx.drawImage(texture,x,y,width,height);
  ctx.restore();
 }
 function cabin(canvas,c,portrait,frame,area,panel,dpr,repaint){
  const id=RPG.activeWing(c);
  canvas.hidden=!id;
  if(!id)return;
  const img=load(id);
  if(!BabaArt.ready(img)){
   canvas.hidden=true;
   img.decode().then(repaint,()=>{});return;
  }
  if(!portrait.complete||!portrait.naturalWidth){canvas.hidden=true;return}
  const w=Math.round(area.width*dpr),h=Math.round(area.height*dpr);
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,area.width,area.height);
  const s=Math.min(frame.width/portrait.naturalWidth,frame.height/portrait.naturalHeight);
  const height=s*portrait.naturalHeight,width=s*portrait.naturalWidth;
  const center=(frame.left+frame.right)/2-area.left,feet=frame.bottom-area.top;
  const x=center+(sockets[c.hero][1][0]-.5)*width;
  const edge=panel.top>=area.bottom-12?area.width:panel.left-area.left;
  const span=1.86*Math.min(x,edge-x);
  if(span<1)return;
  const pose=position(c,{hero:c.hero,front:true,baseline:1,height,width,bodyHeight:height},span);
  ctx.save();ctx.translate(center,feet);draw(ctx,pose,'cabin','back');ctx.restore();
 }
 return {url,position,draw,cabin};
})();
