'use strict';
// These are garment layers. The game continues to use each hero's own art,
// sprite dimensions, grips, wing anchors and animation frames.
const SoulOutfit=(()=>{
 // Per-pose tailoring marks in the same units as GlacierTailor.patterns.
 // Shoulder x/y, shoulder span, belt x/y, hem x/y, hem span.
 // Entries are front, back, then the four seaward poses.
 const marks={
  nami:[
   [97,112,82,98,198,98,451,190],[109,98,70,108,188,110,434,207],
   [72,87,55,68,146,67,320,130],[78,99,51,64,159,67,319,129],
   [69,80,55,64,144,68,318,131],[65,86,52,61,144,69,316,129]
  ],
  robin:[
   [91,87,93,91,187,89,425,179],[115,76,73,108,178,91,409,170],
   [68,76,68,68,147,68,308,124],[65,77,67,63,152,69,309,125],
   [63,69,66,64,146,66,303,124],[59,77,65,55,147,60,306,116]
  ],
  sanji:[
   [100,95,135,101,239,101,416,189],[53,74,103,66,191,65,401,127],
   [62,65,83,63,155,63,302,120],[57,74,82,57,157,61,302,118],
   [57,65,84,62,152,63,300,120],[52,69,81,59,152,63,303,117]
  ],
  luffy:[
   [116,109,121,116,231,116,410,197],[98,89,82,118,188,117,380,200],
   [71,79,68,76,155,74,293,137],[69,90,69,72,165,73,296,136],
   [64,80,69,70,152,72,294,136],[57,86,68,68,154,72,293,137]
  ],
  zoro:[
   [121,94,149,121,220,121,405,212],[124,78,132,151,193,145,377,249],
   [84,66,97,87,151,84,293,154],[80,73,97,83,159,84,295,154],
   [76,66,97,76,151,80,291,154],[100,78,94,84,151,83,290,154]
  ],
  usopp:[
   [117,102,120,117,206,117,400,199],[153,93,98,153,184,156,376,235],
   [86,97,81,87,164,84,299,144],[79,106,79,81,170,78,302,141],
   [76,95,76,87,163,84,297,145],[79,107,73,92,166,86,297,145]
  ],
  chopper:[
   [117,165,87,118,219,118,270,116],[81,141,81,99,199,87,258,134],
   [119,180,84,119,252,119,318,148],[119,185,86,116,251,113,317,148],
   [131,173,84,136,242,128,312,149],[111,180,83,109,246,106,315,145]
  ]
 };
 // In front, retain the neckline behind the bodice. From behind, hair
 // overlaps the waist and needs its own cut above the new fabric.
 // Each pose has head/hair, visible arms, neckline, shoes and sleeve caps.
 // Shoes use heel x and ground y. Front views add ankle y, toe x and width.
 const dressCuts={
  nami:[
   ['M0 0H174V190H151L139 172L132 121L122 115L114 108H81L72 115L58 120L51 134L45 172L23 194H0Z',
    'M0 133L58 118L72 116L67 130Q55 150 64 168L53 201L39 230L36 263L43 290L41 325H0Z M124 116L128 132Q139 152 131 167L143 191L148 209H227V107L152 125L135 117Z',
    'M87 90H108L111 112L115 126Q117 144 98 146Q74 143 79 126L83 112Z',
    [[32,511,452,24,46],[155,511,452,168,46]],[]],
   ['M0 0H224V90H104L98 108L94 125L84 133L85 146L82 159L77 182H0Z',
    'M108 93Q98 107 114 130L130 156L143 186L153 205L157 217L166 241H224V87Z',
    '',[[43,484],[171,484]],[]],
   ['M0 0H100L93 79L90 92L81 107L81 119L77 120L73 128L56 133L46 141H0Z',
    'M92 81L92 106L96 119L87 132L92 141H140V75Z',
    '',[[24,353],[108,353]],[]],
   ['M0 0H96L88 88L81 98L77 109L73 115L77 122L69 137L62 137L54 149L39 152H0Z',
    'M91 38H140V114L98 110L90 118Q81 118 82 97L89 87Z',
    '',[[25,353],[97,353]],[]],
   ['M0 0H89L83 78L82 97L71 110L71 128L57 137L41 143H0Z',
    'M84 26H140V103L95 101L89 102L88 92L84 81Z',
    '',[[26,353],[114,353]],[]],
   ['M0 0H90L82 85L82 101L73 110L74 123L60 134L37 142H0Z',
    'M85 65H140V111L88 109L83 104Z',
    '',[[34,353],[112,348]],[]]
  ],
  robin:[
   ['M0 0H166V106L154 112L145 119L136 90L117 84L114 71L101 67H78L66 72L63 84L41 93L34 118L28 174L8 189H0Z',
    'M0 130L40 125L51 129L60 146L46 192L35 223L44 252L43 289H0Z M129 129L121 145L134 179L144 181L206 150V104L158 119L142 124Z',
    'M82 61H100L102 85L104 97Q105 111 91 129Q74 109 77 95L80 85Z',
    [[34,486,431,24,46],[129,486,431,140,46]],[[56,81,47,57],[126,81,47,57]]],
   ['M0 0H194V70H103Q97 100 92 108L81 135L85 182H0Z',
    'M119 112L134 104L153 123L194 157V230L162 226L159 197L153 185L141 158L139 146Z',
    '',[[48,479],[138,479]],[[123,71,52,51]]],
   ['M0 0H94L88 67Q95 92 81 136L77 132L77 140L69 136L71 143L56 136L55 140L38 124L36 112L44 71H0Z',
    'M103 78L99 99L94 101L95 118L104 140H140V76Z',
    '',[[44,353],[95,353]],[[46,72,30,32],[89,72,31,34]]],
   ['M0 0H88L80 73Q84 104 70 134L70 140L64 137L66 146L56 139L58 145L50 139L47 144L39 131Q24 106 37 65H0Z',
    'M81 25V70L94 70L102 79L101 96L140 97V23Z',
    '',[[35,350],[84,353]],[[88,69,34,31]]],
   ['M0 0H87L83 65Q86 99 73 131L65 127L65 135L57 130L59 137L48 128V135L42 126Q28 102 38 61H0Z',
    'M84 10V65L93 61L101 65L106 75L140 53V11Z',
    '',[[36,353],[97,352]],[[92,56,34,34]]],
   ['M0 0H86L80 70Q68 122 52 128L53 136L44 130L46 136L38 131L39 135L30 128Q20 107 36 71H0Z',
    'M95 73V99L89 104L103 116L140 102V66Z',
    '',[[33,352],[91,353]],[[79,74,36,32]]]
  ]
 };
 // Head and hand paths exclude everyday garments.
 const keep={
  sanji:[
   {"head":"M0 0H236V80H118L117 89L110 96L101 110L92 96L84 89L84 80H0Z","hands":"M200 164Q203 157 204 157L202 137H236V181H212Q201 183 200 164ZM12 259Q20 255 31 257L32 260L45 268V300H4V260Z"},
   {"head":"M0 0H149V72L60 68Q45 65 30 69H0Z","hands":"M114 200L121 203Q136 205 137 188H149V233H121Q114 225 111 205Z"},
   {"head":"M0 0H140V60H75Q64 58 53 60H0Z","hands":"M105 89L105 97L104 100L109 103Q116 94 124 104L125 106H137V81H104Z"},
   {"head":"M0 0H83V50L72 67H66Q55 65 44 68H0Z","hands":"M89 45Q91 61 104 60Q112 52 120 57H128V35H89Z"},
   {"head":"M0 0H84V44L67 62L44 63H0Z","hands":"M87 46Q92 46 95 50L99 47Q104 40 114 47H122V27H87Z"},
   {"head":"M0 0H140V66H60Q52 64 40 67H0Z","hands":"M88 80L91 85L99 81Q107 78 110 88H120V67H88Z"}
  ],
  luffy:[
   {"head":"M0 0H251V100L130 100L130 105L135 111L118 121L99 111L102 105L102 100H0Z","hands":"M20 259Q36 256 45 260L55 274L54 290L49 302H14ZM216 165Q217 177 224 189H251V143H216Z"},
   {"head":"M0 0H259V87H116Q99 85 82 90H0Z","hands":"M180 187L193 178L221 179V229L182 228Q176 218 173 203L183 193Z"},
   {"head":"M0 0H162V67H94L84 74L85 76Q75 75 63 77H0Z","hands":"M114 96L120 105L135 106L145 105V81H114Z"},
   {"head":"M0 0H116V68L99 79L92 84L87 84L85 89L63 89L62 85L59 85L59 81H0Z","hands":"M115 72L122 79L127 77L140 76L147 70L143 51H116Z"},
   {"head":"M0 0H104V50L98 59L88 69L83 71L80 78L57 80H51L49 75L35 72H0Z","hands":"M104 53L109 59L125 57L134 50V34H106Z"},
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
   {"head":"M0 0H167V135L116 133Q110 130 99 133Q91 131 72 136L25 141H0Z","hands":"M139 173L143 182L151 183L153 181L161 184H167V156H143Z"},
   {"head":"M0 0H240V164L157 177L139 179Q123 176 104 179L68 177H0Z","hands":"M153 189L162 200L165 200L168 203L183 205L197 196V175H154Z"},
   {"head":"M0 0H240V145L196 148L174 157Q163 174 140 179L129 183Q121 181 109 182L93 180L54 174H0Z","hands":"M181 165L186 176L193 173L199 169L208 178L226 173V148L189 150Z"},
   {"head":"M0 0H240V115L206 129Q194 140 177 146Q168 162 149 168Q132 165 116 172L89 174H0Z","hands":"M188 144L198 151L203 150L210 144L217 154L231 144V123H211L203 136Z"},
   {"head":"M0 0H240V163L166 163Q157 175 140 177L130 178Q113 171 95 177L35 174H0Z","hands":"M175 181L180 187L188 186L196 196L219 191V166H181Z"}
  ],
 };
 // Shoulder, elbow, wrist and sleeve diameter.
 const arms={
  sanji:[
   [[58,121,37,184,22,258,29],[145,121,164,185,204,169,29]],
   [[78,93,104,150,128,202,28]],
   [[89,84,104,125,116,98,19]],
   [[81,94,120,95,112,54,20]],
   [[75,83,96,66,106,43,20]],
   [[74,88,91,104,106,81,19]]
  ],
  luffy:[
   [[73,133,51,197,33,259,26],[158,133,181,189,220,175,26]],
   [[131,106,158,153,188,184,25]],
   [[100,94,122,127,127,103,17]],
   [[99,100,140,107,134,74,18]],
   [[89,85,103,73,117,55,18]],
   [[82,94,95,113,108,102,17]]
  ],
  zoro:[
   [[74,121,46,186,30,257,32],[167,121,193,189,233,175,32]],
   [[153,100,184,148,217,178,31]],
   [[115,88,135,123,146,104,23]],
   [[104,93,130,88,125,57,23]],
   [[95,81,115,63,119,46,22]],
   [[121,99,133,116,146,100,22]]
  ],
  usopp:[
   [[75,121,50,188,32,244,26],[159,121,188,175,229,153,26]],
   [[180,100,202,151,224,178,26]],
   [[118,107,133,144,147,109,18]],
   [[103,112,137,105,135,68,18]],
   [[103,101,118,78,131,43,18]],
   [[111,106,130,118,140,109,18]]
  ],
  chopper:[
   [[91,175,78,191,66,204,14],[145,175,163,185,181,175,14]],
   [[119,147,132,163,146,177,15]],
   [[143,192,166,224,176,202,19]],
   [[153,194,181,189,205,174,19]],
   [[164,178,187,162,212,149,19]],
   [[139,186,169,191,197,190,19]]
  ],
 };
 // Far arm behind the raised rod grip.
 const farArms={
  sanji:[
   [],
   [[38,94,85,151,116,205,20]],
   [[40,85,83,112,108,99,13]],
   [[36,92,73,89,96,56,15]],
   [[34,82,67,68,92,46,14]],
   [[32,87,68,97,92,81,13]]
  ],
  luffy:[
   [],
   [[80,109,143,158,179,198,20]],
   [[52,94,92,117,118,98,13]],
   [[46,104,89,102,119,74,14]],
   [[44,89,76,71,108,54,14]],
   [[37,95,70,105,98,94,12]]
  ],
  zoro:[
   [],
   [[96,98,168,145,209,196,21]],
   [[57,88,104,109,138,96,16]],
   [[54,95,79,79,103,54,17]],
   [[48,85,75,61,108,44,16]],
   [[77,101,109,104,140,92,14]]
  ],
  usopp:[
   [],
   [[118,107,180,154,216,194,20]],
   [[53,115,103,135,135,106,13]],
   [[50,115,101,97,118,63,14]],
   [[49,104,88,66,118,39,14]],
   [[52,112,104,114,129,99,13]]
  ],
  chopper:[
   [],
   [],
   [[96,192,135,212,158,193,14]],
   [[94,199,154,186,185,169,15]],
   [[111,190,168,168,193,145,15]],
   [[89,198,151,191,182,183,13]]
  ],
 };
 // Hip, knee, heel x, ground y and knee diameter. Only the front view
 // has extra marks for the turned shoes (ankle y, toe x and width).
 // In each cast frame both soles follow the original deck contact marks.
 const legs={
  sanji:[
   [[76,254,59,354,43,504,31,461,31,62],[124,254,141,354,155,504,31,461,168,64]],
   [[52,214,43,314,31,469,26],[91,214,100,309,106,469,28]],
   [[47,177,41,248,29,353,22],[80,177,89,248,98,353,22]],
   [[42,184,53,243,21,348,22],[72,184,106,247,92,353,24]],
   [[47,175,47,243,30,350,22],[80,175,92,243,106,353,22]],
   [[45,173,46,245,39,351,22],[77,173,88,247,110,353,23]]
  ],
  luffy:[
   [[86,256,65,365,45,507,32,459,32,64],[142,256,162,365,179,505,32,459,195,71]],
   [[102,218,72,324,56,465,29],[148,218,180,321,196,465,30]],
   [[61,178,47,251,33,353,22],[97,178,112,251,125,353,22]],
   [[54,188,45,257,26,350,22],[88,188,126,252,123,353,25]],
   [[54,176,43,249,31,353,22],[90,176,105,247,128,353,22]],
   [[59,174,49,248,37,353,22],[94,174,103,246,132,352,24]]
  ],
  zoro:[
   [[84,252,61,350,44,505,35,460,30,60],[155,252,181,350,196,505,35,460,211,64]],
   [[121,222,106,322,94,462,33],[191,222,228,320,242,462,34]],
   [[65,173,53,249,42,353,25],[109,173,122,249,130,353,25]],
   [[58,178,39,243,37,342,24],[101,178,125,249,136,353,27]],
   [[57,172,44,244,37,345,24],[99,172,117,246,143,353,26]],
   [[63,172,54,243,51,344,24],[103,172,125,244,147,353,26]]
  ],
  usopp:[
   [[87,249,68,353,48,491,33,447,34,68],[145,249,162,353,183,491,33,447,199,72]],
   [[134,225,109,324,91,472,33],[189,225,232,324,249,472,34]],
   [[66,196,52,260,36,353,23],[105,196,119,260,132,353,23]],
   [[61,197,42,253,31,352,23],[93,197,128,250,132,353,25]],
   [[73,193,49,255,26,350,23],[113,193,128,257,134,353,23]],
   [[77,196,62,251,30,353,25],[114,196,126,256,132,350,23]]
  ],
  chopper:[
   [[99,235,94,257,92,300,16,273,87,37],[138,235,146,257,149,300,16,273,156,38]],
   [[81,215,62,242,49,285,16],[121,215,118,242,118,285,16]],
   [[98,271,90,302,79,353,21],[141,271,151,302,159,353,21]],
   [[97,272,93,298,92,350,21],[141,272,177,296,171,353,23]],
   [[116,262,102,294,92,349,21],[157,262,171,295,175,353,22]],
   [[85,265,83,295,83,348,21],[124,265,143,294,154,353,23]]
  ],
 };
 const layers={},painters=new Map();
 // Standby and casting share a seaward wardrobe. Keep front and back
 // requirements independent so a missing layer only affects its own view.
 const ivoryPieces={front:['bodice','skirt','sleeve','ivoryShoe'],back:['ivoryRear','sleeve','ivoryHeel']};
 const warriorPieces={front:['armor','cape','bracer','shoulder','greave','shoe'],back:['cape','bracer','shoulder','greaveRear','bronzeRear']};
 function complete(ivory,front){
  const pieces=ivory?ivoryPieces:warriorPieces;
  return decoded&&pieces[front?'front':'back'].every(name=>layers[name]);
 }
 let loading,decoded=false;
 function ready(){
  if(loading)return loading;
  const warriorAssets=new Set([...warriorPieces.front,...warriorPieces.back]);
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
 // Local y follows the bone. The flexible lining joins the rigid pieces.
 function segment(ctx,x,y,u,v,a,b,img,scale=1,colors=['#94613b','#fae7cc','#e1c1a0','#885736']){
  const len=Math.hypot(u-x,v-y);
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(x-u,v-y));
  const g=ctx.createLinearGradient(-a/2,0,a/2,0);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-a/2,0);
  ctx.arc(0,0,a/2,Math.PI,2*Math.PI);
  ctx.lineTo(b/2,len);ctx.arc(0,len,b/2,0,Math.PI);ctx.closePath();ctx.fill();
  if(img)piece(ctx,img,0,-a*.36,a*scale,len+a*.48);
  ctx.restore();
 }
 // Use one scale per stance so rotating legs cannot stretch the boots.
 function rearBoot(ctx,img,x,bottom,height,left){
  piece(ctx,img,x,bottom-height,height*img.naturalWidth/img.naturalHeight,height,left);
 }
 function warrior(ctx,hero,i,restore,sy){
  const [x,y,span,bx,by,hx,hy,hem]=marks[hero][i],length=by-y;
  const top=y-span*.11,front=i===0;
  const narrow=hero==='sanji'&&i===1;
  function cape(){
   const waist=bx-span*.04,end=narrow?70:hx,width=narrow?116:hem;
   const rows=[[0,top,x-span*.07,span*1.85],[.47,by,waist,span*1.54]];
   // The turned edge flares left halfway from belt to hem. Leave a
   // pixel inside the narrow frame without moving the shoulder clasps.
   if(hero==='sanji'){
    const flare=(span*1.54+width)/2;
    rows.push([.735,(by+hy)/2,Math.max((waist+end)/2,flare/2+2),flare]);
   }
   rows.push([1,hy,end,width]);
   drape(ctx,layers.cape,rows,sy);
  }
  if(front)cape();
  const bootHeight=i===1?(hero==='chopper'?31:52):39;
  for(const [u,v,k,l,a,bottom,d,ay,f,w] of legs[hero][i]){
   segment(ctx,u,v,k,l,d*1.39,d*.98);
   if(front){
    piece(ctx,layers.shoe,f,ay-d*.28,w,bottom-ay+d*.28,f<a);
    segment(ctx,k,l,a,ay,d,d*.63,layers.greave,1.34);
   }else{
    segment(ctx,k,l,a,bottom-bootHeight*.80,d,d*.63,layers.greaveRear,1.34);
    rearBoot(ctx,layers.bronzeRear,a,bottom,bootHeight,a<bx);
   }
  }
  // Cloth beneath the cuirass bridges the neckline and the leg openings.
  segment(ctx,x,top+span*.23,bx,by+length*.18,span*.62,span*.64);
  const bothArms=farArms[hero][i].concat(arms[hero][i]);
  for(const [u,v,e,f,a,b,d] of bothArms){
   segment(ctx,u,v,e,f,d*1.15,d*.93);
   segment(ctx,e,f,a,b,d*.95,d*.65,layers.bracer,1.46);
  }
  if(front)drape(ctx,layers.armor,[[0,top,x,span],[.56,by,bx,span*1.09],[1,by+length*.79,bx,span*1.1]],sy);
  for(const [u,v,e,f,a,b,d] of bothArms){
   const offset=!front&&u<x ? .035 : .15;
   piece(ctx,layers.shoulder,u+(e-u)*offset,v-d*.7,d*1.58,d*1.57,u<x);
  }
  if(!front)cape();
  restore(keep[hero][i].head,true);
  restore(keep[hero][i].hands,true);
 }
 function gown(ctx,hero,i,restore,sy){
  const [x,y,span,bx,by,hx,hy,hem]=marks[hero][i],length=by-y;
  const [head,arms,neck,shoes,sleeves]=dressCuts[hero][i];
  const bootHeight=i===1?65:49;
  for(const [ankle,bottom,ay,foot,w] of shoes){
   const y=i===0?ay:bottom-bootHeight,diameter=i===0?w:bootHeight*.56;
   segment(ctx,bx+(ankle-bx)*.68,hy-36,ankle,y+5,diameter*.55,diameter*.42,null,1,['#a26b40','#f8dfa9','#cf9e6b','#835435']);
   if(i===0){
    const high=Math.min(ay,hy-7);
    piece(ctx,layers.ivoryShoe,foot,high,w,bottom-high,foot<ankle);
   }else rearBoot(ctx,layers.ivoryHeel,ankle,bottom,bootHeight,ankle<bx);
  }

  segment(ctx,x,y+span*.41,bx,by,span*.67,span*.56,null,1,['#aa784d','#f8e5c9','#ffebcd','#ab7443']);
  if(i===0){
   const cover=hero==='robin'?20:7,belt=span*.74;
   segment(ctx,x,y-cover+span*.21,x,y+length*.42,span*.52,span*.87,null,1,['#a0774c','#e8d2b1','#ffe5c7','#b38454']);
   if(hero==='nami'){
    ctx.fillStyle='#bc5c1a';ctx.beginPath();ctx.ellipse(97,109,29,10,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#efd0aa';ctx.beginPath();ctx.ellipse(97,122,28,16,0,0,Math.PI*2);ctx.fill();
   }else{
    ctx.fillStyle='#242232';ctx.beginPath();ctx.ellipse(91,88,37,21,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#efd9b8';ctx.beginPath();ctx.ellipse(91,105,28,28,0,0,Math.PI*2);ctx.fill();
   }
   restore(neck);
   drape(ctx,layers.bodice,[[0,y-3,x,span*1.08],[.49,y+length*.49,(x+bx)/2,span*1.11],[1,by+7,bx,span*.96]],sy);
   drape(ctx,layers.skirt,[[0,by-5,bx-belt*.08,belt*4.2],[.12,by+length*.35,bx-belt*.08,belt*3.96],
    [.31,by+(hy-by)*.31,bx,hem*1.49],[.58,by+(hy-by)*.58,(bx+hx)/2,hem*1.2],[1,hy,hx,hem]],sy);
  }else{
   const collar=hero==='nami'?[0,101,73,76,70,68][i]:x;
   const capped=i===1&&hero==='robin';
   segment(ctx,collar,y+span*.24,x,y+length*.41,span*.54,span*.58,null,1,['#a77f52','#eedabe','#f1d6b5','#a77f52']);
   // The back is one continuous panel. Pin the sash and bow to the
   // waist, letting the skirt follow the stance as the shoulders turn.
   drape(ctx,layers.ivoryRear,[
    [0,capped?y+5:y-3,collar,span*(i===1?1.12:1.44)],[.12,y+length*.49,(x+bx)/2,span*1.66],
    [.237,by,bx,span*1.8],[.34,by+(hy-by)*.15,bx,span*1.89],
    [.62,by+(hy-by)*.5,(bx+hx)/2,hem*.94],[1,hy,hx,hem]
   ],sy);
  }
  restore(arms);
  for(const [u,v,w,h] of sleeves)piece(ctx,layers.sleeve,u,v,w,h,u>x);
  restore(head,true);
 }
 function dress(ctx,hero,view,count){
  const ivory=!!dressCuts[hero];
  if(!complete(ivory,view==='front'))return;
  const pattern=GlacierTailor.patterns[view][hero],cast=view==='cast';
  const width=pattern[0],height=cast?360:pattern[1];
  const w=ctx.canvas.width,h=ctx.canvas.height,cell=w/count,sy=h/height;
  // Do not paint over the original outfit. Start with an empty atlas and
  // restore only the exposed parts of each pose inside its own frame.
  const saved=document.createElement('canvas');saved.width=w;saved.height=h;
  const copy=saved.getContext('2d');
  if(!copy)return;
  copy.drawImage(ctx.canvas,0,0);
  ctx.clearRect(0,0,w,h);
  for(let j=0;j<count;j++){
   const i=cast?2+j:view==='front'?0:1;
   ctx.save();ctx.translate(j*cell,0);ctx.scale(cell/width,sy);
   ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
   function restore(path,replace=false){
    ctx.save();ctx.clip(new Path2D(path));
    if(replace){
     // Remove the backing under opaque skin, without punching rectangular
     // holes through the cape around the silhouette.
     ctx.globalCompositeOperation='destination-out';
     ctx.drawImage(saved,j*cell,0,cell,h,0,0,width,height);
     ctx.globalCompositeOperation='source-over';
    }
    ctx.drawImage(saved,j*cell,0,cell,h,0,0,width,height);ctx.restore();
   }
   (ivory?gown:warrior)(ctx,hero,i,restore,sy);
   ctx.restore();
  }
 }
 function dyeFor({hero,front,original,inStrip}){
  if(!marks[hero])return;
  ready();
  const view=front?'front':original?'back':'cast',count=view==='cast'&&inStrip?4:1;
  // Changing the callback once after decoding invalidates the temporary original.
  const key=hero+'/'+view+'/'+count+'/'+decoded;
  if(!painters.has(key))painters.set(key,ctx=>dress(ctx,hero,view,count));
  return painters.get(key);
 }
 // Casting already follows the deck contact marks in BabaArt. Standby
 // uses a separate full-height illustration, with its own stance.
 const contacts={};
 function heelContacts(p){
  if(!p.original||p.front)return p.feet;
  const hero=p.hero,ivory=!!dressCuts[hero];
  if(!complete(ivory,false))return p.feet;
  const [w,h]=GlacierTailor.patterns.back[hero];
  const heels=ivory?dressCuts[hero][1][3]:legs[hero][1];
  const n=ivory?0:4;
  return contacts[hero]??=heels.map(leg=>[leg[n]/w,leg[n+1]/h]);
 }
 return {ready,dyeFor,heelContacts};
})();
