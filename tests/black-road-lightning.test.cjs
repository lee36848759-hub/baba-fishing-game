const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function section(start, end) {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  assert.ok(i >= 0 && j > i, start);
  return html.slice(i, j);
}

// Run the actual frame and lightning routines without a game account or network.
function crossing(rolls) {
  const attrs = new Set(), math = Object.create(Math);
  const pulses=[];
  math.random = () => {
    assert.ok(rolls.length, 'unexpected lightning roll');
    return rolls.shift();
  };
  const noop = () => {};
  const body = {
    dataset: {phase:'fight'},
    toggleAttribute(name, value) { if (value) attrs.add(name); else attrs.delete(name); }
  };
  let strokes = 0;
  const ctx = new Proxy({
    createRadialGradient: () => ({addColorStop:noop}),
    stroke: () => strokes++
  }, {get: (target, key) => target[key] ?? noop});
  const game = vm.createContext({
    Math:math, document:{body}, currentLocation:'blackRoad', phase:'fight', soundOn:true, audio:null,
    navigator:{vibrate(pattern){pulses.push(Array.isArray(pattern)?Array.from(pattern):pattern);return true;}},
    $:id=>id==='location'?{value:game.currentLocation}:{classList:{contains:()=>!!game.exiting}},
    holdingDrag:false, tension:90, surgeStrength:1, lastPulse:-Infinity,
    stopReelSounds:noop, stopKingdomBell:noop, activeLineSounds:new Set(),
    fish:{name:'황다랑어'}, assignedCatch:{boss:false}, fishingPaused:false, templeRun:null,
    time:0, fightAge:0, h:844, w:390, horizonY:300, ctx, calmMotion:{matches:true},
    syncGhostFight:noop, criticalReel:null, syncFightButtons:noop, updateFishingSignal:noop, syncReelSounds:noop,
    captureCameraCut:noop, drawCameraCut:noop, scenery:noop, drawFight:noop,
    drawStunStamp:noop, drawKeeperLight:noop, drawStage:noop, drawBungman:noop,
    maxHookUntil:0, landedCatch:null
  });
  vm.runInContext(section('let vibrationOn=', 'let records=') +
    section('let thunderVoice=', 'let kingdomBellBuffer=') +
    section('const seahorseBoltSeconds=', 'let lastReelRecovery=') +
    section('function draw(){', '// Fishing pause freezes'), game);
  function frame(age,sceneTime=age) {
    game.time = sceneTime;
    game.fightAge = age;
    body.dataset.phase = game.phase;
    strokes = 0;
    game.draw();
    return attrs.has('data-road-whiteout') ? 'black' : strokes ? 'bolt' : 'clear';
  }
  return {game, frame, attrs, pulses};
}

test('champion and boss fights each get a new storm, with three seconds of black for a near strike', () => {
  const {game, frame} = crossing([0,.29,.5,.5,0, 0, .5,.1,0,0]);
  assert.equal(frame(2.9),'clear');
  assert.equal(frame(4.99),'clear');
  assert.equal(frame(5),'bolt');
  assert.equal(frame(5.2),'bolt');
  assert.equal(frame(5.3),'black');
  game.fishingPaused = true;
  assert.equal(frame(5.3),'black', 'pausing must not reveal the hidden gauges');
  game.fishingPaused = false;
  assert.equal(frame(6),'black');
  assert.equal(frame(8.299),'black');
  assert.equal(frame(8.3),'clear');
  game.phase = 'waiting';
  assert.equal(frame(20),'clear');
  game.phase = 'fight';
  game.fish = {name:'글라우코스'};
  game.assignedCatch = {boss:true};
  assert.equal(frame(6.49),'clear');
  assert.equal(frame(6.5),'bolt');
  assert.equal(frame(6.8),'black');
  game.phase = 'outcome';
  assert.equal(frame(6.9),'clear');
});

test('deck, fight and seahorse bolts use low opacity without dimming subsequent draws', () => {
  const {game}=crossing([]);
  const alpha=[],strokes=[];
  const ctx=game.ctx;
  ctx.globalAlpha=1;
  ctx.save=()=>alpha.push(ctx.globalAlpha);
  ctx.restore=()=>{ctx.globalAlpha=alpha.pop()};
  ctx.stroke=()=>strokes.push(ctx.globalAlpha);
  const bolt={start:0,duration:1,x:.5,direction:1,near:false};
  game.phase='menu';
  game.drawRoadBolt(bolt);
  assert.deepEqual(strokes.splice(0),Array(3).fill(.32));
  assert.equal(ctx.globalAlpha,1);
  game.phase='fight';
  game.fightAge=.5;
  game.drawRoadBolt({...bolt,near:true});
  assert.deepEqual(strokes.splice(0),Array(3).fill(.32*.875));
  assert.equal(ctx.globalAlpha,1);
  game.drawSeahorseBolt();
  assert.deepEqual(strokes,[.32]);
  assert.equal(ctx.globalAlpha,1);
});

test('distant lightning fades without blocking the view, then waits a random interval', () => {
  const {frame,pulses} = crossing([.25,.3,.5,0,.4, .1,.5,0]);
  assert.equal(frame(5.74),'clear');
  assert.equal(frame(5.75),'bolt');
  assert.equal(frame(6.2),'bolt');
  assert.equal(frame(6.3),'clear');
  assert.equal(frame(15.29),'clear');
  assert.deepEqual(pulses,[]);
  assert.equal(frame(15.3),'bolt');
  assert.equal(frame(15.6),'black');
});

for(const location of ['blackRoad','blackSea']){
  test(location+' shows only distant lightning behind the angler from the menu through bite waiting', () => {
    const {game,frame,attrs,pulses}=crossing([.5,0,0,.5, .98,.5,0]);
    game.currentLocation=location;
    game.phase='menu';
    const layers=[],positions=[];
    game.scenery=()=>layers.push('background');
    game.ctx.stroke=()=>layers.push('bolt');
    game.ctx.translate=(x,y)=>positions.push([x,y]);
    game.drawStage=()=>layers.push('angler');
    game.horizonY=game.h*(location==='blackSea' ? .49 : .36);
    frame(0,100);
    frame(0,103.49);
    assert.equal(positions.length,0);
    layers.length=0;
    frame(0,103.5);
    assert.equal(layers[0],'background');
    assert.ok(layers.indexOf('bolt')>0 && layers.lastIndexOf('bolt')<layers.indexOf('angler'));
    assert.ok(positions[0][0]<game.w*.35 && positions[0][1]>game.horizonY);
    game.phase='ready';
    frame(0,103.9);
    assert.deepEqual(positions[1],positions[0]);
    frame(0,104.03);
    game.phase='waiting';
    frame(0,113.52);
    assert.equal(positions.length,2);
    frame(0,113.54);
    assert.ok(positions[2][0]>game.w*.65);
    frame(0,114.1);
    assert.deepEqual(pulses,[]);
    assert.ok(!attrs.has('data-road-whiteout')&&!attrs.has('data-seahorse-whiteout'));
  });
}

test('changing waters discards the previous flash and a new fight never inherits a deck strike', () => {
  const {game,frame}=crossing([0,.1,.9, 0,.7,.1, 0,0,.3,.2, 0]);
  game.phase='ready';
  assert.equal(frame(0,30),'clear');
  assert.equal(frame(0,32),'bolt');
  game.currentLocation='blackSea';
  assert.equal(frame(0,32.1),'clear');
  assert.equal(frame(0,34.2),'bolt');
  game.phase='bite';
  assert.equal(frame(0,34.3),'clear');
  game.phase='fight';
  assert.equal(frame(0,35),'clear');
  assert.equal(frame(4.99,39.99),'clear');
  assert.equal(frame(5,40),'bolt');
  assert.equal(frame(5.3,40.3),'black');
  assert.equal(frame(8.29,43.29),'black');
  assert.equal(frame(8.3,43.3),'clear');
  game.phase='outcome';
  assert.equal(frame(21,56),'clear');
  game.phase='menu';
  game.currentLocation='dreamIsland';
  assert.equal(frame(0,100),'clear');
});

test('the storm cannot affect other waters or alter the black seahorse 1.5s blackout', () => {
  const {game,frame,attrs,pulses} = crossing([.1,0]);
  const thunder=[];
  game.playThunder=near=>thunder.push(near);
  game.currentLocation = 'fishing';
  assert.equal(frame(30),'clear');
  game.currentLocation = 'blackSea';
  game.assignedCatch={boss:true,name:'검은 해마'};
  game.fish={name:'검은 해마'};
  game.scheduleSeahorseLightning(0);
  assert.equal(thunder.length,0);
  game.time = 31;
  game.scheduleSeahorseLightning(0);
  game.scheduleSeahorseLightning(0);
  assert.deepEqual(thunder,[true]);
  game.fightVibration();
  assert.deepEqual(pulses,[[380,45,240,60,140]]);
  assert.equal(frame(31),'bolt');
  frame(31.13);
  assert.ok(attrs.has('data-seahorse-whiteout'));
  assert.ok(!attrs.has('data-road-whiteout'));
  frame(32.63);
  assert.ok(!attrs.has('data-seahorse-whiteout'));
});

test('a close strike overrides the rod once, including during drag and with sound muted', () => {
  for(const location of ['blackRoad','blackSea']){
    const {game,frame,pulses}=crossing([0,.1,.5,.5]);
    game.currentLocation=location;
    game.soundOn=false;
    game.holdingDrag=true;
    frame(4);frame(5);frame(5.1);
    game.vibrate(0,'rod');
    game.holdingDrag=false;
    game.vibrate([65,40,90]);
    frame(5.3);frame(5.86);
    game.fightVibration();
    assert.deepEqual(pulses,[[380,45,240,60,140]]);
    frame(5.87);game.fightVibration();
    assert.deepEqual(pulses.at(-1),[140,70,140]);
  }
});

test('lightning respects vibration settings, focus, overlay, pause and device support', () => {
  const {game,pulses}=crossing([]);
  for(const field of ['vibrationOn','vibrationFocused']){
    vm.runInContext(field+'=false; lightningFeedback(true,.5); '+field+'=true;',game);
  }
  for(const field of ['exiting','fishingPaused']){
    game[field]=true;game.lightningFeedback(true,.5);game[field]=false;
  }
  game.document.hidden=true;game.lightningFeedback(true,.5);game.document.hidden=false;
  game.navigator={};game.lightningFeedback(true,.5);
  assert.deepEqual(pulses,[]);
});

test('stopping vibration immediately cancels a strike and never restarts it on resume', () => {
  const {game,frame,pulses}=crossing([0,.1,.5,.5]);
  frame(4);frame(5);
  game.fishingPaused=true;
  game.vibrate(0);
  game.fishingPaused=false;
  frame(5.1);frame(5.2);
  assert.deepEqual(pulses,[[380,45,240,60,140],0]);
  game.vibrate(65);
  assert.equal(pulses.at(-1),65);
});

function stormAudio(rolls) {
  const {game,frame}=crossing(rolls);
  const sources=[],buffers=[],idle=[];
  game.window={requestIdleCallback:callback=>idle.push(callback)};
  game.audio={
    state:'running',currentTime:12,
    createBuffer(channels,length,rate){
      const samples=new Float32Array(length);
      const buffer={samples,rate,getChannelData:()=>samples};
      buffers.push(buffer);
      return buffer;
    },
    createBufferSource(){
      return {
        playbackRate:{},connect(){},disconnect(){},
        start(at){this.at=at;sources.push(this);},
        stop(){this.stopped=true;}
      };
    }
  };
  return {game,frame,sources,buffers,idle};
}

test('a single delayed deck rumble and a louder immediate near strike use cached audio', () => {
  const {game,frame,sources,buffers,idle}=stormAudio([0,.2,.9,0,.1,.5,.5]);
  game.phase='menu';
  game.prepareThunder();game.prepareThunder();
  assert.equal(idle.length,1);
  idle.shift()();idle.shift()();
  assert.equal(buffers.length,2);
  assert.equal(sources.length,0);
  frame(0,50);frame(0,52);frame(0,52.3);
  assert.equal(sources.length,1);
  const far=sources[0];
  assert.ok(far.at>12.7&&far.at<13.1);
  game.currentLocation='blackSea';
  game.phase='fight';
  frame(3);frame(5);frame(5.1);frame(5.3);
  assert.equal(sources.length,2);
  assert.ok(far.stopped,'leaving the point cancels pending thunder');
  const near=sources[1];
  assert.ok(near.at>=12&&near.at<12.1);
  assert.equal(buffers.length,2);
  const peak=sound=>sound.buffer.samples.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
  const energy=sound=>sound.buffer.samples.reduce((sum,x)=>sum+x*x,0);
  assert.ok(peak(near)<1&&peak(near)>2*peak(far)&&peak(far)>.1);
  assert.ok(energy(near)>2*energy(far));
  far.onended();
  game.stopLineSounds();
  assert.ok(near.stopped,'muting stops the current strike even after an old onended callback');
});

test('mute, pause, hidden pages and locked audio skip thunder without replaying an old flash', () => {
  const {game,frame,sources,buffers}=stormAudio([0,0,.8,.3]);
  game.soundOn=false;
  frame(4);frame(5);
  game.soundOn=true;
  frame(5.15);
  game.fishingPaused=true;
  game.playThunder(true,.5);
  game.fishingPaused=false;
  game.document.hidden=true;
  game.playThunder(false,.5);
  game.document.hidden=false;
  game.audio.state='suspended';
  game.playThunder(true,.5);
  assert.equal(sources.length,0);
  assert.equal(buffers.length,0);
});

test('an opaque black overlay obscures readouts while leaving combat and pause controls reachable', () => {
  const overlay=html.match(/body\[data-seahorse-whiteout\]::after,body\[data-road-whiteout\]::after\{([^}]*)\}/)[1];
  assert.match(overlay,/background:#000000;/);
  assert.doesNotMatch(overlay,/filter:|opacity:/,'the blackout must stay solid black');
  assert.match(html, /body\[data-road-whiteout\]::after\{pointer-events:none/);
  assert.match(html, /body\[data-road-whiteout\] #hud\{[^}]*visibility:hidden/);
  assert.match(html, /body\[data-road-whiteout\] #controls \.actions>button\{visibility:visible/);
  assert.match(html, /\[data-road-whiteout\] #gameTools\{z-index:101/);
});
