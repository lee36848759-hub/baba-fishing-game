'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

// Keep the actual view, transport and 20 Hz engine together. Stubbing control()
// would hide a mismatch between the view's touch owners and the simulated grip.
const source=['model','fish','dark/species','dark/engine','raid/contest-engine','raid/contest-view','raid/contest']
 .map(file=>readFileSync(join(__dirname,'..','rpg',file+'.js'),'utf8')).join('\n');

class Element{
 constructor(){
  this.dataset={};this.style={};this.children=[];this.listeners={};this.hidden=false;
  this.classList={add(){},remove(){},toggle(){}};
 }
 addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)}
 dispatch(type,e){
  e.currentTarget=this;
  this['on'+type]?.(e);
  for(const fn of this.listeners[type]||[])fn(e);
 }
 set innerHTML(html){
  this.nodes={};
  for(const [,kind,key,tail] of html.matchAll(/data-(cv|key|join|ranking)="([^"]+)"([^>]*)/g)){
   const node=new Element();
   node.dataset[kind]=key;node.hidden=tail.includes('hidden');
   (this.nodes['[data-'+kind+']']??=[]).push(node);
  }
 }
 querySelectorAll(selector){return this.nodes[selector]||[]}
 setAttribute(k,v){this[k]=v}
 removeAttribute(k){delete this[k]}
 toggleAttribute(k,v){this[k]=v}
 append(...items){this.children.push(...items)}
 setPointerCapture(){}
 showModal(){this.open=true}
 focus(){}
}

async function match(mode,bindings={},{necklace=false,manualSoul=false}={}){
 const window=new Element(),document=new Element(),entry=new Element();
 document.body=new Element();document.createElement=()=>new Element();
 let time=0,nextFrame,game;
 const {engine,setup}=vm.runInNewContext(source+';({engine:ContestEngine,setup:setupContest})',{
  window,document,performance:{now:()=>time},sessionStorage:{getItem(){},setItem(){},removeItem(){}},
  requestAnimationFrame(fn){nextFrame=fn;return 1},cancelAnimationFrame(){nextFrame=null},
  setTimeout(){},clearTimeout(){}
 });
 const config=engine.make(mode,10,0);
 if(necklace)config.angler.slots[0]='soulNecklace';
 if(manualSoul)Object.assign(config,{rules:17,cupRules:4});
 const room={id:'match',state:'playing',seat:0,mode,start:0,end:config.ticks*1000/engine.rate,config,
  players:['A','B','C','D'].map((name,seat)=>({name,seat}))};
 setup({entry,bindings,hero:()=>config.angler,fishImage:()=>'',drawFishing(canvas,g){game=g},
  request:async()=>({ok:true,now:0,room})});
 entry.onclick();await new Promise(resolve=>setImmediate(resolve));
 const dialog=document.body.children[0];
 const nodes=kind=>Object.fromEntries(dialog.querySelectorAll('[data-'+kind+']').map(el=>[el.dataset[kind],el]));
 const buttons=nodes('key'),ui=nodes('cv');
 function frame(ms=1000/engine.rate){
  time+=ms;
  const fn=nextFrame;nextFrame=null;
  assert.ok(fn,'animation loop is still running');
  fn(time);
 }
 function touch(type,key,pointerId,isPrimary=true,outside=false,pointerType='touch'){
  const target=outside?document.body:buttons[key];
  const event={type,target,pointerId,isPrimary,button:0,pointerType,
   buttons:type==='pointerdown'?1:0,preventDefault(){},stopPropagation(){}};
  for(const el of [window,document,target])el.dispatch(type,event);
 }
 const fingers=(type,changedTouches,touches)=>window.dispatch(type,{type,changedTouches,touches});
 function key(code,down,repeat=false){
  dialog.dispatch(down?'keydown':'keyup',{code,repeat,preventDefault(){},stopPropagation(){}});
 }
 return {engine,game,ui,buttons,frame,touch,fingers,key,blur:()=>window.dispatch('blur',{}),elapse:ms=>time+=ms};
}

for(const mode of ['bingo','count']){
 test(mode+' samples a desktop tap once between ticks and ignores cancellations',async()=>{
  const {game,frame,key,touch,blur}=await match(mode,{reel:'Space',drag:'KeyD',power:'KeyF'});
  const tick=n=>{frame();assert.equal(game.mode,n)};
  const mouse=type=>touch(type,'drag',1,true,false,'mouse');
  key('Space',true);key('Space',false);tick(1);tick(0);
  mouse('pointerdown');mouse('pointerup');tick(2);tick(0);
  mouse('pointerdown');mouse('pointercancel');tick(0);
  key('Space',true);key('Space',false);blur();tick(0);
  key('KeyD',true);key('KeyD',false);key('Space',true);tick(1);key('Space',false);tick(0);
 });
 test(mode+' uses the live keyboard cooldown between rendered frames',async()=>{
  const {game,frame,key,buttons,elapse}=await match(mode,{reel:'Space',power:'KeyF'});
  game.charge=game.config.cooldown-1;
  key('Space',true);elapse(50);assert.ok(buttons.power.disabled);
  key('KeyF',true);key('KeyF',false);frame();
  assert.ok(game.charge<game.config.cooldown);assert.equal(game.mode,0);
  frame();assert.equal(game.mode,1);
 });
 test(mode+' follows the newest valid key, resumes holds and forgets them on gaps or blur',async()=>{
  const {game,frame,key,blur}=await match(mode,{reel:'Space',drag:'KeyD',power:'KeyF'});
  const tick=n=>{frame();assert.equal(game.mode,n)};
  key('KeyD',true);tick(2);key('Space',true);tick(1);
  key('KeyD',true,true);tick(1);key('Space',false);tick(2);
  key('Space',true);key('KeyD',false);tick(1);
  key('KeyD',true);tick(2);blur();key('KeyD',false);tick(0);
  key('Space',true);key('KeyD',true);frame(1250);key('KeyD',false);tick(0);
 });
 test(mode+' manual tickets keep one action per tick and never queue invalid or repeated keyboard hooks',async()=>{
  const {game,frame,key,engine,buttons,ui}=await match(mode,{reel:'Space',drag:'ArrowUp',power:'KeyH'},{necklace:true,manualSoul:true});
  game.charge=game.config.cooldown-1;
  assert.equal(buttons.soul.hidden,false);assert.equal(ui.soulStatus.hidden,true);
  const ticks=[],step=engine.step;
  engine.step=(g,bits)=>{ticks.push(bits);step(g,bits)};
  key('Space',true);key('KeyH',true);frame();
  key('KeyH',true,true);frame();key('KeyH',false);
  assert.equal(game.charge,game.config.cooldown);
  key('ArrowUp',true);frame();
  key('Digit1',true);key('Digit1',false);
  key('KeyH',true);frame();key('KeyH',false);
  assert.equal(game.soul.attempts,1);assert.equal(game.charge,game.config.cooldown);
  frame();key('KeyH',true);key('KeyH',false);frame();frame();
  assert.ok(game.charge<game.config.cooldown);
  key('ArrowUp',false);frame();key('Space',false);frame();
  assert.deepEqual(ticks,[1,1,2,8,2,4,2,1,0]);
 });
 test(mode+' automatic soul drain ignores key 1 and taps and shows both fast results without a skill pulse',async()=>{
  const {game,frame,key,touch,engine,buttons,ui}=await match(mode,{drag:'ArrowUp'},{necklace:true});
  assert.ok(buttons.soul.hidden&&buttons.soul.disabled);
  assert.equal(ui.soulStatus.hidden,false);
  assert.match(ui.soulStatus.textContent,/자동 흡수.*내 체력 70% 이하/);
  const ticks=[],step=engine.step;
  engine.step=(g,bits)=>{ticks.push(bits);step(g,bits)};
  key('ArrowUp',true);key('Digit1',true);key('Digit1',false);
  touch('pointerdown','soul',3);buttons.soul.onclick({detail:0});frame();
  assert.equal(game.mode,2);assert.equal(game.soul.attempts,2);
  key('ArrowUp',false);game.health=.7*game.maxHealth;game.seed=1000;frame();
  assert.match(ui.soulStatus.textContent,/실패/);
  game.seed=0;frame(250);
  assert.match(ui.soulStatus.textContent,/실패 → 성공.*MAX 50%/);
  assert.equal(ui.effect.textContent,'영혼 흡수 성공 · MAX 50%');
  assert.equal(game.soul.attempts,0);
  assert.deepEqual(ticks,[2,0,0,0,0,0,0]);
  frame(1000);
  assert.equal(ui.soulStatus.textContent,'자동 흡수 · MAX 50%');
 });
}

test('after the first bingo line a lost multitouch release and a long frame do not lock reel or drag',async()=>{
 const {engine,game,ui,buttons,frame,touch}=await match('bingo');
 let active='',id=0;
 // Play to a real line rather than injecting a score or depending on its time.
 while(game.t<game.config.ticks&&game.completedAt==null){
  if(engine.score(game).lines===1&&engine.stage(game)==='reel'&&!buttons.power.disabled)break;
  const next=['rush','warning'].includes(engine.stage(game))?'drag':'reel';
  if(next!==active){
   if(active)touch('pointerup',active,id);
   active=next;touch('pointerdown',active,++id);
  }
  frame();
 }
 assert.equal(engine.score(game).lines,1);
 touch('pointerup',active,id);
 ui.bingoToggle.onclick();
 assert.equal(ui.card.hidden,false);
 touch('pointerdown','drag',++id);frame();assert.equal(game.mode,2);
 touch('pointerdown','reel',++id,false);frame();
 // Both fingers lifted, but the webview delivered no end events.
 frame(1250);
 assert.equal(game.mode,0);
 for(const [key,mode] of [['drag',2],['reel',1]]){
  touch('pointerdown',key,++id);frame();
  assert.equal(game.mode,mode,key+' responds to a new finger');
  touch('pointerup',key,id);frame();assert.equal(game.mode,0);
 }
 assert.equal(buttons.power.disabled,false);
 touch('pointerdown','power',++id);touch('pointerup','power',id);frame();
 assert.ok(game.charge<game.config.cooldown,'a quick hook tap consumes its charge');
 ui.bingoToggle.onclick();assert.equal(ui.card.hidden,true);
});

test('touch controls survive failed capture and release outside the originating button',async()=>{
 const {game,buttons,frame,touch}=await match('count');
 for(const [key,mode,end] of [['reel',1,'pointerup'],['drag',2,'pointercancel']]){
  buttons[key].setPointerCapture=()=>{throw Error('pointer capture unavailable')};
  touch('pointerdown',key,9);frame();assert.equal(game.mode,mode);
  touch(end,key,9,true,true);frame();
  assert.equal(game.mode,0,'global '+end+' releases '+key);
 }
});

test('a cancelled hold can immediately reuse its pointer ID for the other control',async()=>{
 const {game,frame,touch}=await match('bingo');
 touch('pointerdown','drag',3);frame();assert.equal(game.mode,2);
 touch('pointercancel','drag',3);frame();assert.equal(game.mode,0);
 touch('pointerdown','reel',3);frame();assert.equal(game.mode,1);
 touch('lostpointercapture','reel',3);frame();assert.equal(game.mode,0);
});

for(const mode of ['bingo','count']){
 test(mode+' uses live WebView touches when either pointerup is missing',async()=>{
  const {game,frame,touch,buttons,fingers}=await match(mode);
  game.charge=game.config.cooldown;frame();
  const first={identifier:90,target:buttons.drag},second={identifier:77,target:buttons.power};
  function overlap(){
   touch('pointerdown','drag',1);fingers('touchstart',[first],[first]);
   touch('pointerdown','power',2,false);fingers('touchstart',[second],[first,second]);
   frame();assert.equal(game.mode,2);
  }
  overlap();
  fingers('touchend',[second],[first]);
  touch('pointerup','drag',1);frame();
  assert.equal(game.mode,0);assert.equal(game.charge,game.config.cooldown);
  overlap();fingers('touchcancel',[first],[second]);
  touch('pointerup','power',2,false);frame();
  assert.equal(game.mode,0);assert.equal(game.charge,game.config.cooldown);
  overlap();fingers('touchend',[first,second],[]);frame();
  assert.equal(game.mode,0);assert.equal(game.charge,game.config.cooldown);
  overlap();fingers('touchend',[first],[second]);frame();
  assert.equal(game.mode,0);assert.ok(game.charge<game.config.cooldown);
  fingers('touchend',[second],[]);
  touch('pointerup','drag',1);touch('pointerup','power',2,false);
  frame();assert.equal(game.mode,0);
 });
 test(mode+' transfers a held second touch only after the first finger lifts',async()=>{
  const {game,frame,touch,buttons}=await match(mode);
  game.charge=game.config.cooldown;frame();assert.equal(buttons.power.disabled,false);
  touch('pointerdown','reel',1);
  touch('pointerdown','drag',2,false);frame();assert.equal(game.mode,1);
  touch('pointerup','reel',1,true,true);frame();assert.equal(game.mode,2);
  touch('pointerdown','reel',3,false);frame();assert.equal(game.mode,2);
  touch('pointerup','drag',2,false);frame();assert.equal(game.mode,1);
  touch('pointerdown','drag',4,false);touch('pointerup','reel',3,false);
  touch('pointerdown','power',5,false);frame();assert.equal(game.mode,2);
  assert.equal(game.charge,game.config.cooldown);
  touch('pointerup','drag',4,false);frame();
  assert.equal(game.mode,0);assert.ok(game.charge<game.config.cooldown);
  touch('pointerup','power',5,false);
  frame();assert.equal(game.mode,0);
 });
 test(mode+' hands a quick power hook to a held drag on separate 50 ms ticks',async()=>{
  const {engine,game,frame,touch}=await match(mode);
  game.charge=game.config.cooldown;frame();
  const ticks=[],step=engine.step;
  engine.step=(g,bits)=>{ticks.push(bits);step(g,bits)};
  touch('pointerdown','power',1);
  touch('pointerdown','drag',2,false);
  touch('pointerup','power',1);
  frame();assert.ok(game.charge<game.config.cooldown);
  frame();assert.equal(game.mode,2);
  touch('pointerup','drag',2,false);frame();
  assert.deepEqual(ticks,[4,2,0],'power only, then drag only, then release');
 });
 test(mode+' never fires a dropped or interrupted handoff or a hook held through recharge',async()=>{
  const {game,frame,touch,buttons}=await match(mode);
  game.charge=game.config.cooldown-1;
  touch('pointerdown','drag',1);
  assert.equal(buttons.power.disabled,true);
  touch('pointerdown','power',2,false);frame();
  touch('pointerup','drag',1);frame();
  assert.equal(game.mode,0);assert.equal(buttons.power.disabled,false);
  touch('pointerup','power',2,false);
  for(const [event,key] of [['pointerup','power'],['pointercancel','power'],['lostpointercapture','power'],
                            ['pointercancel','drag'],['lostpointercapture','drag']]){
   touch('pointerdown','drag',1);touch('pointerdown','power',2,false);
   frame();assert.equal(game.mode,2);
   touch(event,key,key==='drag'?1:2,key==='drag');
   touch('pointerup','drag',1);touch('pointerup','power',2,false);
   frame();assert.equal(game.mode,0);assert.equal(game.charge,game.config.cooldown);
  }
 });
}

for(const mode of ['bingo','count'])test(mode+' follows the regular fight layout and shows the player’s own key bindings',async()=>{
 const {ui,game,frame,buttons,touch}=await match(mode,{power:'KeyH',drag:'ArrowLeft',reel:'Space'});
 assert.deepEqual(Object.keys(buttons),['soul','power','drag','reel']);
 assert.equal(buttons.soul.hidden,true);
 assert.equal(ui.soulStatus.hidden,true);
 assert.equal(buttons.power.dataset.shortcut,'H');
 assert.equal(buttons.drag.dataset.shortcut,'←');
 assert.equal(buttons.reel.dataset.shortcut,'Space');
 assert.equal(buttons.drag['aria-keyshortcuts'],'ArrowLeft');
 assert.equal(ui.bingoToggle.hidden,mode!=='bingo');
 assert.equal(ui.haul.hidden,mode==='bingo');
 const readouts=()=>{
  const landing=1-game.distance/game.initial;
  assert.equal(ui.progress.textContent,Math.round(100*Math.max(0,Math.min(1,landing)))+'%');
  assert.equal(ui.pressure.textContent,Math.round(game.tension)+'%');
  assert.equal(ui.distance.textContent,game.distance.toFixed(1)+'m');
  assert.equal(ui.energy.textContent,Math.ceil(game.energy)+'%');
 };
 readouts();
 touch('pointerdown','reel',1);frame(200);readouts();
 touch('pointerup','reel',1);
 if(!buttons.power.disabled){touch('pointerdown','power',2);touch('pointerup','power',2);frame()}
 assert.equal(ui.power.textContent,Math.floor(100*game.charge/game.config.cooldown)+'%');
});
