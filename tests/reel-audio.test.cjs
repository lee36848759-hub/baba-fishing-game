const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const soundCode = html.slice(html.indexOf('const dragSound='), html.indexOf('let kingdomBellBuffer='));
const flush = () => new Promise(resolve => setImmediate(resolve));

function rig() {
  const sources = [], requests = [];
  const param = () => ({value:0, setTargetAtTime(x){ this.value=x; }});
  const node = () => ({connect(){},disconnect(){this.disconnected=true;}});
  const g = {
    criticalReel:null, time:0, phase:'fight', fightAge:3, soundOn:true, fishingPaused:false, document:{hidden:false},
    runningFish:false, holdingReel:false, holdingDrag:false, motion:{run:0,load:.28,rpm:0,slip:0},
    activeLineSounds:new Set(), stopKingdomBell(){}, performance:{now:()=>g.time*1000},
    audio:{
      state:'running',currentTime:1,
      decodeAudioData:async bytes=>{
        assert.equal(bytes.toString('ascii',0,4),'RIFF');
        assert.equal(bytes.readUInt16LE(22),1);
        assert.equal(bytes.readUInt16LE(34),16);
        return {duration:bytes.readUInt32LE(40)/bytes.readUInt32LE(28)};
      },
      createGain:()=>({...node(),gain:param()}),
      createBufferSource:()=>({
        ...node(),playbackRate:param(),connect(n){this.output=n;},
        start(){sources.push(this);},stop(t){this.stopAt=t??0;}
      })
    },
    fetch:async file=>{
      requests.push(file);
      return {ok:!g.offline,arrayBuffer:async()=>fs.readFileSync(path.join(root,file.split('?')[0]))};
    }
  };
  vm.runInNewContext(soundCode,g);
  return {g, sources, requests};
}

test('rush has one accelerating intro, a sustained loop and a response to spool speed',async()=>{
  const {g,sources,requests}=rig();
  g.preloadReelSounds();g.preloadReelSounds();
  await flush();
  g.runningFish=true;g.fightAge=2.99;g.syncReelSounds();
  assert.equal(sources.length,0);
  g.fightAge=3;g.syncReelSounds();
  const drag=sources[0], rate=drag.playbackRate.value;
  assert.ok(drag.loop && drag.loopStart>0 && drag.loopEnd-drag.loopStart>.8);
  assert.equal(drag.loopEnd,drag.buffer.duration);
  g.holdingDrag=true;g.motion.run=.78;g.motion.slip=10;
  for(let i=0;i<240;i++)g.syncReelSounds();
  assert.ok(drag.playbackRate.value>rate);
  assert.equal(sources.length,1);
  assert.equal(requests.length,1);
  g.runningFish=false;g.syncReelSounds();
  assert.ok(drag.stopAt>1 && drag.stopAt<1.05);
  g.runningFish=true;g.syncReelSounds();drag.onended();g.syncReelSounds();
  assert.equal(sources.length,2,'ending a previous rush cannot stop its replacement');
});

test('winding is silent even while a rush plays the original drag',async()=>{
 const {g,sources,requests}=rig();
 g.preloadReelSounds();await flush();
 assert.equal(requests.length,1);
 g.holdingReel=true;g.syncReelSounds();assert.equal(sources.length,0);
 g.runningFish=true;g.syncReelSounds();assert.equal(sources.length,1);
 assert.equal(sources[0].output.gain.value,.25+.04*g.motion.load);
 g.holdingDrag=true;g.syncReelSounds();assert.equal(sources[0].stopAt,undefined);
 g.runningFish=false;g.syncReelSounds();assert.ok(sources[0].stopAt>0);
 assert.equal(requests.length,1);
});

test('pause, mute, hiding the page or ending a fight silences drag',async()=>{
  for(const change of [{fishingPaused:true},{soundOn:false},{document:{hidden:true}},{phase:'outcome'},{}]){
    const {g,sources}=rig();
    g.preloadReelSounds();await flush();
    g.runningFish=true;g.holdingReel=true;g.syncReelSounds();
    assert.equal(sources.length,1);
    if(Object.keys(change).length){Object.assign(g,change);g.syncReelSounds();}
    else g.stopLineSounds();
    for(const source of sources){
      assert.equal(source.stopAt,0);
      assert.ok(source.output.disconnected);
    }
  }
});

test('late sample loads do not auto-play and a failed request backs off before retrying',async()=>{
  const {g,sources,requests}=rig();
  g.offline=true;g.runningFish=true;g.syncReelSounds();await flush();
  g.offline=false;g.syncReelSounds();await flush();
  assert.equal(requests.length,1);
  g.time=6;g.syncReelSounds();g.fishingPaused=true;
  await flush();g.syncReelSounds();
  assert.equal(requests.length,2);assert.equal(sources.length,0);
  g.fishingPaused=false;g.syncReelSounds();assert.equal(sources.length,1);
});
