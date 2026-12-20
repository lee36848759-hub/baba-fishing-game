'use strict';
// One illustration per item; the same transparent art is used in the wardrobe,
// source guide, craft receipt, market and enhancement preview.
const GlacierTailor=(()=>{
 const defs=`<defs>
 <linearGradient id="fur" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".42" stop-color="#f9fdff"/><stop offset=".77" stop-color="#d2e8fa"/><stop offset="1" stop-color="#88adc9"/></linearGradient>
 <linearGradient id="snow" x2="1" y2=".32"><stop stop-color="#84adc8"/><stop offset=".27" stop-color="#e7f5ff"/><stop offset=".5" stop-color="#ffffff"/><stop offset=".78" stop-color="#d5e7f5"/><stop offset="1" stop-color="#7396bc"/></linearGradient>
 <linearGradient id="gold" x2=".35" y2="1"><stop stop-color="#a65c28"/><stop offset=".34" stop-color="#ffd870"/><stop offset=".48" stop-color="#fff5c1"/><stop offset=".76" stop-color="#efa944"/><stop offset="1" stop-color="#9f511a"/></linearGradient>
 <linearGradient id="night" x2=".8" y2="1"><stop stop-color="#61cef8"/><stop offset=".22" stop-color="#107ab0"/><stop offset=".5" stop-color="#143651"/><stop offset="1" stop-color="#161833"/></linearGradient>
 <linearGradient id="leather" x2=".32" y2="1"><stop stop-color="#937981"/><stop offset=".38" stop-color="#535c79"/><stop offset=".65" stop-color="#34394f"/><stop offset="1" stop-color="#101d31"/></linearGradient>
 <pattern id="weave" width="12" height="10" patternUnits="userSpaceOnUse">
  <rect width="12" height="10" fill="#235985"/><path d="M0 0H12M0 10H12M0 5L6 1L12 5L6 9Z" stroke="#ffdd95" stroke-width="1.2" fill="#428db0"/><path d="M4 5L6 3L8 5L6 7Z" fill="#faffff"/>
 </pattern>
 <g id="gem" stroke="#754920" stroke-width="1"><path d="M0 -10L8 0L0 10L-8 0Z" fill="url(#gold)"/><path d="M0 -7L5 0L0 7L-5 0Z" fill="#009ac4"/><path d="M-5 0L0 -7L1 0L-1 4Z" stroke="none" fill="#91fff7"/></g>
 <g id="star" stroke="none"><path d="M0 -9L2 -2L7 0L2 2L0 8L-2 2L-7 0L-2 -2Z" fill="#fff"/></g>
 </defs>`;
 const boot=`<path d="M37 32L39 55Q33 60 36 65L30 70L28 78L12 84Q4 89 7 98Q21 105 40 98L61 94L63 85L59 72L60 55L64 36Z" fill="url(#snow)"/>
  <path d="M7 94Q19 100 42 92L61 89L61 98L41 100Q18 109 7 101Z" fill="url(#night)"/>
  <path d="M32 43L62 47L64 37L34 33Z" fill="url(#weave)"/><path d="M33 35L30 30L32 26L30 21L35 22L38 18L43 21L47 18L52 21L58 20L60 23L67 23L65 27L69 32L65 34L64 40L57 37L53 39L49 36L43 38L40 34Z" fill="url(#fur)"/>
  <path d="M39 50L52 57L36 61L49 70L32 70L39 78L27 80M36 48L49 55M39 82L36 91" fill="none" stroke="#44729c" stroke-width="2.6"/><use href="#gem" transform="translate(55 72)scale(.74)"/>`;
 const designs={
  snowBoots:'<g transform="translate(38 -7)">'+boot+'</g><g transform="translate(3 5)">'+boot+'</g>',
  snowPants:`<path d="M29 14H91L93 34L102 86L71 93L60 47L49 93L18 86L27 37Z" fill="url(#snow)"/>
    <path d="M29 14H91V26H29ZM19 76L51 82L49 93L17 87ZM69 82L101 76L103 87L71 93Z" fill="url(#weave)"/>
    <path d="M31 27L27 70L39 59L33 76L43 73L49 81L60 47L70 81L77 73L86 76L81 58L93 69L90 31L93 49L100 75L71 81L60 43L49 81L20 75Z" stroke="none" fill="#6991b3" opacity=".6"/>
    <path d="M16 86L50 92L48 106L42 103L35 107L30 104L24 105L20 102L13 102L15 96L12 91Z M70 92L104 86L108 91L105 96L107 102L100 102L95 105L90 104L85 107L78 103L72 106Z" fill="url(#fur)"/>
    <path d="M55 26V33Q54 39 60 40M39 28Q39 39 29 43M81 28Q81 39 91 43" stroke="#7998bd" fill="none"/><use href="#gem" transform="translate(60 20)"/>`,
  snowHat:`<path d="M17 64Q14 21 56 14Q96 12 104 55L98 91L85 99L72 77L40 67L26 100L14 96Z" fill="url(#snow)"/>
    <path fill="#bbd1e7" d="M59 15Q26 24 31 52L47 45Q46 23 59 15M84 23Q100 49 84 65L104 60Q100 34 84 23" stroke="none"/>
    <path d="M19 40Q56 25 100 40L103 53Q58 35 17 53Z" fill="url(#weave)"/>
    <path d="M22 65Q56 38 93 68L81 82Q56 64 31 83Z" fill="url(#night)"/>
    <path d="M7 66L12 61L10 56L16 53L16 49L26 49L32 43L39 46L47 41L53 43L60 40L67 43L75 42L81 45L89 45L92 49L100 49L101 54L107 57L104 60L111 68L104 72L104 94L98 92L94 103L88 98L83 99L80 72L73 71L69 67L62 70L53 66L48 69L42 68L36 73L34 91L32 100L26 98L20 104L15 99L9 99L12 87L10 82L14 71Z" fill="url(#fur)"/>
    <use href="#gem" transform="translate(59 38)scale(1.3)"/><use href="#star" transform="translate(54 33)scale(.8)"/>`,
  snowShirt:`<path d="M36 23L15 34L4 77L21 83L31 58L27 102L93 102L89 58L99 83L116 77L105 34L84 23Z" fill="url(#snow)"/>
    <path d="M31 48L15 76L21 81L31 58L27 94L39 94L41 85L34 82L40 71L37 62L47 54L34 57ZM89 48L105 76L99 81L89 58L93 94L81 94L79 85L86 82L80 71L83 62L73 54L86 57Z" fill="#80a1bf" opacity=".55" stroke="none"/>
    <path d="M28 84H92L94 95H26ZM6 65L25 71L21 82L3 76ZM95 71L114 65L117 76L99 82Z" fill="url(#weave)"/>
    <path d="M26 95L94 95L96 106L90 105L83 108L76 105L67 108L58 105L51 108L43 105L37 108L31 105L24 106ZM4 77L22 82L20 91L16 89L10 90L7 87L3 86ZM98 82L116 77L117 86L113 87L110 90L104 89L100 91Z" fill="url(#fur)"/>
    <path d="M42 16L79 16L76 34L60 46L45 34Z" fill="url(#night)"/>
    <path d="M30 27L34 21L34 17L40 17L45 12L51 16L56 15L60 20L66 15L71 16L76 12L82 16L87 17L87 22L92 27L88 31L87 35L80 35L78 40L71 39L67 45L60 44L53 45L49 39L42 40L40 35L34 35Z" fill="url(#fur)"/>
    <path d="M38 25Q60 30 82 25Q61 59 38 25" fill="url(#night)"/><path d="M60 42V95" stroke="#99764d" stroke-width="4"/>
    <path d="M35 75L47 68M85 75L73 68" stroke="#507796" stroke-width="3.4"/><use href="#gem" transform="translate(60 44)"/><use href="#gem" transform="translate(60 63)scale(.62)"/>`,
  whaleLeather:`<path d="M8 33Q20 41 30 16Q49 27 55 10L69 12Q70 30 90 20L111 38Q92 53 97 65Q100 75 113 84L99 101Q79 89 66 111L50 109Q45 95 20 103L8 85Q32 56 8 33Z" fill="url(#leather)" stroke="#1a1b30"/>
    <path d="M17 38Q27 37 33 24Q49 35 59 16L63 19Q73 35 89 27L103 38Q79 65 105 84L96 94Q72 85 63 104L54 103Q45 90 23 96L17 85Q31 66 17 38Z" stroke="#e8be86" stroke-dasharray="3 3" fill="none"/>
    <path d="M34 40Q53 26 73 38L84 53Q62 35 43 46L53 71L33 55M38 80Q68 84 80 58Q84 86 55 91" fill="#96abbf" stroke="none" opacity=".52"/>
    <path d="M49 75L61 59L71 72L61 82Z" fill="url(#gold)"/>`,
  whaleBaleen:`<g transform="rotate(20 60 60)">
    <path d="M29 18Q17 63 34 109L43 73L48 108L56 70L66 109L70 75L80 105L83 74L97 99Q86 66 86 20Z" fill="url(#leather)"/>
    ${Array.from({length:19},(_,i)=>'<path d="M'+(29+i*3)+' 25q-7 31 '+(i-5)+' '+(70+Math.sin(i*3.7)*8)+'" fill="none" stroke="'+(i%3===0?'#efce9f':'#9eafbf')+'" stroke-width="1.45"/>').join('')}
    <path d="M25 14Q57 2 89 15L90 33Q58 21 23 33Z" fill="url(#fur)"/><path d="M23 34Q57 22 89 34V42Q56 31 23 42Z" fill="url(#gold)"/>
    <path d="M24 43Q55 30 90 43V49Q54 39 24 49Z" fill="#b63521"/>
    <use href="#gem" transform="translate(57 36)"/></g>`,
  orcaTooth:`<path d="M55 33L31 14Q16 4 15 27Q14 47 46 58" stroke="#413232" fill="none" stroke-width="7"/>
    <path d="M55 33L31 14Q16 4 15 27Q14 47 46 58" stroke="url(#gold)" fill="none" stroke-width="4" stroke-dasharray="3 2"/>
    <path d="M49 37Q66 74 29 112Q92 101 102 40L74 20Z" fill="url(#fur)"/>
    <path d="M42 104Q85 86 86 38L101 37Q93 94 42 104" fill="#62a1cb" opacity=".63" stroke="none"/>
    <path d="M40 29L54 45L83 55L105 43L87 19L63 10Z" fill="url(#night)"/>
    <path d="M40 29L48 43L81 60L105 43L82 51L56 36ZM47 21L60 10L78 12L92 22L70 18L61 16Z" fill="url(#gold)"/>
    <path d="M87 50L78 73L70 54L60 66L54 39Z" fill="url(#gold)"/>
    <use href="#gem" transform="translate(68 40)rotate(-20)scale(1.67)"/>
    <use href="#star" transform="translate(56 32)"/><use href="#star" transform="translate(85 83)scale(.7)"/>`,
  whaleWing:`<path d="M15 32Q41 -6 74 19Q101 36 83 66" fill="none" stroke="#754a30" stroke-width="6"/>
    <path d="M15 32Q41 -6 74 19Q101 36 83 66" fill="none" stroke="url(#gold)" stroke-width="4" stroke-dasharray="3 2"/>
    <path d="M15 44Q75 55 112 18Q108 46 86 60L98 59Q83 79 60 82L69 87Q54 96 33 90L37 104Q8 88 15 44" fill="url(#night)"/>
    <path d="M24 53Q73 60 109 23Q84 61 27 63Q65 70 94 54Q75 75 28 75Q46 80 66 78Q47 91 24 82Z" fill="url(#fur)" stroke="#367392"/>
    <path d="M18 38Q75 49 113 16Q101 46 45 53L21 55Q18 90 41 103L30 110Q-1 81 18 38" fill="url(#gold)"/>
    <use href="#gem" transform="translate(24 56)rotate(32)scale(1.85)"/>
    <use href="#star" transform="translate(35 42)"/><use href="#star" transform="translate(87 73)scale(.8)"/>`
 };
 function icon(id){
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="240" height="240">'+defs+'<g stroke="#254768" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">'+designs[id]+'</g></svg>');
 }
 // A needle, thread and the cut fabric occupy a separate layer over the parka.
 const tailor=`<svg viewBox="0 0 146 272" width="146" height="272" aria-hidden="true" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
  ${defs}
  <defs>
   <linearGradient id="parka" x2="1" y2=".3"><stop stop-color="#431f32"/><stop offset=".2" stop-color="#9f3441"/><stop offset=".47" stop-color="#de5344"/><stop offset=".74" stop-color="#ac2833"/><stop offset="1" stop-color="#5a1832"/></linearGradient>
   <radialGradient id="face" cx=".43" cy=".48" r=".56"><stop stop-color="#ffdcad"/><stop offset=".62" stop-color="#f6b880"/><stop offset=".88" stop-color="#ba6742"/><stop offset="1" stop-color="#753739"/></radialGradient>
   <linearGradient id="hide" x1=".1" x2=".9" y2=".3"><stop stop-color="#593233"/><stop offset=".48" stop-color="#b77c45"/><stop offset="1" stop-color="#4b2b32"/></linearGradient>
  </defs>
  <ellipse cx="76" cy="261" rx="63" ry="8" fill="#14344e" opacity=".42"/>
  <g stroke="#252337" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
   <path d="M35 159L108 161L107 214L79 215L69 178L62 216L33 212Z" fill="url(#leather)"/>
   <path d="M36 200L62 203L59 228L63 254Q58 263 21 259Q9 255 20 246L33 239Z M75 201L108 198L109 231L113 259Q99 268 69 262Q61 258 70 251L82 242Z" fill="url(#hide)"/>
   <path d="M30 216L62 221L60 234L29 229ZM77 220L109 214L110 228L80 234Z" fill="url(#weave)"/>
   <path d="M29 202L34 198L40 201L44 199L51 203L56 202L66 207L62 221L53 218L47 221L43 217L35 218L28 213ZM74 204L82 202L84 198L95 199L103 194L111 196L112 216L100 214L97 218L90 217L83 221L76 219Z" fill="url(#fur)"/>
   <path d="M16 252Q36 257 62 250M67 257Q92 261 113 253M31 241L47 235M33 234L49 241M81 244L98 235M82 236L99 243" stroke="#ecc783" fill="none"/>
   <path d="M36 77Q14 84 14 111L15 135Q25 147 37 135L21 174Q29 199 70 200Q111 198 128 180L108 130L108 88L90 71Z" fill="url(#parka)"/>
   <path d="M35 129L46 151L26 175L41 179L63 154L49 188L56 187L72 146L87 189L99 187L90 151L113 185L122 182L109 130Z" fill="#552139" stroke="none" opacity=".5"/>
   <path d="M23 165Q70 186 125 166L129 179Q70 203 19 178Z" fill="url(#weave)"/>
   <path d="M20 176Q68 201 129 177L128 184L133 191L120 195L114 201L105 199L97 205L83 205L76 210L62 207L52 210L43 206L35 207L29 202L21 201L17 194L13 193Z" fill="url(#fur)"/>
   <path d="M94 71Q120 72 124 99L127 117L123 138L110 146L91 140L101 107" fill="url(#parka)"/>
   <path d="M94 80Q111 82 117 102L119 114L110 107L104 131L97 124L102 101Z" stroke="none" fill="#ff8764" opacity=".58"/>
   <path d="M36 87L30 113M44 79L53 119M83 89L73 120" stroke="#ff9270" stroke-width="3" fill="none"/>
   <path d="M23 80C10 68 9 24 32 14Q67 -5 100 17Q127 40 102 82Q79 111 40 94Z" fill="url(#hide)"/>
   <path d="M15 72L17 63L12 58L14 51L10 46L15 40L14 32L22 28L23 20L30 20L34 12L42 14L49 7L58 10L66 6L73 11L81 8L86 15L94 13L99 21L108 22L107 30L115 36L112 42L117 48L112 56L114 65L106 68L106 76L98 78L95 86L86 86L83 93L73 94L68 103L57 99L50 104L43 97L35 95L32 88L25 87L25 79Z" fill="url(#fur)"/>
   <path d="M20 43L28 42L25 34L34 34L35 22L44 30L49 19L57 26L62 17L68 27L79 19L78 31L89 29L87 38L102 35L95 48L104 52L95 58L103 63L92 65L95 73L84 74L89 83L77 81L73 91L68 84L59 94L56 85L44 90L43 81L33 83L34 73L23 70L27 63L19 55L25 52Z" fill="#a8aeae" stroke="none"/>
   <path d="M27 53C28 28 55 16 76 31Q99 43 83 73Q77 84 55 84C40 82 28 73 27 53Z" fill="#30202a"/>
   <path d="M33 52Q36 43 47 38Q54 51 71 49L72 58Q81 52 81 61Q81 67 74 69Q68 81 53 79Q34 77 33 52Z" fill="url(#face)" stroke="#633231" stroke-width="1.3"/>
   <path d="M37 52Q41 49 46 51M56 51Q62 47 67 50M38 56Q41 53 45 56M57 56Q62 52 66 55" stroke="#352332" stroke-width="2.1" fill="none"/>
   <path d="M50 58L48 63L52 63M45 68Q50 72 58 67" stroke="#9e4c40" stroke-width="1.6" fill="none"/>
   <path d="M39 63L44 62M60 62L66 61" stroke="#cb644e" stroke-width="3" opacity=".59"/>
   <path d="M75 63Q85 67 80 79L76 91L84 102Q81 109 76 112L70 103L74 92L70 82Z" fill="#282132"/>
   <path d="M75 76L81 80M72 86L76 89M73 98L80 102" stroke="#795047"/>
   <path d="M32 40Q38 29 52 29M57 29Q69 30 76 38" stroke="#8a7474" fill="none"/>
   <use href="#gem" transform="translate(78 71)scale(.56)"/>
   <path d="M50 101L50 173M58 101L58 173" stroke="#ffde9c" fill="none"/>
   <use href="#gem" transform="translate(54 102)"/>
   <path d="M17 111L18 126Q30 136 44 123L36 107Z" fill="url(#weave)"/>
   <path d="M20 108L19 102L25 103L31 98L34 101L40 99L44 105L49 108L44 117L31 119L22 116Z" fill="url(#fur)"/>
   <path d="M82 112L93 109L102 121L113 136Q115 150 97 151L80 138Z" fill="url(#weave)"/>
   <path d="M93 112L99 106L106 114L111 115L110 124L115 129L108 132L105 141L99 136L95 140L88 132Z" fill="url(#fur)"/>
   <path d="M38 122Q54 115 96 124L94 141L83 152L78 149L70 160L63 157L56 163L49 158L44 157L37 150L31 148Z" fill="url(#snow)"/>
   <path d="M38 136L59 142L88 130L75 147L61 148L61 158L58 150L50 151Z" fill="#86a7c5" stroke="none"/>
   <path d="M40 122Q65 130 95 121" stroke="#4a80a9" stroke-dasharray="3 3" fill="none"/>
   <path d="M80 117L95 116L99 128Q83 135 77 124L77 118L85 120Z" fill="url(#face)"/>
   <g class="glacierNeedle">
    <path d="M51 100L63 126" fill="none" stroke="white" stroke-width="2.8"/>
    <path d="M51 99L63 126" fill="none" stroke="#25374d" stroke-width="1"/>
    <path d="M54 102C31 84 13 121 38 131" fill="none" stroke="#ffcf70" stroke-width="1.5"/>
    <path d="M36 103Q43 100 53 102L57 106L54 109L46 108L52 112Q45 118 38 111Z" fill="url(#face)"/>
   </g>
  </g>
 </svg>`;
 // Paint only the fabric on each existing standby illustration. The pose mask
 // is indexed in source pixels and cached with the scene-lit sprite by BabaArt.
 const cuts={
  luffy:[259,465,'M0 0H160V40Q107 89 34 79H0Z M0 114L83 90L111 86L122 91Q103 117 131 131L149 151L174 209L215 303L207 314L137 328L116 330L44 315L0 296Z M0 430L14 439L17 448Q34 459 65 443L70 465H0Z M179 446Q211 461 229 429L255 437L259 465H177Z'],
  zoro:[337,462,'M0 55L86 78L147 72L222 73L202 144L183 165L206 217L238 230L337 248V462H0Z'],
  sanji:[149,469,'M0 76L24 69L42 66L64 71H149V180L135 185L124 201L104 181L123 229H149V469H0Z'],
  nami:[224,484,'M86 134L110 127Q130 156 137 183L162 243L105 250L49 245L57 200L83 192L90 169L86 162L85 157L96 150L88 150L92 142Z M0 423L47 425L39 436L0 432Z M0 474L11 457L32 456L41 467V484H0Z M156 431L199 422L199 435L157 439Z M159 454L187 458Q202 460 195 444L224 454V484H159Z'],
  robin:[194,479,'M102 71L130 72L137 101L117 110L149 184L123 176L103 175L83 180L94 158L81 139L96 103Z M72 196Q107 172 149 192L167 230L185 343L169 398L109 407L57 413L33 406L0 392V264Z M0 422L58 424L29 437L14 431L9 440L16 443L50 454V479H0Z M115 421H167V431L148 427L187 464V479H117L111 446L127 446L150 455L144 429H110Z'],
  usopp:[342,472,'M110 0H193L188 33L173 41L129 48Z M98 131L144 120L164 90Q151 120 180 134L194 167L223 185L212 218L246 256L320 299L294 343L239 376L190 345L118 378L53 350L15 338L30 223L96 175Z M0 391L69 404L163 431L257 396L326 393L342 402V472H0Z'],
  chopper:[167,285,'M39 24L67 0L115 0L132 26L136 58H167V99L135 101L134 91L66 136L25 156L10 124L23 95Q66 107 56 74L53 49Z M0 140L114 133Q98 143 103 168L116 163L139 176L147 174L160 221L148 233L119 244L99 236L85 244L50 235L26 214Z M98 195L121 166L139 192Z M43 272L53 265L53 277L78 277V285H43ZM123 278L150 279L151 261L167 268V285H124Z']
 };
 const coat=Object.fromEntries(Object.entries(cuts).map(([hero,[width,height,path]])=>[hero,ctx=>{
  const w=ctx.canvas.width,h=ctx.canvas.height;
  let data;
  try{data=ctx.getImageData(0,0,w,h)}catch{return}
  const area=document.createElement('canvas');area.width=w;area.height=h;
  const mask=area.getContext('2d');
  mask.scale(w/width,h/height);mask.fill(new Path2D(path));
  const alpha=mask.getImageData(0,0,w,h).data,p=data.data;
  for(let i=0;i<p.length;i+=4){
   if(!p[i+3]||!alpha[i+3])continue;
   const r=p[i],g=p[i+1],b=p[i+2],y=i/(4*w*h);
   // Retain warm skin highlights at the seams and uncovered toes.
   if(r>g*1.11&&g>b*1.07&&r>175&&g>115&&b>65&&
      (hero==='robin'&&(y<.39||y>.85)||hero==='usopp'&&y>.125&&y<.255||
       hero==='chopper'&&y>.49||hero==='nami'&&(y>.515||y<.4)||hero==='luffy'&&y>.64||hero==='zoro'&&y<.47))continue;
   const light=.36*r+.45*g+.19*b;
   // Keep linework and folds on both dark wool and highly saturated fabrics.
   const tone=hero==='sanji'||hero==='zoro'&&Math.max(r,g,b)-Math.min(r,g,b)<16?1.75:1;
   const t=Math.min(1,Math.max(0,(light*tone-14)/35));
   const pearl=156+103*(1-Math.exp(-Math.max(light*tone-32,0)/49)),amount=alpha[i+3]/255*t;
   p[i]=r*(1-amount)+(pearl-11)*amount;
   p[i+1]=g*(1-amount)+(pearl+1)*amount;
   p[i+2]=b*(1-amount)+(pearl+15)*amount;
  }
  ctx.putImageData(data,0,0);
 }]));
 function aurora(ctx,p,time,reduced){
  const H=p.height,W=Math.max(H*.41,p.width),clock=reduced?0:time;
  ctx.save();
  ctx.translate(0,-H*.009);ctx.scale(W,H);
  const glow=ctx.createRadialGradient(0,0,0,0,0,.78);
  glow.addColorStop(0,'#e9ffff');glow.addColorStop(.44,'#55f8ffbb');
  glow.addColorStop(.67,'#47b6ff64');glow.addColorStop(1,'#498dff00');
  ctx.save();ctx.scale(1,.18);ctx.fillStyle=glow;ctx.fillRect(-.82,-.8,1.64,1.6);ctx.restore();
  ctx.lineWidth=.0048;
  for(let j=0;j<3;j++){
   const radius=.51+.07*j+.03*Math.sin(clock*2+j);
   ctx.beginPath();ctx.ellipse(0,0,radius,.038+.013*j,0,0,Math.PI*2);
   ctx.strokeStyle=['#eaffffcf','#6dffffaa','#81deff77'][j];ctx.stroke();
  }
  const mist=ctx.createLinearGradient(0,-.35,0,.03);
  mist.addColorStop(0,'#4bdeff00');mist.addColorStop(.75,'#6ceaff68');mist.addColorStop(1,'#ebffffcf');
  for(let i=0;i<16;i++){
   const x=Math.sin(i*2.3+clock*.6)*.6;
   const rise=.23+.12*Math.sin(clock*1.7+i*4);
   ctx.fillStyle=mist;ctx.beginPath();ctx.moveTo(x,.01);
   ctx.quadraticCurveTo(x+.085,-rise*.6,x-.03,-rise);
   ctx.quadraticCurveTo(x+.023,-rise*.37,x-.04,.01);ctx.fill();
  }
  ctx.restore();
  ctx.save();ctx.fillStyle='#ffffff';ctx.lineWidth=Math.max(.75,H*.004);
  for(let i=0;i<24;i++){
   const u=(clock*(.10+.016*(i%6))+i*.618034)%1;
   const x=W*(i%2?1:-1)*(.37+.26*Math.cos(i*5.3+u*4));
   ctx.globalAlpha=.81*Math.sin(Math.PI*u);
   ctx.save();ctx.translate(x,H*(u-1.015));ctx.rotate(i+clock*.3);
   const r=H*(.008+.005*(i%3));
   if(i%3){
    ctx.beginPath();ctx.arc(0,0,r*.41,0,Math.PI*2);ctx.fill();
   }else{
    ctx.strokeStyle='#e9ffff';ctx.beginPath();
    for(let j=0;j<6;j++){
     ctx.moveTo(0,0);ctx.lineTo(0,r*2);ctx.moveTo(-r*.61,r*1.7);ctx.lineTo(0,r);ctx.lineTo(r*.61,r*1.7);ctx.rotate(Math.PI/3);
    }
    ctx.stroke();
   }
   ctx.restore();
  }
  ctx.restore();
 }
 function setup({BABA,RPG}){
  const $=id=>document.getElementById(id);
  const npc=document.createElement('button');
  npc.type='button';npc.id='glacierTailor';npc.hidden=true;
  npc.setAttribute('aria-label','이누이트 장인에게 설원 방한복 제작');
  npc.setAttribute('aria-haspopup','dialog');npc.setAttribute('aria-controls','snowWorkshop');
  npc.innerHTML=tailor+'<span>방한복 제작</span>';
  $('islandStage').append(npc);
  const dialog=document.createElement('dialog');
  dialog.id='snowWorkshop';dialog.setAttribute('aria-labelledby','snowTitle');
  dialog.innerHTML=`
   <div class="snowHeading"><div><h2 id="snowTitle">설원 방한복</h2><small id="snowOwner"></small></div>
    <button type="button" id="snowClose">닫기</button></div>
   <section id="snowMain">
    <p class="snowIntro">“고래가죽과 고래수염을 하나씩 가져오면 원하는 부위부터 만들어 드리지요.”</p>
    <div id="snowOptions" role="group" aria-label="부위 선택"></div>
    <div class="snowDetail"><b id="snowName"></b><p id="snowStats"></p></div>
    <div id="snowSet"><b></b><p>2부위　체력 소모 −10%</p><p>3부위　파워후킹 MAX 확률 +50%</p><p>4부위　결빙 면역 · 파워후킹 재사용 −1초</p></div>
    <div id="snowMaterials"></div>
    <button type="button" class="snowPrimary" id="snowCraft"></button>
   </section>
   <section id="snowCheck" hidden>
    <img alt=""><h3></h3><p></p><div><button type="button" id="snowCancel">취소</button>
    <button type="button" class="snowPrimary" id="snowConfirm">제작 확정</button></div>
   </section>
   <div role="status" aria-live="polite" id="snowMessage"></div>`;
  document.body.append(dialog);
  const close=$('snowClose'),confirm=$('snowCheck'),cancel=$('snowCancel'),accept=$('snowConfirm'),
   craft=$('snowCraft'),status=$('snowMessage'),main=$('snowMain'),options=$('snowOptions'),materials=$('snowMaterials');
  const here=()=>!!BABA.hero()&&$('location').value==='glacierRoad'&&RPG.level(BABA.hero())>=123;
  const available=()=>here()&&BABA.canSwitchPreset()&&!BABA.bagBusy()&&$('rpgPanel').hidden;
  let selected=RPG.glacierRecipes[0],request=null,busy=false;
  function sync(){npc.hidden=!here()}
  let lastFoot,lastSize;
  sync.place=(height,ground,h)=>{
   if(!(h>0))return;
   const foot=Math.round(1000*(1-ground/h)),size=Math.round(1000*height/h);
   if(lastSize!==size){lastSize=size;npc.style.setProperty('--tailor-size',size/10+'%')}
   if(lastFoot!==foot){lastFoot=foot;npc.style.setProperty('--tailor-foot',foot/10+'%')}
  };
  function show(checking){
   main.hidden=checking;confirm.hidden=!checking;dialog.scrollTop=0;status.replaceChildren();
  }
  for(const id of RPG.glacierRecipes){
   const b=document.createElement('button');
   b.type='button';b.dataset.part=id;b.innerHTML='<img alt=""><b></b><small></small>';
   b.querySelector('img').src=BABA.shopImage(id);
   b.querySelector('b').textContent=RPG.goods[id].name;
   b.onclick=()=>{if(!busy&&!request){selected=id;render()}};
   options.append(b);
  }
  for(const id of RPG.glacierMaterials){
   const m=document.createElement('div');m.dataset.part=id;
   m.innerHTML='<img alt=""><span><b></b><small></small></span><strong></strong>';
   m.querySelector('img').src=BABA.shopImage(id);
   m.querySelector('b').textContent=RPG.goods[id].name;
   m.querySelector('small').textContent=id==='whaleLeather'?'범고래':'흰긴수염고래';
   materials.append(m);
  }
  function render(){
   const c=BABA.hero();
   if(!c){dialog.close();return}
   const count=RPG.snowCount(c),gear=RPG.goods[selected];
   show(false);
   $('snowOwner').textContent=RPG.heroes[c.hero][0]+' · Lv.'+RPG.level(c)+' · 이누이트 장인의 작업실';
   for(const node of options.children){
    const id=node.dataset.part;
    node.setAttribute('aria-pressed',String(id===selected));
    node.querySelector('small').textContent=c[RPG.goods[id].type]===id?'착용 중':'보유 '+(c.bag[id]||0)+'개';
   }
   $('snowName').textContent=gear.name+' · 에픽 · Lv.'+gear.level;
   $('snowStats').textContent=gear.effect.split(' · 설원 2부위')[0].replace(/^에픽 의류 · /,'');
   $('snowSet').querySelector('b').textContent='착용 '+count+'/4 · 누적 효과'+(count===4?' · 빙하의 가호':'');
   [...$('snowSet').querySelectorAll('p')].forEach((line,i)=>line.classList.toggle('active',count>=i+2));
   const missing=[];
   for(const node of materials.children){
    const id=node.dataset.part,have=c.bag[id]||0;
    node.querySelector('strong').textContent=have+' / 1';node.classList.toggle('short',!have);
    if(!have)missing.push(RPG.goods[id].name);
   }
   craft.disabled=missing.length>0;
   craft.textContent=gear.name+' 제작하기';
   if(missing.length)status.textContent=missing.join(' · ')+' 부족';
  }
  npc.onclick=()=>{
   if(!available()||dialog.open)return;
   if(request?.expectedHero!==BABA.hero().hero)request=null;
   if(!request){
    selected=RPG.glacierRecipes.find(id=>!BABA.hero().bag[id])||selected;
    render();
   }
   dialog.showModal();dialog.scrollTop=0;
  };
  craft.onclick=()=>{
   if(!available()||busy||request||craft.disabled)return;
   const c=BABA.hero(),name=RPG.goods[selected].name;
   request={op:'glacierCraft',id:selected,expectedHero:c.hero,requestId:crypto.randomUUID()};
   show(true);
   confirm.querySelector('img').src=BABA.shopImage(selected);
   confirm.querySelector('h3').textContent=name+' 제작';
   confirm.querySelector('p').textContent=(c.bag[selected]?'이미 '+c.bag[selected]+'개 보유 중입니다. ':'')+
    '고래가죽과 고래수염을 1개씩 사용해 '+name+' 1개를 만듭니다.';
   cancel.textContent='취소';accept.textContent='제작 확정';cancel.focus();
  };
  cancel.onclick=()=>{if(!busy){request=null;render();craft.focus()}};
  accept.onclick=async()=>{
   if(!request||busy)return;
   if(!available()||BABA.hero().hero!==request.expectedHero){request=null;dialog.close();return}
   busy=close.disabled=accept.disabled=cancel.disabled=true;
   status.textContent='한 땀씩 바느질하고 있습니다…';
   try{
    const task=request;
    const result=await BABA.api('rpg',task);
    request=null;render();
    if(result.crafted!==task.id)throw Error('보관함에서 제작 결과를 확인해 주세요.');
    status.textContent=RPG.goods[result.crafted].name+' 제작 완료 · 보관함에서 착용하세요.';
    BABA.notifyCrafted(result.crafted,status);
   }catch(error){
    if(request&&['NETWORK','TRANSACTION_FAILED','SERVER_ERROR'].includes(error.code)){
     accept.textContent='같은 요청 재확인';cancel.textContent='돌아가기';
     status.textContent='응답이 끊겼어요. 같은 요청을 재확인해도 재료는 한 번만 차감됩니다.';
    }else{request=null;render();status.textContent=error.message}
   }finally{busy=close.disabled=accept.disabled=cancel.disabled=false}
  };
  close.onclick=()=>{if(!busy)dialog.close()};
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
  dialog.addEventListener('close',()=>{if(accept.textContent==='제작 확정')request=null;sync()});
  $('location').addEventListener('change',sync);
  sync();return sync;
 }
 return {icon,setup,aurora,coat};
})();
