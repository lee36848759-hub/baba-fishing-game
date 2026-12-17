const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function part(from,to){
  const start=html.indexOf(from),end=html.indexOf(to,start);
  assert.ok(start>=0 && end>start);
  return html.slice(start,end);
}
const code=[
  fs.readFileSync(path.join(__dirname,'../rpg/sail/foredeck.js'),'utf8'),
  part('const sunkenGateFootY=', 'const contactPatch='),
  part('const keeperLamp=', 'let bungmanPeriod='),
  part('function captureCameraCut()', 'function drawCameraCut()'),
  part(" if(currentLocation==='lighthouse'&&assignedCatch.boss&&lighthouseSurgeEnd===null&&dist<=30)",' const gateBoss=')
    .replace(/^/,'function trigger(){')+'\nreturn lastSurge;}'
].join('\n');
function rig(w=390,h=844){
  const bg={width:1672,height:941,complete:true,naturalWidth:1672};
  const state={};
  const ctx={
    save(){},restore(){},stroke(){},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},
    fillRect(){state.dark=this.fillStyle;},translate(x,y){state.lamp=[x,y];},
    rotate(angle){state.angle=angle;},drawImage(image){if(image==='fan')state.strength=this.globalAlpha;}
  };
  const g=vm.createContext({
    ctx,w,h,time:0,calmMotion:{matches:false},phase:'fight',assignedCatch:{boss:true},
    currentLocation:'lighthouse',lighthouseSurgeEnd:null,fightAge:10,dist:31,notice(){},
    canvas:{width:w,height:h},cameraDissolve:{phase:'fight',left:0,duration:.22},
    sceneImage:()=>bg,BabaArt:{image:()=>bg,ready:()=>true,material:img=>img}
  });
  vm.runInContext(code+"\nkeeperOptics={fan:'fan',glow:'glow'};keeperNights.set(sceneImage(),sceneImage());",g);
  function frame(age){
    for(const k in state)delete state[k];
    g.fightAge=age;
    g.trigger();g.scenery();g.drawKeeperLight();
    return {...state};
  }
  return {g,frame};
}
test('30 m triggers one three-second blackout, then the beam stays on until the fight ends',()=>{
  const {g,frame}=rig();
  assert.deepEqual(frame(9),{});
  g.dist=30;
  assert.ok(frame(10).dark);
  assert.equal(g.lighthouseSurgeEnd,13);
  g.dist=62;
  assert.equal(frame(12.99).lamp,undefined);
  const rising=frame(13.2).strength;
  assert.ok(rising>0 && rising<1);
  const lit=frame(14);
  assert.equal(lit.strength,1);
  g.dist=4;g.time=220;
  assert.equal(frame(90).strength,1);
  g.phase='outcome';g.captureCameraCut();
  assert.equal(g.cameraDissolve.left,0);
  assert.deepEqual(frame(91),{});
  g.phase='fight';g.lighthouseSurgeEnd=null;g.dist=85;
  assert.deepEqual(frame(0),{});
});
test('portrait, tablet and wide phones keep the beam on the lantern and pointed at the camera',()=>{
  for(const [w,h] of [[360,800],[390,844],[820,1100],[1440,810],[851,393],[1280,480]]){
    const {g,frame}=rig(w,h);
    g.lighthouseSurgeEnd=8;
    const {lamp:[x,y],angle}=frame(10);
    assert.ok(x>w*.5 && x<w && y>0 && y<h*.2);
    assert.ok(Math.abs(angle-Math.atan2(h*.5-y,w*.5-x))<1e-6);
    g.calmMotion.matches=true;
    const calm=frame(10);
    assert.equal(calm.angle,angle);
    assert.ok(calm.strength>0 && calm.strength<1);
  }
});
test('the effect never runs for ordinary catches or bosses at other locations',()=>{
  for(const [spot,boss] of [['lighthouse',false],['kingdom',true],['blackRoad',true]]){
    const {g,frame}=rig();
    g.currentLocation=spot;g.assignedCatch.boss=boss;g.dist=21;
    assert.deepEqual(frame(14),{});
    assert.equal(g.lighthouseSurgeEnd,null);
    g.lighthouseSurgeEnd=5;
    assert.deepEqual(frame(16),{});
  }
});
