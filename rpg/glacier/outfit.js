'use strict';
// Both winter suits are fitted to the existing figure and its four
// casting cells. The face, hands, rod socket and deck coordinates never scale
// with an item. The front and rear panels share one transparent texture.
function winterOutfit(santa=false){
 // Separate image and paint caches let the player swap presets while
 // textures decode. Santa's hat and boots are cosmetic parts of the suit.
 const textures=santa?{
  snowHat:['rpg/santa/caps.webp',840,343],snowShirt:['rpg/apparel/santaShirt.webp',360,360],
  snowPants:['rpg/apparel/santaPants.webp',360,360],snowBoots:['rpg/santa/boots.webp',360,360],
  parka:['rpg/santa/coat.webp',840,420]
 }:null;
 const layers={},painters=new Map();
 let loading,complete=false,retryAt=0;
 function ready(){
  if(loading||Date.now()<retryAt)return loading;
  const names=['snowHat','snowShirt','snowPants','snowBoots','parka'];
  loading=Promise.all(names.map(async name=>{
   if(layers[name])return;
   const img=new Image();
   const [src,w,h]=textures?.[name]??[GlacierTailor.icon(name),name==='parka'?840:360,name==='parka'?420:360];
   img.src=src;
   await img.decode();
   if(img.naturalWidth!==w||img.naturalHeight!==h)
    throw Error('Unexpected winter garment size');
   layers[name]=img;
  })).then(()=>{complete=true;return true},()=>{
   // Keep the undamaged original while offline and retry transient errors.
   loading=null;retryAt=Date.now()+5000;return false;
  });
  return loading;
 }
 // Shoulder, belt and hem (centre x, y, visible width) in the original
 // pose coordinates. Only the garment follows the curve of the spine.
 const coatFits={
  luffy:[
   [115,119,132,115,216,86,114,306,154],
   [100,99,108,117,168,82,124,252,155],
   [72,87,81,77,140,58,77,202,110],
   [72,97,81,75,149,60,80,208,110],
   [65,86,80,69,140,57,71,202,110],
   [59,92,78,65,139,57,68,199,106]
  ],
  nami:[
   [98,121,114,98,204,67,98,294,136],
   [96,104,97,108,178,65,110,268,137],
   [69,91,78,70,142,50,68,205,99],
   [72,96,77,66,154,52,72,213,102],
   [66,86,78,67,140,52,68,202,101],
   [62,92,77,61,142,50,63,200,102]
  ],
  robin:[
   [90,94,116,91,185,67,89,279,136],
   [97,86,99,112,171,68,107,262,133],
   [67,84,78,69,140,52,68,205,99],
   [64,86,77,65,147,51,70,209,102],
   [65,78,79,65,137,50,66,199,100],
   [56,82,73,53,135,49,56,196,98]
  ],
  zoro:[
   [121,105,153,121,220,103,121,315,167],
   [127,87,127,154,187,96,157,283,185],
   [86,76,96,87,145,74,86,212,124],
   [80,84,95,81,155,75,84,219,129],
   [76,72,92,80,144,75,82,208,126],
   [103,84,92,87,142,71,84,205,122]
  ],
  sanji:[
   [101,111,142,101,213,91,101,308,154],
   [51,92,95,66,173,68,68,254,131],
   [63,77,87,64,146,60,64,209,108],
   [59,82,86,61,151,60,69,211,110],
   [56,76,85,64,145,60,65,206,109],
   [53,81,80,58,142,60,62,202,108]
  ],
  usopp:[
   [117,115,132,117,204,88,117,300,151],
   [155,99,109,155,181,91,159,274,180],
   [86,102,82,86,160,65,85,219,118],
   [80,111,83,81,166,66,88,223,121],
   [79,100,84,86,153,65,87,215,117],
   [87,109,80,92,155,65,94,214,114]
  ],
  chopper:[
   [117,173,78,117,214,66,118,247,94],
   [96,142,70,95,190,62,100,227,88],
   [118,191,86,119,239,75,119,282,109],
   [119,192,86,124,239,75,129,285,113],
   [134,179,85,134,227,75,136,274,109],
   [111,186,85,109,227,74,110,271,105]
  ]
 };
 function winterTorso(ctx,hero,i){
  const [sx,sy,sw,bx,by,bw,hx,hy,hw]=coatFits[hero][i];
  const ax=i?616:221;
  const fur=sw*(hero==='chopper'?.34:.38);
  const rows=[
   [0,sx-(i?sw*.036:0),sy-fur,sw/215],
   [105,sx-(i?sw*.058:0),sy,sw/(i?240:215)],
   [162,sx+(bx-sx)*.54,sy+(by-sy)*.54,(sw*.42+bw*.45)/158],
   [200,bx,by-bw*.10,bw/127],
   [229,bx,by+bw*.10,bw/127],
   [345,bx+(hx-bx)*.82,by+(hy-by)*.68,hw/296],
   [420,hx,hy,hw/292]
  ];
  const scale=ctx.getTransform().d;
  // Sample a single device row at a time, with no gaps between rows.
  for(let k=1;k<rows.length;k++){
   const [a,x,y,s]=rows[k-1];
   const [b,X,Y,S]=rows[k],end=Math.round(Y*scale),start=Math.round(y*scale);
   const step=(b-a)/(end-start);
   for(let j=start;j<end;j++){
    const t=(j-start)/(end-start),w=304*(s+(S-s)*t);
    ctx.drawImage(layers.parka,ax-152,a+(j-start)*step,304,step,x+(X-x)*t-w/2,j/scale,w,1/scale);
   }
  }
 }
 // Paired hip positions under the coat and the height of the waistband.
 // Each lower limb keeps its own knee, ankle and shoe contact point.
 const legHips={
  luffy:[[86,144,239],[88,148,186],[57,98,154],[55,94,164],[51,88,152],[47,86,152]],
  sanji:[[73,128,240],[45,88,196],[47,80,165],[47,84,168],[44,80,164],[41,79,160]],
  zoro:[[90,152,229],[119,191,213],[64,107,161],[60,102,174],[57,104,165],[61,107,158]],
  usopp:[[88,146,226],[121,190,201],[63,108,176],[57,106,183],[62,109,169],[73,112,172]],
  chopper:[[99,137,219],[78,116,200],[97,142,247],[98,149,250],[110,151,236],[96,132,236]],
  nami:[[74,124,219],[83,136,196],[51,86,160],[47,85,173],[49,84,157],[45,79,159]],
  robin:[[65,113,202],[86,134,191],[51,86,160],[47,82,165],[46,83,155],[42,76,154]]
 };
 // The two long gowns have their own stances. Mark the joints beneath
 // the fabric using the visible calves, feet and direction of each heel.
 const legDress={
  nami:[
   [[51,349,32,453,29,26,435,52,512,'toe'],[147,349,160,453,29,168,435,55,512,'toe']],
   [[56,335,31,430,28,27,413,52,484,'rear'],[157,335,178,430,28,187,413,67,484,'turned']],
   [[43,242,25,315,21,24,306,31,353,'rear'],[92,242,107,315,21,108,306,33,353,'rear']],
   [[59,247,27,314,21,26,305,33,353,'rear'],[113,247,95,314,21,100,305,48,353,'turned']],
   [[41,242,27,315,21,26,306,31,353,'rear'],[96,241,113,315,21,114,306,34,353,'rear']],
   [[44,240,39,312,21,36,303,32,353,'rear'],[85,240,112,309,21,113,300,34,348,'sole']]
  ],
  robin:[
   [[50,331,35,431,28,26,417,52,487,'toe'],[125,331,130,431,28,139,417,52,487,'toe']],
   [[65,313,29,428,28,26,416,50,479,'rear'],[126,312,136,425,28,148,413,62,476,'turned']],
   [[46,242,43,317,21,41,306,32,353,'rear'],[89,242,95,317,21,98,306,34,353,'rear']],
   [[55,244,35,315,21,33,305,33,350,'rear'],[104,244,88,317,21,91,306,41,353,'turned']],
   [[41,242,37,316,21,35,305,31,353,'rear'],[89,240,94,312,21,96,302,34,352,'rear']],
   [[38,242,33,316,21,31,305,31,352,'rear'],[75,237,85,307,21,89,297,33,353,'sole']]
  ]
 };
 function legPair(hero,i){return legDress[hero]?.[i]||SoulOutfit.legMarks(hero,i)}
 const legContacts={};
 function winterFeet(p){
  if(!p.original&&!p.front)return p.feet;
  const i=p.front?0:1,key=p.hero+i;
  const [w,h]=GlacierTailor.patterns[p.front?'front':'back'][p.hero];
  return legContacts[key]??=legPair(p.hero,i).filter(leg=>leg[9]!=='crossed').map(leg=>[leg[5]/w,leg[8]/h]);
 }
 // Fit the left embroidered panel to each thigh, reversing its grain
 // for the right side. Keep the fold at the knee through every cast.
 const legPanel=santa?[[54,97,178],[85,89,178],[125,81,177],[166,69,174],[194,67,168],[214,68,158],[235,60,165],[245,62,166],[263,68,162],[279,73,158]]:[[54,108,178],[85,93,178],[125,85,178],[166,79,177],[194,74,172],[214,75,164],[235,67,171],[245,68,171],[263,76,161],[279,80,158]];
 function legTrouser(ctx,hip,waist,knee,bend,cuff,top,d,mirror){
  const end=top+d*.69;
  const points=[[waist,hip,.62],[waist+(bend-waist)*.39,hip+(knee-hip)*.39,1.55],
   [waist+(bend-waist)*.56,hip+(knee-hip)*.56,1.76],
   [bend-d*.29,hip+(knee-hip)*(1-d*.29/(bend-waist)),1.42],
   [bend,knee,1.48],[bend+d*.32,knee+(cuff-knee)*.27,1.33],[end,cuff,1.15]];
  const path=new Path2D();
  for(const side of [-1,1]){
   const edge=points.map(([y,x,w])=>[x+side*w*d/2,y]);
   if(side===1)edge.reverse();
   path.lineTo(...edge[0]);
   for(let j=1;j<edge.length-1;j++){
    const [x,y]=edge[j],[u,v]=edge[j+1];
    path.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2);
   }
   path.lineTo(...edge[edge.length-1]);
  }
  path.closePath();
  ctx.save();ctx.strokeStyle='#532d20';ctx.lineWidth=d*.085;ctx.lineJoin='round';ctx.stroke(path);
  ctx.clip(path);ctx.fillStyle=santa?'#780817':'#c9bcae';ctx.fill(path);
  if(mirror)ctx.scale(-1,1);
  const s=mirror?-1:1,scale=Math.abs(ctx.getTransform().d);
  for(let a=Math.floor(waist*scale),j=1,u=1;a<end*scale;a++){
   const y=a/scale;
   while(j<points.length-1&&y>=points[j][0])j++;
   const [y0,x0,w0]=points[j-1],[y1,x1,w1]=points[j],t=(y-y0)/(y1-y0);
   const x=x0+(x1-x0)*t,w=(w0+(w1-w0)*t)*d;
   const v=y<bend?54+160*(y-waist)/(bend-waist):214+64*(y-bend)/(end-bend);
   while(u<legPanel.length-1&&v>=legPanel[u][0])u++;
   const [v0,l0,r0]=legPanel[u-1],[v1,l1,r1]=legPanel[u],f=(v-v0)/(v1-v0);
   const l=l0+(l1-l0)*f,r=r0+(r1-r0)*f;
   ctx.drawImage(layers.snowPants,l,v,r-l,1.5,s*x-w/2-1,y,w+2,1.15/scale);
  }
  const shade=ctx.createLinearGradient(0,waist,0,end);
  shade.addColorStop(0,'#271608bd');shade.addColorStop(.65,'#40201000');shade.addColorStop(1,'#3a1d0c70');
  ctx.fillStyle=shade;ctx.fillRect(s*Math.min(hip,knee,cuff)-d*4,waist,d*9,end-waist);
  ctx.restore();
 }
 // The inventory boot is empty. Its inner opening and far rim must
 // never cover the calf. Clip the visible fur to a single curved edge
 // on the camera side, for both the frontal and reversed boot poses.
 const nearFur=santa?'M177 71Q182 45 207 40Q254 64 333 37Q350 41 351 68':'M182 65 Q186 42 201 37 Q221 52 252 54 Q284 54 315 39 Q341 37 348 68';
 const bootLower=santa?'L347 96L325 158L331 274L306 309L208 357H126L128 310L145 285L194 257L205 207L201 115':'L358 359H138L139 326L147 304L156 289L188 265L193 228L198 149L196 119';
 const bootEdge=santa?'L196 106Q176 96 177 71Z':'L197 106Q182 99 182 65Z';
 const bootBand=santa?'L345 91L327 99L317 139L276 149L262 167L242 151L204 137'+bootEdge:'L352 114L337 126L303 148L287 130L255 140L228 160L204 132'+bootEdge;
 // Use the right boot on the item plate, reflected for the other foot.
 // In rear views the heel and leather sole hide the decorated toe.
 function legBoot(ctx,a,center,top,d,mid,width,bottom,dir){
  const lifted=dir==='sole'||dir==='crossed',front=dir==='toe';
  const height=bottom-top;
  ctx.save();
  ctx.translate(a,top);
  ctx.transform(mid>a?-1:1,0,(a-center)/height,1,center-a,0);
  const span=d*1.67;
  if(!lifted){
   ctx.save();
   if(!front)ctx.scale(dir==='turned'?1.11:.83,1);
   ctx.scale(span/163,height/342);ctx.translate(-259,-9);
   // Only the front uses the entire boot. Behind, draw the lower
   // portion here and fit the near fur separately over the heel.
   ctx.clip(new Path2D(front?nearFur+bootLower+bootEdge:'M196 119H349'+bootLower+'Z'));
   ctx.drawImage(layers.snowBoots,0,0);ctx.restore();
  }
  if(!front){
   const heel=d*1.09;
   ctx.save();ctx.scale(heel,height);
   if(lifted)ctx.clip(new Path2D(dir==='crossed'
    ?'M-1 0H1V.5Q.12 .86 -1 .54Z':'M-1 0H1V.57Q0 1 -1 .57Z'));
   const back=new Path2D('M-.49 .32L.51 .32Q.39 .62 .49 .74Q.56 .79 .52 .94Q0 .97 -.53 .925Q-.46 .81 -.51 .75Q-.44 .46 -.49 .32Z');
   const leather=ctx.createLinearGradient(-.55,0,.54,0);
   const hide=santa?['#1c1110','#493029','#78503e','#39211b','#150d0b']:['#775338','#d6bea3','#fff6e6','#efdfc6','#795640'];
   for(const [i,col] of hide.entries())leather.addColorStop(i/4,col);
   ctx.fillStyle=leather;ctx.fill(back);
   ctx.lineWidth=.042;ctx.strokeStyle='#674027';ctx.stroke(back);
   ctx.save();ctx.clip(back);
   ctx.globalAlpha=santa ? .12 : .48;ctx.drawImage(layers.snowPants,121,115,43,108,-.51,.29,1.05,.66);ctx.globalAlpha=1;
   ctx.fillStyle='#9d6a35';ctx.fillRect(-.036,.37,.072,.57);
   ctx.fillStyle='#fae3a9';ctx.fillRect(-.015,.37,.03,.57);
   for(const v of [.49,.67]){
    ctx.save();ctx.translate(0,v);ctx.transform(1,.015,0,1,0,0);
    ctx.fillStyle='#462816';ctx.fillRect(-.6,0,1.2,.083);
    ctx.drawImage(layers.snowBoots,244,185,51,17,-.5,.005,1,.066);
    ctx.drawImage(layers.snowBoots,213,175,33,36,.194,-.016,.28,.105);
    ctx.restore();
   }
   ctx.restore();
   const edge=new Path2D('M-.53 .9Q0 .93 .53 .9L.53 .98Q0 1.01 -.53 .98Z');
   ctx.fillStyle='#351f16';ctx.fill(edge);ctx.strokeStyle='#25160f';ctx.lineWidth=.012;ctx.stroke(edge);
   ctx.save();ctx.clip(edge);ctx.drawImage(layers.snowBoots,150,321,84,18,-.53,.91,1.06,.076);ctx.restore();
   ctx.restore();
   ctx.save();ctx.scale(span/163,height/342);ctx.translate(-259,-9);
   ctx.clip(new Path2D(nearFur+bootBand));
   ctx.drawImage(layers.snowBoots,0,0);ctx.restore();
  }
  // Opaque lining behind the seam, inside the calf silhouette. Keep
  // the outside of the fur soft without exposing the scene through it.
  ctx.globalCompositeOperation='destination-over';
  ctx.fillStyle=santa?'#6c0f17':'#c9bcae';
  ctx.fillRect(-d*.39,-d*.15,d*.78,height*.32+d*.15);
  ctx.restore();
  if(lifted){
   const crossed=dir==='crossed';
   const end=crossed?mid+d*.43:mid+(mid-a)*.36,start=crossed?a-d*.39:a-(mid-a)*.28;
   const depth=height*(crossed?.69:.47);
   ctx.save();ctx.translate(start,bottom-depth);
   ctx.transform(1,0,(end-start)/depth,1,0,0);
   ctx.scale(Math.min(d*1.1,width),depth);
   const sole=new Path2D('M-.415 .23Q-.415 .01 0 .01Q.415 .01 .415 .23Q.36 .52 .49 .65Q.63 .98 0 .96Q-.63 .98 -.49 .65Q-.36 .52 -.415 .23Z');
   const tread=ctx.createLinearGradient(-.5,0,.5,0);
   for(const [i,c] of ['#402c24','#846045','#5c3b27','#2d2119'].entries())tread.addColorStop(i/3,c);
   ctx.fillStyle=tread;ctx.fill(sole);ctx.strokeStyle='#352116';ctx.lineWidth=.07;ctx.stroke(sole);
   ctx.strokeStyle='#bc975f';ctx.lineWidth=.025;ctx.stroke(sole);
   ctx.lineWidth=.05;ctx.strokeStyle='#291b13';
   for(let j=0;j<5;j++){
    const y=.2+j*.16;
    ctx.beginPath();ctx.moveTo(-.30,y);ctx.lineTo(0,y-.052);ctx.lineTo(.30,y);ctx.stroke();
   }
   ctx.restore();
  }
 }
 function winterLegs(ctx,hero,i){
  const hips=legHips[hero][i],pair=legPair(hero,i);
  for(let n=0;n<2;n++){
   const [k,y,a,ay,calf,mid,,width,bottom,dir]=pair[n];
   const d=hero==='chopper'?calf*(i===0?1.38:i===1?1.31:1.2):calf;
   const top=bottom-Math.min(d*3.32,(bottom-y)*.82);
   const cuff=k+(a-k)*(top-y)/(ay-y);
   legTrouser(ctx,hips[n],hips[2],k,y,cuff,top,d,n===1);
   legBoot(ctx,a,cuff,top,d,mid,width,bottom,dir);
  }
 }
 // Source shoulder, elbow and wrist of each long sleeve, then its padded
 // width. A second sleeve in a rear pose is behind the body and hood.
 const armSeams={
  luffy:[
   [[70,131,48,198,35,262,36],[161,131,180,189,221,176,36]],
   [[130,108,159,150,193,190,33],[95,113,139,158,181,204,27]],
   [[105,95,121,128,128,102,23]],
   [[96,104,141,109,132,72,24],[81,100,108,89,122,69,20]],
   [[94,87,109,76,119,53,22],[80,89,99,66,109,54,19]],
   [[84,96,97,113,105,101,22]],
  ],
  zoro:[
   [[68,122,46,199,30,261,44],[173,122,192,190,236,173,43]],
   [[159,104,187,145,223,183,40],[134,111,164,146,211,202,32]],
   [[116,91,132,119,146,103,30]],
   [[109,92,130,91,124,53,31],[75,87,88,76,109,51,23]],
   [[102,75,111,64,119,41,28],[85,65,88,59,108,42,21]],
   [[122,100,133,109,146,98,26]],
  ],
  usopp:[
   [[68,119,47,181,30,247,35],[162,120,187,174,231,154,35]],
   [[182,104,202,150,230,184,35],[146,115,177,161,218,200,28]],
   [[116,106,127,142,145,112,25]],
   [[106,109,141,102,138,65,25],[83,116,114,95,122,62,22]],
   [[107,98,121,75,131,40,24],[87,97,105,57,119,38,22]],
   [[111,103,123,119,139,108,23]],
  ],
  sanji:[
   [[50,123,31,187,23,261,33],[151,123,162,185,206,169,37]],
   [[82,98,105,149,128,200,29],[59,106,86,155,120,209,24]],
   [[89,87,102,128,118,101,25]],
   [[89,92,120,96,112,55,25],[72,94,81,82,96,56,20]],
   [[85,77,99,65,106,44,24],[67,79,74,65,94,45,20]],
   [[80,89,93,101,105,83,23]],
  ],
  nami:[
   [[62,131,44,200,25,264,30],[133,132,153,196,199,181,30]],
   [[116,110,138,160,167,202,28],[95,116,127,169,157,214,24]],
   [[102,96,112,130,117,101,20]],
   [[94,99,120,96,116,61,20],[70,101,92,77,104,60,17]],
   [[90,91,103,71,114,46,20],[73,89,88,62,102,48,17]],
   [[91,92,103,102,116,94,19]],
  ],
  robin:[
   [[49,107,37,178,27,243,29],[130,104,138,165,181,145,29]],
   [[119,91,144,143,170,187,29],[93,98,126,160,163,202,23]],
   [[97,87,104,127,115,100,21]],
   [[93,85,109,85,111,53,21],[72,83,87,66,95,53,18]],
   [[91,75,107,60,121,33,21],[68,81,90,51,109,32,18]],
   [[82,90,105,103,119,93,21]],
  ],
  chopper:[
   [[88,174,75,193,63,211,19],[147,173,163,186,186,174,19]],
   [[112,149,130,161,148,174,19]],
   [[150,197,169,219,177,200,23]],
   [[155,196,184,197,205,170,23],[129,191,159,185,188,164,19]],
   [[167,181,191,167,213,145,23],[134,179,169,154,199,142,18]],
   [[145,192,172,199,196,188,23]],
  ]
 };
 const armGrips={
  nami:[
   'M15 260L33 262L43 282L40 308H0V263Z M196 147H227V190L202 189Q193 183 196 170Z',
   'M154 201L165 188H205V235H164L159 232L155 221L155 211Z',
   'M105 98L104 88L111 83H139V100L125 104Q117 97 110 100Z',
   'M100 54L101 40H133V57L122 61Q115 57 108 62Z',
   'M100 44L103 25H129V44L119 47Q113 43 109 48L106 48Z',
   'M102 91L101 77H133V92L121 98Q118 91 108 94Z'
  ],
  robin:[
   'M0 245L16 240L32 241L43 263L40 282H0Z M175 129L181 118H206V155L183 155Q175 148 175 129Z',
   'M162 183Q169 182 172 173H194V221H165L161 217L160 205Q161 198 165 195Z',
   'M103 99V80H140V105L116 104L111 98Z',
   'M88 50L90 31H140V55L110 56L103 52L96 56Z',
   'M103 32L104 15H140V36L118 39L112 33L107 37Z',
   'M98 92L101 76H140V96L119 98L111 92Z'
  ]
 };
 // Use the very same cuff texture as the reel and staff. These landmarks
 // follow the hand through standby, all four casting frames and landing.
 function matchArms(ctx,hero,view,count,cloth){
  const [width,h]=GlacierTailor.patterns[view][hero],height=view==='cast'?360:h;
  const {width:w,height:sh}=ctx.canvas,cell=w/count;
  const saved=document.createElement('canvas');
  saved.width=w;saved.height=sh;
  saved.getContext('2d').drawImage(ctx.canvas,0,0);
  const sw=cloth.naturalWidth,sourceHeight=cloth.naturalHeight;
  function segment(x,y,toX,toY,size,upper){
   const length=Math.hypot(toX-x,toY-y);
   const r=size*.5;
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(x-toX,toY-y));
   // A rounded joint overlaps the other panel. Keep the embroidery at
   // the wrist even when the forearm points almost directly at the camera.
   ctx.beginPath();ctx.arc(0,0,r*.93,Math.PI,Math.PI*2);
   if(upper)ctx.arc(0,length,r,0,Math.PI);
   else{ctx.lineTo(r*.84,length);ctx.lineTo(-r*.84,length)}
   ctx.closePath();ctx.clip();
   const span=size*(upper?1.19:1.49),start=upper?.53:.01,end=upper?.95:.62;
   ctx.drawImage(cloth,0,sourceHeight*start,sw,sourceHeight*(end-start),
    -span/2,-r,span,length+r*(upper?2:1.02));
   ctx.restore();
  }
  for(let j=0;j<count;j++){
   const i=view==='front'?0:view==='back'?1:2+j;
   ctx.save();ctx.translate(j*cell,0);ctx.scale(cell/width,sh/height);
   ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
   const seams=armSeams[hero][i];
   for(let n=seams.length-1;n>=0;n--){
    const [x,y,u,v,wx,wy,size]=seams[n];
    // The far arm emerges from behind the torso in the rear poses.
    ctx.save();
    if(i&&n)ctx.globalCompositeOperation='destination-over';
    segment(u,v,x,y,size,true);
    if(n&&i>=3)ctx.globalCompositeOperation='source-over';
    segment(wx,wy,u,v,size,false);
    ctx.restore();
   }
   ctx.clip(new Path2D(armGrips[hero]?.[i]||SoulOutfit.handPath(hero,i)));
   ctx.drawImage(saved,j*cell,0,cell,sh,0,0,width,height);
   ctx.restore();
  }
 }
 function winterArms(ctx,hero,i,restore,stage){
  const seams=armSeams[hero][i];
  if(stage==='hands'){
   restore(armGrips[hero]?.[i]||SoulOutfit.handPath(hero,i));
   return;
  }
  // Front shoulders go underneath the epaulettes, cuffs over the coat.
  const far=stage==='far';
  for(let j=0;j<seams.length;j++){
   if(i&&far!==(j===1))continue;
   const [x,y,u,v,wx,wy,width]=seams[j];
   // Two overlapping parts from the actual jacket icon, aligned with
   // each bone. The embroidered cuff follows the wrist independently.
   function sew(ax,ay,bx,by,upper){
    const long=Math.hypot(bx-ax,by-ay);
    ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(ax-bx,by-ay));
    const r=width/2;
    const g=ctx.createLinearGradient(-r,0,r,0);
    const fabric=santa?['#4f0012','#911021','#e12c31','#a20c1f','#4a0819']:['#785540','#d0bfb2','#fff6e8','#ecdcc9','#8a6850'];
    fabric.forEach((c,k)=>g.addColorStop(k/4,c));
    ctx.fillStyle=g;ctx.strokeStyle='#59402f';ctx.lineWidth=width*.035;
    ctx.beginPath();ctx.arc(0,0,r*.93,Math.PI,Math.PI*2);
    if(upper)ctx.arc(0,long,r*.91,0,Math.PI);
    else {ctx.lineTo(.85*r,long*.7);ctx.lineTo(-.85*r,long*.7)}
    ctx.closePath();ctx.fill();
    if(upper)ctx.stroke();
    if(upper){
     ctx.beginPath();ctx.arc(0,0,r*.985,Math.PI,2*Math.PI);
     ctx.lineTo(r*1.08,long-r*.45);ctx.arc(0,long-r*.45,r*1.08,0,Math.PI);ctx.closePath();ctx.clip();
     ctx.scale((j||i?-1:1)*width/53,(long+width*.09)/82);
     ctx.rotate(-.428);ctx.translate(-116,-123);
     ctx.clip(new Path2D('M90 132Q106 92 141 116L128 145Q134 181 115 209L99 218L50 205L63 174Z'));
     ctx.drawImage(layers.snowShirt,0,0,360,360);
    }else{
     ctx.beginPath();ctx.arc(0,0,r*.98,Math.PI,Math.PI*2);ctx.lineTo(width,long*.68);ctx.lineTo(width,long*1.4);ctx.lineTo(-width,long*1.4);ctx.lineTo(-width,long*.68);ctx.closePath();ctx.clip();
     const length=Math.max(long,width*.95);
     ctx.translate(0,long-length);ctx.scale((j||i?-1:1)*width/62,length/93);
     ctx.rotate(-.377);ctx.translate(-84,-196);
     ctx.clip(new Path2D('M45 214Q65 169 92 176Q117 182 121 203L111 226L99 259Q105 291 81 298Q50 305 10 282L4 241Z'));
     ctx.drawImage(layers.snowShirt,0,0,360,360);
    }
    ctx.restore();
   }
   if(i||far)sew(x,y,u,v,true);
   if(i||!far)sew(u,v,wx,wy,false);
  }
 }
 // Cap centre, crown top, width, brow (or nape), tassel end and tilt.
 // The face and hair always come from their original coordinates.
 const headFit={
  luffy:[[116,0,98,44,111],[107,1,95,68,96,-.25],[73,7,66,64,86],[74,19,67,77,95],[64,11,65,69,87],[53,17,66,71,92,-.1]],
  sanji:[[100,0,92,35,100],[46,0,82,52,83,.07],[63,7,61,49,70],[55,14,60,57,76],[52,8,61,49,70],[49,15,59,57,77]],
  zoro:[[121,0,87,36,103],[120,0,76,53,85,-.15],[85,7,53,48,70],[70,18,55,59,81],[69,13,54,53,76],[101,29,53,68,89]],
  usopp:[[117,0,99,37,106],[155,0,87,56,94,-.16],[86,8,65,54,87],[71,19,65,64,97],[71,10,63,56,88],[70,29,64,74,106]],
  nami:[[95,1,95,49,120],[82,1,92,65,110,-.12],[70,17,65,73,106],[66,28,65,83,113],[61,15,65,70,102],[56,22,64,76,110]],
  robin:[[91,0,82,34,92],[92,0,81,50,83,-.12],[68,6,58,45,77],[60,13,58,51,83],[63,7,58,46,78],[61,16,58,55,87]],
  chopper:[[117,3,176,107,172],[79,5,139,115,141,-.35],[119,10,181,157,185],[126,13,179,158,187,-.12],[123,7,179,151,179,-.14],[121,17,179,162,190]]
 };
 const headTrim={
  nami:['M0 0H176V179L159 177L156 166L153 142L147 123L124 111L108 108L108 116L95 120L83 115L83 108L70 114L56 123L45 144L38 168L36 185L0 182Z'],
  robin:['M0 0H135V88L121 80L115 78L104 74L102 88L91 95L80 88L80 74L67 78L45 90L33 124L25 160L22 173H0Z'],
  luffy:[
   'M79 34H150L148 71L145 78L138 86L130 96V106L117 113L102 106V98L92 87L87 79L81 74Z',
   'M80 61L136 42V88H115Q97 83 82 88Z',
   'M61 59H88V71L85 74V76H64Z',
   'M55 69H96L86 85V88H62Z',
   'M47 62H90L81 74L60 76Z',
   'M36 68H70V76L60 80L40 83Z'
  ],
  usopp:[
   'M0 48L80 48V73H93L94 32H140V71H155V48H184V108H171L150 102L138 95L135 105L117 111L102 106L96 96L87 100Q71 102 64 108H0Z',
   'M50 47H154L169 43L174 48L180 44L181 41L212 39V81H167L156 94L147 105Q130 117 120 111L105 107L90 101H50Z',
   'M36 49H125V84L111 98L98 101Q84 105 70 101L59 97L47 89H36Z',
   'M22 59H101L114 77L114 84L109 93L91 108Q75 116 59 110L48 108L36 101H22Z',
   'M18 49H98L109 66L109 79L102 92L88 98Q77 103 63 102L45 99L29 92H18Z',
   'M19 69H106V88L98 101L87 107Q77 114 67 114L50 113L40 111H19Z'
  ],
  chopper:[
   'M64 120Q116 79 169 120L163 146Q153 159 134 161L118 166L92 161Q72 157 69 146Z',
   'M72 131L136 91L136 109Q134 129 118 132L86 134Z',
   'M78 164Q118 171 162 164Q150 176 121 178Q91 177 78 164Z',
   'M86 169Q131 173 171 158Q157 181 124 182Q95 181 86 169Z'
  ]
 };
 const headAntlers=[
  'M0 0H61Q72 50 50 79L56 82L39 93H0Z M232 0H173Q162 48 183 79L176 82L193 93H232Z',
  'M0 0H33L38 27Q67 52 49 85Q61 82 60 94Q57 105 36 93L27 92H0Z M25 44Q21 62 31 68Q34 58 25 44Z M117 0L122 13Q130 18 137 60H167V0Z',
  'M0 0H71Q87 53 55 94Q65 100 60 113Q47 113 40 102H0Z M240 0H168Q155 53 184 91Q173 98 179 112Q190 112 198 101H240Z',
  'M0 0H70Q87 59 58 101Q68 110 65 121Q52 124 42 108H0Z M240 0H166Q155 51 186 89Q177 103 184 110Q198 106 202 95H240Z',
  'M0 0H65Q87 59 60 96Q71 104 68 115Q56 118 44 105H0Z M240 0H164Q153 53 185 82Q176 92 184 99Q193 99 200 87H240Z',
  'M0 0H72Q90 70 60 101Q69 107 65 119Q52 121 44 109H0Z M240 0H166Q155 59 183 96Q172 104 177 116Q189 116 197 105H240Z'
 ];
 function winterHead(ctx,hero,i,restore){
  const [x,y,w,edge,end,angle=0]=headFit[hero][i],hat=layers.snowHat;
  ctx.save();
  // Exclude loose locks and sunglasses above the replacement crown.
  if(santa){
   ctx.beginPath();ctx.rect(0,y+(edge-y)*.62,350,250);ctx.clip();
  }else if(hero==='nami'||hero==='robin'||(!i&&(hero==='sanji'||hero==='zoro'))){
   ctx.beginPath();ctx.rect(0,y+(hero==='nami'?21:15),350,250);ctx.clip();
  }
  // Back fur fills the narrow space the deep brim used to hide.
  if(hero==='chopper'&&!i){
   ctx.fillStyle='#935e2f';ctx.beginPath();
   ctx.ellipse(117,117,55,28,0,0,Math.PI*2);ctx.fill();
  }
  if(hero==='chopper'&&i){
   const [cx,cy,rx,ry]=[null,[101,105,34,26],[119,149,48,29],[126,151,47,31],[129,145,46,26],[121,150,47,27]][i];
   const fur=ctx.createLinearGradient(cx,cy,cx,cy+ry);
   fur.addColorStop(0,'#723a19');fur.addColorStop(.65,'#ac692f');fur.addColorStop(1,'#d99c50');
   ctx.fillStyle=fur;ctx.strokeStyle='#331e17';ctx.lineWidth=1.6;ctx.beginPath();
   ctx.ellipse(cx,cy,rx,ry,angle,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  if(hero!=='chopper'||i<4)restore(headTrim[hero]?.[i]||SoulOutfit.headPath(hero,i));
  ctx.restore();
  ctx.save();
  ctx.translate(x,(edge+y)*.5);ctx.rotate(angle);ctx.translate(0,(y-edge)*.5);
  if(santa){
   // Place the white band at the brow. Exclude the hollow underside
   // of the front cap, leaving the pom-pom outside the face cutout.
   // Keep the tip inside narrow sprites, including the tilted antlers.
   const small=hero==='chopper',narrow=hero==='sanji'&&i===1;
   const capWidth=small?[140,107,139,139,151,128][i]:narrow?65:w;
   ctx.translate(small?[-4,4,0,0,0,0][i]:narrow?12:0,0);
   ctx.scale(capWidth/300,(edge-y)/(i?296:224));
   ctx.translate(i?-680:-161,0);
   if(!i)ctx.clip(new Path2D('M0 0H420V343H289L296 265Q274 260 244 243Q160 208 69 251L33 276H0Z'));
   ctx.drawImage(hat,i?420:0,0,420,343,i?420:0,0,420,343);
   ctx.restore();
   if(hero==='chopper')restore(headAntlers[i]);
   return;
  }
  ctx.scale(w/260,1);ctx.translate(-176,0);
  // Leave the centre of the ear flaps open for the wearer's face.
  for(const sign of [-1,1]){
   ctx.save();
   const flapLength=end-edge,ratio=Math.min(1,flapLength/(w*(i ? .47 : .54)));
   const left=sign===-1||!i,u=left?64:265;
   ctx.translate(176+sign*(i?81:hero==='chopper'?94:100),(edge-y)*(i ? .75 : .88));
   ctx.scale(!i?-sign*ratio:ratio,(flapLength+(edge-y)*(i ? .2 : .06))/201);
   ctx.translate(-u,-142);
   ctx.clip(new Path2D(left?'M20 138H100L94 215L122 275V357H19Z':'M346 139H230L243 213L234 272V357H350Z'));
   ctx.drawImage(hat,0,0);ctx.restore();
  }
  ctx.scale(1,(edge-y)/144);
  if(i===0){
   ctx.save();ctx.clip(new Path2D('M76 65Q96 0 182 0Q256 2 284 65Z'));
   ctx.drawImage(hat,82,7,200,59,68,0,216,71);ctx.restore();
   // Centre the ornament by fitting each half of the original brim.
   for(const s of [-1,1]){
    ctx.save();ctx.translate(176,0);ctx.scale(-1.38*s,1);ctx.translate(-140,0);
    ctx.clip(new Path2D('M141 27H0V145L76 148L141 139Z'));
    ctx.drawImage(hat,0,-6);ctx.restore();
   }
  }else{
   // Rear band follows the nape. Repeat the embroidered side panel
   // instead of carrying the forehead jewel around to the back.
   ctx.clip(new Path2D('M44 106C39 -34 302 -31 307 107Q315 124 294 132Q181 162 57 131Q42 122 44 106Z'));
   ctx.fillStyle='#efe3d1';ctx.fillRect(35,0,280,150);
   ctx.drawImage(hat,91,10,169,34,43,1,265,92);
   for(let k=0;k<5;k++)ctx.drawImage(hat,61,70,42,60,42+k*54,87,55,60);
   const shade=ctx.createLinearGradient(42,0,307,0);
   shade.addColorStop(0,'#542c1db8');shade.addColorStop(.43,'#f6dfb401');shade.addColorStop(1,'#532a1999');
   ctx.fillStyle=shade;ctx.fillRect(40,0,270,148);
   const wide=new Path2D('M39 60Q170 110 315 60V101Q170 151 39 101Z');
   ctx.fillStyle='#234760';ctx.fill(wide);ctx.strokeStyle='#513524';ctx.lineWidth=10;ctx.stroke(wide);
   ctx.strokeStyle='#e7b950';ctx.lineWidth=5;ctx.stroke(wide);
   for(let k=-3;k<=3;k++){
    ctx.save();ctx.translate(176+40*k,105-2.1*k*k);ctx.rotate(-k*.106);
    ctx.strokeStyle='#e7bd72';ctx.lineWidth=3;
    ctx.stroke(new Path2D('M-18 0L0 -15L18 0L0 15Z M-6 0L0 -6L6 0L0 6Z'));
    ctx.restore();
   }
  }
  ctx.restore();
  if(hero==='chopper')restore(headAntlers[i]);
 }
 function dress(ctx,hero,view,count){
  const canvas=ctx.canvas,w=canvas.width,h=canvas.height,cell=w/count;
  const pattern=GlacierTailor.patterns[view][hero];
  const width=pattern[0],height=view==='cast'?360:pattern[1];
  const saved=document.createElement('canvas');
  saved.width=w;saved.height=h;
  const copy=saved.getContext('2d');
  if(!copy)return;
  copy.drawImage(canvas,0,0);
  // Remove every old garment, shoe, hat, strap and bag before drawing.
  // Only the original head and hand clips are allowed back into each cell.
  ctx.clearRect(0,0,w,h);
  for(let j=0;j<count;j++){
   const i=view==='front'?0:view==='back'?1:2+j;
   ctx.save();
   ctx.translate(j*cell,0);ctx.scale(cell/width,h/height);
   ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
   function restore(path){
    ctx.save();ctx.clip(new Path2D(path));
    ctx.drawImage(saved,j*cell,0,cell,h,0,0,width,height);
    ctx.restore();
   }
   winterLegs(ctx,hero,i);
   winterArms(ctx,hero,i,restore,'far');
   winterTorso(ctx,hero,i);
   winterArms(ctx,hero,i,restore,'near');
   winterHead(ctx,hero,i,restore);
   winterArms(ctx,hero,i,restore,'hands');
   ctx.restore();
  }
 }
 function dyeFor({hero,front,original,inStrip}){
  if(!coatFits[hero])return;
  if(!complete){ready();return}
  const view=front?'front':original?'back':'cast',count=view==='cast'&&inStrip?4:1;
  const key=hero+'/'+view+'/'+count;
  if(!painters.has(key))painters.set(key,ctx=>dress(ctx,hero,view,count));
  return painters.get(key);
 }
 function heelContacts(p){return complete&&coatFits[p.hero]?winterFeet(p):p.feet}
 return {ready,dyeFor,heelContacts,matchArms};
}
const SnowOutfit=winterOutfit(),SantaOutfit=winterOutfit(true);
