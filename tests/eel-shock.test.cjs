const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../rpg/boss-skills.js'),'utf8');
const math = Object.create(Math);
math.random = () => assert.fail('visuals must not consume combat rolls');
const fx = vm.runInNewContext(source+'\nEelShock', { Math:math });

test('each new rush has one roll below .30, even across stops, pauses and resumed movement',()=>{
 const rolls=[.30,.299999,0];
 const effect=fx.create(()=>rolls.shift()??assert.fail('extra roll'));
 for(const rush of [null,0,0,null,0]){
  assert.equal(effect.advance(4,rush),0);
  assert.equal(effect.age,null);
 }
 assert.equal(rolls.length,2);
 assert.equal(effect.advance(8,1),0);
 assert.equal(effect.age,0);
 assert.equal(effect.advance(9,null),.2/3);
 assert.equal(effect.advance(10,1),.2/3);
 assert.equal(effect.advance(11,1),.2/3);
 assert.equal(effect.age,null);
 assert.equal(effect.advance(11.1,1),0);
 effect.advance(12,2);
 assert.equal(effect.age,0);
 assert.equal(rolls.length,0);
});

test('fractional frames, long frames and different refresh rates deliver exactly 20% per discharge',()=>{
 for(const step of [1/120,1/60,1/30,.05,.63,3.6]){
  const shock=fx.create(()=>0);
  let loss=shock.advance(4,0);
  for(let age=step;age<3;age+=step){
   loss+=shock.advance(4+age,0);
   assert.ok(Math.abs(loss-.2*age/3)<1e-10);
  }
  loss+=shock.advance(7.65,null);
  assert.ok(Math.abs(loss-.2)<1e-10);
  assert.equal(shock.age,null);
  assert.equal(shock.advance(8,null),0);
 }
});

test('two distinct successful rushes after a late stun each finish their own damage',()=>{
 const effect=fx.create(()=>0);
 effect.advance(10,0);
 let total=effect.advance(11,1);
 assert.equal(effect.age,0);
 total+=effect.advance(13,1);
 assert.equal(effect.age,2);
 total+=effect.advance(15,null);
 assert.equal(effect.age,null);
 assert.ok(Math.abs(total-.4)<1e-10);
});

test('lightning follows quadratic and cubic lines in local coordinates and respects reduced motion',()=>{
 function render(age,reduce,staff){
  let depth=0;
  const strokes=[];
  const ctx=new Proxy({
   globalAlpha:1, save(){depth++},restore(){depth--},
   createRadialGradient(){return {addColorStop(){}}},
  },{get:(obj,key)=>key in obj?obj[key]:(...args)=>{
    assert.ok(args.every(Number.isFinite));
    strokes.push([key,...args]);
  }});
  const wire=[{x:422,y:70},{x:280,y:12},{x:55,y:0}];
  if(!staff)wire.splice(1,0,{x:332,y:60});
  fx.draw(ctx,age,reduce,wire,[wire.at(-1),{x:200,y:42},{x:295,y:175}],staff?1:.69);
  assert.equal(depth,0);
  return strokes;
 }
 for(const staff of [false,true]){
  assert.equal(render(3,false,staff).length,0);
  assert.ok(render(0,false,staff).length>0);
  assert.notDeepEqual(render(.4,false,staff),render(1.8,false,staff));
  assert.deepEqual(render(.4,true,staff),render(1.8,true,staff));
 }
 assert.equal(fx.pull(0),0);
 assert.equal(fx.pull(3),0);
 assert.equal(fx.pull(1),1);
});
