'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),{runInNewContext}=require('node:vm');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
function workshop(){
 const nodes=new Map();
 class Element{
  children=[];dataset={};listeners={};parts={};classList={toggle(){}};style={setProperty(){}};
  set id(name){nodes.set(name,this)}
  set innerHTML(source){
   for(const [,name] of source.matchAll(/\bid="([^"]+)"/g)){
    const el=new Element();el.id=name;
    const label=source.match(new RegExp('id="'+name+'">([^<]*)'));
    if(label)el.textContent=label[1];
   }
  }
  append(el){this.children.push(el)}
  replaceChildren(){this.children=[]}
  addEventListener(key,handler){this.listeners[key]=handler}
  querySelector(q){return this.parts[q]??=new Element()}
  querySelectorAll(q){return [1,2,3].map(i=>this.querySelector(q+i))}
  showModal(){this.open=true}
  close(){this.open=false;this.listeners.close?.()}
  setAttribute(k,v){this[k]=v}
  focus(){}
 }
 const $=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
 const document={getElementById:$,body:new Element(),createElement:()=>new Element()};
 const {RPG,T}=runInNewContext(read('rpg/model.js')+'\n'+read('rpg/glacier/tailor.js')+'\n;({RPG,T:GlacierTailor})',{document,crypto:require('node:crypto').webcrypto});
 const state=RPG.fresh();RPG.command(state,'create','nami');
 const c=RPG.current(state),receipts=[];
 $('location').value='glacierRoad';$('rpgPanel').hidden=true;
 const BABA={hero:()=>c,canSwitchPreset:()=>true,bagBusy:()=>false,shopImage:T.icon,
  api:async(op,job)=>{
   assert.equal(op,'rpg');assert.equal(job.expectedHero,c.hero);
   return {crafted:RPG.command(state,job.op,job.id)};
  },notifyCrafted:id=>receipts.push(id)};
 const sync=T.setup({BABA,RPG});
 return {RPG,T,$,BABA,c,sync,receipts};
}
test('tailor opens only at Lv.123 on the ice, validates materials and returns a receipt once',async()=>{
 const {RPG,$,c,sync,receipts}=workshop();
 const npc=$('glacierTailor'),dialog=$('snowWorkshop'),craft=$('snowCraft'),confirm=$('snowConfirm');
 assert.equal(npc.hidden,true);npc.onclick();assert.ok(!dialog.open);
 c.xp=RPG.xpForLevel(123);sync();assert.equal(npc.hidden,false);
 npc.onclick();assert.ok(dialog.open);assert.ok(craft.disabled);dialog.close();
 for(const id of RPG.glacierMaterials)c.bag[id]=4;
 npc.onclick();
 for(const [i,id] of RPG.glacierRecipes.entries()){
  $('snowOptions').children[i].onclick();
  assert.ok(!craft.disabled);craft.onclick();$('snowCancel').onclick();
  assert.equal(c.bag.whaleLeather,4-i);
  craft.onclick();
  await Promise.all([confirm.onclick(),confirm.onclick()]);
  assert.equal(c.bag.whaleLeather,3-i);assert.equal(c.bag.whaleBaleen,3-i);
  assert.equal(c.bag[id],1);assert.equal(receipts[i],id);
 }
 assert.equal(receipts.length,4);assert.ok(craft.disabled);
 dialog.close();$('location').value='fishing';sync();assert.ok(npc.hidden);
});
test('uncertain network results retain the same craft request for retry',async()=>{
 const {RPG,$,c,sync,BABA,receipts}=workshop();
 c.xp=RPG.xpForLevel(123);c.bag.whaleLeather=c.bag.whaleBaleen=2;sync();
 const requests=[];
 BABA.api=async(action,job)=>{
  requests.push(job.requestId);
  if(requests.length===1)throw Object.assign(Error('Lost response'),{code:'NETWORK'});
  return {crafted:job.id};
 };
 $('glacierTailor').onclick();$('snowCraft').onclick();await $('snowConfirm').onclick();
 assert.equal(receipts.length,0);
 $('snowClose').onclick();$('glacierTailor').onclick();await $('snowConfirm').onclick();
 assert.equal(requests.length,2);assert.equal(requests[0],requests[1]);assert.equal(receipts.length,1);
});
test('all eight glacier items have distinct scalable icons and every standby model has a fabric mask',()=>{
 const {RPG,T}=workshop(),ids=[...RPG.glacierAccessories,...RPG.glacierRecipes,...RPG.glacierMaterials];
 const art=ids.map(T.icon);
 assert.equal(new Set(art).size,8);
 for(const uri of art)assert.match(decodeURIComponent(uri),/<svg[^>]*viewBox="0 0 120 120"[\s\S]*<\/svg>$/);
 assert.deepEqual(Object.keys(T.coat).sort(),Object.keys(RPG.heroes).sort());
});
