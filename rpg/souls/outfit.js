'use strict';
// These are garment layers. The game continues to use each hero's own art,
// sprite dimensions, grips, wing anchors and animation frames.
const SoulOutfit=(()=>{
 // Per-pose tailoring marks in the same units as GlacierTailor.patterns.
 // Shoulder x/y and span, belt x/y, hem x and span, and (front only)
 // the bottom of the armored skirt. All capes end at the knees.
 // Entries are front, back, then the four seaward poses.
 const marks={
  sanji: [
   [100,95,135,101,232,101,134,327],
   [51,63,88,62,171,66,130],
   [62,54,72,63,137,65,106],
   [57,63,70,58,139,72,112],
   [54,54,71,61,135,62,107],
   [52,61,72,59,137,63,108]
  ],
  luffy: [
   [116,109,121,115,231,114,136,322],
   [106,84,85,116,165,117,175],
   [73,74,68,76,139,77,123],
   [71,82,68,72,146,78,126],
   [64,72,67,69,138,74,124],
   [57,79,66,66,140,74,122]
  ],
  zoro: [
   [121,94,149,121,222,121,159,317],
   [123,68,103,151,199,146,218],
   [84,59,83,88,153,86,139],
   [78,66,82,81,160,84,138],
   [74,57,85,78,153,81,138],
   [103,70,78,81,153,90,137]
  ],
  usopp: [
   [117,102,120,117,216,117,144,309],
   [150,91,94,154,186,156,205],
   [86,91,71,87,164,85,132],
   [79,100,71,80,171,91,130],
   [76,85,67,87,158,90,133],
   [83,95,69,90,157,96,126]
  ],
  chopper: [
   [117,165,87,118,217,119,88,243],
   [88,128,78,88,193,97,92],
   [119,172,82,119,242,119,102],
   [119,176,82,124,240,129,111],
   [134,159,78,137,230,136,107],
   [112,168,79,108,235,110,105]
  ]
 };
 // The existing rear sprites already have the right anatomy. Place the
 // textile along their spine, waist, hip, knee and hem in each pose.
 // Each [x, y, width] includes the transparent texture margins. The
 // full-size standby art also has an upper hip mark under the far hand.
 const rearGowns={
  nami:[null,
   [[99,78,155],[100,132,172],[112,183,138],[112,231,214],[106,307,221],[105,429,204],[113,205,194]],
   [[73,75,116],[69,111,139],[70,145,113],[69,182,150],[69,246,153],[67,320,130]],
   [[77,80,120],[76,117,139],[65,158,110],[65,194,159],[74,245,169],[68,319,125]],
   [[68,66,116],[67,107,137],[65,144,114],[66,180,149],[67,246,154],[69,318,127]],
   [[65,74,120],[64,109,134],[61,145,106],[59,182,153],[65,249,153],[69,316,129]]
  ],
  robin:[null,
   [[104,51,165],[104,114,185],[115,175,158],[113,223,198],[105,290,196],[84,413,160],[117,198,218]],
   [[68,63,132],[69,105,145],[69,145,130],[70,181,161],[69,245,162],[68,308,124]],
   [[65,61,133],[66,106,151],[63,149,128],[63,185,170],[73,243,175],[69,309,125]],
   [[64,55,144],[67,99,142],[65,142,132],[64,178,166],[67,240,167],[67,303,119]],
   [[60,66,136],[57,105,139],[52,143,122],[50,182,166],[58,243,159],[61,306,109]]
  ]
 };
 // In front, retain the neckline behind the bodice. From behind, hair
 // overlaps the waist and needs its own cut above the new fabric.
 // Head, arms, then neckline for portraits or heel contacts for rear views.
 const dressCuts={
  nami:[
   ['M0 0H174V190H151L139 172L132 121L122 115L114 108H81L72 115L58 120L51 134L45 172L23 194H0Z',
    'M0 133L58 118L72 116L67 130Q55 150 64 168L53 201L39 230L36 263L43 290L41 325H0Z M124 116L128 132Q139 152 131 167L143 191L148 209H227V107L152 125L135 117Z',
    'M87 90H108L111 112L115 126Q117 144 98 146Q74 143 79 126L83 112Z'],
   ['M0 0H224V90H107L108 94L96 94Q106 113 90 124Q81 136 91 141L98 138Q96 147 86 149L85 159L81 163L82 169L79 183H0Z',
    'M110 93Q96 106 108 128L117 133L131 156L130 170L146 201L156 213L164 241H224V89Z',
    [[26,484],[177,484]]],
   ['M0 0H100L98 80L90 80Q104 97 83 110L79 116Q83 119 90 116Q87 121 80 121Q79 134 66 134L54 143H0Z',
    'M91 80Q96 90 92 102L95 117L87 130L89 141H140V75Z',
    [[24,353],[108,353]]],
   ['M0 0H96L89 89L80 89Q85 102 76 115L74 120L78 124L82 122Q81 126 74 126L70 136Q60 146 52 145L50 151H0Z',
    'M88 38H140V114L98 110L90 118Q79 116 83 92L88 89Z',
    [[25,353],[97,353]]],
   ['M0 0H89V78L82 80Q93 96 76 110L73 115Q77 120 83 115Q81 122 73 121L69 132L60 135L46 142H0Z',
    'M84 26H140V103L95 101L88 104L82 79L87 76Z',
    [[26,353],[114,353]]],
   ['M0 0H90L87 82L80 82Q91 98 74 112L73 117L76 119L81 116Q77 122 73 121L70 131L57 135L46 143H0Z',
    'M82 65H140V111L89 111L82 104Z',
    [[34,353],[112,348]]]
  ],
  robin:[
   ['M0 0H153V82H121L108 73L104 70H78L73 72L61 82H0Z',
    'M0 130L40 125L51 129L60 146L46 192L35 223L44 252L43 289H0Z M129 129L121 145L134 179L144 181L206 150V104L158 119L142 124Z',
    'M82 61H100L102 85L104 97Q105 111 91 129Q74 109 77 95L80 85Z'],
   ['M0 0H194V70H102Q98 104 80 134L81 142L85 182H0Z',
    'M116 111L135 103L141 119L194 157V230L162 223L159 199Q158 190 150 190L140 162L139 153Q136 139 116 111Z',
    [[25,479],[137,479]]],
   ['M0 0H94V63L89 69Q95 92 81 136L77 132L77 140L69 136L71 143L56 135L55 139L49 133L43 122L45 132H0V103H36L44 71H0Z',
    'M103 78L102 97L93 101L89 125L97 140H140V76Z',
    [[44,353],[95,353]]],
   ['M0 0H88L80 73Q84 104 70 134L70 140L64 137L66 146L56 139L58 145L50 138L47 141L42 131L39 126L41 139H0Z',
    'M81 25V70L94 70L102 79L101 96L140 97V23Z',
    [[35,350],[84,353]]],
   ['M0 0H87V59L84 65Q86 99 73 131L65 127L65 135L57 130L59 137L48 128V135L42 126L39 118L40 130H0Z',
    'M84 10V65L93 61L101 65L106 75L140 53V11Z',
    [[36,353],[97,352]]],
   ['M0 0H86V69L79 76Q66 118 52 128L53 136L44 130L46 136L38 131L39 135L30 128L29 121L29 132H0Z',
    'M95 73V99L89 104L103 116L140 102V66Z',
    [[33,352],[91,353]]]
  ]
 };
 // Head and hand paths exclude everyday garments.
 const keep={
  sanji:[
   {"head":"M0 0H236V80H118L117 89L110 96L101 110L92 96L84 89L84 80H0Z","hands":"M200 164Q203 157 204 157L202 137H236V181H212Q201 183 200 164ZM12 259Q20 255 31 257L32 260L45 268V300H4V260Z"},
   {"head":"M0 0H149V69L60 67Q45 65 30 68H0Z","hands":"M112 200L124 203Q135 203 138 186H149V233H122Q112 221 112 200Z"},
   {"head":"M0 0H140V60H75Q64 58 53 60H0Z","hands":"M105 89L105 97L104 100L108 102Q119 94 128 105H137V81H104Z"},
   {"head":"M0 0H83V50L72 67H66Q55 65 44 68H0Z","hands":"M89 45Q91 61 104 60Q112 52 120 57H128V35H89Z"},
   {"head":"M0 0H84V44L67 62L44 63H0Z","hands":"M87 46Q92 46 95 50L99 45Q105 40 114 45H122V27H87Z"},
   {"head":"M0 0H140V66H60Q52 64 40 67H0Z","hands":"M88 80L91 85L99 81Q106 76 111 84H120V67H88Z"}
  ],
  luffy:[
   {"head":"M0 0H251V100L130 100L130 105L135 111L118 121L99 111L102 105L102 100H0Z","hands":"M20 259Q36 256 45 260L55 274L54 290L49 302H14ZM216 165Q217 177 224 189H251V143H216Z"},
   {"head":"M0 0H259V86H116Q99 83 82 88H0Z","hands":"M180 187L193 178L221 179V229L182 228Q176 218 173 203L183 193Z"},
   {"head":"M0 0H162V67H94L84 74L85 76Q75 75 63 77H0Z","hands":"M114 96L120 105L135 106L145 105V81H114Z"},
   {"head":"M0 0H116V68L99 79L92 84L87 84L85 89L63 89L62 85L59 85L59 81H0Z","hands":"M115 72L122 79L127 77L140 76L147 70L143 51H116Z"},
   {"head":"M0 0H104V50L98 59L88 69L83 71L80 75L57 78H51L49 75L35 72H0Z","hands":"M104 53L109 59L125 57L134 50V34H106Z"},
   {"head":"M0 0H162V75L70 75L67 81Q62 80 55 82L41 86L28 80V77H0Z","hands":"M93 94L100 98Q110 99 112 106L119 102V84H93Z"}
  ],
  zoro:[
   {"head":"M0 0H267V82H142L140 88L145 93L145 100L122 108L100 100L101 92L105 89V82H0Z","hands":"M19 258Q31 253 41 258L51 271L50 289L43 299H9ZM230 162L234 186H267V140H229Z"},
   {"head":"M0 0H337V74H136Q123 71 101 74H0Z","hands":"M210 184L220 171L224 166H255V225L223 223Q206 219 205 200L212 189Z"},
   {"head":"M0 0H174V62H96L97 63Q85 62 73 63H0Z","hands":"M135 94L137 100L142 106L152 104H163V80H135Z"},
   {"head":"M0 0H96V40L90 59L87 68L84 68L85 73Q73 77 61 75L61 68L55 68L48 63H0Z","hands":"M99 48L107 61L118 60L132 58L139 44L130 25H100Z"},
   {"head":"M0 0H97V40L90 49L87 60H84L85 65Q73 72 61 67V61L53 58L38 46H0Z","hands":"M104 42L111 49L126 46L135 35V18H105Z"},
   {"head":"M0 0H174V78L114 79L104 76L96 75L89 75H0Z","hands":"M135 89L138 96L144 103L151 110L165 95L159 80H134Z"}
  ],
  usopp:[
   {"head":"M0 0H261V108L172 108Q168 103 150 102L138 95L136 100L135 106L117 111L102 106L96 96L88 102Q70 103 64 110H0Z","hands":"M18 244Q30 239 42 245L53 260V281L47 289H12ZM227 145Q221 160 234 164H261V119H226Z"},
   {"head":"M0 0H342V79L167 79L156 94L147 105Q130 118 120 112L105 108L90 101H0Z","hands":"M216 181L230 173L258 167V225L224 224Q214 221 213 211Q208 193 220 187Z"},
   {"head":"M0 0H172V84L120 91L111 98L98 101Q84 105 70 101L59 97L47 89H0Z","hands":"M131 107L138 112Q147 106 154 115L164 112V87H131Z"},
   {"head":"M0 0H108V65L115 76L115 84L110 93L91 108Q75 116 59 110L48 108L36 101H0Z","hands":"M113 63L125 68L143 70L149 58L147 40H112Z"},
   {"head":"M0 0H104L100 58L109 66L110 79L102 92L88 98Q77 103 63 102L45 99L29 92H0Z","hands":"M113 39Q120 39 122 45L127 42L139 44L151 38V18H113Z"},
   {"head":"M0 0H114L113 87L105 88L98 101L87 107Q77 114 67 114L50 113L40 111H0Z","hands":"M124 94L126 101L132 106L138 106L144 114L160 111V85H124Z"}
  ],
  chopper:[
   {"head":"M0 0H232V144L184 157L142 162Q125 165 118 167L101 163L74 159L47 162H0Z","hands":"M59 199L74 207L76 229L48 234L46 211ZM178 168L181 183L208 184L210 150H184Z"},
   {"head":"M0 0H167V133L116 132Q110 130 99 132Q91 131 72 135L25 141H0Z","hands":"M139 173L143 182L151 183L153 181L161 184H167V156H143Z"},
   {"head":"M0 0H240V164L157 177L139 179Q123 176 104 179L68 177H0Z","hands":"M153 189L162 200L165 200L168 203L183 205L197 196V175H154Z"},
   {"head":"M0 0H240V145L196 148L174 157Q163 174 140 179L129 183Q121 181 109 182L93 180L54 174H0Z","hands":"M181 165L186 176L193 173L199 169L208 178L226 173V148L189 150Z"},
   {"head":"M0 0H240V115L206 129Q194 140 177 146Q168 162 149 168Q132 165 116 172L89 174H0Z","hands":"M188 144L198 151L203 150L210 144L217 154L231 144V123H211L203 136Z"},
   {"head":"M0 0H240V163L166 163Q157 175 140 177L130 178Q113 171 95 177L35 174H0Z","hands":"M175 181L180 187L188 186L196 196L219 191V166H181Z"}
  ],
 };
 // Center and size of the shoulder plates.
 const shoulders={
  luffy: [
   [[66,133,36],[159,133,36]],
   [[73,116,32],[128,109,37]],
   [[48,96,26],[103,94,27]],
   [[52,103,25],[94,103,28]],
   [[45,93,23],[93,89,27]],
   [[34,102,24],[87,94,24]]
  ],
  zoro: [
   [[69,128,51],[171,128,51]],
   [[102,108,42],[156,107,48]],
   [[55,91,32],[114,92,33]],
   [[54,93,31],[108,93,34]],
   [[50,86,32],[101,74,31]],
   [[75,101,32],[123,97,30]]
  ],
  usopp: [
   [[65,124,34],[161,125,36]],
   [[126,112,31],[179,104,39]],
   [[54,104,25],[116,105,28]],
   [[57,114,23],[103,109,27]],
   [[56,103,23],[109,94,25]],
   [[60,118,24],[115,101,25]]
  ],
  sanji: [
   [[49,129,44],[151,129,44]],
   [[22,104,32],[82,100,37]],
   [[37,91,30],[89,89,30]],
   [[37,96,30],[89,91,30]],
   [[34,85,28],[85,78,29]],
   [[32,91,29],[79,90,27]]
  ],
  chopper: [
   [[83,179,19],[151,176,20]],
   [[107,150,22]],
   [[91,199,20],[150,197,22]],
   [[150,199,23]],
   [[166,180,22]],
   [[143,191,22]]
  ]
 };
 // Only the long-sleeved suit has bracers. Elbow, wrist and width.
 const guards=[
  [[31,187,22,262,32],[161,185,205,168,31]],
  [[105,149,126,198,27]],[[101,128,116,101,19]],
  [[120,97,112,54,20],[78,87,96,56,16]],
  [[99,65,106,44,20],[68,69,92,46,16]],
  [[91,102,106,81,19]]
 ];
 // Knee, ankle, greave width, boot center, top, width, bottom and direction.
 const legs={
  sanji: [
   [[61,359,42.5,462,31,31,451,62,504,"toe"],[143,359,155.5,462,31,168,451,64,504,"toe"]],
   [[49,315,62,438,26,77,425,68,469,"turned"],[113,314,54,400,28,58,388,58,465,"crossed"]],
   [[40,249,28.75,326,22,26,315,34,352.5,"rear"],[90,246,97.5,326,22,102,315,36,353,"rear"]],
   [[52,241,25.25,320,22,28,309,38,347,"rear"],[106,246,85.5,324,24,95,314,55,353,"turned"]],
   [[42,242,32.5,322,22,34,311,32,350,"rear"],[93,245,94.5,322,22,101,312,42,353,"sole"]],
   [[44,244,40,324,22,41,313,29,351,"rear"],[90,246,100.75,308,23,104,299,42,353,"sole"]]
  ],
  luffy: [
   [[65,356,45,460,32,32,449,64,507,"toe"],[160,355,181.5,460,32,196,449,71,505,"toe"]],
   [[74,322,38,424,29,28,411,56,465,"rear"],[183,317,205,423,30,222,411,74,464,"turned"]],
   [[46,244,36.5,324,22,32,314,38,353,"rear"],[111,244,123,323,22,129,314,42,353,"rear"]],
   [[44,251,26.25,321,22,29,311,41,350.5,"rear"],[123,243,112,319,25,124,310,59,353,"turned"]],
   [[44,242,33,324,22,30,315,36,353,"rear"],[105,241,119.5,320,22,129,314,45,353,"turned"]],
   [[49,242,39.5,323,22,35,314,37,353.5,"rear"],[103,242,120.25,313,24,128,302,43,352,"sole"]]
  ],
  zoro: [
   [[65,349,42.5,460,36,32,451,64,505,"toe"],[177,349,200,460,36,211,451,65,504,"toe"]],
   [[63,361,40,418,33,31,403,62,462,"rear"],[267,365,288.5,418,34,301,403,72,462,"turned"]],
   [[46,283,42.5,323,25,37,313,35,353,"rear"],[127,282,130.75,322,25,136,313,36,353,"rear"]],
   [[31,282,35.75,315,24,31,304,36,342,"rear"],[123,282,126.25,323,27,135,313,46,353.5,"turned"]],
   [[40,277,38.75,317,24,33,306,35,345,"rear"],[123,275,126.5,321,26,136,312,49,353.5,"turned"]],
   [[52,278,51.75,315,24,48,305,33,343.5,"rear"],[124,280,132,317,26,141,306,43,353.5,"sole"]]
  ],
  usopp: [
   [[64,345,46.5,447,33,34,437,68,491,"toe"],[172,345,184,447,33,199,437,70,491,"toe"]],
   [[67,353,37.5,424,33,33,398,65,472,"rear"],[262,352,282.5,424,34,300,398,85,472,"turned"]],
   [[45,271,39,325,23,33,303,47,353,"rear"],[124,270,129.75,325,23,136,303,46,353,"rear"]],
   [[34,270,30.5,321,23,28,299,39,352,"rear"],[133,270,122.75,326,25,133,303,60,353.5,"turned"]],
   [[38,268,29.5,316,23,29,294,38,350,"sole"],[130,268,133.5,326,23,140,303,45,353.5,"rear"]],
   [[62,265,41.5,309,25,40,287,51,353,"sole"],[130,266,130.75,321,23,136,299,44,350,"rear"]]
  ],
  chopper: [
   [[97,251,92.5,277,16,87,272,37,300,"toe"],[144,251,149,277,16,157,272,39,300,"toe"]],
   [[71,238,66,260,16,64,253,35,284,"rear"],[136,237,140,260,16,147,253,40,285,"turned"]],
   [[88,295,85,322,21,77,315,48,352,"rear"],[150,295,153.5,322,21,162,315,48,353,"rear"]],
   [[90,293,95.75,322,21,90,315,49,350.5,"rear"],[177,288,167.5,322,23,173,315,54,353,"rear"]],
   [[104,284,96,322,21,92,314,48,349,"rear"],[168,284,170.5,322,22,178,315,52,353.5,"rear"]],
   [[85,288,87,319,21,83,311,48,348,"rear"],[136,284,145.5,311,23,147,304,56,353.5,"sole"]]
  ]
 };
 const layers={},painters=new Map();
 // Standby and casting share a seaward wardrobe. Keep front and back
 // requirements independent so a missing layer only affects its own view.
 const ivoryPieces={front:['ivory-front'],back:['ivoryRear','ivory-back']};
 const warriorPieces={front:['cape','armor','shoulder','greave','shoe'],back:['cape','shoulder','greaveRear','bronzeRear','shoe']};
 function complete(ivory,front,hero){
  const pieces=ivory?ivoryPieces:warriorPieces;
  return decoded&&(hero!=='sanji'||!!layers.bracer)&&pieces[front?'front':'back'].every(name=>layers[name]);
 }
 let loading,decoded=false;
 function ready(){
  if(loading)return loading;
  const warriorAssets=new Set(['bracer',...warriorPieces.front,...warriorPieces.back]);
  const names=new Set([...ivoryPieces.front,...ivoryPieces.back,...warriorAssets]);
  loading=Promise.all(Array.from(names,async name=>{
   const image=new Image();
   try{
    image.src='rpg/souls/'+name+'.webp'+(warriorAssets.has(name)?'?v=ivory-guard-1':'');
    await image.decode();
    layers[name]=image;
   }catch{/* Keep a complete original if a required garment fails to load. */}
  })).then(()=>{decoded=true});
  return loading;
 }
 // Fit the folds between shoulder, belt and hem without distorting the
 // character underneath. Only garment pixels are resampled, once per atlas.
 function drape(ctx,img,rows,scale){
  if(!img)return;
  const w=img.naturalWidth,h=img.naturalHeight;
  for(let j=1;j<rows.length;j++){
   const [a,y0,x0,w0]=rows[j-1],[b,y1,x1,w1]=rows[j];
   const step=(b-a)*h/((y1-y0)*scale);
   for(let i=Math.round(y0*scale);i<Math.round(y1*scale);i++){
    const t=Math.max(0,(i/scale-y0)/(y1-y0)),width=w0+(w1-w0)*t,x=x0+(x1-x0)*t;
    ctx.drawImage(img,0,(a+(b-a)*t)*h,w,step,x-width/2,i/scale,width,1/scale);
   }
  }
 }
 function piece(ctx,img,x,top,w,h,mirror=false){
  ctx.save();ctx.translate(x,top);
  if(mirror)ctx.scale(-1,1);
  ctx.drawImage(img,-w/2,0,w,h);ctx.restore();
 }
 // Shaded limbs in pose coordinates, before adding guards or fabric.
 function segment(ctx,x,y,u,v,a,b,colors){
  const len=Math.hypot(u-x,v-y);
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(x-u,v-y));
  const g=ctx.createLinearGradient(-a/2,0,a/2,0);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-a/2,0);
  ctx.arc(0,0,a/2,Math.PI,2*Math.PI);
  ctx.lineTo(b/2,len);ctx.arc(0,len,b/2,0,Math.PI);ctx.closePath();ctx.fill();
  ctx.restore();
 }
 function plate(ctx,img,x,y,u,v,width){
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(x-u,v-y));
  piece(ctx,img,0,-width*.12,width,Math.hypot(u-x,v-y)+width*.22);
  ctx.restore();
 }
 // Only bare arms are present in these cuts. Sleeves, straps and
 // wrist wraps are part of the old costume and are left on the source.
 const armCuts={
  luffy:'M0 122L79 118L77 155L65 188L53 224L43 251L53 277V289H0Z M156 119L156 165L171 204H251V145L179 137L171 111Z',
  usopp:'M0 114L81 109L79 140L60 192L49 228L43 245L57 268V278H0Z',
  chopper:'M0 174L93 163L78 194L72 216L66 226H0Z M144 164L153 185L161 199H232V148H169Z'
 };
 const satin=['#69432f','#b48b64','#e4c9a8','#fff6e5','#f6dfbe','#c5a383','#77503b'];
 const warm=['#653621','#d88e5c','#fbb578','#ffc187','#ffc588','#efa269','#783b1e'];
 // Rebuild the parts hidden by the rolled coat and striped armband
 // in the final pose. Keep the hand holding the line at its exact grip.
 function frontArms(ctx,hero,restore){
  function skin(path,shadow,x,y,u,v){
   const light=ctx.createLinearGradient(x,y,u,v);
   for(const [p,c] of [[0,'#db8f60'],[.22,'#f8b67e'],[.57,'#ffcb99'],[1,'#e99c62']])light.addColorStop(p,c);
   const arm=new Path2D(path);
   ctx.fillStyle=light;ctx.fill(arm);
   ctx.save();ctx.clip(arm);ctx.fillStyle='#aa562984';ctx.fill(new Path2D(shadow));ctx.restore();
   ctx.strokeStyle='#4f2719';ctx.lineWidth=1.45;ctx.stroke(arm);
  }
  if(hero==='sanji'){
   segment(ctx,50,125,31,188,32,27,satin);
   segment(ctx,151,125,162,185,32,27,satin);
   for(const arm of guards[0])plate(ctx,layers.bracer,...arm);
  }else if(hero==='zoro'){
   skin('M53 132Q41 153 38 179L31 199Q26 204 24 225L19 264L37 267L47 231Q54 218 54 207Q66 193 70 172L84 139Z',
    'M83 135L61 182L49 202L49 196L43 209Q46 207 50 207L46 224L34 261L41 267L60 221L82 164Z',30,205,59,215);
   skin('M155 140Q161 163 177 189Q180 205 190 206Q209 207 237 182L241 163Q218 172 208 171L200 172Q196 148 184 129Z',
    'M158 144Q169 169 183 187Q186 200 193 201Q211 200 235 177L241 187L205 215L179 206Z M190 183Q193 173 205 171Q195 175 190 183Z',182,203,201,170);
  }else if(hero==='usopp'){
   skin('M149 130Q154 154 179 186Q186 193 204 184L236 161L229 144Q214 151 194 157L190 158Q185 138 172 121Z',
    'M151 128Q166 160 185 183Q195 186 232 158L240 168L184 201L150 159Z M184 165Q185 159 195 157Q188 160 184 165Z',170,183,194,151);
  }
  if(armCuts[hero])restore(armCuts[hero]);
 }
 // Keep only exposed skin. The bag straps, rolled cuffs and wrist wraps
 // in the base art are outside these paths. Index 1 is the standing pose.
 const rearSkin={
  luffy:[null,
   'M118 92Q109 115 133 131L150 149L163 172L181 193L188 211H216V90Z',
   'M97 81Q94 106 109 125L117 139H146V78Z',
   'M96 89L94 109L101 114L107 115L120 122H162V40H118L112 76Z',
   'M89 76L97 98L106 96H162V30H104L95 61Z',
   'M77 83L90 111L100 120H137V78Z'],
  usopp:[null,
   'M161 81L164 108L179 125L192 148L199 165L218 186L231 198H261V78Z',
   'M113 94L115 126L121 154L139 153L142 134L128 128L128 92Z',
   'M100 100L96 116L102 119L116 117L150 119H170V39H127L125 92Z',
   'M100 93L105 102L119 93L156 105V18H128L128 44L109 66Z',
   'M99 95L103 107L114 112L125 128H167V85Z'],
  chopper:[null,
   'M111 137L110 157L119 159L139 180L161 182V134Z',
   'M148 187L154 213L163 228H212V177H157Z',
   'M155 181L146 194L147 207L173 206L199 205L229 154L196 146Z',
   'M160 169L164 189L181 190L217 170L235 119L197 122Z',
   'M146 180L136 191L139 202L155 206L180 215L219 196V166Z']
 };
 // Elbow and wrist locations for the limbs hidden by the old clothes.
 // A shorter second line is the far arm, emerging behind the near arm.
 const rearJoints={
  luffy:[null,[[135,144,182,200,18]]],
  zoro:[null,
   [[184,145,221,181,32],[163,143,211,199,21]],
   [[134,120,145,100,24]],
   [[130,94,125,53,24],[87,73,107,51,17]],
   [[111,67,118,37,21],[86,60,108,40,16]],
   [[132,109,150,95,22]]],
  usopp:[null,
   [[161,139,218,199,20]],[[133,138,148,108,19]],
   [[106,101,119,60,17]],[[102,59,119,36,16]],[]]
 };
 function rearArms(ctx,hero,i,restore){
  const suit=hero==='sanji',zoro=hero==='zoro';
  const joints=suit?guards[i]:rearJoints[hero]?.[i];
  if(joints){
   const [x,y]=shoulders[hero][i].at(-1);
   const colors=suit?satin:warm;
   for(let n=joints.length-1;n>=0;n--){
    const [u,v,a,b,w]=joints[n];
    ctx.save();
    if(n||hero==='luffy'||(hero==='usopp'&&i!==2))ctx.globalCompositeOperation='destination-over';
    if(suit&&i===1){
     ctx.save();ctx.globalCompositeOperation='destination-over';
     segment(ctx,85,155,118,207,21,15,satin);ctx.restore();
    }
    if(!n&&(suit||zoro))segment(ctx,x,y,u,v,w*1.2,w,colors);
    segment(ctx,u,v,a,b,w*.96,w*.68,colors);
    ctx.restore();
    if(suit)plate(ctx,layers.bracer,u,v,a,b,w*1.12);
   }
  }
  if(rearSkin[hero])restore(rearSkin[hero][i]);
 }
 // Each thigh has its own taper, inset panel and knee border. Keep
 // the leg continuous where its angle changes at the top of the boot.
 function thigh(ctx,x,y,k,l,d){
  const length=Math.hypot(x-k,y-l);
  ctx.save();ctx.translate(k,l);ctx.rotate(Math.atan2(x-k,l-y));
  const panel=new Path2D(`M${-d*.68} ${-length}
   Q${-d*.7} ${-length*.47} ${-d*.49} 0 Q0 ${d*.4} ${d*.49} 0
   Q${d*.7} ${-length*.47} ${d*.68} ${-length}Z`);
  const light=ctx.createLinearGradient(-d*.63,0,d*.63,0);
  satin.forEach((c,i)=>light.addColorStop(i/(satin.length-1),c));
  ctx.fillStyle=light;ctx.fill(panel);
  ctx.strokeStyle='#76472e';ctx.lineWidth=d*.036;ctx.stroke(panel);
  ctx.clip(panel);
  const shade=ctx.createLinearGradient(0,-length,0,0);
  shade.addColorStop(0,'#562612c9');shade.addColorStop(.62,'#71381654');shade.addColorStop(.84,'#8a411500');shade.addColorStop(1,'#732c1466');
  ctx.fillStyle=shade;ctx.fill(panel);
  for(const side of [-1,1]){
   ctx.beginPath();ctx.moveTo(side*d*.5,-length);
   ctx.quadraticCurveTo(side*d*.55,-length*.42,side*d*.27,-d*.49);
   ctx.quadraticCurveTo(side*d*.21,-d*.28,0,-d*.17);
   for(const [w,color] of [[.093,'#955722'],[.052,'#edb950'],[.019,'#fff0bf']]){
    ctx.lineWidth=d*w;ctx.strokeStyle=color;ctx.stroke();
   }
  }
  ctx.restore();
 }
 // A lifted foot turns its sole to the camera. Its heel still belongs
 // at the ankle, while the toe swings with the individual casting pose.
 function sole(ctx,a,top,mid,width,bottom){
  const x=mid+(mid-a)*.35,y=top+(bottom-top)*.44;
  const end=bottom-width*.32;
  ctx.save();ctx.translate(a,y);ctx.rotate(Math.atan2(a-x,end-y));
  const length=Math.hypot(a-x,end-y);
  const sole=new Path2D(`M${-width*.24} 0 Q${-width*.24} ${-width*.39} 0 ${-width*.39}
   Q${width*.24} ${-width*.39} ${width*.24} 0 L${width*.31} ${length}
   Q${width*.31} ${length+width*.30} 0 ${length+width*.30}
   Q${-width*.31} ${length+width*.30} ${-width*.31} ${length}Z`);
  ctx.fillStyle='#805336';ctx.fill(sole);
  for(const [weight,tone] of [[.079,'#512d1e'],[.043,'#d8ad68']]){
   ctx.lineWidth=weight*width;ctx.strokeStyle=tone;ctx.stroke(sole);
  }
  ctx.lineWidth=width*.036;ctx.strokeStyle='#502d1e';
  for(let j=0;j<4;j++){
   const dy=length*j/3;
   ctx.beginPath();ctx.moveTo(-width*.21,dy);ctx.quadraticCurveTo(0,dy-width*.07,width*.21,dy);ctx.stroke();
  }
  ctx.restore();
 }
 function warriorLeg(ctx,front,hip,waist,leg){
  const [k,l,a,ay,d,mid,top,width,bottom,direction]=leg;
  // The thigh starts under the belt. The fitted lining follows the
  // bend of the knee and joins the boot underneath the shin plate.
  segment(ctx,k,l,a,ay,d*.90,d*.54,satin);
  thigh(ctx,hip,waist+d*.53,k,l,d);
  plate(ctx,front?layers.greave:layers.greaveRear,k,l,a,ay,d*1.18);
  if(front){
   piece(ctx,layers.shoe,mid,top,width,bottom-top,mid<a);
  }else if(direction==='sole'||direction==='crossed'){
   piece(ctx,layers.bronzeRear,a,top,d*1.1,(bottom-top)*.73,a>mid);
   sole(ctx,a,top,mid,width,bottom);
  }else{
   if(direction==='turned')piece(ctx,layers.shoe,mid,top+(bottom-top)*.26,width,(bottom-top)*.74,mid<a);
   piece(ctx,layers.bronzeRear,a,top,Math.min(width,(bottom-top)*.87),bottom-top,mid<a);
  }
 }
 function warrior(ctx,hero,i,restore,sy){
  const [x,y,span,bx,by,hx,hem,frontEnd]=marks[hero][i],front=i===0;
  const {head,hands}=keep[hero][i], [left,right]=legs[hero][i];
  const knee=(left[1]+right[1])/2;
  if(front){
   // The lining hangs behind the two legs, independent of the short
   // armored skirt. Fit its width to this hero's stance at the knee.
   const center=(left[0]+right[0])/2;
   const spread=right[0]-left[0]+1.55*(left[4]+right[4]);
   drape(ctx,layers.cape,[[0,y,x-span*.08,span*1.86],
    [.47,by,bx-span*.03,span*1.33],[1,knee,center,spread]],sy);
   ctx.save();
   ctx.globalCompositeOperation='source-atop';
   const lining=ctx.createLinearGradient(0,by,0,knee);
   lining.addColorStop(0,'#47273b55');lining.addColorStop(1,'#64362339');
   ctx.fillStyle=lining;ctx.fillRect(0,y,GlacierTailor.patterns.front[hero][0],knee-y);
   ctx.restore();
  }
  const offset=span*(front ? .2 : .14);
  warriorLeg(ctx,front,bx-offset,by,left);
  warriorLeg(ctx,front,bx+offset,by,right);
  if(front){
   drape(ctx,layers.armor,[[0,y-span*.09,x,span],[.56,by,bx,span*1.09],[1,frontEnd,hx,hem]],sy);
   frontArms(ctx,hero,restore);
  }else{
   // The cape falls over a fitted back, with both hip joints inside
   // the waist and enough fabric to span the widest planted stance.
   segment(ctx,x,y+span*.41,bx,by,span*.81,span*.71,satin);
   drape(ctx,layers.cape,[[0,y,x-span*.09,span*2.22],
    [.28,(y+by)/2,(x+bx)/2-span*.064,span*1.69],
    [.48,by,bx-span*.03,span*1.36],[1,knee,hx,hem]],sy);
   rearArms(ctx,hero,i,restore);
  }
  for(const [u,v,w] of shoulders[hero][i])piece(ctx,layers.shoulder,u,v-w*.52,w,w,u<x);
  restore(head);restore(hands);
 }
 // The reference dress has an open back, gold waistband and a single
 // hanging fold. Only sample fabric, never the figure underneath it.
 function rearGown(ctx,hero,i,restore,sy){
  const [head,arms,shoes]=dressCuts[hero][i];
  const [neck,back,waist,hip,knee,hem,upperHip]=rearGowns[hero][i];
  const width=GlacierTailor.patterns[i===1?'back':'cast'][hero][0];
  const [x,y,w]=waist,tex=layers['ivory-back'];
  const ground=Math.min(...shoes.map(p=>p[1])),unit=i===1?1:.75;
  const bottom=ground-13*unit;
  // Use the unaltered body as the alpha matte down to the waistband.
  restore('M0 0H'+width+'V'+y+'H0Z');
  ctx.save();ctx.globalCompositeOperation='source-atop';
  const skin=ctx.createLinearGradient(x-w*.2,0,x+w*.21,0);
  for(const [p,c] of [[0,'#8b503a'],[.1,'#cb8462'],[.35,'#f6bd98'],[.52,'#f8c7a4'],[.8,'#f1b48d'],[1,'#a46449']])skin.addColorStop(p,c);
  ctx.fillStyle=skin;
  const body=new Path2D('M0 '+neck[1]+'H'+width+'V'+y+'H0Z');
  ctx.fill(body);
  // The wrap of the top runs under the hair and above the bare waist.
  const band=back[1]+(y-back[1])*.5;
  drape(ctx,layers.ivoryRear,[[0,neck[1],neck[0],neck[2]],[.118,back[1],back[0],back[2]],[.177,band,x,w*1.25]],sy);
  ctx.drawImage(tex,124,270,96,22,x-w*.29,band-2*unit,w*.58,6*unit);
  const light=ctx.createLinearGradient(0,band+3*unit,0,y);
  light.addColorStop(0,'#77361985');light.addColorStop(.3,'#ffc09400');light.addColorStop(.76,'#ffc09400');light.addColorStop(1,'#77361955');
  ctx.fillStyle=light;ctx.fill(new Path2D('M0 '+(band+3*unit)+'H'+width+'V'+y+'H0Z'));
  if(hero==='robin'){
   // Shade only the old cap sleeve, following her original shoulder.
   const [u,v,a,b,path,seam]=[null,
    [104,99,132,86,'M97 66H142V116L116 111Q106 107 104 96Z','M104 77Q127 66 133 86L136 102L132 91Q128 68 104 78Z M116 112Q108 105 108 99Q111 105 117 111Z'],
    [88,92,103,88,'M78 71H114V100L92 102Q81 96 78 71Z','M87 72Q104 73 103 93Q102 75 87 73Z'],
    [87,95,87,71,'M79 70Q95 67 102 78L105 93Q94 99 84 96Q78 89 79 70Z','M78 74Q90 66 101 76Q90 68 78 75Z M83 95Q92 97 100 93Q94 99 83 96Z'],
    [101,82,86,63,'M81 68Q89 57 104 67L107 75Q102 87 85 92Z','M82 68Q92 55 104 69Q92 58 82 69Z M92 89L105 76Q101 84 92 90Z'],
    [79,102,84,78,'M67 76H93L101 99L76 104Q70 99 67 76Z','M78 77Q88 76 95 87Q87 78 78 78Z M73 100Q83 103 92 98Q83 105 73 101Z']
   ][i];
   const arm=ctx.createLinearGradient(u,v,a,b);
   for(const [p,c] of [[0,'#ac674e'],[.27,'#e3a887'],[.48,'#f4bf99'],[.83,'#ffcfad'],[1,'#daa081']])arm.addColorStop(p,c);
   ctx.fillStyle=arm;ctx.fill(new Path2D(path));
   ctx.fillStyle='#532e27';ctx.fill(new Path2D(seam));
  }
  ctx.restore();
  // Fit each cross section of the rear panel to the corresponding
  // position on the original pose. Exclude the hand and the model's feet.
  const scale=hem[2]/332,fold=bottom-28*scale;
  const rows=[[270,y,x,w*.38,120,230]];
  if(upperHip)rows.push([301,upperHip[1],upperHip[0],upperHip[2]*.43,112,238]);
  rows.push([349,hip[1],hip[0],hip[2]*.5,99,252],
   [460,knee[1],knee[0],knee[2]*.57,78,266],
   [621,hem[1]-12,hem[0],hem[2]*.84,43,300],
   [678,fold,hem[0],339*scale,0,339]);
  for(let j=1;j<rows.length;j++){
   const [a,y0,x0,w0,l0,r0]=rows[j-1],[b,y1,x1,w1,l1,r1]=rows[j];
   const step=(b-a)/((y1-y0)*sy);
   for(let n=Math.round(y0*sy);n<Math.round(y1*sy);n++){
    const t=Math.max(0,(n/sy-y0)/(y1-y0)),span=w0+(w1-w0)*t,c=x0+(x1-x0)*t;
    const v=a+(b-a)*t,l=l0+(l1-l0)*t,r=r0+(r1-r0)*t,k=span/(r-l);
    const left=Math.max(0,l-Math.max(0,v-444)*.25);
    ctx.drawImage(tex,left,v,339-left,step,c-span/2+(left-l)*k,n/sy,(339-left)*k,1/sy);
   }
  }
  // Keep the scalloped edge of the design. Continue the folds behind
  // the openings for the old heels, which were placed for another pose.
  ctx.save();ctx.translate(hem[0]-169.5*scale,Math.round(fold*sy)/sy);
  ctx.scale(scale,scale);
  const holes='M79 22Q85 0 110 0L118 7V34H79Z M228 13Q230 -3 246 4L270 15V34H226Z';
  ctx.save();ctx.clip(new Path2D('M0 0H339V34H0Z '+holes),'evenodd');
  ctx.drawImage(tex,0,678,339,34,0,0,339,34);
  ctx.restore();ctx.clip(new Path2D(holes));
  ctx.drawImage(tex,118,678,24,32,77,0,43,32);
  ctx.drawImage(tex,201,678,27,32,225,0,44,32);
  ctx.restore();
  // Preserve the original stance. The small gold sandals are anchored
  // separately, so neither foot moves when the cloth swings around it.
  for(const [ankle,floor] of shoes){
   ctx.save();ctx.globalCompositeOperation='destination-over';ctx.translate(ankle,floor);ctx.scale(.83*unit,.83*unit);
   ctx.translate(-99,-718);
   ctx.clip(new Path2D('M81 699Q85 680 110 679L115 692V718H80Z'));
   ctx.drawImage(tex,76,676,42,44,76,676,42,44);ctx.restore();
  }
  // Drape the far-side sleeve only where it emerges under the hair.
  ctx.save();
  ctx.translate(x-w*.17,y);
  ctx.transform(.81*unit,0,(hip[0]-x-6*unit)/105,.58*unit,0,0);
  ctx.translate(-104,-272);
  const sleeve='M116 183L119 252Q107 316 92 476L81 406L80 358L82 256L84 237Z';
  ctx.clip(new Path2D(sleeve));
  ctx.globalCompositeOperation='source-atop';
  ctx.drawImage(tex,70,181,51,293,70,181,51,293);
  ctx.globalCompositeOperation='source-over';
  ctx.clip(new Path2D('M104 274Q82 326 76 385L78 482H121V274Z'));
  ctx.drawImage(tex,70,273,51,206,70,273,51,206);
  ctx.restore();
  ctx.save();ctx.globalCompositeOperation='copy';
  restore(arms);restore(head);
  ctx.restore();
 }
 function gown(ctx,hero,i,restore,sy){
  if(i!==0)return rearGown(ctx,hero,i,restore,sy);
  // Only the fabric and the wrist ornament come from the original
  // 346 x 720 design. All cuts are expressed in that design's pixels.
  const nami=hero==='nami',art=layers['ivory-front'];
  const [x,span]=nami?[97,82]:[91,93];
  const [head,arms,neck]=dressCuts[hero][0];
  const fabric=document.createElement('canvas');
  fabric.width=art.naturalWidth;fabric.height=art.naturalHeight;
  const paint=fabric.getContext('2d');
  function cut(path){
   paint.clearRect(0,0,fabric.width,fabric.height);
   paint.save();paint.clip(new Path2D(path));paint.drawImage(art,0,0);paint.restore();
  }
  // Source y, destination y, left and right extent of each source band.
  function panel(a,b,rows){
   for(let j=1;j<rows.length;j++){
    const [v,y0,l0,r0]=rows[j-1],[w,y1,l1,r1]=rows[j];
    const scale=(w-v)/((y1-y0)*sy);
    for(let k=Math.round(y0*sy);k<Math.round(y1*sy);k++){
     const t=(k/sy-y0)/(y1-y0),l=l0+(l1-l0)*t,r=r0+(r1-r0)*t;
     ctx.drawImage(fabric,a,v+(w-v)*t,b-a,scale,l,k/sy,r-l,1/sy);
    }
   }
  }
  function silk(path,a,b,colors){
   const gradient=ctx.createLinearGradient(a,0,b,0);
   colors.forEach((c,j)=>gradient.addColorStop(j/(colors.length-1),c));
   ctx.fillStyle=gradient;ctx.fill(new Path2D(path));
  }
  // The two characters have different builds and leg spacing.
  const skin=nami?['#ac6343','#f8bc93','#ffd2ad','#fac29c','#a86045']:['#a96748','#f6c39f','#ffdcbb','#facba9','#a36147'];
  // Restore each original sandal, including its toes. Tint the leather
  // without flattening either the original shadows or the painted outlines.
  const footY=nami?445:427,waist=nami?222:201;
  const shoeCut=nami?'M15 445Q26 450 48 446V512H0V476Z M137 446Q156 450 172 445L195 501V512H137Z':'M22 427Q33 431 51 427V487H0V457Z M113 427Q128 431 146 427L170 481V487H109Z';
  restore(shoeCut);
  const ty=Math.round(footY*sy),w=ctx.canvas.width,h=ctx.canvas.height-ty;
  const frame=ctx.getImageData(0,ty,w,h),data=frame.data;
  for(let j=0;j<data.length;j+=4){
   if(!data[j+3])continue;
   const r=data[j],g=data[j+1],b=data[j+2];
   if(nami?(r>197||g>135||b>110||r<g*1.33):(b<g||r>176))continue;
   const l=Math.min(1,(r+g+(nami?0:b))/(2.1*114));
   data[j]=21+218*l;data[j+1]=10+166*l;data[j+2]=4+85*l;
  }
  const feet=document.createElement('canvas');feet.width=w;feet.height=h;
  feet.getContext('2d').putImageData(frame,0,0);
  ctx.clearRect(0,ty/sy,w/sy,h/sy);
  // The lining and the two overskirts are separate pieces. Legs remain
  // at each angler's own knee, ankle and foot positions between the layers.
  cut('M171 368H179L191 489L208 604L215 699H128L135 610L151 493Z');
  ctx.drawImage(fabric,127,368,89,331,nami?12:14,nami?258:234,nami?164:140,nami?243:241);
  if(nami){
   ctx.fillStyle='#d5926e';ctx.fill(new Path2D('M76 268H93V281H76Z M101 268H116V281H101Z'));
   restore('M45 280H150L157 361L167 403V447H20L32 355Z');
  }else{
   // The everyday wrap covers the left knee. Continue the visible shins
   // under the slit, keeping the original leg on the right.
   for(const [x1,y1,x2,y2,thigh,knee] of [[72,249,53,328,36,27],[109,249,125,328,36,25]]){
    segment(ctx,x1,y1,x2,y2,thigh,knee,skin);
   }
   segment(ctx,53,328,35,429,26,16,skin);
   segment(ctx,125,328,128,429,24,16,skin);
   restore('M126 310L119 340L114 390L120 427H135L133 377L134 343Z');
   // Follow the original arm and shin ink at the transition out of the wrap.
   ctx.strokeStyle='#672e1cba';ctx.lineWidth=.9;
   ctx.stroke(new Path2D('M91 254L68 328Q58 370 43 426 M91 254L112 324Q114 392 120 427'));
  }
  // Neck and hair, with a bare waist above the central knot.
  // Match the neckline and waist to the original silhouette. Only the
  // hanging scarf and the skirt may extend beyond that contour.
  restore('M0 0H'+w+'V'+waist+'H0Z');
  ctx.save();ctx.globalCompositeOperation='source-atop';
  if(!nami){
   silk('M35 97L59 89L79 71L103 71L119 86L146 96V122L120 146H50L35 122Z',36,148,['#14161f','#303445','#15151e','#2e3241','#171721']);
   silk('M81 79Q76 87 55 91Q43 93 42 104L41 132L56 140L82 106L104 109L126 141L140 132L138 111Q137 94 127 92Q110 89 101 80Z',39,142,['#b27451','#ffd7b7','#ffdabb','#ffdebf','#ffdbba','#ffdab9','#bc7c58']);
  }
  silk(nami?'M75 115L86 109L108 109L121 116Q131 138 134 155Q116 184 122 195L144 233H50L73 195Q79 183 61 157Z':'M63 106L76 87L104 86L117 105L127 128Q107 156 116 174L133 207H50L65 170Q67 153 55 127Z',x-span*.38,x+span*.38,skin);
  if(!nami){
   silk('M80 80L102 80L109 87L123 92L123 111L124 118L91 106L57 118L54 100L59 91L75 86Z',53,131,['#ffdbba','#ffdebe','#ffdfbf','#ffdcbc','#f4c19e']);
  }
  restore(neck);
  const navel=nami?199:180;
  const shadow=ctx.createRadialGradient(x,navel,0,x,navel,3.5);
  shadow.addColorStop(0,'#752610c0');shadow.addColorStop(1,'#ca885000');
  ctx.fillStyle=shadow;ctx.beginPath();ctx.ellipse(x,navel,1.6,3.2,0,0,7);ctx.fill();
  // V-neck bodice and the gold underbust band.
  cut('M143 142L146 142L177 188L210 136Q220 140 228 165Q234 181 223 194L216 225L184 210L177 216L168 210L137 225L130 194Q121 185 124 166Q126 153 143 142Z');
  panel(120,232,nami?[[135,112,57,138],[181,153,56,139],[226,182,62,132]]:[[135,88,50,131],[181,129,45,137],[226,154,51,130]]);
  ctx.restore();
  // One central knot joins the two long, open gold-edged panels.
  cut('M123 267L167 284Q176 280 187 284L229 267Q251 302 260 387L283 465L315 620L346 670V720H261L248 696L256 682Q217 584 189 364Q177 377 163 365Q113 578 65 693L59 718H0V610L55 508L78 397L95 334Z');
  const belt=nami?[[267,205,-42,234],[300,230,-39,232],[365,277,-24,217]]:[[267,181,-47,225],[300,208,-42,221],[365,251,-27,207]];
  panel(0,346,belt);
  panel(0,173,nami?[[365,277,-24,96.5],[491,349,-18,83],[585,412,-9,69],[650,462,-6,58],[710,504,-1,53]]:[[365,251,-27,90],[491,326,-17,81],[585,390,-9,70],[650,438,-6,59],[710,479,-1,53]]);
  panel(173,346,nami?[[365,277,96.5,217],[491,349,110,213],[585,412,125,203],[650,462,136,199],[710,504,141,195]]:[[365,251,90,207],[491,326,96,191],[585,390,102,175],[650,438,109,168],[710,479,112,164]]);
  ctx.drawImage(feet,0,ty/sy,w/sy,h/sy);
  if(nami)restore('M2 497Q10 487 26 492Q35 489 38 499Q16 508 2 497Z M150 499Q153 489 166 492Q181 488 188 500Q171 508 150 499Z');
  for(const [a,b,c,d] of nami?[[30,457,25,482],[157,457,163,482]]:[[35,436,30,460],[128,436,134,460]]){
   for(const n of [-1,1]){
    ctx.beginPath();ctx.moveTo(a+n*8,b);ctx.quadraticCurveTo((a+c)/2,(b+d)/2,c-n*10,d);
    for(const [color,width] of [['#65391c',3],['#d4a25d',2],['#ffdf95',.72]]){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
   }
  }
  // Keep the opaque forearm in front without cutting into the skirt.
  ctx.save();ctx.globalCompositeOperation='source-atop';
  restore(arms);
  ctx.restore();
  ctx.save();ctx.beginPath();ctx.rect(0,waist,w,160);ctx.clip();
  restore(arms);ctx.restore();
  if(!nami){
   const blend=ctx.createLinearGradient(0,120,0,135);
   blend.addColorStop(0,'#ffdbb900');blend.addColorStop(.45,'#fed2ae');blend.addColorStop(1,'#faccab00');
   ctx.fillStyle=blend;ctx.fill(new Path2D('M42 119H51L57 134L42 136Z M130 119L138 119L140 136H128Z'));
  }
  ctx.save();ctx.globalCompositeOperation='copy';
  restore(head);
  ctx.restore();
  // Hanging scarf, ending just short of the bracelet.
  cut('M229 162Q238 190 261 222L285 225Q285 323 284 341L263 373L251 332L223 228L223 194Q232 184 229 162Z');
  panel(222,286,nami?[[162,152,129,174],[222,186,138,189],[263,210,149,186],[342,254,146,181],[374,269,145,179]]:[[162,127,123,163],[222,154,128,177],[263,180,138,172],[342,224,134,167],[374,241,135,165]]);
  if(!nami){
   cut('M281 226L303 221Q301 234 307 244L285 252Q276 243 281 226Z');
   ctx.drawImage(fabric,276,219,32,34,161,139,20,21);
  }
 }
 function dress(ctx,hero,view,count){
  const ivory=!!dressCuts[hero];
  if(!complete(ivory,view==='front',hero))return;
  const pattern=GlacierTailor.patterns[view][hero],cast=view==='cast';
  const width=pattern[0],height=cast?360:pattern[1];
  const w=ctx.canvas.width,h=ctx.canvas.height,cell=w/count,sy=h/height;
  // Keep an untouched copy for skin, hair and hands in each pose.
  const saved=document.createElement('canvas');saved.width=w;saved.height=h;
  const copy=saved.getContext('2d');
  if(!copy)return;
  copy.drawImage(ctx.canvas,0,0);
  // Only clear a complete, decoded outfit. Never use the old coat or
  // trousers as the silhouette for armor, boots or a leg hidden by cloth.
  ctx.clearRect(0,0,w,h);
  for(let j=0;j<count;j++){
   const i=cast?2+j:view==='front'?0:1;
   ctx.save();ctx.translate(j*cell,0);ctx.scale(cell/width,sy);
   ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
   function restore(path){
    ctx.save();ctx.clip(new Path2D(path));
    ctx.drawImage(saved,j*cell,0,cell,h,0,0,width,height);ctx.restore();
   }
   (ivory?gown:warrior)(ctx,hero,i,restore,sy);
   ctx.restore();
  }
 }
 function dyeFor({hero,front,original,inStrip}){
  if(!marks[hero]&&!dressCuts[hero])return;
  ready();
  const view=front?'front':original?'back':'cast',count=view==='cast'&&inStrip?4:1;
  // Changing the callback once after decoding invalidates the temporary original.
  const key=hero+'/'+view+'/'+count+'/'+decoded;
  if(!painters.has(key))painters.set(key,ctx=>dress(ctx,hero,view,count));
  return painters.get(key);
 }
 // Casting already follows the deck contact marks in BabaArt. Standby
 // uses a separate full-height illustration, with its own stance.
 const bootContacts={
  luffy:[[33,465],[213,464]],zoro:[[34,462],[297,462]],sanji:[[68,469]],
  usopp:[[32,472],[295,472]],chopper:[[65,284],[145,285]]
 };
 const contacts={},frontContacts={};
 function heelContacts(p){
  const hero=p.hero,ivory=!!dressCuts[hero];
  if(p.front&&legs[hero]&&complete(false,true,hero)){
   const [w,h]=GlacierTailor.patterns.front[hero];
   return frontContacts[hero]??=legs[hero][0].map(leg=>[leg[5]/w,leg[8]/h]);
  }
  if(!p.original||p.front)return p.feet;
  if((!ivory&&!bootContacts[hero])||!complete(ivory,false,hero))return p.feet;
  const [w,h]=GlacierTailor.patterns.back[hero];
  const heels=ivory?dressCuts[hero][1][2]:bootContacts[hero];
  return contacts[hero]??=heels.map(([x,y])=>[x/w,y/h]);
 }
 return {ready,dyeFor,heelContacts,
  handPath:(hero,i)=>keep[hero]?.[i].hands,
  headPath:(hero,i)=>keep[hero]?.[i].head||dressCuts[hero][i][0],
  legMarks:(hero,i)=>legs[hero]?.[i]
 };
})();
