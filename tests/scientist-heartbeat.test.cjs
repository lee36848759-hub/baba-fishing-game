'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const source=readFileSync(join(__dirname,'../rpg/scientist/heartbeat.js'),'utf8');
const beat=vm.runInNewContext(source+';Heartbeat');

for(const hz of [20,60,90,120])test('heart charges during actual drag across rushes at '+hz+' Hz',()=>{
 const kit={};
 let t=0;
 const hold=(n,rush,drag)=>{
  for(let i=0;i<n;i++)assert.equal(beat.advance(kit,rush,drag,1/hz,t+=1/hz),false);
 };
 hold(hz,false,true);hold(hz,true,false);
 assert.equal(kit.heartbeat.charge,0);
 hold(hz/2,true,true);hold(hz/2,false,true);
 hold(hz/2-1,true,true);hold(1,false,false);
 assert.equal(beat.consume(kit,t),false);
 hold(1,true,true);hold(2,true,false);
 assert.equal(kit.heartbeat.turns,0);
 assert.equal(beat.advance(kit,false,false,1/hz,t+=1/hz),true);
 // A missed turn, a pause, a second rush or a phase change cannot spend or refill the charge.
 const next={healthKit:kit};
 hold(hz,false,false);
 for(let n=3;n;n--){
  assert.equal(next.healthKit.heartbeat.turns,n);
  assert.equal(beat.consume(next.healthKit,t),true);
  hold(hz,true,true);hold(1,false,false);
 }
 assert.equal(kit.heartbeat.turns,0);
 assert.equal(beat.consume(kit,t),false);
 assert.equal(beat.consume({},t),false);
});

test('the double heartbeat cue is finite and uses the active audio rate',()=>{
 for(const sampleRate of [44100,48000]){
  const output=beat.sound({sampleRate,createBuffer(channels,n,rate){
   assert.equal(channels,1);assert.equal(rate,sampleRate);
   const raw=new Float32Array(n);
   return {getChannelData:()=>raw};
  }}).getChannelData(0);
  assert.ok(output.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
  assert.ok(output.slice(0,.08*sampleRate).some(x=>x>.4));
  assert.ok(output.slice(.18*sampleRate,.26*sampleRate).some(x=>x>.25));
  assert.ok(Math.abs(output.at(-1))<.001);
 }
});
