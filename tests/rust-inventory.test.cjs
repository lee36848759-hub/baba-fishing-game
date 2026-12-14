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
  constructor(tag='img') { this.tag=tag; this.children=[]; this.style={}; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children=items; }
  setAttribute(key,value) { this[key]=value; }
  addEventListener() {}
  get childElementCount() { return this.children.length; }
  getContext() { return new Proxy({}, {get:()=>()=>{}}); }
  toDataURL() { return 'data:image/png;base64,generated'; }
  get text() { return [this.textContent,...this.children.map(n=>n.text||n)].join(' '); }
  all() { return [this,...this.children.flatMap(n=>n instanceof Node?n.all():[])]; }
}

function locker() {
  const state=RPG.fresh();
  RPG.command(state,'create','nami');
  const actions=[];
  const context=vm.createContext({
    RPG,state,document:{createElement:tag=>new Node(tag),documentElement:{dataset:{}}},
    Image:Node,scheduleTackle(){},act:(...params)=>actions.push(params),
    button:(textContent,onclick,disabled=false)=>Object.assign(new Node('button'),{textContent,onclick,disabled}),
    BABA:{wingLocker:{mount(){}}},breadEffectsOpen:false,busy:false,
    assets:{},labels:{rod:'로드',reel:'릴',jig:'지그',acc:'장신구'},category:'status',slot:0
  });
  const show=vm.runInContext([
    read('rpg/standby-wear.js'),
    code('function setEpicItemText(', 'const BABA ='),
    code(' function lazyAsset(', ' const breadArt='),
    code(' const name=id=>RPG.goods', ' // Grip positions'),
    code(' function gearEffect(', ' const treasureDialog='),
    code(' function reelingPanel(', ' function open(v,origin='),
    'renderShelves'
  ].join('\n'),context);
  function shelf(category) {
    context.category=category;
    const box=new Node('div');
    show(RPG.current(state),box,new Node('nav'));
    return box;
  }
  function tiles(category,id) {
    return shelf(category).all().filter(n=>n.className==='gearTile' && n.children.some(
      k=>k.className==='gearName' && k.textContent===RPG.goods[id].name));
  }
  function land(drop) {
    RPG.land(state,{name:'테스트',loc:'fishing',hero:state.active,kg:1,cm:10,price:1,drop});
  }
  return {state,tiles,land,shelf,actions};
}

test('both rusty drops are visible on first opening, only in the matching tab, never equippable',()=>{
  const {state,tiles,land}=locker();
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
      assert.equal(tile.tag,'div');
      assert.ok(tile.text.includes('보유 '+count+'개'));
      assert.match(tile.text,/왕국기사.*조립/);
      assert.equal(tile.text.includes('거래 잠금'),id==='rustRod');
      assert.match(tile.all().find(n=>n.tag==='img').src,art);
    }
    assert.equal(tiles(type==='rod'?'reel':'rod',id).length,0);
  }
  assert.match(tiles('status','diamondGem')[0].text,/보유 3개/);
  assert.equal(JSON.stringify(state),before);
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
  const {state,tiles,shelf,actions}=locker();
  const hero=RPG.current(state);hero.xp=RPG.xpForLevel(97);
  const exchange=()=>shelf('jig').all().find(n=>n.className==='cabinAbilityPanel moonExchange');
  const redeem=()=>exchange().all().find(n=>n.tag==='button');
  assert.match(exchange().text,/달빛 비늘 0 \/ 30개/);
  assert.equal(redeem().disabled,true);
  hero.bag.moonScale=29;
  assert.equal(redeem().disabled,true);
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
