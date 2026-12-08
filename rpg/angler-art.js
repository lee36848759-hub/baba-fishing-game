// Scene light, ground contact, and material shading used by both cameras.
const BabaArt = (() => {
 const lights = {
  fishing:    {ambient:'#e3f1ef', sun:'#ffdc9e', shadow:'#464957', strength:.14, dx:.38, dy:.10, opacity:.32},
  rocks:      {ambient:'#d6e9f1', sun:'#ffe5bc', shadow:'#454b60', strength:.18, dx:.29, dy:.14, opacity:.34},
  deep:       {ambient:'#d5e7ea', sun:'#ffdd99', shadow:'#524958', strength:.18, dx:.47, dy:.12, opacity:.38},
  mystery:    {ambient:'#768eb9', sun:'#a8cfff', shadow:'#17233d', strength:.59, dx:-.45,dy:.14, opacity:.47},
  windmill:   {ambient:'#dbe6da', sun:'#f9d095', shadow:'#625048', strength:.20, dx:.33, dy:.11, opacity:.33},
  scylla:     {ambient:'#a9cbd0', sun:'#ffcb94', shadow:'#343d46', strength:.35, dx:-.37,dy:.15, opacity:.42},
  egghead:    {ambient:'#d5cddb', sun:'#f6aa79', shadow:'#49465a', strength:.32, dx:.51, dy:.14, opacity:.39},
  kingdom:    {ambient:'#bddfdc', sun:'#ffd49f', shadow:'#355158', strength:.26, dx:.41, dy:.11, opacity:.35},
  lighthouse: {ambient:'#7388a2', sun:'#ffc370', shadow:'#182336', strength:.58, dx:-.65,dy:.15, opacity:.49},
  sunkenGate: {ambient:'#99a7bf', sun:'#e5b5b1', shadow:'#2b344c', strength:.42, dx:-.32,dy:.11, opacity:.41}
 };
 const spriteCache=new Map();
 function image(path,fallback){
  let img=spriteCache.get(path);
  if(img){spriteCache.delete(path);spriteCache.set(path,img);return img;}
  img=new Image();img.decoding='async';
  if(fallback)img.onerror=()=>{img.onerror=null;img.src=fallback;};
  img.src=path;spriteCache.set(path,img);
  // Decode during preloading, not on the first visible animation frame.
  ready(img);
  if(spriteCache.size>10)spriteCache.delete(spriteCache.keys().next().value);
  return img;
 }
 // WebP dimensions can become available while the browser is still receiving
 // the file. Only build persistent canvas textures from decoded pixels.
 const decoding=new WeakMap();
 function ready(img){
  if(!img)return false;
  const drawable=!!(img.complete&&img.naturalWidth&&img.naturalHeight);
  if(typeof img.decode!=='function')return drawable;
  const url=img.currentSrc||img.src,previous=decoding.get(img);
  if(!url)return false;
  if(previous?.url===url)return drawable&&previous.ready;
  if(previous){painted.delete(img);silhouettes.delete(img);}
  const state={url,ready:false};decoding.set(img,state);
  img.decode().then(()=>{state.ready=true;},()=>{
   // A failed or superseded source must not displace a drawable character.
   // Retry transient decoder failures without enqueuing a decode every frame.
   setTimeout(()=>{if(decoding.get(img)===state)decoding.delete(img);},1500);
  });
  return false;
 }
 const painted=new WeakMap();
 // Reuse a single scratch surface. The final source-atop pass can only shade
 // pixels already occupied by the original; alpha outside the sprite stays zero.
 const shading=document.createElement('canvas');
 function material(img,scene,intensity=1){
  if(!ready(img))return img;
  const light=lights[scene]||lights.fishing,key=scene+'/'+intensity;
  let variants=painted.get(img);
  if(!variants){variants=new Map();painted.set(img,variants);}
  if(variants.has(key))return variants.get(key);
  const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas');
  c.width=w;c.height=h;
  const p=c.getContext('2d');
  if(!p)return img;
  p.drawImage(img,0,0);
  if(shading.width!==w)shading.width=w;
  if(shading.height!==h)shading.height=h;
  const blend=shading.getContext('2d');
  if(!blend)return img;
  blend.clearRect(0,0,w,h);blend.save();blend.drawImage(c,0,0);
  blend.globalCompositeOperation='multiply';blend.globalAlpha=Math.min(1,light.strength*intensity);
  blend.fillStyle=light.ambient;blend.fillRect(0,0,w,h);
  blend.globalCompositeOperation='screen';blend.globalAlpha=.075*intensity;
  const top=blend.createLinearGradient(0,0,0,h);top.addColorStop(0,light.sun);top.addColorStop(1,'rgba(0,0,0,0)');
  blend.fillStyle=top;blend.fillRect(0,0,w,h);blend.restore();
  p.globalCompositeOperation='source-atop';p.drawImage(shading,0,0);
  variants.clear();variants.set(key,c);return c;
 }
 const silhouettes=new WeakMap();
 function silhouette(img){
  if(!ready(img))return null;
  if(silhouettes.has(img))return silhouettes.get(img);
  const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
  const p=c.getContext('2d');if(!p)return null;
  p.drawImage(img,0,0);p.globalCompositeOperation='source-in';
  p.fillStyle='#28313d';p.fillRect(0,0,c.width,c.height);silhouettes.set(img,c);return c;
 }
 const poses={
  sanji:[{"grip":[0.6482,0.4088],"feet":[[0.4176,0.9931],[0.4948,0.9931]],"baseline":0.9931,"standing":0.9475},{"grip":[0.2857,0.192],"feet":[[0.449,0.9931],[0.538,0.989]],"baseline":0.9931,"standing":0.9406},{"grip":[0.7232,0.0691],"feet":[[0.252,0.9931],[0.687,0.9489]],"baseline":0.9931,"standing":0.9558},{"grip":[0.7875,0.2431],"feet":[[0.2949,0.9931],[0.7231,0.9613]],"baseline":0.9931,"standing":0.9171}],
  zoro:[{"grip":[0.6964,0.4489],"feet":[[0.215,0.9931],[0.7795,0.9931]],"baseline":0.9931,"standing":0.9392},{"grip":[0.1768,0.1934],"feet":[[0.1762,0.9931],[0.7732,0.989]],"baseline":0.9931,"standing":0.9282},{"grip":[0.7446,0.0732],"feet":[[0.157,0.9931],[0.7889,0.9544]],"baseline":0.9931,"standing":0.9627},{"grip":[0.8893,0.2652],"feet":[[0.1394,0.9931],[0.705,0.9751]],"baseline":0.9931,"standing":0.9254}],
  usopp:[{"grip":[0.6875,0.4392],"feet":[[0.1809,0.9931],[0.7721,0.9931]],"baseline":0.9931,"standing":0.9448},{"grip":[0.25,0.2113],"feet":[[0.2026,0.9876],[0.825,0.9931]],"baseline":0.9931,"standing":0.9185},{"grip":[0.8214,0.0732],"feet":[[0.1566,0.9931],[0.8211,0.9931]],"baseline":0.9931,"standing":0.9627},{"grip":[0.9071,0.2707],"feet":[[0.1205,0.9917],[0.8468,0.9931]],"baseline":0.9931,"standing":0.9144}],
  nami:[{"grip":[0.6571,0.4254],"feet":[[0.2705,0.9931],[0.7049,0.9917]],"baseline":0.9931,"standing":0.9669},{"grip":[0.3125,0.2155],"feet":[[0.3206,0.9931],[0.5919,0.9696]],"baseline":0.9931,"standing":0.9558},{"grip":[0.7536,0.0649],"feet":[[0.2194,0.9903],[0.7458,0.9931]],"baseline":0.9931,"standing":0.9655},{"grip":[0.8554,0.2541],"feet":[[0.1543,0.9903],[0.7291,0.9931]],"baseline":0.9931,"standing":0.9448}],
  chopper:[{"grip":[0.7732,0.6533],"feet":[[0.4377,0.9903],[0.6995,0.9931]],"baseline":0.9931,"standing":0.8867},{"grip":[0.2946,0.5497],"feet":[[0.3926,0.9931],[0.7597,0.9917]],"baseline":0.9931,"standing":0.9006},{"grip":[0.8286,0.2873],"feet":[[0.2114,0.9917],[0.6817,0.9931]],"baseline":0.9931,"standing":0.913},{"grip":[0.8429,0.511],"feet":[[0.1937,0.9931],[0.6583,0.9931]],"baseline":0.9931,"standing":0.8867}],
  robin:[{"grip":[0.7214,0.4047],"feet":[[0.2918,0.9931],[0.6688,0.982]],"baseline":0.9931,"standing":0.9807},{"grip":[0.2643,0.1326],"feet":[[0.2542,0.9931],[0.805,0.9627]],"baseline":0.9931,"standing":0.9641},{"grip":[0.9232,0.0193],"feet":[[0.184,0.9917],[0.8221,0.9724]],"baseline":0.9917,"standing":0.982},{"grip":[0.9339,0.1506],"feet":[[0.1564,0.9931],[0.6971,0.9862]],"baseline":0.9931,"standing":0.9779}],
  luffy:[{"grip":[0.6804,0.2514],"feet":[[0.2503,0.9931],[0.7036,0.9917]],"baseline":0.9931,"standing":0.9655},{"grip":[0.2375,0.1575],"feet":[[0.225,0.9931],[0.7197,0.9862]],"baseline":0.9931,"standing":0.9613},{"grip":[0.8661,0.0456],"feet":[[0.204,0.9931],[0.7714,0.9834]],"baseline":0.9931,"standing":0.9779},{"grip":[0.8768,0.1754],"feet":[[0.1737,0.9931],[0.713,0.9931]],"baseline":0.9931,"standing":0.9655}]
 };
 const reels={
  reelS0:{path:"rpg/angles/field/reelS0.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5962,0.0327],"tilt":-0.0037,"outlet":[0.1862,0.6722],"axle":[0.7545,0.6435]},
   {"foot":[0.5923,0.0476],"tilt":-0.0921,"outlet":[0.2258,0.6722],"axle":[0.7223,0.6435]},
   {"foot":[0.5484,0.0413],"tilt":-0.0512,"outlet":[0.2288,0.6722],"axle":[0.7179,0.6435]},
   {"foot":[0.5516,0.047],"tilt":-0.0542,"outlet":[0.322,0.407],"axle":[0.797,0.666],"neutral":[0.6772,1.185]}
  ]},
  reelS1:{path:"rpg/angles/field/reelS1.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5937,0.0327],"tilt":-0.0085,"outlet":[0.1862,0.6722],"axle":[0.7545,0.6435]},
   {"foot":[0.5846,0.0426],"tilt":-0.0696,"outlet":[0.2242,0.6722],"axle":[0.7237,0.6435]},
   {"foot":[0.5519,0.0372],"tilt":-0.0286,"outlet":[0.2255,0.6722],"axle":[0.7205,0.6435]},
   {"foot":[0.5539,0.0396],"tilt":-0.0293,"outlet":[0.322,0.407],"axle":[0.797,0.666],"neutral":[0.6862,1.1543]}
  ]},
  reelS2:{path:"rpg/angles/field/reelS2.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5994,0.0354],"tilt":-0.0014,"outlet":[0.1875,0.6722],"axle":[0.7513,0.6435]},
   {"foot":[0.5995,0.0401],"tilt":-0.0648,"outlet":[0.2222,0.6722],"axle":[0.7232,0.6435]},
   {"foot":[0.5524,0.0373],"tilt":-0.0275,"outlet":[0.2225,0.6722],"axle":[0.725,0.6435]},
   {"foot":[0.5517,0.0371],"tilt":-0.0093,"outlet":[0.322,0.407],"axle":[0.797,0.666],"neutral":[0.6903,1.1662]}
  ]},
  reelS3:{path:"rpg/angles/field/reelS3.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5641,0.0357],"tilt":0.0,"outlet":[0.2024,0.6722],"axle":[0.7393,0.6435]},
   {"foot":[0.6001,0.046],"tilt":-0.0796,"outlet":[0.2371,0.6722],"axle":[0.7112,0.6435]},
   {"foot":[0.5545,0.0364],"tilt":-0.0228,"outlet":[0.201,0.6722],"axle":[0.7424,0.6435]},
   {"foot":[0.566,0.0378],"tilt":-0.0196,"outlet":[0.31,0.425],"axle":[0.797,0.677],"neutral":[0.7532,1.1062]}
  ]},
  reelS4:{path:"rpg/angles/field/reelS4.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5609,0.0358],"tilt":-0.0,"outlet":[0.1991,0.6722],"axle":[0.742,0.6435]},
   {"foot":[0.5809,0.0419],"tilt":-0.0591,"outlet":[0.2239,0.6722],"axle":[0.7219,0.6435]},
   {"foot":[0.5609,0.0341],"tilt":-0.0201,"outlet":[0.201,0.6722],"axle":[0.7424,0.6435]},
   {"foot":[0.5772,0.0378],"tilt":-0.0206,"outlet":[0.31,0.425],"axle":[0.797,0.677],"neutral":[0.7537,1.1249]}
  ]},
  reelS5:{path:"rpg/angles/field/reelS5.webp",cols:4,bodyView:3,views:[
   {"foot":[0.576,0.0328],"tilt":-0.0,"outlet":[0.2027,0.6722],"axle":[0.7411,0.6435]},
   {"foot":[0.5871,0.0428],"tilt":-0.0798,"outlet":[0.2341,0.6722],"axle":[0.7156,0.6435]},
   {"foot":[0.568,0.0341],"tilt":-0.0149,"outlet":[0.2027,0.6722],"axle":[0.7411,0.6435]},
   {"foot":[0.5802,0.0378],"tilt":-0.0106,"outlet":[0.31,0.425],"axle":[0.797,0.677],"neutral":[0.7461,1.1292]}
  ]},
  reelS6:{path:"rpg/angles/field/reelS6.webp",cols:4,bodyView:3,views:[
   {"foot":[0.615,0.0355],"tilt":-0.0,"outlet":[0.2126,0.6722],"axle":[0.733,0.6435]},
   {"foot":[0.5906,0.0375],"tilt":-0.0347,"outlet":[0.2275,0.6722],"axle":[0.721,0.6435]},
   {"foot":[0.5732,0.0336],"tilt":-0.0184,"outlet":[0.1941,0.6722],"axle":[0.746,0.6435]},
   {"foot":[0.5905,0.0676],"tilt":-0.0196,"outlet":[0.07,0.665],"axle":[0.799,0.684],"neutral":[0.7103,1.1181]}
  ]},
  reelS7:{path:"rpg/angles/field/reelS7.webp",cols:4,bodyView:3,views:[
   {"foot":[0.6187,0.0356],"tilt":-0.0125,"outlet":[0.209,0.6722],"axle":[0.7339,0.6435]},
   {"foot":[0.5839,0.035],"tilt":-0.0328,"outlet":[0.2206,0.6722],"axle":[0.7246,0.6435]},
   {"foot":[0.5728,0.0294],"tilt":-0.0095,"outlet":[0.1977,0.6722],"axle":[0.7451,0.6435]},
   {"foot":[0.5903,0.0628],"tilt":-0.0098,"outlet":[0.07,0.665],"axle":[0.799,0.684],"neutral":[0.7117,1.125]}
  ]},
  reelS8:{path:"rpg/angles/field/reelS8.webp",cols:4,bodyView:3,views:[
   {"foot":[0.6163,0.0354],"tilt":0.0,"outlet":[0.214,0.6722],"axle":[0.7299,0.6435]},
   {"foot":[0.5886,0.0398],"tilt":-0.0357,"outlet":[0.2258,0.6722],"axle":[0.7223,0.6435]},
   {"foot":[0.5688,0.0334],"tilt":-0.011,"outlet":[0.1991,0.6722],"axle":[0.742,0.6435]},
   {"foot":[0.5877,0.0605],"tilt":-0.007,"outlet":[0.07,0.665],"axle":[0.799,0.684],"neutral":[0.7144,1.1261]}
  ]},
  reelB0:{path:"rpg/angles/field/reelB0.webp",cols:3,bareThird:true,views:[
   {"foot":[0.5485,0.9009],"tilt":0.0,"outlet":[0.1833,0.4483],"axle":[0.692,0.4656],"grip":[0.3752,0.3105]},
   {"foot":[0.5922,0.8894],"tilt":0.0,"outlet":[0.1833,0.448],"axle":[0.692,0.4654],"grip":[0.3752,0.3095]},
   {"foot":[0.266,0.905],"tilt":0.0,"outlet":[0.122,0.55],"axle":[0.954,0.647],"grip":[0.421,0.274]}
  ]},
  reelB2:{path:"rpg/angles/field/reelB2.webp",cols:3,bareThird:true,views:[
   {"foot":[0.5819,0.9013],"tilt":0.0,"outlet":[0.1833,0.446],"axle":[0.692,0.464],"grip":[0.3752,0.3021]},
   {"foot":[0.5908,0.8998],"tilt":0.0,"outlet":[0.1833,0.4457],"axle":[0.692,0.4638],"grip":[0.3752,0.3011]},
   {"foot":[0.263,0.905],"tilt":0.0,"outlet":[0.125,0.554],"axle":[0.947,0.642],"grip":[0.422,0.25]}
  ]},
  reelB3:{path:"rpg/angles/field/reelB3.webp",cols:3,bareThird:true,views:[
   {"foot":[0.5951,0.8869],"tilt":0.0,"outlet":[0.1833,0.4461],"axle":[0.692,0.4637],"grip":[0.3752,0.3056]},
   {"foot":[0.5963,0.9012],"tilt":0.0,"outlet":[0.1833,0.4435],"axle":[0.692,0.462],"grip":[0.3752,0.2962]},
   {"foot":[0.26,0.902],"tilt":0.0,"outlet":[0.123,0.55],"axle":[0.951,0.637],"grip":[0.427,0.26]}
  ]},
  reelB4:{path:"rpg/angles/field/reelB4.webp",cols:3,bareThird:true,views:[
   {"foot":[0.3252,0.7965],"tilt":0.0,"outlet":[0.1833,0.4499],"axle":[0.692,0.4662],"grip":[0.3752,0.3193]},
   {"foot":[0.5853,0.9206],"tilt":0.0,"outlet":[0.1847,0.4426],"axle":[0.6911,0.4617],"grip":[0.3758,0.2895]},
   {"foot":[0.305,0.916],"tilt":0.0,"outlet":[0.179,0.6],"axle":[0.955,0.542],"grip":[0.383,0.3]}
  ]},
  reelB5:{path:"rpg/angles/field/reelB5.webp",cols:3,bareThird:true,views:[
   {"foot":[0.2964,0.7628],"tilt":0.0,"outlet":[0.1833,0.4484],"axle":[0.692,0.4652],"grip":[0.3752,0.3141]},
   {"foot":[0.5843,0.9475],"tilt":0.0,"outlet":[0.205,0.4426],"axle":[0.677,0.4617],"grip":[0.3831,0.2895]},
   {"foot":[0.302,0.924],"tilt":0.0,"outlet":[0.175,0.605],"axle":[0.955,0.555],"grip":[0.371,0.3]}
  ]},
  reelB6:{path:"rpg/angles/field/reelB6.webp",cols:3,bareThird:true,views:[
   {"foot":[0.2916,0.804],"tilt":0.0,"outlet":[0.1833,0.4466],"axle":[0.692,0.4644],"grip":[0.3752,0.3042]},
   {"foot":[0.5853,0.9376],"tilt":0.0,"outlet":[0.1976,0.4426],"axle":[0.6815,0.4617],"grip":[0.3802,0.2895]},
   {"foot":[0.299,0.925],"tilt":0.0,"outlet":[0.165,0.605],"axle":[0.952,0.56],"grip":[0.38,0.312]}
  ]},
  reelB7:{path:"rpg/angles/field/reelB7.webp",cols:3,bareThird:true,views:[
   {"foot":[0.2551,0.8487],"tilt":0.0,"outlet":[0.1833,0.4518],"axle":[0.692,0.4678],"grip":[0.3752,0.3232]},
   {"foot":[0.5938,0.851],"tilt":0.0,"outlet":[0.1833,0.4518],"axle":[0.692,0.4678],"grip":[0.3752,0.3232]},
   {"foot":[0.31,0.923],"tilt":0.0,"outlet":[0.18,0.6],"axle":[0.956,0.57],"grip":[0.382,0.31]}
  ]},
  reelB8:{path:"rpg/angles/field/reelB8.webp",cols:3,bareThird:true,views:[
   {"foot":[0.2964,0.8172],"tilt":0.0,"outlet":[0.1833,0.4532],"axle":[0.692,0.4688],"grip":[0.3752,0.3284]},
   {"foot":[0.5845,0.851],"tilt":0.0,"outlet":[0.1833,0.4496],"axle":[0.692,0.466],"grip":[0.3752,0.3183]},
   {"foot":[0.316,0.93],"tilt":0.0,"outlet":[0.18,0.602],"axle":[0.955,0.575],"grip":[0.377,0.31]}
  ]},
  reelB9:{path:"rpg/angles/field/reelB9.webp",cols:3,bareThird:true,views:[
   {"foot":[0.2844,0.8294],"tilt":0.0,"outlet":[0.1833,0.4513],"axle":[0.692,0.4671],"grip":[0.3752,0.3246]},
   {"foot":[0.5932,0.8446],"tilt":0.0,"outlet":[0.1833,0.4521],"axle":[0.692,0.468],"grip":[0.3752,0.3242]},
   {"foot":[0.306,0.923],"tilt":0.0,"outlet":[0.18,0.6],"axle":[0.955,0.565],"grip":[0.381,0.31]}
  ]},
  toyS:{path:"rpg/angles/field/toyS.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5789,0.0357],"tilt":0.0,"outlet":[0.1941,0.6722],"axle":[0.746,0.6435]},
   {"foot":[0.5686,0.0517],"tilt":-0.1229,"outlet":[0.2007,0.6722],"axle":[0.7406,0.6435]},
   {"foot":[0.587,0.0455],"tilt":-0.0964,"outlet":[0.2159,0.6722],"axle":[0.7304,0.6435]},
   {"foot":[0.6075,0.0532],"tilt":-0.0968,"outlet":[0.375,0.812],"axle":[0.781,0.735],"neutral":[0.6575,1.1629]}
  ]},
  blackKnightReel:{path:"rpg/angles/field/blackKnightReel.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5698,0.0356],"tilt":-0.0,"outlet":[0.2106,0.6722],"axle":[0.7326,0.6435]},
   {"foot":[0.5542,0.0431],"tilt":-0.0687,"outlet":[0.2027,0.6722],"axle":[0.7411,0.6435]},
   {"foot":[0.5404,0.0489],"tilt":-0.0979,"outlet":[0.2123,0.6722],"axle":[0.7313,0.6435]},
   {"foot":[0.5479,0.0612],"tilt":-0.1052,"outlet":[0.337,0.806],"axle":[0.78,0.718],"neutral":[0.7295,1.1422]}
  ]},
  knightReel:{path:"rpg/angles/field/knightReel.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5532,0.0479],"tilt":-0.0133,"outlet":[0.1449,0.6679],"axle":[0.7879,0.64]},
   {"foot":[0.549,0.0466],"tilt":-0.0864,"outlet":[0.1727,0.6722],"axle":[0.7634,0.6435]},
   {"foot":[0.5509,0.0378],"tilt":-0.0369,"outlet":[0.2126,0.6722],"axle":[0.733,0.6435]},
   {"foot":[0.5598,0.0388],"tilt":-0.0359,"outlet":[0.269,0.903],"axle":[0.853,0.829],"neutral":[0.7602,1.1427]}
  ]},
  reelS9:{path:"rpg/angles/field/reelS9.webp",cols:4,bodyView:3,views:[
   {"foot":[0.5192,0.1989],"outlet":[0.1449,0.5958],"axle":[0.6248,0.63]},
   {"foot":[0.2984,0.2092],"outlet":[0.6632,0.4863],"axle":[0.308,0.6505],"flip":true},
   {"foot":[0.5737,0.0296],"tilt":-0.0,"outlet":[0.2156,0.6722],"axle":[0.7286,0.6435]},
   {"foot":[0.5925,0.0287],"tilt":-0.0,"outlet":[0.325,0.385],"axle":[0.794,0.69],"neutral":[0.6845,1.1639]}
  ]}
 };
 return {image,ready,material,silhouette,lights,poses,reels};
})();
