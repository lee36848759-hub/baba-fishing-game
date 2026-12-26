'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

// Real timed engine and dialog with a controlled animation clock. Reloading the
// view drops only local UI state, just like a tab restored after a suspension.
function client({syncFightReelSounds,paint={},contact}={}){
 let now=0,frame,dialog,game,receipt,instance,rig,scene,fail=false;
 const saved=new Map(),events={},parts={},calls=[],sounds=[],bindings={reel:'Space',drag:'KeyD',power:'KeyF'};
 const canvas=new Proxy(paint,{get:(obj,key)=>obj[key]??(()=>{})});
 function node(){
  const active=new Set();
  return {style:{},dataset:{},children:[],textContent:'',active,
   classList:{toggle:(name,on)=>on?active.add(name):active.delete(name),remove:name=>active.delete(name)},
   clientWidth:390,clientHeight:844,getContext:()=>canvas,focus(){},setAttribute(){},
   addEventListener:(k,fn)=>events[k]=fn,append(...children){this.children.push(...children)},
   replaceChildren(){this.children=[]},querySelector(){return this.child??=node()},
   showModal(){this.open=true},close(){this.open=false}};
 }
 const document={createElement:node,addEventListener:(k,fn)=>events[k]=fn,body:{append(el){
  dialog=el;
  const input=['drag','power','reel'].map(key=>Object.assign(node(),{dataset:{input:key}}));
  for(const name of Object.keys(parts))delete parts[name];
  for(const [,part] of el.innerHTML.matchAll(/data-part="(\w+)"/g))parts[part]=Object.assign(node(),{dataset:{part}});
  el.querySelectorAll=q=>q==='[data-input]'?input:Object.values(parts);
  el.querySelector=q=>parts[q.match(/data-part="(\w+)"/)?.[1]]??(parts[q]??=node());
 }}};
 const context=vm.createContext({document,window:document,devicePixelRatio:1,matchMedia:()=>({matches:false}),
  Date:{now:()=>now},performance:{now:()=>now},crypto:globalThis.crypto,
  requestAnimationFrame:fn=>frame=fn,cancelAnimationFrame(){},
  BabaArt:{image:()=>({naturalWidth:500,naturalHeight:160})},FightRig:{prepareGear(){}},
  OceanScene:{draw:(_ctx,_w,_h,_t,opts)=>scene=opts},
  SailingShip:{guests:(_ctx,_w,_h,point)=>calls.push({action:'guest',point})},
  OceanFish:{url:name=>'rpg/ocean/'+name+'.webp',pose:()=>[.96,.5,270,1]},
  BABA:{shopImage:id=>'rpg/ocean/'+id+'.webp'}});
 for(const name of ['model','fish','fish-labels','dark/species','dark/engine','ocean/species','ocean/trial','dark/play']){
  vm.runInContext(readFileSync(join(__dirname,'../rpg',name+'.js'),'utf8'),context,{filename:name});
 }
 const {RPG,T,setup,waters,profiles}=vm.runInContext('({RPG,T:OceanTrial,setup:setupDarkTrip,waters,profiles})',context);
 const create=T.create;
 T.create=cfg=>game=create(cfg);
 const state=RPG.fresh();RPG.command(state,'create','nami');
 const hero=()=>RPG.current(state);
 Object.assign(hero(),{xp:RPG.xpForLevel(140),rod:'rodS9High',reel:'reelS9High',shirt:'whiteTee',stats:[52,60,0,27]});
 async function api(action,args){
  calls.push({action,...args});
  if(action==='start'){
   const ticket=state.trips[args.playId]??=RPG.roll(state,args.location,waters,profiles,()=>.375);
   return {catch:ticket,oceanBest:120};
  }
  if(fail){fail=false;throw Error('재접속 필요')}
  const result=T.settle(state,args.playId,args.trace,args.abandoned,()=>.8,args.endTick);
  return receipt={...result,oceanBest:Math.max(120,result.totalWeight)};
 }
 function reload(){
  instance=setup({storage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},
   api,member:()=>7,hero,bindings,quota(){},onClose(){},tone:cue=>sounds.push(cue),vibrate(){},
   oceanBest:()=>110,fishingGear:(angler,spot)=>({angler,spot}),animateRodMotion(){},
   syncFightReelSounds,
   paintFirstPerson:(_c,_w,_h,_t,_p,gear,angler,at,end)=>{rig=gear;contact?.(at,end)}});
 }
 reload();
 return {T,RPG,hero,parts,events,saved,calls,sounds,reload,document,open:spot=>instance.open(spot),
  play:()=>game,mode:()=>dialog.dataset.state,rig:()=>rig,scene:()=>scene,receipt:()=>receipt,
  step(ms){now+=ms;frame(now)},fail(){fail=true},
  key(k,down){events[down?'keydown':'keyup']({code:bindings[k],preventDefault(){}})}};
}

test('ocean switches without lifting the reel key and releases inactive keys silently',async()=>{
 const c=client();c.open('oceanLight');await c.parts.go.onclick();
 const tick=mode=>{c.step(50);assert.equal(c.play().mode,mode)};
 c.key('reel',true);tick(1);
 c.key('drag',true);tick(2);
 c.key('drag',false);tick(1);
 c.key('drag',true);c.key('reel',false);tick(2);
 c.key('drag',false);tick(0);
});
test('the ocean start button and guest follow event changes while the dialog stays open',()=>{
 const c=client();
 c.RPG.bungmanLocation=()=>null;
 c.open('oceanLight');
 assert.equal(c.parts.go.textContent,'출조 시작 · 1회');
 c.RPG.bungmanLocation=()=>'oceanLight';
 c.step(100);
 assert.match(c.parts.go.textContent,/벙맨.*무료.*2배/);
 assert.equal(c.calls[0].point,'oceanLight');
 c.RPG.bungmanLocation=()=>null;
 c.step(100);
 assert.equal(c.parts.go.textContent,'출조 시작 · 1회');
 assert.equal(c.calls.length,1);
});

test('ocean plays drag and winding from the first hold and silences both on exit or missed turns',async()=>{
 let sound;
 const c=client({syncFightReelSounds:(pose,time,drag,wind)=>sound=pose?[drag,wind]:null});
 c.open('oceanLight');await c.parts.go.onclick();
 c.key('drag',true);assert.deepEqual(sound,[true,false]);
 c.key('drag',false);c.key('reel',true);assert.deepEqual(sound,[false,true]);
 const g=c.play();
 g.nextTurn=20;g.reelMiss=true;c.step(50);assert.deepEqual(sound,[false,false]);
 g.reelMiss=false;c.step(50);assert.deepEqual(sound,[false,true]);
 c.parts.pause.onclick();assert.equal(sound,null);
 c.parts.go.onclick();c.step(25);assert.deepEqual(sound,[false,false]);
 g.rush=g.t+1;g.until=g.rush+10;c.step(50);assert.deepEqual(sound,[true,false]);
 c.parts.quit.onclick();assert.equal(sound,null);
 c.parts.back.onclick();await flush();assert.equal(sound,null);
});

test('the ocean target dives beneath the line entry point, with water visible across its body',async()=>{
 let y,entry,clip,alpha;
 const paint={rect:(x,top)=>clip=top,translate:(x,cy)=>y=cy,drawImage:()=>alpha=paint.globalAlpha};
 const c=client({paint,contact:(at,end)=>{assert.equal(at,end);entry=at}});
 c.open('oceanLight');await c.parts.go.onclick();
 const g=c.play();g.rush=2;g.until=14;c.key('drag',true);
 for(let i=0;i<16;i++){
  c.step(50);
  assert.equal(clip,entry.y);assert.ok(y>entry.y&&entry.y>844*.281);
  assert.ok(alpha>0&&alpha<.7);
 }
});

test('one dialog can switch between dark and ocean, with two live wave windows and a frozen pause',async()=>{
 const c=client(),p=c.parts;
 c.open();assert.match(p.p.textContent,/2분/);p.back.onclick();
 c.open('oceanLight');assert.match(p.p.textContent,/90초 안에 5마리/);
 assert.match(p.p.textContent,/챔피언 82% · 메가급 15% · 울트라급 3%/);
 assert.match(p.p.textContent,/잊혀진 낚시도서.*출조 성공 시 2마리만 누적.*일반 낚시.*5마리마다 추가 경험치/);
 assert.match(p.p.textContent,/110.00 kg/);assert.equal(c.calls.length,0);
 await p.go.onclick();
 assert.equal(c.calls[0].location,'oceanLight');assert.equal(c.calls[0].darkRules,c.T.rules);
 assert.ok(!p.pause.hidden);assert.equal(p.clock.textContent,'01:30');
 assert.equal(p.best.textContent,'120.00 kg');
 c.events.cancel({preventDefault(){}});assert.equal(c.mode(),'paused');
 c.step(8000);assert.equal(c.play().t,0);
 p.go.onclick();assert.equal(c.mode(),'running');
 c.step(29950);assert.equal(p.wave.hidden,true);
 assert.equal(c.rig().spot,'oceanLight');assert.equal(c.rig().angler.hero,'nami');
 for(const ms of [50,22000]){
  c.step(ms);assert.equal(p.wave.hidden,false);assert.equal(c.scene().wave,true);
  assert.match(p.wave.textContent,/빛의 물결!.*8초/);
  c.step(8000);assert.equal(p.wave.hidden,true);assert.equal(c.scene().wave,false);
 }
 assert.equal(c.sounds.filter(cue=>cue==='biteEcho').length,2);
 c.step(22000);await flush();
 assert.equal(c.receipt().completed,false);assert.equal(c.receipt().xp,0);
 assert.match(p.p.textContent,/기록과 보상이 없습니다/);
 p.go.onclick();c.open();assert.ok(!p.pause.hidden);assert.equal(p.stats.hidden,true);
});

test('ocean receipt shows the actual mirror-reduced charge on each piece after an early quit',async()=>{
 const c=client(),p=c.parts,hero=c.hero();
 hero.slots[0]='queenMirror_10_30';
 hero.jig='lureJig';
 hero.bag[hero.slots[0]]=1;
 hero.condition={rod:1.1,reel:95};
 c.open('oceanLight');await p.go.onclick();
 c.step(50);p.quit.onclick();p.back.onclick();await flush();
 assert.equal(c.receipt().championWear,3);
 assert.equal(c.receipt().rodWear,.4);
 assert.equal(c.receipt().reelWear,2.1);
 assert.match(p.p.textContent,/로드 −0\.4 · 릴 −2\.1/);
});

test('successful timed catch uses server-confirmed total, top-two XP and a new monthly record',async()=>{
 const c=client(),p=c.parts;
 c.open('oceanLight');await p.go.onclick();
 while(c.mode()==='running'){
  const g=c.play(),stage=c.T.stage(g);
  const hook=g.charge>=g.config.cooldown&&!g.wait&&!g.critical;
  const control=hook?'power':['rush','warning'].includes(stage)?'drag':'reel';
  c.key(control,true);c.step(50);c.key(control,false);
 }
 await flush();
 const result=c.receipt();
 assert.equal(result.completed,true);assert.ok(result.count>=5);
 assert.equal(result.totalWeight,c.T.weight(c.play().caught));
 assert.equal(result.xp,c.T.rewardXp(c.play().caught)+result.bookXp);
 assert.equal(p.score.active.has('ready'),true);assert.equal(p.goal.textContent,'목표 달성');
 assert.equal(p.xp.textContent,'+'+c.T.rewardXp(c.play().caught));
 assert.match(p.h2.textContent,/신기록/);assert.ok(p.p.textContent.includes(p.total.textContent));
 const rows=p['.ds-haul'].children;
 assert.equal(rows.length,result.count);assert.match(rows[0].children[0].src,/rpg\/ocean/);
 assert.match(rows[0].children[2].textContent,/ kg$/);
 assert.equal(c.calls[1].action,'oceanFinish');assert.equal(c.calls[1].endTick,c.T.ticks);
 assert.equal(c.saved.size,0);
});

test('background time pauses, held input ends, and retries never issue a new ticket',async()=>{
 const c=client(),p=c.parts;
 c.open('oceanLight');await p.go.onclick();c.key('reel',true);c.step(1000);
 c.document.hidden=true;c.events.visibilitychange();c.events.pagehide();
 assert.ok(c.saved.has('baba.oceanLight.7.nami'));
 c.step(31000);c.document.hidden=false;c.reload();c.open('oceanLight');
 assert.equal(c.mode(),'resume');await p.go.onclick();
 assert.equal(p.clock.textContent,'01:29');c.step(50);assert.equal(c.play().mode,0);
 c.fail();c.step(88950);await flush();
 assert.equal(c.mode(),'error');assert.deepEqual(Array.from(c.calls[2].trace,x=>[...x]),[[0,1],[20,0]]);
 c.reload();c.open('oceanLight');assert.equal(c.mode(),'resume');await p.go.onclick();
 assert.equal(c.mode(),'result');assert.equal(c.saved.size,0);
 assert.deepEqual(c.calls.map(c=>c.action),['start','start','oceanFinish','oceanFinish']);
 assert.equal(new Set(c.calls.map(c=>c.playId)).size,1);
});

test('pause and quit confirmation both preserve remaining time, then forfeit even a winning haul',async()=>{
 const c=client(),p=c.parts;
 c.open('oceanLight');await p.go.onclick();
 while(c.mode()==='running'&&c.play().caught.length<5){
  const g=c.play(),hook=g.charge>=g.config.cooldown&&!g.wait&&!g.critical;
  const action=hook?'power':['rush','warning'].includes(c.T.stage(g))?'drag':'reel';
  c.key(action,true);c.step(50);c.key(action,false);
 }
 const g=c.play(),tick=g.t;
 assert.ok(tick<c.T.ticks&&g.caught.length>=5);
 p.pause.onclick();c.step(120000);assert.equal(c.mode(),'paused');
 p.go.onclick();assert.equal(c.play().t,tick);assert.equal(c.mode(),'running');
 p.quit.onclick();assert.equal(c.mode(),'confirm');c.step(5000);
 p.go.onclick();assert.equal(c.mode(),'running');assert.equal(c.play().t,tick);
 c.step(50);p.quit.onclick();p.back.onclick();await flush();
 assert.equal(c.mode(),'result');assert.match(p.label.textContent,/출조 포기/);
 assert.equal(c.calls.length,2);assert.equal(c.calls[1].action,'oceanFinish');
 assert.equal(c.calls[1].abandoned,true);assert.equal(c.calls[1].endTick,tick+1);
 assert.equal(c.receipt().completed,false);assert.equal(c.receipt().xp,0);
 assert.equal(c.receipt().totalWeight,0);assert.equal(c.saved.size,0);
});
