'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

const source=readFileSync(join(__dirname,'../rpg/raid/contest-view.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const submit=form=>form.onsubmit({preventDefault(){},currentTarget:form});

// Expose only the fixed dialog template as markup. Names, titles and chat
// messages from the server have to go through text nodes.
class Element{
 constructor(tag){
  this.tagName=tag;this.dataset={};this.children=[];this.value='';this.hidden=false;
  this.classList={add(){},remove(){},toggle(){}};
  this.scrollHeight=this.scrollTop=this.clientHeight=0;
 }
 set innerHTML(html){
  assert.equal(this.tagName,'dialog');
  assert.ok(!this.nodes,'the dialog itself must not be rebuilt from room data');
  this.nodes={};
  for(const [,kind,key,tail] of html.matchAll(/data-(cv|key|join|ranking)="([^"]+)"([^>]*)/g)){
   const node=new Element();
   node.dataset[kind]=key;node.hidden=tail.includes('hidden');
   (this.nodes['[data-'+kind+']']??=[]).push(node);
  }
 }
 querySelectorAll(selector){return this.nodes[selector]||[]}
 set textContent(value){this.label=String(value);this.children=[]}
 get textContent(){return (this.label||'')+this.children.map(c=>c.textContent).join('')}
 append(...children){for(const child of children){child.parent=this;this.children.push(child)}}
 remove(){this.parent.children=this.parent.children.filter(item=>item!==this)}
 setAttribute(k,v){this[k]=v}
 removeAttribute(k){delete this[k]}
 toggleAttribute(k,v){this[k]=v}
 showModal(){this.open=true}
 close(){this.open=false}
 addEventListener(){}
 focus(){}
}

function setup({clock=Date,timers={}}={}){
 const document={body:new Element(),createElement:tag=>new Element(tag),addEventListener(){},...timers};
 const init=vm.runInNewContext(require('./period-context.cjs')+source+';createContestView',{document,window:document,Date:clock});
 const requests=[];
 const hook=op=>value=>new Promise((resolve,reject)=>requests.push({op,value:structuredClone(value),resolve,reject}));
 const matches={
  place(host,enter){this.host=host;this.enter=enter},
  close(){this.opened=false},open(){this.opened=true}
 };
 const view=init({matches,create:hook('create'),join:hook('join'),start:hook('start'),chat:hook('chat'),leave:hook('leave'),rankings:hook('ranks')});
 view.open();
 const dialog=document.body.children[0];
 const parts=kind=>Object.fromEntries(dialog.querySelectorAll('[data-'+kind+']').map(el=>[el.dataset[kind],el]));
 return {view,matches,requests,ui:parts('cv'),modes:parts('join'),rankTabs:parts('ranking'),render:room=>view.render(room,null,0)};
}

test('both Cup records refresh at Korean midnight and ignore stale monthly responses',async()=>{
 let now=Date.UTC(2026,11,31,14,59,59),timer;
 const clock=class extends Date{static now(){return now}};
 const timers={
  setTimeout(cb,delay){timer={cb,delay};return timer},
  clearTimeout(id){if(timer===id)timer=null}
 };
 const {ui,rankTabs,requests}=setup({clock,timers});
 ui.rankOpen.onclick();
 assert.equal(ui.rankMonth.textContent,'2026-12 월간');
 assert.equal(requests[0].op,'ranks');
 assert.ok(timer.delay>=1000&&timer.delay<2000);
 now+=timer.delay;timer.cb();
 assert.equal(requests[1].op,'ranks');
 assert.equal(ui.rankMonth.textContent,'2027-01-01 ~ 2027-01-03 주간');
 assert.ok(timer.delay>0&&timer.delay<2**31);
 const bingo={name:'참치',ticks:1200,rank:1},count={name:'새치',count:11,rank:1};
 requests[1].resolve({bingo:{mine:bingo,top:[bingo]},count:{mine:count,top:[count]}});
 await flush();
 assert.equal(ui.myScore.textContent,'01:00.00');
 rankTabs.count.onclick();
 assert.equal(ui.myScore.textContent,'11마리');
 requests[0].resolve({bingo:{top:[]},count:{top:[]}});
 await flush();
 assert.equal(ui.myScore.textContent,'11마리');
 assert.match(source,/1위 <b>100만.*2위 <b>50만.*3위 <b>30만.*4위 <b>10만.*5위 <b>5만/);
 ui.exit.onclick();
 assert.equal(timer,null);
});
const people=['파도','하늘','바람','섬'].map((name,seat)=>({name,seat}));
const lobby={id:'cup1',mode:'bingo',seat:1,hostSeat:0,state:'waiting',players:people,title:'저녁 빙고',locked:true,messages:[]};

for(const [mode,password] of [['bingo',''],['count','0021']])test(mode+' opens a create form and submits only once with the chosen privacy',async()=>{
 const {view,matches,ui,modes,requests,render}=setup();
 assert.equal(typeof matches.enter,'function');
 modes[mode].onclick();
 assert.equal(ui.createForm.hidden,false);
 assert.ok(!matches.enter);
 assert.equal(requests.length,0);
 for(const [title,pin] of [['  ',''],['가'.repeat(25),''],['모임','나'.repeat(17)]]){
  ui.roomTitle.value=title;ui.roomPassword.value=pin;
  await submit(ui.createForm);assert.equal(requests.length,0);
 }
 ui.roomTitle.value='달빛 모임';ui.roomPassword.value=password;
 // A delayed empty resume reply should not wipe out a half-written form.
 view.choose();
 assert.equal(ui.createForm.hidden,false);assert.equal(ui.roomTitle.value,'달빛 모임');
 assert.equal(ui.roomPassword.value,password);
 submit(ui.createForm);submit(ui.createForm);
 assert.equal(requests.length,1);assert.equal(requests[0].op,'create');
 assert.deepEqual(requests[0].value,{mode,title:'달빛 모임',password});
 render({...lobby,mode,title:'달빛 모임',locked:!!password,players:people.slice(0,2)});
 requests[0].resolve();await flush();
 assert.equal(ui.roomPassword.value,'');
 assert.equal(ui.createForm.hidden,true);
 assert.equal(matches.host,ui.matches);assert.ok(!matches.enter);
});

test('a rejected join reports back to the selected card; a successful join switches to read-only listings',async()=>{
 const {matches,requests,render,ui}=setup();
 const selected={mode:'count',id:'club',password:'0070'};
 const first=matches.enter(selected);
 assert.equal(requests[0].op,'join');assert.deepEqual(requests[0].value,selected);
 requests[0].reject(Error('비밀번호 오류'));
 await assert.rejects(first,/비밀번호 오류/);
 const retry=matches.enter({...selected,password:'0071'});
 render({...lobby,id:'club',mode:'count'});
 requests[1].resolve();await retry;
 assert.equal(matches.host,ui.matches);assert.ok(!matches.enter);
 assert.equal(requests[1].value.password,'0071');
});

test('only a host with four players can start, including after host migration and a seat refill',async()=>{
 const {ui,requests,render}=setup();
 const available=()=>!ui.start.hidden&&!ui.start.disabled;
 render(lobby);
 assert.equal(available(),false);
 assert.match(ui.roster.children[0].textContent,/방장/);
 render({...lobby,hostSeat:1,players:people.slice(1)});
 assert.equal(available(),false);
 assert.match(ui.roster.children[1].textContent,/방장/);
 render({...lobby,hostSeat:1});
 assert.equal(available(),true);
 assert.equal(requests.length,0,'four arrivals cannot auto-start the room');
 ui.start.onclick();ui.start.onclick();
 assert.deepEqual(requests.map(x=>x.op),['start']);
 render({...lobby,hostSeat:1,players:people.slice(1)});
 requests[0].resolve();await flush();
 assert.equal(available(),false);
});

test('chat survives polls without duplicate lines or markup; drafts never carry into another room',async()=>{
 const {ui,requests,render}=setup();
 const message={id:1,seat:0,name:'<img src=x>',text:'<svg onload=bad()>',mine:false};
 const first={...lobby,title:'<b>대결</b>',messages:[message]};
 render(first);
 assert.match(ui.heading.textContent,/<b>대결<\/b>/);
 assert.match(ui.chatLog.textContent,/<img src=x>.*<svg onload=bad\(\)>/);
 ui.chatInput.value='보낼 말';
 render({...first,messages:[message,{...message,id:2,text:'반가워요'}]});
 assert.equal(ui.chatInput.value,'보낼 말');
 assert.equal(ui.chatLog.children.length,2);
 assert.match(ui.chatLog.textContent,/반가워요/);
 render({...first,messages:[{...message,id:2,text:'반가워요'}]});
 assert.equal(ui.chatLog.children.length,1);
 assert.doesNotMatch(ui.chatLog.textContent,/onload/);
 submit(ui.chatForm);submit(ui.chatForm);
 assert.equal(requests.length,1);assert.equal(requests[0].op,'chat');
 assert.equal(requests[0].value,'보낼 말');
 requests[0].resolve();await flush();
 assert.equal(ui.chatInput.value,'');
 ui.chatInput.value='이전 초안';
 render({...lobby,id:'cup2'});
 assert.equal(ui.chatInput.value,'');assert.doesNotMatch(ui.chatLog.textContent,/반가워요/);
});

test('chat validation, retry and delayed confirmations preserve newer drafts',async()=>{
 const {ui,requests,render}=setup();
 render(lobby);
 for(const value of ['  ','가'.repeat(121)]){
  ui.chatInput.value=value;await submit(ui.chatForm);
 }
 assert.equal(requests.length,0);
 ui.chatInput.value='준비 완료';const first=submit(ui.chatForm);
 requests[0].reject(Error('전송 실패'));await first;
 assert.equal(ui.chatInput.value,'준비 완료');assert.equal(ui.chatSend.disabled,false);
 const retry=submit(ui.chatForm);
 ui.chatInput.value='다음 메시지';requests[1].resolve();await retry;
 assert.equal(ui.chatInput.value,'다음 메시지');
});
