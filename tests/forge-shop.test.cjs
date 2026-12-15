'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {randomUUID}=require('node:crypto');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(__dirname+'/../'+file,'utf8');
const RPG=runInNewContext(read('rpg/model.js')+';RPG');

// Exercise the real shop and model with a deterministic clock and a local receipt store.
async function shop({id='rodS0',coins=200000,locked=false,rolls=[0],drop=false}={}){
 const state=RPG.fresh();
 RPG.command(state,'create','usopp');
 const hero=RPG.current(state);
 hero.coins=coins;hero.bag[id]=1;state.tradeLocks={[id]:locked};
 const make=tag=>({
  tag,dataset:{},children:[],events:{},
  append(...nodes){this.children.push(...nodes)},
  replaceChildren(...nodes){this.children=nodes},
  setAttribute(k,v){this[k]=v},
  querySelector(k){return this[k]??=make(k)},
  addEventListener(k,fn){this.events[k]=fn},
  showModal(){this.open=true},
  close(){this.open=false;this.events.close?.()},
  focus(){}
 });
 const open=make('button'),nodes={},storage=new Map(),requests=[],receipts=new Map(),timers=[];
 open.dataset.portOpen='forge';
 const setup=runInNewContext(read('rpg/port/shops.js')+';setupPort',{
  RPG,crypto:{randomUUID},clearInterval,setTimeout(fn,ms){timers.push({fn,ms})},
  document:{createElement:make,getElementById:k=>nodes[k]??=make(k),querySelectorAll:()=>[open]},
  sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  setEpicItemText(el,text){el.textContent=text;return el}
 });
 setup({
  state:()=>state,hero:()=>hero,member:()=>'user1',image:id=>id+'.webp',gearEffect:id=>RPG.goods[id].effect||id,
  api:async(action,data)=>{
   assert.equal(action,'rpg');assert.equal(data.op,'forge');requests.push({...data});
   if(!receipts.has(data.requestId)){
    const forge=RPG.command(state,data.op,data.id,data.slot,()=>rolls.shift());
    receipts.set(data.requestId,{forge});
   }
   if(drop&&requests.length===1)throw Object.assign(Error('response lost'),{code:'NETWORK'});
   return receipts.get(data.requestId);
  }
 });
 await open.onclick();
 const {portShop:port,portControls:controls}=nodes;
 const all=node=>[node,...node.children.flatMap(all)];
 const find=label=>all(port).find(n=>n.textContent===label||n.className===label||n.tag===label);
 const start=()=>controls.children[0].onclick();
 const finish=()=>{const timer=timers.pop();assert.equal(timer.ms,3000);timer.fn()};
 start();
 const banner=find('forgeBanner');
 return {port,controls,banner,find,hero,state,requests,storage,finish,start};
}

test('selecting a piece previews it, blocks duplicate presses and waits for the full glow before showing success',async()=>{
 const {port,controls,banner,find,hero,requests,storage,finish}=await shop();
 assert.equal(port.img.src,'rpg/port/forge.webp');
 assert.equal(port.h2.textContent,'Mr.대장간');
 assert.equal(controls.children.find(el=>el.tag==='table').children.length,8);
 find('forgeChoice').onclick();
 assert.ok(find('95%')&&find('+0% → +5%')&&find('10,000코인'));
 const attempt=find('1강 도전');
 const pending=attempt.onclick();
 await attempt.onclick();await Promise.resolve();
 assert.equal(requests.length,1);assert.equal(requests[0].expectedHero,hero.hero);
 assert.equal('acceptLoss' in requests[0],false);
 banner.events.cancel({preventDefault(){}});port['[data-back]'].onclick();
 assert.ok(port.open&&banner.open&&controls.inert);
 assert.equal(banner.dataset.stage,'glow');assert.equal(storage.size,1);
 finish();await pending;
 assert.equal(banner.dataset.stage,'success');assert.equal(storage.size,0);
 assert.equal(hero.coins,190000);assert.equal(hero.bag.forge1_rodS0,1);
 find('다음 강화 보기').onclick();
 assert.ok(find('2강 도전'));assert.equal(requests.length,1);
});

test('7th stage needs a separate acknowledgement for each try, including after a safe failure',async()=>{
 const {banner,find,hero,requests,finish}=await shop({id:'forge6_lab_ruby',rolls:[.8,.5,.8,0]});
 find('forgeChoice').onclick();find('7강 도전').onclick();
 const check=()=>{const box=find('input');box.checked=true;box.onchange()};
 assert.ok(find('7강 도전 확정').disabled);check();find('취소').onclick();
 find('7강 도전').onclick();assert.ok(find('7강 도전 확정').disabled);
 assert.equal(requests.length,0);
 check();
 const first=find('7강 도전 확정').onclick();finish();await first;
 assert.equal(requests[0].acceptLoss,true);assert.equal(banner.dataset.stage,'fail');
 assert.equal(hero.bag.forge6_lab_ruby,1);
 find('다시 도전').onclick();find('7강 도전').onclick();
 assert.ok(find('7강 도전 확정').disabled);check();
 const second=find('7강 도전 확정').onclick();finish();await second;
 assert.equal(banner.dataset.stage,'destroyed');assert.equal(hero.bag.forge6_lab_ruby,0);
 assert.equal(hero.coins,0);assert.equal(find('다시 도전'),undefined);
});

test('locked final gear and insufficient balance disable payment',async()=>{
 for(const options of [{id:'forge6_reelS0',locked:true},{coins:9000}]){
  const {find,requests}=await shop(options);
  find('forgeChoice').onclick();
  const btn=find('shopBuy');assert.ok(btn.disabled);btn.onclick();assert.equal(requests.length,0);
 }
});

test('lost response preserves the confirmed request ID and returns the same receipt without charging twice',async()=>{
 const {find,banner,hero,requests,storage,start}=await shop({id:'forge6_rodS0',drop:true});
 find('forgeChoice').onclick();find('7강 도전').onclick();
 const box=find('input');box.checked=true;box.onchange();
 await find('7강 도전 확정').onclick();
 assert.ok(!banner.open);assert.equal(storage.size,1);
 await start();
 assert.ok(banner.open);assert.equal(banner.dataset.stage,'success');
 assert.equal(requests.length,2);assert.deepEqual(requests[0],requests[1]);
 assert.equal(storage.size,0);assert.equal(hero.coins,100000);assert.equal(hero.bag.forge7_rodS0,1);
 assert.equal(find('다음 강화 보기'),undefined);
});
