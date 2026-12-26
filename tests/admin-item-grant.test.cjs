'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const page = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const rules = readFileSync(join(__dirname, '..', 'rpg/model.js'), 'utf8');
function section(start, end) {
  const i = page.indexOf(start), j = page.indexOf(end, i);
  assert.ok(i >= 0 && j > i);
  return page.slice(i, j);
}

function form() {
  const fields = new Map(), requests = [], stored = new Map(), confirmations = [];
  function element(id) {
    if (!fields.has(id)) fields.set(id, {
      value: '', validity: { valid: true }, attrs: {}, get valueAsNumber() { return Number(this.value); },
      setAttribute(k,v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
      children: [], append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children=children; }, addEventListener(event,fn) { this['on'+event]=fn; },
    });
    return fields.get(id);
  }
  let failNext = false;
  const context = vm.createContext({
    $: element, targetSelect: { value: 'member', selectedOptions: [{ textContent: '회원' }] },
    memberId: 'admin', canResetQuota: true, payingMember: false, loadingMembers: false,
    BabaDialog: {picker() {}}, setupAdminNotice() {}, epicStatLabels: {},
    confirmAdminAction: async (title,s) => { confirmations.push(s); return true; },
    crypto: require('node:crypto').webcrypto, readStored: (_,k) => stored.get(k),
    writeStored: (_,k,v) => v === null ? stored.delete(k) : stored.set(k,v),
    gameApi: async (_,p) => { requests.push(p); if(failNext) { failNext=false; throw Error('network'); } },
    Option: function(name,value){this.name=name;this.value=value;},
    document: { createElement: () => ({children:[],append(node){this.children.push(node);}}) },
    setEpicItemText(node,text){node.textContent=text;return node;}, renderEpicFields() {},
    refreshTreasureNews() {}, selectedEpicKey: () => 'knightv2_30_10_160_10_10',
  });
  vm.runInContext(rules + '\n' + section('function grantItemChoices(', 'const epicFields=') + section('function showGrantNews(', 'const boardScroller='), context);
  function select(item, quantity) {
    element('grantItem').value = item;
    element('grantQuantity').value = String(quantity);
    element('grantItem').onchange();
  }
  return { element, requests, confirmations, select, fail: () => { failNext=true; }, send: () => element('grantSubmit').onclick() };
}

test('news defaults off for every new item, after closing the panel, and after a successful opt-in',async()=>{
  assert.match(page, /id="grantNewsToggle"[^>]*aria-pressed="false"[^>]*>보물소식 알림 꺼짐/);
  assert.match(page, /id="grantMessageField" hidden/);
  const f=form(),toggle=f.element('grantNewsToggle'),field=f.element('grantMessageField');
  const off=()=>{
    assert.equal(toggle.getAttribute('aria-pressed'),'false');
    assert.equal(toggle.textContent,'보물소식 알림 꺼짐');
    assert.equal(field.hidden,true);
    assert.equal(f.element('grantNewsMessage').value,'');
  };
  f.select('cursedRing',1);
  off();
  await f.send();
  assert.equal(f.requests[0].publishNews,false);
  assert.equal(f.requests[0].newsMessage,null);
  assert.match(f.confirmations[0],/보물소식 알림 꺼짐/);
  f.select('rubyGem',2);
  toggle.onclick();
  assert.equal(field.hidden,false);
  f.element('grantNewsMessage').value='이전 안내';
  f.select('cursedReel',1);
  off();
  toggle.onclick();
  f.element('gameAdmin').onclose();
  off();
  toggle.onclick();
  await f.send();
  assert.equal(f.requests[1].publishNews,true);
  assert.match(f.confirmations[1],/기본 획득 문구/);
  off();
  f.select('epic:knight',2);
  off();
  await f.send();
  assert.equal(f.requests[2].publishNews,false);
});

test('one bulk grant includes the quantity and optional news and reuses a failed request ID', async () => {
  const f = form();
  f.select('rubyGem', 5);
  f.element('grantNewsToggle').onclick();
  f.element('grantNewsMessage').value = '  이벤트 보상  ';
  f.fail();
  await f.send();
  f.element('gameAdmin').onclose();
  assert.equal(f.element('grantMessageField').hidden,false);
  await f.send();
  assert.equal(f.requests.length, 2);
  assert.equal(f.requests[0].requestId, f.requests[1].requestId);
  assert.equal(f.requests[1].quantity, 5);
  assert.equal(f.requests[1].newsMessage, '이벤트 보상');
  assert.equal(f.requests[1].publishNews, true);
  assert.match(f.confirmations[0], /5개/);
  f.select('rubyGem', 5);
  f.element('grantNewsToggle').onclick();
  f.element('grantNewsMessage').value = '이벤트 보상';
  await f.send();
  assert.notEqual(f.requests[1].requestId, f.requests[2].requestId);
});

test('one silent epic grant uses the selected options for every copy and ignores a hidden comment', async () => {
  const f = form();
  f.select('epic:knight', 3);
  f.element('grantNewsToggle').onclick();
  f.element('grantNewsMessage').value = '숨긴 멘트';
  f.element('grantNewsToggle').onclick();
  assert.equal(f.element('grantMessageField').hidden, true);
  await f.send();
  assert.equal(f.requests[0].item, 'knightv2_30_10_160_10_10');
  assert.equal(f.requests[0].quantity, 3);
  assert.equal(f.requests[0].publishNews, false);
  assert.equal(f.requests[0].newsMessage, null);
});

test('non-news gear and materials are granted silently and ignore a hidden announcement',async()=>{
  for(const id of ['whiteHorn','rodScroll','moonScale','forgeStone','tranium','rodS5High','reelS0','jLarge','blackTee']){
    const f=form();
    f.select(id,2);
    assert.ok(f.element('grantNewsToggle').hidden && f.element('grantMessageField').hidden);
    f.element('grantNewsMessage').value='previous treasure';
    await f.send();
    assert.equal(f.requests[0].item,id);
    assert.equal(f.requests[0].quantity,2);
    assert.equal(f.requests[0].publishNews,false);
    assert.equal(f.requests[0].newsMessage,null);
  }
});
test('an empty, zero or fractional quantity cannot submit an item grant', async () => {
  const f = form();
  for(const qty of ['',0,1.5]) { f.select('rubyGem',qty); await f.send(); }
  assert.equal(f.requests.length,0);
});

const RPG=vm.runInNewContext(rules+'\nRPG');
test('the selector includes every bag item and epic generator once, and searching clears stale selections',()=>{
  const f=form(),search=f.element('grantItemSearch'),select=f.element('grantItem');
  const ids=()=>select.children.slice(1).flatMap(group=>group.children.map(o=>o.value));
  const all=[...Object.keys(RPG.goods).filter(id=>!['smithHammer','robinsonMap','robinsonCompass','nasrNecklace','angelRosary','polarSeal'].includes(id)),
   ...Object.keys({...RPG.epicEquipment,...RPG.rolledGear}).map(id=>'epic:'+id)].sort();
  assert.deepEqual(ids().sort(),all);
  f.select('epic:knight',1);
  search.value='강화 석';search.oninput();
  assert.deepEqual(ids(),['forgeStone']);
  assert.equal(select.value,'');
  assert.equal(f.element('grantItemOptions').hidden,true);
  search.value='트라니륨';search.oninput();
  assert.deepEqual(ids(),['tranium']);
  search.value='high';search.oninput();
  assert.ok(ids().includes('rodS5High') && ids().includes('reelS9High'));
  assert.ok(ids().includes('rodS21High') && ids().includes('reelS21High'));
  assert.ok(!ids().some(id=>/^(rod|reel)B\d/.test(id)));
  search.value='베이트';search.oninput();
  assert.deepEqual(ids(),[]);
  search.value='검색결과없음';search.oninput();
  assert.deepEqual(ids(),[]);
  search.value='';search.oninput();
  assert.deepEqual(ids().sort(),all);
});

const edge=readFileSync(join(__dirname,'..','supabase/functions/baba-game-rpg/index.ts'),'utf8');
function grantServer(){
  const start=edge.indexOf("if(action==='grantMembers'||action==='grantMember'){");
  const end=edge.indexOf("if(action==='launchGift')",start);
  assert.ok(start>=0&&end>start&&edge.includes(rules));
  const calls=[];
  const dispatch=vm.runInNewContext(edge.slice(edge.indexOf('const RPG ='),edge.indexOf('import { createClient }'))+
    edge.slice(edge.indexOf('const uuid ='),edge.indexOf('const encoder ='))+
    "(async (input, member, version)=>{ const action='grantMember';"+edge.slice(start,end)+"})",{
      crypto:require('node:crypto').webcrypto,TextEncoder,
      db:{rpc(name,args){assert.equal(name,'baba_rpg_member_grant_v3');calls.push(args);return {};}},
      response:(body,status=200)=>({...body,status})
    });
  return {calls,send:(item,extra={},allowed=true,version=5)=>dispatch({
    requestId:require('node:crypto').randomUUID(),target:'target',day:'2026-12-15',
    trips:0,coins:0,item,quantity:3,publishNews:true,newsMessage:'  이벤트  ',...extra
  },{id:'admin',canResetQuota:allowed},version)};
}
test('the server accepts the full catalog, preserves quantity and only announces treasure and gems',async()=>{
  const {send,calls}=grantServer();
  const quest=['smithHammer','robinsonMap','robinsonCompass','nasrNecklace','angelRosary','polarSeal'];
  for(const id of quest)assert.equal((await send(id)).status,400,id);
  const items=[...Object.keys(RPG.goods).filter(id=>!quest.includes(id)),...Object.keys(RPG.epicEquipment).map(id=>RPG.rollEpic(id,()=>.5)),
   'queenMirror_10_30',...Object.keys(RPG.canalItems).map(id=>RPG.rollCanalItem(id,()=>.5))];
  for(const id of items){
    const result=await send(id);
    assert.equal(result.status,200,id);
    const args=calls.at(-1),news=RPG.newsItem(id)||Object.hasOwn(RPG.gemNames,id);
    assert.equal(args.p_item,id);
    assert.equal(args.p_quantity,3);
    assert.equal(args.p_publish_news,news,id);
    assert.equal(args.p_news_message,news?'이벤트':null,id);
  }
  assert.equal(calls.length,items.length);
  assert.equal((await send('rubyGem',{publishNews:false,newsMessage:null})).status,200);
  assert.equal(calls.at(-1).p_publish_news,false);
  assert.equal((await send(null,{coins:500,quantity:1,newsMessage:null})).status,200);
});
test('omitting the news option is silent for items and preserves coin and trip grants',async()=>{
  const {send,calls}=grantServer();
  const defaults={quantity:1,publishNews:undefined,newsMessage:undefined};
  for(const item of ['cursedRod','rubyGem',RPG.rollEpic('knight',()=>.4)]){
    assert.equal((await send(item,defaults)).status,200);
    assert.equal(calls.at(-1).p_publish_news,false);
    assert.equal(calls.at(-1).p_news_message,null);
  }
  assert.equal((await send(null,{...defaults,epic:'knight'})).status,200);
  assert.equal(calls.at(-1).p_publish_news,false);
  assert.ok(calls.at(-1).p_item);
  for(const payload of [{coins:500},{trips:1}]){
    assert.equal((await send(null,{...defaults,...payload})).status,200);
    assert.equal(calls.at(-1).p_publish_news,true);
    assert.equal(calls.at(-1).p_item,null);
  }
});

test('grants keep administrator, registered item, enhancement and quantity checks',async()=>{
  const {send,calls}=grantServer();
  assert.equal((await send('forgeStone',{},false)).status,403);
  assert.equal((await send('forgeStone',{},true,4)).status,403);
  for(const id of ['notAnItem','constructor','__proto__','lab_ruby','forge7_rodS0','knightv2_0_0_0_0_0','rodB0','reelB5High','rodB9High','reelB9',{}])
    assert.equal((await send(id)).status,400);
  for(const quantity of [0,1.5,2147483648])
    assert.equal((await send('tranium',{quantity})).status,400);
  assert.equal(calls.length,0);
});

test('grant level previews the final roll, survives a failed request and resets on a new choice',async()=>{
  const f=form(), stage=f.element('grantForgeLevel'), field=f.element('grantForgeField');
  const choose=n=>{stage.value=String(n);stage.onchange();};
  assert.deepEqual(stage.children.map(o=>o.value),['0','1','2','3','4','5','6','7']);
  f.select('guardianRing60',2);
  assert.equal(field.hidden,false);
  assert.equal(stage.value,'0');
  choose(7);
  assert.match(f.element('grantForgePreview').textContent,/흑기사의 수호반지 .*90%.*\[\+7강\]/);
  f.fail();await f.send();
  assert.match(f.confirmations[0],/\[\+7강\] 2개/);
  f.element('gameAdmin').onclose();
  assert.equal(stage.value,'7');
  f.fail();await f.send();
  assert.equal(f.requests[0].requestId,f.requests[1].requestId);
  choose(6);await f.send();
  assert.notEqual(f.requests[1].requestId,f.requests[2].requestId);
  assert.equal(f.requests[2].forgeLevel,6);
  assert.equal(stage.value,'0');
  assert.equal(field.hidden,true);
  f.select('rodS0',1);choose(5);f.select('reelS0',1);
  assert.equal(stage.value,'0');
  choose(3);f.select('forgeStone',5);
  assert.ok(stage.disabled&&field.hidden);
  assert.equal(f.element('grantForgePreview').textContent,'');
  await f.send();
  assert.equal(f.requests.at(-1).forgeLevel,0);
});

test('an epic grant keeps the chosen stats, quantity and enhancement through to the bag',async()=>{
  const f=form(),{send,calls}=grantServer();
  f.select('epic:knight',3);
  f.element('grantForgeLevel').value='7';
  f.element('grantForgeLevel').onchange();
  f.element('grantNewsToggle').onclick();
  await f.send();
  const request=f.requests[0];
  assert.equal(request.item,'knightv2_30_10_160_10_10');
  assert.equal(request.forgeLevel,7);
  const receipt=await send(request.item,request);
  assert.equal(receipt.status,200);
  const key='forge7_'+request.item;
  assert.equal(receipt.grantedItem,key);
  assert.equal(calls[0].p_item,key);
  assert.equal(calls[0].p_quantity,3);
  assert.equal(calls[0].p_publish_news,true);
  assert.equal(RPG.goods[key].grade,RPG.goods[request.item].grade);
  const state=RPG.fresh();
  state.pendingBag={[calls[0].p_item]:calls[0].p_quantity};
  RPG.command(state,'create','nami');
  RPG.poolInventory(state);
  const hero=RPG.current(state);
  assert.equal(hero.bag[key],3);
  hero.xp=RPG.xpForLevel(99);
  RPG.command(state,'equip',key);
  assert.equal(hero.reel,key);
  assert.equal(RPG.goods[hero.reel].value,240);
});

test('only the workshop catalog may be granted at stages 1 through 7, including rolled epics',async()=>{
  const {send,calls}=grantServer();
  const ids=[...Object.keys(RPG.goods),...Object.keys(RPG.epicEquipment).map(id=>RPG.rollEpic(id,()=>.5))];
  for(const id of ids){
    const item=RPG.goods[id],eligible=['rod','reel','acc'].includes(item.type)&&!item.fixedOptions;
    for(let stage=1;stage<=7;stage++){
      const n=calls.length,result=await send(id,{forgeLevel:stage});
      if(!eligible){
        assert.equal(result.status,400,id);
        assert.equal(calls.length,n);
        continue;
      }
      assert.equal(result.status,200,id);
      assert.equal(calls[n].p_item,'forge'+stage+'_'+id);
      assert.equal(RPG.goods[result.grantedItem].forgeLevel,stage);
      assert.equal(calls[n].p_publish_news,RPG.canAnnounceItem(id));
    }
  }
  const options={epic:'royalrod',forgeLevel:6,requestId:require('node:crypto').randomUUID()};
  const a=await send(null,options),b=await send(null,options);
  assert.match(a.grantedItem,/^forge6_royalrodv2_/);
  assert.equal(a.grantedItem,b.grantedItem);
});

test('malformed, researched and unauthorized upgrade grants never reach the database',async()=>{
  const {send,calls}=grantServer();
  for(const forgeLevel of [-1,8,1.1,null,'7',true,{},[3]])
    assert.equal((await send('rodS0',{forgeLevel})).status,400);
  for(const id of ['lab_ruby','forge7_rodS0','forge2_lab_ruby','soulNecklace','rodB0'])
    assert.equal((await send(id,{forgeLevel:7})).status,400);
  assert.equal((await send(null,{coins:5,forgeLevel:1,quantity:1,newsMessage:null})).status,400);
  assert.equal((await send('ruby',{forgeLevel:7},false)).status,403);
  assert.equal(calls.length,0);
});
