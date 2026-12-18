'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file));
const html=read('index.html').toString();
const code=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const logic=[
 read('rpg/angler-art.js'),read('rpg/poseidon/play.js'),read('rpg/sail/foredeck.js'),
 code('const heroHeights=','const contactPatch='),
 code('function castMotion()','function animateCamera('),
 code('const victoryGrips=','function paintAngler('),
 code('function scenery()','let bungmanPeriod='),'BabaArt'
].join('\n');

function scene(){
 const images=new Map(),draws=[],curves=[];
 function image(path){
  path=path.split('?')[0];
  if(!images.has(path)){
   const b=read(path);
   assert.equal(b.toString('ascii',12,16),'VP8X',path);
   images.set(path,{complete:true,naturalWidth:b.readUIntLE(24,3)+1,naturalHeight:b.readUIntLE(27,3)+1});
  }
  return images.get(path);
 }
 const ctx={drawImage:(...args)=>draws.push(args),lineTo:(...args)=>curves.push(args),
  createLinearGradient:()=>({addColorStop(){}}),save(){},restore(){},beginPath(){},moveTo(){},
  stroke(){},closePath(){},fill(){},clip(){},fillRect(){}};
 const s=vm.createContext({ctx,draws,curves,currentLocation:'poseidonSea',w:390,h:844,
  document:{createElement:()=>({}),body:{dataset:{}}},phase:'ready',time:0,calmMotion:{matches:true},
  templeRun:null,templeDeparted:false,fish:null,PoseidonSea:{draw(){}},BABA:{hero:()=>({hero:s.hero}),assets:{}}});
 const art=vm.runInContext(logic,s);
 s.deck=image('rpg/sail/bow.webp');
 art.image=image;art.material=img=>img;
 s.heroes=Object.keys(art.poses);
 for(const hero of s.heroes)s.BABA.assets[hero]=image('rpg/art/'+hero+'.webp');
 return s;
}

test('the loading floor extends across the screen and the fight camera clears the water',()=>{
 const s=scene();
 s.deck.complete=false;
 s.scenery();
 assert.equal(s.draws.length,0);
 assert.ok(s.curves[0][0]<0&&s.curves[2][0]>s.w);
 assert.ok(s.curves.slice(0,3).every(([,y])=>y<s.h*.88));
 assert.equal(s.curves.at(-1)[1],s.h);
 s.deck.complete=true;
 s.phase='fight';s.scenery();
 assert.equal(s.draws.length,1);
 const [img,x,y,dw,dh]=s.draws[0];
 assert.equal(img,s.deck);
 assert.ok(x<0&&x+dw>s.w&&y+dh>=s.h);
 assert.ok(y+dh*389/941>s.h*.84);
});

function deckLoader(){
 let clock=0;
 const requests=[],draws=[];
 class Preview{
  set src(value){
   assert.ok(value.startsWith('data:image/png;base64,'));
   const png=Buffer.from(value.split(',')[1],'base64');
   assert.equal(png.toString('ascii',1,4),'PNG');
   this.naturalWidth=png.readUInt32BE(16);
   this.naturalHeight=png.readUInt32BE(20);
   this.complete=true;
  }
 }
 const art={
  image(url){
   const image={url,complete:true,naturalWidth:0,naturalHeight:0};
   requests.push(image);
   return image;
  },
  ready:img=>img.decoded,
  material:img=>img
 };
 const ship=vm.runInNewContext(read('rpg/sail/foredeck.js')+';SailingShip',{
  Image:Preview,Date:{now:()=>clock},BabaArt:art
 });
 const ctx={drawImage:(...args)=>draws.push(args)};
 function frame(ms,point='blackRoad',fight=false){
  clock=ms;draws.length=0;
  ship.bow(ctx,390,350,point,fight);
  assert.equal(draws.length,fight?1:3);
  return draws[0][0];
 }
 return {requests,frame,draws};
}

test('a failed bow download shows the bundled ship and recovers at sea without a page reload',()=>{
 const {frame,requests,draws}=deckLoader();
 const preview=frame(0);
 assert.equal(preview.naturalWidth,512);
 assert.equal(preview.naturalHeight,288);
 assert.equal(draws[2][3],preview.naturalWidth);
 assert.equal(draws[2][2]+draws[2][4],preview.naturalHeight);
 assert.equal(frame(240,'blackSea',true),preview);
 for(let time=250;time<1000;time+=10)assert.equal(frame(time),preview);
 assert.equal(requests.length,1);
 assert.equal(frame(1000),preview);
 assert.equal(requests.length,2);
 assert.notEqual(requests[0].url,requests[1].url);
 Object.assign(requests[1],{naturalWidth:1672,naturalHeight:941,decoded:true});
 assert.equal(frame(1050),requests[1]);
 assert.deepEqual(draws[2].slice(1,5),[0,330,1672,611]);
 assert.equal(frame(90000,'crystalGate',true),requests[1]);
 assert.equal(requests.length,2);
});

test('slow or stalled decoding keeps one visible ship and limits network retries',()=>{
 const {frame,requests}=deckLoader();
 const preview=frame(0);
 Object.assign(requests[0],{naturalWidth:1672,naturalHeight:941,decoded:false});
 assert.equal(frame(14999),preview);
 assert.equal(requests.length,1);
 for(let time=15000;time<=300000;time+=1000)assert.equal(frame(time),preview);
 assert.equal(requests.length,5);
 assert.equal(new Set(requests.map(r=>r.url)).size,5);
});

test('centered prow and timber floor support all seven anglers through the cast and victory hop',()=>{
 const s=scene();
 assert.equal(s.heroes.length,7);
 // Start of planks sampled at the outer edge of each 100px band from the stem.
 const timber=[577,599,616,637,655,678,696,719,734];
 for(const [w,h] of [[320,1200],[390,844],[768,1024],[1280,720],[844,390],[3440,900]]){
  Object.assign(s,{w,h,phase:'ready'});s.scenery();
  const [img,sx,sy,sw,sh,x,y,dw,dh]=s.draws.pop();
  assert.deepEqual([sx,sy,sw,sh],[0,330,1672,611]);
  assert.equal(img,s.deck);
  assert.ok(dw>=w&&Math.abs(x+dw/2-w/2)<.001&&y+dh>=h);
  assert.ok(Math.abs(y+dh*(389-sy)/sh-h*.677)<.001);
  for(const hero of s.heroes)for(const [phase,castAge=0,resultAge=0] of [
   ['menu'],['ready'],['waiting',.1],['waiting',.3],['waiting',.6],['waiting',.69],
   ['bite',2],['outcome',0,.52],['outcome',0,2]
  ]){
   Object.assign(s,{hero,phase,castAge,resultAge,resultWon:phase==='outcome'});
   const p=s.anglerPose();
   if(phase==='ready')assert.ok(Math.abs(p.ground-h*.91)<.001);
   for(const [u,v] of p.feet){
    const col=((p.x+(u-.5)*p.width-x)/dw-.5)*sw;
    const floor=y+dh*(timber[Math.floor(Math.abs(col)/100)]-sy)/sh;
    const sole=p.ground-p.lift+p.height*(v-p.baseline);
    assert.ok(sole>floor&&sole<h,hero+' '+phase+' '+w+'×'+h);
   }
  }
 }
});

test('all ports have one ship except the four fixed shore platforms',()=>{
 const ship=vm.runInNewContext(read('rpg/sail/foredeck.js')+';SailingShip');
 const ports=['fishing','rocks','deep','windmill','mystery','scylla','egghead','kingdom',
   'lighthouse','sunkenGate','dreamIsland','blackRoad','blackSea','descendantsSea',
   'darkSea','poseidonSea','ghostIsland','crystalGate'];
 const shores=['fishing','rocks','sunkenGate','descendantsSea'];
 for(const port of ports)assert.equal(ship.aboard(port),!shores.includes(port),port);
 assert.equal(ship.aboard('unknown'),false);
 for(const port of ports.filter(p=>ship.aboard(p)&&!['darkSea','poseidonSea','ghostIsland','crystalGate'].includes(p))){
  for(const [w,h] of [[390,844],[900,440]])for(const fight of [false,true]){
   const bg={width:1672,height:941}, draws=[];
   const sea=ship.water({drawImage:(...a)=>draws.push(a)},bg,port,w,h,11,fight);
   const deck=ship.layout(w,h,fight);
   assert.ok(sea.horizon<sea.castY&&sea.castY<deck.tip,port);
   for(const [,x,y,sw,sh] of draws){
    assert.ok(x>=0&&y>=0&&x+sw<=bg.width+.001&&y+sh<=bg.height+.001,port);
   }
  }
 }
});

test('Bungman stands on the player ship at sea and moves together with the moored boat on shore',()=>{
 const draws=[];
 const BabaArt={ready:()=>true,material:a=>a,image:path=>path.endsWith('tender.webp')?{path,naturalWidth:720,naturalHeight:492}:{path,naturalWidth:413,naturalHeight:720}};
 const ship=vm.runInNewContext(read('rpg/sail/foredeck.js')+';SailingShip',{BabaArt});
 const c={save(){},restore(){},translate(){},scale(){},fillRect(){},createRadialGradient:()=>({addColorStop(){}}),
  beginPath(){},moveTo(){},quadraticCurveTo(){},stroke(){},drawImage:(...a)=>draws.push(a)};
 for(const [w,h] of [[390,844],[900,440]]){
  const view={ih:h,fit:1,sy:0};
  ship.guests(c,w,h,'deep',view,1);
  assert.equal(draws.length,1);
  const [host,x,y,dw,dh]=draws.pop();
  assert.ok(host.path.includes('bungman')&&x>w*.5&&x+dw<w);
  assert.ok(Math.abs(y+dh-h*.875)<.001);
  for(const point of ['fishing','rocks','sunkenGate','descendantsSea']){
   for(const time of [0,1,3]){
    ship.guests(c,w,h,point,view,time);
    assert.equal(draws.length,2);
    const [boat,bx,by,bw,bh]=draws.shift();
    const [guests,gx,gy,gw,gh]=draws.shift();
    assert.ok(boat.path.includes('tender')&&guests===host);
    assert.ok(bx>=0&&bx+bw<=w&&by+bh<h);
    assert.ok(Math.abs(gx+gw*.5-(bx+bw*.35))<.001);
    assert.ok(Math.abs(gy+gh-(by+bh*.748))<.001);
   }
  }
 }
});

test('all seven anglers stand above the controls on every deck, with the scholar only on the island',()=>{
 const s=scene(),stage={toggleAttribute(key,on){this[key]=on}};
 const shore={fishing:[1777,885],rocks:[1782,882],sunkenGate:[1536,1024],descendantsSea:[1536,1024]};
 const locations=vm.runInNewContext(['model','fish','dark/species','dark/engine','poseidon/species','poseidon/chain','ghost/species','crystal/species'].map(id=>read('rpg/'+id+'.js')).join('\n')+';Object.keys(waters)');
 assert.equal(locations.length,18);
 const sea={draw:(_ctx,_w,h)=>h*.40};
 let bar=120,space=0;
 s.document.body.style={setProperty(name,value){assert.equal(name,'--cast-actions');space=parseFloat(value)}};
 Object.assign(s.ctx,{translate(){},scale(){},quadraticCurveTo(){},createRadialGradient:s.ctx.createLinearGradient});
 Object.assign(s,{
  $:id=>id==='islandStage'?stage:null,gameActions:{getBoundingClientRect:()=>({height:bar})},resize(){},
  sceneImage(loc){const [width,height]=shore[loc]||[1672,941];return {complete:true,width,height,naturalWidth:width}},
  CrystalGateSea:sea,GhostIslandSea:sea,DarkSea:sea,gateOpen:false,openingStart:0,
  openingGate:()=>false,isKeeperFight:()=>false
 });
 vm.runInContext(code('function syncCastSpace(){','// Font scaling'),s);
 assert.match(html,/body:is\(\[data-phase="ready"\],\[data-phase="waiting"\],\[data-phase="bite"\]\) :is\(#game,#islandStage\)\{[^}]*100dvh - var\(--cast-space\)/);
 assert.match(html,/--cast-space:calc\(var\(--cast-actions,124px\) \+ var\(--cast-bottom\) \+ 6px\)/);
 const css=read('rpg/island/lab.css').toString();
 assert.ok(css.includes('body[data-phase=outcome][data-island] #islandStage[data-landing] #islandScholar'));
 assert.match(css,/\[data-landing\] #islandScholar\{[^}]+pointer-events:none/);
 for(const [w,viewport,controls,bottom] of [[320,568,134,13],[412,758,121.5,13],[390,844,148,34],[844,390,65,20],[1280,720,123,13]]){
  bar=controls;
  for(const currentLocation of locations){
   for(const [phase,castAge] of [['ready',0],['waiting',.4],['waiting',.72],['bite',2],['outcome',0],['menu',0]]){
    const casting=['ready','waiting','bite'].includes(phase);
    Object.assign(s,{w,currentLocation,phase,castAge,resultAge:1,resultWon:!casting});
    s.syncDeckLayout();
    assert.equal(stage.inert,phase==='outcome');
    assert.equal(stage['data-landing'],phase==='outcome'&&currentLocation==='descendantsSea');
    if(casting)assert.equal(space,Math.ceil(bar));
    s.h=casting?viewport-space-bottom-6:phase==='menu'&&w<790&&w<viewport?viewport*.49:viewport;
    s.document.body.dataset.result=casting?'':'yes';
    s.draws.length=0;s.scenery();
    for(const hero of s.heroes){
     s.hero=hero;
     const p=s.anglerPose();
     const label=[currentLocation,hero,w,phase].join('/');
     assert.ok(p.ground-p.lift-p.height*p.baseline>0,label);
     assert.ok(p.ground<s.h,label);
     if(casting)assert.ok(p.ground<viewport-bar-bottom,label);
     if(currentLocation==='descendantsSea'&&phase==='ready')assert.ok(p.x+p.width/2<w*.69,label);
    }
   }
  }
 }
});
