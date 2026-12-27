// All masonry, rod tips and water contacts use the painting's 1254px grid.
// The ship and its passengers stay in screen space as in the other sea areas.
const CanalScene=(()=>{
 'use strict';
 const {sin,cos,min,max,PI}=Math;
 const iw=1254,ih=1254,cut=737,clamp=n=>max(0,min(1,n));
 let quay,gate,sky,openedAt=null,wasOpen;
 function preload(){
  quay??=BabaArt.image('rpg/canal/canal.webp');
  gate??=BabaArt.image('rpg/canal/gate.webp');
  sky??=BabaArt.image('rpg/kuwa/sky.webp');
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
 // Expose more sky above the castle on a tall display. Keep the two towers,
 // the knights and the grille on the same grid instead of stretching them.
 let silhouette;
 function skyline(c,top,extended){
  // The middle of the Kuwa sky is empty of the island, trees and slingshot.
  const high=min(-1,top-2),span=194-high;
  const blue=c.createLinearGradient(0,high,0,194);
  blue.addColorStop(0,'#0872d0');blue.addColorStop(1,'#92d5ff');
  c.fillStyle=blue;c.fillRect(0,high,iw,span);
  if(BabaArt.ready(sky)){
   const rows=min(555,span*sky.naturalWidth/iw);
   // In the extra headroom, crop the sky rather than elongating the clouds.
   const cols=extended?min(sky.naturalWidth,iw*rows/span):sky.naturalWidth;
   c.drawImage(sky,0,885-rows,cols,rows,0,high,iw,span);
  }
  // Clip in source pixels so the ramparts and all three flags move
  // together with the gate. Build the path only on the first frame.
  silhouette??=new Path2D(`
   M0 0 H103 L108 3 136 16 151 9 151 0 H192 L192 18 222 49 222 64 241 58 259 80 260 102 285 122
   L280 78 271 69 271 34 286 23 289 36 298 33 297 16 316 11 317 29 324 27 324 9 350 6
   L351 26 361 27 362 11 384 16 384 32 393 34 394 22 408 31 408 40 414 45 408 74 401 85
   L400 144 405 141 406 133 416 130 416 140 422 139 422 129 436 127 437 138 446 138
   L447 127 460 130 460 142 467 143 468 134 476 140 476 151 481 153 481 190 497 190
   L498 167 502 166 501 89 500 86 504 77 507 87 506 93
   Q535 94 551 105 L574 117 586 136 571 128 583 148 605 161 580 151 565 133 551 131
   Q530 124 506 132 L506 166 534 167 537 171 537 191 554 191 555 165 593 166 595 190
   L616 190 617 166 654 167 655 182 676 185 676 166 713 168 714 191 735 191 735 167
   L774 169 774 191 794 191 795 168 834 169 834 191 852 191 854 167 877 167 876 94
   L874 90 879 79 882 91 881 98 Q909 99 931 115 L952 131 926 126 903 132 881 132
   L881 167 893 168 895 191 911 191 911 168 948 168 952 186 952 123 944 110 944 79
   L953 74 953 70 965 65 965 77 973 75 974 59 993 56 993 73 1007 72 1007 34 1010 23
   L1013 32 Q1038 34 1060 60 L1013 49 1013 56 1028 56 1028 74 1036 75 1036 62
   L1055 69 1055 86 1063 87 1063 74 1072 78 1072 51 1095 27 1114 29 1114 20 1133 0
   H1254 V740 H0 Z`);
  c.clip(silhouette);
 }
 function draw(c,w,h,time,options={}){
  const {phase='menu',fight=phase==='fight',reduced=false,unlocked=false,menuHeight=h}=options;
  const t=reduced?0:time;
  // The shoreline, bow and planks retain the menu camera's dimensions.
  // More vertical space reveals sky above the castle, never extra water.
  const frame=phase==='menu'||fight?h:min(h,menuHeight);
  const aspect=w/frame,edge=max(5,min(64,130*(.95-aspect)));
  const sw=iw-2*edge,sx=edge+3.5*sin(t*.32);
  const wide=clamp((aspect-1.25)/.65);
  const fit=w/sw,skyScale=min(fit,frame*(fight?.00113:.00156));
  const horizon=h-frame+frame*(fight?.335:.397-.042*wide);
  const sy=569-horizon/skyScale,seam=horizon+(cut-569)*skyScale;
  const view={sx,sy,iw,ih,fit,skyScale,horizon,castX:w*(frame<h?.70:.558),castY:h-frame+frame*.59};
  c.save();
  if(BabaArt.ready(preload())){
   c.save();c.scale(fit,skyScale);c.translate(-sx,-sy);
   if(sy<190)skyline(c,sy,frame<h);
   c.drawImage(quay,0,0,iw,cut+3,0,0,iw,cut+3);
   passage(c,t,unlocked,reduced);
   light(c,t);
   c.restore();
   // On tall tablets let the caustics reach the bow before the bottom
   // of the screen. Only the water concealed by the deck stretches.
   const depth=h-seam;
   const sea=min(depth,max(depth-(fight?.03:.14)*frame,fit*(ih-cut)*1.35));
   c.drawImage(quay,sx,cut,sw,ih-cut,0,seam,w,sea);
   if(sea<depth)c.drawImage(quay,sx,ih-2,sw,2,0,seam+sea-1,w,depth-sea+1);
   if(!reduced)current(c,w,h,seam,(382-sx)*fit,(1021-sx)*fit,(720-sy)*skyScale,t);
  }else{
   const wash=c.createLinearGradient(0,0,0,h);
   wash.addColorStop(0,'#318acd');wash.addColorStop(.4,'#d7efff');
   wash.addColorStop(.41,'#2eaccb');wash.addColorStop(1,'#075f7a');
   c.fillStyle=wash;c.fillRect(0,0,w,h);
  }
  const deck=SailingShip.bow(c,w,h,'knightCanal',fight,frame);
  view.bow=deck;
  view.deckY=deck.ground;
  if(phase==='menu'){
   // Zod only shares the deck at the menu. The tap target uses his paint box.
   const feet=deck.ground-h*.012,size=min(w*.50,h*.51);
   view.stanceX=w*.30;view.anglerHeight=min(w*.535,h*.492);
   view.zod={x:w*.76,feet,top:feet-size,size};
  }else{
   view.anglerHeight=min(w*.645,h*(.54-.075*clamp((w/h-1.25)/.65)));
  }
  c.restore();
  return view;
 }
 return {preload,ready,draw};
})();
