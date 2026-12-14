// Journal order is stable. Lengths are base centimetres, before the catch grade.
const ivorySpecies = [
  ['백옥참돔',         94,177,2.49],
  ['물결관줄돔',      103,198,2.62],
  ['진주꽃감성돔',     91,182,2.58],
  ['수정방패돌돔',    117,212,2.74],
  ['서리깃벵에돔',     98,188,2.65],
  ['해신의왕관돔',    132,248,3.03],

  ['새벽별다랑어',    193,327,3.22],
  ['파도갈퀴참치',    178,315,3.28],
  ['은하점다랑어',    165,298,3.11],
  ['빙정비늘참치',    221,365,3.41],
  ['여명날개다랑어',  215,348,3.53],
  ['천궁참다랑어',    251,418,3.76],

  ['별돛새치',        225,388,3.31],
  ['청백줄황새치',    244,410,3.52],
  ['진주부채새치',    211,352,3.25],
  ['유리돛청새치',    275,450,3.68],
  ['바람깃황새치',    250,423,3.57],
  ['해신의백창새치',  300,500,3.80],

  ['백야비행어',      105,194,2.87],
  ['물비단날치',       96,183,2.83],
  ['진주깃나비날치',   90,176,2.65],
  ['얼음날개날치',    124,220,2.96],
  ['하늘꼬리날치',    114,207,3.07],
  ['백봉황날치',      140,249,3.22],

  ['별빛비단잉어',    128,245,2.56],
  ['구름띠용잉어',    146,260,2.70],
  ['진주방울잉어',    101,212,2.40],
  ['연꽃비늘잉어',    135,250,2.68],
  ['여울꼬리비단잉어',144,292,2.83],
  ['금관백룡잉어',    188,347,3.15],

  ['별무리용어',      167,340,2.97],
  ['파도수염용어',    154,328,3.02],
  ['월광여의주용어',  192,370,3.10],
  ['벽옥갑용어',      183,350,3.08],
  ['흰갈기용어',      203,391,3.25],
  ['천년백룡어',      248,456,3.48],

  ['별눈백상어',      237,413,3.52],
  ['은줄범상어',      203,359,3.24],
  ['진주점상어',      189,332,3.15],
  ['빙하갑상어',      227,388,3.57],
  ['눈꽃지느러미상어',216,395,3.45],
  ['신전수문백상어',  287,492,3.78],

  ['새벽별철갑상어',  203,365,3.13],
  ['청류철갑상어',    187,338,3.00],
  ['진주등철갑상어',  210,363,3.28],
  ['수정탑철갑상어',  237,400,3.46],
  ['흰깃철갑상어',    192,352,3.08],
  ['옥좌황제철갑상어',295,477,3.64],

  ['별가시쏠배감펭',  115,214,2.89],
  ['유백줄쏠배감펭',  107,199,2.85],
  ['꽃진주볼락',       92,192,2.53],
  ['빙벽쏨뱅이',      129,236,2.94],
  ['흰공작쏠배감펭',  123,221,3.08],
  ['태양관사자쏠배감펭',151,274,3.23],

  ['별자리매가오리',  200,356,3.00],
  ['물결띠쥐가오리',  236,390,3.23],
  ['우윳빛점가오리',  186,350,2.95],
  ['수정날개가오리',  240,402,3.38],
  ['비단너울가오리',  216,373,3.20],
  ['백옥신전의쥐가오리',291,492,3.75]
].map(([name,minCm,maxCm,power],i)=>({name,minCm,maxCm,power,family:Math.floor(i/6),pattern:i%6}));
// END IVORY DATA

// Right-facing, transparent 480 × 288 sprites. Keep generation lazy so opening
// a single catch does not create the other 59 portraits or their image data.
const ivoryPictures=[];
function ivoryFishPortrait(index){
 if(!Number.isInteger(index)||!ivorySpecies[index])return '';
 if(ivoryPictures[index])return ivoryPictures[index];
 const {family:f,pattern:m}=ivorySpecies[index];
 const [deep,tint,gem]=[
  ['#416f84','#bbece6','#6ee0cf'],['#50769d','#bce7ff','#61cdff'],
  ['#886f99','#f5dafa','#f7afd4'],['#576d91','#ccd8ff','#b0adff'],
  ['#467e86','#c5ffe6','#69e9b7'],['#9e7746','#fff3c1','#ffc761']
 ][m];
 const ink='#212b3a',silver='#effffb',gold='#f5cc7e';
 const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const path=(d,fill='none',stroke='none',width=1,opacity=1)=>
  '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" opacity="'+opacity+'"/>';
 const stroke=(d,paint=ink,width=2,alpha=1)=>path(d,'none',paint,width,alpha);
 const dot=(x,y,r,fill,outline='none',weight=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+outline+'" stroke-width="'+weight+'"/>';
 const spark=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r/10+')">'+
  path('M0 -12Q.8 -1 9 0Q.8 1 0 12Q-.8 1 -9 0Q-.8 -1 0 -12Z','#fff')+'</g>';
 function paint(id,colors,angle='x2="0" y2="1"'){
  const type=angle==='radial'?'radialGradient':'linearGradient';
  return '<'+type+' id="'+id+'" '+(type==='radialGradient'?'cx=".34" cy=".28" r=".8"':angle)+'>'+
   colors.map(([n,c])=>'<stop offset="'+n+'" stop-color="'+c+'"/>').join('')+'</'+type+'>';
 }

 // Each body has its own forehead, jaw, back, caudal wrist and ventral line.
 // The ray is shown from above, allowing its entire wingspan to be read.
 const forms=[
  // Sea bream
  ['M94 129C145 123 157 53 271 51C360 44 392 65 428 112L461 137Q472 146 451 151C419 172 406 212 336 228C210 256 168 178 95 166Z',
   'M133 123Q175 90 197 46L211 63L225 31L235 54L254 18L266 50L283 15L296 49L317 19L326 55L348 31L355 85Z',
   'M146 173Q142 210 115 236Q178 226 252 219L268 177Z',
   'M154 112L197 46M188 100L225 31M208 91L254 18M241 86L283 15M275 80L317 19M310 84L348 31M124 224L194 192M127 233L211 202',
   398,119,16,345,153,1.06],
  // Tuna
  ['M90 137C175 126 229 63 336 85C389 94 428 121 464 138Q472 144 459 153C377 217 285 219 211 184Q141 153 90 154Z',
   'M179 122Q220 105 232 76L245 90Q304 35 310 33Q303 84 336 99Z',
   'M166 165Q202 186 202 223Q230 191 288 186L211 160Z',
   'M253 95L304 43M274 96L304 43M286 98L304 43M203 215L206 179M203 215L220 181',
   403,130,12,348,149,.88],
  // Sailfish
  ['M94 138C169 127 199 93 266 100Q334 108 363 128L468 138L466 142L355 145Q331 184 257 182C190 179 150 155 94 155Z',
   'M115 142C174 69 266 -7 316 16Q310 48 339 127L297 145Z',
   'M119 150Q139 183 117 214Q167 195 211 166ZM246 165Q222 207 150 243Q240 221 281 164Z',
   series(9,i=>'M'+(140+i*21)+' 141Q'+(133+i*20)+' 92 '+(153+i*20)+' '+[97,77,57,42,30,21,16,14,17][i])+'M246 179L167 237M252 183L182 233M147 168L126 206',
   320,129,12,276,148,.75],
  // Flying fish
  ['M92 133C181 131 228 92 321 98Q423 98 465 137L464 146Q428 180 342 187C254 195 169 154 91 155Z',
   'M126 138L81 79Q140 93 182 85L246 136ZM218 135C152 114 106 16 129 15Q248 21 345 119Z',
   'M138 148L88 203Q161 190 220 161ZM289 162Q171 185 109 262Q229 246 310 171Z',
   series(6,i=>'M310 128Q215 103 '+(124+i*8)+' '+(19+i*15))+'M164 128L91 86M152 161L104 195M281 172L125 252M277 180L161 241',
   409,128,16,347,142,.88],
  // Koi
  ['M120 124C173 124 191 78 298 79Q370 72 422 112L462 137Q472 147 456 155L442 158C420 162 418 209 327 213C205 223 201 169 120 166Z',
   'M137 129C207 33 250 92 305 37Q317 76 354 93L289 138Z',
   'M145 161Q119 196 82 234Q168 209 232 183Z',
   'M171 111Q218 67 262 69M195 110Q250 74 305 37M230 109Q273 81 305 37M265 92Q285 75 305 37M181 170L100 226M197 179L128 211',
   403,129,14,346,145,1.08],
  // Arowana
  ['M94 108C178 92 280 73 388 105L438 121L464 134Q471 140 449 154Q400 202 301 208C199 205 150 181 94 175Z',
   'M97 114Q85 74 126 52Q182 64 246 55Q248 83 265 102Z',
   'M97 157Q74 188 103 221Q182 215 254 235L289 183Z',
   series(8,i=>'M'+(112+i*19)+' 109L'+(108+i*19)+' '+(i===0?67:59)+'M'+(108+i*18)+' 171L'+(98+i*20)+' '+(216+i)),
   403,139,15,351,157,.92],
  // Shark
  ['M93 129C156 128 224 79 352 99Q419 106 465 138L465 144L425 147Q393 188 333 191C229 196 129 153 93 159Z',
   'M173 124Q219 100 226 20Q274 46 297 112ZM109 138L109 108L156 128Z',
   'M169 160L145 213Q212 199 233 165ZM321 159Q294 204 238 234Q341 214 368 166Z',
   'M206 105Q236 71 227 28M221 103Q239 71 230 33M252 102Q248 67 238 41M290 185L251 228M178 167L154 203',
   401,128,10,327,154,.88],
  // Sturgeon
  ['M102 128C174 105 243 95 348 111L465 136L463 142L397 153Q380 184 303 187Q201 180 102 155Z',
   'M112 130Q109 93 87 61Q166 87 212 114Z',
   'M139 150L93 222Q155 209 199 171ZM239 164L193 218Q257 208 298 175Z',
   'M121 112L96 72M147 118L102 71M169 112L107 75M194 113L133 87M157 169L107 213M173 169L110 214M278 177L207 211',
   366,132,11,318,153,.84],
  // Lionfish
  ['M107 123C183 119 198 57 293 62Q380 58 420 107L429 122L461 135Q471 144 457 149L465 158Q386 218 322 214Q229 238 167 168L105 168Z',
   'M127 122Q129 90 94 50Q126 56 148 86Q145 52 128 20Q167 29 192 68Q197 37 194 17Q220 27 239 59Q251 22 253 9Q275 24 283 52Q305 27 310 12Q326 39 327 62Q356 42 367 26L366 97Z',
   'M138 165L101 237L164 212L155 258L225 217L240 269L306 202Z',
   'M94 50L151 135M128 20L184 116M194 17L226 105M253 9L271 86M310 12L308 80M367 26L349 87M108 228L176 161M158 252L213 169M241 260L279 185',
   398,111,15,349,150,1.02],
  // Manta ray
  ['M156 130C214 111 285 99 365 85Q406 81 421 105L463 93Q471 118 448 130L455 143L448 156Q471 168 463 193L421 181Q406 205 365 201C285 187 214 175 156 156Z',
   'M156 137Q222 127 205 10C273 34 327 33 396 96L334 150Z',
   'M156 149Q222 159 205 276C273 252 327 253 396 190L334 136Z',
   series(7,i=>'M'+(201+i*24)+' 143Q'+(221+i*10)+' 83 206 14M'+(201+i*24)+' 143Q'+(221+i*10)+' 203 206 272'),
   399,105,10,356,144,1]
 ];
 const [body,dorsal,ventral,ribs,ex,ey,er,gx,gy,depth]=forms[f];
 const tail=[
  'M129 124C86 132 52 76 15 55Q15 101 49 145Q12 190 17 238C68 193 90 151 129 165Z',
  'M122 137Q67 129 20 28Q15 94 51 145Q13 205 23 257Q79 160 122 153Z',
  'M119 136Q60 124 19 43Q46 129 63 145Q34 179 19 252Q64 174 119 155Z',
  'M119 133L22 76Q39 120 65 144L9 262Q71 213 119 155Z',
  'M147 123C86 107 92 36 15 36Q55 84 12 115L59 139Q12 145 15 189Q38 171 47 188Q69 235 13 253C102 264 79 171 147 166Z',
  'M124 111C82 107 32 36 10 86Q32 127 12 149Q39 197 27 221C53 232 91 176 124 171Z',
  'M123 132C70 119 62 42 12 17Q21 109 52 137L12 218Q74 201 90 154L123 158Z',
  'M116 128Q70 110 12 35Q29 128 53 149L18 210Q54 213 116 155Z',
  'M125 122Q55 70 21 91L35 120L10 144L35 177L19 202Q70 212 125 166Z',
  'M194 122C133 171 57 92 11 155C64 104 141 198 194 160Z'
 ][f];
 const defs=paint('stone',[[0,'#354957'],[.045,'#6a878d'],[.12,'#9ababd'],[.23,'#bfe2e9'],[.32,'#edfdfd'],[.45,'#f9fff9'],[.52,'#fff7ea'],[.66,tint],[.76,'#c5d4dd'],[.87,'#f9fff8'],[.93,'#e1dedf'],[1,'#807e88']])+
  paint('nacre',[[0,'#55636e'],[.15,deep],[.37,'#acc9d0'],[.6,'#ecf9ef'],[.74,'#faefcb'],[.87,'#fff'],[1,'#89adbd']],'x1=".15" y1="1" x2=".4" y2="0"')+
  paint('rays',[[0,'#6f778a'],[.14,tint],[.31,'#a8bacc'],[.48,'#5f8c99'],[.62,'#9cbdbf'],[.8,'#dcefe8'],[1,deep]],'x1="0" y1="0" x2="1" y2=".8"')+
  paint('pearl',[[0,'#fff'],[.22,'#fcfff8'],[.6,tint],[1,deep]],'radial')+
  paint('iris',[[0,'#faffff'],[.38,'#fff7d9'],[.64,gem],[.91,'#8f632f'],[1,ink]],'radial')+
  paint('gill',[[0,'#2e475d'],[.25,deep],[.42,tint],[.46,'#fff'],[.6,'#d9e4db'],[.8,'#87acb3'],[1,'#456074']])+
  paint('pupil',[[0,'#b6e9f7'],[.34,'#213746'],[.48,'#0b1726'],[.8,'#020c17'],[1,'#465169']])+
  paint('cell',[[0,'#ffffff'],[.5,'#f5fcff'],[1,deep]],'x1=".75" y1=".5" x2="0" y2=".2"')+
  paint('glint',[[0,tint],[.25,'#fff'],[.54,'#ecfbfe'],[.8,'#fff4d4'],[1,'#fff']],'x1="0" y1=".4" x2="1" y2=".2"')+
  '<clipPath id="body"><path d="'+body+'"/></clipPath>'+
  '<clipPath id="tail"><path d="'+tail+'"/></clipPath>'+
  '<clipPath id="fins"><path d="'+dorsal+' '+ventral+'"/></clipPath>'+
  '<pattern id="lamella" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="skewY(-7)">'+
  series(4,i=>series(3,j=>{
   const x=j*12,y=(i-1)*12+(j%2)*6;
   return path('M'+(x+4)+' '+(y+2)+'q-14 1 -14 6t14 6','url(#cell)','none',1,.33)+
    stroke('M'+(x+2)+' '+(y+2)+'q-12 1 -12 5t10 6',ink,1.25,.5)+
    stroke('M'+(x+2)+' '+(y+3)+'q-10 0 -10 5t7 4.5',silver,1.7,.88);
  }))+'</pattern>'+
  '<pattern id="dust" width="51" height="59" patternUnits="userSpaceOnUse">'+
  series(17,i=>dot(1+(i*23)%48,2+(i*i*7)%55,[.5,1,1.3][i%3],i%3?'#fff':deep))+'</pattern>';
 // Soft hand-painted gradients meet engraved rays and a bright edge on each fin.
 const fin=d=>path(d,'url(#rays)',ink,4.6)+stroke(d,silver,.8);
 const detail=(d)=>stroke(d,ink,1.6,.58)+
  '<g transform="translate(1.7 1.6)">'+stroke(d,'#fff',1.15,.87)+'</g>';
 const raysTop=[
  i=>'M'+(110+i*7)+' 110q32 -56 36 -93',
  i=>'M'+(190+i*5)+' 127Q260 70 '+(277+i*2)+' 24',
  i=>'M'+(141+i*6)+' 123Q'+(106+i*7)+' 51 '+(151+i*6)+' 10',
  i=>'M328 128Q250 93 103 '+(7+i*4),
  i=>'M'+(138+i*7)+' 120q26 -48 68 -94',
  i=>'M'+(94+i*6)+' 119q16 -42 -6 -84',
  i=>'M'+(155+i*5)+' 111Q'+(209+i*3)+' 79 222 15',
  i=>'M'+(96+i*5)+' 133Q163 96 78 '+(44+i*3),
  i=>'M'+(115+i*8)+' 127q'+(-34+i*2)+' -69 -4 -129',
  i=>'M'+(167+i*8)+' 137C'+(190+i*9)+' 106 236 62 205 11'
 ][f];
 const raysDown=f===9?i=>'M'+(167+i*8)+' 149C'+(190+i*9)+' 180 236 224 205 275':
  i=>'M'+(106+i*8)+' 167q-22 48 -72 100';
 const fins=fin(dorsal+' '+ventral)+
  '<g clip-path="url(#fins)">'+stroke(ribs,deep,3,.82)+stroke(ribs,silver,1.25,.95)+
  detail(series(32,i=>raysTop(i)+raysDown(i)))+
  path(dorsal+' '+ventral,'url(#dust)','none',1,.63)+'</g>'+

  (f===1?series(5,i=>path('M'+(110+i*15)+' '+(134-i*5)+'l-5 -13l17 9Z','url(#pearl)',ink,2)):'');
 const fan=f===9?'':'<g clip-path="url(#tail)">'+
  detail(series(34,i=>'M'+(f===4?129:103)+' 144Q59 '+(113+i*2)+' 4 '+(7+i*8)))+
  stroke('M35 25Q16 93 69 143Q18 212 36 268',gem,9,.6)+
  stroke('M43 25Q25 93 78 143Q29 212 43 268','#fff',3,.85)+'</g>';
 const finsBack=fin(tail)+fan+fins;
 const crest=f===2?series(8,i=>dot(183+i*18,[84,73,61,48,45,40,38,49][i],i%2?4:6,'url(#pearl)',deep,2)):
  f===7?series(10,i=>path('M'+(150+i*18)+' '+[123,119,116,115,112,110,109,109,109,109][i]+'l8 -14l14 12Z','url(#nacre)',ink,2.4)):
  f===8?series(6,i=>dot([94,128,194,253,310,367][i],[50,20,17,9,12,26][i],4.5,'url(#pearl)',deep,2)):'';
 const rim=path(body,'url(#stone)',ink,5.4)+stroke(body,silver,1.3);
 // Six distinct marks distinguish each family in the journal.
 const stripe=series(6,i=>'M'+(138+34*i)+' 65q-5 53 24 66q-14 24 5 76l-20 -30q-1 -35 -8 -43Z');
 const motifs=[
  ()=>series(18,i=>{const x=129+(i*31)%190,y=119+(i*43)%47;return dot(x,y,2+i%4,'#abf1e1',deep,1)+(i%3?'':spark(x,y,11))}),
  ()=>path(stripe,deep,'none',1,.6)+stroke(stripe,silver,2),
  ()=>series(12,i=>dot(140+i*15,142+Math.round(Math.sin(i*.69)*18),5+i%4,'url(#pearl)',deep,1.4)),
  ()=>series(7,i=>path('M'+(143+i*27)+' '+(i%2?132:147)+'l12 -24l13 23l-12 17Z','url(#nacre)',deep,2,.76)),
  ()=>stroke('M113 144Q221 89 330 139Q217 184 115 142Q216 162 300 139Q208 118 115 143',deep,4,.75)+
   stroke('M120 144Q221 96 298 134M124 148Q228 179 311 141','#fff',4),
  ()=>stroke('M104 144C220 105 249 113 357 120M150 154Q229 179 350 153',deep,6,.67)+
   stroke('M104 144C220 105 249 113 357 120M150 154Q229 179 350 153',gold,3.4)+
   series(6,i=>dot(166+i*28,136,6,'url(#iris)',deep,1))
 ][m]();
 const flank='<g clip-path="url(#body)">'+
  path('M81 127L'+gx+' 43L'+gx+' 231L82 181Z','url(#lamella)','none',1,f===6?.25:.7)+
  path(body,'url(#dust)','none',1,.61)+
  '<g transform="translate(8 144) scale('+((gx-10)/350).toFixed(2)+' '+depth+') translate(0 -144)">'+motifs+'</g>'+
  stroke('M101 155C211 169 230 148 363 145',deep,1.7,.55)+
  stroke('M111 154C211 166 235 145 359 142','#fff',2,.84)+
  path('M75 159Q267 15 393 93Q220 72 75 161Z','url(#glint)','none',1,.56)+
  path('M116 145Q289 236 398 165Q331 242 116 145Z','#fff','none',1,.5)+
  stroke('M252 105Q280 97 298 103M249 110L237 113','#fff',4)+
  '</g>';

 function eye(x,y,r){
  return '<g transform="translate('+x+' '+y+') scale('+(r/15).toFixed(2)+')">'+
   dot(0,0,24,'url(#gill)',silver,.7)+dot(0,0,21,'url(#iris)',ink,3)+
   dot(1,0,16,'url(#pupil)','#877056',1.25)+
   '<ellipse cx="-4" cy="-8" rx="6" ry="4.4" fill="#fff"/>'+
   dot(6,-4,1.5,'#fff')+dot(8,6,2.5,'#e9ffff')+
   stroke('M-19 11Q-12 28 16 17',silver,1.9)+
   stroke('M-24 -14Q-8 -34 10 -22',ink,2,.65)+'</g>';
 }
 const cheek='M'+(gx+22)+' '+(gy-38)+'q-43 21 -27 59q6 17 33 21q-27 -28 -6 -80Z';
 const mouth=[
  'M466 143L429 145Q418 146 416 150',
  'M464 142Q434 144 408 152',
  'M374 137L315 146',
  'M462 143L432 151',
  'M465 144Q430 143 430 155',
  'M464 137L424 158Q394 151 393 172',
  'M431 145L387 155L401 163',
  'M412 148L373 155L388 158',
  'M461 146L434 154L400 148',
  'M452 143Q436 140 428 125M452 143Q436 146 428 161'
 ][f];
 const head='<g clip-path="url(#body)">'+
  (f===6||f===9?stroke(series(5,i=>'M'+(gx+i*8)+' '+(gy-25)+'q-11 27 1 44'),ink,2.6):
   path(cheek,'url(#gill)',ink,1.8,.85)+stroke('M'+(gx+8)+' '+(gy-16)+'q-16 33 11 48',silver,2.2)+
   stroke('M'+(gx+16)+' '+(gy-24)+'q19 -28 29 19t32 25',deep,2.6,.73)+
   stroke('M'+(gx+16)+' '+(gy-25)+'q19 -29 29 18t32 24',silver,1.8)+
   series(7,i=>dot(gx+16+i*5,gy+3+(i*7)%19,1.4+i%3,'url(#pearl)',deep,.8)))+
  stroke(mouth,ink,4.3)+
  '<g transform="translate(0 2.3)">'+stroke(mouth,'#9e746e',2)+'</g>'+
  dot(ex+35,ey+6,2.7,deep,silver,1)+
  stroke('M'+(ex-30)+' '+(ey-7)+'q24 -25 55 -14','#fff',3.5)+'</g>'+
  eye(ex,ey,er)+(f===9?eye(ex,286-ey,er):'');
 const whiskers=f===4||f===5?'M450 150Q475 181 428 213Q414 230 430 237M454 153Q452 185 420 190Q397 199 399 213':
  f===7?series(4,i=>'M'+(391+i*7)+' 151q-7 21 -22 '+(31+i*4)):'';
 const tendrils=whiskers?stroke(whiskers,ink,4.8)+stroke(whiskers,'url(#glint)',2.4):'';

 const wing=[
  'M0 0Q-65 3 -117 53Q-37 40 -4 21Z',
  'M0 0Q-44 0 -122 38Q-48 39 0 13Z',
  'M0 0Q-62 -8 -112 6Q-44 27 -5 13Z',
  'M0 0C-67 -36 -111 -106 -221 -120Q-196 -72 -204 -32Q-131 14 -6 23Z',
  'M0 0Q-62 -12 -104 63L-131 106Q-13 60 -7 31Z',
  'M0 0Q-70 16 -118 76Q-49 65 -6 20Z',
  'M0 0Q-40 38 -106 108Q-18 81 4 43Z',
  'M0 0Q-64 21 -111 79Q-45 72 -7 27Z',
  'M0 0Q-85 -72 -184 -49Q-153 -38 -154 -27Q-178 -21 -198 3Q-157 1 -143 9Q-152 31 -167 50Q-138 40 -119 49Q-122 70 -135 88Q-93 67 -74 71L-72 116Q-8 71 0 23Z',
  ''
 ][f];
 const rays=f===3?series(8,i=>'M-6 9Q-112 -9 -196 '+(-111+i*12)):
  f===8?'M-14 10L-173 -45M-14 10L-181 2M-14 10L-153 45M-14 10L-126 81M-14 10L-70 103':
  'M-7 9Q-62 18 -114 53M-8 15Q-57 23 -86 49M-13 15Q-57 34 -104 83';
 const wingTrim=f===9?'':'<g transform="translate('+gx+' '+gy+') rotate('+[-4,4,-2,2,0,-6][m]+')">'+
  '<defs><clipPath id="wing"><path d="'+wing+'"/></clipPath></defs>'+
  path(wing,'url(#nacre)',ink,3.8)+stroke(wing,silver,1.1)+
  '<g clip-path="url(#wing)">'+stroke(rays,deep,2,.64)+
  detail(series(25,i=>'M-4 14Q-69 '+(-49+i*5)+' -226 '+(-144+i*18)))+
  path(wing,'url(#dust)','none',1,.73)+
  (f===8||f===3?'<g transform="translate(-230 '+(f===8?-128:-182)+') scale(.54 .91)">'+motifs+'</g>':'')+
  stroke('M-6 6Q-91 10 -184 105',silver,3.5)+
  (m===5?stroke(wing,gold,8,.7):'')+'</g></g>';
 const polish=spark(gx-60,116,11)+spark(gx-81,123,5)+spark(ex+er-2,ey-er+3,8);
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="480" height="288" viewBox="0 0 480 288" stroke-linecap="round" stroke-linejoin="round">'+
  '<defs>'+defs+'</defs>'+finsBack+crest+rim+flank+head+tendrils+wingTrim+polish+'</svg>';
 return ivoryPictures[index]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
