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

// The field guide and the fish in the water share this right-facing silhouette.
// Keep the bite at (387,129) even on the slender, long-finned species.
const darkPictures = [];
function darkFishPortrait(index) {
  if (!Number.isInteger(index) || !darkSpecies[index]) return '';
  if (darkPictures[index]) return darkPictures[index];
  const family = Math.floor(index / 10);
  const { color, pattern: mark } = darkSpecies[index];
  const depth = [1, .65, 1.08, .95, .68][family] + ((mark * 3) % 7 - 3) * .012;
  const ink = '#261d29', pearl = '#fff9dc';
  const mix = (a, b, amount) => '#' + [1, 3, 5].map(k =>
    Math.round(parseInt(a.slice(k,k+2),16)*(1-amount) + parseInt(b.slice(k,k+2),16)*amount)
      .toString(16).padStart(2,'0')).join('');
  const back = mix(color, ['#332429','#1a2433','#33252b','#1b142a','#222632'][family], .85);
  const mid = mix(color, ['#512c2c','#233042','#393044','#171729','#314056'][family], mark===9 ? .62 : .43);
  const silver = mix(color, pearl, .68);
  const shade = ['#302328','#171d2f','#422929','#13132c','#1f2933'][family];
  const gleam = mix(silver, ['#ffd7a0','#accef2','#ffd35c','#d6a6d0','#91dcea'][family], .38);
  const web = mix(color, ['#d58d27','#956b44','#eea725','#514665','#b59661'][family], .76);
  const stripe = mix(color, ['#9d3024','#e4f6ff','#fff3b7','#223458','#2e374a'][family], .48);
  const iris = mark===5 || family===3 ? color : ['#f68b2c','#ffe389','#e6812c','#8acfc2','#e8aa57'][family];
  const seq = (n, fn) => Array.from({length:n}, (_,i)=>fn(i)).join('');
  const round = Math.round;
  let seed = 5823 + index;
  const rand = () => ((seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296);
  const gradient = (id, stops, radial=false) => {
    const kind = radial ? 'radialGradient' : 'linearGradient';
    return `<${kind} id="${id}" ${radial ? 'cx=".39" cy=".32" r=".69"' : 'x2="0" y2="1"'}>` +
      stops.map(([offset,paint,opacity=1])=>`<stop offset="${offset}" stop-color="${paint}" stop-opacity="${opacity}"/>`).join('')+
      `</${kind}>`;
  };
  const path = (d, fill, stroke='none', width=1, opacity=1) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" opacity="${opacity}"/>`;
  const dot = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

  // Each fin grows from a line of roots. Its scalloped edge meets the tip of
  // every curved ray. The light side of each ray catches a thin strip of gold.
  function fin(a,b,tip,n,bend,fill='url(#fin)') {
    const root = i => a.map((v,k)=>round(v+(b[k]-v)*i/n));
    const point = (x,y) => round(x)+' '+round(y);
    let edge='', rays='';
    for (let i=0; i<=n; i++) {
      const [u,v] = root(i), [x,y] = tip(i/n);
      const curved = point((x+u)/2+bend[0], (y+v)/2+bend[1]);
      const end = point(x,y);
      if (i===0) edge = `M${u} ${v}Q${curved} ${end}`;
      else {
        const [m,p] = tip((i-.5)/n);
        edge += `Q${point(m+.065*(u-m),p+.065*(v-p))} ${end}`;
      }
      rays += `M${u} ${v}Q${curved} ${end}`;
      if (i===n) edge += `Q${curved} ${u} ${v}Z`;
    }
    return path(edge,fill,ink,1.75,.96) + path(edge,'url(#silk)') + path(rays,'none',ink,1.3,.55) +
      `<g transform="translate(0 -1)">${path(rays,'none',pearl,.84,.63)}</g>` +
      path(edge,'none',ink,1.1);
  }
  const arch = t => Math.sin(t*Math.PI);
  const tailReach = [48,86,36,54,69][family]+mark%4*4;
  const tail = fin([91,115],[91,143],t=>{
    const fork = ([14,30,5,17,23][family] + mark%3*3) * arch(t)**1.65;
    const x = 15 + fork - 8*Math.sin(t*Math.PI*2)**2 + (family===2 ? 17 : 2)*(2*t-1)**2;
    const y = 129 + (2*t-1)*tailReach/depth;
    return [x,y];
  },22,[-6,1],'url(#caudal)');
  const lift = [23,-9,35,31,10][family]+(mark%4)*4;
  const crest = [218,190,237,199,175][family]+mark%3*5;
  const dorsal = fin([127,111],[258,78], t=>[
    crest-111+111*t-8*arch(t), 78+(lift-78)*t-(mark%2?33:20)*arch(t)-8*Math.sin(6*t)**2
  ],14,[-9,-13]);
  const lower = fin([105,141],[223,181],t=>[
    90+87*t-10*arch(t)+mark%4*6, 169+51*t+23*arch(t)+(mark%3)*3
  ],12,[-14,8]);
  const pelvic = fin([230,181],[289,176],t=>[
    197+57*t, 227-9*t+13*arch(t)
  ],8,[-8,10]);
  const wing = family===4;
  const pectoral = wing
    ? fin([267,129],[264,146],t=>[97-38*arch(t)+14*t,-39+141*t-14*arch(t)],16,[-23,-32],'url(#caudal)')
    : fin([268,131],[265,148],t=>[202-18*arch(t)+(mark%3)*6+9*t,105+69*t+16*arch(t)],11,[-3,-10],'url(#caudal)');
  const spine = [
    'C137 109 158 42 251 47Q296 48 335 75',
    'C154 112 199 42 280 58Q313 63 335 75',
    'C133 115 164 49 214 47Q283 40 335 75',
    'C147 117 174 53 261 56Q306 49 335 75',
    'C156 110 225 48 279 59Q312 61 335 75'
  ][family];
  const belly = [
    'C230 223 185 191 129 159Q101 144 80 143',
    'C229 211 161 157 80 143',
    'Q255 210 211 214L156 166Q106 146 80 143',
    'C223 228 175 155 80 143',
    'C194 201 165 151 80 143'
  ][family];
  const body = `M80 115${spine}Q352 85 365 105C373 115 391 112 391 125Q387 129 379 131L388 136Q398 136 392 145Q373 172 344 181Q320 193 285 196${belly}Z`;
  const stripes = () => {
    switch (mark) {
      case 0: case 8:
        return seq(6,i=>{
          const x=88+32*i, tip=(i%2?127:156)+round(rand()*22);
          return path(`M${x} 42q-6 51 19 ${tip-42}l2 -35 9 9q-12 -61 1 -99Z`,mark===0?stripe:ink,back,1.3,.94) +
            (mark===8 ? path(`M${x+9} 210q6 -39 -1 -76q25 35 26 76Z`,ink,'none',0,.91) : '');
        });
      case 1:
        return seq(24,i=>dot(108+round(rand()*158),74+round(rand()*93),2+i%4,'url(#gem)'));
      case 2:
        return seq(4,i=>path(`M${150+i*37} ${106-i*9}c-19 23 -7 52 21 51c-36 15 -57 -36 -21 -51Z`,silver,ink,1));
      case 3:
        return seq(9,i=>path(`M${110+i*19} 53q-15 46 -11 86q-11 -39 -6 -86Z`,pearl,'none',0,.84));
      case 4:
        return seq(4,i=>path(`M${147+i*42} 54l-38 78 19 -14 -9 44 36 -66 -24 12 32 -54Z`,silver,back,1.8));
      case 5:
        return seq(4,i=>{
          const x=127+i*37,y=125-i*9,r=7+2*i;
          return dot(x,y,r+2,pearl)+dot(x,y,r,ink)+dot(x+2,y-1,r*.68,'url(#gem)');
        });
      case 6:
        return path('M77 121Q183 81 286 94L284 120Q219 96 77 134Z',family===2?ink:color,pearl,1.7);
      case 7:
        return path('M75 126C135 139 143 66 210 70C276 74 260 158 209 141C173 129 206 91 225 117C208 81 161 129 210 149C274 172 295 65 216 58C153 53 130 124 75 126Z',silver,back,2);
      default:
        return seq(7,i=>dot(112+i*23,131-round(arch(i/7)*33),i%2?5:7,'url(#gem)'));
    }
  };
  const defs = [
    gradient('skin',[[0,ink],[.09,back],[.28,mid],[.44,shade],[.63,family===3?back:mid],[.84,silver],[.92,pearl],[1,back]]),
    gradient('silk',[[0,gleam,.55],[.26,gleam,.13],[.51,shade,.3],[.82,ink,.06],[1,shade,.51]],true),
    gradient('glaze',[[0,ink,.56],[.11,silver,.08],[.25,gleam,.67],[.39,pearl,.07],[.52,ink,.16],[.76,silver,.09],[.88,pearl,.65],[1,ink,.32]]),
    gradient('fin',[[0,web],[.11,back],[.25,web,.84],[.46,silver,.7],[.71,web,.9],[.85,web],[1,back]]),
    gradient('caudal',[[0,ink],[.12,web],[.29,web,.82],[.49,web,.9],[.6,gleam,.75],[.79,web,.91],[1,back]]),
    gradient('gem',[[0,'#ffffff'],[.31,pearl],[.61,color],[.9,mid],[1,back]],true),
    gradient('head',[[0,back],[.19,mid],[.29,gleam],[.49,shade],[.69,mid],[.86,silver],[.93,pearl],[1,web]]),
    gradient('eye',[[0,pearl],[.25,iris],[.41,ink],[.66,iris],[.87,pearl],[1,ink]]),
    gradient('pupil',[[0,'#c7dbeb'],[.26,'#50627a'],[.48,'#1e1927'],[.81,'#090813'],[1,'#213043']],true),
    gradient('teeth',[[0,'#c7956d'],[.31,pearl],[.74,'white'],[1,'#a76957']])
  ].join('');
  // Overlap alternating half-rows to give each scale a crescent of reflected
  // light and a darker, translucent lower edge, including on the striped fish.
  const scales = `<pattern id="scales" width="19" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(-8) scale(.74)">
    ${path('M4 0q-8 6.5 0 13M13.5 -6.5q-8 6.5 0 13q-8 6.5 0 13','none',ink,.9,.62)}
    ${path('M1 6q3 7 11 2M10 1q4 5 10 1M10 12l2 2M-1 1l2 1','none',pearl,1,.71)}
    ${path('M1 5Q4 2 10 3L9 6Q7 10 3 10Z',pearl,'none',0,.14)}
  </pattern>`;
  const flecks = seq(72,i=>{
    const x = 86+round(rand()*184), y = 60+round(rand()*124);
    return `M${x} ${y}q${1+i%3} ${i%4-2} ${1+i%5} 0`;
  });
  const flank = path(body,'url(#skin)') + `<g opacity=".83">${stripes()}</g>` +
    path(body,'url(#glaze)') +
    path(body,'url(#scales)','none',0,mark===9 ? .81 : .53) +
    path('M84 127Q164 114 275 124','none',ink,2,.47)+
    path('M84 126Q165 113 275 123','none',silver,1.1,.64)+
    path(flecks,'none',pearl,1.35,.61) +
    `<g transform="translate(-2 4)">${path(flecks,'none',ink,1.7,.39)}</g>` +
    (family===2?seq(5,i=>path(`M${122+i*33} 63q-39 57 -2 139`,'none',pearl,1.4,.82) +
      path(`M${122+i*33} 63q-39 57 -2 139q-49 -86 2 -139`,ink,'none',0,.78)):'') +
    (family===3?seq(10,i=>dot(115+i*17,135+i*4+round(arch(i/10)*7),3+i%3,'url(#gem)')):'');
  const head =
    path('M282 35C266 76 244 151 304 220L413 180 398 87Z','url(#head)',ink,4) +
    path('M327 66Q289 88 299 146Q309 165 333 175C310 156 317 113 356 101Z',shade,'none',0,.38) +
    path('M289 36Q239 143 305 204','none',silver,2,.76) +
    path('M302 87C276 107 270 141 307 168Q282 131 312 86Z',back,'none',0,.83) +
    path('M309 83Q269 120 305 165M319 83Q283 125 316 160','none',ink,1.5,.88) +
    path('M307 82C276 107 280 144 301 160M318 84Q282 125 314 159','none',pearl,1.1,.77) +
    path('M281 67Q316 60 348 89Q312 65 281 69Z',pearl,'none',0,.77) +
    path('M328 154Q359 172 386 149Q356 178 320 164Z',pearl,'none',0,.68) +
    path('M273 140Q291 182 330 174Q299 197 284 171Z',mid,'none',1,.71) +
    path('M276 123Q286 178 335 177Q301 189 280 155Z',web,'none',0,.42) +
    path('M289 76Q308 69 328 79L323 81Q310 73 289 76',gleam,'none',0,.74) +
    path('M307 116Q323 130 345 124Q321 138 307 116Z',gleam,'none',0,.46) +
    dot(285,92,2.3,pearl)+dot(290,88,1.5,silver)+dot(306,134,2.7,'url(#gem)')+dot(312,141,1.8,pearl)+
    dot(292,157,1.8,silver)+dot(300,166,2.5,'url(#gem)')+dot(284,135,1,pearl)+
    path('M363 115q2 -6 7 -2q-2 6 -7 2',ink,silver,.85);
  const r = [17,12,15,18,13][family] + mark%3-1;
  const eyeX = [334,324,336,328,327][family];
  const eye = `<g transform="translate(${eyeX} 100) scale(1 ${(1/depth).toFixed(3)})">
    ${dot(0,0,r+4,back)}${dot(0,0,r+2,silver)}${dot(0,0,r+1,ink)}
    ${dot(0,0,r-1,'url(#eye)')}${dot(1,0,r-4,ink)}${dot(2,0,r-5,'url(#pupil)')}
    ${dot(-2,-4,3.8,'white')}${dot(7,4,1.85,'white')}
    ${path(`M${-r-6} ${-r-6}Q-3 -13 ${r+6} -2Q-6 -6 ${-r-6} ${-r-6}`,ink)}
    ${path(`M${-r-6} ${-r-7}Q-3 -14 ${r+4} -4`,'none',silver,1.2,.77)}
  </g>`;

  const teeth = seq(8,i=>{
    const x=326+i*7, top=126+round(arch(i/8));
    const length=(family===1 || family===3) && i%3===1 ? 14 : 6+i%3;
    return `M${x} ${top}l5 ${length} 2 -${length}Z`;
  })+seq(7,i=>{
    const low = 140+round(arch(i/7)*8);
    return `M${331+i*7} ${low}l3 -${6+i%3} 4 ${i>4?5:8}Z`;
  });
  const mouth =
    path('M316 123Q342 129 387 126L380 133 388 137Q356 166 316 123Z','#772b31',ink,1.6) +
    path('M322 127Q354 130 384 127L377 134 382 139Q355 158 322 127Z','#271221') +
    path(teeth,'url(#teeth)',ink,.73) +
    path('M317 123Q349 128 389 124M322 130Q350 166 391 140','none',ink,1.9) +
    path('M330 124Q359 125 383 123M334 144Q362 161 390 142','none',pearl,1.45,.85);
  const lure = family===3 ?
    path('M257 58C296 2 355 10 361 47','none',ink,6) +
    path('M257 57C296 1 355 9 361 47','none',web,3) +
    path('M257 56C296 0 355 8 361 47','none',silver,1) +
    dot(361,48,12,back)+dot(361,48,10,'url(#gem)')+dot(359,46,4,'#fff') : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="408" height="252" viewBox="0 0 408 252" stroke-linecap="round" stroke-linejoin="round">
    <defs>${defs}${scales}<clipPath id="body"><path d="${body}"/></clipPath></defs>
    <g transform="translate(0 129) scale(1 ${depth.toFixed(3)}) translate(0 -129)">
      ${lure}${tail}${dorsal}${lower}${pelvic}
      <g clip-path="url(#body)">
        ${flank}${head}
        ${path(body,'none',ink,10,.42)}${path(body,'none',pearl,5,.82)}
      </g>
      ${path(body,'none',ink,2.5)}${eye}${mouth}
      ${pectoral}
      ${dot(266,138,6,ink)}${dot(266,138,5,'url(#gem)')}
    </g>
  </svg>`;
  return darkPictures[index] = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
