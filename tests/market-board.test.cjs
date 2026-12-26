'use strict';
// Local-only smoke suite. No browser, external I/O, live account or mutation of game source.
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const src = file => readFileSync(__dirname + '/../' + file, 'utf8');
const html = src('index.html'), source=src('rpg/port/shops.js'), model=src('rpg/model.js');
const tick = () => new Promise(resolve=>setImmediate(resolve));
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const camel = key => key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
class El {
 constructor(tag){
  this.tagName=tag.toUpperCase();this.children=[];this.parentElement=null;this.className='';this._text='';this._value='';this.dataset={};this.style={};this.attrs={};this.listeners={};this.disabled=this.hidden=this.open=false;this.scrollTop=0;
  this.classList={add:(...a)=>this.className=[...new Set([...this.className.split(/\s+/),...a])].join(' ').trim(),remove:cls=>this.className=this.className.split(/\s+/).filter(s=>s!==cls).join(' '),contains:cls=>this.className.split(/\s+/).includes(cls)};
 }
 set textContent(s){this.replaceChildren();this._text=String(s??'')}
 get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}
 get isConnected(){return this.tagName==='DOCUMENT'||!!this.parentElement?.isConnected}
 get firstChild(){return this._text?{textContent:this._text}:this.children[0]}
 get childElementCount(){return this.children.length}
 get labels(){const label=this.closest('label');return label?[label]:[]}
 get selectedOptions(){return this.options.filter(o=>o.selected)}
 get length(){return this.options.length}
 get options(){return this.querySelectorAll('option')}
 get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
 set value(v){this._value=String(v??'');if(this.tagName==='SELECT')this._index=this.options.findIndex(o=>o.value===this._value)}
 get value(){return this.tagName==='SELECT'?(this.options[this.selectedIndex]?.value??''):this._value}
 get selectedIndex(){return this._index??(this.options.length?0:-1)}
 set selectedIndex(i){this._index=Number(i)}
 append(...nodes){for(let n of nodes){if(typeof n!=='object'){const t=new El('text');t.textContent=n;n=t}if(n.tagName==='FRAGMENT'){this.append(...n.children);continue}n.remove();this.children.push(n);n.parentElement=this}}
 before(node){const p=this.parentElement;p.children.splice(p.children.indexOf(this),0,node);node.parentElement=p}
 appendChild(n){this.append(n);return n}
 add(n){this.append(n)}
 remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(x=>x!==this);this.parentElement=null}}
 replaceChildren(...nodes){for(const c of this.children)c.parentElement=null;this.children=[];this._text='';this._index=undefined;this.append(...nodes)}
 setAttribute(k,v){this.attrs[k]=String(v);if(k.startsWith('data-'))this.dataset[camel(k.slice(5))]=String(v);else if(k==='class')this.className=v;else if(k==='hidden'||k==='disabled')this[k]=true;else if(!k.startsWith('aria-'))this[k]=String(v)}
 removeAttribute(k){delete this.attrs[k];delete this[k]}
 hasAttribute(k){return k in this.attrs||k.startsWith('data-')&&camel(k.slice(5)) in this.dataset}
 getAttribute(k){return this.attrs[k]??null}
 toggleAttribute(k,on){if(on)this.setAttribute(k,'');else this.removeAttribute(k)}
 closest(sel){return this.matches(sel)?this:this.parentElement?.closest(sel)}
 matches(sel){if(sel===':disabled')return this.disabled;if(sel.endsWith(':enabled'))return !this.disabled&&this.matches(sel.slice(0,-8));if(sel.startsWith('#'))return this.id===sel.slice(1);if(sel.startsWith('.'))return this.classList.contains(sel.slice(1));if(sel.startsWith('['))return sel.slice(1,-1) in this.attrs;return this.tagName===sel.toUpperCase()}
 querySelectorAll(sel){return this.children.flatMap(n=>[...(n.matches(sel)?[n]:[]),...n.querySelectorAll(sel)])}
 querySelector(sel){return this.querySelectorAll(sel)[0]??null}
 getElementById(id){return this.querySelector('#'+id)}
 createElement(tag){return new El(tag)}
 createDocumentFragment(){return new El('fragment')}
 removeEventListener(name,fn){this.listeners[name]=(this.listeners[name]||[]).filter(s=>s.fn!==fn)}
 dispatchEvent(event){this.emit(event.type);return true}
 addEventListener(name,fn,opts){(this.listeners[name]??=[]).push({fn,once:opts?.once})}
 emit(name){const e={target:this,currentTarget:this,preventDefault(){}};const stack=this.listeners[name]||[];this.listeners[name]=stack.filter(s=>!s.once);for(const item of stack)item.fn(e);return this['on'+name]?.(e)}
 showModal(){assert.equal(this.open,false);this.open=true}
 close(value=''){if(this.open){this.returnValue=value;this.open=false;this.emit('close')}}
 getBoundingClientRect(){return {top:0,left:0,width:300,height:40}}
 scrollIntoView(){}
 focus(){}
}
class Option extends El{
 constructor(name,v){super('option');this.textContent=name;this.value=v}
 get label(){return this.textContent}
 get index(){return this.closest('select').options.indexOf(this)}
 get selected(){return this.closest('select').selectedIndex===this.index}
}
function buildDOM(){
 const doc=new El('document');doc.body=new El('body');doc.append(doc.body);
 const blocks=html.match(/<dialog id="(?:saleNotice|portShop|tradeConfirm|catchTreasure)"[\s\S]*?<\/dialog>|<button [^>]*data-port-open="(?:market|donga)"[^>]*>[\s\S]*?<\/button>/g);
 assert.equal(blocks.length,6);
 for(const block of blocks){
  let current=doc;
  for(const piece of block.match(/<[^>]+>|[^<]+/g)){
   if(piece.startsWith('<!--'))continue;
   if(piece.startsWith('</')){current=current.parentElement;continue}
   if(piece[0]!=='<'){current._text+=piece;continue}
   const tag=piece.match(/^<(\w+)/)[1],el=new El(tag);
   for(const [,key,value] of piece.slice(tag.length+1).matchAll(/\s+([\w-]+)(?:="([^"]*)")?/g))el.setAttribute(key,value??'');
   current.append(el);if(!piece.endsWith('/>')&&!['img','input','br'].includes(tag))current=el;
  }
  assert.equal(current,doc);
 }
 return doc;
}
const log = msg=>console.log('PASS',msg);
const saleId=randomUUID(), reqId=randomUUID(), notice=randomUUID(), purchaseId=randomUUID();
const fixtureSales=[
 {id:saleId,seller:'판매자1',item:'rodS0',price:2100,qty:2,mine:false,durability:[47],target:'나'},
 {id:randomUUID(),seller:'판매자2',item:'ruby',price:50000,qty:1,mine:false},
 {id:randomUUID(),seller:'나',item:'emeraldGem',price:900,qty:1,mine:true}
];
const fixtureRequests=[
 {id:reqId,buyer:'요청자1',item:'rubyGem',price:3177,qty:3,mine:false},
 {id:randomUUID(),buyer:'요청자2',item:'ruby',price:1100,qty:2,mine:false},
 {id:randomUUID(),buyer:'나',item:'rodS0',price:8500,qty:1,mine:true}
];
function harness({local=false,notices=false,networkFail=false,delayed=false,sales=fixtureSales,requests=fixtureRequests,forgeApi,auctionApi,timers}={}){
 const document=buildDOM(), store=new Map(), calls=[];
 const sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const ctx=vm.createContext({document,sessionStorage,Option,crypto:{randomUUID},console,setTimeout,clearTimeout,clearInterval,setInterval,...timers});
 ctx.window=ctx;ctx.Event=Event;ctx.BABA={shopImage:id=>'mock://'+id};
 vm.runInContext(src('rpg/dialogs.js'),ctx,{filename:'rpg/dialogs.js'});
 const RPG=vm.runInContext(model+'\n;RPG',ctx,{filename:'rpg/model.js'});
 const labelStart=html.indexOf('function formatTripQuota('),labelEnd=html.indexOf('const BABA =',labelStart);
 assert.ok(labelStart>=0&&labelEnd>labelStart);
 vm.runInContext(html.slice(labelStart,labelEnd),ctx,{filename:'item labels in index.html'});
 const setupPort=vm.runInContext(source+'\n;setupPort',ctx,{filename:'shops.js'});
 const hero={hero:'hero1',bag:{j0:1,rubyGem:3,ruby:2,rodS0:1,emeraldGem:1},slots:[],coins:10000};
 const state={active:'hero1',crew:{hero1:hero,hero2:{slots:['ruby'],rod:'rodS0'}}};
 const category=id=>id.startsWith('want_')?'gear':({rod:'gear',reel:'gear',jig:'gear',hat:'gear',shirt:'gear',pants:'gear',boots:'gear',acc:'acc'}[RPG.goods[id].type]||'etc');
 const api=async (action,p)=>{
  calls.push(structuredClone(p));
  if(action==='rpg'&&forgeApi)return forgeApi(p,RPG,state);
  assert.equal(action,'market');
  if(auctionApi&&p.op.startsWith('auction'))return auctionApi(p,hero);
  if(p.op==='ackSales'){notices=false;return {ok:true}}
  if(p.op==='searchBuyers')return {buyers:['구매자']};
  if(networkFail&&p.op!=='list'){networkFail=false;throw Object.assign(new Error('network'),{code:'NETWORK'})}
  const rows=p.side==='request'?requests:sales;
  if(delayed&&p.op==='list'&&p.category==='gear')await sleep(35);
  const listings=rows.filter(r=>!p.category||p.category==='all'||category(r.item)===p.category);
  return {ok:true,listings,hasMore:false,sales:notices?[{listing_id:notice,item:'ruby',qty:1,price:700,buyer_name:'판매알림구매자'},{kind:'purchase',listing_id:purchaseId,item:'rubyGem',qty:1,price:800,buyer_name:'구매알림판매자'}]:[]};
 };
 let notifyCrafted,notifyTreasure;
 if(forgeApi){
  const thumbnail=html.slice(html.indexOf('function thumbnail('),html.indexOf('// Grip positions are measured'));
  const rewards=html.slice(html.indexOf('function gearEffect('),html.indexOf('let breadEffectsOpen='));
  ctx.assets={fusionRod:{src:'fusionRod.webp'},fusionReel:{src:'fusionReel.webp'},scholarJig:{src:'scholarJig.webp'},knightReel:{src:'knight.webp'},royalRod:{src:'royal.webp'},ruby:{src:'ruby.webp'}};
  for(const id of [...Object.keys(RPG.recipes),...Object.keys(RPG.crystalRecipes),...RPG.castleAccessories,...RPG.crystalGear])ctx.assets[id]={src:id+'.webp'};
  ctx.$=id=>document.getElementById(id);
  ({notifyCrafted,notifyTreasure}=vm.runInContext(thumbnail+'\n'+rewards+'\n;({notifyCrafted,notifyTreasure})',ctx));
 }
 setupPort({api,notifyCrafted,hero:()=>hero,state:()=>state,member:()=>'member1',local,image:id=>'mock://'+id,gearEffect:id=>RPG.goods[id]?.effect||'테스트 효과',fishImage:()=>'',refresh:()=>{},mealCount:()=>0});
 const $=id=>document.getElementById(id), controls=$('portControls'), dlg=$('tradeConfirm'), saleNotice=$('saleNotice');
 const buttons=(parent=controls)=>parent.querySelectorAll('button');
 const btn=(match,parent=controls)=>{const out=buttons(parent).find(b=>typeof match==='string'?b.textContent===match:match.test(b.textContent));assert.ok(out,'Missing '+match+' in '+buttons(parent).map(b=>b.textContent).join(' | ')+' status '+$('portShop').querySelector('.portStatus').textContent);return out};
 function click(b){if(typeof b==='string'||b instanceof RegExp)b=btn(b);assert(b.isConnected,'disconnected '+b.textContent);assert(!b.disabled,'disabled '+b.textContent);return b.emit('click')}
 async function enter(shop='market'){await click(document.querySelectorAll('[data-port-open]').find(b=>b.dataset.portOpen===shop));await tick();assert($('portShop').open)}
 const write=(el,v)=>{el.value=v;return el.emit(el.tagName==='SELECT'?'change':'input')};
 const rows=()=>controls.querySelectorAll('.tradeRow');
 const list=()=>rows().map(r=>r.textContent).join('\n');
 function checkTotal(label,amount){
  const total=$('tradeTotal');
  assert.equal(total.querySelector('span').textContent,label);
  assert.equal(total.querySelector('strong').textContent,amount);
 }
 const accept=async (pending,cancel=false)=>{
  assert.equal(dlg.open,true);
  const registering=['판매 등록할까요?','구매 요청 등록 확인'].includes($('tradeTitle').textContent);
  await click(dlg.querySelector(cancel?'.tradeCancel':'.tradeAccept'));await pending;await tick();assert.equal(dlg.open,false);
  const notice=document.querySelector('.bdMessage');
  if(registering&&!cancel){
   const {op,qty,price,target}=calls.at(-1);
   assert.ok(notice?.open);
   assert.equal(notice.querySelector('h2').textContent,op==='post'?'판매 등록 완료':'구매 요청 등록 완료');
   assert.ok(notice.textContent.includes('× '+qty+'개'));
   assert.ok(notice.textContent.includes((op==='post'?'등록 총액 ':'보관 금액 ')+price.toLocaleString('ko-KR')+'코인'));
   if(op==='post')assert.ok(notice.textContent.includes(target?'지정 구매자 · '+target:'공개 판매'));
   click(notice.querySelector('.bdPrimary'));assert(!notice.isConnected);
  }else assert.equal(notice,null);
 };
 return {document,RPG,state,calls,store,controls,hero,btn,buttons,click,enter,write,rows,list,accept,checkTotal,dlg,$,saleNotice,notifyTreasure,notifyCrafted};
}
async function basic(){
 const t=harness();await t.enter();
 assert.equal(t.calls[0].op,'list');assert.match(t.list(),/판매자1/);assert.match(t.list(),/47/);assert.match(t.list(),/100/);
 assert(t.rows()[1].querySelector('button').disabled);
 log('Initial sale data, durability, disabled unaffordable purchase');
 const pending=t.click('구매하기');t.checkTotal('총 금액','2,100코인');assert.equal(t.$('tradeQuantity').textContent,'수량 2개');await t.accept(pending,true);assert.equal(t.calls.length,1);
 await t.accept(t.click('구매하기'));const buy=t.calls.find(c=>c.op==='buy');assert.equal(buy.listing,saleId);assert(buy.requestId);assert.equal(buy.expectedHero,'hero1');
 log('Purchase cancellation sends no request, confirmed purchase sends UUID and listing ID');
 const local=harness({local:true});await local.enter();assert.match(local.controls.textContent,/회원 계정/);assert.equal(local.calls.length,0);
 log('Local preview never calls market API');
 const retry=harness({networkFail:true});await retry.enter();await retry.accept(retry.click('구매하기'));assert(retry.store.size);await retry.click(/이전 요청/);await tick();
 const job=retry.calls.filter(c=>c.op==='buy');assert.equal(job.length,2);assert.deepEqual(job[0],job[1]);assert.equal(retry.store.size,0);
 log('Lost response resubmits identical requestId, then clears pending state');
}
async function run(){
 await basic();
 if(process.argv.includes('--basic'))return;
 await expanded();
 await auction();
 await lockedMarket();
 await sellerPreview();
 await labListing();
 await epicLabels();
 await epicForgeReceipts();
}
run().catch(e=>{console.error(e);process.exitCode=1});
async function auction(){
 let now=1000,clock,delayRefresh,fail=true,session=0;
 const timers={Date:class extends Date{static now(){return now}},
  setInterval(fn){clock=fn;return fn},clearInterval(fn){if(clock===fn)clock=null}};
 const lot={id:randomUUID(),item:'royalrodv2_2200_55_100_50_10',startPrice:731250,basePrice:243750,
  quality:100,epic:true,step:73125,price:0,minimum:731250,mine:false,leader:null,bids:0};
 const server=Date.parse('2026-12-17T15:00:00+09:00');
 const t=harness({timers,auctionApi:async(p,hero)=>{
  if(p.op==='auctionBid'){
   if(fail){fail=false;throw Object.assign(Error('network'),{code:'NETWORK'})}
   Object.assign(lot,{mine:true,bids:1,price:p.price,myBid:p.price,minimum:p.price+lot.step,leader:'나'});
   hero.coins-=p.price;
  }else{
   assert.deepEqual({...p},{op:'auctionList'});
   if(delayRefresh)await delayRefresh;
  }
  return {serverNow:server+now-62000,endsAt:server+session*10800000,listings:[{...lot}],
   history:[{won:true,item:'ruby',price:150000,endedAt:server-10800000},{won:false,item:'ruby',price:190000,myBid:165000,endedAt:server-21600000}]};
 }});
 t.hero.coins=900000;
 await t.enter();await t.click('경매');await tick();
 assert.ok(t.controls.querySelector('.auctionLot'),t.$('portShop').querySelector('.portStatus').textContent);assert.equal(t.calls.at(-1).op,'auctionList');
 assert.match(t.controls.textContent,/15:00 마감00:01:01/);
 assert.match(t.controls.textContent,/에픽.*S등급.*2200.*에픽 \+100%.*옵션 100점/);
 assert.match(t.controls.textContent,/낙찰 · 지급 완료.*입찰금 환급.*내 입찰 165,000코인/);
 assert.ok(!t.buttons().some(b=>b.textContent.includes('등록')));
 const input=()=>t.controls.querySelector('.auctionAmount');
 assert.equal(input().valueAsNumber,lot.startPrice);
 for(const n of [lot.startPrice-1,731250.5,900001,'',Number.MAX_SAFE_INTEGER+1]){
  t.write(input(),n);assert(t.btn('입찰하기').disabled);
 }
 t.click('최소가');t.click('+73,125');assert.equal(input().valueAsNumber,804375);
 const undo=t.click('입찰하기');t.checkTotal('입찰 금액','804,375코인');await t.accept(undo,true);
 assert.ok(!t.calls.some(c=>c.op==='auctionBid'));
 t.write(input(),803000);
 const job=t.click('입찰하기');t.click(t.dlg.querySelector('.tradeAccept'));await job;
 const dismiss=()=>t.click(t.document.querySelector('.bdPrimary'));
 assert.equal(t.store.size,1);dismiss();
 await t.click('이전 요청 결과 확인');await tick();dismiss();
 const bids=t.calls.filter(c=>c.op==='auctionBid');assert.equal(bids.length,2);
 assert.deepEqual(bids[0],bids[1]);assert.deepEqual(Object.keys(bids[0]).sort(),['expectedHero','listing','op','price','requestId']);
 assert.equal(bids[0].listing,lot.id);assert.equal(bids[0].price,803000);assert.equal(t.hero.coins,97000);
 assert.match(t.controls.textContent,/내가 최고 입찰자/);assert(!input());
 Object.assign(lot,{mine:false,price:876125,minimum:949250,leader:'다른 입찰자',bids:2});
 t.hero.coins=900000;await t.click('새로고침');
 assert.match(t.controls.textContent,/803,000코인을 돌려받았습니다.*코인 부족/);assert(t.btn('입찰하기').disabled);
 log('Auction stock, live price validation, confirmation, idempotent network retry, held coins, refund and history');

 now=62001;session++;
 Object.assign(lot,{id:randomUUID(),item:'ruby',minimum:150000,startPrice:150000,price:0,leader:null,step:15000,myBid:0,bids:0,quality:null,epic:false});
 let release;
 delayRefresh=new Promise(resolve=>release=resolve);
 const calls=t.calls.length;clock();clock();clock();assert.equal(t.calls.length,calls+1);
 assert(t.btn('입찰하기').disabled);
 release();await tick();assert.equal(input().valueAsNumber,150000);
 const late=t.click('입찰하기');now+=10800000;clock();
 t.click(t.dlg.querySelector('.tradeAccept'));await late;await tick();
 assert.match(t.document.querySelector('.bdMessage').textContent,/마감/);dismiss();
 assert.equal(t.calls.filter(c=>c.op==='auctionBid').length,2);
 t.click('구매 요청');await tick();assert.equal(clock,null);assert.match(t.controls.textContent,/요청자1/);
 delayRefresh=new Promise(resolve=>release=resolve);
 t.click('경매');await t.click('판매');release();await tick();
 assert.match(t.controls.textContent,/판매자1/);assert(!input());assert.equal(clock,null);
 log('Auction expiration redraws once, blocks late confirmation and ignores delayed data on another board');
}
async function expanded(){
 const t=harness({notices:true});await t.enter();
 assert.deepEqual(t.calls[0],{op:'list',offset:0,side:'sale',category:'all'});
 assert(t.saleNotice.open);assert.match(t.saleNotice.textContent,/구매자 판매알림구매자/);assert.match(t.saleNotice.textContent,/판매자 구매알림판매자/);
 await t.click(t.saleNotice.querySelector('button'));assert(!t.saleNotice.open);assert.deepEqual(t.calls.at(-1),{op:'ackSales',ids:[notice],purchaseIds:[purchaseId]});
 log('Combined buy and sale notices, counterparty labels and disjoint ack arrays');
 const tab=async (name,side,category,rows)=>{
  await t.click(name);await tick();
  assert.deepEqual(t.calls.at(-1),{op:'list',offset:0,side,category});assert.equal(t.btn(name).getAttribute('aria-pressed'),'true');
  assert.equal(t.rows().length,rows,t.controls.textContent);
 };
 await tab('장비','sale','gear',1);assert.match(t.list(),/판매자1/);
 await tab('장신구','sale','acc',1);assert.match(t.list(),/판매자2/);
 await tab('기타 물품','sale','etc',1);assert.match(t.list(),/등록 취소/);
 await tab('전체','sale','all',3);
 log('Sale category filters, offset reset and own cancel action');
 const delayed=harness({delayed:true});await delayed.enter();delayed.click('장비');delayed.click('장신구');await sleep(65);
 assert.match(delayed.list(),/판매자2/);assert.doesNotMatch(delayed.list(),/판매자1/);
 log('Slow earlier category response cannot overwrite the most recent listing');
 t.click('판매 등록');
 const [item,person]=t.controls.querySelectorAll('select');
 assert(item);assert(!item.options.some(o=>['j0','rodS0'].includes(o.value)));
 assert.match(item.options.find(o=>o.value==='ruby').textContent,/1개/);
 const [items,scope]=t.controls.querySelectorAll('.babaPicker');
 t.click(items);const picker=t.document.querySelector('.bdPicker');assert.ok(picker.open);
 const gem=picker.querySelectorAll('.bdRow').find(row=>row.querySelector('img')?.src==='mock://rubyGem');
 t.click(gem);assert.equal(item.value,'rubyGem');assert(!picker.isConnected);
 t.click(scope);t.click(t.document.querySelectorAll('.bdRow')[person.options.findIndex(o=>o.value==='named')]);
 assert.equal(person.value,'named');
 const [qty,price,target]=t.controls.querySelectorAll('input');
 t.write(qty,3);t.write(price,2150);assert(t.btn('판매 등록').disabled);
 t.write(target,'구');await sleep(300);t.click('구매자');assert(!t.btn('판매 등록').disabled);
 const pending=t.click('판매 등록');assert.match(t.$('tradeNote').textContent,/지정 구매자 구매자/);await t.accept(pending);
 const post=t.calls.find(c=>c.op==='post');assert.equal(post.target,'구매자');assert.equal(post.qty,3);assert.equal(post.price,2150);assert.equal(post.item,'rubyGem');assert.equal(post.side,'sale');
 log('Named sale and buyer search, equipped units across heroes and default jig excluded');
 await tab('구매 요청','request','all',3);assert.match(t.list(),/요청자1/);assert.doesNotMatch(t.list(),/판매자1/);
 await tab('장비','request','gear',1);assert.match(t.list(),/요청 취소/);
 await tab('장신구','request','acc',1);
 await tab('기타 물품','request','etc',1);assert.match(t.list(),/요청자1/);
 await tab('전체','request','all',3);
 log('Request filters, own/other request distinction, both sides separated');
 await requestForm(t);
}
async function requestForm(t){
 const cat=t.RPG.requestCatalog();assert.equal(new Set(cat.map(g=>g.id)).size,335);assert.equal(cat.length,335);
 assert.equal(t.RPG.requestKey('christopherRing'),'christopherRing');
 assert.equal(cat.find(g=>g.id==='christopherRing')?.type,'acc');
 assert.ok(!cat.some(g=>/^(rod|reel)B\d/.test(g.id)));
 for(const id of ['rodS10High','reelS10High','rodS21High','reelS21High','eclipseRing','predatorNecklace','fullMoonJig','moonScale','forgeStone','cursedRod','cursedReel','cursedRing','captainHat','captainJacket','captainBoots','soulNecklace','crystalTiara','crystalBrooch','crystalBrooch_100','whiteQuartz','blackQuartz','amethyst','roseQuartz','raulRing','museNecklace','want_crystalRod_S','want_crystalReel_S','whaleLeather','whaleBaleen','orcaTooth','whaleWing','snowHat','snowShirt','snowPants','snowBoots'])assert(cat.some(g=>g.id===id),id);
 assert(!cat.some(g=>g.id==='j0'||g.id==='serpentLeather'));
 for(const [kind,definition] of Object.entries(t.RPG.canalItems)){
  const item=cat.find(g=>g.id==='want_'+kind);
  assert.equal(item.type,definition.type);
  assert.equal(t.RPG.marketCategory(item.id),definition.type==='hat'?'gear':'acc');
 }
 const count=id=>cat.filter(g=>t.RPG.marketCategory(g.id)===id).length;
 assert.equal(count('gear'),127);assert.equal(count('acc'),183);assert.equal(count('etc'),25);
 const mirror=cat.find(g=>g.id==='want_queenMirror');
 assert.equal(mirror.type,'acc');
 assert.equal(mirror.level,115);
 assert.equal(t.RPG.marketCategory(mirror.id),'acc');
 assert.match(mirror.description,/카운터 무효 확률 50%/);
 for(const id of ['queenMirror_10_10','queenMirror_13_27','queenMirror_30_30']){
  assert.equal(t.RPG.requestKey(id),mirror.id);
  assert.notEqual(t.RPG.requestKey('forge1_'+id),mirror.id);
 }
 for(const kind of ['crystalTiara',...t.RPG.castleAccessories]){
  const variants=cat.filter(g=>t.RPG.goods[g.id]?.art===kind);
  assert.equal(variants.length,11);
  for(let n=5;n<=15;n++){
   const id=n===10?kind:kind+'_'+n;
   assert.equal(t.RPG.requestKey(id),id);
   assert.ok(variants.find(g=>g.id===id).name.includes('카운터 무효 확률 '+n+'%'));
  }
 }
 const currentRow=(match)=>t.rows().find(r=>match.test(r.textContent));
 assert(currentRow(/요청자2/).querySelector('button').disabled,'another hero equipped the second necklace');
 assert(!currentRow(/요청자1/).querySelector('button').disabled);
 const fulfilled=t.click(currentRow(/요청자1/).querySelector('button'));assert.match(t.$('tradeNote').textContent,/요청자1/);
 assert.equal(t.$('tradeTitle').textContent,'판매할까요?');t.checkTotal('받을 금액','3,177코인');await t.accept(fulfilled);
 const sell=t.calls.at(-1);assert.equal(sell.op,'fulfill');assert.equal(sell.listing,reqId);assert.equal(sell.item,'rubyGem');assert.equal(sell.side,'request');
 const withdraw=t.click('요청 취소');assert.match(t.$('tradeNote').textContent,/전액/);await t.accept(withdraw);
 assert.equal(t.calls.at(-1).op,'withdraw');assert.equal(t.calls.at(-1).listing,fixtureRequests[2].id);
 log('Requests fulfilled with precise item key, withdraw confirms entire refund, worn accessory unavailable');
 t.click('구매 요청 등록');
 const searchResults=()=>t.controls.querySelector('.marketResults'),opts=()=>t.buttons(searchResults());
 const fields=()=>t.controls.querySelectorAll('input');
 const submit=()=>t.btn('구매 요청 등록');assert(submit().disabled);assert.equal(opts().length,cat.length);
 const [search,qty,price]=fields();assert.equal(search.type,'search');assert.equal(qty.type,'number');assert.equal(price.type,'number');
 t.write(search,'루비');assert.equal(opts().length,2);
 t.write(search,' zz_UNMATCHED_zz ');assert.equal(opts().length,0);assert.match(t.controls.textContent,/검색 결과가 없습니다/);
 t.write(search,'에메 랄드');assert.equal(opts().length,1);t.click(opts()[0]);assert(submit().disabled);
 t.write(price,4900);assert(!submit().disabled);t.write(search,'사파이어');assert(submit().disabled,'changing search must clear previous selection');
 assert.equal(opts().length,1);t.click(opts()[0]);assert(!t.hero.bag.sapphireGem);
 for(const n of [0,-1,1.25,Number.MAX_SAFE_INTEGER+1]){t.write(qty,n);assert(submit().disabled)}
 t.write(qty,4);
 for(const p of [0,-2,5.5,t.hero.coins+1]){t.write(price,p);assert(submit().disabled)}
 t.write(price,4900);assert(!submit().disabled);assert.match(t.controls.textContent,/등록 후 잔액 5,100코인/);
 const before=t.calls.length, cancel=t.click(submit());assert.equal(t.$('tradeName').textContent,'사파이어');assert.equal(t.$('tradeQuantity').textContent,'수량 4개');t.checkTotal('보관 금액','4,900코인');assert.match(t.$('tradeNote').textContent,/전액/);
 await t.accept(cancel,true);assert.equal(t.calls.length,before);
 await t.accept(t.click(submit()));const job=t.calls.at(-1);
 assert.equal(job.op,'request');assert.equal(job.side,'request');assert.equal(job.item,'sapphireGem');assert.equal(job.qty,4);assert.equal(job.price,4900);assert(job.requestId);
 log('335 unique catalog entries, search/reset, unowned item request, unsafe qty/price blocked, lot total, cancel and confirm');
 t.click('구매 요청 등록');t.click('장신구');assert.equal(opts().length,183);
 const searchAccessories=fields()[0];
 t.write(searchAccessories,'여왕의 거울');assert.equal(opts().length,1);
 t.write(searchAccessories,'크리스토퍼의 반지');assert.equal(opts().length,1);
 t.write(searchAccessories,'크리스탈 브로치');assert.equal(opts().length,51);
 t.write(searchAccessories,'크리스탈 티아라');assert.equal(opts().length,11);
 t.write(searchAccessories,'티아라 무효 5%');assert.equal(opts().length,1);
 t.write(searchAccessories,'티아라 카운터 무효 확률 5%');assert.equal(opts().length,1);
 t.write(searchAccessories,'수호반지');assert.equal(opts().length,42);
 t.write(searchAccessories,'라울의 수호 반지');assert.equal(opts().length,11);
 t.write(searchAccessories,'뮤즈의 공명 목걸이');assert.equal(opts().length,11);
 t.write(searchAccessories,'뮤즈 무효 15%');assert.equal(opts().length,1);
 t.write(searchAccessories,'허리벨트');assert.equal(opts().length,6);
 t.write(searchAccessories,'');t.click('기타 물품');assert.equal(opts().length,25);t.click('장비');assert.equal(opts().length,127);
 const [filter,,coin]=fields();
 t.write(filter,'의류 모자');assert.equal(opts().length,3);for(const name of ['선장의 모자','설원 모자','패왕의 투구'])assert.ok(opts().some(o=>o.textContent.includes(name)));
 t.write(filter,'패왕');assert.equal(opts().length,1);assert.match(opts()[0].textContent,/패왕의 투구/);
 t.write(filter,'상의');assert.ok(opts().some(o=>o.textContent.includes('선장의 자켓')));
 assert.ok(!opts().some(o=>o.textContent.includes('선장의 모자')));
 t.write(filter,'에픽 로드 S등급');assert.equal(opts().length,4);
 t.write(filter,'크리스탈 로드 S등급');assert.equal(opts().length,1);t.click(opts()[0]);
 assert.match(t.controls.querySelector('.marketPreview').textContent,/카운터 무효 확률 5~15%/);
 t.write(filter,'집성 로드 S등급');assert.equal(opts().length,1);assert.match(opts()[0].textContent,/왕국의 집성 로드/);
 t.write(filter,'왕국기사의 로드 S등급');assert.equal(opts().length,1);t.click(opts()[0]);t.write(coin,10000);
 const epic=t.click(submit());assert.match(t.$('tradeNote').textContent,/내구도 100/);assert.match(t.$('tradeNote').textContent,/세부 옵션/);await t.accept(epic);
 assert.equal(t.calls.at(-1).item,'want_rod_S');assert.equal(t.calls.at(-1).category,'gear');
 log('Registration category totals and grade-specific epic request at full balance');
 const stockA=t.RPG.rollEpic('royalrod',()=>.95),stockB=t.RPG.rollEpic('royalrod',()=>.97);
 const original=fixtureRequests[2];
 fixtureRequests[2]={...original,item:'want_rod_S',mine:false,buyer:'에픽구매자'};
 t.hero.bag[stockA]=1;t.hero.bag[stockB]=1;t.hero.wornStock={[stockA]:[26],[stockB]:[83]};
 await t.click('새로고침');await tick();assert(t.btn('판매하기').disabled);assert.match(t.list(),/내구도 100 수량 부족/);
 t.hero.wornStock={};await t.click('새로고침');await tick();assert(t.btn('판매하기').disabled);
 const choose=t.controls.querySelector('select');assert.equal(choose.options.length,3);t.write(choose,stockB);assert(!t.btn('판매하기').disabled);
 await t.accept(t.click('판매하기'));assert.equal(t.calls.at(-1).item,stockB);assert.equal(t.calls.at(-1).listing,original.id);
 log('Damaged epic gear blocked, multiple exact stat variants require explicit selection and send selected key');
 fixtureRequests[2]=original;
 t.click(t.$('portShop').querySelector('[data-port-home]'));await t.enter();
 assert.deepEqual(t.calls.at(-1),{op:'list',offset:0,side:'sale',category:'all'});log('Reopen resets to default sale view');
}

async function lockedMarket(){
 const t=harness();
 t.RPG.command(t.state,'setTradeLock','rubyGem',true);
 await t.enter();
 await t.click('판매 등록');
 assert(!t.controls.querySelector('select').options.some(o=>o.value==='rubyGem'));
 await t.click('구매 요청');await tick();
 const request=t.rows().find(row=>row.textContent.includes('요청자1'));
 assert(request.querySelector('button').disabled);
 t.RPG.command(t.state,'setTradeLock','rubyGem',false);
 await t.click('새로고침');await tick();
 const pending=t.click(t.rows().find(row=>row.textContent.includes('요청자1')).querySelector('button'));
 assert.equal(t.dlg.querySelector('.tradeAccept').textContent,'판매하기');
 await t.accept(pending,true);
 assert(!t.calls.some(p=>p.op==='fulfill'));
}
async function sellerPreview(){
 const t=harness();
 // These reels share a displayed name and grade. The original-format key doubles the last two stats.
 const older='knight_50_20_180_20_20', newer='knightv2_48_19_199_39_38';
 t.hero.bag[older]=2;t.hero.bag[newer]=1;
 assert.equal(t.RPG.goods[older].name,t.RPG.goods[newer].name);
 assert.equal(t.RPG.goods[older].grade,'S');
 const stats={
  [older]:['릴링 +50%p','릴링 미스 −20%p','180cm/회전','보물 발견 +40%','보스 등장 +40%'],
  [newer]:['릴링 +48%p','릴링 미스 −19%p','199cm/회전','보물 발견 +39%','보스 등장 +38%']
 };
 function checkStats(text,id){
  for(const stat of stats[id])assert.ok(text.includes(stat),stat+' missing from '+text);
  for(const stat of stats[id===older?newer:older])assert.ok(!text.includes(stat),stat+' from the wrong reel in '+text);
 }
 await t.enter();await t.click('장비');await t.click('판매 등록');
 const selectors=()=>t.controls.querySelectorAll('select');
 const fields=()=>t.controls.querySelectorAll('input');
 let [item,audience]=selectors();
 let [qty,price,target]=fields();
 const preview=()=>t.controls.querySelector('.marketPreview').textContent;
 assert.equal(item.value,older);
 const optionFor=id=>item.options.find(option=>option.value===id).textContent;
 for(const id of [older,newer])assert.ok(stats[id].some(stat=>optionFor(id).includes(stat)),optionFor(id));
 checkStats(preview(),older);
 t.write(qty,2);t.write(price,6500);
 assert.equal(t.btn('판매 등록').disabled,false);
 t.write(item,newer);
 assert.equal(qty.value,'1');
 checkStats(preview(),newer);
 t.write(qty,2);assert.equal(t.btn('판매 등록').disabled,true);
 t.write(qty,1);t.write(audience,'named');
 assert.equal(t.btn('판매 등록').disabled,true);
 t.write(target,'구');await sleep(300);t.click('구매자');
 const named=t.click('판매 등록');
 const note=()=>t.$('tradeNote').textContent;
 checkStats(note(),newer);
 assert.match(note(),/지정 구매자 구매자/);
 assert.equal(t.$('tradeTitle').textContent,'판매 등록할까요?');t.checkTotal('등록 총액','6,500코인');
 await t.accept(named,true);
 assert.ok(!t.calls.some(p=>p.op==='post'));
 await t.accept(t.click('판매 등록'));
 const namedPost=t.calls.at(-1);
 assert.deepEqual([namedPost.op,namedPost.item,namedPost.qty,namedPost.price,namedPost.target],['post',newer,1,6500,'구매자']);
 await t.click('판매 등록');
 [item,audience]=selectors();[qty,price,target]=fields();
 t.write(item,older);t.write(qty,2);t.write(price,6500);t.write(audience,'public');
 checkStats(preview(),older);
 const publicSale=t.click('판매 등록');checkStats(note(),older);
 assert.match(note(),/공개 판매/);
 assert.ok(t.$('tradeName').textContent.includes(t.RPG.goods[older].name));assert.equal(t.$('tradeQuantity').textContent,'수량 2개');
 await t.accept(publicSale);
 const posted=t.calls.filter(p=>p.op==='post');assert.equal(posted.length,2);
 assert.deepEqual([posted[1].item,posted[1].qty,posted[1].price,posted[1].target],[older,2,6500,'']);
 await t.click('전체');await t.click('판매 등록');
 [item]=selectors();t.write(item,newer);checkStats(preview(),newer);
 t.write(item,'rubyGem');assert.ok(preview().includes(t.RPG.goods.rubyGem.effect));
 assert.ok(!preview().includes('릴 회수량'));
 log('Same-grade original and current reels show their own five stats, confirm and post the right key, and clear stale options when switching to a material');
}

async function labListing(){
 const t=harness(),base=t.RPG.rollEpic('fusionRod',()=>.9999),id='lab_'+base;
 Object.assign(t.hero.bag,{[id]:1,tranium:20});
 await t.enter();await t.click('판매 등록');
 const item=t.controls.querySelectorAll('select')[0];
 assert.ok(item.options.some(o=>o.value===id));
 assert.ok(item.options.some(o=>o.value==='tranium'));
 t.write(item,id);
 const preview=t.controls.querySelector('.marketPreview');
 assert.match(preview.textContent,/강화 \+20%/);
 assert.match(preview.textContent,/버티기 2880/);
 assert.match(preview.textContent,/즉사 72%/);
 assert.ok(preview.querySelector('.epicItemLabel'));
 const [,price]=t.controls.querySelectorAll('input');
 t.write(price,57000);
 const confirmation=t.click('판매 등록');
 assert.match(t.$('tradeNote').textContent,/버티기 2880/);
 assert.match(t.$('tradeNote').textContent,/연구소 강화 기회/);
 await t.accept(confirmation);
 assert.equal(t.calls.at(-1).item,id);
 await t.click('구매 요청');await tick();await t.click('구매 요청 등록');
 const catalog=t.controls.querySelector('.marketResults');
 assert.ok(!catalog.textContent.includes('강화 +20%'));
 assert.ok(catalog.textContent.includes('트라니륨'));
 log('Upgraded epics show exact stats, stay out of ordinary requests and post with the enhanced key, while tranium is tradable');
}

async function epicLabels(){
 const sales=[], requests=[], t=harness({sales,requests});
 const variants=[];
 const grades=['S','A','B','C'], rolls=[.95,.7,.5,.1];
 const nickname='에픽 낚시꾼';
 for(const family of ['royalrod','knight','fusionRod','fusionReel','crystalRod','crystalReel']){
  for(const [i,grade] of grades.entries()){
   const id=t.RPG.rollEpic(family,()=>rolls[i]), g=t.RPG.goods[id];
   assert.equal(g.grade,grade);
   variants.push({id,name:g.name});
   sales.push({id:randomUUID(),seller:nickname,item:id,qty:1,price:800,mine:false});
   requests.push({id:randomUUID(),buyer:nickname,item:t.RPG.requestKey(id),qty:1,price:800,mine:false});
  }
 }
 sales.push({id:randomUUID(),seller:nickname,item:'rubyGem',qty:1,price:900,mine:false});
 requests.push({id:randomUUID(),buyer:nickname,item:'rubyGem',qty:1,price:900,mine:false});
 const labels=el=>el.querySelectorAll('.epicItemLabel');
 function assertLabel(el){
  const hits=labels(el);assert.ok(hits.length>0,el.textContent);
  for(const hit of hits){assert.equal(hit.tagName,'SPAN');assert.equal(hit.textContent,'에픽');assert.equal(hit.children.filter(child=>child.tagName!=='TEXT').length,0)}
 }
 function checkBoard(){
  for(const {name} of variants){
   const row=t.rows().find(r=>r.textContent.includes(name));assert.ok(row,name);
   assertLabel(row);
   const member=row.querySelector('small');assert.ok(member.textContent.includes(nickname));assert.equal(labels(member).length,0);
  }
  const ordinary=t.rows().find(r=>r.querySelector('strong').textContent.startsWith(t.RPG.goods.rubyGem.name));
  assert.ok(ordinary.textContent.includes(nickname));assert.equal(labels(ordinary).length,0);
 }
 await t.enter();checkBoard();
 const buy=t.click(t.rows()[0].querySelector('button'));assertLabel(t.$('tradeName'));await t.accept(buy,true);
 const rod=t.rows().find(row=>row.textContent.includes('크리스탈 로드 [S등급]'));
 assert.match(rod.querySelector('small').textContent,/카운터 무효 확률 15%/);
 const inspect=t.click(rod.querySelector('button'));assert.match(t.$('tradeNote').textContent,/카운터 무효 확률 15%/);await t.accept(inspect,true);
 const simple=t.click(t.rows().at(-1).querySelector('button'));assert.equal(labels(t.dlg).length,0);await t.accept(simple,true);
 await t.click('구매 요청');await tick();checkBoard();
 t.click('구매 요청 등록');
 const catalog=t.controls.querySelector('.marketResults');
 for(const {name} of variants){const item=t.buttons(catalog).find(b=>b.textContent.includes(name));assertLabel(item)}
 const gem=t.buttons(catalog).find(b=>b.textContent.startsWith('사파이어'));assert.equal(labels(gem).length,0);
 log('All four epic grades in all six families have a text-only label in market lists, confirmations, and catalog while ordinary items and member names stay plain');
}


async function epicForgeReceipts(){
 const receipts=new Map();
 let loseFirstResponse=true;
 const t=harness({forgeApi:(p,RPG,state)=>{
  if(!receipts.has(p.requestId)){
   receipts.set(p.requestId,{crafted:RPG.command(state,p.op,p.id,p.slot)});
  }
  if(loseFirstResponse){loseFirstResponse=false;throw Object.assign(Error('응답 끊김'),{code:'NETWORK'})}
  return receipts.get(p.requestId);
 }});
 for(const recipe of [t.RPG.kingdomRecipe,t.RPG.rodRecipe])for(const [id,qty] of Object.entries(recipe)){
  t.hero.bag[id]=(t.hero.bag[id]||0)+qty;
 }
 t.hero.coins=30000;
 await t.enter('donga');await t.click('부품 조립');
 const dialog=t.$('catchTreasure'),workshop=t.$('portShop');
 const confirm=()=>t.click(dialog.querySelector('button'));
 function checkItem(id,art){
  const g=t.RPG.goods[id];
  assert.ok(dialog.open&&workshop.open);
  assert.equal(t.$('catchTreasureTitle').textContent,'에픽 장비 조립 완료!');
  assert.ok(t.$('catchTreasureName').textContent.includes(g.name));
  assert.match(t.$('catchTreasureName').textContent,/에픽/);
  assert.ok(dialog.querySelector('img').src.startsWith(art));
  assert.deepEqual(t.$('catchTreasureEffect').children.map(row=>row.textContent),
   g.effect.split(' · ').filter(row=>row!==g.grade+'등급'&&!row.startsWith('에픽 ')));
  assert.equal(t.controls.inert,false);
 }
 await t.click(/^왕국기사의릴 조립/);
 assert.equal(dialog.open,false);
 const reelRequest=t.calls.at(-1).requestId;
 await t.click(/이전 요청 결과 확인/);
 assert.equal(t.calls.at(-1).requestId,reelRequest);
 checkItem(receipts.get(reelRequest).crafted,'knight.webp');
 assert.equal(t.hero.coins,25000);
 // A real catch waiting behind the forge must use the ordinary treasure title and description.
 t.notifyTreasure('ruby');
 confirm();assert.ok(dialog.open);assert.equal(t.$('catchTreasureTitle').textContent,'보물 획득!');
 assert.equal(dialog.querySelector('img').src,'ruby.webp');confirm();
 assert.equal(dialog.open,false);assert.ok(workshop.open);
 for(const id of ['raulRing_5','museNecklace_15','raulRing','museNecklace','crystalTiara','crystalTiara_5','crystalTiara_15']){
  const g=t.RPG.goods[id];
  t.notifyTreasure(id);
  assert.ok(dialog.open);
  assert.equal(dialog.querySelector('img').src,g.art+'.webp');
  assert.ok(t.$('catchTreasureName').textContent.includes(g.name));
  assert.ok(t.$('catchTreasureEffect').textContent.includes('카운터 무효 확률 '+Math.round(g.reflectGuard*100)+'%'));
  confirm();
 }
 for(const kind of Object.keys(t.RPG.crystalRecipes)){
  const id=t.RPG.rollEpic(kind,()=>.25);
  t.notifyCrafted(id);checkItem(id,kind+'.webp');confirm();
 }
 const before=t.calls.length;
 await t.accept(t.click(/^왕국기사의 로드 조립/),true);
 assert.equal(t.calls.length,before);assert.equal(dialog.open,false);
 await t.accept(t.click(/^왕국기사의 로드 조립/));
 const rodId=receipts.get(t.calls.at(-1).requestId).crafted;
 checkItem(rodId,'royal.webp');
 const receipt=workshop.querySelector('.portStatus');
 assert.ok(receipt.textContent.includes(t.RPG.goods[rodId].name));
 const requestCount=t.calls.length;
 confirm();
 await t.click(receipt.querySelector('.craftReplay'));
 checkItem(rodId,'royal.webp');
 assert.equal(t.calls.length,requestCount);
 assert.equal(t.hero.coins,5000);
 confirm();assert.equal(dialog.open,false);assert.ok(workshop.open);
 // Even a Lv.95 character with every material and enough coins must visit the lab.
 t.hero.xp=t.RPG.xpForLevel(95);
 Object.assign(t.hero.bag,t.RPG.fusionRecipe);
 t.hero.coins=t.RPG.fusionForgeCost;
 for(const part of Object.values(t.RPG.recipes).flat())t.hero.bag[part]=1;
 await t.click('부품 조립');
 assert.doesNotMatch(t.controls.textContent,/왕국의 집성|학자의 텅스텐 지그|트라니륨/);
 for(const id of ['electricRod','electricReel']){
  const row=t.rows().find(r=>r.textContent.includes(t.RPG.goods[id].name));
  assert.ok(row,id);
  assert.equal(row.textContent.includes('장력 100% 초과'),id==='electricReel');
  await t.click(row.querySelector('button'));
  assert.equal(t.calls.at(-1).op,'assemble');
  assert.equal(t.calls.at(-1).id,id);
  assert.equal(t.hero.bag[id],1);
  assert.ok(dialog.open&&workshop.open);
  assert.equal(t.$('catchTreasureTitle').textContent,'장비 조립 완료!');
  assert.equal(t.$('catchTreasureName').textContent,t.RPG.goods[id].name);
  assert.equal(dialog.querySelector('img').src,id+'.webp');
  assert.deepEqual(t.$('catchTreasureEffect').children.map(row=>row.textContent),t.RPG.goods[id].effect.split(' · '));
  confirm();
 }
 // Repairs still accept lab equipment. Its private crafting receipt remains usable.
 for(const kind of ['fusionRod','fusionReel']){
  const id=t.RPG.rollEpic(kind,()=>.95);
  t.hero.bag[id]=1;t.hero.wornStock={[id]:[70]};
  await t.click('장비 수리');
  const row=t.rows().find(r=>r.textContent.includes(t.RPG.goods[id].name));
  assert.ok(row,kind);
  await t.click(row.querySelector('button'));
  assert.equal(t.calls.at(-1).op,'repair');
  assert.equal(t.calls.at(-1).id,id);
  assert.equal(dialog.open,false);
  assert.equal(receipt.querySelector('.craftReplay'),null);
  assert.equal(t.hero.wornStock[id].length,0);
  t.notifyCrafted(id);
  checkItem(id,kind+'.webp');
  confirm();
 }
 for(const [part,n] of Object.entries(t.RPG.fusionRecipe))assert.equal(t.hero.bag[part],n);
 t.notifyCrafted('scholarJig');
 assert.equal(t.$('catchTreasureTitle').textContent,'지그 조립 완료!');
 assert.equal(t.$('catchTreasureName').textContent,'학자의 텅스텐 지그');
 assert.equal(dialog.querySelector('img').src,'scholarJig.webp');
 assert.deepEqual(t.$('catchTreasureEffect').children.map(r=>r.textContent),t.RPG.goods.scholarJig.effect.split(' · '));
 confirm();assert.equal(dialog.open,false);
 log('Donga keeps knight and electric recipes, repairs lab gear without crafting it, and shows private receipts without double charges');
}
