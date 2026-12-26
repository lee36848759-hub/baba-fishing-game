// Scene light, ground contact, and material shading used by both cameras.
const BabaArt = (() => {
 const lights = {
  nasrSea: {bounce:'#248db0',ambient:'#bed9ed',sun:'#ffe0a0',shadow:'#422e36',strength:.25,dx:.37,dy:.15,opacity:.44},
  knightCanal: {bounce:'#24a6b4',ambient:'#d1e5ed',sun:'#ffdfa7',shadow:'#324256',strength:.20,dx:.31,dy:.13,opacity:.36},
  volcanoIsland: {bounce:'#be5547',ambient:'#ffe0b1',sun:'#ffcb87',shadow:'#40243d',strength:.38,dx:.19,dy:.17,opacity:.43},
  scientistIsland: {bounce:'#3187bb',ambient:'#b7edff',sun:'#ffe4b5',shadow:'#142e4e',strength:.32,dx:-.19,dy:.17,opacity:.42},
  witchIsland: {bounce:'#5263c8',ambient:'#cabfff',sun:'#ffe4c4',shadow:'#231640',strength:.39,dx:.29,dy:.14,opacity:.44},
  oceanLight: {bounce:'#326de1',ambient:'#b6d5ff',sun:'#ffd2a2',shadow:'#192951',strength:.34,dx:-.08,dy:.19,opacity:.42},
  kuwaIsland: {bounce:'#448fce',ambient:'#cff4ef',sun:'#ffe9ab',shadow:'#3d3e5d',strength:.16,dx:-.37,dy:.14,opacity:.34},
  glacierRoad: {bounce:'#5676db',ambient:'#acd5ff',sun:'#fff0d7',shadow:'#154775',strength:.23,dx:.47,dy:.14,opacity:.34},
  blackRoad: {bounce:'#36516d',ambient:'#94aecb',sun:'#ffca8f',shadow:'#162335',strength:.51,dx:.50,dy:.11,opacity:.45},
  blackSea: {bounce:'#2f5273',ambient:'#859db6',sun:'#bfd9e7',shadow:'#141c2f',strength:.62,dx:-.41,dy:.11,opacity:.46},
  crystalGate: {bounce:'#4385aa',ambient:'#c5dcef',sun:'#ffe3ad',shadow:'#293e5b',strength:.22,dx:.44,dy:.13,opacity:.37},
  crystalCastle: {bounce:'#7385c8',ambient:'#c9ddff',sun:'#ffeed7',shadow:'#27375e',strength:.21,dx:.41,dy:.13,opacity:.37},
  darkSea: {ambient:'#7583ac',sun:'#99b7ff',shadow:'#101a34',strength:.68,dx:-.16,dy:.14,opacity:.53},
  ghostIsland: {bounce:'#175a91',ambient:'#6d89bb',sun:'#82f9ed',shadow:'#091332',strength:.64,dx:-.27,dy:.12,opacity:.57},
  poseidonSea: {ambient:'#849eb5',sun:'#ffc474',shadow:'#142433',strength:.51,dx:.43,dy:.12,opacity:.45},
  descendantsSea: {ambient:'#e4f3ee',sun:'#ffe2ac',shadow:'#474459',strength:.15,dx:.36,dy:.10,opacity:.32},
  cabin: {ambient:'#f6dac0',sun:'#ffd596',shadow:'#362531',strength:.37,dx:.36,dy:.10,opacity:.32},
  fishing:    {ambient:'#e3f1ef', sun:'#ffdc9e', shadow:'#464957', strength:.14, dx:.38, dy:.10, opacity:.32},
  rocks:      {ambient:'#d6e9f1', sun:'#ffe5bc', shadow:'#454b60', strength:.18, dx:.29, dy:.14, opacity:.34},
  deep:       {ambient:'#d5e7ea', sun:'#ffdd99', shadow:'#524958', strength:.18, dx:.47, dy:.12, opacity:.38},
  mystery:    {ambient:'#768eb9', sun:'#a8cfff', shadow:'#17233d', strength:.59, dx:-.45,dy:.14, opacity:.47},
  windmill:   {ambient:'#dbe6da', sun:'#f9d095', shadow:'#625048', strength:.20, dx:.33, dy:.11, opacity:.33},
  scylla:     {ambient:'#a9cbd0', sun:'#ffcb94', shadow:'#343d46', strength:.35, dx:-.37,dy:.15, opacity:.42},
  egghead:    {ambient:'#d5cddb', sun:'#f6aa79', shadow:'#49465a', strength:.32, dx:.51, dy:.14, opacity:.39},
  kingdom:    {ambient:'#bddfdc', sun:'#ffd49f', shadow:'#355158', strength:.26, dx:.41, dy:.11, opacity:.35},
  lighthouse: {ambient:'#7388a2', sun:'#ffc370', shadow:'#182336', strength:.58, dx:-.65,dy:.15, opacity:.49},
  dreamIsland: {ambient:'#a7bdd9', sun:'#ffdaa7', shadow:'#263a5b', strength:.29, dx:.43, dy:.12, opacity:.38},
  sunkenGate: {ambient:'#99a7bf', sun:'#e5b5b1', shadow:'#2b344c', strength:.42, dx:-.32,dy:.11, opacity:.41}
 };
 const spriteCache=new Map();
 function image(path,fallback){
  let img=spriteCache.get(path);
  if(img){spriteCache.delete(path);spriteCache.set(path,img);return img;}
  img=new Image();img.decoding='async';
  if(fallback)img.onerror=()=>{img.onerror=null;img.src=fallback;};
  img.src=path;spriteCache.set(path,img);
  // Decode during preloading, not on the first visible animation frame.
  ready(img);
  if(spriteCache.size>10)spriteCache.delete(spriteCache.keys().next().value);
  return img;
 }
 // WebP dimensions can become available while the browser is still receiving
 // the file. Only build persistent canvas textures from decoded pixels.
 const decoding=new WeakMap();
 function ready(img){
  if(!img)return false;
  const drawable=!!(img.complete&&img.naturalWidth&&img.naturalHeight);
  if(typeof img.decode!=='function')return drawable;
  const url=img.currentSrc||img.src,previous=decoding.get(img);
  if(!url)return false;
  if(previous?.url===url)return drawable&&previous.ready;
  if(previous){painted.delete(img);silhouettes.delete(img);}
  const state={url,ready:false};decoding.set(img,state);
  state.promise=img.decode().then(()=>{state.ready=true;},()=>{
   // A failed or superseded source must not displace a drawable character.
   // Retry transient decoder failures without enqueuing a decode every frame.
   setTimeout(()=>{if(decoding.get(img)===state)decoding.delete(img);},1500);
  });
  return false;
 }
 // First-person paint. Bake lighting into the decoded texture once, in
 // source space, so highlights stay attached as the wrist and spool turn.
 const {min,max,round,abs}=Math;
 const ramps=new Map();
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const sat=x=>max(0,min(1,x));
 function ease(t){t=sat(t);return t*t*(3-2*t)}
 function ramp(light,hands){
  let pair=ramps.get(light);
  if(!pair){pair=[];ramps.set(light,pair)}
  const slot=hands?1:0;
  if(pair[slot])return pair[slot];
  const sun=rgb(light.sun),sky=rgb(light.ambient),pool=rgb(light.bounce||light.shadow);
  const night=sat((light.strength-.20)*2.05);
  const values=new Float32Array(256*4);
  // Soft steps retain gradients at the terminator. Broad planes on skin
  // and satin, narrower steps on lacquer and polished metal.
  for(let i=0;i<256;i++){
   const u=i/(hands?37:28),t=u-Math.floor(u);
   const band=(ease((t-.33)/.34)-t)*(hands?23:14);
   const shade=1-ease((i-54)/148),lit=ease((i-162)/81);
   const y=i+band+Math.sin((i-153)*.021)*7+5*lit;
   const gain=(hands?1.03:1.14)-shade*.16-night*(hands ? .33 : .18);
   const water=(.17+.20*night)*shade,beam=(.13+.12*night)*lit;
   for(let c=0;c<3;c++){
    const value=y*(1-(1-sky[c]/255)*light.strength*1.27);
    const moon=night*(1-shade*.57)*(hands ? .23 : .09);
    const paint=value*(1-water-beam)+pool[c]*water+sun[c]*beam+lit*(sun[c]-198)*.09;
    values[i*4+c]=paint+moon*(sky[c]*i/193-paint);
   }
   values[i*4+3]=gain;
  }
  return pair[slot]={values,sun,pool,night};
 }
 function tackleColor(hex,scene){
  const {values}=ramp(lights[scene]||lights.fishing,false);
  const [r,g,b]=rgb(hex),y=(54*r+183*g+19*b)>>8,k=4*y;
  return '#'+[r,g,b].map((v,c)=>{
   const n=values[k+c]+(v-y)*values[k+3];
   return max(0,min(255,round(n))).toString(16).padStart(2,'0');
  }).join('');
 }
 function illustrationPass(ctx,w,h,light,hands){
  // A blocked pixel read (e.g. a cross-origin fallback) leaves the normal
  // canvas lighting available. The game never reads the composited scene.
  let pixels;
  try{pixels=ctx.getImageData(0,0,w,h)}catch{return false}
  if(!pixels?.data)return false;
  const d=pixels.data,n=w*h,Y=new Uint8Array(n);
  const {values,sun,pool,night}=ramp(light,hands);
  for(let i=0,j=0;i<n;i++,j+=4){
   Y[i]=(54*d[j]+183*d[j+1]+19*d[j+2])>>8;
  }
  const ink=hands?3:1,reach=hands?9:4,side=light.dx<0?1:-1;
  const up=4*reach*(side-w),down=4*reach*(w-side),rx=4*ink,ry=4*w*ink;
  const line=hands ? .60 : .40,back=hands ? .49 : .36;
  let row=0;
  function advance(rows=h){
   const stop=min(h,row+rows);
   for(let y=row,i=row*w;y<stop;y++){
    for(let x=0;x<w;x++,i++){
     const j=4*i;
     if(!d[j+3])continue;
     const r=d[j],g=d[j+1],b=d[j+2],lum=Y[i];
     let level=lum,edge=0,shine=0,bounce=0;
     if(x>=reach&&x<w-reach&&y>=reach&&y<h-reach){
      const a=min(d[j-rx+3],d[j+rx+3],d[j-ry+3],d[j+ry+3]);
      const border=1-a/255;
      shine=(1-d[j+3+up]/255)*(1-border)*(.70-.18*night);
      bounce=(1-d[j+3+down]/255)*(1-border)*back;
      edge=border*line;
      // Group fine surface grain into larger brush strokes without blurring
      // the silhouette or the very dark creases between fingertips.
      const mean=(Y[i-ink]+Y[i+ink]+Y[i-w*ink]+Y[i+w*ink])*.25;
      const contrast=mean-lum;
      if(a>235){
       if(abs(contrast)<28)level=round(lum+contrast*(hands ? .7 : .36));
       else if(contrast>40)edge=min(.38,(contrast-40)*.005);
      }
     }
     const k=level*4,gain=values[k+3];
     bounce*=1-shine;
     const base=1-shine-bounce-edge;
     const skin=hands?min(1,max(0,(r-g-9)*.04),max(0,(g-b-6)*.05)):0;
     const warm=skin*(1-night*.68);
     d[j]=(values[k]+(r-lum)*gain+4*warm)*base+shine*sun[0]+bounce*pool[0]+edge*(38+skin*44);
     d[j+1]=(values[k+1]+(g-lum)*gain-warm)*base+shine*sun[1]+bounce*pool[1]+edge*(23+skin*11);
     d[j+2]=(values[k+2]+(b-lum)*gain+8*warm)*base+shine*sun[2]+bounce*pool[2]+edge*(47+skin*6);
    }
   }
   row=stop;
   if(row<h)return false;
   ctx.putImageData(pixels,0,0);
   return true;
  }
  return advance;
 }
 const painted=new WeakMap(),pendingPaint=new WeakMap();
 // Reuse a single scratch surface. The final source-atop pass can only shade
 // pixels already occupied by the original; alpha outside the sprite stays zero.
 const shading=document.createElement('canvas');
 // Warm large layers during a cast. Work in row batches in idle time. A
 // fast bite takes the same pass to completion before the first draw.
 function prime(img,scene,intensity,compose,style){
  if(!scene||scene==='cabin'||scene==='darkSea'||typeof requestIdleCallback!=='function')return;
  if(!img)return;
  const token={};
  pendingPaint.set(img,token);
  const warm=()=>requestIdleCallback(()=>{
   if(pendingPaint.get(img)!==token)return;
   pendingPaint.delete(img);
   if(ready(img))material(img,scene,intensity,compose,style,true);
  });
  if(ready(img))warm();
  else decoding.get(img)?.promise?.then(warm);
 }
 function schedule(variants,key,entry){
  const batch=()=>{
   if(!entry.pass||variants.get(key)!==entry)return;
   if(entry.pass(128))entry.pass=null;
   else requestIdleCallback(batch);
  };
  requestIdleCallback(batch);
 }
 function material(img,scene,intensity=1,compose,style='',defer=false){
  if(!ready(img))return img;
  // A new point or a fast first draw supersedes a delayed preload.
  if(!defer)pendingPaint.delete(img);
  const light=lights[scene]||lights.fishing,key=scene+'/'+intensity+'/'+style;
  let variants=painted.get(img);
  if(!variants){variants=new Map();painted.set(img,variants);}
  const cached=variants.get(key);
  if(cached&&cached.compose===compose){
   if(cached.pass&&!defer){cached.pass();cached.pass=null}
   return cached.canvas;
  }
  const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas');
  c.width=w;c.height=h;
  const p=c.getContext('2d');
  if(!p)return img;
  p.drawImage(img,0,0);
  if(typeof ReelLine!=='undefined')ReelLine.paint(p,img);
  // Build an articulated pose once, before lighting the entire sprite.
  if(compose)compose(p);
  const pass=style&&scene!=='cabin'&&illustrationPass(p,w,h,light,style==='hands');
  if(pass){
   const entry={canvas:c,compose,pass};
   variants.clear();variants.set(key,entry);
   if(defer)schedule(variants,key,entry);
   else{entry.pass();entry.pass=null}
   return c;
  }
  if(shading.width!==w)shading.width=w;
  if(shading.height!==h)shading.height=h;
  const blend=shading.getContext('2d');
  if(!blend)return img;
  blend.clearRect(0,0,w,h);blend.save();blend.drawImage(c,0,0);
  blend.globalCompositeOperation='multiply';blend.globalAlpha=Math.min(1,light.strength*intensity);
  blend.fillStyle=light.ambient;blend.fillRect(0,0,w,h);
  blend.globalCompositeOperation='screen';blend.globalAlpha=.075*intensity;
  const top=blend.createLinearGradient(0,0,0,h);top.addColorStop(0,light.sun);top.addColorStop(1,'rgba(0,0,0,0)');
  blend.fillStyle=top;blend.fillRect(0,0,w,h);blend.restore();
  p.globalCompositeOperation='source-atop';p.drawImage(shading,0,0);
  variants.clear();variants.set(key,{canvas:c,compose});return c;
 }
 const silhouettes=new WeakMap();
 function silhouette(img,body=img){
  if(!ready(img))return null;
  // A dressed canvas can have different foot and hem positions from its source.
  if(silhouettes.has(body))return silhouettes.get(body);
  const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
  const p=c.getContext('2d');if(!p)return null;
  p.drawImage(body,0,0);p.globalCompositeOperation='source-in';
  p.fillStyle='#28313d';p.fillRect(0,0,c.width,c.height);silhouettes.set(body,c);return c;
 }
 // Standby, victory and each casting cell use separate head positions.
 // [centre, collar, top crop, leading hand] in source-relative coordinates.
 const helmLeans=[-.033,0,0,-.056,-.085,.055];
 const helmSockets={
  luffy:   [[.411,.214,.174],[.460,.220,.184],[.456,.230,.187],[.46,.267,.222,.72],[.387,.246,.207,.64],[.327,.254,.214]],
  zoro:    [[.357,.184,.128],[.458,.202,.155],[.488,.200,.130],[.40,.233,.16,.555],[.40,.219,.15,.565],[.58,.247,.178]],
  sanji:   [[.320,.171,.123],[.433,.192,.146],[.463,.19,.13],[.398,.21,.14,.65],[.390,.19,.13,.62],[.356,.209,.16]],
  nami:    [[.36,.217,.072],[.422,.217,.071],[.49,.23,.084],[.478,.262,.108],[.43,.23,.08],[.40,.245,.09]],
  robin:   [[.472,.178,.068],[.447,.186,.07],[.48,.203,.075],[.430,.223,.09],[.45,.21,.075,.64],[.43,.224,.083]],
  usopp:   [[.45,.194,.106],[.446,.208,.073],[.50,.226,.11],[.415,.252,.132,.61],[.422,.23,.11,.60],[.406,.269,.14]],
  chopper: [[.524,.542,.483],[.492,.59,.54],[.48,.537,.455],[.484,.541,.463],[.475,.512,.445],[.44,.53,.464]]
 };
 function headSocket(p){
  return helmSockets[p.hero]?.[p.front?1:p.original?0:2+p.frame];
 }
 function wearHelm(ctx,p,body,helmet,portrait=false){
  const {width:w,height:h,hero,front}=p;
  const small=hero==='chopper';
  const cell=front?1:p.original?0:2+p.frame;
  const [u,v,cut,hand=1]=headSocket(p);
  ctx.save();ctx.translate(-w/2,-h*p.baseline);
  ctx.save();
  // Preserve the casting arm outside the old hat brim.
  ctx.beginPath();ctx.rect(0,h*cut,w,h*(1-cut));
  if(hand<1){
   if(hero==='luffy'){
    ctx.moveTo(w*hand,0);ctx.lineTo(w*hand,h*(cut-.05));
    ctx.lineTo(w*(hand-.07),h*cut);ctx.lineTo(w,h*cut);ctx.lineTo(w,0);
   }else ctx.rect(w*hand,0,w*(1-hand),h*cut);
  }
  if(small){
   if(cell===1)ctx.rect(.76*w,.505*h,.24*w,.035*h);
   if(cell===3)ctx.rect(.815*w,.405*h,.185*w,.058*h);
   if(cell===4){
    ctx.moveTo(.89*w,.335*h);ctx.lineTo(.837*w,.38*h);ctx.lineTo(.755*w,h*cut);
    ctx.lineTo(w,h*cut);ctx.lineTo(w,.335*h);
   }
  }
  ctx.clip();
  ctx.drawImage(body,p.frame*p.sourceWidth,0,p.sourceWidth,p.img.naturalHeight,0,0,w,h);
  ctx.restore();
  const span=h*(small ? .79 : hero==='usopp' ? .33 : hero==='nami' ? .30 : .268);
  const height=h*(portrait ? v : small ? .69 : .266);
  ctx.translate(w*u,h*v);
  if(!portrait)ctx.rotate(helmLeans[cell]);
  ctx.drawImage(helmet,-span*(front ? .578 : .59),-height*.973,span,height);
  ctx.restore();
 }
 const helmTexture=front=>image(front?'rpg/canal/overlordHelm.webp':'rpg/canal/overlordHelmBack.webp');
 function drawHelm(ctx,p,body,c,scene,shadow=false){
  if(!c?.hat||c.hero!==p.hero||!helmSockets[p.hero]||RPG.goods[c.hat]?.art!=='overlordHelm')return false;
  const helmet=helmTexture(p.front);
  if(!ready(helmet))return false;
  wearHelm(ctx,p,body,shadow?silhouette(helmet):material(helmet,scene));
  return true;
 }
 // Keep locker grip and wing coordinates fixed. Only the small crew thumbnail
 // has room for extra padding above and beside the plume.
 const helmPortraits=new Map();
 function helmPortrait(hero,source,front){
  const key=hero+'/'+front+'/'+source;
  if(helmPortraits.has(key))return helmPortraits.get(key);
  const img=image(source),helmet=helmTexture(front);
  const task=Promise.all([img,helmet].map(layer=>decoding.get(layer)?.promise)).then(()=>{
   if(!ready(img)||!ready(helmet)||!helmSockets[hero])throw Error('Helmet art unavailable');
   const width=img.naturalWidth,height=img.naturalHeight;
   const canvas=document.createElement('canvas');
   canvas.width=front?width:width+Math.ceil(height*(hero==='chopper' ? .38 : .16));
   canvas.height=front?height:Math.ceil(height*1.18);
   const ctx=canvas.getContext('2d');
   ctx.translate(canvas.width/2,canvas.height);
   wearHelm(ctx,{hero,img,front,original:!front,frame:0,width,height,baseline:1,sourceWidth:width},img,helmet,front);
   return canvas.toDataURL('image/webp',.95);
  }).catch(()=>{helmPortraits.delete(key);return source});
  helmPortraits.set(key,task);
  return task;
 }
 const poses={
  luffy:[{"grip":[0.79487,0.26321],"feet":[[0.20536,0.98056],[0.77389,0.98194]],"baseline":0.98194,"standing":0.95833},{"grip":[0.79665,0.17254],"feet":[[0.16158,0.97361],[0.75814,0.98194]],"baseline":0.98194,"standing":0.92222},{"grip":[0.73425,0.12511],"feet":[[0.19162,0.98056],[0.79309,0.98056]],"baseline":0.98056,"standing":0.94306},{"grip":[0.66567,0.25736],"feet":[[0.22723,0.98194],[0.81228,0.97778]],"baseline":0.98194,"standing":0.92917}],
  zoro:[{"grip":[0.85455,0.26111],"feet":[[0.24355,0.98056],[0.74979,0.98056]],"baseline":0.98056,"standing":0.95694},{"grip":[0.65185,0.12425],"feet":[[0.21066,0.95],[0.78446,0.98194]],"baseline":0.98194,"standing":0.92639},{"grip":[0.69528,0.09426],"feet":[[0.21066,0.95972],[0.82055,0.98194]],"baseline":0.98194,"standing":0.94306},{"grip":[0.88501,0.26127],"feet":[[0.29178,0.95417],[0.84614,0.98194]],"baseline":0.98194,"standing":0.89444}],
  sanji:[{"grip":[0.85867,0.25935],"feet":[[0.20807,0.97917],[0.6977,0.98194]],"baseline":0.98194,"standing":0.95833},{"grip":[0.7447,0.1282],"feet":[[0.14935,0.96528],[0.66036,0.98056]],"baseline":0.98056,"standing":0.93472},{"grip":[0.73657,0.10519],"feet":[[0.21618,0.97222],[0.75527,0.98056]],"baseline":0.98056,"standing":0.95},{"grip":[0.74771,0.21544],"feet":[[0.27603,0.975],[0.78863,0.98194]],"baseline":0.98194,"standing":0.93472}],
  nami:[{"grip":[0.85569,0.25686],"feet":[[0.17205,0.98194],[0.77091,0.98194]],"baseline":0.98194,"standing":0.95417},{"grip":[0.82834,0.14062],"feet":[[0.17986,0.98194],[0.69017,0.98194]],"baseline":0.98194,"standing":0.92639},{"grip":[0.8104,0.10445],"feet":[[0.18717,0.98194],[0.81528,0.98194]],"baseline":0.98194,"standing":0.95694},{"grip":[0.84275,0.23984],"feet":[[0.23946,0.98194],[0.79833,0.96528]],"baseline":0.98194,"standing":0.94167}],
  robin:[{"grip":[0.85179,0.25278],"feet":[[0.31242,0.98194],[0.67635,0.98194]],"baseline":0.98194,"standing":0.95833},{"grip":[0.75536,0.11806],"feet":[[0.25149,0.97361],[0.60355,0.98194]],"baseline":0.98194,"standing":0.94028},{"grip":[0.84643,0.07014],"feet":[[0.25893,0.98056],[0.69384,0.97778]],"baseline":0.98056,"standing":0.95139},{"grip":[0.83036,0.23611],"feet":[[0.23802,0.97778],[0.65243,0.98194]],"baseline":0.98194,"standing":0.92778}],
  usopp:[{"grip":[0.86172,0.28616],"feet":[[0.20822,0.98056],[0.76819,0.98194]],"baseline":0.98194,"standing":0.95694},{"grip":[0.74515,0.15721],"feet":[[0.18182,0.97778],[0.76638,0.98194]],"baseline":0.98194,"standing":0.925},{"grip":[0.75539,0.09126],"feet":[[0.15115,0.97361],[0.77979,0.98194]],"baseline":0.98194,"standing":0.94861},{"grip":[0.85096,0.27391],"feet":[[0.17633,0.98056],[0.76836,0.97222]],"baseline":0.98056,"standing":0.89583}],
  chopper:[{"grip":[0.75862,0.52962],"feet":[[0.32793,0.97917],[0.66173,0.98194]],"baseline":0.98194,"standing":0.94167},{"grip":[0.84337,0.44954],"feet":[[0.38301,0.97361],[0.71291,0.98056]],"baseline":0.98056,"standing":0.93611},{"grip":[0.90205,0.37777],"feet":[[0.38391,0.97083],[0.73058,0.98194]],"baseline":0.98194,"standing":0.95833},{"grip":[0.81653,0.50373],"feet":[[0.34766,0.96667],[0.64182,0.98194]],"baseline":0.98194,"standing":0.93056}]
 };
 const reels={
  reelS0:{path:"rpg/angles/field/reelS0.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5962,0.0327],"tilt":-0.0037,"outlet":[0.1862,0.6722],"axle":[0.7545,0.6435]},
   {"foot":[0.5923,0.0476],"tilt":-0.0921,"outlet":[0.2258,0.6722],"axle":[0.7223,0.6435]},
   {"foot":[0.5484,0.0413],"tilt":-0.0512,"outlet":[0.2288,0.6722],"axle":[0.7179,0.6435]},
   {"foot":[0.5516,0.047],"tilt":-0.0542,"outlet":[0.322,0.407],"axle":[0.797,0.666],"neutral":[0.6772,1.185]}
  ]},
  reelS1:{path:"rpg/angles/field/reelS1.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5937,0.0327],"tilt":-0.0085,"outlet":[0.1862,0.6722],"axle":[0.7545,0.6435]},
   {"foot":[0.5846,0.0426],"tilt":-0.0696,"outlet":[0.2242,0.6722],"axle":[0.7237,0.6435]},
   {"foot":[0.5519,0.0372],"tilt":-0.0286,"outlet":[0.2255,0.6722],"axle":[0.7205,0.6435]},
   {"foot":[0.5539,0.0396],"tilt":-0.0293,"outlet":[0.322,0.407],"axle":[0.797,0.666],"neutral":[0.6862,1.1543]}
  ]},
  reelS2:{path:"rpg/angles/field/reelS2.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5994,0.0354],"tilt":-0.0014,"outlet":[0.1875,0.6722],"axle":[0.7513,0.6435]},
   {"foot":[0.5995,0.0401],"tilt":-0.0648,"outlet":[0.2222,0.6722],"axle":[0.7232,0.6435]},
   {"foot":[0.5524,0.0373],"tilt":-0.0275,"outlet":[0.2225,0.6722],"axle":[0.725,0.6435]},
   {"foot":[0.5517,0.0371],"tilt":-0.0093,"outlet":[0.322,0.407],"axle":[0.797,0.666],"neutral":[0.6903,1.1662]}
  ]},
  reelS3:{path:"rpg/angles/field/reelS3.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5641,0.0357],"tilt":0.0,"outlet":[0.2024,0.6722],"axle":[0.7393,0.6435]},
   {"foot":[0.6001,0.046],"tilt":-0.0796,"outlet":[0.2371,0.6722],"axle":[0.7112,0.6435]},
   {"foot":[0.5545,0.0364],"tilt":-0.0228,"outlet":[0.201,0.6722],"axle":[0.7424,0.6435]},
   {"foot":[0.566,0.0378],"tilt":-0.0196,"outlet":[0.31,0.425],"axle":[0.797,0.677],"neutral":[0.7532,1.1062]}
  ]},
  reelS4:{path:"rpg/angles/field/reelS4.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5609,0.0358],"tilt":-0.0,"outlet":[0.1991,0.6722],"axle":[0.742,0.6435]},
   {"foot":[0.5809,0.0419],"tilt":-0.0591,"outlet":[0.2239,0.6722],"axle":[0.7219,0.6435]},
   {"foot":[0.5609,0.0341],"tilt":-0.0201,"outlet":[0.201,0.6722],"axle":[0.7424,0.6435]},
   {"foot":[0.5772,0.0378],"tilt":-0.0206,"outlet":[0.31,0.425],"axle":[0.797,0.677],"neutral":[0.7537,1.1249]}
  ]},
  reelS5:{path:"rpg/angles/field/reelS5.webp",cols:4,bodyView:3,views:[
   {"foot":[0.576,0.0328],"tilt":-0.0,"outlet":[0.2027,0.6722],"axle":[0.7411,0.6435]},
   {"foot":[0.5871,0.0428],"tilt":-0.0798,"outlet":[0.2341,0.6722],"axle":[0.7156,0.6435]},
   {"foot":[0.568,0.0341],"tilt":-0.0149,"outlet":[0.2027,0.6722],"axle":[0.7411,0.6435]},
   {"foot":[0.5802,0.0378],"tilt":-0.0106,"outlet":[0.31,0.425],"axle":[0.797,0.677],"neutral":[0.7461,1.1292]}
  ]},
  reelS6:{path:"rpg/angles/field/reelS6.webp",cols:4,bodyView:3,views:[
   {"foot":[0.615,0.0355],"tilt":-0.0,"outlet":[0.2126,0.6722],"axle":[0.733,0.6435]},
   {"foot":[0.5906,0.0375],"tilt":-0.0347,"outlet":[0.2275,0.6722],"axle":[0.721,0.6435]},
   {"foot":[0.5732,0.0336],"tilt":-0.0184,"outlet":[0.1941,0.6722],"axle":[0.746,0.6435]},
   {"foot":[0.5905,0.0676],"tilt":-0.0196,"outlet":[0.07,0.665],"axle":[0.799,0.684],"neutral":[0.7103,1.1181]}
  ]},
  reelS7:{path:"rpg/angles/field/reelS7.webp",cols:4,bodyView:3,views:[
   {"foot":[0.6187,0.0356],"tilt":-0.0125,"outlet":[0.209,0.6722],"axle":[0.7339,0.6435]},
   {"foot":[0.5839,0.035],"tilt":-0.0328,"outlet":[0.2206,0.6722],"axle":[0.7246,0.6435]},
   {"foot":[0.5728,0.0294],"tilt":-0.0095,"outlet":[0.1977,0.6722],"axle":[0.7451,0.6435]},
   {"foot":[0.5903,0.0628],"tilt":-0.0098,"outlet":[0.07,0.665],"axle":[0.799,0.684],"neutral":[0.7117,1.125]}
  ]},
  reelS8:{path:"rpg/angles/field/reelS8.webp",cols:4,bodyView:3,views:[
   {"foot":[0.6163,0.0354],"tilt":0.0,"outlet":[0.214,0.6722],"axle":[0.7299,0.6435]},
   {"foot":[0.5886,0.0398],"tilt":-0.0357,"outlet":[0.2258,0.6722],"axle":[0.7223,0.6435]},
   {"foot":[0.5688,0.0334],"tilt":-0.011,"outlet":[0.1991,0.6722],"axle":[0.742,0.6435]},
   {"foot":[0.5877,0.0605],"tilt":-0.007,"outlet":[0.07,0.665],"axle":[0.799,0.684],"neutral":[0.7144,1.1261]}
  ]},
  reelB0:{path:"rpg/angles/field/reelB0.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.4515,0.9009],"tilt":0.0,"outlet":[0.8167,0.4483],"axle":[0.308,0.4656],"grip":[0.6248,0.3105]},
   {"foot":[0.4078,0.8894],"tilt":0.0,"outlet":[0.8167,0.448],"axle":[0.308,0.4654],"grip":[0.6248,0.3095]},
   {"foot":[0.734,0.905],"tilt":0.0,"outlet":[0.878,0.55],"axle":[0.046,0.647],"grip":[0.579,0.274]}
  ]},
  reelB2:{path:"rpg/angles/field/reelB2.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.4181,0.9013],"tilt":0.0,"outlet":[0.8167,0.446],"axle":[0.308,0.464],"grip":[0.6248,0.3021]},
   {"foot":[0.4092,0.8998],"tilt":0.0,"outlet":[0.8167,0.4457],"axle":[0.308,0.4638],"grip":[0.6248,0.3011]},
   {"foot":[0.737,0.905],"tilt":0.0,"outlet":[0.875,0.554],"axle":[0.053,0.642],"grip":[0.578,0.25]}
  ]},
  reelB3:{path:"rpg/angles/field/reelB3.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.4049,0.8869],"tilt":0.0,"outlet":[0.8167,0.4461],"axle":[0.308,0.4637],"grip":[0.6248,0.3056]},
   {"foot":[0.4037,0.9012],"tilt":0.0,"outlet":[0.8167,0.4435],"axle":[0.308,0.462],"grip":[0.6248,0.2962]},
   {"foot":[0.74,0.902],"tilt":0.0,"outlet":[0.877,0.55],"axle":[0.049,0.637],"grip":[0.573,0.26]}
  ]},
  reelB4:{path:"rpg/angles/field/reelB4.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.6748,0.7965],"tilt":0.0,"outlet":[0.8167,0.4499],"axle":[0.308,0.4662],"grip":[0.6248,0.3193]},
   {"foot":[0.4147,0.9206],"tilt":0.0,"outlet":[0.8153,0.4426],"axle":[0.3089,0.4617],"grip":[0.6242,0.2895]},
   {"foot":[0.695,0.916],"tilt":0.0,"outlet":[0.821,0.6],"axle":[0.045,0.542],"grip":[0.617,0.3]}
  ]},
  reelB5:{path:"rpg/angles/field/reelB5.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.7036,0.7628],"tilt":0.0,"outlet":[0.8167,0.4484],"axle":[0.308,0.4652],"grip":[0.6248,0.3141]},
   {"foot":[0.4157,0.9475],"tilt":0.0,"outlet":[0.795,0.4426],"axle":[0.323,0.4617],"grip":[0.6169,0.2895]},
   {"foot":[0.698,0.924],"tilt":0.0,"outlet":[0.825,0.605],"axle":[0.045,0.555],"grip":[0.629,0.3]}
  ]},
  reelB6:{path:"rpg/angles/field/reelB6.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.7084,0.804],"tilt":0.0,"outlet":[0.8167,0.4466],"axle":[0.308,0.4644],"grip":[0.6248,0.3042]},
   {"foot":[0.4147,0.9376],"tilt":0.0,"outlet":[0.8024,0.4426],"axle":[0.3185,0.4617],"grip":[0.6198,0.2895]},
   {"foot":[0.701,0.925],"tilt":0.0,"outlet":[0.835,0.605],"axle":[0.048,0.56],"grip":[0.62,0.312]}
  ]},
  reelB7:{path:"rpg/angles/field/reelB7.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.7449,0.8487],"tilt":0.0,"outlet":[0.8167,0.4518],"axle":[0.308,0.4678],"grip":[0.6248,0.3232]},
   {"foot":[0.4062,0.851],"tilt":0.0,"outlet":[0.8167,0.4518],"axle":[0.308,0.4678],"grip":[0.6248,0.3232]},
   {"foot":[0.69,0.923],"tilt":0.0,"outlet":[0.82,0.6],"axle":[0.044,0.57],"grip":[0.618,0.31]}
  ]},
  reelB8:{path:"rpg/angles/field/reelB8.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.7036,0.8172],"tilt":0.0,"outlet":[0.8167,0.4532],"axle":[0.308,0.4688],"grip":[0.6248,0.3284]},
   {"foot":[0.4155,0.851],"tilt":0.0,"outlet":[0.8167,0.4496],"axle":[0.308,0.466],"grip":[0.6248,0.3183]},
   {"foot":[0.684,0.93],"tilt":0.0,"outlet":[0.82,0.602],"axle":[0.045,0.575],"grip":[0.623,0.31]}
  ]},
  reelB9:{path:"rpg/angles/field/reelB9.webp?v=left-sideplate-1",cols:3,bareThird:true,views:[
   {"foot":[0.7156,0.8294],"tilt":0.0,"outlet":[0.8167,0.4513],"axle":[0.308,0.4671],"grip":[0.6248,0.3246]},
   {"foot":[0.4068,0.8446],"tilt":0.0,"outlet":[0.8167,0.4521],"axle":[0.308,0.468],"grip":[0.6248,0.3242]},
   {"foot":[0.694,0.923],"tilt":0.0,"outlet":[0.82,0.6],"axle":[0.045,0.565],"grip":[0.619,0.31]}
  ]},
  toyS:{path:"rpg/angles/field/toyS.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5789,0.0357],"tilt":0.0,"outlet":[0.1941,0.6722],"axle":[0.746,0.6435]},
   {"foot":[0.5686,0.0517],"tilt":-0.1229,"outlet":[0.2007,0.6722],"axle":[0.7406,0.6435]},
   {"foot":[0.587,0.0455],"tilt":-0.0964,"outlet":[0.2159,0.6722],"axle":[0.7304,0.6435]},
   {"foot":[0.6075,0.0532],"tilt":-0.0968,"outlet":[0.375,0.812],"axle":[0.781,0.735],"neutral":[0.6575,1.1629]}
  ]},
  blackKnightReel:{path:"rpg/angles/field/blackKnightReel-clean.svg?v=1",cols:4,bodyView:3,views:[
   {"foot":[0.5698,0.0356],"tilt":-0.0,"outlet":[0.2106,0.6722],"axle":[0.7326,0.6435]},
   {"foot":[0.5542,0.0431],"tilt":-0.0687,"outlet":[0.2027,0.6722],"axle":[0.7411,0.6435]},
   {"foot":[0.5404,0.0489],"tilt":-0.0979,"outlet":[0.2123,0.6722],"axle":[0.7313,0.6435]},
   {"foot":[0.5479,0.0612],"tilt":-0.1052,"outlet":[0.337,0.806],"axle":[0.78,0.718],"neutral":[0.7295,1.1422]}
  ]},
  knightReel:{path:"rpg/angles/field/knightReel.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5532,0.0479],"tilt":-0.0133,"outlet":[0.1449,0.6679],"axle":[0.7879,0.64]},
   {"foot":[0.549,0.0466],"tilt":-0.0864,"outlet":[0.1727,0.6722],"axle":[0.7634,0.6435]},
   {"foot":[0.5509,0.0378],"tilt":-0.0369,"outlet":[0.2126,0.6722],"axle":[0.733,0.6435]},
   {"foot":[0.5598,0.0388],"tilt":-0.0359,"outlet":[0.269,0.903],"axle":[0.853,0.829],"neutral":[0.7602,1.1427]}
  ]},
  reelS9:{path:"rpg/angles/field/reelS9.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5192,0.1989],"outlet":[0.1449,0.5958],"axle":[0.6248,0.63]},
   {"foot":[0.2984,0.2092],"outlet":[0.6632,0.4863],"axle":[0.308,0.6505],"flip":true},
   {"foot":[0.5737,0.0296],"tilt":-0.0,"outlet":[0.2156,0.6722],"axle":[0.7286,0.6435]},
   {"foot":[0.5925,0.0287],"tilt":-0.0,"outlet":[0.325,0.385],"axle":[0.794,0.69],"neutral":[0.6845,1.1639]}
  ]}
 };
 return {image,ready,prime,material,tackleColor,silhouette,headSocket,drawHelm,helmPortrait,lights,poses,reels};
})();
