'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

const html=readFileSync(join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('const dragSound='),html.indexOf('let thunderVoice='));

// Run the game mixer with decoded samples and a controllable Web Audio clock.
function mixer(){
 const started=[];
 const param=()=>({value:0,setTargetAtTime(value){this.value=value}});
 const audio={
  state:'running',currentTime:4,destination:{},
  createGain(){return {gain:param(),connect(){},disconnect(){this.disconnected=true}}},
  createBufferSource(){
   return {playbackRate:param(),connect(gain){this.output=gain},disconnect(){},
    start(){started.push(this)},stop(at){this.stopAt=at??audio.currentTime}};
  }
 };
 const context=vm.createContext({
  audio,soundOn:true,document:{hidden:false},fishingPaused:false,
  phase:'menu',fightAge:0,runningFish:false,holdingDrag:false,holdingReel:false,criticalReel:false,
  motion:{run:0,load:.4,slip:1,rpm:3},time:0
 });
 vm.runInContext(code+`
  dragSound.buffer={name:'drag',duration:1};
  windSound.buffer={name:'wind',duration:2};
 `,context);
 return {context,started,update:(drag,wind)=>context.syncFightReelSounds(context.motion,1,drag,wind)};
}

test('timed drag and winding loops run independently outside the ordinary fight clock',()=>{
 const {context:c,started,update}=mixer();
 update(true,false);
 const [drag]=started;
 assert.equal(drag.buffer.name,'drag');
 assert.ok(drag.loop&&drag.loopStart>0&&drag.loopStart<drag.loopEnd);
 assert.ok(drag.output.gain.value>0);
 const rate=drag.playbackRate.value;
 c.motion.run=1;
 update(true,true);
 const wind=started[1];
 assert.equal(wind.buffer.name,'wind');
 assert.ok(wind.loop&&wind.output.gain.value>0);
 assert.ok(drag.playbackRate.value>rate);
 update(false,true);
 assert.ok(drag.stopAt>=c.audio.currentTime);
 assert.equal(wind.stopAt,undefined);
 assert.equal(started.length,2);
 // A fading loop may end after the next drag has already started.
 update(true,false);
 assert.ok(wind.stopAt>=c.audio.currentTime);
 drag.onended();
 update(true,false);
 assert.equal(started.length,3);
 assert.equal(started[2].buffer.name,'drag');
 assert.equal(started[2].stopAt,undefined);
});

test('pause, mute, background and audio suspension silence both samples immediately',()=>{
 for(const block of [null,c=>c.soundOn=false,c=>c.document.hidden=true,c=>c.audio.state='suspended']){
  const {context:c,started,update}=mixer();
  update(true,true);
  assert.equal(started.length,2);
  if(block){block(c);update(true,true);update(true,true)}
  else c.syncFightReelSounds();
  assert.equal(started.length,2);
  for(const voice of started){
   assert.equal(voice.stopAt,c.audio.currentTime);
   assert.ok(voice.output.disconnected);
  }
 }
});

test('ordinary fishing keeps its phase, three-second delay, rush and winding rules',()=>{
 const {context:c,started}=mixer();
 Object.assign(c,{runningFish:true,holdingReel:true,holdingDrag:true,fightAge:5});
 c.syncReelSounds();
 c.phase='fight';c.fightAge=2.99;c.syncReelSounds();
 assert.equal(started.length,0);
 c.fightAge=3;c.syncReelSounds();
 assert.deepEqual(started.map(v=>v.buffer.name),['drag']);
 c.runningFish=false;c.syncReelSounds();
 assert.ok(started[0].stopAt>=c.audio.currentTime);
 assert.equal(started.length,1);
 c.holdingDrag=false;c.syncReelSounds();
 assert.equal(started[1].buffer.name,'wind');
 c.holdingReel=false;c.criticalReel=true;c.syncReelSounds();
 assert.equal(started[1].stopAt,undefined);
 c.fishingPaused=true;c.syncReelSounds();
 assert.equal(started[1].stopAt,c.audio.currentTime);
});
