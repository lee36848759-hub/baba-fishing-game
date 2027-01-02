// The first harbours use two different cameras. Shore coordinates are in
// the uncropped painting, while ships have a separate scale above the water.
const CoastalScene=(()=>{
 'use strict';
 const {sin,cos,min,max,PI}=Math;
 // Stagger the turns: the front fish veer first, and the trailing fish
 // follow the same curve without swimming backwards at either end.
 const shoal=[
  [0,0,1.07],[1.36,-.61,.87],[1.7,.54,1],[2.84,.09,.84],
  [3.26,-.97,.94],[3.75,.87,1.09],[4.6,-.29,.79],[5.43,.42,.9]
 ];
 function fry(c,size,heading,beat,depth,alpha){
  c.scale(size*heading,size);
  // A translucent back, forked tail and a flash on the turning flank.
  // The painted ripples and caustics stay visible through the fish.
  const tail=-.50+.095*beat*beat;
  c.fillStyle='#003754';
  c.globalAlpha=alpha*(.51+.15*depth);
  c.beginPath();c.moveTo(.51,0);
  c.bezierCurveTo(.35,-.1,.14,-.14,-.07,-.093);
  c.lineTo(-.15,-.15);c.lineTo(-.16,-.076);
  c.quadraticCurveTo(-.28,-.034,-.33,-.033);
  c.lineTo(tail,-.125+.043*beat);c.lineTo(tail+.065,.025*beat);
  c.lineTo(tail,.126+.043*beat);c.lineTo(-.32,.03);
  c.bezierCurveTo(-.14,.046,.19,.22,.51,0);c.fill();
  c.globalAlpha=alpha*(.13+.22*beat*beat);
  c.fillStyle='#aaf7ed';
  c.beginPath();c.moveTo(-.29,0);
  c.quadraticCurveTo(.14,-.075,.38,-.005);
  c.quadraticCurveTo(.17,-.031,-.29,0);c.fill();
 }
 function school(c,view,w,t,fight){
  const {iw,ih,sx,sy,fit}=view;
  const height=ih*fit;
  // Confine the shoals to the clear strip between the village reflections
  // and the two posts. Keep both paths in view on a portrait crop.
  const left=max(0,(iw*.045-sx)*fit);
  for(let row=0;row<2;row++){
   const span=min(w,(iw*(row ? .94 : .80)-sx)*fit)-left;
   if(span<=0)continue;
   const size=min(36,span*.055,height*(row ? .048 : .039));
   const speed=row ? .254 : .308;
   const clock=t*speed+(row ? 2.42 : -.62);
   for(let i=0;i<(row?8:6);i++){
    const [lag,side,scale]=shoal[i];
    const a=clock-lag*size/(span*.41)+.022*sin(2.1*t+i);
    const beat=sin(10*t+i*3.84+sin(t*.81+i));
    const turn=cos(a),facing=turn/Math.hypot(turn,.115);
    const x=left+span*(.50+.434*sin(a))+.14*size*beat;
    const depth=.5+.5*turn;
    const line=(row ? .628 : .587)+.008*turn+.004*sin(1.7*t+i*.41);
    const y=height*line-sy*fit+side*size*.40;
    c.save();
    c.translate(x,y);
    c.rotate(.09*sin(1.56*t+i*.67)+.17*sin(a));
    fry(c,size*scale*(.85+.15*depth),facing,beat,depth,fight ? .43 : 1);
    c.restore();
   }
  }
 }

 // Coordinates in the 1672 × 941 Deep painting. The cutouts and feathered
 // water/sky repair layers are pre-rendered PNGs from the existing painting.
 // iOS WebKit can expose an opaque black mask from canvas source-in
 // compositing. Avoid runtime masking; on failed/slow decode use the original
 // stationary ship rather than painting any black silhouette.
 const fleet=[
  {box:[218,312,58,55],foot:[29,50]},
  {box:[520,268,114,104],foot:[57,98]},
  {box:[940,286,92,86],foot:[47,80]}
 ];
 function layer(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas.getContext('2d');
 }
 const fleetCache=[];
 function fleetTile(i){
  if(fleetCache[i])return fleetCache[i];
  const sprite=new Image(),background=new Image();
  sprite.decoding=background.decoding='async';
  sprite.src='rpg/points/deep-fleet/boat'+(i+1)+'.png';
  background.src='rpg/points/deep-fleet/repair'+(i+1)+'.png';
  const [x,y]=fleet[i].box;
  return fleetCache[i]={sprite,background,left:x-16,top:y-16};
 }
 function tileReady(tile){
  return [tile.sprite,tile.background].every(img=>typeof BabaArt!=='undefined'
   ?BabaArt.ready(img):img.complete&&img.naturalWidth>0);
 }
 function ships(c,bg,view,w,h,t){
  const {fit,sx,horizon,skyScale,ih,iw}=view;
  if(iw!==1672||ih!==941||typeof Image==='undefined')return;
  const seam=.375*ih,seaScale=(h-horizon)/(ih-seam);
  for(let i=0;i<fleet.length;i++){
   const ship=fleet[i],[left,top,width,height]=ship.box,[cx,base]=ship.foot;
   const x=(left+cx-sx)*fit,y=horizon+(top+base-seam)*seaScale;
   if(x< -width*fit||x>w+width*fit)continue;
   // The unchanged source background already shows this boat. Never draw a
   // partly loaded repair or sprite; keep that stationary boat until both decode.
   const tile=fleetTile(i);
   if(!tileReady(tile))continue;
   const {background,sprite}=tile,bw=background.naturalWidth,bh=background.naturalHeight;
   const split=seam-tile.top,bx=(tile.left-sx)*fit;
   c.drawImage(background,0,0,bw,split,bx,horizon-split*skyScale,bw*fit,split*skyScale+1);
   c.drawImage(background,0,split,bw,bh-split,bx,horizon,bw*fit,(bh-split)*seaScale);
   const swell=1.53*t+i*2.48+.28*sin(.81*t+i);
   const roll=.042*sin(swell)+.014*cos(2.2*t+i);
   const dx=width*(.058*sin(.55*t+2*i)+.012*sin(swell));
   const dy=height*.035*sin(swell+1.21);
   // Scale the hull and the sails as one object, pivoting at the keel.
   const scaleY=((seam-top)*skyScale+(y-horizon))/base;
   c.save();c.translate(x+dx*fit,y+dy*seaScale);
   c.rotate(roll);
   c.drawImage(sprite,-cx*fit,-base*scaleY,width*fit,height*scaleY);
   c.restore();
   // The wake stays level with the sea when the hull rolls.
   c.save();c.translate(x+dx*fit,y+dy*seaScale);
   c.fillStyle='rgba(232,251,255,.68)';
   for(let j=0;j<9;j++){
    const f=j/8;
    c.beginPath();
    c.ellipse((f*.76-.47)*width*fit,(.6+sin(swell*2+j))*seaScale,
      width*fit*(.04+.038*sin(j+1)**2),max(.46,seaScale*.9),0,0,2*PI);
    c.fill();
   }
   c.restore();
  }
 }
 function softenEdges(c,w,h){
  c.globalCompositeOperation='destination-in';
  for(const edge of [c.createLinearGradient(0,0,w,0),c.createLinearGradient(0,0,0,h)]){
   edge.addColorStop(0,'#0000');edge.addColorStop(.10,'#000');
   edge.addColorStop(.90,'#000');edge.addColorStop(1,'#0000');
   c.fillStyle=edge;c.fillRect(0,0,w,h);
  }
 }
 // The sky and water stay level. The deck, feet, gear and pets share one
 // rigid transform. Limit heel by the available overscan on wide screens.
 function deck(c,w,h,t,fight){
  const swell=1.42*t+.26*sin(.7*t),strength=fight ? .37 : 1;
  const angle=min(.014,.011*h/w,.019*w/h)*strength*(.76*sin(swell)+.24*sin(.83*t));
  const rise=h*.0056*strength*cos(swell+.38);
  c.translate(w*.5,h*.88+rise);c.rotate(angle);
  c.scale(fight?1:1.018,1.015);c.translate(-w*.5,-h*.88);
 }

 // Both village paintings use the same 1672 × 941 layout. Build a small
 // stationary tower behind the rotor, leaving the village itself untouched.
 let tower,towerSource,blade;
 function millTower(bg){
  const tile=document.createElement('canvas');
  tile.width=156;tile.height=148;
  const c=tile.getContext('2d');
  c.drawImage(bg,890,45,156,148,0,0,156,148);
  // Sample clear sky and treetops along the same skyline. Feather only
  // the borders so no sliver of a stationary sail can show as it turns.
  function scenery(x,y,w,h,sourceX,sourceWidth){
   const layer=document.createElement('canvas');
   layer.width=w;layer.height=h;
   const p=layer.getContext('2d');
   p.drawImage(bg,sourceX,45+y,sourceWidth,h,0,0,w,h);
   softenEdges(p,w,h);
   c.drawImage(layer,x,y);
  }
  scenery(11,14,144,82,901,15);
  scenery(7,75,86,73,861,50);
  scenery(101,97,47,46,1024,19);
  c.drawImage(bg,959,174,24,19,69,129,24,19);
  // Recessed windows and sunlit plaster behind the sails.
  const wall=c.createLinearGradient(63,120,127,120);
  for(const [stop,tint] of [[0,'#ffe9b9'],[.30,'#fff4d7'],[.57,'#edc9a3'],[.66,'#ae8e7a'],[.73,'#696276'],[1,'#6a7f99']])wall.addColorStop(stop,tint);
  c.beginPath();c.moveTo(71,90);c.lineTo(124,91);c.lineTo(128,146);
  c.lineTo(89,146);c.lineTo(87,136);c.quadraticCurveTo(77,127,71,137);
  c.lineTo(70,146);c.lineTo(62,146);c.closePath();
  c.fillStyle=wall;c.fill();
  c.strokeStyle='#623d393d';c.lineWidth=1.2;c.stroke();
  for(let i=0;i<72;i++){
   c.fillStyle=i%2?'#ffe6bd30':'#9363502b';
   c.fillRect(71+i*19%52,98+i*13%34,1+i%4,1.1);
  }
  for(const [x,y,r] of [[80,106,2.65],[78,121,1.55],[114,107,1.9],[115,128,1.6]]){
   c.fillStyle=x>100?'#324055':'#8d6b54';
   c.beginPath();c.ellipse(x,y,r,r*1.85,0,0,2*PI);c.fill();
  }
  const roof=c.createLinearGradient(68,79,128,79);
  roof.addColorStop(0,'#a9472c');roof.addColorStop(.33,'#ffad63');
  roof.addColorStop(.56,'#cd5531');roof.addColorStop(.71,'#76403b');roof.addColorStop(1,'#382b40');
  c.fillStyle=roof;c.strokeStyle='#63312c';c.lineWidth=1.6;
  c.beginPath();c.moveTo(61,95);c.quadraticCurveTo(80,78,97,64);
  c.lineTo(129,96);c.quadraticCurveTo(96,88,61,95);c.fill();c.stroke();
  for(let i=0;i<4;i++){
   const half=6+i*6,y=71+i*6;
   c.strokeStyle='#6e322575';c.lineWidth=.95;c.beginPath();c.moveTo(97-half,y);
   c.quadraticCurveTo(97,y-3,97+half,y);c.stroke();
  }
  c.strokeStyle='#542c2e4d';
  for(let i=-4;i<=4;i++){
   c.beginPath();c.moveTo(97+1.5*i,71);c.lineTo(97+6.6*i,91+.24*i*i);c.stroke();
  }
  c.fillStyle='#3f272957';c.beginPath();c.moveTo(68,95);c.lineTo(125,94);
  c.lineTo(125,100);c.quadraticCurveTo(93,94,68,101);c.fill();
  return tile;
 }
 function sail(){
  const tile=document.createElement('canvas');
  tile.width=156;tile.height=46;
  const c=tile.getContext('2d');c.scale(2,2);c.translate(0,11);
  const linen=c.createLinearGradient(0,-9,0,10);
  linen.addColorStop(0,'#f2deb9');linen.addColorStop(.44,'#fffdf2');
  linen.addColorStop(.84,'#fff4dd');linen.addColorStop(1,'#d8bba0');
  c.fillStyle=linen;c.strokeStyle='#795138';c.lineWidth=1.45;
  c.beginPath();c.moveTo(17,-6.6);c.lineTo(73,-9.5);
  c.lineTo(73,9.5);c.lineTo(17,6.6);c.closePath();c.fill();c.stroke();
  c.strokeStyle='#a67f63';c.lineWidth=.95;c.beginPath();
  for(let i=1;i<6;i++){
   const x=17+i*9.33,y=6.6+i*.48;
   c.moveTo(x,-y);c.lineTo(x,y);
  }
  c.stroke();c.fillStyle='#6c442d';c.fillRect(0,-1.75,18,3.5);
  c.fillStyle='#bc9264';c.fillRect(0,-1.25,17,1.2);
  c.fillStyle='#926648';c.fillRect(17,-.68,56,1.36);
  return tile;
 }
 function mill(c,bg,view,t){
  const {sx,sy,fit,skyScale}=view;
  if(!tower||towerSource!==bg.src){
   tower=millTower(bg);towerSource=bg.src;
  }
  blade??=sail();
  c.save();c.scale(fit,skyScale);c.translate(890-sx,45-sy);
  c.drawImage(tower,0,0);
  const theta=PI/4+.55*t+.14*sin(.76*t)+.058*sin(1.46*t);
  c.translate(78.5,84);
  // Project the wheel onto the slightly oblique face of the mill.
  c.scale(.94,1);c.rotate(theta);
  for(let i=0;i<4;i++){
   c.drawImage(blade,0,-11,78,23);c.rotate(PI/2);
  }
  c.fillStyle='#53342a';c.beginPath();c.arc(0,0,4.8,0,2*PI);c.fill();
  c.fillStyle='#ce945b';c.beginPath();c.arc(0,0,2.1,0,2*PI);c.fill();
  c.restore();
 }
 function village(c,bg,w,h,t,fight,reduced){
  // On tall phones the status panel would obscure the hub. Extend the
  // clear sky above the clouds instead of stretching the moving sails.
  const pad=min(h*.14,max(0,(h-w*1.13)*.35));
  c.save();c.translate(0,pad);
  const view=SailingShip.water(c,bg,'windmill',w,h-pad,t,fight);
  if(!reduced)mill(c,bg,view,t);
  if(pad){
   c.translate(0,-pad);
   const fade=44*view.skyScale;
   const sky=c.createLinearGradient(0,0,0,pad+fade);
   sky.addColorStop(0,'#07459e');sky.addColorStop(pad/(pad+fade),'#176ac6');
   sky.addColorStop(1,'#1d72cc00');
   c.fillStyle=sky;c.fillRect(0,0,w,pad+fade);
   view.sy-=pad/view.skyScale;
   view.horizon+=pad;view.castY+=pad;
  }
  c.restore();
  return view;
 }
 return {school,ships,deck,village};
})();
