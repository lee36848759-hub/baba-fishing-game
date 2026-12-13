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
const drawFight = html.slice(html.indexOf('function drawFight('), html.indexOf('function powerCooldown('));

function render(rod, ms=0, reduced=false, loaded=true) {
  const strokes=[], halos=[], order=[], stack=[];
  let points=[];
  const ctx = new Proxy({
    globalAlpha:1,
    save() { stack.push([this.strokeStyle,this.globalAlpha]); },
    restore() { [this.strokeStyle,this.globalAlpha]=stack.pop(); },
    createRadialGradient() { return {addColorStop(){}}; },
    fillRect() { halos.push(this.globalAlpha); },
    beginPath() { points=[]; },
    moveTo(x,y) { points.push([x,y]); },
    lineTo(x,y) { points.push([x,y]); },
    quadraticCurveTo(a,b,x,y) { points.push([x,y]); },
    stroke() {
      if(this.strokeStyle==='#ecfaff'){
        order.push('glow');
        strokes.push({points,alpha:this.globalAlpha});
      }
    },
  }, {get:(target,key)=>target[key]??(()=>{})});
  const scene = vm.createContext({
    ctx,RPG,w:360,h:745,time:1,phase:'fight',currentLocation:'lighthouse',
    performance:{now:()=>ms},window:{matchMedia:()=>({matches:reduced})},
    BabaArt:{lights:{lighthouse:{ambient:'#7388a2',strength:.49}},reels:{},image:()=>({naturalWidth:loaded?1500:0,width:1500,height:100}),material:x=>x},
    GripArt:{rod(){order.push('hand');},knob(){}},
    BABA:{hero:()=>({hero:'robin',rod,reel:'reelS1'}),assets:{}},
    motion:{crank:1,bend:.9,aim:0,reach:0,lift:0,roll:0,run:0,load:.8,spool:0},
    fishContact:()=>({x:160,y:350}),splashes:[],holdingDrag:false,metalStroke(){},
  });
  vm.runInContext([rig,gearArt,drawFight,'drawFight()'].join('\n'),scene);
  assert.equal(stack.length,0);
  return {strokes,halos,order};
}

test('S-grade rods light the entire bent blank through the rear cap underneath the gripping hand',()=>{
  for(const item of ['royalrodv2_2159_51_91_45_9','royalrod_2200_55_100_30_6','fusionRod_2399_70_147_58_57']){
    for(const rod of [item,'lab_'+item]){
      const dim=render(rod),bright=render(rod,1300);
      assert.deepEqual(bright.order,['glow','hand'],rod);
      const {points,alpha}=bright.strokes[0];
      assert.deepEqual(points[28],[206,172],rod);
      assert.ok(points[0][0]<206 && points.at(-1)[0]>410 && points.at(-1)[1]>420,rod);
      assert.ok(dim.strokes[0].alpha>0 && alpha>dim.strokes[0].alpha);
      assert.ok(bright.halos.length>0 && bright.halos.every((a,i)=>a>dim.halos[i]));
    }
  }
});

test('grade gating, reduced motion and the loading fallback use the same fight renderer',()=>{
  for (const kind of ['royalrod','fusionRod']){
    for(const roll of [.1,.5,.7]){
      const frame=render(RPG.rollEpic(kind,()=>roll));
      assert.deepEqual(frame.order,['hand']);
      assert.deepEqual(frame.halos,[]);
    }
    const rod=RPG.rollEpic(kind,()=>.99);
    assert.deepEqual(render(rod,0,true),render(rod,1300,true));
    assert.ok(render(rod,0,false,false).strokes[0].points.at(-1)[0]>450);
  }
});
