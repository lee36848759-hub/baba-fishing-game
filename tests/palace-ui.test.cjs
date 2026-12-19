'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const page=read('index.html'),point='crystalCastle';
const {RPG,forgeItemStats,shopSourceCatalog,locationNames,waters,blackRoadSources}=runInNewContext([
 read('rpg/model.js'),read('rpg/fish-labels.js'),read('rpg/fish.js'),read('rpg/ghost/species.js'),read('rpg/crystal/species.js'),
 read('rpg/poseidon/species.js'),read('rpg/castle/species.js'),read('rpg/port/shops.js'),read('rpg/port/sources.js'),
 page.match(/const locationNames=\{[^;]+;/)[0],
 '({RPG,forgeItemStats,shopSourceCatalog,locationNames,waters,blackRoadSources})'
].join('\n'));

test('the guide resolves crystals and rolled, forged and researched equipment to the castle',()=>{
 const {lookup}=shopSourceCatalog({RPG,locationNames,waters,blackRoadSources});
 for(const id of [...RPG.crystalMaterials,...RPG.castleAccessories,...Object.keys(RPG.crystalRecipes)]){
  const entry=lookup(id);
  assert.deepEqual([...entry.locations],['크리스탈성 정문']);
  assert.ok(entry.name&&entry.source);
  assert.doesNotMatch(entry.detail,/undefined|NaN/);
  if(RPG.crystalMaterials.includes(id))assert.match(entry.detail,id==='whiteQuartz'?/20%/:/10%/);
  if(RPG.castleAccessories.includes(id)){
   assert.match(entry.detail,id==='raulRing'?/라울/:/뮤즈/);
   assert.match(entry.detail,/0\.05%/);
   assert.equal(Object.fromEntries(forgeItemStats('forge7_lab_'+id))['카운터 무효 확률'],'10%');
  }
  if(RPG.crystalRecipes[id]){
   const key=RPG.rollEpic(id,()=>.5);
   assert.match(entry.detail,/100,000코인/);
   for(const prefix of ['','forge7_','lab_','forge7_lab_']){
    assert.equal(lookup(prefix+key),entry);
    assert.equal(Object.fromEntries(forgeItemStats(prefix+key))['카운터 무효 확률'],'15%');
   }
  }
 }
});

function fixture(complete=false){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 state.crystalCastleUnlocked=complete;
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(111);c.coins=200000;
 Object.assign(c.bag,{whiteQuartz:40,blackQuartz:20,amethyst:20,roseQuartz:20});
 const els=new Map(),byId=id=>els.get(id);
 class El{
  dataset={};attributes=new Map();children=[];nodes=new Map();listeners={};style={setProperty(){}};
  set innerHTML(html){
   for(const [,id] of html.matchAll(/id="([^"]+)"/g))els.set(id,new El());
  }
  setAttribute(k,v){this.attributes.set(k,v)}
  hasAttribute(k){return this.attributes.has(k)}
  querySelector(k){
   if(k.startsWith('#'))return byId(k.slice(1));
   if(!this.nodes.has(k))this.nodes.set(k,new El());
   return this.nodes.get(k);
  }
  querySelectorAll(k){
   assert.equal(k,'[data-recipe]');
   return this.querySelector('.courtChoices').children;
  }
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items;this.textContent=''}
  addEventListener(event,callback){this.listeners[event]=callback}
  focus(){}
  showModal(){this.open=true}
  close(){this.open=false;this.listeners.close?.()}
 }
 for(const id of ['islandStage','location','rpgPanel'])els.set(id,new El());
 byId('location').value=point;byId('rpgPanel').hidden=true;
 let phaseChanged,receipt=false;
 const document={body:new El(),getElementById:byId,createElement:()=>new El(),querySelector:()=>receipt,
  addEventListener(name,handle){this[name]=handle}};
 document.body.dataset.phase='menu';
 const MutationObserver=class{constructor(cb){phaseChanged=cb}observe(){}};
 const calls=[],results=[];
 const BABA={shopState:()=>state,hero:()=>c,canSwitchPreset:()=>true,shopImage:id=>id,
  api:async(action,job)=>{
   assert.equal(action,'rpg');
   calls.push(structuredClone(job));
   if(calls.length===1)throw Object.assign(Error('retry'),{code:'NETWORK'});
   return {crafted:RPG.command(state,job.op,job.id)};
  },notifyCrafted:key=>results.push(key)};
 const ctx={document,MutationObserver,window:{dispatchEvent(){}},Image:El,crypto,Event,queueMicrotask,BABA,RPG};
 const sync=runInNewContext(read('rpg/castle/court.js')+'\nsetupCrystalCourt({BABA,RPG})',ctx);
 return {state,c,calls,results,byId,sync,transition(phase){document.body.dataset.phase=phase;phaseChanged()},
  treasure(open){receipt=open;if(!open)document.close()}};
}
test('both guards open one audience after success and receipts, then a reusable queen button',async()=>{
 const f=fixture(),$=f.byId;
 assert.equal($('castleQueen').hidden,true);
 f.transition('outcome');f.state.crystalCastleUnlocked=true;f.sync(true);
 await Promise.resolve();
 assert.ok(!$('crystalCourt').open);
 f.treasure(true);f.transition('menu');
 assert.ok(!$('crystalCourt').open);
 f.treasure(false);
 assert.ok($('crystalCourt').open);
 for(const line of [/옷차림.*어디서/,/도서관/,/해가 지.*북극성.*집/,/도움/]){
  assert.match($('courtSpeech').textContent,line);$('courtNext').onclick();
 }
 assert.ok(!$('crystalCourt').open&&!$('castleQueen').hidden);
 f.sync(true);await Promise.resolve();
 assert.ok(!$('crystalCourt').open);
 $('location').value='crystalGate';f.sync();assert.ok($('castleQueen').hidden);
});

test('returning players craft both items, retry the same order once and cannot overspend',async()=>{
 const f=fixture(true),$=f.byId;
 assert.ok(!$('crystalCourt').open&&!$('castleQueen').hidden);
 $('castleQueen').onclick();
 assert.ok($('crystalCourt').open&&!$('courtLab').hidden);
 $('courtCraft').onclick();await $('courtAccept').onclick();
 assert.match($('courtStatus').textContent,/한 번만/);
 assert.equal(f.c.coins,200000);
 await $('courtAccept').onclick();
 assert.deepEqual(f.calls[0],f.calls[1]);assert.ok(f.calls[1].requestId);
 assert.equal(f.c.coins,100000);assert.match(f.results[0],/^crystalRod_/);
 $('courtLab').querySelector('.courtChoices').children[1].onclick();
 assert.ok(!$('courtCraft').disabled);
 $('courtCraft').onclick();await $('courtAccept').onclick();
 assert.match(f.results[1],/^crystalReel_/);assert.equal(f.c.coins,0);
 assert.ok(RPG.crystalMaterials.every(id=>f.c.bag[id]===0));
 assert.ok($('courtCraft').disabled);
 $('courtCraft').onclick();assert.equal(f.calls.length,3);
});
