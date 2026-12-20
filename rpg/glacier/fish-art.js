// The same transparent cutout is used for the line, journal, trade and catch
// card. Build it only on demand: opening a different area needs no image work.
const GlacierFish=(()=>{
 const path=(d,fill,stroke='none',width=1,alpha=1)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" opacity="'+alpha+'"/>';
 const ellipse=(x,y,rx,ry,fill,a=1)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" opacity="'+a+'"/>';
 const line=(d,color='#173149',w=2,alpha=1)=>path(d,'none',color,w,alpha);
 const ink='#132b42',pearl='#effffa',ice='#c3ebf4',skin='url(#skin)',fin='url(#fin)';
 function gradient(id,colors,tilt=0){
  return '<linearGradient id="'+id+'" x2="'+tilt+'" y2="1">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
 }
 function eye(x,y,r){
  return ellipse(x,y,r+2,r+2,ink)+ellipse(x,y,r,r,'url(#iris)')+ellipse(x+1,y,.71*r,.71*r,'#091829')+
   ellipse(x+.24*r,y-.35*r,.27*r,.27*r,'white')+ellipse(x-.35*r,y+.27*r,.115*r,.115*r,ice);
 }
 function finPart(d){return path(d,fin,ink,2.8)+path(d,'url(#rays)');}
 const clip=(d,texture)=>'<clipPath id="hide">'+path(d,'white')+'</clipPath><g clip-path="url(#hide)">'+texture+'</g>';
 function markings(index,dots,top,range,size,light){
  let m='';
  for(let j=0;j<dots;j++){
   const t=(index+11)*179+j*113+j*j;
   const x=115+(t*31%403),y=top+((j*2791+index*19+t*t)%range),r=size*(3+t%8)/8;
   m+=ellipse(x,y,r,r*.68,light||j%4===0?pearl:ink,.18+(t%3)*.11);
  }
  return m;
 }
 function whale(orca){
  if(orca){
   const hull='M79 154Q125 154 190 130Q252 107 323 102C402 90 518 89 552 136Q582 152 570 178C554 210 503 232 411 229C333 226 296 221 231 193Q165 165 79 174Z';
   return path('M381 187Q315 209 284 270Q281 286 321 273Q398 253 427 207Z','#24445b',ink,3)+
    path('M272 122C318 65 303 33 299 18Q315 9 340 50Q363 89 404 119Z',skin,ink,3)+
    line('M307 24Q334 48 345 74','#80a2bc',2,.8)+
    path('M111 155Q64 144 16 93Q11 113 24 139Q33 156 69 164Q28 185 21 225Q38 201 73 197Q97 193 118 168Z',skin,ink,3)+
    path(hull,skin,ink,3.5)+
    clip(hull,path('M556 170C494 180 522 214 423 197C361 184 352 228 271 199Q238 188 207 148Q202 189 137 168L72 189L361 276L571 225L574 169Z',pearl)+
      path('M214 182C168 150 158 124 205 131Q265 175 283 184Q251 173 224 171Z','#87baca','none',1,.62)+
      path('M512 144C482 137 456 145 432 163Q464 163 486 156Q508 152 512 144Z',pearl)+
      line('M159 139Q342 89 485 110Q520 115 535 127','#afdbee',4,.6)+
      line('M546 185Q491 229 416 220','#80c3cf',5,.72))+
    path('M429 192C405 203 340 244 347 276C351 315 422 289 442 229Q448 205 440 199',skin,ink,3)+
    line('M430 200Q345 250 356 277','#658da3',4,.7)+line('M569 171Q551 168 518 182Q528 186 536 182',ink,3)+eye(517,162,5);
  }
  const hull='M66 161Q157 149 262 132C352 112 501 101 569 148Q588 167 563 178C507 212 398 229 285 206Q206 187 71 179Z';
  return path('M337 196Q283 231 246 250Q294 264 365 210Z','#365872',ink,2)+
   path('M80 160Q42 139 18 106C13 132 31 163 52 170Q21 185 16 227Q53 183 88 179Z',skin,ink,3)+
   path('M165 153Q187 126 168 111Q202 121 215 148Z',skin,ink,2)+path(hull,skin,ink,3)+
   clip(hull,markings(4,92,113,76,7,true)+
     path('M579 154Q500 179 433 185Q393 186 322 206L180 185Q267 246 369 229L585 191Z','#d4ebed')+
     Array.from({length:8},(_,i)=>line('M'+(579-3*i)+' '+(156+i*3)+' Q467 '+(187+i*4)+' '+(319+i*3)+' '+(207+i*2),'#4a889c',1.6,.8)).join('')+
     line('M545 136Q421 103 252 141','#c7eefb',4,.6))+
   path('M373 187C347 196 308 240 255 272Q302 279 362 223Q397 191 386 190',skin,ink,2.7)+
   line('M372 194Q342 222 274 265',ice,3,.7)+line('M576 156Q514 176 461 179L442 175',ink,3)+
   line('M455 125Q447 118 433 124',ink,2)+eye(423,172,5.5);
 }
 function skate(i){
  const wing='M239 167C246 116 242 54 290 20Q324 57 399 77Q472 96 570 167Q474 232 398 255Q310 278 290 313C244 281 249 219 239 167Z';
  const tail='M286 142Q173 161 29 160L16 171Q161 177 284 191Z';
  let lines='';
  for(let j=0;j<16;j++){
   const x=251+j*14,y=35+j*6;
   lines+=line('M'+x+' '+y+' Q'+(x+19)+' '+(y+30)+' 418 165 M'+x+' '+(334-y)+' Q'+(x+19)+' '+(304-y)+' 418 169',pearl,1.6,.34);
  }
  return path(tail,skin,ink,2.8)+path('M174 163L116 149L130 163M175 174L104 191L123 173',fin,ink,2.5)+
    path(wing,skin,ink,3)+clip(wing,lines+markings(i,79,52,227,6,false)+path('M222 165Q336 137 390 114L493 166L383 219Q325 189 222 168Z',ink,'none',1,.28))+
    [92,242].map(y=>ellipse(318,y,16,14,ice,.55)+ellipse(318,y,12,10,ink,.7)+ellipse(318,y,6,5,pearl,.7)).join('')+
    line('M47 166L356 167','#ddecff',4,.75)+line('M476 119Q508 151 539 167Q503 182 476 216',ice,4,.65)+
    eye(461,144,9)+eye(461,190,9);
 }
 function shark(i){
  const d='M95 167C231 144 317 104 449 128Q515 132 568 168Q580 180 559 190C445 245 297 201 207 190Q137 182 91 180Z';
  return finPart('M113 167Q75 159 17 56Q14 91 64 158Q57 205 29 229Q69 225 115 180Z')+
   finPart('M296 139Q306 111 289 69Q331 77 379 134ZM158 164Q159 149 143 122Q174 129 200 155Z')+
   finPart('M194 181L138 221Q184 219 234 188Z')+path(d,skin,ink,3)+
   clip(d,markings(i,48,127,59,5,true)+path('M103 174Q227 170 371 196Q469 200 574 177L537 230L250 224Z',pearl,'none',1,.74))+
   finPart('M427 191Q393 250 289 282Q326 249 362 187Z')+
   Array.from({length:5},(_,j)=>line('M'+(415+10*j)+' 152q-10 17 -2 36',ink,3,.7)).join('')+
   line('M510 192Q519 182 558 189',ink,3)+eye(516,163,7);
 }
 // Build fins and scales from anatomical families. Fin rays and pigment
 // placement are deterministic, so an individual species stays recognizable.
 function bony({family:f,color,name},i){
  const salmon=f==='salmon',cod=f==='cod',flat=f==='flat',eel=f==='eel'||f==='wolf',
    tail=f==='tail'||f==='snail',heavy=['rock','sculpin','tooth','snail'].includes(f),icefish=f==='ice'||f==='dragon',
    lantern=f==='lantern',bigJaw=['wolf','tooth','dragon','ice'].includes(f);
  const hump=name==='곱사연어',height=(flat?107:heavy?71:tail?56:eel?41:icefish?53:salmon?65:lantern?61:53)+(i%4)*3;
  const top=165-height,belly=165+height,x=heavy?437:icefish?406:tail?465:481,angle=(i*31)%23;
  const tailPath=flat||heavy||icefish||eel?'M120 147Q64 131 36 110Q3 150 30 224Q91 188 121 183Z':
    salmon||cod?'M116 148L31 104Q50 164 25 226L114 183Z':'M124 151L22 80Q39 143 71 167L22 247L122 181Z';
  let d='M91 153Q226 '+(top+12)+' '+x+' '+top+' Q543 '+top+' 574 164Q555 '+(belly-3)+' '+(x-22)+' '+belly+'Q239 '+belly+' 92 180Z';
  if(flat)d='M100 151C287 28 409 17 545 129L575 167Q526 241 391 270Q273 284 100 187Z';
  if(hump)d='M91 153C306 117 349 14 440 103Q539 149 566 151L573 169Q485 269 274 214L91 179Z';
  if(salmon&&!hump)d='M91 153C255 129 366 48 557 148L573 169C550 200 453 248 310 218L91 179Z';
  if(icefish)d='M91 153Q262 '+(top+24)+' 381 '+top+'Q431 '+(top-2)+' 481 136L565 159L577 145Q581 178 548 187L406 '+belly+'Q325 '+belly+' 90 180Z';
  if(eel)d='M78 149Q209 109 296 135Q377 140 439 '+top+'Q559 '+(top-8)+' 571 157L573 183Q541 238 423 212C286 180 174 152 77 175Z';
  if(tail)d='M17 172Q160 169 327 '+(top+17)+'C419 '+(top-8)+' 549 '+(top-10)+' 571 156Q560 '+(belly+22)+' 424 '+belly+'Q227 183 17 176Z';
  let back='',fins='';
  if(cod){
   back='M149 145L136 110Q162 100 233 132L226 140L226 92Q251 76 324 123L324 125L328 53Q375 61 405 115Z';
  }else if(flat){
   back='M124 149Q282 -37 496 95L527 141L118 176Q280 353 486 245L521 185Z';
  }else if(eel){
   back='M82 155Q102 65 316 110Q402 91 447 90L410 129L276 166Z';
  }else if(tail){
   back='M26 169L264 95L347 87L383 34L431 127L345 168L298 234L148 202L29 179Z';
  }else if(icefish||heavy){
   back='M122 150L131 97Q199 83 282 119L313 53L333 66L352 31L368 68L387 50L407 122Z';
  }else{
   back='M159 162L145 114L192 134L242 133L225 '+(54+angle)+'Q308 66 348 129Z';
  }
  if(!flat&&!tail&&!eel){
   fins+=finPart('M267 188L170 192L149 '+(225+angle)+'Q197 224 267 188Z');
   fins+=finPart('M'+(x-28)+' 199Q'+(x-52)+' 224 '+(x-119)+' '+(243+angle)+'L'+(x-87)+' 192Z');
  }
  const stripes=salmon&&i%3===1||f==='rock'&&i%2||eel||icefish&&i%2===0||i===1||i===23;
  let pattern=path(d,'url(#scales)')+markings(i,24+i%28,top,Math.round(height*1.56),f==='silver'?2.5:6+i%5,icefish&&i%2===0);
  if(stripes)for(let j=0;j<8;j++)pattern+=path('M'+(98+j*45)+' '+(90-3*j)+'l24 -12q-9 56 24 100q-41 -16 -48 -88Z',i%2?ink:ice,'none',1,.26);
  if(name==='홍연어')pattern+=path('M449 91Q374 158 468 249L158 259L85 128L290 56Z','#d73225','none',1,.81);
  pattern+=line('M89 160Q221 '+(159-i%9)+' 433 '+(128+i%14),pearl,3.6,.75);
  if(name==='하마투스얼음고기'||name==='가시남극암치')pattern+=markings(i+1,44,99,89,5,true);
  if(name==='줄눈남극암치'||name==='홍연어')pattern+=line('M331 105Q381 140 548 135',ink,14,.48);
  if(lantern)for(let j=0;j<13;j++)pattern+=ellipse(173+22*j,182+Math.sin(j/5)*26,5,4,'#cafffe');
  const eyeX=icefish?450:tail?501:flat?509:salmon?506:517,eyeY=flat?144:heavy?132:icefish?145:tail?141:salmon?150:143;
  const r=lantern?24:tail?19:cod?13:flat?11:13+i%4;
  let head=path('M'+(x-41)+' '+(top+8)+'Q'+(x-92)+' 174 '+(x-43)+' '+(belly-3)+'Q'+(x-119)+' 175 '+(x-41)+' '+(top+8)+'Z',ink,'none',1,.68);
  if(f==='sculpin'||f==='rock')head+=line('M438 157l-44 -8l31 16l-46 18l58 -7',ink,3);
  if(cod||tail)fins+=line('M550 178Q557 224 527 231',color,4);
  if(bigJaw){
   head+=path('M574 165Q528 184 464 171Q510 196 553 183Z',ink);
   for(let j=0;j<7;j++)head+=path('M'+(495+j*9)+' 175l6 0l-3 '+(5+j%3)+'Z',pearl);
  }else{
   head+=line('M571 166Q544 168 '+(salmon?478:524)+' 181',ink,3.6);
  }
  if(flat)head+=eye(490,168,9);
  if(hump||salmon)head+=line('M558 181Q578 181 570 156L562 158',ink,3.3);
  head+=eye(eyeX,eyeY,r);
  const wing=heavy||eel||icefish;
  const pectoral=wing?'M403 169Q311 172 281 219Q300 262 402 179Z':'M406 168L315 194Q352 216 404 181Z';
  return (tail?'':finPart(tailPath))+finPart(back)+fins+path(d,skin,ink,3.6)+clip(d,pattern+head)+finPart(pectoral);
 }
 function cutout(f,i){
  const orca=f.family==='orca',blue=f.family==='blue',ray=f.family==='ray',boss=orca||blue;
  const colors=orca?['#142134','#324052','#0a1b2b','#06111b','#14273b']:blue?['#243d64','#537fa5','#6091b4','#89bccd','#e8fbff']:
    ray?[ink,f.color,'#a6c2c7',f.color,ink]:f.family==='lantern'?[ink,f.color,'#4d6491','#6072a2','#abd8ef']:
    [ink,f.color,'#90bac2','#e4f8ea','#8fadb9'];
  const defs=gradient('skin',colors)+gradient('fin',[ink,f.color,ice,f.color],.35)+gradient('iris',['#fff','#ffc66d','#ab6328'])+
   '<pattern id="scales" width="14" height="10" patternUnits="userSpaceOnUse"><path d="M0 1q7 7 14 0M-7 6q7 7 14 0q7 7 14 0" fill="none" stroke="white" opacity=".21"/></pattern>'+
   '<pattern id="rays" width="8" height="32" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)"><path d="M0 0V32" stroke="white" stroke-width="2" opacity=".47"/></pattern>';
  const body=boss?whale(orca):ray?skate(i):f.family==='shark'?shark(i):bony(f,i);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="330" viewBox="0 0 600 330" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs>'+body+'</svg>';
  return 'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg);
 }
 const styles={shark:'speed',salmon:'speed',silver:'speed',orca:'speed',blue:'grouper',ray:'flat',flat:'flat',eel:'eel',tail:'ribbon',dragon:'ribbon',rock:'grouper',tooth:'grouper',sculpin:'grouper'};
 function register(data,sources,poses){
  [...glacierSpecies,...glacierBosses].forEach((f,i)=>{
   const {name,power,color,family}=f;
   data[name]={power,color,max:profiles[name][3],islandStyle:styles[family]||'standard'};
   let url;
   Object.defineProperty(sources,name,{enumerable:true,configurable:true,get(){
    if(!url){
     url=cutout(f,i);
     const y={orca:171,blue:156,ice:156,dragon:156,tail:164,snail:164}[family]||166;
     poses[url]=[.951,y/330,270,.95];
    }
    return url;
   }});
  });
 }

 // The animal rolls to breathe before each rush. Keep its belly under the
 // waterline, anchor its wake to the line and stop the clock during pause.
 function surface(c,w,h,contact,fish,age,sprite,calm){
  if(!sprite?.naturalWidth||!fish?.boss)return;
  const orca=fish.name==='범고래',blue=fish.name==='흰긴수염고래';
  if(!orca&&!blue)return;
  const cycle=1+(fish.burstDuration||12)+.7+(fish.secondBurstDuration||3)+8;
  const seconds=age%cycle,span=orca?3.5:4.5;
  if(seconds>=span)return;
  const p=seconds/span,crest=Math.sin(p*Math.PI);
  const length=Math.min(w*(orca?.64:.87),h*(orca?.69:.83));
  const water=contact.y;
  const drift=calm?0:(p-.5)*length*(orca?.37:.18);
  const x=Math.max(length*.37,Math.min(w-length*.37,contact.x-.095*length+drift));
  const y=water+length*(calm?.01:(orca?.30-.36*crest:.16-.181*crest));
  c.save();
  c.globalAlpha*=Math.min(1,crest*5);
  c.beginPath();c.ellipse(x,water+length*.01,length*.47,length*.054,0,0,Math.PI*2);
  c.fillStyle='#06293959';c.fill();
  c.save();c.beginPath();c.rect(0,0,w,water+1);c.clip();
  c.translate(x,y);
  c.rotate(calm?0:(p-.51)*(orca?.85:.38));
  c.drawImage(sprite,-length*.5,-length*.275,length,length*.55);
  c.restore();
  // A brief spout expands and disperses leeward. Give the blue whale a
  // taller, broader mist plume than the orca.
  if(!calm&&p>.32&&p<.79){
   const t=(p-.32)/.47,reach=length*(blue?.33:.16);
   c.save();c.globalAlpha*=Math.sin(Math.PI*t)*.72;
   c.translate(x+length*.22,y-length*.09);
   for(let k=0;k<36;k++){
    const s=(k*.618)%1*t,side=(k*7%13)/6-1;
    const dy=-reach*s*(2-s),dx=reach*(side*.21-.24)*s*s;
    c.fillStyle=k%3?'#f0fcff99':'#badffc99';
    c.beginPath();c.arc(dx,dy,1+reach*(.012+s*.049),0,Math.PI*2);c.fill();
   }
   c.restore();
  }
  // Short glints break up the waterline instead of drawing the full silhouette.
  const wake=length*(.52+.49*crest);
  for(let j=0;j<46;j++){
   const n=j*.618%1-.5,dx=wake*n,dy=length*((j%5)*.005+.006*Math.sin(21*n+(calm?0:age*4)));
   c.strokeStyle=['#76c6debd','#d4effeda','#e5fbffff','#3b859fb3'][j%4];
   c.lineWidth=Math.max(.85,length*(.002+.001*(j%3)));
   c.beginPath();c.moveTo(x+dx,water+dy);c.lineTo(x+dx+length*(.014+.007*(j%8)),water+dy-1);c.stroke();
  }
  c.restore();
 }
 return {register,surface};
})();
