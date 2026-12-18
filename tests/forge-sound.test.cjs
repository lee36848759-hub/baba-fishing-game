'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=name=>require('node:fs').readFileSync(__dirname+'/../'+name,'utf8');
const page=read('index.html'),source=read('rpg/port/forge-sound.js');
const build=vm.runInThisContext(source+';buildForgeSound');
function createBuffer(channels,length,sampleRate){
 assert.equal(channels,1);
 const samples=new Float32Array(length);
 return {getChannelData:()=>samples,sampleRate,duration:length/sampleRate};
}

test('three distinct hammer strikes finish before the 3-second reveal, and each result has a unique decay',()=>{
 const sounds={};
 for(const cue of ['hammer','fail','success','destroyed']){
  const buffer=build({createBuffer},cue),samples=buffer.getChannelData(0);
  assert.ok(samples.every(x=>Number.isFinite(x)&&Math.abs(x)<.9));
  assert.ok(samples.some(x=>Math.abs(x)>.23));
  assert.equal(Math.abs(samples.at(-1)),0);
  const peak=(a,b)=>samples.subarray(Math.round(a*buffer.sampleRate),Math.round(b*buffer.sampleRate))
   .reduce((max,x)=>Math.max(max,Math.abs(x)),0);
  sounds[cue]=peak;
  if(cue==='hammer'){
   assert.ok(buffer.duration<=3);
   for(const t of [.15,1.03,1.94]){
    assert.ok(peak(t-.08,t)<.045);
    assert.ok(peak(t,t+.05)>.38);
   }
  }
 }
 assert.ok(sounds.success(.39,.45)>sounds.fail(.39,.45)*3);
 assert.ok(sounds.destroyed(.1,.5)>sounds.fail(.1,.5));
});

test('shop cues share the mute/visibility stop path, reuse buffers and tolerate missing audio',()=>{
 const started=[];
 const ctx={state:'suspended',resume(){this.state='running';return Promise.resolve()},
  createBuffer,createBufferSource(){return {connect(){},disconnect(){},start(){started.push(this)},
   stop(){this.stopped=true;this.onended()}}}};
 const env={audio:ctx,activeLineSounds:new Set(),soundOn:false,fishingPaused:false,document:{hidden:false},
  stopReelSounds(){},stopKingdomBell(){},stopThunder(){}};
 vm.runInNewContext(source+'\n'+page.slice(page.indexOf('const forgeBuffers='),page.indexOf('function tone(cue,'))+
  page.slice(page.indexOf('function stopLineSounds()'),page.indexOf('let kingdomBellBuffer=')),env);
 env.forgeSound('hammer');env.soundOn=true;env.document.hidden=true;env.forgeSound('success');
 assert.equal(started.length,0);
 env.document.hidden=false;env.forgeSound('hammer');assert.equal(ctx.state,'running');
 env.stopLineSounds();assert.ok(started[0].stopped);
 env.forgeSound('hammer');env.forgeSound('success');
 assert.equal(started[0].buffer,started[1].buffer);
 assert.ok(started[1].stopped);
 env.forgeSound('stop');assert.ok(started[2].stopped);assert.equal(env.activeLineSounds.size,0);
 env.audio=null;env.forgeSound('destroyed');assert.equal(started.length,3);
 assert.match(page,/rpg\/port\/forge-sound\.js\?v=/);
 assert.match(page,/setupPort\(\{forgeSound,/);
});
