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
 fishContact:()=>({x:80,y:300}),criticalLineEnd:identity,criticalReel:null,assignedCatch:null,
 BabaArt:{image:src=>({src,naturalWidth:260,naturalHeight:780}),ready:()=>true,material:identity},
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
  assert.equal(sleeves.snow,true);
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

test('spinning and fixed grips share the witch sleeve artwork and keep each hero’s hands',()=>{
 const paints=[];
 const capture=(img,scene,strength,paint)=>{if(paint)paints.push(paint);return img};
 const BabaArt={image:src=>({src}),ready:()=>true,material:capture,prime:capture};
 const art=vm.runInNewContext(read('rpg/grip-art.js')+'\nGripArt',{BabaArt,Path2D:class{}});
 for(const hero of Object.keys(RPG.heroes)){
  const {sleeves}=view.fishingGear({hero,hat:'witchHat',shirt:'witchCloak'},scene);
  assert.ok(!sleeves.snow);
  paints.length=0;
  const sheet=art.prepareSpin(hero,sleeves,scene);
  assert.equal(sheet.src,'rpg/hands/painted/'+(hero==='chopper'?'chopper-hooves':hero)+'.webp');
  art.spinning(hero,{scene,sleeves});
  art.prepareHeld(hero,sleeves,scene);
  assert.equal(paints.length,3);
  assert.ok(paints.every(p=>p===paints[0]));
  art.prepareSpin(hero,GlacierTailor.sleeves[hero],scene);
  assert.notEqual(paints[3],paints[0]);
  const drawn=[],ctx={
   canvas:{width:941,height:1670},save(){},restore(){},fill(){},beginPath(){},rect(){},clip(){},
   clearRect(){},transform(){},translate(){},drawImage(img){drawn.push(img.src)}
  };
  for(const paint of [paints[0],sleeves.support]){
   drawn.length=0;
   paint(ctx,scene,hero==='chopper');
   assert.ok(drawn.length>0);
   assert.ok(drawn.every(src=>src==='rpg/hands/sleeves/witch.webp'));
  }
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
 const {rig,art}=vm.runInNewContext([read('rpg/grip-art.js'),read('rpg/fight-rig.js'),'({rig:FightRig,art:GripArt})'].join('\n'),
  {BabaArt,Path2D:class{},window:{matchMedia:()=>({matches:true})}});
 for(const hero of Object.keys(RPG.heroes)){
  for(const sleeves of [GlacierTailor.sleeves[hero],GlacierTailor.witch.sleeves[hero],GlacierTailor.soulSleeves.guardian[hero],undefined]){
   const bare=!sleeves?.grip&&['nami','robin','sanji','usopp','zoro'].includes(hero);
   paints.length=0;
   rig.paint(ctx,{scene,sleeves,rod:'electricRod',reel:'electricReel',bait:true},hero,[180,150],0);
   const hands=paints.filter(p=>p.src.startsWith('rpg/hands/'));
   assert.ok(hands.length>=2);
   assert.ok(hands.every(p=>p.light===scene&&(bare?typeof p.paint==='function':p.paint===sleeves?.grip)));
   assert.ok(paints.filter(p=>!hands.includes(p)).every(p=>!p.paint));
   assert.ok(rig.illustratedStaff(ctx,hero,390,807,{x:190,y:320},{},scene,false,null,sleeves));
   assert.equal(paints.at(-1).paint,bare?art.staffDye(hero,sleeves):sleeves?.staff);
   if(bare)assert.equal(typeof paints.at(-1).paint,'function');
  }
 }
});

test('unchanged clothes keep both arms bare even with a helmet, set aura or partial equipment',()=>{
 const plain=[
  {},{shirt:'blackHoodie'},{hat:'overlordHelm_20_15_70_10_1_20'},
  {hat:'captainHat',shirt:'captainJacket',boots:'captainBoots'},
  {shirt:'poseidonShirt',pants:'poseidonPants',slots:['forge7_poseidonManica']}
 ];
 for(const hero of Object.keys(RPG.heroes)){
  for(const [rod,reel] of [['rodS0','reelS0'],['electricRod','electricReel'],['staffUpper','staffLower']]){
   const c={hero,rod,reel};
   for(const outfit of plain){
    const player={...c,...outfit};
    assert.equal(GlacierTailor.styleFor(player),null);
    assert.equal(view.fishingGear(player,scene).sleeves,undefined);
   }
   for(const parts of [
    suit,{hat:'witchHat',shirt:'witchCloak'},{shirt:'santaShirt',pants:'santaPants'},
    {hat:'soulHat',shirt:'soulShirt',pants:'soulPants',boots:'soulBoots'},
    {hat:'ignionHat',shirt:'ignionShirt',pants:'ignionPants',boots:'ignionBoots'}
   ]){
    const player={...c,...parts};
    for(const slot of Object.keys(parts)){
     assert.ok(view.fishingGear(player,scene).sleeves);
     const partial={...player,[slot]:null};
     assert.equal(GlacierTailor.styleFor(partial),null);
     assert.equal(view.fishingGear(partial,scene).sleeves,undefined);
    }
   }
  }
 }
});
