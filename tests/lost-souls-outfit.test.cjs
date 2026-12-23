'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=(file,encoding='utf8')=>fs.readFileSync(path.join(__dirname,'..',file),encoding);
const html=read('index.html'),model=read('rpg/model.js');
function section(start,end){
 const a=html.indexOf(start),b=html.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);
 return html.slice(a,b);
}
// The homeward route is deliberately present in the fixture but excluded from mastery.
const levels=vm.runInNewContext(model.slice(model.indexOf('const healthPointLevels='),model.indexOf('const cursedPoint='))+';pointLevels');
const waters=Object.fromEntries(Object.keys(levels).map(key=>[key,['a','b']]));
const {RPG,createAdminTestProfile,equipAdminTestItem}=vm.runInNewContext([
 model,read('rpg/admin/test-play.js'),'({RPG,createAdminTestProfile,equipAdminTestItem})'
].join('\n'),{waters});
function trial(s,id,stage=0){
 return equipAdminTestItem(RPG,s,{expectedHero:s.active,id,stage});
}

test('Lv.195 is required to equip or restore each of the four bound garments',()=>{
 const s=RPG.fresh();RPG.command(s,'create','robin');
 const c=RPG.current(s);c.xp=RPG.xpForLevel(194);
 assert.deepEqual([...RPG.soulGear],['soulHat','soulShirt','soulPants','soulBoots']);
 for(const id of RPG.soulGear){
  const item=RPG.goods[id];c.bag[id]=1;
  assert.equal(item.level,195);assert.equal(RPG.marketCategory(id),null);
  assert.equal(RPG.soldInShop(item),false);assert.equal(RPG.grantItemKey(id,1),null);
  for(const op of ['equip','sell','papaSell','forge','enhanceLab'])assert.throws(()=>RPG.command(s,op,id));
 }
 c.xp=RPG.xpForLevel(195);
 for(const id of RPG.soulGear)RPG.command(s,'equip',id);
 assert.equal(RPG.soulForm(c),'ivory');
 c.xp=RPG.xpForLevel(194);RPG.normalizeClothing(c);
 for(const id of RPG.soulGear){
  assert.equal(c[RPG.goods[id].type],null);
  assert.equal(c.bag[id],1);
 }
});

test('all seven heroes transform only when all four slots are equipped, including preset changes',()=>{
 for(const hero of Object.keys(RPG.heroes)){
  const s=createAdminTestProfile(RPG,hero),c=RPG.current(s);
  const form=['nami','robin'].includes(hero)?'ivory':'guardian';
  assert.equal(RPG.soulForm(c),null);
  assert.throws(()=>trial(s,'soulSet',1));
  trial(s,'soulSet');trial(s,'soulSet');
  for(const id of RPG.soulGear){
   assert.equal(c.bag[id],1);
   RPG.command(s,'unequip',id);
   assert.equal(RPG.soulForm(c),null,id);
   RPG.command(s,'equip',id);
   assert.equal(RPG.soulForm(c),form,id);
  }
  RPG.command(s,'switchPreset',hero,2);assert.equal(RPG.soulForm(c),null);
  RPG.command(s,'switchPreset',hero,1);assert.equal(RPG.soulForm(c),form);
  assert.equal(s.active,hero);assert.equal(c.hero,hero);
 }
});

test('admin checkpoints stay opt-in and use only the trial profile and the 29 journal points',()=>{
 const s=createAdminTestProfile(RPG,'nami'),c=RPG.current(s);
 assert.ok(RPG.pointLevelLock(c,'lostSouls'));assert.ok(!RPG.isMaster(c));
 for(const id of ['heavenTrial','rosaryTrial','masterTrial']){
  assert.throws(()=>RPG.command(s,'testEquip',id));
  assert.throws(()=>equipAdminTestItem(RPG,s,{id,expectedHero:'zoro'}));
 }
 trial(s,'heavenTrial');
 assert.equal(RPG.pointLevelLock(c,'lostSouls'),'');assert.ok(RPG.canFinishJourney(c));
 assert.equal(c.bag.nasrNecklace,1);assert.ok(!c.soulQuest);
 trial(s,'rosaryTrial');
 assert.equal(c.soulQuest,'pending');assert.ok(RPG.pointLevelLock(c,'homecoming'));
 trial(s,'masterTrial');
 assert.equal(RPG.pointLevelLock(c,'homecoming'),'');assert.ok(RPG.hasPolarSeal(c));
 assert.equal(Object.keys(c.seen).length,(Object.keys(waters).length-1)*2);assert.ok(!c.seen['homecoming/a']);
 assert.deepEqual(Object.keys(createAdminTestProfile(RPG).crew.luffy.seen),[]);
});

test('standby, cast, landing, cabin, crew and first-person sleeves track the same outfit',()=>{
 function image(src){
  const bytes=read(src,null);
  assert.equal(bytes.toString('ascii',12,16),'VP8X',src);
  assert.ok(bytes[20]&16,'transparent WebP '+src);
  return {src,naturalWidth:bytes.readUIntLE(24,3)+1,naturalHeight:bytes.readUIntLE(27,3)+1};
 }
 const idle=()=>{},ctx=vm.createContext({
  RPG,BABA:{hero:()=>ctx.c,assets:{}},w:390,h:844,currentLocation:'rocks',resultWon:true,resultAge:1,
  document:{body:{dataset:{}},createElement:()=>({})},FightRig:{rodFinish:idle,royalRodImage:idle,reelGlow:idle,equipmentColor:idle}
 });
 const {BabaArt,GlacierTailor}=vm.runInContext([
  read('rpg/angler-art.js'),read('rpg/glacier/tailor.js'),read('rpg/souls/outfit.js'),
  section('const heroHeights=','const contactPatch='),'shoreView={deckY:720,anglerHeight:230};',
  section('function castMotion()','function animateCamera('),section('const victoryGrips=','function paintAngler('),
  section('function setHeroImage(','function renderContents('),section('let equippedView;','function drawFigure('),
  '({BabaArt,GlacierTailor})'
 ].join('\n'),ctx);
 BabaArt.image=image;BabaArt.ready=img=>!!img?.naturalWidth;
 for(const hero of ['nami','chopper']){
  const s=createAdminTestProfile(RPG,hero);trial(s,'soulSet');
  ctx.c=RPG.current(s);
  const form=RPG.soulForm(ctx.c);
  for(const [phase,age,key] of [['ready',0,'back'],['waiting',.3,'wind'],['waiting',.52,'cast'],['bite',2,'back'],['outcome',2,'front']]){
   ctx.phase=phase;ctx.castAge=age;
   const p=ctx.anglerPose();
   assert.equal(p.img.src,'rpg/souls/'+form+'-'+key+'.webp');
   assert.ok(p.height>200&&p.hx>0&&p.hx<p.width/2&&p.hy<0&&p.hy>-p.height);
   assert.equal(p.soul.socket.length,4);assert.equal(p.feet.length,2);
  }
  const gear=ctx.gearArt();
  assert.equal(gear.sleeves,GlacierTailor.soulSleeves[form][gear.handHero]);
  for(const key of ['painted','grip','staff'])assert.equal(typeof gear.sleeves[key],'function');
  const img={dataset:{}};
  for(const front of [true,false]){
   ctx.setHeroImage(img,ctx.c,'plain',front);
   assert.equal(img.src,'rpg/souls/'+form+(front?'-front.webp':'-back.webp'));
  }
  RPG.command(s,'unequip','soulBoots');ctx.setHeroImage(img,ctx.c,'plain',false);
  assert.equal(img.src,'plain');assert.equal(ctx.gearArt().sleeves,undefined);
 }
});
