const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const RPG = vm.runInNewContext(read('rpg/model.js') + '\nRPG');
const rig = read('rpg/fight-rig.js');
const html = read('index.html');
const gearArt = html.slice(html.indexOf('let equippedView;'), html.indexOf('function drawFigure('));
const drawFight = html.slice(html.indexOf('function criticalLineEnd('), html.indexOf('function powerCooldown('));

function render(rod, ms=0, reduced=false, loaded=true, options={}) {
  const strokes=[], halos=[], order=[], stack=[], blank=[];
  let points=[],center,radius,artStarted=false;
  const ctx = new Proxy({
    globalAlpha:1,
    save() { stack.push([this.strokeStyle,this.globalAlpha]); },
    restore() { [this.strokeStyle,this.globalAlpha]=stack.pop(); },
    createRadialGradient() { return {addColorStop(){}}; },
    // The last local translation and scale locate each light in rod space.
    translate(x,y) { center=[x,y]; },
    scale(x,y) { radius=Math.min(x,y); },
    drawImage() {
      if(!artStarted)order.push('art');
      if(order.at(-1)==='palm')order.push('grip');
      artStarted=true;
    },
    fillRect() { halos.push({center,radius,alpha:this.globalAlpha,artStarted}); },
    beginPath() { points=[]; },
    moveTo(x,y) { points.push([x,y]); },
    lineTo(x,y) { points.push([x,y]); },
    quadraticCurveTo(a,b,x,y) { points.push([x,y]); },
    stroke() { strokes.push({points,color:this.strokeStyle,width:this.lineWidth}); },
  }, {get:(target,key)=>target[key]??(()=>{})});
  const scene = vm.createContext({
    ctx,RPG,w:360,h:745,time:1,phase:'fight',currentLocation:'lighthouse',
    performance:{now:()=>ms},window:{matchMedia:()=>({matches:reduced})},
    BabaArt:{lights:{lighthouse:{ambient:'#7388a2',strength:.49}},reels:{},image:()=>({naturalWidth:loaded?1500:0,width:1500,height:100}),material:x=>x},
    GripArt:{rod(ctx,hero,at,angle,width,mirror,scene,back){order.push(back?'palm':'hand');},knob(){}},
    BABA:{hero:()=>({hero:'robin',rod,reel:'reelS1'}),assets:{}},
    motion:{crank:1,bend:.9,aim:0,reach:0,lift:0,roll:0,run:0,load:.8,spool:0},
    fishContact:()=>({x:160,y:350}),criticalReel:null,splashes:[],holdingDrag:false,metalStroke(){},
  });
  const rigApi=vm.runInContext([rig,gearArt,drawFight,'FightRig'].join('\n'),scene);
  const gear=scene.gearArt();
  if(options.disableGlow)gear.sGradeRod=false;
  if(options.stage){
    rigApi.royalStage(ctx,gear.rodImage,100,250,275,60,33,9,12,300,1,gear.sGradeRod);
  }else{
    // Measure coverage against the joints used for the artwork itself.
    const flex=rigApi.royalFlex;
    rigApi.royalFlex=(ctx,art,nodes,...rest)=>{
      for(const {x,y} of nodes)blank.push([x,y]);
      flex(ctx,art,nodes,...rest);
    };
    scene.drawFight();
  }
  assert.equal(stack.length,0);
  return {strokes,halos,order,blank};
}

test('S-grade rods light the entire bent blank through the rear cap underneath the gripping hand',()=>{
  for(const item of ['royalrodv2_2159_51_91_45_9','royalrod_2200_55_100_30_6','fusionRod_2399_70_147_58_57']){
    for(const rod of [item,'lab_'+item]){
      const dim=render(rod),bright=render(rod,1300);
      const plain=render(rod,0,false,true,{disableGlow:true});
      assert.deepEqual(bright.order,['art','palm','grip','hand'],rod);
      assert.deepEqual(bright.blank[0],[206,172],rod);
      assert.equal(bright.blank.length,29,rod);
      assert.ok(plain.strokes.some(s=>s.color==='rgba(233,245,235,.82)'),rod);
      assert.ok(plain.strokes.some(s=>s.color==='rgba(249,250,218,.79)'),rod);
      assert.ok(bright.halos.length>0 && bright.halos.every((a,i)=>a.alpha>dim.halos[i].alpha));
      assert.ok(bright.halos[0].radius>dim.halos[0].radius);
      for(const frame of [dim,bright]){
        const {halos,blank}=frame;
        assert.deepEqual(frame.strokes,plain.strokes,rod);
        assert.ok(halos.every(h=>!h.artStarted && h.radius>=30),rod);
        assert.ok(halos[0].center[0]>410 && halos[0].center[1]>420,rod);
        assert.deepEqual(halos.at(-1).center,blank.at(-1));
        for(const [x,y] of blank){
          assert.ok(halos.some(h=>Math.hypot(x-h.center[0],y-h.center[1])<h.radius*.25),rod);
        }
        for(let i=1;i<halos.length;i++){
          const [x,y]=halos[i-1].center,[u,v]=halos[i].center;
          assert.ok(Math.hypot(x-u,y-v)<halos[i].radius*.5,rod);
        }
      }
    }
  }
});

test('grade gating, reduced motion and the loading fallback use the same fight renderer',()=>{
  for (const kind of ['royalrod','fusionRod']){
    for(const roll of [.1,.5,.7]){
      const frame=render(RPG.rollEpic(kind,()=>roll));
      assert.deepEqual(frame.order,['art','palm','grip','hand']);
      assert.deepEqual(frame.halos,[]);
    }
    const rod=RPG.rollEpic(kind,()=>.99);
    assert.deepEqual(render(rod,0,true),render(rod,1300,true));
    const fallback=render(rod,0,false,false);
    assert.ok(fallback.halos[0].center[0]>450);
    assert.deepEqual(fallback.strokes,render(rod,0,false,false,{disableGlow:true}).strokes);
  }
});

test('the shared cabin and casting renderer adds only diffuse light, preserving the guide line',()=>{
  for(const kind of ['royalrod','fusionRod']){
    const rod=RPG.rollEpic(kind,()=>.99);
    const plain=render(rod,0,false,true,{stage:true,disableGlow:true});
    const lit=render(rod,1300,false,true,{stage:true});
    assert.deepEqual(plain.halos,[]);
    assert.ok(lit.halos.length>0 && lit.halos.every(h=>!h.artStarted));
    assert.deepEqual(lit.strokes,plain.strokes);
    assert.ok(lit.strokes.some(s=>s.color==='rgba(225,236,229,.68)'));
  }
});

test('reel light stays behind the palm, grip and fingers in both fight projections',()=>{
  for(const atlas of [true,false])for(const mode of ['forge','epic','rainbow',null]){
    const events=[],stack=[],body={naturalWidth:960,naturalHeight:240},seat={naturalWidth:800,naturalHeight:900};
    const view={foot:[.5,.04],outlet:[.2,.67],axle:[.7,.65]};
    const ctx=new Proxy({
      globalAlpha:1,shadowBlur:0,
      save(){stack.push([this.globalAlpha,this.shadowBlur]);},
      restore(){[this.globalAlpha,this.shadowBlur]=stack.pop();},
      createRadialGradient(){return {addColorStop(){}};},
      fillRect(){events.push('halo');},
      drawImage(img){events.push(img===seat?'seat':this.shadowBlur?'rim':'reel');}
    },{get:(obj,key)=>obj[key]??(()=>{})});
    const hands=[];
    const rigApi=vm.runInNewContext(rig+'\nFightRig',{
      window:{matchMedia:()=>({matches:true})},
      BabaArt:{reels:atlas?{knightReel:{path:'knight',cols:4,views:[view,view,view]}}:{},
        image:path=>path==='knight'?body:seat,material:img=>img},
      GripArt:{rod(ctx,hero,at,axis,width,mirror,scene,back){
        events.push(back?'palm':'fingers');hands.push([...at,axis,width,mirror]);
      },knob(){}}
    });
    rigApi.paint(ctx,{hero:'robin',rod:'rodS1',reel:'knightReel',img:body,scene:'blackRoad',reelGlow:mode},'robin',[182,147],.75);
    const lights=mode==='forge'?Array(7).fill('halo'):mode==='epic'?['halo','rim']:mode==='rainbow'?['rim']:[];
    assert.deepEqual(events,[...lights,'palm','seat','reel','fingers'],String(mode)+' atlas='+atlas);
    assert.deepEqual(hands[0],hands[1]);
    assert.equal(stack.length,0);
  }
});
