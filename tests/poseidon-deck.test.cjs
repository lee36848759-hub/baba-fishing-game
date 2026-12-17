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
