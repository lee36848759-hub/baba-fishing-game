'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const page=read('index.html');
function part(start,end){
 const a=page.indexOf(start),b=page.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);
 return page.slice(a,b);
}
const suit={hat:'snowHat',shirt:'snowShirt',pants:'snowPants',boots:'snowBoots'};
const scene='glacierRoad',identity=value=>value;
const view=vm.createContext({
 FightRig:{rodFinish:identity,royalRodImage:identity,reelGlow:identity,equipmentColor:identity},
 BABA:{assets:{},hero:()=>({hero:'nami'})},currentLocation:scene,ctx:{},w:390,h:844,time:0,motion:{},
 fishContact:()=>({x:80,y:300}),criticalLineEnd:identity,
 paintFirstPerson(ctx,w,h,time,motion,gear,angler){view.frame={gear,angler}}
});
const {RPG,GlacierTailor,GlacierCombat}=vm.runInContext([
 read('rpg/model.js'),read('rpg/glacier/combat.js'),read('rpg/glacier/tailor.js'),
 part('let equippedView;','function drawFigure('),part('function drawFight(','function paintFirstPerson('),
 '({RPG,GlacierTailor,GlacierCombat})'
].join('\n'),view);

test('first-person sleeves follow immunity even when the rod, reel and scene do not change',()=>{
 const c={hero:'luffy',rod:'rodS13High',reel:'reelS13High'};
 const gear=()=>view.fishingGear(c,scene);
 assert.equal(gear().sleeves,undefined);
 Object.assign(c,suit);
 for(const slot of Object.keys(suit)){
  const full=gear();
  assert.equal(GlacierCombat.begin(c,scene,RPG.snowCount(c)).immune,true);
  assert.equal(full.sleeves,GlacierTailor.sleeves[c.hero]);
  assert.equal(gear(),full);
  c[slot]=null;
  assert.equal(GlacierCombat.begin(c,scene,RPG.snowCount(c)).immune,false);
  assert.equal(gear().sleeves,undefined);
  c[slot]=suit[slot];
 }
 for(const hero of Object.keys(RPG.heroes)){
  c.hero=hero;
  const {sleeves}=gear();
  assert.equal(sleeves,GlacierTailor.sleeves[hero]);
  assert.equal(typeof sleeves.grip,'function');
  assert.equal(typeof sleeves.staff,'function');
 }
});

test('the fight keeps the casting character’s sleeves after the active character changes',()=>{
 view.castAngler={hero:'chopper',...suit};
 view.drawFight();
 assert.equal(view.frame.angler.hero,'chopper');
 assert.equal(view.frame.gear.sleeves,GlacierTailor.sleeves.chopper);
});

test('witch sleeves replace snow and revert as soon as either piece comes off',()=>{
 for(const hero of Object.keys(RPG.heroes)){
  const c={hero,rod:'electricRod',reel:'electricReel',...suit};
  const gear=()=>view.fishingGear(c,scene);
  const snow=gear();
  c.hat='witchHat';assert.equal(gear().sleeves,undefined);
  c.shirt='witchCloak';
  const witch=gear();
  assert.notEqual(witch,snow);
  assert.equal(witch.sleeves,GlacierTailor.witch.sleeves[hero]);
  assert.equal(gear(),witch);
  assert.equal(GlacierCombat.begin(c,scene,RPG.snowCount(c)).immune,false);
  c.hat=null;assert.equal(gear().sleeves,undefined);
 }
});

test('painted spinning, electric and staff grips share the same violet dye and preserve warm details',()=>{
 const paints=[];
 const capture=(img,scene,strength,paint)=>{if(paint)paints.push(paint);return img};
 const BabaArt={image:src=>({src}),ready:()=>true,material:capture,prime:capture};
 const art=vm.runInNewContext(read('rpg/grip-art.js')+'\nGripArt',{BabaArt,Path2D:class{}});
 for(const hero of Object.keys(RPG.heroes)){
  const sleeves=GlacierTailor.witch.sleeves[hero];
  paints.length=0;
  art.prepareSpin(hero,sleeves,scene);
  art.spinning(hero,{scene,sleeves});
  art.prepareHeld(hero,sleeves,scene);
  assert.equal(paints.length,3);
  assert.ok(paints.every(p=>p===paints[0]));
  art.prepareSpin(hero,GlacierTailor.sleeves[hero],scene);
  assert.notEqual(paints[3],paints[0]);
  const warm=[240,185,80,255],pixels=new Uint8ClampedArray([...warm,194,190,182,255,255,255,255,0]);
  paints[0]({
   canvas:{width:3,height:1670},save(){},restore(){},fill(){},
   getImageData:()=>({data:pixels}),putImageData(){}
  });
  assert.deepEqual([...pixels.slice(0,4)],warm);
  assert.ok(pixels[6]>pixels[4]&&pixels[4]>pixels[5]);
  assert.deepEqual([...pixels.slice(8)],[255,255,255,0]);
 }
});

test('both hands and the staff use the suit layer without dyeing the tackle',()=>{
 const paints=[];
 const BabaArt={reels:{},lights:{glacierRoad:{strength:.23}},ready:()=>true,
  image:src=>({src,naturalWidth:960,naturalHeight:1280}),
  material(img,light,scale,paint){paints.push({src:img.src,light,paint});return img}};
 const ctx=new Proxy({
  canvas:{width:390,height:807},globalAlpha:1,
  getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),
  createLinearGradient:()=>({addColorStop(){}})
 },{get:(obj,key)=>obj[key]??(()=>{})});
 const rig=vm.runInNewContext([read('rpg/grip-art.js'),read('rpg/fight-rig.js'),'FightRig'].join('\n'),
  {BabaArt,Path2D:class{},window:{matchMedia:()=>({matches:true})}});
 for(const hero of Object.keys(RPG.heroes)){
  for(const sleeves of [GlacierTailor.sleeves[hero],GlacierTailor.witch.sleeves[hero],undefined]){
   paints.length=0;
   rig.paint(ctx,{scene,sleeves,rod:'electricRod',reel:'electricReel',bait:true},hero,[180,150],0);
   const hands=paints.filter(p=>p.src.startsWith('rpg/hands/'));
   assert.ok(hands.length>=2);
   assert.ok(hands.every(p=>p.light===scene&&p.paint===sleeves?.grip));
   assert.ok(paints.filter(p=>!hands.includes(p)).every(p=>!p.paint));
   assert.ok(rig.illustratedStaff(ctx,hero,390,807,{x:190,y:320},{},scene,false,null,sleeves));
   assert.equal(paints.at(-1).paint,sleeves?.staff);
  }
 }
});
