// All masonry, rod tips and water contacts use the painting's 1254px grid.
// The ship and its passengers stay in screen space as in the other sea areas.
const CanalScene=(()=>{
 'use strict';
 const {sin,cos,min,max,PI}=Math;
 const iw=1254,ih=1254,cut=737,clamp=n=>max(0,min(1,n));
 let quay,gate,openedAt=null,wasOpen;
 function preload(){
  quay??=BabaArt.image('rpg/canal/canal.webp');
  gate??=BabaArt.image('rpg/canal/gate.webp');
  return quay;
 }
 const ready=()=>BabaArt.ready(preload())&&BabaArt.ready(gate);

 // Clip against the inside edge of the stone arch. The ironwork rises
 // behind the keystone, leaving the distant strait visible through the bars.
 function arch(c){
  c.beginPath();
  c.moveTo(475,581);c.lineTo(475,461);
  c.bezierCurveTo(476,368,549,293,649,293);
  c.bezierCurveTo(744,293,821,367,821,460);
  c.lineTo(821,581);c.lineTo(817,582);c.lineTo(817,600);
  c.lineTo(482,600);c.lineTo(482,582);
  c.closePath();c.clip();
 }
 function passage(c,t,open,still){
  if(open&&wasOpen===false)openedAt=t;
  if(!open||still||(openedAt!=null&&t<openedAt))openedAt=null;
  wasOpen=open;
  const p=!open?0:openedAt==null?1:clamp((t-openedAt)/1.8);
  const lift=325*p*p*(3-2*p);
  c.save();arch(c);
  // A second, slower plane behind the arch for the distant headlands.
  if(!still)c.drawImage(quay,481+sin(.32*t)*3,300,334,276,475,293,346,284);
  if(p<1){
   if(BabaArt.ready(gate))c.drawImage(gate,465,240-lift,366,366);
   else{
    // Keep the crossing visibly closed while the cutout is decoding.
    c.fillStyle='#393641';
    for(let x=488;x<820;x+=46)c.fillRect(x-8,240-lift,16,355);
    for(let y=330;y<550;y+=53)c.fillRect(475,y-lift,346,10);
   }
   const shade=c.createLinearGradient(0,293,0,595);
   shade.addColorStop(0,'#1428439e');shade.addColorStop(.37,'#1724390a');
   shade.addColorStop(.9,'#17243900');shade.addColorStop(1,'#00395e62');
   c.globalAlpha=1-p;c.fillStyle=shade;c.fillRect(475,293,346,307);
  }
  c.restore();
  if(p===1)return;
  // Broken reflections in the fast current under the grille.
  c.save();
  c.fillStyle='#042c52';
  for(let j=0;j<8;j++){
   const x=488+j*46,phase=j*4.3;
   for(let row=0;row<12;row++){
    const d=row/12,wave=sin(t*2+phase+row*1.6);
    c.globalAlpha=(1-d)*.52*(1-p);
    c.fillRect(x-9+wave*(2+10*d),596+row*(3+d*3)+sin(phase+row),18+wave*6,3+d);
   }
  }
  c.restore();
 }

 function light(c,t){
  c.save();
  c.globalCompositeOperation='lighter';
  for(const [x,y] of [[246,194],[1058,309]]){
   const glow=c.createRadialGradient(x,y,2,x,y,54);
   glow.addColorStop(0,'#ffd957');glow.addColorStop(.32,'#ffac396b');glow.addColorStop(1,'#ed621100');
   c.globalAlpha=.52+.09*sin(t*3+x)+.06*sin(t*5.3+x);
   c.fillStyle=glow;c.fillRect(x-54,y-54,108,108);
  }
  c.restore();
 }
 function current(c,w,h,seam,tipL,tipR,line,t){
  c.save();
  // Circular wakes expand from the two painted fishing lines.
  c.strokeStyle='#e5ffff';c.lineWidth=max(.7,w/960);
  const unit=min(w,h);
  for(const x of [tipL,tipR]){
   for(let i=0;i<3;i++){
    const age=(t*.44+i/3+(x===tipL?0:.21))%1;
    const radius=w*(.008+.055*age);
    c.globalAlpha=.79*(1-age);
    c.beginPath();c.ellipse(x,line,radius,radius*.145,0,.23,PI*1.83);
    c.stroke();
   }
  }
  // A slow swell with short crests that grow towards the boat.
  for(let i=0;i<18;i++){
   const phase=i*2.39996,age=(i*.618034+t*.095)%1;
   const x=w*((i*.754878+.5)%1+.021*sin(phase+t));
   const y=seam+(h-seam)*age*(.36+.64*age);
   const length=unit*(.025+.053*age),rise=unit*(.002+.004*age);
   c.globalAlpha=.26*sin(age*PI);
   c.beginPath();c.moveTo(x-length,y);
   c.quadraticCurveTo(x,y-rise*1.8,x+length,y+rise*.68*cos(phase));
   c.quadraticCurveTo(x,y+rise,x-length,y);
   c.fillStyle='#00496d';c.fill();
   c.beginPath();c.moveTo(x-length,y);
   c.quadraticCurveTo(x-length*.7,y-rise,x+length*.34,y-rise*.73);
   c.strokeStyle='#effffc';c.stroke();
  }
  // Short broken facets travelling towards the bow. They do not sample
  // or distort the stone edges, figures or rods in the painted layer.
  c.globalCompositeOperation='lighter';
  for(let i=0;i<72;i++){
   const v=(.07+i*.618034)%1,phase=i*2.39996;
   const y=seam+(h-seam)*v*.88;
   const a=max(0,cos(t*(1.45+.89*v)+phase))**6;
   if(a<.035)continue;
   const x=w*((.31+i*.754878)%1+.013*sin(phase+t*1.28));
   const length=unit*(.01+.018*v)*(.52+.48*a);
   c.globalAlpha=a*.68;c.fillStyle=i%4?'#92e6fa':'#ffcc83';
   c.beginPath();c.ellipse(x,y+unit*.004*sin(t*1.78+phase),length,max(.45,unit*.0013),sin(phase)*.044,0,2*PI);
   c.fill();
  }
  c.restore();
 }
 function draw(c,w,h,time,options={}){
  const {phase='menu',fight=phase==='fight',reduced=false,unlocked=false}=options;
  const t=reduced?0:time;
  const aspect=w/h,edge=max(5,min(84,158*(.95-aspect)));
  const sw=iw-2*edge,sx=edge+3.5*sin(t*.32);
  // Keep the two side quays in frame even on a narrow tablet. On wide
  // screens crop the upper sky first, never the arch or the knights.
  const seam=h*min(fight?.485:.542,max(.325,cut*w/(sw*h)));
  const sy=min(177,max(0,cut-seam*sw/w*1.12));
  const fit=w/sw,skyScale=seam/(cut-sy);
  const view={sx,sy,iw,ih,fit,skyScale,horizon:(569-sy)*skyScale,castX:w*.517,castY:h*.664};
  c.save();
  if(BabaArt.ready(preload())){
   c.save();c.scale(fit,skyScale);c.translate(-sx,-sy);
   c.drawImage(quay,0,0,iw,cut+3,0,0,iw,cut+3);
   passage(c,t,unlocked,reduced);
   light(c,t);
   c.restore();
   // On tall tablets let the caustics reach the bow before the bottom
   // of the screen. Only the water concealed by the deck stretches.
   const depth=h-seam;
   const sea=min(depth,max((fight?.94:.80)*h-seam,fit*(ih-cut)*1.35));
   c.drawImage(quay,sx,cut,sw,ih-cut,0,seam,w,sea);
   if(sea<depth)c.drawImage(quay,sx,ih-2,sw,2,0,seam+sea-1,w,depth-sea+1);
   if(!reduced)current(c,w,h,seam,(382-sx)*fit,(1021-sx)*fit,(720-sy)*skyScale,t);
  }else{
   const wash=c.createLinearGradient(0,0,0,h);
   wash.addColorStop(0,'#318acd');wash.addColorStop(.4,'#d7efff');
   wash.addColorStop(.41,'#2eaccb');wash.addColorStop(1,'#075f7a');
   c.fillStyle=wash;c.fillRect(0,0,w,h);
  }
  view.deckY=SailingShip.bow(c,w,h,'knightCanal',fight).ground;
  const feet=view.deckY-h*.009,size=min(w*.48,h*.50);
  view.stanceX=w*.30;view.anglerHeight=min(w*.405,h*.424);
  view.zod={x:w*.76,feet,top:feet-size,size};
  c.restore();
  return view;
 }
 return {preload,ready,draw};
})();
