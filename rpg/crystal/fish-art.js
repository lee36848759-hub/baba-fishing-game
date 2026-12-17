// Right-facing glass portraits. The first 15 anatomies each have four fin,
// tail and colour morphs. The last entry is the glass whale, in its own pose.
const crystalFishPortrait=(()=>{
 const shapes=[
  // jaw x,y, eye x,y, dorsal and ventral limits, tail root x,y, body
  [470,160,398,123,57,237,135,151,'M135 137C209 133 207 59 301 57Q361 48 401 89L450 144 473 154 470 166 449 171C413 206 384 245 284 234S202 162 135 165Z'],
  [487,159,414,130,71,228,117,156,'M116 143C189 137 235 65 328 72Q405 72 439 109L488 151 483 166Q457 174 431 200C330 272 200 178 116 167Z'],
  [485,155,412,124,83,221,128,157,'M127 145Q186 146 231 108C289 76 361 80 389 88L409 104 437 94 444 123 482 144 457 161 490 158Q476 196 391 211C265 247 209 171 125 167Z'],
  [468,134,405,112,58,252,135,157,'M135 146C210 141 192 49 327 59C409 63 430 107 445 121L467 126 470 142 451 151C438 222 382 267 281 249S216 165 135 170Z'],
  [488,143,430,131,118,185,98,159,'M96 151C185 152 270 110 406 118Q450 115 489 139L480 153C395 218 222 161 96 167Z'],
  [478,140,414,127,85,218,146,158,'M144 142C204 133 224 80 334 85Q410 90 458 128L479 134 473 150Q437 155 425 179C335 267 206 168 145 174Z'],
  [378,154,338,146,117,186,88,165,'M87 156Q184 130 234 123C306 107 345 130 375 142L493 125 494 130 380 154 398 158Q340 205 181 176L87 173Z'],
  [490,145,426,132,86,217,95,156,'M94 149C192 135 316 24 492 140L486 155Q346 272 180 177L94 163Z'],
  [483,130,389,134,86,247,119,185,'M119 171C193 161 226 58 352 93Q385 101 410 119L440 144 485 114 479 141Q468 188 417 218C306 291 206 204 119 199Z'],
  [483,131,415,118,90,205,120,170,'M117 158Q179 158 232 120C282 87 339 106 381 96L427 83 421 105 472 121 483 128 480 141 445 148C385 193 354 185 271 197S169 175 120 182Z'],
  [489,118,445,111,92,221,40,185,'M20 190C128 109 175 257 270 157C347 75 457 84 479 107L493 117 480 133C342 125 374 167 284 205C185 250 122 139 20 198Z'],
  [449,177,395,146,109,196,122,150,'M122 139Q225 115 331 110Q400 107 494 152L492 160 450 165 444 181C370 203 209 183 122 160Z'],
  [474,157,419,134,104,208,208,164,'M118 161Q208 156 283 118C322 90 406 113 441 133L478 121 465 147 482 164 479 183 450 180C390 225 304 196 232 176L117 169Z'],
  [457,174,423,142,106,202,104,156,'M102 146C168 136 241 93 365 109Q457 120 495 147L491 157 454 161 461 174C402 206 302 209 255 193L104 166Z'],
  [483,163,421,130,83,225,126,165,'M125 143C212 137 255 78 386 87Q423 91 453 121L485 152 462 159 485 168 473 190Q425 226 340 223Q231 217 129 183Z'],
  [495,142,378,151,72,211,114,116,'M103 103C158 157 232 71 355 72C424 72 477 85 495 118Q503 130 495 142Q504 151 488 167C455 212 378 220 281 204C180 188 146 157 103 127Z']
 ];
 const hues=[
  ['#034d97','#00def8','#98fff0','#ace1ff'],['#6320a4','#f772e4','#ffddd7','#9eb2ff'],
  ['#9c451d','#ffae34','#fff9a1','#ff8774'],['#355398','#9dbaff','#fffdea','#83fff2'],
  ['#055f71','#1bd9ae','#adefff','#eaff9b'],['#84286f','#ff6895','#ffd6ac','#b8a2ff'],
  ['#935218','#f4d635','#fff8c5','#8dfbf4'],['#3b388f','#8980fc','#fff9ec','#7afaff']
 ];
 const ice='#edffff',shadow='#04376d',glass='url(#glass)',veil='url(#veil)';
 const p=(d,fill='none',stroke='none',width=1,opacity=1)=>
  '<path d="'+d+'" fill="'+fill+'"'+(stroke==='none'?'':' stroke="'+stroke+'" stroke-width="'+width+'"')+(opacity===1?'':' opacity="'+opacity+'"')+'/>';
 const circ=(x,y,r,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
 const line=(d,w=1,o=1,c=ice)=>p(d,'none',c,w,o);
 const shine=(x,y,s)=>'<use xlink:href="#spark" transform="translate('+x+' '+y+') scale('+s+')"/>';
 const coat=(d,f)=>
  p(d,'none','#063058',4,.8)+p(d,f,ice,1.45);
 function paint(index){
  const boss=index===60,f=boss?15:Math.floor(index/4),v=index%4;
  const [mx,my,ex,ey,backY,bellyY,tx,ty,outline]=shapes[f];
  const mid=Math.round((backY+bellyY)/2);
  // Keep the jaw and tail joints in place. Rose fish are slender and the
  // golden relatives are deeper bodied. The ribbonfish has its own S-curve.
  const depth=f===10||boss?0:[0,-.21,.26,.09][v];
  const top=Math.round(backY+(backY-mid)*depth);
  const low=Math.round(bellyY+(bellyY-mid)*depth);
  const body=outline.replace(/(\d+) (\d+)/g,(_,x,y)=>{
   const weight=Math.min(1,Math.max(0,(x-tx)/76),Math.max(0,(ex-x)/76));
   return x+' '+Math.round(+y+(y-mid)*weight*depth);
  });
  const [dark,tint,light,flash]=boss?['#143d98','#4ac5ff','#c2ffff','#efaaff']:hues[(f%2)*4+v];
  let seed=79+index*731;
  const rand=n=>{seed=(seed*16807)%2147483647;return Math.floor(seed*n/2147483647)};
  const grad=(id,stops,axis='x2="0" y2="1"')=>'<linearGradient id="'+id+'" '+axis+'>'+stops.map(([pos,col,a=1])=>
   '<stop offset="'+pos+'%" stop-color="'+col+'" stop-opacity="'+a+'"/>').join('')+'</linearGradient>';
  const defs='<defs>'+
   grad('glass',[[0,ice,.95],[6,tint,.91],[20,dark,.75],[38,flash,.42],[50,light,.19],[64,tint,.34],[83,light,.82],[93,ice,.84],[100,dark,.93]])+
   grad('veil',[[0,dark,.84],[24,tint,.76],[47,light,.3],[66,flash,.68],[89,dark,.77],[100,tint,.7]],'x2="1" y2=".4"')+
   grad('iris',[[0,ice],[34,flash],[48,dark],[76,tint],[100,light]])+
   '<radialGradient id="halo"><stop stop-color="white"/><stop offset=".4" stop-color="'+light+'" stop-opacity=".75"/><stop offset="1" stop-color="'+tint+'" stop-opacity="0"/></radialGradient>'+
   '<g id="spark">'+circ(0,0,19,'url(#halo)')+p('M0 -22L2 -3 16 0 2 2 0 22 -2 2 -16 0 -2 -3Z','white')+'</g>'+
   '<clipPath id="fish"><path d="'+body+'"/></clipPath></defs>';
  // The articulated fins are separate from the body so an overlapping section
  // refracts twice. Each fan has a glass rim and alternating narrow rays.
  const fan=(x,y,points)=>{
   const root='M'+x+' '+y;
   let facets='',rays='';
   for(let k=0;k<points.length;k++){
    const a=points[k],b=points[k+1];
    rays+=root+'L'+a.join(' ');
    if(b&&k%2===0)facets+=root+'L'+a.join(' ')+' '+b.join(' ')+'Z';
   }
   return coat(root+'L'+points.map(a=>a.join(' ')).join(' ')+'Z',veil)+p(facets,light,'none',1,.4)+line(rays,1.3,.84);
  };
  const jewel=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+
   p('M0 -13L8 -5 9 3 0 14 -9 3 -8 -5Z',dark,ice,1.8)+p('M0 -13L0 4 -8 -5Z',ice)+p('M0 -13L8 -5 0 4Z',flash)+
   p('M0 4L9 3 0 14Z',tint)+p('M0 4L-9 3 0 14Z',light)+'</g>';
  let back='',front='',facets='',pattern='',details='';
  // The caudal lobe spread and notch control the swimming silhouette.
  if(![10,12,15].includes(f)){
   const shark=f===13,swift=[6,7].includes(f),fork=swift||shark;
   const t=ty-[7,0,-4,4][v],h=(fork?86:[3,8,14].includes(f)?46:65)+[3,16,-4,10][v];
   const near=fork?tx-31:v===1?53:v===2?25:38;
   const upper=shark?23:t-h,lower=f===4?270:t+h;
   const root=tx+12;
   const tip=shark?14:swift?16:24;
   back+=fan(root,ty,v===3&&!fork?[
    [tx-9,ty-18],[47,upper+5],[16,upper-9],[39,upper+19],[62,t-13],[43,t-10],
    [26,t],[43,t+10],[62,t+13],[39,lower-19],[16,lower+9],[47,lower-5],[tx-9,ty+18]
   ]:v===2&&!fork?[
    [tx-12,ty-13],[53,upper+9],[28,upper],[29,t-22],[12,t-15],
    [10,t+13],[28,t+28],[28,lower],[65,lower-12],[tx-10,ty+16]
   ]:[
    [tx-24,ty-18],[tip+38,upper+15],[tip,upper],[near-9,Math.round((upper+t)/2)],
    [near,t],[near-8,Math.round((lower+t)/2)],[tip+(shark?29:4),lower],[tip+32,lower-9],[tx-20,ty+18]]);
   if(v===1){
    back+=line('M'+(root-19)+' '+(ty-8)+'Q42 '+upper+' 11 '+(upper+9)+' M'+(root-13)+' '+(ty+6)+'Q52 '+lower+' 16 '+(lower+4),2.4,.94,light);
   }
   if(f===14)back+=fan(127,162,[[47,132],[16,145],[9,158],[13,180],[55,188]]);
  }
  const delta=[0,11,-7,17][v];
  if(f===0){
   back+=fan(308,97,[[330,64],[288,27],[225,18],[131,32+delta],[194,45],[209,72],[213,109],[199,135]]);
   back+=fan(342,202,[[297,257],[211,277],[124,286-delta],[196,247],[208,206],[182,175]]);
   details+=line('M327 210Q266 264 130 281M323 210Q255 269 165 290',2,.97,ice);
  }else if(f===2){
   for(let j=0;j<11;j++){
    const x=180+j*20,y=j<4?151-j*10:111;
    const a=x-95+j*10,b=18+rand(32)+Math.max(0,4-j)*9;
    back+=fan(x,y,[[a,b],[a+12,b+39],[x+27,y-4]]);
   }
   front+=fan(351,156,[[249,127],[172,120],[213,161],[129,153],[193,182],[98,222],[193,208],[143,266],[221,229],[208,281],[253,222],[267,267],[299,210]]);
  }else if(f===3){
   back+=fan(215,123,[[144,74],[153,55],[197,48],[212,86]]);
   back+=fan(219,180,[[146,201],[173,233],[197,231]]);
   for(let k=0;k<18;k++){
    const angle=(k+3)*.256,x=315+Math.round(106*Math.cos(angle)),y=153+Math.round(87*Math.sin(angle));
    const d=119+rand(18);
    back+=p('M'+(x-13)+' '+y+'L'+(315+Math.round(d*1.13*Math.cos(angle)))+' '+(153+Math.round(d*Math.sin(angle)))+' '+(x+12)+' '+(y+5)+'Z',veil,light,1.8);
   }
  }else if(f===4){
   back+=fan(344,140,[[303,76],[212,39-delta],[112+delta*3,27],[32+delta*3,37-delta],[117,69],[65+delta*3,71],[150,93],[221,125]]);
   front+=fan(350,163,[[281,163],[178,180],[52+delta*4,223],[118+delta*2,224],[91+delta*4,248],[147+delta*2,240],[131+delta*2,265+delta],[220,249+delta],[283,233],[330,201]]);
  }else if(f===5){
   back+=fan(305,120,[[323,75],[282,44-delta],[240,34],[142,51],[196,68],[171,88],[199,104],[169,131]]);
   back+=fan(292,201,[[248,237],[148,267+delta],[190,228],[125,237],[183,178]]);
   front+=line('M457 149Q454 209 395 197M467 151Q478 172 453 194',2.4,.98,light);
  }else if(f===6){
   back+=fan(311,141,[[320,105],[297,47],[267,27-delta],[242,49],[211,23],[183,55],[155,41],[132,75],[106,70],[111,114],[91,146],[136,165]]);
   front+=line('M377 144L491 126',2,.96);
  }else if(f===7||f===13){
   back+=coat(f===13?'M219 122Q223 85 178 21Q272 34 299 115Z':'M239 110Q264 93 220 29Q309 48 324 95Z',veil);
   back+=fan(196,141,[[195,106],[140-delta,89],[166,112],[120,147]]);
   back+=fan(224,178,[[151,177],[149,233+delta],[213,208]]);
   if(f===13)for(let j=0;j<5;j++)details+=line('M'+(364-j*10)+' 137q-9 13 -2 31',3,.87,dark);
   else for(let j=0;j<5;j++)back+=fan(114+j*20,157,[[108+j*20,132-j*4],[136+j*20,149-j*3]]);
  }else if(f===8){
   back+=fan(280,125,[[288,85],[241,37+delta],[225,63],[178,45],[172,86],[133,81],[144,121],[105,138],[153,185]]);
   back+=line('M371 112C314 -6 465 -4 455 67',6,.94,dark)+line('M371 112C314 -6 465 -4 455 67',3,.95);
   back+=circ(455,67,33,'url(#halo)')+jewel(455,67,1.35)+shine(450,61,.78);
   front+=p('M414 151L481 120 463 176 420 192 377 183Z',dark,ice,2,.89);
   for(let i=0;i<7;i++)front+=p('M'+(407+10*i)+' '+(155-4*i)+'l5 '+(17+rand(11))+' 5 -22Z',ice);
   for(let i=0;i<6;i++)front+=p('M'+(390+13*i)+' '+(184-i)+'l6 -18 5 17Z',light);
  }else if(f===9||f===10){
   for(let j=0;j<13;j++){
    const x=(f===10?198:144)+j*20,y=f===10?Math.round(166+45*Math.cos(j*.31)):Math.round(145+34*Math.cos(j*.3));
    const h=31+rand(32)+delta;
    back+=p('M'+x+' '+y+'l-44 -'+h+' 39 '+(h-30)+' 27 33Z',veil,ice,1.5);
   }
   back+=fan(411,114,[[387,61],[330,19+delta],[405,63],[384,35],[423,61],[431,97]]);
   if(f===9){
    front+=line('M465 144C500 194 386 252 348 208Q279 185 255 254M461 145Q502 216 413 232',2.4,.9,light);
    front+=jewel(255,254,.61);
   }else{
    front+=line('M402 123Q403 180 360 228T'+(267-delta*5)+' 258M414 123Q421 192 358 242',3,.9,light);
    if(v===1||v===3)front+=line('M410 126C378 263 264 275 190 240',3,.93,flash);
    if(v===2||v===3)back+=fan(387,100,[[283,47],[261,28],[318,49],[308,21],[349,56],[368,41]]);
   }
  }else if(f===11){
   back+=fan(218,138,[[199,94],[153,56+delta],[148,102],[118,136]]);
   details+=line('M439 176L410 214M425 181L397 216M416 184L390 215',2,.98,light);
   for(let i=0;i<9;i++)back+=jewel(180+i*24,130-Math.round(23*Math.sin(i*.29)),1+rand(8)/10);
  }else if(f===12){
   back+=line('M301 157C184 210 100 115 12 172',9,.85,dark)+line('M301 157C184 210 100 115 12 172',4,.98,ice);
   back+=fan(374,145,[[392,111],[343,52],[297,34],[182-delta*6,12+delta],[218-delta*3,48],[229-delta*2,79],[166,137],[136,166],[243,176]]);
   front+=fan(384,162,[[243,152],[152,173],[229-delta*3,218],[185-delta*3,252],[107-delta*4,276],[235,286-delta],[326,251],[367,208]]);
  }else if(f===14){
   back+=fan(287,126,[[278,74],[235,33-delta],[183,55],[181,93],[215,137]]);
   back+=fan(182,144,[[157,81],[111,87],[109,110],[145,152]]);
   back+=fan(241,193,[[176,205],[135,230],[156,258],[209,246],[221,224]]);
  }else if(boss){
   back+=coat('M131 114Q106 70 108 17C86 26 55 52 62 91Q25 91 8 138Q52 134 73 144Q99 142 131 114Z',glass);
   back+=line('M62 91L127 116M105 24L78 82 105 114 23 126',2);
   back+=fan(323,170,[[295,182],[287,212],[374,252],[406,241],[352,199]]);
   back+=coat('M153 122Q169 92 143 72Q179 73 206 115Z',veil);
   for(let j=0;j<7;j++)back+=jewel(205+j*22,104-Math.round(28*Math.sin(j*.32)),j===4?2.7:1.2+j%2*.65);
   front+=coat('M325 161C251 157 180 211 125 243L161 247 145 259 181 257 165 271Q244 262 309 209L335 176Z',glass);
   front+=line('M319 177Q239 198 147 241M304 190Q237 236 182 257M244 208L249 231 211 232',2.5,.83);
   details+=p('M500 141Q428 168 389 155T260 159Q330 270 495 182Z',light,'none',1,.45);
   for(let j=0;j<15;j++)details+=line('M'+(293+j*13)+' 156q20 '+(22+j%3)+' '+(5+Math.floor(j*1.8))+' 61',2,.84);
   details+=line('M496 142Q432 166 389 154',5,.97,shadow)+line('M495 139Q432 163 389 151',2);
   for(let j=0;j<7;j++)details+=circ(414+j*10,115+Math.round(j*1.5),2+(j%2),ice);
   front+=shine(293,39,1.6)+shine(90,61,.8)+shine(221,234,1.2);
  }else back+=fan(337,91,[[347,78],[309,24+delta],[282,51],[242,42],[228,68],[189,63],[147,140]]);
  // Draw a cut gemstone from irregular, connected planes. The broad middle
  // planes remain translucent so the water shows through the catch.
  let x=0,k=0,a=0,y=mid;
  const planes=[dark,ice,tint,light,flash,'#f7ffff'];
  while(x<512){
   const nx=x+32+rand(46),na=nx-24+rand(42),ny=mid-17+rand(34);
   facets+=p('M'+x+' '+y+'L'+a+' '+top+' '+na+' '+top+'Z',planes[rand(5)],'none',1,.29)+
    p('M'+x+' '+y+'L'+na+' '+top+' '+nx+' '+ny+'Z',planes[rand(6)],'none',1,.30)+
    p('M'+x+' '+y+'L'+(na-12)+' '+low+' '+nx+' '+ny+'Z',planes[rand(6)],'none',1,.32)+
    p('M'+a+' '+low+'L'+x+' '+y+' '+(na-12)+' '+low+'Z',planes[rand(5)],'none',1,.22);
   facets+=line('M'+a+' '+top+'L'+x+' '+y+' '+nx+' '+ny+' '+na+' '+top+'M'+x+' '+y+'L'+(na-12)+' '+low,1.7,.65);
   if(k++%2)facets+=shine(x,y,.4+rand(5)/10);
   a=na;x=nx;y=ny;
  }
  if(v===1||f===2||f===0){
   for(let j=0;j<5;j++)pattern+=p('M'+(ex-30-j*51)+' '+top+'q-53 65 -12 '+(low-top)+'l17 -3q-34 -85 21 -'+(low-top)+'Z',dark,light,1.5,.52);
  }
  if(v===2||f===11||f===14||boss){
   for(let j=0;j<8;j++)pattern+=jewel(ex-66-j*28,mid+Math.round(Math.cos(j*.54)*8),j%2?.73:1);
  }
  if(v===3||v===0){
   let spots='';
   for(let j=0;j<24;j++){
    const u=tx+rand(ex-tx),z=top+rand(low-top),size=1+rand(4);
    spots+='M'+u+' '+z+'l'+size+' -'+size+' '+size+' '+size+' -'+size+' '+size+'Z';
   }
   pattern+=p(spots,ice,tint,1,.9);
  }
  if(!boss&&f!==12){
   const gx=ex-(f===6?30:49);
   details+=line('M'+gx+' '+(ey-25)+'q-'+(f===13?10:34)+' 34 4 '+(low-ey+18),4,.68,dark)+
    line('M'+(gx+4)+' '+(ey-25)+'q-'+(f===13?10:34)+' 34 4 '+(low-ey+18),2,.95);
   if(f!==8)details+=line('M'+mx+' '+my+'l-20 1 -20 -5',3,.84,shadow);
   if(![2,4,10].includes(f)){
    const sy=Math.round((ey+low)/2)-4,h=[0,5,8].includes(f)?48:68;
    front+=fan(gx,sy,v===1?[
     [gx-35,sy-9],[gx-175,sy+h-9],[gx-93,sy+h-27],[gx-124,sy+h],[gx-58,sy+33],[gx-25,sy+22]
    ]:v===2?[
     [gx-36,sy-13],[gx-93,sy+12],[gx-102,sy+33],[gx-73,sy+h-2],[gx-44,sy+h-6],[gx-14,sy+20]
    ]:v===3?[
     [gx-48,sy-7],[gx-145,sy+18],[gx-96,sy+19],[gx-126,sy+47],[gx-74,sy+33],[gx-89,sy+h],[gx-27,sy+28]
    ]:[[gx-40,sy-8],[gx-120,sy+h-24],[gx-89,sy+h-13],[gx-72,sy+h],[gx-26,sy+29]]);
   }
  }
  const r=boss?7:[6,7,10,11,12,13].includes(f)?9:f===3||f===8?20:14;
  const eye=circ(ex,ey,r+3,ice)+circ(ex,ey,r+1,shadow)+circ(ex,ey,r-1,'url(#iris)')+circ(ex+1,ey,r*.62,'#061537')+circ(ex+3,ey-r*.31,r*.25,'white')+
   line('M'+(ex-r-8)+' '+(ey-r-10)+'l'+(r+8)+' 3 '+(r+13)+' 10',3,.96);
  const contour=line(body,11,.38,light)+line(body,2,.95);
  const gleam=p('M87 '+(top+65)+'Q298 '+(top-26)+' 464 '+(top+33)+'Q328 '+(top-2)+' 87 '+(top+65)+'Z',ice,'none',1,.76);
  const inside='<g clip-path="url(#fish)">'+facets+pattern+details+gleam+contour+'</g>';
  const shineX=f===10?393:f===6?249:321;
  const sprite=back+coat(body,glass)+inside+front+eye+shine(shineX,top+6,1.04)+shine(ex+11,ey-r,.6)+shine(tx-10,ty,.49);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="768" height="450" viewBox="0 0 512 300" stroke-linejoin="round" stroke-linecap="round">'+defs+sprite+'</svg>';
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
 }
 const cache=[];
 function portrait(i){
  if(!Number.isInteger(i)||i<0||i>60)return '';
  return cache[i]??=paint(i);
 }
 portrait.poses=Array.from({length:61},(_,i)=>{
  const shape=shapes[Math.floor(i/4)];
  const [x,y]=shape,ty=shape[7];
  return [x/512,y/300,270+Math.round(Math.atan2(ty-y,x-20)*180/Math.PI),Math.hypot(ty-y,x-13)/512];
 });
 return portrait;
})();
