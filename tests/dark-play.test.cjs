const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
const order=Array.from(html.matchAll(/<script src="(rpg\/(?:model|fish|fish-labels|dark\/\w+)\.js)\?/g),m=>m[1]);
const next=()=>new Promise(resolve=>setImmediate(resolve));

function client({issuedBeforeUpdate=false,legacy=false,manualSoul=false,reduced=false,fishFrame=()=>{},rigFrame=()=>{},syncFightReelSounds}={}){
 let now=0,frame,dialog,response,settled,game;
 const saved=new Map(),calls=[],events={},parts={},keys={reel:'Space',drag:'KeyD',power:'KeyF'};
 const fakeContext=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]||(()=>{})});
 function element(){
  const el={style:{},dataset:{},classList:{toggle(){},remove(){}},textContent:'',setAttribute(){},
   getContext:()=>fakeContext,clientWidth:380,clientHeight:820,setPointerCapture(){},focus(){},
   children:[],append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},showModal(){this.open=true},close(){this.open=false},
   addEventListener:(key,fn)=>events[key]=fn,querySelector(){return this.child??=element()}};
  return el;
 }
 const buttons=['drag','power','reel'].map(input=>Object.assign(element(),{dataset:{input}}));
 const document={body:{append(el){
  dialog=el;
  for(const [,part] of el.innerHTML.matchAll(/data-part="(\w+)"/g))parts[part]=Object.assign(element(),{dataset:{part}});
  el.querySelectorAll=selector=>selector==='[data-input]'?buttons:Object.values(parts);
  el.querySelector=selector=>parts[selector.match(/data-part="(\w+)"/)?.[1]]??(parts[selector]??=element());
 }},createElement:element,addEventListener:(key,fn)=>events[key]=fn};
 const context=vm.createContext({document,window:document,FightRig:{prepareGear(){}},SailingShip:{bow(){},guests(){}},performance:{now:()=>now},crypto:globalThis.crypto,
  devicePixelRatio:1,matchMedia:()=>({matches:reduced}),requestAnimationFrame:cb=>frame=cb,cancelAnimationFrame(){},
  sessionStorage:{getItem:key=>saved.get(key),setItem:(k,v)=>saved.set(k,v),removeItem:key=>saved.delete(key)}});
 for(const file of order)vm.runInContext(read(file),context,{filename:file});
 const {RPG,T,profiles,waters,setup}=vm.runInContext('({RPG,T:DarkTrial,profiles,waters,setup:setupDarkTrip})',context);
 const create=T.create;
 T.create=config=>(game=create(config));
 context.fishFrame=fishFrame;
 vm.runInContext('DarkSea.draw=()=>{}; DarkSea.fish=(ctx,x,y,len,angle,index,t,opts)=>{if(opts.alpha==null)fishFrame(t,x,y)};',context);
 const state=RPG.fresh();RPG.command(state,'create','nami');
 const hero=()=>RPG.current(state);hero().xp=RPG.xpForLevel(97);
 if(!legacy)Object.assign(hero(),{rod:'rodS9High',reel:'reelS9High',shirt:'whiteTee',stats:[34,40,0,22]});
 const api=async(action,args)=>{
  calls.push(action);
  if(action==='start'){
   assert.equal(args.location,'darkSea');
   assert.equal(args.darkRules,T.rules);
   const fish=state.trips[args.playId]??=RPG.roll(state,'darkSea',waters,profiles,()=>.375);
   if(legacy){fish.dark.v=1;delete fish.dark.target;delete fish.dark.cooldown;delete fish.dark.rules}
   if(manualSoul)fish.dark.rules=17;
   if(issuedBeforeUpdate)fish.dark.rules=21;
   return {catch:fish};
  }
  assert.equal(action,'darkFinish');
  response=T.settle(state,args.playId,args.trace,args.abandoned);
  return response;
 };
 function open(){
  setup({member:()=>1,api,hero,bindings:keys,quota(){},onClose:result=>settled=result,tone(){},vibrate(){},
   fishingGear:(angler,spot)=>({angler,spot}),animateRodMotion(){},paintFirstPerson:rigFrame,syncFightReelSounds}).open();
 }
 open();
 return {hero,calls,parts,buttons,saved,events,open,game:()=>game,mode:()=>dialog.dataset.state,stage:()=>dialog.dataset.stage,
   result:()=>response,closed:()=>settled,step(ms){now+=ms;frame(now)},
   key(name,down){events[down?'keydown':'keyup']({code:name==='soul'?'Digit1':keys[name],preventDefault(){}})}};
}

test('page wires up the dialog and defers spending until confirmation',()=>{
 assert.deepEqual(order,['rpg/model.js','rpg/fish.js','rpg/fish-labels.js','rpg/dark/species.js','rpg/dark/engine.js','rpg/dark/sea.js','rpg/dark/play.js']);
 const lock=html.indexOf('RPG.pointLevelLock(hero,spot)');
 assert.ok(lock>0&&lock<html.indexOf('darkPoint.open()'));
 assert.match(html,/spot==='darkSea'\)\{darkPoint.open\(\);return/);
 const c=client();
 assert.match(c.parts.p.textContent,/2분 동안 6마리 이상.*평균 20초에 1마리/);
 assert.match(c.parts.p.textContent,/경험치가 가장 높은 한 마리만 인정합니다\.\n일반 1점 · 챔피언 2점 · 메가급 5점 · 울트라급 10점/);
 assert.match(c.parts.p.textContent,/챔피언 30% · 메가급 15% · 울트라급 3\.75%\n돌진력 1\.5배/);
 assert.match(c.parts.p.textContent,/잊혀진 낚시도서.*출조 성공 시 1마리만 누적.*일반 낚시.*5마리마다 추가 경험치/);
 assert.match(c.parts.p.textContent,/5마리 이하.*보상/);
 assert.match(c.parts.p.textContent,/6~7마리 1개/);
 c.parts.back.onclick();assert.deepEqual(c.calls,[]);
});
test('broken tackle blocks a fresh timed run but permits reconnecting to the last cast',async()=>{
 const c=client();
 c.hero().condition={rod:0,reel:100};
 await c.parts.go.onclick();
 assert.match(c.parts.p.textContent,/로드 내구도가 0/);
 assert.deepEqual(c.calls,[]);
 c.hero().condition.rod=1;
 c.open();await c.parts.go.onclick();
 assert.equal(c.hero().condition.rod,0);
 c.open();await c.parts.go.onclick();
 assert.equal(c.mode(),'running');
 assert.deepEqual(c.calls,['start','start']);
});
test('dark fish move smoothly between fixed replay ticks on 60, 90 and 120 Hz displays',async()=>{
 for(const hz of [60,90,120]){
  const frames=[];
  const c=client({fishFrame:(time,x)=>frames.push([time,x])});
  await c.parts.go.onclick();
  let last=0;
  for(let i=0;i<hz;i++){
   const stamp=i*1000/hz+Math.sin(i)*.7;
   c.step(stamp-last);last=stamp;
  }
  assert.ok(frames.length>=59&&frames.length<=61,hz+' Hz '+frames.length+' frames');
  assert.equal(new Set(frames.map(([t])=>t)).size,frames.length);
  assert.notEqual(frames[0][1],frames[1][1]);
  assert.equal(c.game().t,19);
  c.step(1000-last);assert.equal(c.game().t,20);
  c.events.blur();const count=frames.length;c.step(2000);
  assert.equal(frames.length,count);assert.equal(c.game().t,20);
 }
});
test('old tickets keep their five-fish goal and do not show unavailable health stats',async()=>{
 const c=client({legacy:true});await c.parts.go.onclick();
 assert.equal(c.parts.goal.textContent,'목표 5마리');
 assert.equal(c.parts.vitals.hidden,true);
 assert.equal(c.parts.fish.dataset.grade,'');
 assert.equal(c.parts.second.hidden,true);
 assert.equal(c.buttons[1].child.textContent,'0%');assert.equal(c.buttons[1].dataset.key,'F');
 c.events.blur();
 assert.match(c.parts.label.textContent,/목표 5마리/);
});
test('the dark HUD marks each fish in a paired encounter and clears both grades for the next fish',async()=>{
 const c=client();await c.parts.go.onclick();
 const fish=c.game().fish,original='핏줄돌돔';fish.name='핏줄피라냐';
 Object.assign(fish,{champion:true,mega:false,doubleHit:true,secondFish:{name:'별가루피라냐',mega:true}});
 c.step(50);
 assert.equal(c.parts.fish.textContent,'쌍걸이 · 챔피언 · '+original);
 assert.equal(c.parts.fish.dataset.grade,'챔피언');
 assert.equal(c.parts.second.hidden,false);
 assert.equal(c.parts.second.textContent,'+ 메가급 · 별가루돌돔');
 assert.equal(c.parts.second.dataset.grade,'메가급');
 Object.assign(fish,{champion:false,doubleHit:false,secondFish:null});
 c.step(50);
 assert.equal(c.parts.fish.textContent,original);
 assert.equal(c.parts.fish.dataset.grade,'');
 assert.equal(c.parts.second.hidden,true);
});
test('gear, health and special action feedback update without an extra server request',async()=>{
 const c=client();await c.parts.go.onclick();
 const g=c.game();
 assert.equal(c.parts.vitals.hidden,false);
 assert.equal(c.parts.health.textContent,g.maxHealth+'/'+g.maxHealth);
 assert.equal(c.parts.energy.textContent,'100%');
 assert.match(c.parts.limit.textContent,/돌진 \d+\.\d{2} \/ 버티기 \d+/);
 g.health=g.maxHealth*.4;
 for(const [key,label] of [['max','MAX!'],['critical','Critical hit!'],['hookMiss','파워후킹 미스'],['reelMiss','릴링 미스'],['stun','기절!'],['heal','체력 회복']]){
  g.flash={key,at:g.t};c.step(50);
  assert.equal(c.parts['.ds-feedback'].textContent,label);
 }
 assert.equal(c.parts.condition.textContent,'내 체력 · 지침');
 assert.deepEqual(c.calls,['start']);
});
test('desktop taps with identical timestamps are sampled once unless cancelled',async()=>{
 const c=client();await c.parts.go.onclick();
 const tick=mode=>{c.step(50);assert.equal(c.game().mode,mode)};
 const drag=c.buttons[0],mouse=pointer(1,'mouse');
 c.key('reel',true);c.key('reel',false);tick(1);tick(0);
 drag.onpointerdown(mouse);drag.onpointerup(mouse);tick(2);tick(0);
 drag.onpointerdown(mouse);drag.onpointercancel(mouse);tick(0);
});
test('keyboard follows the latest held key and clears the whole stack on pause',async()=>{
 const c=client();await c.parts.go.onclick();
 const tick=mode=>{c.step(50);assert.equal(c.game().mode,mode)};
 c.key('drag',true);tick(2);
 c.key('reel',true);tick(1);
 c.events.keydown({code:'KeyD',repeat:true,preventDefault(){}});tick(1);
 c.key('reel',false);tick(2);
 c.key('reel',true);c.key('drag',false);tick(1);
 c.key('drag',true);tick(2);
 c.events.blur();assert.equal(c.mode(),'paused');c.parts.go.onclick();
 c.key('drag',false);tick(0);
 c.key('reel',false);tick(0);
});
test('manual tickets fire keyboard skills once and unavailable skills never interrupt or queue behind a hold',async()=>{
 const c=client({manualSoul:true});c.hero().slots[0]='soulNecklace';await c.parts.go.onclick();
 assert.equal(c.parts.soul.hidden,false);
 assert.equal(c.parts.soulStatus.hidden,true);
 const g=c.game(),tick=mode=>{c.step(50);assert.equal(g.mode,mode)};
 g.charge=g.config.cooldown-1;
 c.key('reel',true);c.key('power',true);tick(1);
 c.events.keydown({code:'KeyF',repeat:true,preventDefault(){}});tick(1);
 assert.equal(g.charge,g.config.cooldown);c.key('power',false);
 c.key('drag',true);c.key('soul',true);c.key('soul',false);
 c.key('power',true);tick(0);
 assert.equal(g.soul.attempts,1);assert.equal(g.charge,g.config.cooldown);
 c.key('power',false);tick(2);
 c.key('power',true);tick(0);assert.ok(g.charge<g.config.cooldown);
 c.key('power',false);tick(2);
 c.key('drag',false);tick(1);
 c.key('reel',false);tick(0);
});
test('manual tickets respect the first held control across touch and keyboard without queuing rejected taps',async()=>{
 const c=client({manualSoul:true});c.hero().slots=['soulNecklace',null,null,null];await c.parts.go.onclick();
 const [drag,power,reel]=c.buttons,g=c.game(),soul=c.parts.soul;
 const e=id=>({pointerId:id,button:0,preventDefault(){}});
 g.charge=g.config.cooldown;
 c.key('reel',true);drag.onpointerdown(e(1));power.onpointerdown(e(2));soul.onpointerdown(e(3));
 c.step(50);assert.equal(g.mode,1);assert.equal(power.child.textContent,'F 사용 가능');
 c.key('reel',false);c.step(50);
 assert.equal(g.mode,0);assert.equal(g.charge,g.config.cooldown);assert.equal(g.soul.attempts,2);
 drag.onpointerup(e(1));power.onpointerup(e(2));soul.onpointerup(e(3));soul.onclick({detail:1});
 drag.onpointerdown(e(4));c.key('reel',true);c.key('power',true);c.key('soul',true);
 c.step(50);assert.equal(g.mode,2);assert.equal(power.child.textContent,'드랙 놓고 사용');
 drag.onpointercancel(e(4));c.step(50);
 assert.equal(g.mode,0);assert.equal(g.charge,g.config.cooldown);assert.equal(g.soul.attempts,2);
 c.key('reel',false);c.key('power',false);c.key('soul',false);
 power.onpointerdown(e(5));reel.onpointerdown(e(6));c.key('soul',true);c.step(50);
 assert.ok(g.charge<g.config.cooldown);assert.equal(g.mode,0);assert.equal(g.soul.attempts,2);
 power.onlostpointercapture(e(5));c.key('soul',false);c.step(50);assert.equal(g.mode,0);
 c.key('soul',true);drag.onpointerdown(e(7));c.step(50);
 assert.equal(g.soul.attempts,1);assert.equal(g.mode,0);
 c.key('soul',false);c.step(50);assert.equal(g.mode,0);
});
function pointer(pointerId,pointerType='touch',isPrimary=true){
 return {pointerId,pointerType,isPrimary,button:0,buttons:1,preventDefault(){}};
}
test('automatic soul drain leaves holds intact, reports both attempts and retains MAX after a failed retry',async()=>{
 const c=client();c.hero().slots[0]='soulNecklace';await c.parts.go.onclick();
 const g=c.game(),{soul,soulStatus}=c.parts;
 assert.ok(soul.hidden&&soul.disabled);
 assert.equal(soulStatus.hidden,false);
 assert.match(soulStatus.textContent,/자동 흡수.*내 체력 70% 이하/);
 c.key('drag',true);c.key('soul',true);c.key('soul',false);
 soul.onpointerdown(pointer(2));soul.onclick({detail:0});c.step(50);
 assert.equal(g.soul.attempts,2);assert.equal(g.mode,2);
 c.key('drag',false);
 // Start low enough for the second attempt even after the first heal.
 g.health=.1*g.maxHealth;g.seed=0;c.step(50);
 assert.match(soulStatus.textContent,/성공.*MAX 50%/);
 assert.equal(c.parts['.ds-feedback'].textContent,'영혼 흡수 성공 · MAX 50%');
 g.seed=1000;c.step(250);
 assert.match(soulStatus.textContent,/성공 → 실패.*MAX 50%/);
 assert.equal(c.parts['.ds-feedback'].textContent,'2차 실패 · MAX 50% 유지');
 assert.equal(g.soul.attempts,0);
 c.step(1000);
 assert.equal(soulStatus.textContent,'자동 흡수 · MAX 50%');
 g.wait=1;c.step(50);
 assert.match(soulStatus.textContent,/내 체력 70% 이하/);
 assert.doesNotMatch(soulStatus.textContent,/MAX/);
 g.health=.7*g.maxHealth;g.seed=0;c.step(1050);
 assert.match(soulStatus.textContent,/1회 남음 · MAX 50%/);
});
test('a held second touch takes over on lift, with one action per replay tick',async()=>{
 const c=client();await c.parts.go.onclick();
 const [drag,power,reel]=c.buttons,g=c.game();
 const expectMode=n=>{c.step(50);assert.equal(g.mode,n)};
 g.charge=g.config.cooldown;
 drag.onpointerdown(pointer(1));reel.onpointerdown(pointer(2,'touch',false));expectMode(2);
 c.events.pointerup(pointer(1));drag.onpointerup(pointer(1));expectMode(1);
 drag.onpointerdown(pointer(3,'touch',false));expectMode(1);
 reel.onpointerup(pointer(2));expectMode(2);
 power.onpointerdown(pointer(4,'touch',false));expectMode(2);
 assert.equal(g.charge,g.config.cooldown);
 assert.equal(power.child.textContent,'드랙 떼면 발동');
 c.events.pointerup(pointer(3));drag.onpointerup(pointer(3));expectMode(0);
 assert.ok(g.charge<g.config.cooldown);
 const afterHook=g.charge;expectMode(0);assert.equal(g.charge,afterHook+1);
 c.events.pointerup(pointer(4));expectMode(0);
});
test('lifting a power hook transfers to a still-held drag or reel, including touchend-only releases',async()=>{
 for(const fallback of [false,true])for(const mode of [2,1]){
  const c=client();await c.parts.go.onclick();
  const [drag,power,reel]=c.buttons,g=c.game(),next=mode===2?drag:reel;
  const a={identifier:21,target:power},b={identifier:34,target:next};
  g.charge=g.config.cooldown;
  power.onpointerdown(pointer(1));c.events.touchstart({changedTouches:[a]});
  next.onpointerdown(pointer(2,'touch',false));c.events.touchstart({changedTouches:[b]});
  c.step(50);assert.equal(g.mode,0);assert.ok(g.charge<g.config.cooldown);
  if(fallback)c.events.touchend({type:'touchend',touches:[b]});
  else c.events.pointerup(pointer(1));
  c.step(50);assert.equal(g.mode,mode);
  if(fallback)c.events.touchend({type:'touchend',touches:[]});
  else c.events.pointerup(pointer(2));
  c.step(50);assert.equal(g.mode,0);
 }
});
test('a cancelled hook or an early drag lift never starts a delayed drag',async()=>{
 for(const cancelHook of [false,true]){
  const c=client();await c.parts.go.onclick();
  const [drag,power]=c.buttons,g=c.game();
  g.charge=g.config.cooldown;
  power.onpointerdown(pointer(1));drag.onpointerdown(pointer(2,'touch',false));
  if(cancelHook)c.events.pointercancel(pointer(1));
  else c.events.pointerup(pointer(2));
  c.events.pointerup(pointer(1));c.step(50);c.step(50);
  assert.equal(g.mode,0);
 }
});
test('early lift, lost capture, cancellation, cooldown and pause discard a pending switch',async()=>{
 const c=client();await c.parts.go.onclick();
 const [drag,power]=c.buttons,g=c.game();
 for(const event of ['pointerup','pointercancel','lostpointercapture','cancelFirst','lostFirst','pause','cooldown','fresh']){
  g.charge=event==='cooldown'?0:g.config.cooldown;
  const first=pointer(1),second=pointer(2,'touch',false);
  drag.onpointerdown(first);power.onpointerdown(second);
  c.step(50);assert.equal(g.mode,2);
  if(event==='cancelFirst')c.events.pointercancel(first);
  else if(event==='lostFirst')drag.onlostpointercapture(first);
  else if(event==='pause'){c.events.blur();c.parts.go.onclick()}
  else if(event==='cooldown')g.charge=g.config.cooldown;
  else if(event==='fresh'){drag.onpointerdown(pointer(3));c.events.pointerup(pointer(3))}
  else power['on'+event](second);
  c.events.pointerup(first);c.step(50);
  assert.equal(g.mode,0,event);assert.equal(g.charge,g.config.cooldown,event);
  c.events.pointerup(second);
 }
});
test('touch fallback can switch from drag to reel when pointerup is missing',async()=>{
 const c=client();await c.parts.go.onclick();
 const [drag,,reel]=c.buttons,g=c.game();
 const a={identifier:21,target:drag},b={identifier:34,target:reel};
 drag.onpointerdown(pointer(1));c.events.touchstart({changedTouches:[a]});
 reel.onpointerdown(pointer(2,'touch',false));c.events.touchstart({changedTouches:[b]});
 c.step(50);assert.equal(g.mode,2);
 c.events.touchend({type:'touchend',touches:[b]});c.step(50);assert.equal(g.mode,1);
 c.events.touchend({type:'touchend',touches:[]});c.step(50);assert.equal(g.mode,0);
});
test('fresh primary touches recover missed releases without stealing a live key or another pointer type',async()=>{
 const c=client();await c.parts.go.onclick();
 const [drag,,reel]=c.buttons;
 const expectMode=n=>{c.step(50);assert.equal(c.game().mode,n)};
 reel.onpointerdown(pointer(2));expectMode(1);
 drag.onpointerdown(pointer(3,'touch',false));expectMode(1);
 drag.onpointerdown(pointer(4,'pen'));expectMode(1);
 // No release for 2. A new primary means all previous fingers left.
 drag.onpointerdown(pointer(5));expectMode(2);
 c.events.pointerup(pointer(2));expectMode(2);
 reel.onpointerdown(pointer(6));expectMode(1);
 c.events.pointercancel(pointer(6));expectMode(0);
 c.key('drag',true);reel.onpointerdown(pointer(7));expectMode(2);
 c.events.touchend({touches:[]});expectMode(2);
 c.key('drag',false);expectMode(0);
});
test('rapid button changes tolerate refused capture, off-button releases and late capture loss',async()=>{
 const c=client();await c.parts.go.onclick();
 const [drag,,reel]=c.buttons;
 for(const b of [drag,reel])b.setPointerCapture=()=>{throw Error('capture unavailable')};
 for(let i=0;i<8;i++){
  const first=i%2?drag:reel,second=i%2?reel:drag,e=pointer(8,'touch',false);
  first.onpointerdown(e);
  second.onpointerdown(e); // the device has reused the pointer ID
  first.onlostpointercapture({...e,target:first});
  second.onlostpointercapture({...e,target:first});
  c.step(50);assert.equal(c.game().mode,i%2?1:2);
  c.events[i%2?'pointerup':'pointercancel']({...e,target:c.parts.pause});
  c.step(50);assert.equal(c.game().mode,0);
 }
});
test('zero buttons only releases the mouse, and all touches ending clears a missed touch release',async()=>{
 const c=client();await c.parts.go.onclick();
 const [drag,power,reel]=c.buttons,g=c.game();
 const expectMode=n=>{c.step(50);assert.equal(g.mode,n)};
 const mouse=pointer(1,'mouse'),touch=pointer(2);
 reel.onpointerdown(mouse);expectMode(1);
 c.events.touchcancel({touches:[]});expectMode(1);
 c.events.pointermove({...mouse,buttons:0});expectMode(0);
 for(const type of ['touchend','touchcancel']){
  drag.onpointerdown(touch);
  c.events.pointermove({...touch,buttons:0});expectMode(2);
  c.events[type]({touches:[{}]});expectMode(2);
  c.events[type]({touches:[]});expectMode(0);
 }
 g.charge=g.config.cooldown;
 reel.onpointerdown(touch);
 power.onpointerdown(pointer(3,'touch',false));
 c.events.touchend({touches:[]});power.onclick({detail:1});expectMode(0);
 assert.equal(g.charge,g.config.cooldown);
 power.onpointerdown(pointer(4));c.events.pointerup(pointer(4));
 power.onclick({detail:1});expectMode(0);
 assert.ok(g.charge<g.config.cooldown);
});
for(const book of [false,true])test('outstanding v21 ticket: active time, pause, keyboard, touch and a retry after pagehide yield one confirmed batch, book='+book,async()=>{
 const c=client({issuedBeforeUpdate:true});
 if(book){c.hero().slots[0]='a6';c.hero().book=4}
 await c.parts.go.onclick();
 assert.equal(c.parts.clock.textContent,'02:00');
 assert.equal(c.parts.goal.textContent,'목표 6마리');
 c.step(1000);c.events.pagehide();assert.equal(c.mode(),'paused');
 assert.match(c.parts.label.textContent,/목표 6마리/);
 c.step(35000);assert.equal(c.mode(),'paused');
 c.open();await c.parts.go.onclick();assert.equal(c.parts.clock.textContent,'01:59');
 c.key('reel',true);
 const drag=c.buttons[0],event={button:0,pointerId:3,preventDefault(){}};
 let holding=false,passedAt=0;
 for(let t=1000;t<120000;t+=50){
  const need=['rush','warning'].includes(c.stage());
  const release=()=>holding?drag.onpointerup(event):c.key('reel',false);
  const hook=['드랙 놓고 사용','F 사용 가능'].includes(c.buttons[1].child.textContent);
  if(need!==holding||hook){
   release();
   if(hook){c.key('power',true);c.key('power',false)}
   if(need)drag.onpointerdown(event);else c.key('reel',true);
   holding=need;
  }
  if(!passedAt&&c.parts.goal.textContent==='목표 달성')passedAt=t;
  assert.equal(c.mode(),'running');
  c.step(50);
 }
 await next();
 assert.ok(passedAt>0&&passedAt<120000);
 assert.equal(c.mode(),'result');assert.equal(c.result().completed,true);
 assert.match(c.parts.label.textContent,/목표 6마리/);
 assert.equal(c.result().sixTicks*50,passedAt); // the 35 s pause is not timed
 const exact=new Date(passedAt).toISOString().slice(14,22);
 assert.ok(c.parts.p.textContent.includes('6마리 달성 시간 '+exact));
 const base=Math.max(...c.result().catches.map(f=>f.ultra?10:f.mega?5:f.champion?2:1));
 if(book){
  const bonus=1;
  assert.equal(c.hero().book,5);
  assert.equal(c.result().bookXp,bonus);
  assert.ok(c.parts.p.textContent.includes('경험치 +'+(base+bonus)+' (기본 +'+base+' · 도서 +'+bonus+')'));
 }else assert.ok(c.parts.p.textContent.includes('경험치 +'+base+' · 미정산 물고기'));
 const rows=c.parts['.ds-haul'].children;
 assert.equal(rows.length,c.result().count);
 for(const [i,fish] of c.result().catches.entries()){
  const [img,label]=rows[i].children;
  const grade=fish.ultra?'울트라급':fish.mega?'메가급':fish.champion?'챔피언':'';
  assert.equal(label.dataset.grade,grade);
  assert.equal(label.textContent,(grade?grade+' · ':'')+fish.name.replace(/피라냐$/,'돌돔'));
  assert.match(img.src,/rpg\/dark\/fish\/\d{3}\.webp/);
 }
 assert.equal(c.hero().fish.length,c.result().count);
 assert.equal(c.parts.score.textContent,c.result().count+'마리');
 assert.equal(c.saved.size,0);
 assert.deepEqual(c.calls,['start','start','darkFinish']);
 c.parts.go.onclick();assert.equal(c.closed(),c.result());
});
test('no controls times out without rewards and a paused trip may be forfeited',async()=>{
 for(const quit of [false,true]){
  const c=client();await c.parts.go.onclick();
  if(quit){c.step(16000);c.events.blur();c.parts.back.onclick();assert.equal(c.mode(),'confirm');c.parts.back.onclick()}
  else{c.step(119950);assert.equal(c.parts.clock.textContent,'00:01');assert.equal(c.calls.length,1);c.step(50)}
  await next();assert.equal(c.mode(),'result');assert.equal(c.result().abandoned,quit);
  assert.doesNotMatch(c.parts.p.textContent,/6마리 달성 시간/);
  assert.equal(c.result().completed,false);assert.equal(c.hero().fish.length,0);assert.equal(c.result().xp,0);
  if(!quit)assert.match(c.parts.p.textContent,/6마리 이상/);
  assert.deepEqual(c.calls,['start','darkFinish']);
 }
});
test('a short press between 20 Hz ticks registers once and does not override a new hold',async()=>{
 const c=client();await c.parts.go.onclick();
 const [drag,,reel]=c.buttons;
 const check=(ms,n)=>{c.step(ms);assert.equal(c.game().mode,n)};
 reel.onpointerdown(pointer(1));c.step(12);c.events.pointerup(pointer(1));
 check(38,1);check(50,0);
 drag.onpointerdown(pointer(2));c.step(16);c.events.pointerup(pointer(2));
 check(34,2);check(50,0);
 reel.onpointerdown(pointer(3));c.step(9);c.events.pointerup(pointer(3));
 drag.onpointerdown(pointer(4));check(41,2);c.events.pointerup(pointer(4));check(50,0);
 reel.onpointerdown(pointer(5));c.step(18);c.events.pointercancel(pointer(5));check(32,0);
});

test('Dark Sea uses standard first-person tackle with live tension, landing and hook charge',async()=>{
 let frame;
 const c=client({rigFrame:(ctx,w,h,t,pose,gear,angler,at,mouth)=>frame={gear,angler,at,mouth}});
 await c.parts.go.onclick();c.step(50);
 const g=c.game(),p=c.parts;
 assert.equal(frame.gear.spot,'darkSea');
 assert.equal(frame.angler.hero,'nami');assert.equal(frame.angler.rod,'rodS9High');
 assert.ok(Number.isFinite(frame.mouth.x)&&Number.isFinite(frame.mouth.y));
 assert.equal(p.landing.textContent,'0%');
 c.key('reel',true);c.step(1000);
 assert.equal(p.pressure.textContent,Math.round(g.tension)+'%');
 assert.equal(p.landing.textContent,Math.round((1-g.distance/g.initial)*100)+'%');
 assert.equal(c.buttons[1].child.textContent,Math.floor(g.charge*100/g.config.cooldown)+'%');
 assert.equal(c.buttons[2].dataset.key,'Space');
 assert.ok(p.distance.textContent.includes('회수'));
});

test('dark drag and winding follow touch handoff, pause and automatic retrieval',async()=>{
 let sound;
 const c=client({syncFightReelSounds:(pose,time,drag,wind)=>sound=pose?[drag,wind]:null});
 await c.parts.go.onclick();
 const [drag,,reel]=c.buttons;
 drag.onpointerdown(pointer(1));assert.deepEqual(sound,[true,false]);
 c.step(50);c.events.pointerup(pointer(1));assert.deepEqual(sound,[false,false]);
 reel.onpointerdown(pointer(2));assert.deepEqual(sound,[false,true]);
 c.events.blur();assert.equal(sound,null);
 c.parts.go.onclick();c.step(25);assert.deepEqual(sound,[false,false]);
 const g=c.game();
 g.critical={at:g.t,start:g.distance,total:10};c.step(50);
 assert.deepEqual(sound,[false,true]);
 c.parts.quit.onclick();assert.equal(sound,null);
});

test('dark target stays below the point where the line enters the sea throughout a rush',async()=>{
 for(const reduced of [false,true]){
  let y,contact;
  const c=client({reduced,fishFrame:(t,x,fy)=>y=fy,
   rigFrame:(_ctx,w,h,t,p,gear,a,at,end)=>{assert.equal(at,end);contact=at}});
  await c.parts.go.onclick();
  const g=c.game();
  g.rush=2;g.until=14;c.key('drag',true);
  for(let i=0;i<16;i++){
   c.step(50);
   assert.ok(y>contact.y&&contact.y>820*.38);
  }
 }
});
