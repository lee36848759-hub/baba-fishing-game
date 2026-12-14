const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
const order=Array.from(html.matchAll(/<script src="(rpg\/(?:model|fish|dark\/\w+)\.js)\?/g),m=>m[1]);
const next=()=>new Promise(resolve=>setImmediate(resolve));

function client(){
 let now=0,frame,dialog,response,settled;
 const saved=new Map(),calls=[],events={},parts={},keys={reel:'Space',drag:'KeyD',power:'KeyF'};
 const fakeContext=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]||(()=>{})});
 function element(){
  const el={style:{},dataset:{},classList:{toggle(){},remove(){}},textContent:'',setAttribute(){},
   getContext:()=>fakeContext,clientWidth:380,clientHeight:820,setPointerCapture(){},focus(){},
   append(){},replaceChildren(){},showModal(){this.open=true},close(){this.open=false},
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
 const context=vm.createContext({document,window:document,performance:{now:()=>now},crypto:globalThis.crypto,
  devicePixelRatio:1,matchMedia:()=>({matches:false}),requestAnimationFrame:cb=>frame=cb,cancelAnimationFrame(){},
  sessionStorage:{getItem:key=>saved.get(key),setItem:(k,v)=>saved.set(k,v),removeItem:key=>saved.delete(key)}});
 for(const file of order)vm.runInContext(read(file),context,{filename:file});
 const {RPG,T,profiles,waters,setup}=vm.runInContext('({RPG,T:DarkTrial,profiles,waters,setup:setupDarkTrip})',context);
 vm.runInContext('DarkSea.draw=()=>{}; DarkSea.fish=()=>{};',context);
 const state=RPG.fresh();RPG.command(state,'create','nami');
 const hero=()=>RPG.current(state);hero().xp=RPG.xpForLevel(97);
 const api=async(action,args)=>{
  calls.push(action);
  if(action==='start'){
   assert.equal(args.location,'darkSea');
   const fish=state.trips[args.playId]??=RPG.roll(state,'darkSea',waters,profiles,()=>.375);
   return {catch:fish};
  }
  assert.equal(action,'darkFinish');
  response=T.settle(state,args.playId,args.trace,args.abandoned);
  return response;
 };
 function open(){
  setup({member:()=>1,api,hero,bindings:keys,quota(){},onClose:result=>settled=result,tone(){},vibrate(){}}).open();
 }
 open();
 return {hero,calls,parts,buttons,saved,events,open,mode:()=>dialog.dataset.state,stage:()=>dialog.dataset.stage,
   result:()=>response,closed:()=>settled,step(ms){now+=ms;frame(now)},
   key(name,down){events[down?'keydown':'keyup']({code:keys[name],preventDefault(){}})}};
}

test('page wires up the dialog and defers spending until confirmation',()=>{
 assert.deepEqual(order,['rpg/model.js','rpg/fish.js','rpg/dark/species.js','rpg/dark/engine.js','rpg/dark/sea.js','rpg/dark/play.js']);
 assert.match(html,/spot==='darkSea'&&RPG.level\(hero\)<97/);
 assert.match(html,/spot==='darkSea'\)\{darkPoint.open\(\);return/);
 const c=client();c.parts.back.onclick();assert.deepEqual(c.calls,[]);
});
test('active time, pause, keyboard, touch and a retry after pagehide yield one confirmed batch',async()=>{
 const c=client();await c.parts.go.onclick();
 assert.equal(c.parts.clock.textContent,'02:00');
 c.step(1000);c.events.pagehide();assert.equal(c.mode(),'paused');
 c.step(35000);assert.equal(c.mode(),'paused');
 c.open();await c.parts.go.onclick();assert.equal(c.parts.clock.textContent,'01:59');
 c.key('reel',true);
 const drag=c.buttons[0],event={button:0,pointerId:3,preventDefault(){}};
 let holding=false,passedAt=0;
 for(let t=1000;t<120000;t+=50){
  const need=['rush','warning'].includes(c.stage());
  if(need!==holding){if(need)drag.onpointerdown(event);else drag.onpointerup(event);holding=need}
  if(c.buttons[1].child.textContent.includes('사용 가능')){c.key('power',true);c.key('power',false)}
  if(!passedAt&&c.parts.goal.textContent==='목표 달성')passedAt=t;
  assert.equal(c.mode(),'running');
  c.step(50);
 }
 await next();
 assert.ok(passedAt>0&&passedAt<120000);
 assert.equal(c.mode(),'result');assert.equal(c.result().completed,true);
 assert.equal(c.hero().fish.length,c.result().count);
 assert.equal(c.parts.score.textContent,c.result().count+'마리');
 assert.equal(c.saved.size,0);
 assert.deepEqual(c.calls,['start','start','darkFinish']);
 c.parts.go.onclick();assert.equal(c.closed(),c.result());
});
test('no controls times out without rewards and a paused trip may be forfeited',async()=>{
 for(const quit of [false,true]){
  const c=client();await c.parts.go.onclick();
  if(quit){c.step(16000);c.events.blur();c.parts.back.onclick()}
  else{c.step(119950);assert.equal(c.parts.clock.textContent,'00:01');assert.equal(c.calls.length,1);c.step(50)}
  await next();assert.equal(c.mode(),'result');assert.equal(c.result().abandoned,quit);
  assert.equal(c.result().completed,false);assert.equal(c.hero().fish.length,0);assert.equal(c.result().xp,0);
  assert.deepEqual(c.calls,['start','darkFinish']);
 }
});
