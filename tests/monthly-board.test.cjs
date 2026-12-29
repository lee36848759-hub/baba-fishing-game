'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),vm=require('node:vm'),{join}=require('node:path');
const source=readFileSync(join(__dirname,'../rpg/ocean/rank.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function page(){
 class Element{
  children=[];ownText='';events={};attributes={};
  get textContent(){return this.ownText+this.children.map(c=>c.textContent).join(' ')}
  set textContent(text){this.ownText=text;this.children=[]}
  append(child){this.children.push(child)}
  replaceChildren(...nodes){this.ownText='';this.children=nodes}
  after(el){this.note=el}
  addEventListener(key,fn){this.events[key]=fn}
  setAttribute(k,v){this.attributes[k]=v}
  querySelectorAll(){return this.children}
  click(){this.events.click()}
 }
 const nodes={},el=id=>nodes[id]??=new Element();
 const document={getElementById:el,createElement:()=>new Element()};
 const tabs=el('oceanRankTabs').children=[new Element(),new Element()];
 const leaders=el('oceanLeaders'),chooser=el('monthlyEvents');
 el('rankDetails').open=true;el('oceanRankPanel').hidden=true;
 const setup=vm.runInNewContext(require('./period-context.cjs')+source+';setupOceanRanking',{document});
 const clock={month:'2026-12',member:'one'},calls=[];
 const api=(action,params)=>new Promise((resolve,reject)=>calls.push({action,params,resolve,reject}));
 const board=setup({api,member:()=>clock.member,month:()=>clock.month});
 const reply=(call,metric,extra={})=>call.resolve({
  month:clock.month,best:metric,rank:3,rows:[{rank:3,mine:true,nickname:'<img onerror=bad>',metric,count:7}],...extra
 });
 return {board,clock,tabs,leaders,chooser,reply,calls,el};
}
test('six monthly boards show kg, 50 ms ticks, counts and slingshot milliseconds in their own units',async()=>{
 const {board,tabs,leaders,chooser,reply,calls,el}=page();
 assert.equal(chooser.children.length,6);
 assert.match(chooser.note.textContent,/월요일 0시/);
 tabs[1].click();
 for(const [i,[event,metric,value]] of [
  ['ocean',2345.1,'2,345.10 kg'],['kuwa',12487,'12.487초'],['darkSix',1234,'01:01.70'],
  ['darkCount',14,'14마리'],['cupBingo',1321,'01:06.05'],['cupCount',19,'19마리']
 ].entries()){
  if(i)chooser.children[i].click();
  const call=calls.at(-1);
  assert.equal(call.action,'miniRank');assert.equal(call.params.event,event);
  reply(call,metric);await flush();
  assert.deepEqual(chooser.children.filter(b=>b.attributes['aria-pressed']==='true'),[chooser.children[i]]);
  assert.equal(leaders.children[0].textContent,'2026-12 월간 · 내 순위 3위 · '+value);
  const row=leaders.children[1].children[0];
  assert.equal(row.children[1].textContent,'<img onerror=bad>');
  assert.equal(row.children.at(-1).textContent,value);
  assert.equal(row.className,'myOceanRank');
  assert.equal(row.children.length,i===0?4:3);
  if(i===0)assert.equal(row.children[2].textContent,'7마리');
  assert.equal(board.best(),2345.1);
 }
 assert.equal(el('individualRanks').hidden,true);
 tabs[0].click();assert.equal(el('oceanRankPanel').hidden,true);
});
test('late event responses, account changes and Korean month rollover cannot leak rankings into another board',async()=>{
 const {board,tabs,leaders,chooser,reply,calls,clock,el}=page();
 tabs[1].click();chooser.children[2].click();
 reply(calls[1],900);reply(calls[0],777);await flush();
 assert.match(leaders.textContent,/00:45\.00/);assert.equal(board.best(),0);
 board.update(80);assert.equal(board.best(),80);assert.equal(calls.length,2);
 el('oceanRankRefresh').click();
 clock.month='2027-01-01';
 const rollover=board.rollover();
 assert.equal(board.best(),0);
 assert.equal(calls.at(-1).params.event,'darkSix');
 reply(calls.at(-1),0,{rows:[],rank:null});
 await rollover;
 calls[2].reject(Error('late failure'));await flush();
 assert.match(leaders.textContent,/2027-01.*내 기록 없음.*첫 기록/);
 chooser.children[0].click();reply(calls.at(-1),951);await flush();
 assert.equal(board.best(),951);
 el('oceanRankRefresh').click();clock.member='two';
 reply(calls.at(-1),452);await flush();
 assert.equal(board.best(),0);assert.doesNotMatch(leaders.textContent,/452/);
 tabs[0].click();const count=calls.length;
 board.rollover();assert.equal(calls.length,count);
 assert.equal(leaders.textContent,'');
});
