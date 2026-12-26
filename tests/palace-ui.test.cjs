'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const page=read('index.html'),point='crystalCastle';
const {RPG,forgeItemStats,shopSourceCatalog,locationNames,waters,blackRoadSources,gearEffect}=runInNewContext([
 read('rpg/model.js'),read('rpg/fish-labels.js'),read('rpg/fish.js'),read('rpg/ghost/species.js'),read('rpg/crystal/species.js'),
 read('rpg/poseidon/species.js'),read('rpg/castle/species.js'),read('rpg/port/shops.js'),read('rpg/port/sources.js'),
 page.match(/const locationNames=\{[^;]+;/)[0],
 page.match(/function gearEffect\(id,count=1\)\{[\s\S]*?\n \}/)[0],
 '({RPG,forgeItemStats,shopSourceCatalog,locationNames,waters,blackRoadSources,gearEffect})'
].join('\n'));

const guardAccessories=['crystalTiara',...RPG.castleAccessories];
test('the guide resolves crystals and rolled, forged and researched equipment to their fishing spot',()=>{
 const {lookup}=shopSourceCatalog({RPG,locationNames,waters,blackRoadSources,gearEffect});
 for(const id of [...RPG.crystalMaterials,...guardAccessories,...Object.keys(RPG.crystalRecipes)]){
  const entry=lookup(id);
  assert.deepEqual([...entry.locations],[id==='crystalTiara'?locationNames.crystalGate:'크리스탈성 정문']);
  assert.ok(entry.name&&entry.source);
  const description=entry.detail+' · '+entry.effect;
  assert.doesNotMatch(description,/undefined|NaN/);
  if(RPG.crystalMaterials.includes(id)){
   assert.match(description,/뿔고래.*크리스탈 연구실/);
   assert.doesNotMatch(description,/%/);
  }
  if(guardAccessories.includes(id)){
   assert.match(entry.detail,id==='crystalTiara'?/유리 고래/:id==='raulRing'?/라울/:/뮤즈/);
   assert.doesNotMatch(description,/0\.\d+%/);
   assert.match(entry.effect,/카운터 무효 확률 5~15%/);
   assert.equal(entry.name,RPG.goods[id].previewName);
   for(let n=5;n<=15;n++){
    const key=n===10?id:id+'_'+n;
    assert.equal(lookup('forge7_lab_'+key),entry);
    assert.equal(Object.fromEntries(forgeItemStats('forge7_lab_'+key))['카운터 무효 확률'],n+'%');
   }
  }
  if(RPG.crystalRecipes[id]){
   assert.match(entry.detail,/100,000코인/);
   assert.match(entry.effect,/카운터 무효 확률 5~15%/);
   const legacy=RPG.rollEpic(id,()=>.5).split('_').slice(0,6).join('_');
   for(const [key,n] of [[legacy,15],[legacy+'_5',5],[legacy+'_10',10],[legacy+'_15',15]]){
    for(const prefix of ['','forge7_','lab_','forge7_lab_']){
     assert.equal(lookup(prefix+key),entry);
     assert.equal(Object.fromEntries(forgeItemStats(prefix+key))['카운터 무효 확률'],n+'%');
    }
   }
  }
 }
});

test('voyage hints and treasure descriptions keep sources and combat bonuses without revealing drop rates',()=>{
 const log=read('rpg/gate/logbook.js');
 const pages=runInNewContext(log.slice(log.indexOf('const pages='),log.indexOf('const spot='))+'pages',{RPG});
 const details=runInNewContext(log.match(/book\.innerHTML=(`[\s\S]*?`);/)[1],{RPG});
 const copy=[...Object.values(pages).map(p=>p.hint),details,RPG.goods.tranium.effect].join('\n');
 assert.doesNotMatch(copy,/드[롭랍]률|획득 확률|기본 확률은|추첨|확률이 3배|3배 확률|백수정 20%|0\.0\d+%|보물 발견 효과/);
 assert.match(pages.darkSea.hint,/챔피언은 30%.*월식의 반지/);
 assert.match(details,/고래가죽.*고래수염.*범고래의 이빨.*수염고래의 날개/);
 assert.match(details,/카운터 무효 확률이 5~15%/);
 assert.match(RPG.goods.tranium.effect,/후손들의 섬.*장비당 20개/);
});

test('guard variants share art, show one preview and keep separate buyback rows and grant options',()=>{
 const code=(from,to)=>page.slice(page.indexOf(from),page.indexOf(to,page.indexOf(from)));
 const rows=[],state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 const {render,labels,choices}=runInNewContext([
  code('function thumbnail(','// Grip positions are measured'),
  code('function grantItemChoices(','function filterGrantItems('),
  code('const epicStatLabels=','function selectedEpicKey('),
  'function render(){',code('  function buybackRow(','  const forSale=goods.filter('),'}',
  '({render,labels:epicStatLabels,choices:grantItemChoices})'
 ].join('\n'),{RPG,state,c,assets:{...RPG.goods},category:'sell',box:{append(){}},document:{createElement:()=>({})},
  gearEffect,button(){},row:(name,detail,buttons,art,id)=>rows.push({name,detail,art,id})});
 for(const kind of Object.keys(RPG.crystalRecipes)){
  assert.equal(labels[kind].length,6);
  assert.match(labels[kind][5],/카운터 무효 확률/);
 }
 render();
 for(const kind of guardAccessories){
  const family=rows.filter(row=>row.art===kind);
  assert.equal(family.length,1);
  assert.equal(family[0].name,RPG.goods[kind].previewName);
  assert.match(family[0].detail,/카운터 무효 확률 5~15%/);
  assert.equal(choices(family[0].name).get('장신구').length,11);
  for(const id of [kind,kind+'_5','forge7_lab_'+kind+'_15'])c.bag[id]=1;
 }
 rows.length=0;render();
 for(const kind of guardAccessories){
  const family=rows.filter(row=>row.art===kind);
  assert.equal(family.length,3);
  for(const row of family){
   const expected=Math.round(RPG.goods[row.id].reflectGuard*100)+'%';
   assert.ok(row.name.includes('카운터 무효 확률 '+expected));
   assert.ok(row.detail.includes('카운터 무효 확률 '+expected));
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
 assert.match($('courtLab').querySelector('.courtDetails p').textContent,/카운터 무효 확률 5~15%/);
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
