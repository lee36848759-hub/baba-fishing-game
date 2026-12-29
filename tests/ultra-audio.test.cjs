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
   createBufferSource:()=>({connect(){},disconnect(){},start(){starts.push(this.loopEnd)},stop(){if(!stops.includes(this))stops.push(this)}}),
   createGain:()=>({connect(){},disconnect(){},gain:{cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}}})
  },ogg:43.18,mp3:43.18};
 vm.runInNewContext(code+';this.controller=bossMusic',ctx);
 return {ctx,requests,starts,stops,events,timers,async tick(){ctx.controller.sync();await flush()}};
}
for(const failure of ['404','network','bad',9.27,'hang'])test('Ultra recovery '+failure,async()=>{
 const {ctx,requests,starts,timers,tick}=rig();
 ctx.assignedCatch={ultra:true};ctx.ogg=failure;ctx.mp3=24;await tick();
 if(failure==='hang'){assert.equal(timers.size,1);[...timers.keys()][0]();await flush()}
 await tick();assert.deepEqual(requests,['ultra-chase.ogg','ultra-chase.mp3']);assert.deepEqual(starts,[24]);assert.equal(timers.size,0);
});
test('stop retry and play next fight',async()=>{
 const {ctx,requests,starts,tick}=rig();ctx.assignedCatch={ultra:true};ctx.ogg=ctx.mp3='404';
 for(let n=0;n<20;n++){ctx.now+=30000;await tick()}
 assert.equal(requests.length,6);assert.deepEqual(starts,[]);
 ctx.phase='outcome';await tick();ctx.phase='fight';ctx.ogg=24;await tick();assert.deepEqual(starts,[24]);
});
test('no late play',async()=>{
 const {ctx,starts,tick}=rig();ctx.assignedCatch={ultra:true};ctx.ogg='404';let done;ctx.mp3=()=>new Promise(resolve=>done=resolve)
 await tick();ctx.phase='outcome';await tick();done({duration:24,sampleRate:48000,numberOfChannels:0});await tick();assert.deepEqual(starts,[])
});
test('timed, double, mute, background and end',async()=>{
 const {ctx,requests,starts,stops,events,tick}=rig();ctx.ogg=24;
 ctx.assignedCatch={mega:true};await tick();assert.equal(requests.length,0);
 ctx.assignedCatch={doubleHit:true,secondFish:{ultra:true}};await tick();await tick();
 ctx.soundOn=false;await tick();ctx.soundOn=true;await tick();
 ctx.fishingPaused=true;await tick();ctx.fishingPaused=false;await tick();
 events.pagehide();await tick();events.pageshow();await flush();
 ctx.phase='outcome';await tick();assert.equal(requests.length,1);assert.deepEqual(starts,[24,24,24,24]);assert.equal(stops.length,4);
 ctx.harborMusic={pause(){}};ctx.queueMicrotask=queueMicrotask;ctx.syncHarborMusic=()=>{};
 let trip={fish:{ultra:true}};ctx.controller.attach(()=>trip);await tick();await tick();trip.paused=true;await tick();trip.paused=false;await tick();trip=null;await tick();assert.equal(starts.length,6);assert.equal(stops.length,6)
});
