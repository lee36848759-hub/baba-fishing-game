'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {randomUUID}=require('node:crypto');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(__dirname+'/../'+file,'utf8');
const RPG=runInNewContext(read('rpg/model.js')+';RPG');

// Exercise the real shop and model with a deterministic clock and a local receipt store.
async function shop({id='rodS0',coins=200000,stones=14,locked=false,stoneLocked=false,rolls=[0],drop=false,
 heroName='usopp',gear={},view='forge',cues=[]}={}){
 const state=RPG.fresh();
 RPG.command(state,'create',heroName);
 const hero=RPG.current(state);
 Object.assign(hero,gear);
 hero.coins=coins;hero.bag[id]=1;hero.bag.forgeStone=stones;state.tradeLocks={[id]:locked,forgeStone:stoneLocked};
 const make=tag=>({
  tag,dataset:{},children:[],events:{},classList:{add(){},remove(){}},parentElement:{},
  get valueAsNumber(){return Number(this.value)},
  removeAttribute(k){delete this[k]},
  toggleAttribute(k,on){if(on)this.setAttribute(k,"");else this.removeAttribute(k);return on},
  append(...nodes){this.children.push(...nodes)},
  replaceChildren(...nodes){this.children=nodes},
  setAttribute(k,v){this[k]=v},
  querySelectorAll(){return []},
  querySelector(k){return this[k]??=make(k)},
  addEventListener(k,fn){this.events[k]=fn},
  showModal(){this.open=true},
  close(){this.open=false;this.events.close?.()},
  focus(){}
 });
 const open=make('button'),nodes={},storage=new Map(),requests=[],receipts=new Map(),timers=[];
 open.dataset.portOpen=view;
 const setup=runInNewContext(read('rpg/port/shops.js')+';setupPort',{
  RPG,crypto:{randomUUID},clearInterval,setTimeout(fn,ms){timers.push({fn,ms})},
  document:{createElement:make,getElementById:k=>nodes[k]??=make(k),querySelectorAll:()=>[open]},
  sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  setEpicItemText(el,text){el.textContent=text;return el}
 });
 setup({
  forgeSound:cue=>cues.push(cue),
  state:()=>state,hero:()=>hero,member:()=>'user1',image:id=>id+'.webp',gearEffect:id=>RPG.goods[id].effect||id,
  api:async(action,data)=>{
   assert.equal(action,'rpg');assert.ok(['forge','sellForgeStone','repair'].includes(data.op));requests.push({...data});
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
 if(view==='forge')start();
 const banner=find('forgeBanner');
 const findShop=label=>all(controls).find(n=>n.textContent===label||n.className===label);
 return {port,controls,banner,find,findShop,nodes,hero,state,requests,storage,finish,start};
}

test('the repair counter includes the surcharge in the button price and submits that price',async()=>{
 const id='forge7_lab_deepSeaRod';
 const visit=coins=>shop({view:'donga',id,coins,gear:{rod:id,condition:{rod:50}}});
 const short=await visit(3308);
 assert.match(short.controls.children.map(node=>node.textContent).join(' '),/기준가의 1\.4%/);
 assert.equal(short.findShop('3,309코인 수리').disabled,true);
 const {findShop,hero,requests}=await visit(3309);
 assert.match(findShop('tradeRow').children[1].children[1].textContent,/1,471코인 포함/);
 const button=findShop('3,309코인 수리');
 assert.equal(button.disabled,false);
 await button.onclick();
 assert.equal(requests[0].repairCost,3309);
 assert.equal(hero.coins,0);assert.equal(hero.condition.rod,100);
});

test('the forge greeting is visible artwork in the shop, independent of an external image request',()=>{
 const html=read('index.html'),css=read('rpg/port/shops.css');
 const scene=html.match(/<div class="portPicture">([\s\S]*?)<p class="portSpeech">/)[1];
 const shout=scene.match(/<svg class="forgeShout"[\s\S]*?<\/svg>/)[0];
 assert.match(shout,/<title>내래 고도의기술을 보여주갓어!<\/title>/);
 for(const line of ['call','boast','punch']){
  assert.ok(shout.includes('id="forge-'+line+'"'));
  assert.ok(shout.includes('href="#forge-'+line+'"'));
 }
 assert.doesNotMatch(css,/forgeShout\.svg/);
 assert.match(css,/#portShop \.forgeShout\{display:none/);
 assert.match(css,/#portShop\[data-view=forge\] \.forgeShout\{\s*display:block;[^}]*pointer-events:none/);
});

test('selecting a piece previews it, blocks duplicate presses and waits for the full glow before showing success',async()=>{
 const {port,controls,banner,find,hero,requests,storage,finish,findShop}=await shop();
 assert.equal(port.img.src,'rpg/port/forge.webp?v=smith-3');
 assert.match(port.img.alt,/내래 고도의기술을 보여주갓어!/);
 assert.equal(port.h2.textContent,'Mr.대장간');
 assert.equal(controls.children.find(el=>el.tag==='table').children.length,8);
 assert.deepEqual(findShop('forgeRates').children.slice(1).map(tr=>tr.children[2].textContent),['1개','2개','3개','4개','5개','6개','7개']);
 find('forgeChoice').onclick();
 assert.ok(find('현재 0강')&&find('성공 시 1강')&&find('버티기'));
 assert.ok(find('35')&&find('36.4')&&find('+6%p')&&find('+6.24%p'));
 assert.equal(find('details'),undefined);
 assert.ok(!find('성공률')&&!find('70%')&&!find('forgeWarning')&&find('+0% → +4%')&&find('10,000코인'));
 assert.ok(find('강화석 1개 필요')&&find('보유 14개'));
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
 assert.equal(find('forgeRing').dataset.level,'1');
 assert.ok(find('이전 0강')&&find('결과 1강')&&find('+6.24%p'));
 assert.equal(hero.coins,190000);assert.equal(hero.bag.forge1_rodS0,1);
 assert.equal(hero.bag.forgeStone,13);assert.ok(find('10,000코인 · 강화석 1개 사용'));
 find('다음 강화 보기').onclick();
 assert.ok(find('2강 도전'));assert.equal(requests.length,1);
 assert.ok(find('강화석 2개 필요')&&find('보유 13개'));
});

test('a stackable accessory shows its reduced forge growth in the preview and result',async()=>{
 const {banner,find,hero,finish}=await shop({id:'a5'});
 find('forgeChoice').onclick();
 assert.ok(find('+0% → +2%')&&find('+10%')&&find('+10.2%'));
 const pending=find('1강 도전').onclick();
 finish();await pending;
 assert.equal(banner.dataset.stage,'success');
 assert.equal(hero.bag.forge1_a5,1);
 assert.ok(find('누적 능력치 +2%')&&find('+10.2%'));
});

test('an equipped MAX bonus shows effective encounter chances and their ceilings before and after forging',async()=>{
 const id='forge3_fusionRod_2400_70_150_60_60';
 const {find,hero,requests,finish}=await shop({id,heroName:'luffy',gear:{
  rod:id,jig:'scholarJig',slots:Array(4).fill('strawHat'),xp:RPG.xpForLevel(100)
 }});
 find('forgeChoice').onclick();
 const rows=()=>Object.fromEntries(find('forgeCompare').children[1].children.filter(tr=>tr.children.length===3)
  .map(tr=>[tr.children[0].textContent,tr.children.slice(1).map(x=>x.textContent)]));
 assert.ok(find('장착 기준 · 파워후킹 적중 시 실제 MAX 확률'));
 assert.deepEqual(rows()['보스 (상한 35%)'],['35%','35%']);
 assert.deepEqual(rows()['일반 (상한 40%)'],['19.875%','20.25%']);
 assert.deepEqual(rows()['메가급 보스 (상한 30%)'],['26.925%','27.15%']);
 assert.deepEqual(rows()['울트라급 (상한 25%)'],['7.95%','8.1%']);
 assert.equal(hero.rod,id);
 assert.equal(requests.length,0);
 const attempt=find('4강 도전').onclick();
 finish();await attempt;
 assert.equal(hero.rod,'forge4_fusionRod_2400_70_150_60_60');
 assert.deepEqual(rows()['보스 (상한 35%)'],['35%','35%']);
});

test('the rainbow only appears on the completed 7th level, including a researched accessory',async()=>{
 const {banner,find,hero,finish}=await shop({id:'forge6_lab_poseidonManica'});
 find('forgeChoice').onclick();find('7강 도전').onclick();
 const box=find('input');box.checked=true;box.onchange();
 const attempt=find('7강 도전 확정').onclick();
 assert.equal(banner.dataset.stage,'glow');
 assert.equal(find('forgeRing').dataset.level,'6');
 finish();await attempt;
 assert.equal(banner.dataset.stage,'success');
 assert.equal(find('forgeRing').dataset.level,'7');
 assert.equal(hero.bag.forge7_lab_poseidonManica,1);
 const css=read('rpg/port/shops.css');
 assert.match(css,/\.forgeRing\[data-level="7"\]::after\{\s*background:conic-gradient/);
 assert.doesNotMatch(css,/data-stage=success[^\n]*\.forgeRing::/);
});

test('reusing the trade dialog clears the aura when switching to a lower level item',async()=>{
 const img={removeAttribute(k){delete this[k]}},els={input:{parentElement:{}},img};
 const dialog={
  toggleAttribute(k,on){if(on)this[k]="";else delete this[k];return on},
  dataset:{},querySelector:k=>els[k]??={},
  addEventListener(k,listener){this.onclose=listener},
  showModal(){this.open=true},close(){this.open=false;this.onclose()}
 };
 const confirm=runInNewContext(read('rpg/port/shops.js')+';confirmTrade',{
  RPG,document:{createElement:()=>({}),getElementById:id=>id==='tradeConfirm'?dialog:{replaceChildren(){}}},setEpicItemText(){}
 });
 for(const id of ['forge7_lab_poseidonManica','forge6_lab_poseidonManica','forge7_reelS0','rodS0']){
  const pending=confirm('판매',id,1,100,'개','',id+'.webp',1,id);
  await Promise.resolve();
  assert.equal(img.src,id+'.webp');
  assert.equal(img.className,id.startsWith('forge7_')?'forgeAura':'');
  els['.tradeCancel'].onclick();assert.equal(await pending,0);
 }
});

test('7th stage needs a separate acknowledgement for each try, including after a safe failure',async()=>{
 const cues=[];
 const {banner,find,hero,requests,finish}=await shop({id:'forge6_lab_ruby',rolls:[.79999,.8],cues});
 find('forgeChoice').onclick();find('7강 도전').onclick();
 const check=()=>{const box=find('input');box.checked=true;box.onchange()};
 assert.ok(find('7강 도전 확정').disabled);check();find('취소').onclick();
 find('7강 도전').onclick();assert.ok(find('7강 도전 확정').disabled);
 assert.equal(requests.length,0);
 check();
 assert.deepEqual(cues,[]);
 const first=find('7강 도전 확정').onclick();
 assert.deepEqual(cues,['hammer']);finish();await first;
 assert.deepEqual(cues,['hammer','fail']);
 assert.equal(requests[0].acceptLoss,true);assert.equal(banner.dataset.stage,'fail');
 assert.equal(find('forgeRing').dataset.level,'6');
 assert.ok(find('이전 6강')&&find('유지 6강'));assert.equal(find('결과 7강'),undefined);
 assert.equal(hero.bag.forge6_lab_ruby,1);
 assert.equal(hero.bag.forgeStone,7);assert.ok(find('100,000코인 · 강화석 7개 사용'));
 find('다시 도전').onclick();find('7강 도전').onclick();
 assert.ok(find('7강 도전 확정').disabled);check();
 const second=find('7강 도전 확정').onclick();finish();await second;
 assert.deepEqual(cues,['hammer','fail','hammer','destroyed']);
 assert.equal(banner.dataset.stage,'destroyed');assert.equal(hero.bag.forge6_lab_ruby,0);
 assert.equal(find('forgeRing').dataset.level,'6');
 assert.equal(find('forgeCompare'),undefined);
 assert.equal(hero.coins,0);assert.equal(find('다시 도전'),undefined);
 assert.equal(hero.bag.forgeStone,0);assert.ok(find('100,000코인 · 강화석 7개 사용'));
});

test('locked final gear and insufficient balance disable payment',async()=>{
 for(const options of [{id:'forge6_reelS0',locked:true},{coins:9000}]){
  const {find,requests}=await shop(options);
  find('forgeChoice').onclick();
  const btn=find('shopBuy');assert.ok(btn.disabled);btn.onclick();assert.equal(requests.length,0);
 }
});

test('insufficient stones disable each level, and stale balances cannot be spent',async()=>{
 for(let target=1;target<=7;target++){
  const id=target===1?'rodS0':'forge'+(target-1)+'_rodS0';
  const {find,hero,requests,storage}=await shop({id,stones:target-1});
  find('forgeChoice').onclick();
  assert.ok(find('강화석 '+target+'개 필요'));
  const attempt=find('강화석 1개 부족');assert.ok(attempt.disabled);attempt.onclick();
  assert.equal(requests.length,0);assert.equal(hero.coins,200000);assert.equal(storage.size,0);
 }
 const {find,banner,hero,requests}=await shop({stones:1});
 find('forgeChoice').onclick();
 const attempt=find('1강 도전');assert.equal(attempt.disabled,false);
 hero.bag.forgeStone=0;attempt.onclick();
 assert.ok(!banner.open);assert.equal(requests.length,0);
});

test('the smith pays for a confirmed quantity, validating stock and keeping one receipt after a lost response',async()=>{
 const {hero,findShop,nodes,banner,requests,storage,port}=await shop({stones:10,drop:true});
 banner.close();
 assert.ok(findShop('보유 10개 · 개당 500코인 매입'));
 const cancel=findShop('강화석 판매').onclick();
 const {tradeConfirm:dialog,tradeTotal:total}=nodes;
 assert.equal(dialog.input.max,10);assert.equal(total.children.map(node=>node.textContent).join(' '),'받을 금액 500코인');
 dialog['.tradeCancel'].onclick();await cancel;assert.equal(requests.length,0);
 const sale=findShop('강화석 판매').onclick(),accept=dialog['.tradeAccept'];
 for(const value of [0,-1,2.5,11]){dialog.input.value=value;dialog.input.oninput();assert.ok(accept.disabled)}
 dialog.input.value=3;dialog.input.oninput();assert.ok(!accept.disabled);
 assert.equal(total.children.map(node=>node.textContent).join(' '),'받을 금액 1,500코인');
 accept.onclick();await sale;
 assert.equal(requests.length,1);
 const {op,id,slot,expectedHero}=requests[0];
 assert.deepEqual([op,id,slot,expectedHero],['sellForgeStone','forgeStone',3,hero.hero]);
 assert.equal(storage.size,1);assert.equal(hero.coins,201500);assert.equal(hero.bag.forgeStone,7);
 assert.equal(findShop('강화석 판매'),undefined);
 await findShop('이전 판매 결과 확인').onclick();
 assert.equal(requests.length,2);assert.ok(requests[0].requestId);assert.deepEqual(requests[0],requests[1]);
 assert.equal(storage.size,0);assert.equal(hero.coins,201500);assert.equal(hero.bag.forgeStone,7);
 assert.ok(findShop('보유 7개 · 개당 500코인 매입'));
 assert.equal(port['.portStatus'].textContent,'강화석 3개 판매 · 1,500코인 획득');
 assert.ok(!banner.open);
});

test('stone sale is disabled without stock or on trade lock and rechecks before taking payment',async()=>{
 for(const [options,label] of [[{stones:0},'강화석 판매'],[{stoneLocked:true},'🔒 거래 잠금']]){
  const {findShop,banner,nodes,requests}=await shop(options);banner.close();
  const sell=findShop(label);assert.ok(sell.disabled);await sell.onclick();
  assert.equal(requests.length,0);assert.equal(nodes.tradeConfirm,undefined);
 }
 const {findShop,banner,state,nodes,requests}=await shop({stones:1});banner.close();
 const pending=findShop('강화석 판매').onclick();
 assert.ok(nodes.tradeConfirm.input.parentElement.hidden);
 state.tradeLocks.forgeStone=true;
 nodes.tradeConfirm['.tradeAccept'].onclick();await pending;
 assert.equal(requests.length,0);assert.ok(findShop('🔒 거래 잠금').disabled);
});

test('lost response preserves the confirmed request ID and returns the same receipt without charging twice',async()=>{
 const cues=[];
 const {find,banner,hero,requests,storage,start}=await shop({id:'forge6_rodS0',drop:true,cues});
 find('forgeChoice').onclick();find('7강 도전').onclick();
 const box=find('input');box.checked=true;box.onchange();
 await find('7강 도전 확정').onclick();
 assert.ok(!banner.open);assert.equal(storage.size,1);
 assert.deepEqual(cues,['hammer','stop']);
 await start();
 assert.deepEqual(cues,['hammer','stop','success7']);
 assert.ok(banner.open);assert.equal(banner.dataset.stage,'success');
 assert.equal(requests.length,2);assert.deepEqual(requests[0],requests[1]);
 assert.equal(storage.size,0);assert.equal(hero.coins,100000);assert.equal(hero.bag.forge7_rodS0,1);
 assert.equal(hero.bag.forgeStone,7);
 assert.equal(find('다음 강화 보기'),undefined);
});

test('a rolled epic keeps its own numbers for the preview and receipt and shows no hidden comparison switch',async()=>{
 const {find,hero,finish}=await shop({id:'royalrodv2_2182_55_94_46_10'});
 find('forgeChoice').onclick();
 const rows=()=>Object.fromEntries(find('forgeCompare').children[1].children.map(tr=>{
  const [label,before,after]=tr.children.map(x=>x.textContent);
  return [label,[before,after]];
 }));
 const preview=rows();
 assert.deepEqual(preview,{
  '버티기':['2182','2269.28'],'후킹':['+55%p','+57.2%p'],'MAX 확률 보너스':['+94%','+97.76%'],
  '보물 발견':['+46%','+47.84%'],'MAX 기절 확률':['50%','52%'],'기절 시간':['10초','10초']
 });
 const attempt=find('1강 도전').onclick();finish();await attempt;
 assert.deepEqual(rows(),preview);
 assert.equal(hero.bag.forge1_royalrodv2_2182_55_94_46_10,1);
 find('다음 강화 보기').onclick();
 assert.deepEqual(rows()['버티기'],['2269.28','2356.56']);
});

test('gear previews cover every rod and reel, including research, the old and new epic rolls, and all stages',()=>{
 const {forgeItemStats}=runInNewContext(read('rpg/port/shops.js')+';({forgeItemStats})',{RPG});
 const ids=Object.keys(RPG.goods).filter(id=>['rod','reel'].includes(RPG.goods[id].type));
 ids.push('royalrodv2_2182_55_94_46_10','knightv2_44_19_199_26_39','knightv2_44_20_191_32_40',
  'royalrod_2182_55_94_26_5','knight_44_20_191_16_20','fusionRod_2400_70_150_60_60','fusionReel_250_70_50_60_60');
 for(const id of ids){
  assert.ok(RPG.goods[id],id);
  const rows=forgeItemStats(id);
  assert.ok(rows.length>=2,id);
  for(const prefix of ['','lab_'])for(let step=0;step<=7;step++){
   const key=(step?'forge'+step+'_':'')+prefix+id;
   const actual=forgeItemStats(key);
   assert.deepEqual(actual.map(r=>r[0]),rows.map(r=>r[0]),key);
   for(const [label,value] of actual)assert.match(value,/^[+−]?\d+(?:\.\d+)?(%p?|초|cm|배)?$/,key+' '+label);
  }
 }
 assert.equal(Object.fromEntries(forgeItemStats('forge1_knightv2_44_19_199_26_39'))['1회전 회수'],'206.96cm');
 assert.equal(Object.fromEntries(forgeItemStats('forge1_knightv2_44_20_191_32_40'))['1회전 회수'],'198.64cm');
 assert.equal(Object.fromEntries(forgeItemStats('forge7_lab_fusionRod_2400_70_150_60_60'))['MAX 즉사 확률'],'77%');
});

test('forge odds are hidden and the loss warning appears only after tapping the final challenge',async()=>{
 const {controls,find,banner,requests,hero}=await shop({id:'forge6_rodS0'});
 const words=node=>[node.textContent,node['aria-label'],...node.children.map(words)].join(' ');
 assert.doesNotMatch(words(controls),/성공률|성공 확률|파괴|소멸/);
 assert.equal(controls.children.find(n=>n.tag==='table').children[0].children.length,4);
 find('forgeChoice').onclick();
 assert.doesNotMatch(words(banner),/성공률|성공 확률|파괴|소멸|\b1%|\b10%/);
 find('7강 도전').onclick();
 assert.match(words(banner),/영구 파괴될 수 있어요/);
 assert.doesNotMatch(words(banner),/성공률|성공 확률|\b1%|\b10%/);
 assert.ok(find('7강 도전 확정').disabled);
 find('취소').onclick();
 assert.doesNotMatch(words(banner),/파괴|소멸/);
 assert.equal(requests.length,0);assert.equal(hero.coins,200000);
});


test('only an actual successful +7 receipt selects the fanfare; earlier stages and dialog close keep their existing cues',async()=>{
 for(let target=1;target<=7;target++){
  const cues=[],id=target===1?'rodS0':'forge'+(target-1)+'_rodS0';
  const {find,hero,banner,finish,requests}=await shop({id,coins:1000000,cues,rolls:[0]});
  find('forgeChoice').onclick();const initial=find(target+'강 도전');
  if(target===7){
   initial.onclick();const box=find('input');box.checked=true;box.onchange();
   assert.deepEqual(cues,[]);assert.equal(requests.length,0);
  }
  const pending=(target===7?find('7강 도전 확정'):initial).onclick();
  assert.deepEqual(cues,['hammer']);finish();await pending;
  assert.equal(hero.bag['forge'+target+'_rodS0'],1);
  assert.deepEqual(cues,['hammer',target===7?'success7':'success']);
  banner.close();assert.equal(cues.at(-1),'stop');
  assert.equal(cues.filter(c=>c==='success7').length,target===7?1:0);
 }
});
