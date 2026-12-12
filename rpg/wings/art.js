'use strict';
// The pair is drawn from its brooch, never from the bounding box of the frame.
// Pose coordinates below are measured in each original trimmed character sprite.
const WingArt=(()=>{
 const url=id=>'rpg/wings/'+id+'.webp?v=3.20.0';
 const brooch={strike:[.503,.672],harmony:[.499,.684],strength:[.503,.591],wisdom:[.500,.587]};
 // Original rear shoulder, cabin/front shoulder, then each of the four cast frames.
 // A slight roll follows the angle between the shoulders during the throw.
 const sockets={
  luffy:   [[.423,.279,-.10],[.454,.272,0],[.454,.291,0],[.463,.320,-.08],[.434,.284,-.13],[.407,.303,.11]],
  zoro:    [[.383,.254,-.06],[.451,.258,0],[.451,.274,0],[.49,.291,-.12],[.437,.275,-.16],[.540,.340,.15]],
  sanji:   [[.362,.246,-.08],[.408,.255,0],[.421,.272,0],[.417,.302,-.10],[.395,.268,-.13],[.383,.297,.11]],
  nami:    [[.379,.271,-.08],[.431,.270,0],[.43,.275,0],[.456,.302,-.12],[.408,.270,-.16],[.388,.31,.13]],
  robin:   [[.498,.242,-.07],[.418,.235,0],[.454,.272,0],[.437,.291,-.10],[.431,.253,-.15],[.385,.303,.11]],
  usopp:   [[.447,.278,-.05],[.438,.266,0],[.454,.29,0],[.435,.318,-.10],[.452,.276,-.13],[.502,.334,.16]],
  chopper: [[.501,.584,-.12],[.493,.616,0],[.472,.595,0],[.430,.603,-.12],[.514,.585,-.12],[.431,.609,.12]]
 };
 const images=new Map(),roots=new WeakMap();
 function load(id){
  if(!images.has(id)){
   const img=new Image();img.decoding='async';img.src=url(id);images.set(id,img);
  }
  return images.get(id);
 }
 // Only the inner feathers and clasp wrap onto the back. Feather the overlap so
 // the outer plumes stay behind the arms, fishing rod and long hair.
 function mantle(texture,id){
  if(roots.has(texture))return roots.get(texture);
  const c=document.createElement('canvas'),g=c.getContext('2d');
  const w=c.width=texture.width,h=c.height=texture.height;
  const [u,v]=brooch[id];
  g.drawImage(texture,0,0);g.globalCompositeOperation='destination-in';
  g.translate(w*u,h*v);g.scale(w*.207,h*.275);
  const mask=g.createRadialGradient(0,0,0,0,0,1);
  mask.addColorStop(0,'#000');mask.addColorStop(.58,'#000');mask.addColorStop(1,'transparent');
  g.fillStyle=mask;g.fillRect(-1,-1,2,2);roots.set(texture,c);return c;
 }
 function position(c,p,limit){
  const id=RPG.activeWing(c);
  if(!id||p.hero!==c.hero)return;
  const img=load(id);
  if(!BabaArt.ready(img))return;
  const [u,v,roll]=sockets[p.hero][p.front?1:p.original?0:2+p.frame];
  const small=p.hero==='chopper';
  const dx=p.width*(u-.5),dy=p.height*(v-p.baseline);
  const span=Math.min(limit,p.bodyHeight*(small?1.29:.96)*(p.casting&&p.frame===1?.93:1));
  return {id,img,dx,dy,span,roll,front:p.front,small,hair:['nami','robin'].includes(p.hero)};
 }
 function draw(ctx,pose,scene,part){
  if(!pose||part==='mantle'&&(pose.front||pose.hair))return;
  const {id,img,dx,dy,span,roll,small}=pose;
  const [u,v]=brooch[id];
  const texture=part==='shadow'?BabaArt.silhouette(img):BabaArt.material(img,scene,1);
  if(!texture)return;
  ctx.save();ctx.translate(dx,dy);ctx.rotate(roll);
  const height=span*(small?.52:.58);
  if(part==='mantle'){
   ctx.shadowColor='rgba(20,14,25,.58)';ctx.shadowBlur=Math.max(1,span*.009);ctx.shadowOffsetY=span*.007;
  }
  ctx.drawImage(part==='mantle'?mantle(texture,id):texture,-span*u,-height*v,span,height);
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
  const span=1.96*Math.min(x,edge-x);
  if(span<1)return;
  const pose=position(c,{hero:c.hero,front:true,baseline:1,height,width,bodyHeight:height},span);
  ctx.save();ctx.translate(center,feet);draw(ctx,pose,'cabin','back');ctx.restore();
 }
 return {url,position,draw,cabin};
})();
