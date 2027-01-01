// Wound line is part of the stationary spool, behind the bail. Draw it in
// source coordinates, before the camera moves, mirrors or lights the reel.
const ReelLine=(()=>{
 // Inside edges of the lips: [top x,y, bottom x,y, outward bow] for each
 // side, then the optional foreground wire to leave exposed. Each field
 // cell is 448x418. The fourth cell has the crank removed for reeling.
 const icons={
  reelS0:[69,110,51,181,4, 95,116,75,188,5],
  reelS1:[65,111,46,181,4, 89,117,71,187,5],
  reelS2:[64,113,47,181,4, 91,120,74,188,5],
  reelS3:[66,110,48,182,4, 91,117,73,188,5],
  reelS4:[63,109,47,179,4, 89,116,72,186,5],
  reelS5:[63,114,48,185,4, 89,121,74,191,5],
  reelS6:[61,108,44,178,4, 87,115,70,185,5],
  reelS7:[64,98,45,180,5, 94,106,75,187,6],
  reelS8:[61,107,44,178,4, 84,113,68,184,5],
  reelS9:[66,108,48,184,5, 94,115,75,191,6],
  rainbowReel:[90,144,72,245,6, 119,150,100,250,8],
  blackKnightReel:[94,138,87,205,6, 119,144,111,212,9],
  knightReel:[85,156,80,287,9, 139,160,132,290,12,
   'M132 146 Q144 196 100 301 H111 Q153 196 142 146Z']
 };
 const field={
  reelS0:[
   [105,177,104,276,3, 154,178,151,277,4],
   [153,154,133,249,4, 183,162,163,254,7],
   [135,176,127,270,6, 169,179,159,272,10],
   [112,215,104,332,9, 153,219,141,335,12]],
  reelS1:[
   [105,173,104,276,3, 151,174,149,276,4],
   [152,152,134,250,4, 180,160,163,255,7],
   [136,176,127,270,6, 167,179,158,272,10],
   [109,217,104,333,9, 148,220,141,335,10]],
  reelS2:[
   [108,179,108,281,2, 155,179,155,281,4],
   [154,159,136,257,5, 187,168,168,262,7],
   [135,178,125,272,8, 169,182,159,274,11],
   [111,217,103,333,9, 153,221,141,336,13]],
  reelS3:[
   [112,182,112,281,2, 156,182,155,281,3],
   [164,162,142,254,5, 193,170,170,260,8],
   [124,180,116,281,6, 157,182,148,282,9],
   [101,211,91,333,9, 141,215,130,336,12]],
  reelS4:[
   [120,176,118,279,2, 163,176,162,279,3],
   [152,159,136,256,5, 180,166,163,261,7],
   [126,174,118,279,7, 158,177,149,282,10],
   [104,206,95,331,9, 143,209,132,334,12]],
  reelS5:[
   [117,177,116,280,1, 167,177,166,280,2],
   [160,169,144,267,6, 195,178,178,271,9],
   [128,176,124,280,6, 168,178,163,281,10],
   [111,211,104,336,8, 159,213,152,338,12]],
  reelS6:[
   [115,169,111,266,2, 156,170,152,267,3],
   [160,159,139,253,6, 190,167,168,260,9],
   [123,185,116,291,8, 164,185,157,291,9,
    'M152 175 Q159 212 152 255 L147 258 137 297 H173 L164 258 161 255 Q168 212 160 175Z'],
   [106,226,100,350,10, 157,226,149,350,11,
    'M144 214 Q152 261 145 306 L140 309 131 355 H163 L159 309 155 306 Q162 262 153 214Z']],
  reelS7:[
   [117,161,115,267,2, 163,162,160,269,4],
   [159,152,135,257,6, 193,161,169,263,9],
   [121,181,117,290,7, 169,182,164,290,10,
    'M155 170 Q162 214 155 257 L151 259 140 298 H176 L168 259 164 257 Q171 214 163 170Z'],
   [106,223,102,351,9, 162,224,157,351,10,
    'M147 213 Q156 263 148 312 L143 314 133 357 H170 L163 314 159 312 Q167 264 157 213Z']],
  reelS8:[
   [122,162,118,266,2, 163,163,159,266,4],
   [159,153,137,253,5, 191,162,169,258,8],
   [122,181,117,290,8, 168,181,163,290,10,
    'M155 171 Q162 215 155 259 L151 262 141 296 H173 L167 262 163 259 Q171 215 163 171Z'],
   [106,223,102,352,9, 161,223,155,352,11,
    'M147 213 Q155 262 148 316 L143 318 134 356 H168 L162 318 158 316 Q165 263 157 213Z']],
  // The two other views already include blue-silver braid and a crossing bail.
  reelS9:[null,null,
   [131,170,118,274,7, 166,174,152,277,11],
   [106,209,91,341,10, 147,214,130,344,14]],
  blackKnightReel:[
   [102,190,100,286,3, 161,191,160,287,4,'M109 180 Q114 236 108 300 H121 Q126 236 120 180Z'],
   [156,187,149,288,10, 195,186,188,287,10],
   [131,207,134,299,6, 181,205,184,297,8,'M160 196 Q165 222 162 263 L159 265 154 303 H208 V274 L172 264 169 263 Q171 222 166 196Z'],
   [109,258,115,368,6, 168,255,175,365,10,'M145 245 Q151 285 148 325 L144 327 139 376 H209 V343 L159 326 156 324 Q159 285 152 245Z']],
  knightReel:[
   [90,196,88,345,4, 150,196,148,345,8,'M124 188 Q131 266 107 353 H121 Q145 266 138 188Z'],
   [122,192,130,339,12, 180,189,186,333,12,'M166 179 Q193 242 150 344 H166 Q206 240 180 179Z'],
   [115,183,116,292,6, 170,183,171,291,8,'M155 174 Q160 233 137 300 H147 Q170 233 165 174Z'],
   [91,220,92,354,9, 153,220,154,352,11,'M139 211 Q147 281 116 361 H129 Q159 281 150 211Z']]
 };
 // Reflect the housing colour on the braid, keeping the bare metal rims.
 const aqua=['#05252e','#117578','#2bd7d0','#8cfff6'],
       marine=['#081e37','#155885','#35b4dd','#99ecff'],
       pearl=['#101932','#3d5076','#97badb','#d0edff'],
       jade=['#012a2e','#00756c','#30ceb1','#90ffdd'];
 const colors={reelS0:marine,reelS1:aqua,reelS2:jade,reelS3:aqua,reelS4:marine,
  reelS5:aqua,reelS6:jade,reelS7:aqua,reelS8:marine,reelS9:pearl,
  blackKnightReel:pearl,knightReel:jade,rainbowReel:aqua};

 function wrap(p,profile,[dark,shadow,light,shine]){
  const [x,y,u,v,b,X,Y,U,V,B,wire]=profile;
  const width=(X-x+U-u)/2, slope=(Y-y)/width;
  // Interpolate between the two projected curves of the spool. A slight
  // diagonal lay in each pass gives the fibres a cross-wound texture.
  function strand(t,drift=0,reverse=false){
   const a=x+(X-x)*t, c=u+(U-u)*t+drift,
         top=y+(Y-y)*t, bottom=v+(V-v)*t, bulge=(b+(B-b)*t)*4/3;
   const left=a*.82+c*.18+bulge,right=a*.18+c*.82+bulge,
         high=top*.82+bottom*.18,low=top*.18+bottom*.82;
   if(reverse)p.bezierCurveTo(right,low,left,high,a,top);
   else p.bezierCurveTo(left,high,right,low,c,bottom);
  }
  p.globalCompositeOperation='source-atop';
  p.beginPath();p.moveTo(x,y);strand(0);p.lineTo(U,V);strand(1,0,true);p.closePath();p.clip();
  if(wire){
   const mask=new Path2D(wire);mask.rect(0,0,448,418);p.clip(mask,'evenodd');
  }
  const length=(v-y-(u-x)*slope)/(1+slope*slope);
  const tint=p.createLinearGradient(x,y,x-slope*length,y+length);
  for(const [at,color] of [[0,dark],[.058,shadow],[.17,light],[.246,shine],[.285,'#edffff'],
   [.34,shine],[.43,light],[.60,shadow],[.73,dark],[.87,shadow],[.97,dark],[1,'#041620']]){
   tint.addColorStop(at,color);
  }
  p.fillStyle=tint;p.fillRect(0,0,448,418);
  function stroke(t,drift,color,size,alpha){
   p.beginPath();p.moveTo(x+(X-x)*t,y+(Y-y)*t);strand(t,drift);
   p.strokeStyle=color;p.globalAlpha=alpha;p.lineWidth=size;p.stroke();
  }
  // Deterministic spacing avoids flicker when the scene light changes.
  for(let i=-5;i*1.62<width+8;i++){
   const noise=Math.sin(i*7.13)*.5+.5, k=(i*1.62+.29*noise)/width;
   const drift=(i%3===0?-1:1)*(2.8+noise*3);
   stroke(k,drift,dark,.72,.29+.31*noise);
   stroke(k+.69/width,drift,'#eaffff',.57,.17+.29*noise);
  }
  for(const t of [0,1]){
   stroke(t,0,dark,7,.24);stroke(t,0,dark,3,.45);stroke(t,0,dark,1.2,.82);
  }
 }

 function draw(ctx,key,isAtlas){
  const frames=isAtlas?field[key]:[icons[key]];
  if(!frames)return;
  frames.forEach((shape,i)=>{
   if(!shape)return;
   ctx.save();ctx.translate(i*448,0);wrap(ctx,shape,colors[key]);ctx.restore();
  });
 }
 // Toy, electric, cursed and fusion reels already have coloured line.
 const reelPath=/(?:^|\/)rpg\/(angles\/field\/|art\/|gate\/|kingdom\/)(reelS\d|rainbowReel|blackKnightReel|knightReel)(?:-clean|-shop)?\.(?:webp|svg)(?:[?#].*)?$/;
 function paint(ctx,img){
  const match=reelPath.exec(img.currentSrc||img.src);
  if(match)draw(ctx,match[2],match[1]==='angles/field/');
 }

 // The shop, bag, market and reward cards display ordinary image tags.
 // Share one lossless thumbnail per skin for the lifetime of the page.
 const thumbs=new Map();
 document.addEventListener('load',({target:img})=>{
  if(img.tagName!=='IMG'||!img.isConnected)return;
  const src=img.src;
  if(!src||src.startsWith('blob:')||src.startsWith('data:'))return;
  const match=reelPath.exec(src);
  if(!match||match[1]==='angles/field/')return;
  const key=match[2];
  if(!thumbs.has(key)){
   const canvas=document.createElement('canvas');
   canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   const ctx=canvas.getContext('2d');
   if(!ctx||!canvas.toBlob)return;
   ctx.drawImage(img,0,0);draw(ctx,key,false);
   const url=new Promise(resolve=>canvas.toBlob(resolve))
    .then(blob=>blob&&URL.createObjectURL(blob))
    .catch(()=>null); // Keep the original icon if this browser cannot encode it.
   thumbs.set(key,url);
  }
  thumbs.get(key).then(url=>{
   if(url&&img.isConnected&&img.src===src)img.src=url+(src.endsWith('#s-grade')?'#s-grade':'');
  });
 },true);
 // Main lit braid tone, without the specular glint. Where the line is
 // baked into the painting use its lit midtone, or the inner drum for bare bait reels.
 const painted={
  toyS:'#3899df',toyB:'#489cd1',electricReel:'#739bc7',
  cursedReel:'#a787bc',fusionReel:'#51e4ed',crystalReel:'#41c8e4',mobidonReel:'#efb948',
  reelB0:'#cf5962',reelB1:'#629ad1',reelB2:'#868893',reelB3:'#d6ad59',reelB4:'#eac663',
  reelB5:'#bbbcc4',reelB6:'#9497a4',reelB7:'#727682',reelB8:'#bdc5d4',reelB9:'#868591',
 };
 function braid(art){
  const key=String(art||'toyS').replace(/High$/,'');
  return colors[key]?.[2]||painted[key]||null;
 }
 return {paint,braid};
})();
