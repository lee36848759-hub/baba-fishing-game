'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../rpg/witch/rewind.js'),'utf8');
const {draw}=vm.runInNewContext(source+';SeriRewind',{
 Math:Object.assign(Object.create(Math),{random(){assert.fail('Rewind consumed gameplay randomness')} })
});
function render(age,reduced=false,w=360,h=640){
 const stack=[],calls=[],states=['globalAlpha','lineCap','lineJoin','lineWidth','strokeStyle','fillStyle'];
 const c={
  globalAlpha:.72,
  save(){stack.push(states.map(k=>this[k]))},
  restore(){const frame=stack.pop();states.forEach((k,i)=>this[k]=frame[i])},
  createRadialGradient(){return {addColorStop(){}}}
 };
 for(const name of ['beginPath','moveTo','lineTo','closePath','arc','stroke','fill','fillRect','translate','scale','rotate']){
  c[name]=(...values)=>{
   assert.ok(values.every(Number.isFinite));
   assert.ok(c.globalAlpha>0&&c.globalAlpha<=.72);
   calls.push([name,...values,c.globalAlpha]);
  };
 }
 draw(c,w,h,age,reduced);
 assert.equal(stack.length,0);
 assert.equal(c.globalAlpha,.72);
 for(const prop of states.slice(1))assert.equal(c[prop],undefined);
 return calls;
}

test('rewind clock lasts only the two seconds of the skill, retaining canvas state',()=>{
 for(const age of [-1,2,2.3,undefined,NaN])assert.deepEqual(render(age),[]);
 for(const age of [0,.2,1.999]){
  for(const [w,h] of [[360,640],[390,844],[844,390],[1920,1080]]){
   const frame=render(age,false,w,h);
   const [,x,y]=frame.find(call=>call[0]==='translate');
   const [,sx,sy]=frame.find(call=>call[0]==='scale');
   assert.equal(sx,sy);
   assert.ok(x-130*sx>=0&&x+130*sx<=w);
   assert.ok(y-130*sy>=0&&y+130*sy<=h);
  }
 }
 assert.deepEqual(render(.5,false,0,0),[]);
});

test('the clock uses fight time, rewinds both hands and honors reduced motion',()=>{
 const angles=age=>render(age).filter(call=>call[0]==='rotate').map(call=>call[1]);
 const a=angles(.5),b=angles(.75);
 assert.ok(a.length>=2&&b.every((angle,i)=>angle<a[i]));
 assert.deepEqual(render(.5),render(.5));
 assert.deepEqual(render(.5,true),render(1.5,true));
 const opacity=age=>render(age).find(([op])=>op==='fillRect').at(-1);
 assert.ok(opacity(1.95)<opacity(1.5));
});
