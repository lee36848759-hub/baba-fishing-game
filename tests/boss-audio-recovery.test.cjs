const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('const bossMusic=(()=>'),html.indexOf('function syncHarborMusic(){'));
const boss={boss:true,name:'크라켄',ultra:true};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function rig(){
 const requests=[],starts=[],stops=[],events={},timers=new Map();
 const ctx={AbortController,window:{addEventListener:(k,v)=>events[k]=v},document:{hidden:false},
  performance:{now:()=>ctx.now},now:0,phase:'fight',assignedCatch:boss,soundOn:true,fishingPaused:false,
  setTimeout(fn,delay){timers.set(fn,delay);return fn},clearTimeout(id){timers.delete(id)},
  fetch:async(url,opt)=>{
   requests.push(url.split('?')[0].split('/').at(-1));
   const format=url.includes('.mp3')?'mp3':'ogg',response=ctx[format];
   if(response==='network')throw TypeError('Offline');
   return {ok:response!=='404',arrayBuffer:async()=>response};
  },
  musicGain:{},audio:{state:'running',currentTime:0,
   decodeAudioData:async d=>{
    if(d==='bad')throw TypeError('bad');
    if(d==='hang')return new Promise(()=>{});
    if(typeof d==='function')return d();
    return {duration:d,length:Math.round(d*1000),sampleRate:1000,numberOfChannels:1,getChannelData:()=>new Float32Array(Math.round(d*1000))};
   },
   createBufferSource:()=>({connect(){},disconnect(){},start(){starts.push(this.loopEnd)},stop(){stops.push(this.loopEnd)}}),
   createGain:()=>({connect(){},disconnect(){},gain:{cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}}})
  },ogg:43.18,mp3:43.18};
 vm.runInNewContext(code+';this.controller=bossMusic',ctx);
 return {ctx,requests,starts,stops,events,timers,async tick(){ctx.controller.sync();await flush()}};
}
for(const failure of ['404','network','bad',9.27,'hang'])test('OGG recovery '+failure,async()=>{
 const {ctx,requests,starts,timers,tick}=rig();
 ctx.ogg=failure;await tick();
 if(failure==='hang'){assert.equal(timers.size,1);[...timers.keys()][0]();await flush()}
 await tick();assert.deepEqual(requests,['05_kraken.ogg','05_kraken.mp3']);assert.deepEqual(starts,[43.18]);assert.equal(timers.size,0);
});
test('both formats fail, retries stop and new fight works',async()=>{
 const {ctx,requests,starts,tick}=rig();ctx.ogg=ctx.mp3='404';
 for(let n=0;n<20;n++){ctx.now+=30000;await tick()}
 assert.equal(requests.length,6);assert.deepEqual(starts,[]);
 ctx.phase='outcome';await tick();ctx.phase='fight';ctx.ogg=43.18;await tick();assert.deepEqual(starts,[43.18]);
});
test('no late play or stale retry when superseded',async()=>{
 const {ctx,requests,starts,tick}=rig();let release;
 ctx.ogg=()=>new Promise(resolve=>release=resolve);await tick();
 ctx.phase='outcome';await tick();ctx.assignedCatch={ultra:true};ctx.phase='fight';ctx.ogg=24;await tick();
 release(null);await flush();assert.deepEqual(starts,[24]);assert.equal(requests.length,2);
});
test('boss on second hook wins over ultra, mute pause background and end',async()=>{
 const {ctx,requests,starts,stops,events,tick}=rig();
 ctx.assignedCatch={mega:true};await tick();assert.equal(requests.length,0);
 ctx.assignedCatch={ultra:true,doubleHit:true,secondFish:boss};await tick();await tick();
 ctx.soundOn=false;await tick();ctx.soundOn=true;await tick();
 ctx.fishingPaused=true;await tick();ctx.fishingPaused=false;await tick();
 events.pagehide();await tick();events.pageshow();await flush();
 ctx.phase='outcome';await tick();assert.equal(requests.length,1);assert.deepEqual(starts,[43.18,43.18,43.18,43.18]);assert.equal(stops.length,4);
});
test('touch recovers interrupted audio even if HTML media source binding fails',()=>{
 const state={volume:1},slider={value:38,setAttribute(){}};
 let onTap,resumes=0;
 const scope={document:{addEventListener(k,cb){if(k==='pointerup')onTap=cb}},window:{},soundOn:true,fishingPaused:false,
  audio:{state:'interrupted',resume(){resumes++;return Promise.resolve()},createGain(){return {gain:{},connect(){}}},createMediaElementSource(){throw Error('unsupported')}},
  $:()=>({}),harborMusic:state,bgmSlider:slider,preloadReelSounds(){},prepareThunder(){},syncHarborMusic(){}};
 const text=html.slice(html.indexOf('let musicGain='),html.indexOf('applyBgmVolume();\nbgmSlider'));
 const tap=html.slice(html.indexOf("document.addEventListener('pointerup',()=>{\n if(!musicGain"),html.indexOf("document.addEventListener('keydown',unlockBgm);"));
 vm.runInNewContext(text+tap+';this.volume=()=>musicGain.gain.value',scope);onTap();
 assert.equal(resumes,1);assert.equal(scope.volume(),.38);assert.equal(state.volume,.38);
});
test('interrupted context blocks premature source start, visible restore retries and stays single',async()=>{
 const {ctx,starts,tick}=rig();
 let resumes=0;
 ctx.audio.state='interrupted';
 ctx.audio.resume=async()=>{resumes++;if(resumes===1)throw Error('gesture needed');ctx.audio.state='running'};
 ctx.syncHarborMusic=ctx.controller.sync;
 vm.runInContext(html.slice(html.indexOf('function restoreHarborAudio()'),html.indexOf("document.addEventListener('visibilitychange',restoreHarborAudio)")),ctx);
 await tick();assert.equal(starts.length,0);
 ctx.document.hidden=true;ctx.restoreHarborAudio();ctx.document.hidden=false;
 ctx.soundOn=false;ctx.restoreHarborAudio();ctx.soundOn=true;
 ctx.fishingPaused=true;ctx.restoreHarborAudio();ctx.fishingPaused=false;
 assert.equal(resumes,0);
 ctx.restoreHarborAudio();await tick();assert.equal(starts.length,0);
 ctx.restoreHarborAudio();await tick();await tick();assert.deepEqual(starts,[43.18]);
 ctx.audio.state='interrupted';await tick();ctx.restoreHarborAudio();await tick();
 assert.deepEqual(starts,[43.18,43.18]);
});
test('continue fishing resumes interrupted and suspended contexts only after a visible tap',()=>{
 const resume=html.slice(html.indexOf('function resumeFishing(){'),html.indexOf("$('pauseGame').addEventListener('click'"));
 for(const state of ['interrupted','suspended','running']){
  let calls=0;
  const ctx={soundOn:true,fishingPaused:true,document:{hidden:true,body:{dataset:{}}},audio:{state,resume:async()=>calls++},performance,fishingPauseDialog:{close(){}}};
  vm.runInNewContext(resume,ctx);
  ctx.resumeFishing();assert.equal(calls,0);ctx.document.hidden=false;ctx.resumeFishing();
  assert.equal(calls,state==='running'?0:1);
 }
});
