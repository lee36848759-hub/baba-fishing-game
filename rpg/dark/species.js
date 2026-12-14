// Stable journal order. Centimetres and rush power are independent: the
// smallest moonlit shoals can still charge as fast as the larger predators.
const darkSpecies = [
  // Deep-bodied, saw-toothed piranhas
  ['핏줄피라냐',       16,34,3.38,'#ff505b',0],
  ['별가루피라냐',     14,28,3.12,'#6fc9ff',1],
  ['초승달피라냐',     19,39,3.56,'#c6b3ff',2],
  ['은갈기피라냐',     18,42,3.04,'#96ebed',3],
  ['천둥피라냐',       24,47,3.91,'#ffb02e',4],
  ['청동눈피라냐',     21,40,2.96,'#dd9356',5],
  ['청띠피라냐',       16,31,3.24,'#359fff',6],
  ['보랏빛소용돌이피라냐',22,44,3.68,'#b576ff',7],
  ['밤호랑이피라냐',   23,49,3.86,'#ff8831',8],
  ['흑진주피라냐',     18,36,3.32,'#93a9ce',9],

  // Long, narrow jaws and a scythe-shaped tail
  ['서리줄송곳니',     20,42,3.66,'#79e1ff',0],
  ['불씨송곳니',       17,35,3.41,'#ff7240',1],
  ['달낫송곳니',       28,55,3.78,'#f3df8a',2],
  ['섬광송곳니',       24,46,3.95,'#88ffdc',3],
  ['벼락송곳니',       22,51,3.99,'#d6f855',4],
  ['비취눈송곳니',     18,38,3.27,'#4fe5a7',5],
  ['자줏빛띠송곳니',   23,48,3.58,'#fd6bb7',6],
  ['회오리송곳니',     20,45,3.45,'#998aff',7],
  ['흑표송곳니',       27,53,3.74,'#c5a264',8],
  ['유리송곳니',       17,32,3.53,'#d4eeff',9],

  // Tall, armoured hatchetfish
  ['붉은금도끼어',     16,31,2.97,'#fa634d',0],
  ['황금점도끼어',     15,29,2.83,'#ffca52',1],
  ['월식도끼어',       20,39,3.47,'#9693ff',2],
  ['백금날도끼어',     22,41,3.33,'#f0f3cc',3],
  ['균열도끼어',       23,43,3.67,'#ff9857',4],
  ['핏눈도끼어',       18,35,3.51,'#ef3e78',5],
  ['검은띠도끼어',     21,40,3.16,'#50cedf',6],
  ['심연도끼어',       25,48,3.72,'#836aff',7],
  ['줄범도끼어',       19,37,3.28,'#ffaf4f',8],
  ['금강비늘도끼어',   26,50,3.61,'#6ee3c3',9],

  // Bioluminescent hunters
  ['푸른불등롱어',     15,32,3.26,'#54a9ff',0],
  ['반딧불등롱어',     14,27,2.91,'#c7ff6b',1],
  ['그믐등롱어',       18,39,3.39,'#be8aff',2],
  ['도깨비불등롱어',   19,41,3.62,'#44f2d8',3],
  ['뇌광등롱어',       23,48,3.88,'#ffe153',4],
  ['홍옥눈등롱어',     17,36,3.34,'#ff506e',5],
  ['녹띠등롱어',       18,40,3.19,'#43e8a8',6],
  ['안개등롱어',       21,42,3.41,'#c3cfff',7],
  ['잿불등롱어',       24,47,3.69,'#ff7e52',8],
  ['은하등롱어',       22,45,3.55,'#83dfff',9],

  // Long pectoral fins for breaking the surface
  ['칼금날개치',       24,49,3.64,'#9cb6ff',0],
  ['유성날개치',       17,38,3.72,'#ffc767',1],
  ['반달날개치',       21,43,3.53,'#cedeef',2],
  ['은화살날개치',     27,54,3.87,'#86f1f6',3],
  ['번갯불날개치',     23,46,3.97,'#f4ff6d',4],
  ['공작눈날개치',     19,41,3.45,'#4ec8ff',5],
  ['산호띠날개치',     20,44,3.51,'#ff6c93',6],
  ['폭풍날개치',       29,57,3.93,'#b2a1ff',7],
  ['검은범날개치',     25,52,3.81,'#f6a43e',8],
  ['보름달날개치',     32,60,4.00,'#fdf1aa',9]
].map(([name,minCm,maxCm,power,color,pattern])=>({name,minCm,maxCm,power,color,pattern}));
// END DARK DATA

// Side profiles for the journal and catch results. Illustration paths and
// colour stops are generated on demand so a server can load the list alone.
function darkFishPortrait(index) {
  if (!Number.isInteger(index) || !darkSpecies[index]) return '';
  const family = Math.floor(index / 10);
  const { color, pattern: mark } = darkSpecies[index];
  const depth = [1, .69, 1.12, .93, .8][family] + (mark%3-1)*.032;
  const ink = '#061128';
  const pale = '#ebffff';
  const eye = ['#ff992c','#ff5d30','#ffe354',color,'#ff7536'][family];
  const sequence = (length, item) => Array.from({length}, (_,i)=>item(i)).join('');
  const gradients = (id, colors, radial = false) => {
    const type=radial?'radialGradient':'linearGradient';
    return `<${type} id="${id}" ${radial?'cx=".37" cy=".33" r=".68"':'x2="0" y2="1"'}>` +
      colors.map(([stop, paint])=>`<stop offset="${stop}" stop-color="${paint}"/>`).join('')+`</${type}>`;
  };
  const body = [
    'M75 116C121 113 134 61 218 49Q255 43 294 63',
    'M75 115Q103 114 161 82Q221 45 294 63',
    'M75 113C148 107 136 32 238 48L294 63',
    'M75 116C120 118 170 57 217 52Q248 41 294 63',
    'M75 115Q130 107 163 84Q240 48 294 63'
  ][family] +
    'Q326 71 349 88L378 100Q388 106 390 119L378 124Q349 120 325 126Q351 149 381 140L394 133Q397 154 371 173Q349 188 325 190' +
    [
      'C242 231 167 190 134 162Q108 141 75 138Z',
      'Q227 207 153 166Q99 138 75 139Z',
      'Q291 205 217 210Q187 201 157 165L75 138Z',
      'C252 227 190 199 150 169Q103 139 75 138Z',
      'C254 205 214 200 137 159Q100 141 75 138Z'
    ][family];
  const tails = [
    'M102 121C68 113 45 73 15 68Q28 109 42 126Q28 151 14 190Q51 184 102 137Z',
    'M108 120C71 112 55 63 13 42Q65 129 8 212Q58 190 108 136Z',
    'M103 120L38 69L18 76L34 117L20 124L36 140L12 177L35 181L103 135Z',
    'M107 122Q58 108 24 70L32 97L11 85L29 121L17 125L40 138L11 187L37 173L25 194L104 140Z',
    'M105 123C68 89 43 62 21 54L48 117L26 107L49 138Q38 176 8 210Q53 191 105 133Z'
  ];
  const crests = [
    'M127 100Q173 66 154 25L178 32L174 15L197 28L204 13L223 32L232 23L254 80L201 90Z',
    'M115 117Q180 59 178 8L207 27L213 18L247 94L179 99Z',
    'M146 95L137 36L155 38L163 15L181 26L196 7L216 33L226 17L250 87Z',
    'M139 94Q175 48 158 15Q198 14 256 75L236 86Z',
    'M121 115Q143 56 118 13Q169 31 198 60L175 19L216 51L213 29L255 90L169 108Z'
  ];
  const pec = [
    'M258 135C234 122 194 134 159 169Q208 156 218 174Q245 160 258 135Z',
    'M252 135Q207 112 126 179Q213 145 220 170Z',
    'M257 135L204 131L168 148L178 155L162 177L201 170L212 181Z',
    'M252 133Q205 112 167 150L185 151L159 171L200 165L208 182L230 165Z',
    'M259 135C191 82 85 60 37 11Q72 117 193 143L115 163Q182 177 259 135Z'
  ][family];
  const irisRadius = [15,13,14,19,14][family];
  const jawCount = [7,5,6,5,7][family] + mark%2;
  const fangs = sequence(jawCount,i=>{
    const t=i/jawCount,x=Math.round(322+62*t),w=Math.floor(59/jawCount);
    const top = Math.round(122+8*t-11*t*t), bottom=Math.round(129+42*t-28*t*t);
    const height = Math.round((5+8*t)*((i+mark)%3===0?1.25:.84));
    return `M${x} ${top}l${w} -1l-2 ${height}Z M${x+3} ${bottom}l${w} 2l-3 -${height-2}Z `;
  });
  const flanks = () => {
    switch(mark) {
      case 0: return sequence(6,i=>`<path d="M${116+i*25} 52q-17 49 14 ${84+(i%3)*14}q-6 -53 1 -84Z" fill="${color}"/>`);
      case 1: return sequence(33,i=>`<circle cx="${118+i*41%140}" cy="${74+i*i*17%94}" r="${2+i%5}" fill="${color}" stroke="${pale}" stroke-width=".7"/>`);
      case 2: return sequence(3,i=>`<path d="M${156+i*47} ${93-i*8}a28 34 0 1 0 8 57q-30 -16 -8 -57" fill="${color}"/>`);
      case 3: return '<path d="M80 120L247 73L198 100L284 84L125 131L182 104Z" fill="url(#shine)"/><path d="M90 130L240 117L119 139Z" fill="'+color+'"/>';
      case 4: return '<path d="M90 118L180 76L167 112L272 67L220 116L259 118L181 166L208 134L138 149L154 111Z" fill="'+color+'"/><path d="M142 103L180 76L167 112L245 79" stroke="white" fill="none" stroke-width="2"/>';
      case 5: return sequence(4,i=>`<circle cx="${128+i*36}" cy="${122-(i%2)*17}" r="${11+i*2}" fill="${ink}" stroke="${color}" stroke-width="4"/><circle cx="${126+i*36}" cy="${120-(i%2)*17}" r="${4+i}" fill="${color}"/>`);
      case 6: return '<path d="M85 119Q195 89 270 106L266 129Q176 118 91 133Z" fill="'+(family===2?ink:color)+'" stroke="'+pale+'" stroke-width="1.5"/>';
      case 7: return '<path d="M79 124C134 147 145 66 206 75A39 32 0 1 1 166 105A24 18 0 1 1 208 114Q218 99 200 97A15 12 0 1 0 217 124A28 23 0 1 0 197 86C163 88 146 167 79 124" fill="'+color+'"/>';
      case 8: return sequence(5,i=>`<path d="M${108+i*34} 62l26 6q-12 38 5 ${70+i*4}l-18 -34l-1 18Z" fill="${ink}"/><path d="M${98+i*34} 174l24 -43l-9 66Z" fill="${ink}"/>`);
      default: return sequence(18,i=>`<path d="M${125+i%6*25+(i%2)*3} ${90+Math.floor(i/6)*26-i%6*3}l13 11l-11 12l-11 -11Z" fill="url(#shine)" stroke="${color}"/>`);
    }
  };
  const finRays = (fromX,fromY,x,y,w,h,n) =>
    sequence(n,i=>`M${fromX} ${fromY}L${Math.round(x+w*i/n)} ${Math.round(y+h*i/n)}`);
  const outline = 'stroke-linejoin="round" stroke-linecap="round"';
  const fins = (id, shape, rays) =>
    `<clipPath id="${id}"><path d="${shape}"/></clipPath>
     <path d="${shape}" fill="url(#web)" stroke="${ink}" stroke-width="4"/>
     <path clip-path="url(#${id})" d="${rays}" fill="none" stroke="${pale}" stroke-width="1.4" opacity=".46"/>
     <path d="${shape}" fill="none" stroke="${color}" stroke-width="1.5"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="408" height="252" viewBox="0 0 408 252" ${outline}>
    <defs>
      ${gradients('metal',[[0,'#c2faff'],[.05,'#314565'],[.21,'#101d39'],[.44,color],[.52,'#74a5bc'],[.63,'#345779'],[.83,'#bad6d7'],[.91,'#e8e9d2'],[1,'#415979']])}
      ${gradients('web',[[0,color],[.35,'#304963'],[.5,ink],[.73,'#325683'],[1,color]])}
      ${gradients('shine',[[0,pale],[.42,color],[.71,'#355474'],[1,ink]])}
      ${gradients('cheek',[[0,pale],[.16,color],[.79,'#2e4766'],[1,ink]],true)}
      ${gradients('iris',[[0,'#fffccd'],[.64,eye],[1,'#4e1845']],true)}
      ${gradients('tooth',[[0,'#a9cfeb'],[.3,pale],[.73,'#ffffd9'],[1,'#8aa4bb']])}
      <pattern id="scales" width="20" height="14" patternUnits="userSpaceOnUse">
        <path d="M-2 0Q7 4 -2 7M8 7Q17 11 8 14M18 0Q27 4 18 7" fill="none" stroke="${ink}" stroke-width="1.6"/>
        <path d="M-2 2L2 4M8 9L12 11M18 2L22 4" fill="none" stroke="${pale}" stroke-width="1.4"/>
      </pattern>
      <clipPath id="body"><path d="${body}"/></clipPath>
    </defs>
    <g transform="translate(0 126) scale(1 ${[1,.79,.94,1.16,.7,1.09,.81,1.16,.93,1.24][mark]}) translate(0 -126)">
      ${fins('tail',tails[family],finRays(93,129,1,40,0,176,17))}
    </g>
    <g transform="translate(0 104) scale(1 ${[1,.85,.65,.98,1.01,.75,.83,.94,.69,.91][mark]}) translate(0 -104)">
      ${fins('crest',crests[family],finRays(235,78,80,0,154,0,14))}
    </g>
    ${fins('anal','M90 135Q141 179 105 211L125 202L120 222L144 206L146 218L166 204L164 220Q183 203 212 190L197 141Z',finRays(152,161,70,224,114,0,12))}
    ${fins('ventral','M231 158Q224 215 203 230L250 219L230 239L280 159Z',finRays(266,185,195,239,70,0,8))}
    <g transform="translate(0 126) scale(1 ${depth.toFixed(3)}) translate(0 -126)">
      <path d="${body}" fill="url(#metal)" stroke="${ink}" stroke-width="6"/>
      <g clip-path="url(#body)">
        <path d="M72 99Q225 4 341 71Q241 81 89 133Z" fill="${ink}" opacity=".36"/>
        <g opacity=".85">${flanks()}</g>
        <path d="${body}" fill="url(#scales)" opacity=".39"/>
        <path d="M74 131Q175 99 276 121" fill="none" stroke="${pale}" opacity=".53" stroke-width="2"/>
        <path d="M109 151Q220 228 332 161Q247 222 146 188Z" fill="${color}" opacity=".56"/>
        <path d="M257 51L389 97L403 167L271 206Q315 125 257 51Z" fill="url(#shine)"/>
        <path d="M225 44Q292 77 293 127Q287 177 245 201Q285 161 280 116Q260 72 225 44Z" fill="${ink}"/>
        <path d="M234 55Q303 104 261 165L228 190Q277 123 234 55Z" fill="url(#cheek)"/>
        <path d="M263 57Q293 117 267 178L249 193Q310 175 312 110L298 57Z" fill="url(#cheek)"/>
        <path d="M274 76Q315 137 267 183M240 72Q284 120 243 165" fill="none" stroke="${pale}" stroke-width="3" opacity=".79"/>
        <path d="M268 69Q263 89 290 121Q280 74 268 69M254 164Q279 138 266 99Q271 133 254 164" fill="${ink}" opacity=".87"/>
        <path d="M270 68L378 129L416 99L310 51Z" fill="url(#metal)" opacity=".8"/>
        <path d="M295 122Q314 138 370 99L375 132L337 180L270 196Q314 168 295 122" fill="url(#cheek)"/>
        <path d="M309 157Q348 195 386 150Q351 193 291 199Z" fill="${pale}" opacity=".8"/>
        <g fill="${pale}">${sequence(12,i=>`<circle cx="${104+i*15}" cy="${Math.round(135+i*5-i*i*.18)}" r="${family===3?3.2:1.6}"/>`)}</g>
        <path d="${body}" fill="none" stroke="${pale}" opacity=".6" stroke-width="4"/>
      </g>
      <path d="M313 121Q352 115 387 120Q375 135 388 141Q355 165 313 121" fill="#380f2a" stroke="${ink}" stroke-width="5"/>
      <path d="M321 123Q353 119 385 122Q373 144 385 143Q343 151 321 123" fill="${ink}"/>
      <path d="${fangs}" fill="url(#tooth)" stroke="#0e1d37" stroke-width="1.2"/>
      <path d="M312 122Q345 113 387 120M319 127Q359 168 393 136" stroke="${ink}" stroke-width="3" fill="none"/>
      <path d="M318 119Q367 113 383 117M328 140Q359 165 390 143" stroke="${pale}" stroke-width="2" fill="none"/>
      <path d="M306 78Q326 108 365 97L343 99Q318 144 306 78" fill="${ink}"/>
      <ellipse cx="364" cy="106" rx="5" ry="3" fill="${ink}"/>
      <circle cx="325" cy="98" r="${irisRadius+3}" fill="${ink}" stroke="${pale}" stroke-opacity=".65"/>
      <circle cx="325" cy="98" r="${irisRadius}" fill="url(#iris)"/>
      <ellipse cx="329" cy="99" rx="${irisRadius*.4}" ry="${irisRadius*.66}" fill="${ink}"/>
      <circle cx="324" cy="94" r="3.7" fill="white"/>
      <circle cx="336" cy="104" r="1.8" fill="white"/>
      <path d="M287 64Q315 96 350 95L352 91L319 70Z" fill="url(#shine)" stroke="${ink}" stroke-width="2"/>
      <path d="M289 64L347 90" stroke="${pale}" stroke-opacity=".78" stroke-width="2"/>
      <path d="${pec}" transform="translate(3 5)" fill="${ink}" opacity=".44"/>
      ${fins('pec',pec,family===4?finRays(253,135,23,0,0,162,15):finRays(254,135,106,109,0,110,13))}
    </g>
    ${family===3?`<path d="M254 63Q280 -19 353 36" stroke="${ink}" fill="none" stroke-width="7"/>
    <path d="M254 63Q280 -19 353 36" stroke="${color}" fill="none" stroke-width="3"/>
    <circle cx="353" cy="36" r="16" fill="${color}" opacity=".28"/><circle cx="353" cy="36" r="10" fill="${color}"/><circle cx="353" cy="36" r="6" fill="white"/>`:''}
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
