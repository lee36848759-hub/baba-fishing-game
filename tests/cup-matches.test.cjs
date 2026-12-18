'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=readFileSync(join(__dirname,'../rpg/raid/cup-matches.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function element(){
 return {children:[],dataset:{},attrs:{},value:'',
  append(...nodes){for(const n of nodes){n.remove();n.parent=this;this.children.push(n)}},
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null},
  get childElementCount(){return this.children.length},
  set textContent(s){this.value=s;this.children=[]},
  get textContent(){return this.value+this.children.map(n=>n.textContent).join('')},
  setAttribute(k,v){this.attrs[k]=v},scrollIntoView(){}};
}
function setup(){
 let time=0,visible=true;
 const calls=[],events={},timers=new Set(),home=element();
 const document={hidden:false,createElement:element,addEventListener:(k,f)=>events[k]=f};
 const init=vm.runInNewContext(source+';createCupMatches',{window:document,document,performance:{now:()=>time},
  setInterval(fn,delay){assert.equal(delay,1000);timers.add(fn);return fn},clearInterval(fn){timers.delete(fn)}});
 const matches=init({home,homeVisible:()=>visible,request(payload){
  assert.equal(JSON.stringify(payload),'{"op":"matches"}');
  return new Promise((resolve,reject)=>calls.push({resolve,reject}));
 }});
 const [toggle,panel]=home.children;
 return {toggle,panel,matches,calls,timers,events,document,refresh:panel.children[0].children[1],
  hideHome(){visible=false},tick(n=1){for(let i=0;i<n;i++){time+=1000;for(const f of timers)f()}}};
}
const snapshot={now:9000,rooms:[
 {mode:'bingo',state:'playing',start:3000,end:75000,players:[
  {name:'낚시왕',state:'playing',mine:true,rank:3,lines:2},{name:'파도',state:'forfeit'}]},
 {mode:'count',state:'waiting',players:[{name:'노을',state:'waiting'}]}
]};
test('a collapsed panel is idle, and server time advances locally between read-only snapshots',async()=>{
 const c=setup();
 c.tick(30);assert.equal(c.calls.length,0);
 c.toggle.onclick();assert.equal(c.toggle.attrs['aria-expanded'],'true');
 c.calls[0].resolve(snapshot);await flush();
 assert.match(c.panel.textContent,/빙고전.*01:06.*나 · 낚시왕경기 중.*파도기권.*마릿수전.*1 \/ 4명.*노을매칭 대기/);
 assert.doesNotMatch(c.panel.textContent,/3위|2줄/);
 c.tick(9);assert.match(c.panel.textContent,/00:57/);assert.equal(c.calls.length,1);
 c.tick(1);assert.equal(c.calls.length,2);c.tick(20);assert.equal(c.calls.length,2);
 c.toggle.onclick();assert.equal(c.timers.size,0);
 c.calls[1].resolve(snapshot);await flush();
 assert.ok(c.panel.hidden);assert.doesNotMatch(c.panel.textContent,/낚시왕/);
});
test('moving to the queue or starting a game discards stale results and stops requests',async()=>{
 const c=setup(),lobby=element();
 c.toggle.onclick();c.matches.place(lobby);assert.equal(c.timers.size,0);
 c.toggle.onclick();c.calls[1].resolve({now:10000,rooms:[]});await flush();
 c.calls[0].resolve(snapshot);await flush();
 assert.match(c.panel.textContent,/없습니다/);
 c.refresh.onclick();c.matches.place(null);c.calls[2].resolve(snapshot);await flush();
 c.tick(60);assert.equal(c.calls.length,3);assert.equal(c.timers.size,0);assert.equal(lobby.childElementCount,0);
 c.matches.place();assert.ok(c.panel.hidden);
 c.toggle.onclick();c.hideHome();c.tick();assert.equal(c.timers.size,0);
});
test('refresh recovers errors, and hiding the page stops updates even in the lobby',async()=>{
 const c=setup();c.matches.place(element());c.toggle.onclick();
 c.calls[0].reject(new Error('연결 오류'));await flush();
 assert.match(c.panel.textContent,/연결 오류/);assert.equal(c.refresh.disabled,false);
 c.refresh.onclick();c.calls[1].resolve(snapshot);await flush();assert.match(c.panel.textContent,/마릿수전/);
 c.document.hidden=true;c.events.visibilitychange();c.tick(20);assert.equal(c.timers.size,0);assert.equal(c.calls.length,2);
});
