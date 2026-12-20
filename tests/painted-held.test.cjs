'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const file=src=>path.join(__dirname,'..',src);
const painted=name=>'rpg/hands/painted/'+name+'.webp';
const shaft='rpg/rig/staff-shaft.webp',motor='rpg/angles/electric-reel-hd.webp';

// Retain nested canvas draws so an outfit cached for the previous hero cannot
// pass by merely requesting the correct source file for the next hero.
function canvas(){
 const layer={draws:[],moves:[],scales:[]},gradient=()=>({addColorStop(){}});
 const ctx=new Proxy({
  canvas:layer,createLinearGradient:gradient,createRadialGradient:gradient,
  scale(x,y){layer.scales.push([x,y])},
  translate(x,y){layer.moves.push([x,y])},rotate(a){layer.moves.push([a])},
  drawImage(art,...args){
   assert.ok(args.every(Number.isFinite));
   if(args.length===8){
    const [x,y,w,h]=args;
    assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=art.width&&y+h<=art.height,art.src);
   }
   layer.draws.push({art,args});
  }
 },{get:(o,k)=>o[k]??(()=>{})});
 layer.getContext=()=>ctx;
 return layer;
}
function sources(layer){
 return layer.draws.flatMap(draw=>draw.art.draws?sources(draw.art):[draw]);
}
function harness(){
 const cache=new Map(),pending=new Set(),calls=[];
 function image(url){
  const src=url.split('?')[0];
  if(!cache.has(src)){
   const img={src};
   if(src.startsWith('rpg/hands/painted/')||src===motor||src===shaft||src==='rpg/rig/staff-views.webp'){
    const data=fs.readFileSync(file(src));
    assert.equal(data.toString('ascii',8,16),'WEBPVP8X',src);
    img.naturalWidth=img.width=data.readUIntLE(24,3)+1;
    img.naturalHeight=img.height=data.readUIntLE(27,3)+1;
   }
   cache.set(src,img);
  }
  return cache.get(src);
 }
 const env=vm.createContext({
  window:{matchMedia:()=>({matches:true})},Path2D:class {},document:{createElement:canvas},
  BabaArt:{image,ready:img=>!pending.has(img.src),material:img=>img,reels:{}}
 });
 for(const src of ['rpg/glacier/tailor.js','rpg/grip-art.js','rpg/fight-rig.js']){
  vm.runInContext(fs.readFileSync(file(src),'utf8'),env,{filename:src});
 }
 const {GripArt,FightRig,GlacierTailor}=vm.runInContext('({GripArt,FightRig,GlacierTailor})',env);
 // Record the old registration points while the support illustration is pending.
 GripArt.palm=(ctx,id,at,axis,size,view,back)=>{if(!back)calls.push(['palm',...at])};
 GripArt.hoof=(ctx,kind,at)=>calls.push(['palm',...at]);
 GripArt.knob=(ctx,id,at)=>calls.push(['knob',...at]);
 for(const [method,part] of [['motorSupport','palm'],['motorKnob','knob']]){
  const paint=GripArt[method];
  GripArt[method]=function(ctx,pair,at,...args){
   calls.push([part,...at]);
   return paint(ctx,pair,at,...args);
  };
 }
 return {FightRig,GlacierTailor,pending,calls};
}

test('electric grips and the staff retain their poses in each hero’s normal and snow outfit',()=>{
 const {FightRig,GlacierTailor,pending,calls}=harness();
 const scene='glacierRoad';
 for(const hero of ['luffy','zoro','nami','sanji','usopp','robin','chopper']){
  const support=painted(({usopp:'support-tan',chopper:'support-hooves'})[hero]||'support');
  for(const snow of [false,true]){
   const normal=hero==='chopper'?'chopper-hooves':hero;
   const outfit=painted(snow?({usopp:'snow-usopp',chopper:'snow-hooves'})[hero]||'snow':normal);
   const sleeves=snow?GlacierTailor.sleeves[hero]:undefined;
   const gear={rod:'electricRod',reel:'electricReel',artKey:'electricReel',bait:true,scene,sleeves};
   const label=hero+' '+(snow?'snow':'normal');
   function checkArt(layer,staff){
    const parts=sources(layer),draws=src=>parts.filter(d=>d.art.src===src);
    assert.ok(draws(staff?shaft:motor).length,label+' missing equipment');
    assert.ok(draws(outfit).length>=2,label+' missing matching sleeves');
    assert.ok(draws(support).length,label+' missing support hand');
    const {art,args}=draws(support)[0];
    assert.equal(args[0]<art.width/2,!staff,label+' wrong support pose');
   }
   function electric(phase){
    calls.length=0;
    const layer=canvas();
    FightRig.paint(layer.getContext(),gear,hero,[150,130],phase,.35);
    assert.deepEqual(calls.map(c=>c[0]),['palm','knob'],label);
    return {layer,contacts:calls.slice()};
   }
   function staff(lift){
    const layer=canvas(),contact={x:154,y:337};
    let shock;
    assert.ok(FightRig.illustratedStaff(layer.getContext(),hero,360,800,contact,
     {lift,roll:.03,load:.7},scene,false,(wire,rod)=>{shock=[wire,rod]},sleeves));
    assert.equal(layer.draws.length,1);
    assert.ok(shock);
    // Ignore transparent forearm margins, compare the nominal staff frame.
    const {art,args}=layer.draws[0];
    let [x,y,w,h]=args;
    if(art.width===1536&&art.height===1344){
     x+=w*288/art.width;w*=960/art.width;h*=1280/art.height;
    }
    const bounds=[x,y,w,h].map(v=>Math.round(v*1e9)/1e9);
    return {layer,placement:[layer.moves,bounds,shock]};
   }
   FightRig.prepareGear(gear,hero);
   FightRig.prepareGear({rod:'staffUpper',reel:'staffLower',sleeves},hero);
   pending.add(support);
   const old=electric(0),fallback=staff(.1);
   assert.ok(!sources(old.layer).some(d=>d.art.src.includes('/painted/')),label+' mixed hands');
   assert.ok(!sources(fallback.layer).some(d=>d.art.src===shaft),label+' premature staff');
   pending.delete(support);
   let fixed;
   for(const phase of [0,Math.PI]){
    const frame=electric(phase);
    assert.deepEqual(frame.contacts,old.contacts,label+' electric grip moved');
    fixed??=frame.layer.moves;
    assert.deepEqual(frame.layer.moves,fixed,label+' electric handle turned');
    checkArt(frame.layer,false);
   }
   const first=staff(.1),tilted=staff(-.2);
   assert.deepEqual(first.placement,fallback.placement,label+' staff or shock moved after decode');
   // The 3:4 staff plate pivots on its butt just below the bottom of the screen.
   const [[px,py],[rotation]]=first.layer.moves;
   const [x,y,width,height]=first.placement[1];
   assert.ok(Math.abs(px+x-(360-width)/2)<1e-6&&Math.abs(py+y+height*.984-800)<1e-6,label);
   assert.ok(Math.abs(width/height-.75)<1e-6&&Math.abs(x/width+.76)<1e-6,label);
   assert.ok(rotation>0&&tilted.layer.moves[1][0]<0,label+' staff stopped tilting');
   assert.equal(first.layer.draws[0].art,tilted.layer.draws[0].art,label+' rebuilt staff while tilting');
   checkArt(first.layer,true);
  }
 }
});

test('staff shaft matches the spinning blank and keeps the gem proportions in all field views',()=>{
 const {FightRig}=harness();
 for(const [w,h] of [[360,640],[390,844],[820,390],[768,1024]]){
  const frame=canvas();
  FightRig.illustratedStaff(frame.getContext(),'luffy',w,h,{x:160,y:300},{},'fishing');
  const {art,args}=frame.draws[0];
  const shaftScale=art.scales[1][1];
  const width=52*shaftScale*args[2]/art.width;
  const standard=11*1.16*Math.min(h*.00122,w*.00217);
  assert.ok(Math.abs(width-standard)<1e-6);
 }
 for(const view of [0,1,2]){
  for(const thickness of [1.6,2.2,3]){
   const frame=canvas();
   FightRig.staff(frame.getContext(),null,180,440,-1.3,340,view,'fishing',false,null,null,thickness);
   const [body,...gems]=frame.draws.map(d=>d.args);
   assert.equal(gems.length,2);
   assert.equal(body[0],view*body[2]);
   assert.ok(Math.abs(body[6]*40/body[2]-thickness)<1e-7);
   for(const [, ,sw,sh,x,,dw,dh] of gems){
    assert.ok(Math.abs(sw/sh-dw/dh)<1e-7);
    assert.equal(x+dw/2,0);
   }
  }
 }
});
