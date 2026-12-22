const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html = read('index.html');
const RPG = vm.runInNewContext(read('rpg/model.js')+'\nRPG');

function code(start,end) {
  const i=html.indexOf(start),j=html.indexOf(end,i);
  assert.ok(i>=0 && j>i, start);
  return html.slice(i,j);
}

// Run the shipped shelf and thumbnail renderers with an in-memory DOM. No
// shop screen is visited, so the rod artwork must be generated in the bag.
class Node {
  constructor(tag='img') { this.tag=tag; this.children=[]; this.style={}; this.dataset={}; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children=items; }
  setAttribute(key,value) { this[key]=value; }
  classList={toggle(){},add(){}};
  addEventListener() {}
  click() { if(!this.disabled)this.onclick(); }
  showModal() { this.open=true; }
  close() { this.open=false; }
  get childElementCount() { return this.children.length; }
  getContext() { return new Proxy({}, {get:()=>()=>{}}); }
  toDataURL() { return 'data:image/png;base64,generated'; }
  get text() { return [this.textContent,...this.children.map(n=>n.text||n)].join(' '); }
  all() { return [this,...this.children.flatMap(n=>n instanceof Node?n.all():[])]; }
}

function locker() {
  const state=RPG.fresh();
  RPG.command(state,'create','nami');
  const actions=[],nodes={};
  const $=id=>nodes[id]??=new Node(id);
  const context=vm.createContext({
    RPG,state,$,render(){},
    document:{createElement:tag=>new Node(tag),documentElement:{dataset:{}}},
    Image:Node,scheduleTackle(){},act:(...params)=>actions.push(params),
    BABA:{wingLocker:{mount(){}}},breadEffectsOpen:false,busy:false,
    assets:{},labels:{rod:'로드',reel:'릴',jig:'지그',acc:'장신구',hat:'모자',shirt:'상의',pants:'하의',boots:'신발'},category:'status',slot:0
  });
  const show=vm.runInContext([
    read('rpg/standby-wear.js'),
    read('rpg/pets/ui.js'),
    code('function setEpicItemText(', 'const BABA ='),
    code(' function lazyAsset(', ' const breadArt='),
    code(' const name=id=>RPG.goods', ' // Grip positions'),
    code(' const button=(text,fn', ' let renderedList='),
    code(' function gearEffect(', ' const treasureDialog='),
    code(' function reelingPanel(', ' function open(v,origin='),
    'renderShelves'
  ].join('\n'),context);
  function clothingTabs() {
    const renderTabs=vm.runInContext('(c,tabs,section)=>{'+code(" const groups=section==='shop'?", " if(section==='bag'&&category==='locks')")+'}',context);
    const tabs=new Node('nav');
    renderTabs(RPG.current(state),tabs,'bag');
    return tabs.children.map(b=>b.textContent).filter(t=>['모자','상의','하의','신발'].includes(t));
  }
  function shelf(category,tabs=new Node('nav')) {
    context.category=category;
    const box=new Node('div');
    show(RPG.current(state),box,tabs);
    return box;
  }
  function tiles(category,id) {
    return shelf(category).all().filter(n=>n.className==='gearTile' && n.children.some(
      k=>k.className==='gearName' && k.textContent===RPG.goods[id].name));
  }
  function spares(category,id) {
    const rack=shelf(category).all().find(n=>n['aria-label']?.startsWith('미장착 '));
    return rack.all().filter(n=>n.className==='gearTile' && n.children.some(
      k=>k.className==='gearName' && k.textContent===RPG.goods[id].name));
  }
  function land(drop) {
    RPG.land(state,{name:'테스트',loc:'fishing',hero:state.active,kg:1,cm:10,price:1,drop});
  }
  function openTile(tile) {
    assert.equal(tile.tag,'button');
    assert.equal(tile['aria-haspopup'],'dialog');
    const before=actions.length;
    tile.click();
    assert.equal(actions.length,before,'opening an item does not immediately equip or lock it');
    assert.ok($('bagItemDialog').open);
    return $('bagItemActions').children;
  }
  return {state,tiles,spares,land,shelf,actions,openTile,$,context,clothingTabs};
}

test('status and equipment tabs swap spare gear on the first tap, including starter gear',()=>{
  const {state,shelf,spares,actions,$}=locker(),c=RPG.current(state);
  c.xp=RPG.xpForLevel(188);
  const starter=()=>shelf('rod').all().find(n=>n['aria-label']==='미장착 로드').text;
  assert.doesNotMatch(starter(),/막대기 낚싯대/);
  for(const [type,id,other] of [['rod','rodS0','rodS1'],['jig','j1','j0'],['hat','captainHat','witchHat']]){
    c.bag[id]=1;
    if(!c.bag[other])c.bag[other]=1;
    spares('status',id)[0].click();
    assert.deepEqual(actions,[['equip',id,null]]);
    assert.ok(!$('bagItemDialog').open);
    RPG.command(state,...actions.pop());
    for(const tab of ['status',type])assert.equal(spares(tab,id).length,0);
    if(type==='rod')assert.match(starter(),/막대기 낚싯대/);
    assert.equal(spares(type,other).length,1,other);
    spares(type,other)[0].click();
    assert.deepEqual(actions,[['equip',other,null]]);
    RPG.command(state,...actions.pop());
    assert.equal(c[type],other);
    for(const tab of ['status',type]){
      assert.equal(spares(tab,other).length,0);
      assert.equal(spares(tab,id).length,1);
    }
  }
});

test('accessory counts subtract every occupied slot, use free or selected slots and return on removal',()=>{
  const {state,spares,context,actions}=locker(),c=RPG.current(state);
  c.bag.a5=3;
  RPG.command(state,'equip','a5',0);
  for(const [tab,index,left] of [['status',1,2],['acc',3,1]]){
    context.slot=3;
    const [tile]=spares(tab,'a5');
    assert.ok(tile.text.includes(left+'개'));
    tile.click();
    assert.deepEqual(actions,[['equip','a5',index]]);
    RPG.command(state,...actions.pop());
  }
  for(const tab of ['status','acc'])assert.equal(spares(tab,'a5').length,0);
  RPG.command(state,'clear',null,3);
  assert.match(spares('acc','a5')[0].text,/1개/);
  assert.equal(c.bag.a5,3);
});

test('gear worn by another character can only move from the separate transfer list',()=>{
  const {state,spares,shelf,openTile,actions}=locker();
  RPG.current(state).bag.rodS0=1;
  RPG.command(state,'equip','rodS0');
  RPG.command(state,'create','robin');
  for(const tab of ['status','rod'])assert.equal(spares(tab,'rodS0').length,0);
  const transfer=shelf('rod').all().find(n=>n.className==='crewGear');
  assert.ok(!transfer.open);
  const tile=transfer.all().find(n=>n.className==='gearTile');
  openTile(tile).find(b=>b.textContent==='옮겨 장착').click();
  assert.equal(actions[0][0],'transfer');
  RPG.command(state,...actions.pop());
  assert.equal(RPG.current(state).rod,'rodS0');
  assert.equal(state.crew.nami.rod,null);
});

test('both rusty drops are visible on first opening, only in the matching tab, never equippable',()=>{
  const {state,tiles,land,openTile,actions,$}=locker();
  land('rustRod');land('rustReel');land('rustRod');
  RPG.command(state,'setTradeLock','rustRod',true);
  RPG.command(state,'create','robin');
  RPG.current(state).bag.diamondGem=3;
  const before=JSON.stringify(state);
  for(const [id,type,count,art] of [['rustRod','rod',2,/^data:image/],['rustReel','reel',1,/reelS0\.webp/]]){
    for(const category of ['status',type]){
      const matches=tiles(category,id);
      assert.equal(matches.length,1,category+' '+id);
      const [tile]=matches;
      assert.ok(tile.text.includes('보유 '+count+'개'));
      assert.match(tile.text,/왕국기사.*조립/);
      assert.equal(tile.text.includes('거래 잠금'),id==='rustRod');
      assert.match(tile.all().find(n=>n.tag==='img').src,art);
      const buttons=openTile(tile);
      assert.equal(buttons.length,1,'a crafting material cannot be equipped');
      assert.match(buttons[0].textContent,id==='rustRod'?/잠금 해제/:/거래 잠금/);
      buttons[0].click();
      assert.deepEqual(actions.pop(),['setTradeLock',id,id!=='rustRod']);
      assert.equal($('bagItemDialog').open,false);
    }
    assert.equal(tiles(type==='rod'?'reel':'rod',id).length,0);
  }
  assert.match(tiles('status','diamondGem')[0].text,/보유 3개/);
  assert.equal(JSON.stringify(state),before);
});

test('either electric part controls the whole set in the locker, including upgraded copies',()=>{
  const {state,tiles,openTile,actions,shelf,$}=locker();
  const c=RPG.current(state),rod='forge2_electricRod',reel='lab_electricReel';
  const open=id=>openTile(tiles(RPG.goods[id].type,id)[0]);
  const toggle=()=>shelf('status').all().find(n=>n.tag==='button'&&n.textContent?.startsWith('전동 세트'));
  c.xp=RPG.xpForLevel(55);
  c.bag[reel]=1;
  assert.equal(toggle().disabled,true);
  assert.match(toggle().textContent,/낚싯대.*필요/);
  assert.equal(open(reel).length,1,'a lone component can only be locked');
  $('bagItemDialog').close();
  c.bag[rod]=1;
  c.bag.rodS2=1;
  assert.equal(toggle().disabled,false);
  for(const [id,other] of [[rod,reel],[reel,rod]]){
    tiles(RPG.goods[id].type,id)[0].click();
    assert.ok(!$('bagItemDialog').open);
    assert.deepEqual(actions,[['electricOn',id]]);
    RPG.command(state,...actions.pop());
    assert.equal(RPG.isElectric(c),true);
    assert.match(shelf('status').text,/착용 장비 · 전동 세트/);
    assert.equal(open('rodS2').length,1,'ordinary equipment cannot split the set');
    $('bagItemDialog').close();
    open(other).find(b=>b.textContent==='전동 세트 해제').click();
    assert.deepEqual(actions,[['electricOff']]);
    RPG.command(state,...actions.pop());
    assert.deepEqual([c.rod,c.reel],[null,null]);
  }
});

test('a level-gated epic can be locked without affecting a different roll with the same name',()=>{
  const {state,shelf,openTile,actions,$}=locker();
  const first=RPG.rollEpic('royalrod',()=>.95),second=RPG.rollEpic('royalrod',()=>.96);
  assert.equal(RPG.goods[first].name,RPG.goods[second].name);
  Object.assign(RPG.current(state).bag,{[first]:1,[second]:3});
  const tile=shelf('rod').all().find(n=>n.className==='gearTile'&&n.text.includes(RPG.goods[second].effect));
  const buttons=openTile(tile);
  assert.match($('bagItemStock').text,/3개/);
  assert.equal(buttons.length,1);
  buttons[0].click();
  buttons[0].click(); // A second tap after dismissal must not send a duplicate request.
  assert.deepEqual(actions,[['setTradeLock',second,true]]);
  RPG.command(state,...actions[0]);
  assert.equal(RPG.tradeLocked(state,first),false);
  assert.equal(RPG.tradeLocked(state,second),true);
});

test('locking an owned rod leaves the equip action available and the worn rod can be unlocked',()=>{
  const {state,tiles,openTile,actions,shelf}=locker();
  const c=RPG.current(state);
  c.xp=RPG.xpForLevel(20);
  c.bag.rodS1=1;
  const more=shelf('rod').all().find(n=>n.className==='gearMore');
  openTile(more).find(b=>b.textContent==='거래 잠금').click();
  RPG.command(state,...actions.pop());
  assert.equal(c.rod,null);
  assert.equal(RPG.tradeLocked(state,'rodS1'),true);
  tiles('rod','rodS1')[0].click();
  assert.deepEqual(actions.at(-1),['equip','rodS1',null]);
  RPG.command(state,...actions.pop());
  assert.equal(c.rod,'rodS1');
  assert.equal(RPG.tradeLocked(state,'rodS1'),true);
  openTile(tiles('status','rodS1')[0]).find(b=>b.textContent==='잠금 해제').click();
  RPG.command(state,...actions.pop());
  assert.equal(c.rod,'rodS1');
  assert.equal(RPG.tradeLocked(state,'rodS1'),false);
});

test('starter gear and empty slots keep direct navigation while occupied slots offer selection and locking',()=>{
  const {state,shelf,tiles,openTile,context,$,actions}=locker();
  for(const tile of shelf('status').all().filter(n=>n.className==='gearTile')){
    assert.equal(tile['aria-haspopup'],undefined);
    tile.click();
    assert.ok(!$('bagItemDialog').open);
  }
  assert.equal(context.category,'acc');
  assert.equal(context.slot,3);
  assert.equal(tiles('jig','j0')[0]['aria-haspopup'],undefined);
  RPG.current(state).bag.a0=1;
  RPG.command(state,'equip','a0',2);
  tiles('acc','a0')[0].click();
  assert.equal(context.slot,2);
  assert.ok(!$('bagItemDialog').open);
  const buttons=openTile(shelf('acc').all().find(n=>n.className==='gearMore'));
  assert.ok(buttons.some(b=>/거래 잠금/.test(b.textContent)));
  buttons.find(b=>/선택/.test(b.textContent)).click();
  assert.equal(context.slot,2);
  assert.deepEqual(actions,[]);
});

test('forging updates exact quantities, and consumed materials leave both shelves',()=>{
  const {state,tiles,land}=locker();
  for(const id of ['rustRod','rustReel'])assert.equal(tiles('status',id).length,0);
  const hero=RPG.current(state);
  hero.coins=100000;
  for(const recipe of [RPG.rodRecipe,RPG.kingdomRecipe]){
    for(const [id,n] of Object.entries(recipe))hero.bag[id]=(hero.bag[id]||0)+n;
  }
  land('rustRod');
  RPG.command(state,'forgeRoyalRod');
  assert.match(tiles('status','rustRod')[0].text,/보유 1개/);
  assert.match(tiles('rod','rustRod')[0].text,/보유 1개/);
  RPG.command(state,'forgeKnight');
  assert.equal(tiles('status','rustReel').length,0);
  assert.equal(tiles('reel','rustReel').length,0);
  assert.equal(tiles('status','rustRod').length,1);
});

test('moon equipment has artwork and the jig tab previews and enables a 30-scale exchange',()=>{
  const {state,tiles,shelf,actions,openTile}=locker();
  const hero=RPG.current(state);hero.xp=RPG.xpForLevel(97);
  const exchange=()=>shelf('jig').all().find(n=>n.className==='cabinAbilityPanel moonExchange');
  const redeem=()=>exchange().all().find(n=>n.tag==='button'&&n.textContent==='보름달의 지그 교환');
  assert.match(exchange().text,/달빛 비늘 0 \/ 30개/);
  assert.equal(redeem().disabled,true);
  hero.bag.moonScale=29;
  assert.equal(redeem().disabled,true);
  const preview=exchange().all().find(n=>n.tag==='button'&&n['aria-haspopup']==='dialog');
  const [lock]=openTile(preview);
  lock.click();
  assert.deepEqual(actions.pop(),['setTradeLock','moonScale',true]);
  hero.bag.moonScale++;
  assert.equal(redeem().disabled,false);
  redeem().onclick();
  assert.deepEqual(actions,[['exchangeMoonJig','fullMoonJig']]);
  RPG.command(state,...actions[0]);
  assert.equal(redeem().disabled,true);
  hero.bag.eclipseRing=hero.bag.predatorNecklace=hero.bag.moonScale=1;
  for(const id of ['eclipseRing','predatorNecklace','moonScale','fullMoonJig']){
    const tile=tiles(id==='moonScale'?'status':RPG.goods[id].type,id)[0];
    const src='rpg/dark/'+id+'.webp';
    assert.equal(tile.all().find(n=>n.tag==='img').src,src);
    const data=fs.readFileSync(path.join(__dirname,'..',src));
    assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
    assert.ok(data[20]&0x10, 'Transparent reward sprite: '+id);
    assert.deepEqual([data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1],[480,480]);
  }
});

test('only level 100 unlocks hat and boots tabs, including empty slots',()=>{
  const {state,tiles,shelf,actions,openTile,context,clothingTabs}=locker();
  const c=RPG.current(state);
  c.xp=RPG.xpForLevel(100);
  assert.deepEqual(clothingTabs(),['모자','상의','하의','신발']);
  for(const label of clothingTabs())assert.ok(shelf('status').text.includes(label+' 미착용'));
  c.xp=RPG.xpForLevel(99);
  c.bag.captainHat=c.bag.captainBoots=1;
  context.category='hat';
  assert.deepEqual(clothingTabs(),['상의','하의']);
  assert.equal(context.category,'status');
  for(const id of ['captainHat','captainBoots']){
    const [tile]=tiles('status',id);
    assert.match(tile.text,/착용 Lv\.100/);
    const buttons=openTile(tile);
    assert.equal(buttons.length,1);
    buttons[0].click();
    assert.deepEqual(actions.pop(),['setTradeLock',id,true]);
  }
});

test('the locker targets each captain clothing slot and keeps accessory selection separate',()=>{
  const {state,tiles,shelf,actions,openTile,$,context}=locker();
  const c=RPG.current(state);
  c.xp=RPG.xpForLevel(100);
  context.slot=3;
  for(const id of [...RPG.captainGear,'poseidonPants'])c.bag[id]=1;
  for(const [category,id,index] of [['hat','captainHat'],['shirt','captainJacket'],['pants','poseidonPants'],['boots','captainBoots'],['acc','soulNecklace',3]]){
    const [tile]=tiles(category,id);
    assert.ok(tile,id);
    if(id!=='poseidonPants')assert.equal(tile.children[0].children[0].src,'rpg/ghost/'+id+(id==='soulNecklace'?'.svg':'.webp')+'?v=paint-2');
    tile.click();
    const args=actions.at(-1);
    assert.equal(args[1],id);
    assert.equal(args[2],index??null);
    RPG.command(state,...args);
    assert.equal(c[category]??c.slots[3],id);
    assert.ok(!$('bagItemDialog').open);
  }
  const summary=shelf('status').text;
  assert.match(summary,/선장 의류 3\/3 · 활성화/);
  assert.match(summary,/파워후킹 MAX 확률 \+50% · 붉은 오로라/);
  for(const label of ['모자','상의','하의','신발'])assert.ok(summary.includes(label+' · 장착 중'),label);
  const nav=new Node('nav');
  shelf('hat',nav);
  nav.children.find(b=>b.textContent==='모자 해제').click();
  assert.deepEqual(actions.at(-1),['unequip','captainHat']);
  RPG.command(state,...actions.pop());
  assert.equal(c.hat,null);
  assert.equal(c.shirt,'captainJacket');
  assert.equal(RPG.captainSet(c),false);
  assert.equal(context.slot,3);
});
