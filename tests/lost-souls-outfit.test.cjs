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

test('all seven heroes unlock the outfit only with all four garments, including preset changes',()=>{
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

// Read the game's native image sizes, including the single-frame loading posters.
function image(src){
 const bytes=read(src.split('?')[0],null);
 assert.equal(bytes.toString('ascii',12,16),'VP8X',src);
 assert.ok(bytes[20]&16,'transparent WebP '+src);
 return {src,naturalWidth:bytes.readUIntLE(24,3)+1,naturalHeight:bytes.readUIntLE(27,3)+1};
}
async function stage(missing){
 const idle=()=>{},glows=[],paint=[];
 const ctx={save:idle,restore:idle,translate:idle,rotate:idle,drawImage:idle,setTransform:idle,clearRect:idle};
 const v=vm.createContext({
  RPG,BABA:{hero:()=>v.c,assets:{}},w:390,h:844,currentLocation:'lostSouls',resultWon:true,resultAge:1,
  ctx,time:1,calmMotion:{matches:true},drawRod:idle,paintAngler:idle,landedCatch:null,Path2D:class{},
  document:{body:{dataset:{}},createElement:()=>({getContext:()=>ctx})},
  FightRig:{rodFinish:idle,royalRodImage:idle,reelGlow:idle,equipmentColor:idle},
  Image:class{
   width=280;height=146;naturalWidth=280;naturalHeight=146;complete=true;
   set src(url){
    this.url=url;
    if(url.startsWith('rpg/souls/')||url.startsWith('rpg/glacier/items/')||url.includes('/santa')){
     const original=image(url.split('?')[0]);
     this.width=this.naturalWidth=original.naturalWidth;
     this.height=this.naturalHeight=original.naturalHeight;
    }
    queueMicrotask(()=>this.onload?.());
   }
   get src(){return this.url}
   async decode(){if(missing&&this.url.endsWith('/'+missing+'.webp'))throw Error('Missing '+missing)}
  },
  PlatinumAura:{draw(...args){glows.push(args)}}
 });
 const libs=vm.runInContext([
  read('rpg/angler-art.js'),read('rpg/glacier/tailor.js'),read('rpg/souls/outfit.js'),read('rpg/glacier/outfit.js'),read('rpg/wings/art.js'),read('rpg/grip-art.js'),
  section('const heroHeights=','const contactPatch='),'shoreView={deckY:720,anglerHeight:230};',
  section('function castMotion()','function animateCamera('),section('const victoryGrips=','function paintAngler('),
  section('let equippedView;','function drawStage('),
  '({BabaArt,GlacierTailor,SoulOutfit,SnowOutfit,SantaOutfit,WingArt,GripArt,heroHeights})'
 ].join('\n'),v);
 await libs.SoulOutfit.ready();
 libs.BabaArt.image=image;
 libs.BabaArt.ready=img=>!!img?.naturalWidth&&img.src!==v.loading;
 libs.BabaArt.material=(img,scene,strength,dye)=>{
  if(img.src?.startsWith('rpg/')&&!img.src.startsWith('rpg/wings/'))paint.push({img,dye,strength});
  return img;
 };
 return {...libs,v,paint,glows};
}

test('four garments preserve each original hero, casting cell, grip, scale, stance and wing socket',async()=>{
 const {v,paint,glows,SoulOutfit,WingArt,heroHeights}=await stage();
 const portraits=new Set();
 for(const hero of Object.keys(RPG.heroes)){
  const s=createAdminTestProfile(RPG,hero);trial(s,'soulSet');
  const c=RPG.current(s),partial={...c,boots:null};
  const primary='rpg/art/'+hero+'.webp',strip='rpg/cast-seaward/'+hero+'.webp';
  v.BABA.assets[hero]=image(primary);
  for(const [phase,age,source,frame] of [
   ['ready',0,primary,0],['waiting',.05,strip,0],['waiting',.3,strip,1],['waiting',.52,strip,2],
   ['waiting',.8,strip,3],['bite',2,strip,3],['outcome',2,'rpg/front/'+hero+'.webp',0],
   ['waiting',.3,'rpg/cast-seaward/'+hero+'-ready.webp',0]
  ]){
   v.phase=phase;v.castAge=age;v.loading=source.endsWith('-ready.webp')?strip:null;
   v.c=partial;
   const plain=v.anglerPose(),plainWing=WingArt.position(partial,plain,500);
   paint.length=glows.length=0;
   v.drawFigure(plain);
   assert.equal(paint[0].dye,undefined);assert.equal(glows.length,0);
   const naturalLight=paint[0].strength;
   v.c=c;
   const p=v.anglerPose(),wing=WingArt.position(c,p,500);
   assert.equal(p.img.src,source);assert.equal(p.frame,frame);
   assert.deepEqual(p,plain,hero+' '+phase+' '+age);
   assert.equal(p.img,plain.img);assert.deepEqual(wing,plainWing);
   if(phase==='ready'){
    assert.equal(p.bodyHeight,230*heroHeights[hero]*.94);
    const feet=SoulOutfit.heelContacts(p);
    assert.equal(feet.length,hero==='sanji'?1:2,hero+' planted feet');
    for(const [x,y] of feet)assert.ok(x>0&&x<1&&y>.98&&y<=1,hero+' contact inside stance');
    if(feet.length===2)assert.ok(feet[0][0]<.5&&feet[1][0]>.5,hero+' heel spacing');
   }else if(p.front&&RPG.soulForm(c)==='guardian'){
    const [left,right]=SoulOutfit.heelContacts(p);
    assert.ok(left[0]<.4&&right[0]>.6&&left[1]>.99&&right[1]>.99,hero+' front boots on deck');
   }else assert.equal(SoulOutfit.heelContacts(p),p.feet);
   paint.length=0;
   v.drawFigure({...p,wing});
   assert.equal(paint.length,1);assert.equal(paint[0].img,plain.img);
   assert.equal(paint[0].strength,naturalLight);
   assert.equal(typeof paint[0].dye,'function');
   assert.equal(paint[0].dye,SoulOutfit.dyeFor(p));
   // GlacierTailor caches the front and back images by their paint callback.
   if(p.front||p.original){
    assert.equal(portraits.has(paint[0].dye),false,source);
    portraits.add(paint[0].dye);
   }
   assert.equal(glows.length,2);assert.equal(glows[0][4],plainWing.height);assert.equal(glows[1][8],plain.img);
  }
 }
});

test('the original and clothed poses keep separate shadows when changing equipment',async()=>{
 const {v,BabaArt}=await stage();
 const src={...image('rpg/art/nami.webp'),complete:true};
 const dressed={width:src.naturalWidth,height:src.naturalHeight};
 const draws=[];
 v.ctx.drawImage=body=>draws.push(body);
 v.ctx.fillRect=(x,y,w,h)=>assert.deepEqual([x,y,w,h],[0,0,dressed.width,dressed.height]);
 const plain=BabaArt.silhouette(src),gown=BabaArt.silhouette(src,dressed);
 assert.notEqual(plain,gown);
 assert.equal(BabaArt.silhouette(src,dressed),gown);
 assert.equal(BabaArt.silhouette(src),plain);
 assert.deepEqual(draws,[src,dressed]);
});

test('the landing shadow follows the new leg gap and switches back when the boots come off',async()=>{
 const {v,BabaArt,SoulOutfit}=await stage();
 v.clipPier=()=>{};v.contactPatch={};
 const cast=vm.runInContext(section('function castShadow(','// Normalized sea-surface')+'\ncastShadow',v);
 const s=createAdminTestProfile(RPG,'zoro');trial(s,'soulSet');
 v.c=RPG.current(s);v.phase='outcome';v.castAge=0;
 const p=v.anglerPose(),armor={},shadows=[];
 assert.ok(p.front);
 BabaArt.material=(img,scene,strength,dye)=>{
  assert.equal(img,p.img);assert.equal(dye,SoulOutfit.dyeFor(p));return armor;
 };
 BabaArt.silhouette=(source,body)=>{assert.equal(source,p.img);shadows.push(body)};
 cast(p);
 RPG.command(s,'unequip','soulBoots');
 cast(p);
 assert.deepEqual(shadows,[armor,p.img]);
});

test('first-person sleeves layer each form over the hero’s own hands, and the cabin keeps each wing attachment',async()=>{
 const {v,GlacierTailor,WingArt,GripArt,glows,paint}=await stage();
 const hands=vm.runInContext('(gear,angler,motion)=>{'+
  section('  const phaseAngle=motion.crank','  const portrait=w<h;')+'return [hero,aura===PlatinumAura]}',v);
 for(const hero of Object.keys(RPG.heroes)){
  const s=createAdminTestProfile(RPG,hero);trial(s,'soulSet');
  const c=v.c=RPG.current(s),gear=v.gearArt();
  assert.equal(gear.sleeves,GlacierTailor.soulSleeves[RPG.soulForm(c)][hero]);
  assert.deepEqual([...hands(gear,c,{})],[hero,true]);
  const sheet='rpg/hands/painted/'+(hero==='chopper'?'chopper-hooves':hero)+'.webp';
  const sleeve='rpg/hands/sleeves/'+RPG.soulForm(c)+'.webp'+(RPG.soulForm(c)==='guardian'?'?v=ivory-guard-1':'');
  const keys=['painted','grip','staff','support'];
  const ivory=RPG.soulForm(c)==='ivory',longSleeve=hero==='sanji';
  const plain=GripArt.spinning(hero,{...gear,sleeves:undefined});
  const bare=paint.at(-1).dye;
  assert.equal(plain.art.src,sheet);
  if(ivory||longSleeve){
   v.loading=sleeve;
   for(const key of keys)assert.equal(gear.sleeves[key],undefined);
   assert.equal(GripArt.spinning(hero,gear).art.src,sheet);
   assert.equal(paint.at(-1).dye,bare);
   v.loading=null;
   for(const key of keys)assert.equal(typeof gear.sleeves[key],'function');
   const pair=GripArt.spinning(hero,gear),dress=paint.at(-1).dye;
   assert.equal(pair.art.src,sheet);
   assert.notEqual(dress,bare);
   assert.equal(gear.sleeves.leftOnly,ivory);
   const idle=()=>{},clips=[],clears=[],draws=[];
   dress({
    canvas:{width:pair.art.naturalWidth,height:pair.art.naturalHeight},
    save:idle,restore:idle,fill:idle,beginPath:idle,clip:idle,transform:idle,fillRect:idle,
    createLinearGradient:()=>({addColorStop:idle}),
    rect(x,y,w){clips.push([x,x+w])},
    clearRect(x,y,w){assert.ok(y>250,'preserve the fingers');clears.push([x,x+w])},
    drawImage(img){
     assert.equal(img.src,ivory&&clips.length===2?'rpg/hands/painted/nami.webp':sleeve);
     draws.push(clips.length);
    }
   });
   assert.deepEqual(clips,[[0,470],[470,pair.art.naturalWidth]]);
   assert.deepEqual(clears,clips);
   assert.deepEqual([...new Set(draws)],[1,2]);
  }else{
   // The guardian leaves forearms bare in both portraits and fighting.
   assert.equal(gear.sleeves.prepare,undefined);
   assert.equal(gear.sleeves.support,undefined);
   if(hero==='zoro'||hero==='usopp'){
    v.loading='rpg/hands/painted/'+(hero==='zoro'?'luffy':'usopp')+'.webp';
    assert.equal(GripArt.spinning(hero,gear),null,'stay on the cel until both arms are ready');
    v.loading=null;
   }
   assert.equal(GripArt.spinning(hero,gear).art.src,sheet);
   assert.equal(paint.at(-1).dye,bare);
  }
  const cabin=()=>WingArt.cabin({getContext:()=>v.ctx},c,{...image('rpg/front/'+hero+'.webp'),complete:true},
   {left:50,right:200,bottom:350,width:150,height:300},{left:0,top:0,width:500,height:400,bottom:400},
   {left:300,top:0},1,()=>{});
  glows.length=0;cabin();
  assert.equal(glows.length,1);assert.equal(glows[0][6],true);
  RPG.command(s,'unequip','soulBoots');
  glows.length=0;cabin();
  assert.equal(glows.length,0);assert.equal(v.gearArt().sleeves,undefined);
  assert.deepEqual([...hands(v.gearArt(),c,{})],[hero,false]);
 }
});

test('bare forearms retain the original grip, with the base bracelet on the left only',async()=>{
 const {GripArt,paint}=await stage();
 for(const [hero,donor,sides] of [
  ['nami','nami',[470]],['robin','nami',[0,470]],['usopp','usopp',[0]],
  ['zoro','luffy',[0,470]],['sanji','luffy',[0,470]]
 ]){
  const gear={scene:'fishing'};
  const original=GripArt.spinning(hero,gear),repaint=paint.at(-1).dye;
  assert.equal(original.art.src,'rpg/hands/painted/'+hero+'.webp');
  GripArt.spinning(hero,gear);
  assert.equal(paint.at(-1).dye,repaint);
  const clips=[],sources=[],idle=()=>{};
  repaint({
   canvas:{width:941,height:1670},
   save:idle,restore:idle,fill:idle,beginPath:idle,clip:idle,scale:idle,fillRect:idle,
   createLinearGradient:()=>({addColorStop:idle}),
   rect(x,y){assert.ok(y>250);clips.push(x)},
   clearRect(x,y){assert.ok(y>250);assert.equal(x,clips.at(-1))},
   drawImage(img,x,y){assert.ok(y>300);sources.push(img.src)}
  });
  assert.deepEqual(clips,sides);
  assert.deepEqual(sources,sides.map(()=>'rpg/hands/painted/'+donor+'.webp'));
 }
});

test('crew and locker dress the original portrait and ignore stale renders after removing a piece',async()=>{
 const pending=[];
 const set=vm.runInNewContext(section('function setHeroImage(','function renderContents(')+'\nsetHeroImage',{
  RPG,GlacierTailor:{styleFor:vm.runInNewContext(read('rpg/glacier/tailor.js')+'\nGlacierTailor.styleFor',{RPG}),portrait:(hero,src,face,style)=>new Promise(resolve=>pending.push({hero,src,face,style,resolve}))}
 });
 for(const hero of Object.keys(RPG.heroes)){
  const s=createAdminTestProfile(RPG,hero);trial(s,'soulSet');
  const c=RPG.current(s),img={dataset:{}};
  for(const front of [true,false]){
   const src='rpg/'+(front?'front':'art')+'/'+hero+'.webp';
   set(img,c,src,front);
   const job=pending.shift();
   assert.equal(job.hero,hero);assert.equal(job.src,src);
   assert.equal(job.face,front);assert.equal(job.style,'souls');
   job.resolve('painted-'+src);await Promise.resolve();
   assert.equal(img.src,'painted-'+src);
  }
  const front='rpg/front/'+hero+'.webp';
  set(img,c,front,true);
  RPG.command(s,'unequip','soulHat');set(img,c,front,true);
  pending.shift().resolve('obsolete');await Promise.resolve();
  assert.equal(img.src,front);
 }
});

test('each cabin and crew portrait paints the requested source at its native size',async()=>{
 const wardrobe=vm.runInNewContext(read('rpg/glacier/tailor.js')+'\nGlacierTailor',{
  Image:class{
   set src(path){const {naturalWidth,naturalHeight}=image(path);Object.assign(this,{naturalWidth,naturalHeight,path});this.onload()}
  },
  document:{createElement:()=>({
   getContext(){return {canvas:this,drawImage:img=>{this.source=img.path}}},
   toDataURL(){return [this.source,this.width,this.height,this.garment]}
  })},
  SoulOutfit:{ready:async()=>true,dyeFor:({hero,front})=>ctx=>{ctx.canvas.garment=hero+(front?'/front':'/back')}}
 });
 for(const hero of Object.keys(RPG.heroes))for(const front of [true,false]){
  const src='rpg/'+(front?'front':'art')+'/'+hero+'.webp';
  const {naturalWidth,naturalHeight}=image(src);
  const result=await wardrobe.portrait(hero,src,front,'souls');
  assert.deepEqual(result,[src,naturalWidth,naturalHeight,hero+(front?'/front':'/back')]);
 }
});

test('paint only the selected garments, preserve each pose and fall back atomically if a layer is missing',async()=>{
 const idle=()=>{},gradient=()=>({addColorStop:idle});
 function createElement(){
  const surface={getContext:()=>({
   save:idle,restore:idle,clip:idle,clearRect:idle,
   drawImage(img){surface.source=img.original;surface.src=img.src},
   putImageData(){surface.sandals=true}
  })};
  return surface;
 }
 const load=async missing=>{
  const lib=vm.runInNewContext([read('rpg/glacier/tailor.js'),read('rpg/souls/outfit.js'),'SoulOutfit'].join('\n'),{
   document:{createElement},
   Path2D:class{constructor(path){assert.match(path,/^M.+/)}},
   Image:class{
    set src(src){this.asset=image(src);Object.assign(this,{naturalWidth:this.asset.naturalWidth,naturalHeight:this.asset.naturalHeight})}
    get src(){return this.asset.src.split('?')[0]}
    async decode(){
     if(this.src.endsWith('/'+missing+'.webp'))throw Error('Unavailable');
     if(guardAssets.has(this.src))assert.equal(this.asset.src,this.src+'?v=ivory-guard-1');
    }
   }
  });
  await lib.ready();
  return lib;
 };
 const wardrobe={
  ivory:{front:['ivory-front'],rear:['ivoryRear','ivory-back']},
  guardian:{front:['cape','armor','shoulder','greave','shoe'],rear:['cape','shoulder','greaveRear','bronzeRear','shoe']}
 };
 const src=name=>'rpg/souls/'+name+'.webp';
 const guardAssets=new Set([...wardrobe.guardian.front,...wardrobe.guardian.rear,'bracer'].map(src));
 const frontArmor=new Set(['greave','shoe','armor'].map(src));
 // Mean knee heights for landing, standby, then the four 360-unit casting
 // poses. The lightweight poster and the strip share the first pose.
 const kneeLines={
  luffy:[355.5,319.5,244,247,241.5,242],zoro:[349,363,282.5,282,276,279],
  sanji:[359,314.5,247.5,243.5,243.5,245],usopp:[345,352.5,270.5,270,268,265.5],
  chopper:[251,237.5,295,290.5,284,286]
 };
 const outfit=await load(),missing=new Map();
 for(const form of Object.values(wardrobe)){
  for(const name of new Set([...form.front,...form.rear]))missing.set(name,await load(name));
 }
 missing.set('bracer',await load('bracer'));
 for(const hero of Object.keys(RPG.heroes)){
  const ivory=['nami','robin'].includes(hero);
  for(const [dir,tail,n] of [['front','',1],['art','',1],['cast-seaward','-ready',1],['cast-seaward','',4]]){
   const {naturalWidth:width,naturalHeight:height}=image('rpg/'+dir+'/'+hero+tail+'.webp');
   const pose={hero,front:dir==='front',original:dir!=='cast-seaward',inStrip:n===4};
   const required=[...wardrobe[ivory?'ivory':'guardian'][pose.front?'front':'rear']];
   if(hero==='sanji')required.push('bracer');
   const stack=[],garments=Array.from({length:n},()=>new Set());
   const capeEnds=[],shins=Array.from({length:n},()=>[]),toes=Array(n).fill(0);
   const frontKnee=!ivory&&pose.front?kneeLines[hero][0]:null;
   function assertCapeBehind(part){
    assert.equal(capeEnds[frame],Math.round(frontKnee),hero+' paint the entire front cape behind '+part);
   }
   const fitted=Array.from({length:n},()=>({body:false,top:false,skirt:false,exposed:0,shoes:0}));
   let cut=false,clears=0,dyes=0,parts=0,frame=-1,originX=0;
   const ctx={
    canvas:{width,height,original:true},globalCompositeOperation:'source-over',
    save(){if(!stack.length)frame++;stack.push([cut,this.globalCompositeOperation,originX])},
    restore(){[cut,this.globalCompositeOperation,originX]=stack.pop()},
    translate(x,y){
     if(stack.length>1)originX+=x;
     // The leg lining and thigh panel both pivot at the individual knee.
     if(frontKnee!==null&&Math.abs(y-frontKnee)<=.5)assertCapeBehind('the legs');
    },
    clearRect(x,y,w,h){
     if(!stack.length){assert.deepEqual([x,y,w,h],[0,0,width,height]);clears++}
     else assert.ok(cut||y>400,'only clean up isolated trim or sandal cutouts');
    },
    getImageData:()=>({data:Uint8ClampedArray.of(82,60,54,227,0,0,0,0)}),
    putImageData({data}){dyes++;assert.equal(data[3],227);assert.equal(data[7],0)},
    clip(path){if(path)cut=true},
    drawImage(img,x,sy,sw,sh,dx,dy,dw,dh){
     const fit=fitted[frame],mode=this.globalCompositeOperation;
     assert.equal(clears,1,hero+' remove the old costume before painting');
     if(img.source){
      assert.ok(cut,'original art drawn without a cutout');parts++;
      assert.equal(x,frame*width/n,'restore the active pose');
      if(!fit.top)fit.body=true;
      if(!ivory||mode==='copy')fit.exposed++;
      return;
     }
     if(img.sandals){fit.shoes+=2;return}
     garments[frame].add(img.src);
     if(!ivory){
      assert.equal(mode,'source-over','do not clip the new armor to the old clothes');
      if(img.src===src('cape')){
       if(capeEnds[frame]!==undefined)assert.equal(dy,capeEnds[frame],'unbroken cape panel');
       capeEnds[frame]=dy+dh;
      }
      if(pose.front&&frontArmor.has(img.src))assertCapeBehind(img.src);
      if(img.src===src(pose.front?'greave':'greaveRear'))shins[frame].push(originX);
      if(img.src===src(pose.front?'shoe':'bronzeRear'))fit.shoes++;
      if(!pose.front&&img.src===src('shoe'))toes[frame]++;
     }else if(img.src===src('ivoryRear')){
      assert.equal(mode,'source-atop');assert.ok(fit.body,'keep original torso');fit.top=true;
     }else if(img.src===src('ivory-back')){
      assert.ok(fit.top,'fit the top first');
      if(mode==='source-over')fit.skirt=true;
      if(mode==='destination-over')fit.shoes++;
     }
    },
    beginPath:idle,arc:idle,ellipse:idle,moveTo:idle,lineTo:idle,closePath:idle,fill:idle,stroke:idle,
    quadraticCurveTo:idle,rotate:idle,scale:idle,rect:idle,transform:idle,fillRect:idle,
    createLinearGradient:gradient,createRadialGradient:gradient
   };
   for(const name of required){
    const partial=missing.get(name);
    partial.dyeFor(pose)(ctx);
    assert.deepEqual([clears,dyes,parts,frame],[0,0,0,-1],'retain original when missing '+name);
    if(dir==='art'||pose.front){
     const fallback={...pose,feet:[]};
     assert.equal(partial.heelContacts(fallback),fallback.feet,'retain original shadow when missing '+name);
    }
   }
   let suit=outfit;
   if(!ivory&&pose.front)suit=missing.get('greaveRear'); // The landing is independent of rear-only layers.
   else if(!ivory&&hero!=='sanji')suit=missing.get('bracer');
   suit.dyeFor(pose)(ctx);
   assert.deepEqual([clears,dyes],[1,0],hero+' '+dir+' replace clothing instead of dyeing it');
   assert.equal(stack.length,0);assert.ok(parts>=2*n);
   for(const [i,seen] of garments.entries()){
    const label=hero+' '+dir+tail+' frame '+i,fit=fitted[i];
    const expected=new Set(required.map(src));
    assert.equal(fit.shoes,2,label+' both feet');
    if(!ivory&&!pose.front){
     // A side-facing foot shows the toe in addition to the rear boot.
     const turned=pose.original||(i===1&&hero!=='chopper')||(i===2&&['luffy','zoro'].includes(hero));
     assert.equal(toes[i],turned?1:0,label+' visible turned toe');
     if(!turned)expected.delete(src('shoe'));
    }
    if(ivory&&!pose.front)assert.deepEqual(fit,{body:true,top:true,skirt:true,exposed:2,shoes:2},label);
    if(!ivory){
     const knee=kneeLines[hero][pose.front?0:pose.original?1:i+2];
     const scale=pose.original?1:height/360;
     assert.equal(capeEnds[i],Math.round(knee*scale)/scale,label+' knee-length cape');
     assert.ok(fit.exposed>=2,label+' head and hands');
     assert.equal(shins[i].length,2,label+' both shin guards');
     assert.notEqual(shins[i][0],shins[i][1],label+' independent leg positions');
     if(pose.front)assert.ok(Math.min(...shins[i])<width/2&&Math.max(...shins[i])>width/2,label+' left and right leg');
    }
    assert.deepEqual(seen,expected,label+' garment layers');
   }
  }
 }
});

test('snow gear changes the complete silhouette but never the stance, rod grip, wing sockets or original cell',async()=>{
 const {v,paint,SnowOutfit,BabaArt,WingArt,GlacierTailor}=await stage();
 assert.ok(html.includes('rpg/glacier/outfit.js?'));
 assert.equal(await SnowOutfit.ready(),true);
 v.clipPier=()=>{};v.contactPatch={};
 const cast=vm.runInContext(section('function castShadow(','// Normalized sea-surface')+'\ncastShadow',v);
 GlacierTailor.aurora=()=>{};
 const shadows=[];
 BabaArt.silhouette=(src,body)=>{shadows.push(body)};
 const material=BabaArt.material;
 BabaArt.material=(img,scene,strength,dye)=>{material(img,scene,strength,dye);return dye||img};
 const gear={hat:'snowHat',shirt:'snowShirt',pants:'snowPants',boots:'snowBoots'};
 const poses=new Set();
 for(const hero of Object.keys(RPG.heroes)){
  const c=RPG.current(createAdminTestProfile(RPG,hero));
  Object.assign(c,gear);
  const strip='rpg/cast-seaward/'+hero+'.webp';
  v.BABA.assets[hero]=image('rpg/art/'+hero+'.webp');
  assert.equal(GlacierTailor.fightSleeves(c),GlacierTailor.sleeves[hero]);
  for(const slot of Object.keys(gear)){
   assert.equal(RPG.snowCount({...c,[slot]:null}),3);
   assert.notEqual(GlacierTailor.fightSleeves({...c,[slot]:null}),GlacierTailor.sleeves[hero]);
  }
  for(const [phase,t,poster] of [['outcome',2],['ready',0],['waiting',.03],['waiting',.3],
    ['waiting',.52],['waiting',.9],['waiting',.03,true]]){
   v.phase=phase;v.castAge=t;v.loading=poster?strip:null;
   v.c={...c,boots:null};
   const base=v.anglerPose(),wing=WingArt.position(v.c,base,500);
   v.c=c;
   const p=v.anglerPose();
   assert.deepEqual(p,base,hero+' '+phase+' '+t);assert.deepEqual(WingArt.position(c,p,500),wing);
   const dye=SnowOutfit.dyeFor(p);
   assert.equal(typeof dye,'function');assert.equal(poses.has(dye),p.inStrip&&p.frame>0);poses.add(dye);
   paint.length=0;
   cast(p);v.drawFigure({...p,wing});
   assert.equal(shadows.pop(),dye);assert.equal(paint.length,2);
   assert.ok(paint.every(call=>call.dye===dye&&call.img===p.img&&call.strength===.44));
   for(const [x,y] of SnowOutfit.heelContacts(p))assert.ok(x>0&&x<1&&y>.9&&y<=1);
   for(const slot of Object.keys(gear)){
    v.c={...c,[slot]:null};paint.length=0;
    cast(p);v.drawFigure({...p,wing});
    assert.equal(shadows.pop(),base.img);
    assert.equal(paint.length,1);assert.equal(paint[0].dye,undefined);
   }
  }
 }
 assert.equal(poses.size,28); // Front, back, four-cell strip and poster per hero.
});

test('an unavailable snow layer never clears the original figure or changes the contact points',async()=>{
 for(const layer of ['snowHat','snowShirt','snowPants','snowBoots','parka']){
  const {SnowOutfit}=await stage(layer);
  assert.equal(await SnowOutfit.ready(),false);
  for(const hero of Object.keys(RPG.heroes)){
   const p={hero,front:true,feet:[[.3,1],[.7,1]]};
   assert.equal(SnowOutfit.dyeFor(p),undefined);
   assert.equal(SnowOutfit.heelContacts(p),p.feet);
  }
 }
});

test('Santa needs only shirt and pants for the red aurora, casting body, shadows, portraits and sleeves',async()=>{
 const {v,paint,GlacierTailor:T,SantaOutfit:S,BabaArt}=await stage();
 assert.equal(await S.ready(),true);
 const shadow=vm.runInContext(section('function castShadow(','// Normalized sea-surface')+'\ncastShadow',v);
 v.clipPier=()=>{};v.contactPatch={};
 const auras=[],shadows=[];
 T.aurora=(ctx,p,t,reduced,witch,santa,front)=>auras.push([witch,santa,front]);
 BabaArt.silhouette=(img,body)=>{shadows.push(body)};
 const material=BabaArt.material;
 BabaArt.material=(img,scene,strength,dye)=>{material(img,scene,strength,dye);return dye||img};
 for(const hero of Object.keys(RPG.heroes)){
  v.c={hero,shirt:'santaShirt',pants:'santaPants',slots:[]};
  v.BABA.assets[hero]=image('rpg/art/'+hero+'.webp');
  assert.equal(RPG.snowCount(v.c),0);
  const sleeves=T.fightSleeves(v.c);
  assert.equal(typeof sleeves?.staff,'function');
  assert.notEqual(sleeves,T.sleeves[hero]);
  assert.equal(image('rpg/hands/sleeves/santa.webp').naturalHeight,502);
  for(const [phase,time] of [['ready',0],['waiting',.03],['waiting',.3],['waiting',.52],['waiting',.9],['outcome',1]]){
   v.phase=phase;v.castAge=time;
   const p=v.anglerPose(),dye=S.dyeFor(p);
   assert.equal(typeof dye,'function');
   assert.equal(p.front,phase==='outcome');
   assert.ok(S.heelContacts(p).length);
   paint.length=0;shadow(p);v.drawFigure(p);
   assert.equal(shadows.pop(),dye);assert.equal(paint.at(-1).dye,dye);
   assert.deepEqual(auras.splice(0),[[false,true,false],[false,true,true]]);
   for(const slot of ['shirt','pants']){
    const id=v.c[slot];v.c[slot]=null;
    assert.equal(T.fightSleeves(v.c),undefined);
    shadow(p);v.drawFigure(p);
    assert.equal(shadows.pop(),p.img);assert.equal(paint.at(-1).dye,undefined);
    assert.equal(auras.length,0);
    v.c[slot]=id;
   }
  }
 }
});
