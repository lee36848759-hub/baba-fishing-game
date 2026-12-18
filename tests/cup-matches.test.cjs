'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=readFileSync(join(__dirname,'../rpg/raid/cup-matches.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const submit=form=>form.onsubmit({preventDefault(){},currentTarget:form});
const find=(node,cls)=>node.className.split(' ').includes(cls)?node:node.children.map(n=>find(n,cls)).find(Boolean);
function element(tag='div'){
 return {tagName:tag.toUpperCase(),children:[],dataset:{},attrs:{},className:'',value:'',hidden:false,
  append(...nodes){for(const n of nodes){n.remove();n.parent=this;this.children.push(n)}},
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null},
  replaceChildren(...nodes){this.textContent='';this.append(...nodes)},
  get childElementCount(){return this.children.length},
  set textContent(s){this.label=String(s);this.children=[]},
  get textContent(){return (this.label||'')+this.children.map(n=>n.textContent).join('')},
  set innerHTML(s){assert.fail('room data must be rendered as text')},
  setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},
  focus(){},scrollIntoView(){}};
}
function setup(){
 let time=0;
 const calls=[],events={},timers=new Set(),host=element(),joins=[];
 const document={hidden:false,createElement:element,addEventListener:(k,f)=>events[k]=f};
 const init=vm.runInNewContext(source+';createCupMatches',{window:document,document,performance:{now:()=>time},
  setInterval(fn,delay){assert.equal(delay,1000);timers.add(fn);return fn},clearInterval(fn){timers.delete(fn)}});
 const matches=init({request(payload){
  assert.deepEqual(structuredClone(payload),{op:'matches'});
  return new Promise((resolve,reject)=>calls.push({resolve,reject}));
 }});
 const enter=packet=>new Promise((resolve,reject)=>joins.push({packet:structuredClone(packet),resolve,reject}));
 matches.place(host,enter);
 const pick=cls=>find(host,'cm-'+cls);
 const card=id=>pick('list').children.find(n=>n.dataset.id===id);
 return {host,matches,calls,timers,events,document,enter,joins,pick,card,
  async show(rooms){matches.open();calls.at(-1).resolve({now:9000,rooms});await flush()},
  tick(n=1){for(let i=0;i<n;i++){time+=1000;for(const f of timers)f()}}};
}
const players=['푸른바다','노을','별빛','바람'].map((name,seat)=>({name,seat,state:'waiting'}));
const room={id:'open',title:'바다낚시',mode:'count',state:'waiting',hostSeat:0,locked:false,players:players.slice(0,2)};
const secret={...room,id:'secret',title:'바다 CLUB',mode:'bingo',locked:true};
const playing={...room,id:'play',mode:'bingo',title:'빙고 진행방',state:'playing',start:3000,end:75000,
 players:[{seat:0,name:'낚시왕',state:'playing',mine:true,rank:3,lines:2},{seat:1,name:'파도',state:'forfeit'}]};
test('the main menu has no standalone room browser',()=>{
 const html=readFileSync(join(__dirname,'../index.html'),'utf8');
 assert.doesNotMatch(html,/cupHome/);
 assert.match(html,/id="contestOpen"/);
});
test('a collapsed panel is idle, and the game clock advances locally between snapshots',async()=>{
 const c=setup(),toggle=c.pick('toggle'),panel=c.pick('panel');
 c.tick(30);assert.equal(c.calls.length,0);
 toggle.onclick();assert.equal(toggle.attrs['aria-expanded'],'true');
 c.calls[0].resolve({now:9000,rooms:[playing,room]});await flush();
 assert.match(panel.textContent,/01:06/);assert.match(panel.textContent,/낚시왕/);assert.match(panel.textContent,/기권/);
 assert.doesNotMatch(panel.textContent,/3위|2줄/);
 c.tick(9);assert.match(panel.textContent,/00:57/);assert.equal(c.calls.length,1);
 c.tick(1);assert.equal(c.calls.length,2);c.tick(20);assert.equal(c.calls.length,2);
 toggle.onclick();assert.equal(c.timers.size,0);
 c.calls[1].resolve({now:20000,rooms:[playing]});await flush();
 assert.ok(panel.hidden);assert.doesNotMatch(panel.textContent,/낚시왕/);
});
test('partial search is local, literal and preserves a locked room password through list refreshes',async()=>{
 const c=setup();
 const unsafe={...room,title:'<img src=x> 낚시',players:[{...players[0],name:'<script>bad()</script>'}]};
 await c.show([unsafe,secret]);
 assert.match(c.pick('list').textContent,/<img src=x> 낚시/);
 assert.match(c.pick('list').textContent,/<script>bad\(\)<\/script>/);
 const search=c.pick('search');search.value='clu';search.oninput();
 assert.ok(c.card('secret'));assert.ok(!c.card('open')||c.card('open').hidden);
 assert.equal(c.calls.length,1);
 const pw=find(c.card('secret'),'cm-password');
 assert.equal(pw.type,'password');pw.value='0012';
 c.pick('refresh').onclick();
 c.calls.at(-1).resolve({now:22000,rooms:[{...secret,players:players.slice(0,3)},room]});await flush();
 assert.equal(c.pick('search').value,'clu');
 assert.equal(find(c.card('secret'),'cm-password'),pw);
 assert.equal(pw.value,'0012');
 assert.equal(c.joins.length,0);
 const form=find(c.card('secret'),'cm-entry');
 submit(form);submit(form);
 assert.deepEqual(c.joins.map(j=>j.packet),[{id:'secret',mode:'bingo',password:'0012'}]);
 c.joins[0].resolve();await flush();
});
test('replaced or newly full rooms never receive a stale password or a pending error',async()=>{
 const c=setup();
 await c.show([secret]);
 const old=c.card('secret'),pw=find(old,'cm-password'),form=find(old,'cm-entry');
 for(const bad of ['', '1'.repeat(17)]){
  pw.value=bad;await submit(form);
  assert.equal(c.joins.length,0);
 }
 pw.value='1234';const pending=submit(form);
 c.tick(10);c.calls.at(-1).resolve({now:19000,rooms:[{...secret,id:'new'}]});await flush();
 const next=c.card('new'),nextPassword=find(next,'cm-password');
 assert.equal(pw.value,'');assert.equal(nextPassword.value,'');
 c.joins[0].reject(new Error('earlier room'));await pending;
 assert.doesNotMatch(c.host.textContent,/earlier room/);
 await submit(form);assert.equal(c.joins.length,1);
 nextPassword.value='9876';
 c.pick('refresh').onclick();c.calls.at(-1).resolve({now:21000,rooms:[{...secret,id:'new',players}]});await flush();
 assert.equal(nextPassword.value,'');
 await submit(find(next,'cm-entry'));assert.equal(c.joins.length,1);
});
test('only an open waiting seat is joinable; a lobby never offers another admission',async()=>{
 const c=setup();
 const rooms=[room,playing,{...room,players,id:'full'},{...room,id:'self',players:[{...players[0],mine:true}]}];
 await c.show(rooms);
 function canEnter(id){
  const form=find(c.card(id),'cm-entry');
  return !!form&&!form.hidden&&!find(form,'cm-join').disabled;
 }
 assert.ok(canEnter('open'));
 for(const id of ['play','full','self'])assert.ok(!canEnter(id));
 submit(find(c.card('open'),'cm-entry'));
 assert.deepEqual(c.joins.map(j=>j.packet),[{id:'open',mode:'count',password:''}]);
 c.joins[0].resolve();await flush();
 c.matches.place(c.host);
 await c.show([room,secret]);
 assert.ok(!canEnter('open')&&!canEnter('secret'));
});
test('late replies from an earlier screen are ignored after changing host or detaching',async()=>{
 const c=setup(),lobby=element();
 c.matches.open();c.matches.place(lobby);assert.equal(c.timers.size,0);
 c.matches.open();c.calls[1].resolve({now:10000,rooms:[room]});await flush();
 c.calls[0].resolve({now:9000,rooms:[playing]});await flush();
 assert.match(lobby.textContent,/바다낚시/);assert.doesNotMatch(lobby.textContent,/낚시왕/);
 find(lobby,'cm-refresh').onclick();c.matches.place(null);c.calls[2].resolve({now:20000,rooms:[playing]});await flush();
 c.tick(60);assert.equal(c.calls.length,3);assert.equal(c.timers.size,0);assert.equal(lobby.childElementCount,0);
 c.matches.place(c.host,c.enter);c.matches.place();assert.equal(c.host.childElementCount,0);
});
test('refresh recovers errors, and hiding the page stops requests in the lobby',async()=>{
 const c=setup();c.matches.place(c.host);c.matches.open();
 c.calls[0].reject(new Error('연결 오류'));await flush();
 assert.match(c.host.textContent,/연결 오류/);assert.equal(c.pick('refresh').disabled,false);
 c.pick('refresh').onclick();c.calls[1].resolve({now:9000,rooms:[room]});await flush();
 assert.match(c.host.textContent,/바다낚시/);
 c.document.hidden=true;c.events.visibilitychange();c.tick(20);assert.equal(c.timers.size,0);assert.equal(c.calls.length,2);
});
