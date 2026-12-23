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

 // Coordinates in the 1672 × 941 Deep painting. Only opaque parts of
 // the ship can move. Leave open water and sky between the sails.
 const fleet=[
  {box:[218,312,58,55],foot:[29,50],sample:128,
   cut:'M8 40L30 44V37L16 40Q23 29 19 17L28 19V15H29V5H30V7Q37 10 41 9L35 11L30 10V14L32 16L31 19L39 18L39 20Q47 30 44 39L36 38V42L50 39L45 42L42 49Q31 51 16 50Z M31 20L35 22L35 20Z M32 38V43L35 42V38Z',
   lines:'M42 31L49 40M16 39L12 41'},
  {box:[520,268,114,104],foot:[57,98],sample:690,
   cut:'M1 71L9 73L18 75L35 78L43 80V85L59 85L63 80L85 78L98 75L106 71L107 73L91 82L85 96Q56 99 21 97L11 76Z '+
    'M36 6H38V8Q46 9 52 12L60 10L69 9Q60 13 52 15L38 12V17L41 19L40 25L50 26L49 29Q53 37 50 46Q38 40 20 46Q28 34 22 24L32 24L35 17Z '+
    'M68 5H69V17L75 20L81 19L88 21L81 20L76 23L70 21V26L82 27L80 30Q85 38 82 47Q70 41 55 46Q61 36 57 25L66 26V18H68Z '+
    'M16 45L54 49Q58 62 53 75Q37 68 18 74Q26 59 16 45Z M52 47L86 50Q91 64 85 76Q69 69 46 80Q59 69 52 47Z '+
    'M35 40H39V80H35Z M66 41H70V81H66Z',
   lines:'M20 23L50 26M55 24L82 28M79 29L105 72M83 51L103 73M67 19L50 38M65 43L82 78M38 70L51 78L70 73M20 72L10 75M27 72V77M33 70V78M52 76L49 85M56 75L61 85M68 72L62 80M84 75L86 80'},
  {box:[940,286,92,86],foot:[47,80],sample:780,
   cut:'M6 57L23 64L40 66V70L59 70L62 65L85 63L85 65L79 67L74 79Q49 82 26 79L19 65Z '+
    'M21 32L38 40Q42 52 38 62Q31 58 21 61Q28 47 21 32Z M38 22Q48 33 39 65Q53 57 65 62Q69 43 62 33Z '+
    'M60 9H61V11L69 14L75 15L81 14L74 17L61 14V19L65 21L68 25L63 24L62 33L58 31L58 21L60 19Z '+
    'M64 23Q74 43 66 61Q73 58 81 61Q87 40 75 30Z M38 22H40V67H38Z M55 59H59V71H55Z',
   lines:'M21 32L40 23L62 32M58 22L40 41M61 20L75 30M7 58L24 41M27 60L18 65M43 63V66M51 60L47 68M64 61V66M79 60V65'}
 ];
 function layer(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas.getContext('2d');
 }
 // Fill behind each ship with adjacent scenery at the same elevation.
 // Feather the stationary repair around the silhouette, never around
 // the moving image. This also clears the original rigging and wake.
 function separate(bg,{box,cut,lines,sample}){
  const [x,y,w,h]=box,pad=16,pw=w+2*pad,ph=h+2*pad;
  const backdrop=layer(pw,ph),boat=layer(w,h);
  const shape=new Path2D(cut),ropes=new Path2D(lines);
  backdrop.translate(pad,pad);
  backdrop.lineJoin=backdrop.lineCap='round';
  for(const width of [28,22,16,10]){
   backdrop.globalAlpha=width===10?1:.28;
   backdrop.lineWidth=width;
   backdrop.stroke(shape);backdrop.stroke(ropes);
  }
  backdrop.fill(shape);
  backdrop.globalCompositeOperation='source-in';
  backdrop.drawImage(bg,sample,y-pad,pw,ph,-pad,-pad,pw,ph);
  boat.fill(shape);
  boat.globalCompositeOperation='source-in';
  boat.drawImage(bg,x,y,w,h,0,0,w,h);
  boat.globalCompositeOperation='source-over';
  boat.lineWidth=.8;boat.strokeStyle='rgba(93,66,47,.69)';boat.stroke(ropes);
  return {background:backdrop.canvas,sprite:boat.canvas,left:x-pad,top:y-pad};
 }
 let fleetSource;
 const fleetCache=[];
 function ships(c,bg,view,w,h,t){
  const {fit,sx,horizon,skyScale,ih,iw}=view;
  if(iw!==1672||ih!==941||typeof Path2D==='undefined')return;
  if(fleetSource!==bg){fleetSource=bg;fleetCache.length=0}
  const seam=.375*ih,seaScale=(h-horizon)/(ih-seam);
  for(let i=0;i<fleet.length;i++){
   const ship=fleet[i],[left,top,width,height]=ship.box,[cx,base]=ship.foot;
   const x=(left+cx-sx)*fit,y=horizon+(top+base-seam)*seaScale;
   if(x< -width*fit||x>w+width*fit)continue;
   const tile=fleetCache[i]??=separate(bg,ship);
   const {background,sprite}=tile,bw=background.width,bh=background.height;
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
