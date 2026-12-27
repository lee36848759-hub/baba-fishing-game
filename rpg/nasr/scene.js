// The ocean is world-locked. The bow, its rigging, crew and landed catch
// share one roll and heave about the keel, independently of the horizon.
const NasrScene=(()=>{
 let sea,bow,octopus,cloth;
 function preload(){
  if(typeof NasrCombat!=='undefined')NasrCombat.preload?.();
  sea??=BabaArt.image('rpg/nasr/sea.webp');
  bow??=BabaArt.image('rpg/nasr/bow.webp');
  octopus??=BabaArt.image('rpg/nasr/zahhak.webp');
 }
 function weather(c,w,h,horizon,t){
  if(!BabaArt.ready(sea)){
   const g=c.createLinearGradient(0,0,0,h);
   for(const [stop,color] of [[0,'#2f5170'],[.38,'#ffd992'],[.39,'#398696'],[1,'#083052']])g.addColorStop(stop,color);
   c.fillStyle=g;c.fillRect(0,0,w,h);return;
  }
  const iw=sea.naturalWidth,ih=sea.naturalHeight,sky=ih*.361;
  const sw=Math.min(iw*.97,sky*w/horizon),sx=(iw-sw)*.14;
  const sh=Math.min(sky,horizon*sw/w);
  c.drawImage(sea,sx,sky-sh,sw,sh,0,0,w,horizon+1);
  // Swells travel from the horizon to the viewer. Displace each boundary
  // once so successive strips meet even on fractional density displays.
  const span=h-horizon;
  let y=horizon;
  for(let i=1;i<=34;i++){
   const f=i/34,a=t*3.6-19*f;
   const bottom=horizon+span*(f+.009*f*Math.sin(a)+.006*f*Math.sin(.71*a+2));
   const x=sx+sw*f*(.008*Math.sin(a)+.003*Math.cos(a*1.35));
   c.drawImage(sea,x,sky+(ih-sky)*(i-1)/34,sw,(ih-sky)/34,0,y,w,bottom-y+1);
   y=bottom;
  }
  c.save();c.lineCap='round';
  const size=Math.min(w,h);
  for(let i=0;i<69;i++){
   const f=(i*.75488+t*(.61+.07*(i%5)))%1;
   const x=((i*.61803+f*.28)%1.14-.07)*w;
   const d=(i*.3791)%1;
   const y=horizon+span*(.025+.60*d*d)-size*(.007+.034*d)*Math.sin(Math.PI*f);
   const l=size*(.002+.032*d)*f;
   c.strokeStyle='rgba(240,253,255,'+(.54*Math.sin(Math.PI*f)*(1-f))+')';
   c.lineWidth=.55+1.25*d;
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+.45*l,y-l*.24,x+l,y-.23*l);c.stroke();
  }
  // High gusts follow the same heading as the spray.
  for(let i=0;i<11;i++){
   const f=(i*.735+t*(.47+.07*(i%4)))%1;
   const x=w*(f*1.26-.26),y=h*(.095+(i*.271)% .41-.063*f);
   c.strokeStyle='rgba(255,252,231,'+(.19*Math.sin(f*Math.PI))+')';
   c.lineWidth=size*.002;
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.07,y+h*.003,x+w*.17,y-h*.014);c.stroke();
  }
  c.restore();
 }
 // Wrap the bow's turquoise and gold inlay around a folded pennant once.
 // The source coordinates follow the curved band on the 1672 × 941 plate.
 function pennant(){
  const tile=document.createElement('canvas');
  tile.width=400;tile.height=160;
  const c=tile.getContext('2d');
  for(let x=0;x<tile.width;x++){
   const u=x/tile.width,sx=780+242*u,d=Math.abs(sx-836);
   const top=521+.54*d-.0012*d*d,bottom=586+.16*d;
   const mid=104-56*u+11*Math.sin(11*u)-4*Math.sin(20*u);
   const half=51*(1-u**1.16);
   c.fillStyle='#572b14';c.fillRect(x,mid-half,1,2*half);
   if(half>2){
    c.fillStyle='#f5b956';c.fillRect(x,mid-half+2,1,2*half-4);
   }
   if(half>6)c.drawImage(bow,sx,top,1,bottom-top,x,mid-half+6,1,2*half-12);
  }
  const folds=c.createLinearGradient(0,90,400,136);
  for(const [u,tone] of [[0,'#250f09ac'],[.12,'#ffc07833'],[.26,'#250e0966'],
    [.44,'#ffe19d55'],[.62,'#160e14a6'],[.79,'#ffdc9266'],[1,'#54220d66']])folds.addColorStop(u,tone);
  c.globalCompositeOperation='source-atop';c.fillStyle=folds;c.fillRect(0,0,400,160);
  return tile;
 }
 function roll(c,w,h,v){
  c.translate(w*.5,h*.9+v.lift);c.rotate(v.tilt);c.translate(-w*.5,-h*.9);
 }
 function draw(c,w,h,time,{fight,reduced}){
  preload();
  const t=reduced?0:time,horizon=h*.386;
  weather(c,w,h,horizon,t);
  const railY=h*(fight?.834:.666),deckY=h*.927;
  const v={sx:0,sy:0,fit:1,iw:w,ih:h,deckY,railY,horizon,castY:h*.546,
   lift:reduced?0:h*(.008*Math.sin(t*2.4)+.003*Math.sin(t*4.7)),
   tilt:reduced?0:.017*Math.sin(t*1.81)+.006*Math.cos(t*3.7)};
  if(!BabaArt.ready(bow))return v;
  c.save();roll(c,w,h,v);
  const iw=bow.naturalWidth,ih=bow.naturalHeight;
  const bw=w*1.045,bh=Math.max(h*(fight?.56:.77),Math.min(h*.99,bw*ih/iw));
  const left=(w-bw)/2,top=railY-.566*bh;
  // Separate the upper rigging from the rail so tall screens keep both
  // the lanterns and the free edges of the wind-filled topsail in view.
  const join=top+.41*bh;
  // Allow for the full heave plus the rise of either corner at maximum roll.
  const bleed=.012*(h+w)+2;
  const rigW=Math.min(w*1.29,Math.max(bw,join*2.75));
  const rigH=Math.max(join+Math.max(h*.022,bleed),rigW*.20),rigTop=join-rigH;
  // Pin the entire hoist behind the inner port shroud at (77,348).
  // Its slope in the artwork is -0.31 px per row, before the rigging scales.
  const rx=bw/iw,ry=(rigH+.6)/(.41*ih),size=Math.min(w*.224,h*.33,rigH*.66);
  c.save();
  c.transform(1,0,-.31*rx/ry,1,left+77*rx,rigTop+348*ry);
  c.drawImage(cloth??=pennant(),0,-.26*size,size,.4*size);
  c.restore();
  c.drawImage(bow,0,0,iw,.41*ih,left,rigTop,bw,rigH+.6);
  // Extend only the foreground planks. The rail and crew stay in place.
  const floor=top+.86*bh;
  c.drawImage(bow,0,.41*ih,iw,.45*ih,left,join,bw,floor-join+.6);
  c.drawImage(bow,0,.86*ih,iw,.14*ih,left,floor,bw,Math.max(.14*bh,h+bleed-floor));
  c.restore();
  return v;
 }
 function landing(c,w,h,age,reduced){
  if(!BabaArt.ready(octopus))return;
  const width=Math.min(w*.716,h*1.18),height=width*octopus.naturalHeight/octopus.naturalWidth;
  const cx=w*.62,base=h*.947,fall=reduced?0:Math.max(0,1-age/.68);
  c.save();c.translate(cx,base);
  c.save();c.scale(width*.51,height*.115);
  const shade=c.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'rgba(45,12,11,.85)');shade.addColorStop(1,'rgba(40,15,5,0)');
  c.fillStyle=shade;c.fillRect(-1,-1.35,2,2);c.restore();
  c.translate(width*.35*fall*fall,-height*.18*Math.sin(Math.PI*fall));
  c.rotate(fall*.135);c.drawImage(octopus,-width*.5,-height,width,height);c.restore();
 }
 return {draw,preload,roll,landing};
})();
