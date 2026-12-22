'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function visit({cleared=false,scraps=0,lost=false}={}){
 const fields={},calls=[],receipts=new Map(),storage=new Map();
 function node(){
  return {style:{},dataset:{},setAttribute(){},toggleAttribute(){},focus(){},append(child){fields[child.id]=child},
   querySelector(q){return fields[q]??=node()},showModal(){this.open=true},close(){this.open=false}};
 }
 const {RPG,setupCanalZod}=vm.runInNewContext(read('rpg/model.js')+'\n'+read('rpg/canal/zod.js')+'\n;({RPG,setupCanalZod})',{
  crypto:require('node:crypto'),document:{body:node(),createElement:node,getElementById:node},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
 });
 const state=RPG.fresh();RPG.command(state,'create','nami');
 const c=RPG.current(state);c.xp=RPG.xpForLevel(188);c.coins=100_000_000;c.bag.serpentLeather=scraps;
 state.canalUnlocked=cleared;
 const BABA={hero:()=>c,shopState:()=>state,shopImage:id=>id};
 async function api(action,p){
  calls.push(p.requestId);
  assert.equal(action,'rpg');assert.equal(p.expectedHero,c.hero);assert.equal(p.op,'canalCraft');
  if(!receipts.has(p.requestId))receipts.set(p.requestId,RPG.command(state,p.op,p.id));
  if(lost){lost=false;throw Error('응답 유실')}
  return {crafted:receipts.get(p.requestId)};
 }
 const npc=setupCanalZod({BABA,RPG,api,member:()=>42,available:()=>true,refresh(){}});
 return {c,fields,calls,npc,state,advance:()=>fields['.accept'].onclick(),talk:()=>fields.canalZod.onclick()};
}
test('the 100-million toll is dialogue only, and a cancelled visit never commits an outing',async()=>{
 const {npc,c,fields,calls,advance,state}=visit();
 const cancelled=npc.introduce();
 assert.match(fields['#zodSpeech'].textContent,/1억 코인/);
 fields['.later'].onclick();assert.equal(await cancelled,false);
 const first=npc.introduce();
 await advance();assert.match(fields['#zodSpeech'].textContent,/못 지나/);
 await advance();assert.match(fields['#zodSpeech'].textContent,/바다뱀/);
 await advance();await advance();assert.equal(await first,true);assert.equal(await npc.introduce(),true);
 assert.equal(fields.canalVisit.open,false);assert.equal(c.coins,100_000_000);
 assert.equal(calls.length,0);assert.equal(state.canalUnlocked,false);
});
test('one clear leads to the workshop, and lost responses or rapid clicks never bill twice',async()=>{
 const {npc,c,fields,calls,advance,talk}=visit({cleared:true,scraps:10,lost:true});
 assert.equal(await npc.introduce(),true);
 talk();assert.equal(fields.canalVisit.dataset.step,'clear');
 await advance();await advance();
 assert.equal(fields.canalVisit.dataset.step,'craft');
 await Promise.all([advance(),advance()]);assert.equal(calls.length,1);
 await advance();assert.equal(calls.length,2);assert.equal(calls[0],calls[1]);
 assert.equal(c.bag.serpentLeather,5);assert.equal(c.coins,99_900_000);
 assert.match(fields['.captainNote'].textContent,/탈피/);
 await advance();talk();assert.equal(fields.canalVisit.dataset.step,'craft');
 await advance();assert.notEqual(calls[2],calls[1]);assert.equal(c.bag.serpentLeather,0);
 assert.equal(c.coins,99_800_000);
 await advance();talk();await advance();assert.equal(calls.length,3);
});
