'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const file=p=>path.join(__dirname,'..',p);
const read=p=>fs.readFileSync(file(p),'utf8');
const outfits={luffy:'luffy',zoro:'zoro',nami:'nami',sanji:'sanji',robin:'robin',usopp:'usopp',chopper:'chopper-hooves'};
const sheet=style=>'rpg/hands/painted/'+style+'.webp';

function game(){
 const images=new Map(),pending=new Set();
 function image(url){
  const src=url.split('?')[0];
  if(!images.has(src)){
   const img={src};
   if(src.startsWith('rpg/hands/painted/')||src.startsWith('rpg/hands/sleeves/')){
    // Read the transparent WebP canvas size without a native image decoder.
    const bytes=fs.readFileSync(file(src));
    assert.equal(bytes.toString('ascii',8,16),'WEBPVP8X',src);
    img.width=img.naturalWidth=1+bytes.readUIntLE(24,3);
    img.height=img.naturalHeight=1+bytes.readUIntLE(27,3);
   }
   images.set(src,img);
  }
  return images.get(src);
 }
 const ctx=vm.createContext({
  window:{matchMedia:()=>({matches:true})},Path2D:class {},BABA:{assets:{}},
  BabaArt:{image,reels:{},ready:img=>!pending.has(img.src),lights:{fishing:{ambient:'#ffffff',strength:.2}},
   material:(img,scene,strength,paint)=>({...img,scene,paint})}
 });
 for(const src of ['rpg/model.js','rpg/admin/test-play.js','rpg/glacier/tailor.js','rpg/grip-art.js','rpg/fight-rig.js']){
  vm.runInContext(read(src),ctx,{filename:src});
 }
 const page=read('index.html');
 const gearCode=page.slice(page.indexOf('let equippedView;'),page.indexOf('function drawFigure('));
 const api=vm.runInContext(gearCode+'\n({RPG,createAdminTestProfile,equipAdminTestItem,fishingGear,FightRig})',ctx);
 return {...api,pending,images};
}

// Capture the actual drawImage transforms and the metal spindle in screen space.
// Each point closes over its own matrix so later restores cannot move it.
function render(rig,gear,hero,phase=0,wrist=.35){
 const stack=[],arms=[],cels=[],metal=[];
 let m=[1,0,0,1,0,0];
 const point=([a,b,c,d,e,f],x,y)=>[e+a*x+c*y,f+b*x+d*y];
 function transform(a,b,c,d,e,f){
  const [A,B,C,D]=m;
  m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,...point(m,e,f)];
 }
 const gradient=()=>({addColorStop(){}});
 const ctx=new Proxy({
  save(){stack.push(m)},restore(){assert.ok(stack.length);m=stack.pop()},
  translate(x,y){transform(1,0,0,1,x,y)},scale(x,y){transform(x,0,0,y,0,0)},
  rotate(t){const c=Math.cos(t),s=Math.sin(t);transform(c,s,-s,c,0,0)},
  transform,getTransform(){const [a,b,c,d,e,f]=m;return {a,b,c,d,e,f}},
  createLinearGradient:gradient,createRadialGradient:gradient,
  fillRect(x,y,w,h){metal.push(point(m,x+w/2,y+h/2))},
  drawImage(img,sx,sy,sw,sh,dx,dy,dw,dh){
   if(img.src?.includes('/cel/'))cels.push(sx);
   if(!img.src?.includes('/painted/'))return;
   const frame=m;
   assert.ok(sx>=0&&sy>=0&&sx+sw<=img.width&&sy+sh<=img.height);
   arms.push({img,sx,scale:Math.hypot(m[0],m[1])*dw/sw,
    at:(x,y)=>point(frame,dx+(x-sx)*dw/sw,dy+(y-sy)*dh/sh)});
  }
 },{get:(target,key)=>target[key]??(()=>{})});
 ctx.rotate(wrist);ctx.translate(-rig.seat[0],-rig.seat[1]);
 rig.paint(ctx,gear,hero,[180,150],phase,wrist);
 assert.equal(stack.length,0);
 return {arms,cels,pin:metal.at(-1)};
}
function checkPair(result,src,scene){
 const {arms,cels}=result;
 assert.equal(arms.length,2,src);
 assert.deepEqual(cels,[]);
 assert.equal(arms[0].img,arms[1].img,'both hands use the same lit sheet');
 assert.equal(arms[0].img.src,src);
 assert.equal(arms[0].img.scene,scene);
 assert.ok(arms[0].sx>0&&arms[1].sx===0);
}

test('equipping all four snow pieces and removing one switches both arms for every hero',()=>{
 const {RPG,createAdminTestProfile,equipAdminTestItem,fishingGear,FightRig}=game();
 for(const [hero,normal] of Object.entries(outfits)){
  const profile=createAdminTestProfile(RPG,hero),player=RPG.current(profile);
  const check=style=>{
   const gear=fishingGear(player,'glacierRoad');
   FightRig.prepareGear(gear,hero);
   checkPair(render(FightRig,gear,hero),sheet(style),gear.scene);
  };
  check(normal);
  equipAdminTestItem(RPG,profile,{id:'snowSet',expectedHero:hero});
  check(({chopper:'snow-hooves',usopp:'snow-usopp'})[hero]||'snow');
  player.hat=null;
  assert.equal(RPG.snowCount(player),3);
  check(normal);
 }
});

test('pending decodes keep both legacy grips until the selected pair is ready',()=>{
 const {FightRig,pending,images,fishingGear}=game();
 for(const [hero,style,snow] of [['luffy','luffy',false],['luffy','snow',true],['chopper','snow-hooves',true]]){
  const player={hero,rod:'rodS0',reel:'reelS0'};
  if(snow)Object.assign(player,{hat:'snowHat',shirt:'snowShirt',pants:'snowPants',boots:'snowBoots'});
  const gear=fishingGear(player,'kuwaIsland');
  assert.equal(!!gear.sleeves?.snow,snow);
  const src=sheet(style);
  pending.add(src);
  FightRig.prepareGear(gear,hero);
  assert.ok(images.has(src),'preload '+src);
  const {arms,cels}=render(FightRig,gear,hero);
  assert.equal(arms.length,0);
  assert.ok(cels.includes(0)&&cels.some(x=>x>0),'both fallback hands are drawn');
  pending.delete(src);
  checkPair(render(FightRig,gear,hero),src,gear.scene);
 }
});

test('witch and Ignion sets keep the same painted hands without fetching costume sleeves',()=>{
 const {FightRig,images,fishingGear}=game();
 for(const hero of Object.keys(outfits)){
  const c={hero,rod:'rodS0',reel:'reelS0'};
  const renderHands=parts=>{
   const gear=fishingGear({...c,...parts},'fishing');
   FightRig.prepareGear(gear,hero);
   assert.equal(gear.sleeves,undefined);
   const frame=render(FightRig,gear,hero);
   checkPair(frame,sheet(outfits[hero]),'fishing');
   return frame.arms.map(arm=>arm.img.paint);
  };
  const plain=renderHands({});
  assert.deepEqual(renderHands({hat:'witchHat',shirt:'witchCloak'}),plain);
  assert.deepEqual(renderHands({hat:'ignionHat',shirt:'ignionShirt',pants:'ignionPants',boots:'ignionBoots'}),plain);
 }
 assert.ok(![...images.keys()].some(src=>src.includes('/sleeves/')));
});

test('a late sleeve texture updates the held gear without loading snow or replacing bare hands',()=>{
 const {FightRig,pending,images,fishingGear}=game();
 const angel={hat:'soulHat',shirt:'soulShirt',pants:'soulPants',boots:'soulBoots'};
 for(const [hero,name,equipment] of [
  ['nami','ivory',angel],['sanji','guardian',angel],
  ['sanji','santa',{shirt:'santaShirt',pants:'santaPants'}]
 ]){
  const src='rpg/hands/sleeves/'+name+'.webp',scene='fishing';
  const player={hero,rod:'rodS0',reel:'reelS0'};
  function painter(gear){
   const result=render(FightRig,gear,hero);
   checkPair(result,sheet(outfits[hero]),scene);
   return result.arms[0].img.paint;
  }
  const bare=painter(fishingGear(player,scene));
  pending.add(src);
  const gear=fishingGear(Object.assign(player,equipment),scene);
  FightRig.prepareGear(gear,hero);
  assert.ok(images.has(src),src);
  assert.ok(!gear.sleeves.snow);
  for(const key of ['grip','painted','support','staff'])assert.equal(gear.sleeves[key],undefined);
  assert.equal(painter(gear),bare);
  pending.delete(src);
  for(const key of ['grip','painted','support','staff'])assert.equal(typeof gear.sleeves[key],'function');
  const dressed=painter(gear);
  assert.notEqual(dressed,bare);
  assert.equal(painter(gear),dressed);
  player.shirt=null;
  assert.equal(painter(fishingGear(player,scene)),bare);
 }
 assert.ok(![...images.keys()].some(src=>src.includes('/snow')));
});

test('the painted crank socket follows the moving spindle while the cork stays on the seat',()=>{
 const {FightRig}=game();
 const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
 for(const [hero,reel] of [['luffy','reelS0'],['chopper','crystalReel'],['nami','fusionReel']]){
  const gear={artKey:reel,reel,scene:'kuwaIsland'};
  const points=[],sizes=[];
  for(let i=0;i<=32;i++){
   const phase=i*Math.PI/16,wrist=.35+.15*Math.sin(phase);
   const {arms:[right,left],pin}=render(FightRig,gear,hero,phase,wrist);
   // Landmarks on the artwork, in source pixels. The last metal band
   // is the cap at the tip of the shaft entering the left-hand knob.
   const cork=right.at(hero==='chopper'?608:598,156),socket=left.at(385,112);
   assert.ok(distance(cork,[0,0])<2,'rod slipped inside the right hand');
   assert.ok(distance(socket,pin)<2,hero+' lost crank contact at '+phase);
   points.push(socket);sizes.push(left.scale);
  }
  assert.ok(distance(points[0],points[16])>30,'the crank must travel');
  assert.ok(distance(points[0],points[32])<1e-6,'a full revolution closes');
  assert.ok(Math.max(...sizes)>Math.min(...sizes)*1.02,'the hand changes size with depth');
 }
});
