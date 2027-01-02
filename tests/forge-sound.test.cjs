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

// Regular and +7 result PCM is preloaded by the actual seaAudio runtime; use its
// real decoder/routing instead of the old stub that assumed all cues were synthesized.
function audioHarness({preload=true}={}){
 const started=[],eventMap={};
 class BufferMock{
  constructor({numberOfChannels,length,sampleRate}){
   this.channels=Array.from({length:numberOfChannels},()=>new Float32Array(length));
   this.numberOfChannels=numberOfChannels;this.sampleRate=sampleRate;this.duration=length/sampleRate;
  }
  getChannelData(i){return this.channels[i]}
 }
 const ctx={currentTime:1,state:'suspended',resume(){this.state='running';return Promise.resolve()},
  createBuffer(channels,length,sampleRate){return new BufferMock({numberOfChannels:channels,length,sampleRate})},
  createGain(){return {gain:{value:1},connect(){},disconnect(){}}},
  createBufferSource(){return {connect(){},disconnect(){},start(){started.push(this)},
   stop(){this.stopped=true;this.onended?.()}}}};
 const env={audio:ctx,activeLineSounds:new Set(),soundOn:false,fishingPaused:false,
  document:{hidden:false,addEventListener(){}},window:{addEventListener(name,fn){eventMap[name]=fn}},
  atob:x=>Buffer.from(x,'base64').toString('binary'),queueMicrotask(){},musicGain:null,
  stopReelSounds(){},stopKingdomBell(){},stopThunder(){},
  ...(preload?{AudioBuffer:BufferMock}:{})};
 vm.runInNewContext(page.slice(page.indexOf('const seaAudio='),page.indexOf('// One looping track per fight'))+'\n'+
  source+'\n'+page.slice(page.indexOf('const forgeBuffers='),page.indexOf('function tone(cue,'))+
  page.slice(page.indexOf('function stopLineSounds()'),page.indexOf('let kingdomBellBuffer='))+
  '\n;globalThis.seaAudioTest=seaAudio;',env);
 return {env,started,ctx,eventMap};
}

test('shop cues share mute, visibility and close stop paths and work on older WebViews',()=>{
 for(const preload of [true,false]){
  const {env,started,ctx,eventMap}=audioHarness({preload});
  env.forgeSound('hammer');env.soundOn=true;env.document.hidden=true;env.forgeSound('success7');
  assert.equal(started.length,0);
  env.document.hidden=false;env.forgeSound('hammer');assert.equal(ctx.state,'running');
  env.stopLineSounds();assert.ok(started[0].stopped);
  env.forgeSound('hammer');env.forgeSound('success');
  assert.equal(started[0].buffer,started[1].buffer);
  assert.ok(started[1].stopped);assert.equal(started[2].buffer.numberOfChannels,2);
  env.forgeSound('success7');assert.ok(started[2].stopped);
  assert.equal(started[3].buffer.numberOfChannels,2);
  assert.ok(Math.abs(started[3].buffer.duration-1.88)<.001);
  assert.notEqual(started[2].buffer,started[3].buffer);
  env.forgeSound('stop');assert.ok(started[3].stopped);assert.equal(env.activeLineSounds.size,0);
  ctx.currentTime+=1;env.forgeSound('success7');assert.equal(started[4].buffer,started[3].buffer);
  env.soundOn=false;env.seaAudioTest.sync();assert.ok(started[4].stopped);
  env.soundOn=true;ctx.currentTime+=1;env.forgeSound('success7');
  env.document.hidden=true;env.seaAudioTest.sync();assert.ok(started[5].stopped);
  env.document.hidden=false;ctx.currentTime+=1;env.forgeSound('success7');eventMap.pagehide();
  assert.ok(started[6].stopped);
  env.audio=null;env.forgeSound('destroyed');assert.equal(started.length,7);
 }
 assert.match(page,/rpg\/port\/forge-sound\.js\?v=/);
 assert.match(page,/setupPort\(\{storage:[^,]+,forgeSound,/);
});

test('original MAX and regular success PCM remain unchanged; +7 is short, audible, stereo and safely bounded',()=>{
 const {createHash}=require('node:crypto');
 const {max,forge,forge7}=JSON.parse(page.match(/const localCues=(\{[^\n]*\});/)[1]);
 const hash=x=>createHash('sha256').update(Buffer.from(x,'base64')).digest('hex');
 assert.equal(hash(max),'97d86c1fb29252729418c62eebfbd1c75b6d8358a384336d133562cbecbe7c87');
 assert.equal(hash(forge),'26127cfe1c6736076c2716aa8a07ec6d9bd35e9459049e8167043b3c3fff446f');
 assert.notEqual(hash(forge7),hash(forge));
 const {env,started}=audioHarness();env.soundOn=true;env.forgeSound('success7');
 assert.equal(started.length,1);
 const b=started[0].buffer,l=b.getChannelData(0),r=b.getChannelData(1);
 assert.equal(b.numberOfChannels,2);assert.equal(b.sampleRate,24000);
 assert.equal(b.duration,1.88);
 assert.ok(l.every(x=>Number.isFinite(x)&&Math.abs(x)<=.85));
 assert.ok(r.every(x=>Number.isFinite(x)&&Math.abs(x)<=.85));
 assert.ok(l.some(x=>Math.abs(x)>.6)||r.some(x=>Math.abs(x)>.6));
 assert.ok(l.some((x,i)=>Math.abs(x-r[i])>.04));
 assert.ok(Math.max(...l.slice(-1200).map(Math.abs))<.01);
});
