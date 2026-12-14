// Poseidon. Artwork is in local coordinates, from the crown at y=0 to the
// waterline at y=550. Independent layers move as he rises and speaks.
const SeaGod=(()=>{
 const {sin,cos,min,max,abs,PI}=Math, tau=PI*2;
 const limit=v=>min(1,max(0,v)), ease=t=>t*t*(3-2*t);
 const ink='#051627', ivory='#fffbdc', cyan='#a8fffa';
 const yellow=['#ffec95','#fffcd0','#d38827','#733016','#f9bb51','#fff4a4','#ac5422'];
 const gold=['#844320','#f6b647','#fff3a4','#d38131','#6f361b','#ffcb63'];
 const pearl=['#fffbdc','#daeff1','#9cbdd1','#526882','#2d455f'];
 const blue=['#4feaee','#096887','#0d2d51','#061528'];
 function sequence(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 }
 function mix(gradient,colors){
  colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
  return gradient;
 }
 function ray(c,x,y,u,v,swatches){return mix(c.createLinearGradient(x,y,u,v),swatches)}
 function glow(c,x,y,rx,ry,colors){
  c.save();c.translate(x,y);c.scale(rx,ry);
  c.fillStyle=mix(c.createRadialGradient(0,0,0,0,0,1),colors);
  c.fillRect(-1,-1,2,2);c.restore();
 }
 function oval(c,x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill();
 }
 // Small absolute-path vocabulary works on both Canvas and OffscreenCanvas.
 function paint(c,fill,stroke,width=1){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 }
 function path(c,data,fill,stroke,width){
  const op=data.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g);
  c.beginPath();
  let i=0;
  const n=()=>Number(op[i++]);
  while(i<op.length){
   switch(op[i++]){
    case 'M':c.moveTo(n(),n());break;
    case 'L':c.lineTo(n(),n());break;
    case 'Q':c.quadraticCurveTo(n(),n(),n(),n());break;
    case 'C':c.bezierCurveTo(n(),n(),n(),n(),n(),n());break;
    case 'Z':c.closePath();break;
   }
  }
  paint(c,fill,stroke,width);
 }
 function sides(c,fn){
  for(const side of [-1,1]){c.save();c.scale(side,1);fn(side);c.restore()}
 }
 function gem(c,x,y,w,h,warm=false){
  const colors=warm?['#ffedaa','#ff9255','#fc2748','#891442','#310d35']:['#eafffb','#62f7f3','#04abc0','#11527f','#0c194e'];
  c.save();c.translate(x,y);c.scale(w/10,h/13);
  path(c,'M0 -15 L12 -3 L10 6 L0 16 L-10 6 L-12 -3 Z',ray(c,-10,-12,10,14,gold),ink,1);
  path(c,'M0 -12 L9 -3 L7 5 L0 13 L-7 5 L-9 -3 Z',ray(c,-5,-10,4,9,colors),'#41211d',1);
  path(c,'M0 -12 L-4 3 L-9 -3 Z M-4 3 L0 13 L-7 5 Z',colors[1]);
  path(c,'M0 -12 L4 -1 L9 -3 Z M0 13 L4 -1 L-4 3 Z',colors[3]);
  path(c,'M-4 3 L4 -1 L1 -6 Z M7 5 L0 13 L5 4 Z',colors[2]);
  oval(c,-3,-5,1.4,1.8,'white');c.restore();
 }
 // Swept ribbons taper along cubic centre lines. Multiple nested strands
 // preserve highlights and the hooked tips even on small displays.
 function curl(c,coords,width,shade,lit){
  const [x,y,a,b,d,e,m,n]=coords,pts=[];
  for(let i=0;i<=24;i++){
   const t=i/24,u=1-t;
   const dx=(a-x)*u*u+(d-a)*2*t*u+(m-d)*t*t,dy=(b-y)*u*u+(e-b)*2*t*u+(n-e)*t*t;
   const radius=width*(.4+.74*sin(PI*t))*(1-t*t)/max(.001,Math.hypot(dx,dy));
   pts.push([u*u*u*x+3*u*u*t*a+3*u*t*t*d+t*t*t*m,
     u*u*u*y+3*u*u*t*b+3*u*t*t*e+t*t*t*n,-dy*radius,dx*radius]);
  }
  function thread(lo,hi,fill,outline){
   c.beginPath();
   for(let j=0;j<pts.length*2;j++){
    const reverse=j>=pts.length;
    const [px,py,nx,ny]=pts[reverse?pts.length*2-1-j:j];
    const f=reverse?hi:lo;
    c.lineTo(px+nx*f,py+ny*f);
   }
   c.closePath();paint(c,fill,outline,1.1);
  }
  thread(-1,1,shade,'#09263cd9');thread(-.96,-.73,'#c1f9ff93');
  thread(-.44,.15,lit);thread(.26,.31,'#eafdff89');thread(.64,.92,'#1427415c');
 }
 function mantle(c){
  const pale=ray(c,20,135,185,370,pearl),deep=ray(c,40,120,230,370,['#f4fbef','#83c0ce','#334f6d','#203257','#0e253e']);
  const sea=ray(c,80,120,285,305,['#35608e','#1d3456','#172d47','#286670','#b3ffff']);
  sides(c,side=>{
   path(c,'M-3 128 Q70 82 125 174 Q176 271 289 219 C267 264 317 259 292 318 L320 402 L30 449 L-3 372 Z',sea,ink,4);
   const flow=[
    [72,132,168,125,139,235,238,152,14],
    [59,147,131,135,163,257,276,199,25],
    [120,180,169,224,238,249,274,169,8],
    [72,175,166,188,167,312,335,224,36],
    [125,214,234,298,290,228,314,210,7],
    [110,217,206,261,294,263,316,341,24],
    [88,170,163,201,168,303,261,314,32],
    [119,247,149,337,281,282,291,376,35],
    [61,159,163,168,92,278,226,342,41],
    [87,231,185,305,110,365,244,396,41],
    [49,233,90,308,145,396,253,389,29],
    [161,321,204,341,183,423,278,377,12],
    [66,278,80,431,154,379,181,454,37]
   ];
   if(side===-1)c.rotate(.029);
   flow.forEach((v,i)=>curl(c,v,v[8],i<7?sea:deep,i%3===1?'#e0fcfa95':'#9dd4eb55'));
   for(let i=0;i<4;i++)curl(c,[44+i*12,129+i*11,150,115,122+i*36,273,213+i*33,203+i*12],i%2?4:8,pale,'#ffffffa9');
  });
 }
 function torso(c){
  const brass=ray(c,30,343,118,555,gold);
  const metal=ray(c,16,358,33,604,blue);
  const chest=ray(c,12,351,86,566,['#102440','#105376','#1d8c95','#0a2548','#05243c']);
  sides(c,side=>{
   const dark=side===1;
   path(c,'M-1 231 L91 240 C88 338 151 305 319 357 Q417 425 447 606 L-1 606 Z',chest,ink,4);
   path(c,'M-1 239 L74 220 Q61 316 180 333 L-1 446 Z',ray(c,17,212,107,407,['#422538','#793733','#af634d','#e4ad7f','#452735']),ink,3);
   path(c,'M55 266 Q63 330 137 346 L92 352 L55 381 Z',dark?'#462735':'#824139');
   path(c,'M-1 404 Q157 366 211 403 Q270 441 264 582 L-1 603 Z',chest,ink,3);
   for(let row=0;row<9;row++){
    for(let col=0;col<5;col++){
     c.save();c.translate(col*45+(row%2)*22,595-20*row-col*6);c.rotate(-.15);
     path(c,'M-23 -6 L0 -19 L23 -6 Q20 7 0 16 Q-20 7 -23 -6 Z',ray(c,0,-11,3,15,['#071c37','#16637a','#218496','#091b36']),'#06132b',1.6);
     path(c,'M-17 1 Q-8 9 0 10 L15 7 L0 14 Z',col%3?'#6ed5d5':'#e0e5c0');c.restore();
    }
   }
   path(c,'M-3 438 Q76 401 191 328 L260 350 Q172 449 0 504 Z',brass,ink,4);
   path(c,'M3 450 L194 342 L227 356 Q144 431 19 472 Z',metal,'#784327',3);
   path(c,'M3 445 L183 347 L101 401 Z M36 483 Q148 433 236 369 Q170 434 36 483 Z',ivory);
   for(let j=0;j<6;j++){
    c.save();c.translate(52+23*j,435-13*j);c.rotate(-.52);
    path(c,'M-12 0 L0 -7 L12 0 L0 6 Z',j%2?brass:'#ffe197','#4f2b21',1.2);
    c.restore();
   }
   // Layered shell pauldrons
   for(let j=2;j>=0;j--){
    c.save();c.translate(166+23*j,306+j*70);c.rotate(.09*j);
    c.scale(1-.045*j,1-.05*j);
    const hue=ray(c,85,0,174,171,['#bafdf4','#2bbaac','#15728a','#0f4266','#131638','#183353']);
    const edge=ray(c,15,4,176,124,yellow);
    path(c,'M-12 56 Q14 14 37 10 C127 15 198 -20 235 -54 Q212 45 254 97 L266 118 Q175 97 58 183 Q-7 162 -12 56 Z',edge,ink,4.7);
    path(c,'M-1 57 Q19 27 39 22 Q155 25 220 -31 Q206 31 246 100 Q136 106 58 168 Q1 139 -1 57 Z',hue,ink,3);
    for(let k=0;k<6;k++){
     const ty=2+k*21,tx=203-22*k;
     path(c,'M20 51 Q127 '+(26+k*9)+' '+tx+' '+ty+' Q'+(tx-53)+' '+(ty+28)+' 29 79 Z',
       ray(c,15,32,tx,ty+28,['#102a47','#106c78','#adefe9','#175c79']),'#063045',2);
     path(c,'M51 52 L'+tx+' '+ty+' Q'+(tx-21)+' '+(ty+7)+' 51 52',k===0?ivory:'#bcfff173');
    }
    path(c,'M55 172 C113 77 164 87 261 111 Q143 95 59 188 Z',edge,'#35262d',3);
    path(c,'M60 173 Q111 111 221 108 Q129 95 60 173 Z','#fff1bf');
    path(c,'M-9 84 Q40 139 51 188 Q53 136 116 70 Q38 81 -9 56 Z',edge,ink,3);
    gem(c,43,83,17,25);
    c.restore();
   }
   // Collar band and central breastplate
   path(c,'M0 450 Q120 411 164 308 L179 322 Q150 438 0 485 Z',brass,ink,2);
   path(c,'M19 456 Q111 418 160 346 Q110 429 19 456',ivory);
   path(c,'M0 498 Q75 484 133 453 L91 518 L100 538 L0 559 Z',brass,ink,3);
   path(c,'M9 508 L110 471 L87 502 Q55 535 30 522 Z',metal,ink,2);
   path(c,'M19 518 L96 487 L78 507 Z',cyan);
   if(dark)path(c,'M267 332 L321 345 L394 495 L321 450 Z','#00163540');
  });
  gem(c,0,508,45,51);
  gem(c,0,508,29,33);
 }
 function face(c){
  const sideHair=ray(c,102,152,127,317,pearl);
  const skin=ray(c,-82,189,82,232,['#fff0b0','#e6a575','#cc815d','#ac5a47','#663844','#432d40']);
  const ridge=ray(c,-10,233,14,233,['#f1b579','#ffd297','#dc885c','#954938','#5e3134']);
  // Ears and cuffs
  sides(c,side=>{
   path(c,'M66 218 Q97 207 117 187 Q112 266 77 276 L59 256 Z',skin,ink,3);
   path(c,'M76 230 L108 206 L85 252 L82 232 Z','#612a30');
   path(c,'M77 226 L113 198 L96 218 Z',ivory);
   gem(c,90,265,7,14);
  });
  path(c,'M-84 211 Q-98 98 0 109 Q98 98 84 211 L71 268 L48 305 L17 327 L-17 327 L-48 305 L-71 268 Z',skin,ink,3);
  path(c,'M0 137 L64 130 L86 174 L73 232 L61 251 L34 275 L12 251 L20 239 L8 217 Z','#632e35a1');
  path(c,'M-64 190 L-38 153 L-20 183 L-11 206 Z','#fff5b95b');
  sides(c,side=>{
   const lit=side===-1;
   path(c,'M15 213 L60 189 L80 190 L65 223 L48 226 L27 237 L12 243 Z','#422138');
   path(c,'M10 208 L4 193 L30 160 L37 175 Z',lit?'#823d38':'#59293a');
   path(c,'M11 198 L18 173 L33 163 L18 187 Z',lit?'#ca7049':'#713135');
   path(c,'M25 226 Q42 237 68 216 L59 241 L38 247 L29 262 L15 247 Z',lit?'#eeaa77':'#ac5745');
   path(c,'M35 241 L69 218 L62 234 Z',lit?'#ffd69e':'#cf7756');
   path(c,'M43 247 L68 236 L48 265 L25 275 Z',lit?'#b86748':'#682533');
   path(c,'M20 244 L42 272 L38 277 L34 268 L12 248 Z',lit?'#8c4539':'#502334');
   path(c,'M12 251 Q25 255 31 272 L0 266 Z',lit?'#df9158':'#834037');
   path(c,'M5 263 L0 249 L4 246 L14 260 Z','#623239');
   path(c,'M28 229 Q41 236 58 225 M39 251 L53 244 M47 255 L55 248 M58 218 L71 211',null,'#572535',1.35);
   path(c,'M31 234 L44 234 L56 229 L45 236 Z',lit?'#fed297':'#bf6651');
   // Swept-back silver mane frames the temples.
   curl(c,[49,146,106,120,96,207,160,191],24,sideHair,'#f6f6e5');
   curl(c,[63,155,108,144,76,214,142,202],13,sideHair,'#def6e8');
   curl(c,[74,172,105,202,57,221,85,263],14,sideHair,'#c8e7ed');
   path(c,'M85 191 L69 221 L78 179 Z','#d2efe8');
   // Brows in layers with a severe downward slope.
   path(c,'M8 214 Q12 198 38 194 Q58 185 77 178 L67 196 L71 199 Q29 211 16 220 Z','#201624');
   path(c,'M12 207 L26 193 Q68 186 79 171 Q77 188 60 193 L72 190 L59 199 L32 201 L15 212 Z',ray(c,8,201,68,178,['#4d4050','#c4c2bc','#e0eff1','#fdf5ce']));
   path(c,'M35 198 Q69 183 71 181 L53 194 Z M25 194 L13 205 L39 192 Z','#fcf7dd');
  });
  // Bridge and nose
  path(c,'M-7 201 L-13 233 Q-27 242 -19 248 L-9 250 L0 256 L9 250 L19 248 Q26 242 13 233 L7 201 Z',ridge);
  path(c,'M-8 204 L-12 234 Q-20 235 -21 242 L-12 239 L-4 216 Z','#ffd593');
  path(c,'M-14 249 L-9 244 L6 244 L16 247 L0 256 Z','#5a2931');
  path(c,'M-10 243 L0 237 L10 243 L4 247 L-6 245 Z','#fac47d');
  path(c,'M-17 246 Q-13 241 -9 248 L-16 248 Z M17 246 Q13 241 9 248 L16 248 Z','#30111c');
  path(c,'M4 211 L8 235 L14 239 M7 202 L9 223 M-8 212 L-13 231',null,'#6d3434',1.25);
  path(c,'M-8 224 L-7 218 L-7 231 L-10 234 Z',ivory);
  // Base shading at the lips remains fixed when the jaw opens.
  path(c,'M-40 287 Q-28 263 0 267 Q28 263 40 287 L19 306 L-20 306 Z','#452131');
 }
 function beard(c){
  const shadow=ray(c,-92,252,24,421,['#e5f9f3','#6897ab','#344964','#0b243d','#33516b']);
  const silver=ray(c,-50,259,86,437,['#fcfaf4','#bfe1ea','#7295af','#426083','#203753']);
  const dove=ray(c,6,267,77,431,['#c3dfed','#7ca4b9','#2e4b6a','#517596','#b7eff4']);
  sides(c,side=>{
   const lit=side<0,white=lit?'#f8fffb':'#c8edfc';
   path(c,'M0 298 L42 272 L74 234 L85 317 Q112 352 85 391 Q76 421 0 461 L-1 387 Z',shadow,ink,3);
   const curls=[
    [75,222,89,309,110,305,153,267,14],
    [71,237,86,294,113,279,126,327,21],
    [76,241,70,305,123,315,143,310,24],
    [78,269,101,338,154,308,170,360,21],
    [76,252,60,327,119,323,135,367,28],
    [72,256,58,357,149,349,129,401,28],
    [57,263,73,365,116,315,93,404,29],
    [52,271,42,344,105,376,117,386,24],
    [54,280,51,361,100,390,66,420,27],
    [48,301,40,350,101,403,109,397,15],
    [35,317,28,366,89,393,63,450,24],
    [25,317,25,404,71,430,21,462,24],
    [7,318,16,371,44,379,8,418,18]
   ];
   curls.forEach((v,i)=>curl(c,v,v[8],i%4===0?shadow:lit?silver:dove,lit?'#e2f8ffbb':'#b3dfed8a'));
   path(c,'M29 299 Q73 282 70 233 Q80 271 73 281 L86 278 L80 300 L65 330 L68 301 Q42 328 39 365 Z',lit?silver:dove);
   path(c,'M48 294 L65 260 L59 283 L74 271 L60 309 L60 292 L50 312 Z',white);
   path(c,'M73 210 Q73 250 110 285 L87 269 L105 307 Q75 292 56 244 L65 256 Z',lit?silver:dove,'#263d56',1);
   path(c,'M73 222 L82 256 L92 271 L74 255 L85 283 L66 262 Z',white);
   path(c,'M75 252 Q88 276 107 282 L95 283 L100 292 Q82 280 75 252 Z','#6688a4');
   curl(c,[43,284,87,279,70,338,130,339],11,lit?silver:dove,'#e2f4f69c');
   curl(c,[43,318,52,338,65,334,76,351],10,lit?silver:dove,white);
  });
  curl(c,[0,313,-24,379,51,438,-8,479],31,silver,'#d8ebed');
  curl(c,[-7,323,-42,375,9,391,-22,445],16,shadow,'#f6fff9');
  curl(c,[7,308,-13,363,51,391,22,427],24,dove,'#f8fdffb8');
  curl(c,[0,338,-10,367,34,405,14,448],6,silver,'#f5fcffab');
  sides(c,side=>{
   const light=side<0?silver:dove;
   path(c,'M0 302 Q22 289 33 282 C66 307 74 339 66 361 Q51 335 45 335 Q56 347 53 364 Q37 334 21 331 L0 358 Z',light);
   path(c,'M9 310 Q25 301 30 294 Q48 309 55 330 Q31 310 26 309 L25 323 L7 346 Z',side<0?'#e6f8f6':'#93b6cc');
   path(c,'M26 303 Q29 329 11 354 L17 327 L4 334 Z','#426781');
   path(c,'M-1 297 L14 296 L28 287 L0 319 Z','#36536e');
   path(c,'M5 295 L26 291 L0 309 Z',side<0?'#f5fffd':'#c0ecef');
  });
  path(c,'M0 304 C-19 332 -7 365 9 376 Q4 357 17 340 L6 345 Q17 331 9 309 L5 320 Z',silver);
  path(c,'M-3 310 L-10 344 L-4 336 L-3 349 L1 335 L1 311 Z',ivory);
 }
 function whiskers(c){
  sides(c,side=>{
   const white=ray(c,12,254,45,318,side<0?pearl:['#eff1e9','#869fb7','#577996','#1a3856']);
   path(c,'M0 258 C33 239 45 306 99 261 Q77 302 45 291 Q66 322 87 299 Q64 332 40 299 L21 275 L0 267 Z',white,ink,1.5);
   path(c,'M0 259 Q15 250 41 273 L30 269 Q60 296 93 268 C44 307 30 261 0 259 Z',ivory);
   path(c,'M9 262 C40 266 46 303 87 281 Q67 297 34 276 L59 303 L20 271 Z','#d9eef2');
   path(c,'M7 263 Q26 267 43 291 L9 268 Z','#5c7290');
   path(c,'M0 255 L7 259 L3 267 L0 268 Z','#e3f2ef');
  });
 }
 function diadem(c){
  const brass=ray(c,8,3,39,209,yellow);
  const edge=ray(c,84,41,160,156,gold);
  const darkGold=ray(c,23,23,111,133,['#f7cf75','#764021','#a05924','#472722','#ffd86c']);
  sides(c,side=>{
   // Coral antlers with irregular lateral branches.
   path(c,'M70 168 Q114 103 91 39 Q111 57 112 78 Q140 45 138 14 Q155 47 131 84 Q154 62 169 65 Q147 78 133 113 Q177 92 183 72 Q188 99 157 115 Q132 132 123 161 Z',edge,ink,3.4);
   path(c,'M100 153 Q131 120 139 60 Q130 104 109 106 L99 67 L104 122 L90 143 Z',darkGold);
   path(c,'M113 89 Q140 52 139 22 Q150 58 113 89 Z M134 115 L164 101 L139 119 Z',ivory);
   path(c,'M40 124 Q69 90 61 40 L88 95 L102 88 L92 154 L72 185 Z',darkGold,ink,3);
   path(c,'M64 56 L74 120 L89 133 Z',ivory);
   // Dark turquoise cap beneath the gilded crest.
   path(c,'M-2 89 Q49 74 91 127 L78 178 L0 150 Z',ray(c,4,76,27,177,blue),ink,3);
   for(let j=0;j<5;j++){
    c.save();c.translate(j*12,92+j*5);c.rotate(j*.09-.2);
    path(c,'M0 33 Q9 -11 0 -35 Q24 -3 9 36 Z',brass,'#70331d',1);
    c.restore();
   }
   // Ribbed brow shaped like a cresting wave.
   path(c,'M0 197 L-2 128 Q55 100 106 129 L142 104 L101 162 L88 162 L74 181 Q69 153 0 197 Z',brass,ink,3.5);
   path(c,'M3 159 Q71 119 119 138 L85 154 Q32 157 1 188 Z',ray(c,30,121,72,158,['#138a93','#05365a','#011526']),'#855125',1.8);
   path(c,'M10 181 Q45 151 91 154 L69 158 Q32 170 10 181 Z M84 133 L108 132 L136 112 L103 140 Z',ivory);
   for(let j=0;j<4;j++){
    c.save();c.translate(27+j*16,155-7*j+1.6*j*j);c.rotate(.23);
    path(c,'M-9 2 L1 5 L10 -6 L1 -3 Z','#b6d5bd');c.restore();
   }
   path(c,'M73 162 Q97 153 112 110 Q130 142 103 165 L91 199 L80 167 Z',edge,ink,2);
   gem(c,94,156,10,14);
   // Three central ivory fins and pearl studs.
   path(c,'M4 172 C52 147 33 68 41 20 Q44 79 74 91 L49 94 Q86 139 15 177 Z',brass,ink,2.7);
   path(c,'M25 157 Q59 121 42 64 L40 94 L29 128 Z',darkGold);
   path(c,'M16 161 Q47 148 56 119 Q55 146 16 161 Z M40 35 Q46 83 63 88 L49 88 Z',ivory);
   gem(c,47,120,9,13);
  });
  path(c,'M0 1 C7 61 21 77 38 89 L22 96 L30 141 L0 198 L-30 141 L-22 96 L-38 89 Q-7 65 0 1 Z',brass,ink,3);
  path(c,'M0 7 L1 162 L-14 99 L-26 90 Z',ivory);
  path(c,'M0 7 L9 93 L26 87 L10 133 L0 172 Z',darkGold);
  gem(c,0,130,22,35);gem(c,0,175,6,9,true);
 }
 function mask(c){face(c);diadem(c)}
 function gaze(c,t,speaking,attack,reduced){
  const pulse=reduced?.8:.8+.12*sin(8*t);
  sides(c,()=>{
   glow(c,36,215,55,23,['#ff481a','#fe270ab2','#a6000000']);
   path(c,'M15 217 Q30 208 61 207 L50 220 L26 222 Z','#78181d','#210e1f',2);
   path(c,'M17 217 L58 209 Q48 226 20 219 Z','#ff351b');
   path(c,'M23 217 L54 211 Q45 222 23 218 Z','#ffffc7');
   glow(c,37,215,28+attack*22,10+attack*9,['#ffefc2','#ff6c3877','#ff100000']);
   oval(c,38,215,2.6,4,'#fffde5');
   c.save();c.globalAlpha*=pulse;
   glow(c,44,215,54+attack*45,2.5,['#ffffbd','#ff4d2075','#f6000000']);
   c.restore();
  });
  // The upper lip remains still. The lower lip and jaw move in phase.
  c.save();c.translate(0,275);c.scale(1,1+speaking*3.2+attack*1.3);
  path(c,'M-31 5 Q-16 -4 0 -2 Q17 -4 31 5 Q0 7 -31 5 Z','#170b18');
  path(c,'M-23 2 Q-11 -3 0 -1 Q12 -3 23 2 Q0 0 -23 2 Z','#ffefce');
  path(c,'M-19 5 Q-2 2 17 5 Q-3 7 -19 5 Z','#c45153');
  path(c,'M-18 6 Q0 7 18 6 Q0 9 -18 6 Z','#d38e6c');
  c.restore();
 }
 // The foreground swells outward from the shoulders. Spray follows
 // deterministic ballistic paths rather than random frame-to-frame noise.
 function surf(c,t,reach,rise,attack,reduced){
  const random=sequence(71),power=attack+sin(PI*rise)*.86;
  for(let j=0;j<3;j++){
   const base=j*12-7;
   const amplitude=10+5*j+power*28;
   const color=ray(c,0,base-amplitude*2,0,base+49,['#eaffff','#67dbe4','#258ead','#064768','#00325900']);
   const wave=x=>{
    const q=min(1,abs(x)/reach),theta=q*12-3*t+j;
    const peak=max(0,sin(theta*.6))**4;
    return base+(sin(theta)+.67*sin(1.9*theta+j)+.3*sin(t*6+x*.3)+.1*cos(t*7+x)) * (4+j*1.5)
      -amplitude*peak*(.4+q)*sin(PI*q)-22*q**7;
   };
   const start=-reach*(1+j*.08),step=-start/88;
   c.beginPath();
   for(let i=0;i<=176;i++){
    const x=start+step*i, edge=limit((abs(x/start)-.86)*7.15);
    c.lineTo(x,wave(x)*(1-edge)+(base+48)*edge);
   }
   c.lineTo(-start,base+48);c.lineTo(start,base+48);c.closePath();paint(c,color);
   for(let i=0;i<34;i++){
    const x=(random()*1.5-.775)*reach,w=12+random()*54;
    c.beginPath();
    for(let k=0;k<7;k++){const v=x+w*k/6;c.lineTo(v,wave(v)+1)}
    paint(c,null,i%2?'#dcffffce':'#96faffc2',.9+random()*2.4);
   }
  }
  const jet=44+power*115;
  for(let i=0;i<160;i++){
   const speed=.4+random()*.7,u=(t*speed+random())%1;
   const dir=i%2?1:-1;
   const source=(.04+random()*.69)*reach;
   const vx=57+random()*180;
   const y=jet*(.45+random()*.9)*4*u*(u-1)+9;
   const x=dir*(source+u*vx);
   const r=random()*3+.62;
   if(reduced&&i%3)continue;
   c.fillStyle=i%3?'#c3fbffe3':'#4ccae4b8';
   c.beginPath();c.ellipse(x,y,r*.6,r*(.95+2.2*abs(2*u-1)),Math.atan2(dir*vx,(1-2*u)*4*jet),0,tau);c.fill();
  }
  for(let j=0;j<55;j++){
   const a=random()*2-1;
   const x=reach*a, y=8+65*((random()+t*.35)%1);
   const len=4+random()**2*58;
   oval(c,x,y,len,random()*1.4+.3,j%3?'#9be9fb93':'#d9ffffb1');
  }
 }
 function bolt(c,start,end,t,attack,reduced){
  const rnd=sequence(785+(reduced?0:Math.floor(t*8))*17);
  c.save();c.globalAlpha*=min(1,attack*1.3)*(reduced?.45:.83+.16*sin(t*30));
  for(const side of [-1,1]){
   const line=[];
   for(let j=0;j<=15;j++){
    const p=j/15;
    line.push([side*(start*(1-p)+end*p+(rnd()-.5)*115),-250+620*p]);
   }
   c.beginPath();
   line.forEach(([x,y],i)=>{
    c.lineTo(x,y);
    if(i%4===2){
     for(let k=1;k<=4;k++)c.lineTo(x+side*(k*27+rnd()*31),y+k*(18+rnd()*14));
     c.moveTo(x,y);
    }
   });
   paint(c,null,'#7ee2ff45',20);paint(c,null,'#9ff3ff91',8);paint(c,null,'#f4ffff',2.6);
  }
  c.restore();
 }
 const layers={
  hair:[mantle,-347,68,694,403],
  body:[torso,-470,208,940,411],
  mask:[mask,-200,-8,400,353],
  jaw:[beard,-180,202,360,290],
  lip:[whiskers,-110,244,220,82]
 };
 const cache=new Map();
 function drawLayer(c,key){
  const [paintLayer,x,y,w,h]=layers[key];
  if(!cache.has(key)){
   let surface;
   if(typeof document!=='undefined'&&document.createElement)surface=document.createElement('canvas');
   else if(typeof OffscreenCanvas!=='undefined')surface=new OffscreenCanvas(1,1);
   if(surface?.getContext){
    // Keep all five cached textures below 1.5 megapixels in total.
    const density=1.25;
    surface.width=Math.ceil(w*density);surface.height=Math.ceil(h*density);
    const g=surface.getContext('2d');
    if(g?.scale&&g.translate&&g.createLinearGradient){
     g.scale(surface.width/w,surface.height/h);g.translate(-x,-y);g.lineCap=g.lineJoin='round';
     paintLayer(g);cache.set(key,surface);
    }
   }
  }
  if(cache.has(key))c.drawImage(cache.get(key),x,y,w,h);
  else paintLayer(c);
 }
 function draw(c,w,h,timeSeconds,opts={}){
  const reduced=!!opts.reduced;
  const rise=limit(opts.rise??1),attack=limit(opts.attack??0);
  const speak=limit(opts.speak??0),opacity=limit(opts.opacity??1);
  if(!(w>0&&h>0&&opacity>0&&rise>0))return;
  const t=reduced?.3:max(0,timeSeconds||0);
  const progress=ease(rise), heave=sin(t*2.62)+.42*sin(4.21*t);
  const talking=speak*(.24+.76*abs(sin(t*11.2+.82*sin(t*5.2)))*(.82+.18*cos(t*2)));
  const s=min(h/1000,w/462)*(.33+.67*progress)*(1+.085*attack);
  const surface=h*(.48+.17*progress),height=550*ease(min(1,rise*1.26));
  c.save();c.lineCap=c.lineJoin='round';
  c.globalAlpha*=opacity*min(1,6*rise);
  c.translate(w*.5,surface);c.scale(s,s);
  const reach=min(w/(2*s)+20,520);
  c.save();c.translate(0,-height);
  if(attack>.01)bolt(c,341,176,t,attack,reduced);
  glow(c,0,246,426,401,['#ccffffe3','#72dbf975','#43deec00']);
  c.restore();
  // The body emerges through a stationary plane. Water covers the seam.
  c.save();c.beginPath();c.rect(-520,-720,1040,738);c.clip();
  c.translate(0,-height+heave*4+attack*10);
  c.save();c.rotate(.027*sin(t*1.7));drawLayer(c,'hair');c.restore();
  c.save();c.translate(0,-3*sin(t*2)-7*attack);drawLayer(c,'body');c.restore();
  c.save();
  c.translate(0,288+3*sin(2*t+.5)-11*speak+8*attack);
  c.rotate(.008*sin(2.67*t)+speak*.017);c.scale(1+.053*attack,1+.053*attack);c.translate(0,-288);
  drawLayer(c,'mask');
  c.save();c.translate(0,296+talking*13+attack*4);
  c.rotate(.032*sin(3*t)+.015*sin(5*t)-.05*attack);
  c.translate(0,-296);drawLayer(c,'jaw');c.restore();
  gaze(c,t,talking,attack,reduced);
  drawLayer(c,'lip');
  glow(c,0,129,34,43,['#93fffd79','#58ffff00']);
  c.restore();
  c.restore();
  surf(c,t,reach,rise,attack,reduced);
  c.restore();
 }
 return {draw};
})();
