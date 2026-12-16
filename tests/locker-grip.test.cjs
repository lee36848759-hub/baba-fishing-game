const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const page=read('index.html'),RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const code=page.slice(page.indexOf(' const cabinGrip={'),page.indexOf(' FightRig.reducedMotion.addEventListener'));
test('cabin puts the rod and spinning reel between the fight palm and fingers and clears the crop on fallback',()=>{
 const calls=[],frame={left:0,top:0,width:600,height:700,bottom:700};
 const portrait={style:{},naturalWidth:206,naturalHeight:487,complete:true,getBoundingClientRect:()=>frame};
 const ctx=new Proxy({drawImage(i){if(i===portrait)calls.push('portrait')}},{get:(o,k)=>o[k]??(()=>{})});
 const tackle={parentElement:portrait,getContext:()=>ctx};
 const hero={hero:'robin',rod:'rodS0',reel:'reelS0'};
 const hand={complete:true},img={naturalWidth:448,complete:true};
 let ready=true;
 const paint=vm.runInNewContext(code+'\npaintTackle',{
  RPG,hero:()=>hero,section:'bag',devicePixelRatio:2,clearTimeout(){},assets:{reelS0:img},
  $:id=>id==='cabinHero'?portrait:id==='cabinTackle'?tackle:{closest:()=>portrait},
  WingArt:{cabin(){}},BabaArt:{image:()=>img,ready:()=>ready},
  GripArt:{prepare:()=>hand,cabinRod(ctx,id,x,y,axis,h,back){calls.push(back?'palm':'fingers');assert.equal(id,'robin');assert.ok(Number.isFinite(axis));}},
  FightRig:{rodFinish:r=>r,royalRodImage(){},royalFieldArt(){},reelGlow(){},prepareAngles:()=>img,
   stageGrip(){calls.push('rod')},cabinReel(){calls.push('reel')}}
 });
 paint();
 assert.deepEqual(calls,['palm','rod','reel','fingers']);
 assert.match(portrait.style.clipPath,/^polygon/);
 calls.length=0;ready=false;paint();
 assert.deepEqual(calls,['rod','reel','portrait']);
 assert.equal(portrait.style.clipPath,'');
});
