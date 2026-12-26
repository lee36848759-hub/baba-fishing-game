'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const page=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function section(first,next){
 const a=page.indexOf(first),b=page.indexOf(next,a);
 assert.ok(a>=0&&b>a,first);return page.slice(a,b);
}

test('tension and landing smooth only the bars, with immediate danger and reset feedback',()=>{
 const elements={};
 const v=vm.createContext({$:id=>elements[id]??={style:{}},phase:'fight',fightAge:6,
  tension:35.125,dist:80,hookedDistance:100,holdingDrag:false,runningFish:false});
 vm.runInContext(section('function paintFightMeters(', 'function poly('),v);
 v.paintFightMeters(false);
 const {tensionBar,tensionText,progressBar,progressText}=elements;
 const ms=()=>1000*parseFloat(tensionBar.style.transitionDuration);
 assert.equal(tensionBar.style.transform,'scaleX(0.3513)');
 assert.equal(tensionText.textContent,'35%');assert.equal(progressText.textContent,'20%');
 assert.equal(progressBar.style.transform,'scaleX(0.2)');
 assert.equal(tensionBar.style.width,undefined);
 const ease=ms();assert.ok(ease>=100&&ease<250);
 for(const [n,drag,rush] of [[34,true,false],[48,false,true],[82,false,false]]){
  v.tension=n;v.holdingDrag=drag;v.runningFish=rush;v.paintFightMeters(false);
  assert.ok(ms()>0&&ms()<ease);assert.equal(v.tension,n);
  assert.equal(tensionText.textContent,n+'%');
 }
 for(const n of [92,99,100,110,0]){
  v.tension=n;v.paintFightMeters(false);
  assert.equal(tensionBar.style.transform,'scaleX('+Math.min(n/100,1)+')');
  assert.equal(ms(),0);assert.equal(tensionText.textContent,n+'%');
 }
 v.dist=.01;v.paintFightMeters(true);
 assert.equal(progressText.textContent,'99%');assert.equal(parseFloat(progressBar.style.transitionDuration),0);
 v.phase='ready';v.paintFightMeters(false);assert.equal(progressBar.style.transform,'scaleX(0)');
 assert.match(page,/body\[data-phase="fight"\]:not\(\[data-paused\]\) :is\(#tensionBar,#progressBar\)\{\s*will-change:transform;transition-property:transform/);
 assert.doesNotMatch(page,/\$\('(?:progress|tension)Bar'\)\.style\.width/);
});

function renderer(density=3){
 const canvas={},painted=[];
 let clock=0,draws=0,cleared=false;
 for(const dimension of ['width','height']){
  let size=0;
  Object.defineProperty(canvas,dimension,{get:()=>size,set(value){size=value;cleared=true}});
 }
 const v=vm.createContext({w:390,h:844,last:0,dpr:1,devicePixelRatio:density,canvas,
  document:{hidden:false},phase:'fight',fishingPaused:false,resumeFramePending:false,
  ctx:{setTransform(){}},performance:{now:()=>clock},$:()=>({open:false}),syncBungman(){},
  fightInput:{step(){}},requestAnimationFrame(){},draw(){draws++;if(cleared)painted.push(canvas.width);cleared=false;clock+=3}
 });
 vm.runInContext(section('let renderScale=','addEventListener(\'resize\',resize);new ResizeObserver')+
  section('function frame(t){','const rankSpecies=Object.keys(speciesData)')+';syncResolution();',v);
 let now=0;
 function tick(ms){
  now+=ms;clock=now;const before=draws;
  v.frame(now);
  assert.equal(draws,before+1);assert.equal(cleared,false,'no cleared surface presented');
 }
 tick(16);
 return {canvas,painted,tick};
}
test('repeated slow display frames reduce scene cost even with cheap JS, then recover gradually',()=>{
 const {canvas,tick,painted}=renderer();
 for(let i=0;i<40;i++)tick(i===8?62:16);
 assert.deepEqual(painted,[1170]);
 for(let i=0;i<40;i++)tick(i%2?16:33);
 assert.deepEqual(painted,[1170,1030,889]);
 for(let i=0;i<270;i++)tick(16);
 assert.equal(canvas.width,889);
 for(let i=0;i<400;i++)tick(16);
 assert.deepEqual(painted,[1170,1030,889,1030,1170]);
});
test('low density phones keep one physical pixel per CSS pixel during slow frames',()=>{
 const {tick,painted}=renderer(1);
 for(let i=0;i<80;i++)tick(34);
 assert.deepEqual(painted,[390]);
});
