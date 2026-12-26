'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const files=['rpg/model.js','rpg/fish.js','rpg/dark/species.js','rpg/dark/engine.js'];
const {RPG,T}=runInNewContext(files.map(read).join('\n')+'\n;({RPG,T:DarkTrial})');
function legacyTicket(equipped=true){
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 Object.assign(c,{xp:RPG.xpForLevel(100),hat:'captainHat',shirt:'captainJacket',pants:'brownShorts',boots:'captainBoots'});
 if(equipped)c.slots[0]='soulNecklace';
 return {...T.entry(c,()=>.375).dark,rules:17};
}
test('manual dark trial freezes the complete captain set and transfers matching health percentages per attacker',()=>{
 const cfg=legacyTicket(),g=T.create(cfg);
 assert.deepEqual([cfg.angler.hat,cfg.angler.shirt,cfg.angler.pants,cfg.angler.boots],
  ['captainHat','captainJacket','brownShorts','captainBoots']);
 assert.equal(Object.hasOwn(cfg.angler,'shirt2'),false);
 assert.equal(cfg.recoverWear,true);
 assert.equal(RPG.captainSet(cfg.angler),true);
 assert.equal(g.fight.instantLandChance,.2);
 g.energy=60;g.health=.25*g.maxHealth;g.seed=0;
 T.step(g,8);
 assert.equal(g.soul.boost,true);
 assert.equal(g.soul.attempts,1);
 assert.ok(Math.abs(g.health-(.55*g.maxHealth-.3*1.54/T.rate))<1e-8);
 assert.ok(Math.abs(g.energy-(30-.3*.42/T.rate))<1e-8);
 T.step(g,8);assert.equal(g.soul.attempts,1);
 while(!T.soulReady(g))T.step(g);
 g.seed=1000;
 T.step(g,8);
 assert.equal(g.soul.attempts,0);assert.equal(g.soul.success,false);assert.equal(g.soul.boost,true);
 assert.equal(T.soulReady(g),false);
 g.wait=1;T.step(g,8);
 assert.equal(g.soul.attempts,2);assert.equal(g.soul.boost,false);
 g.energy=100;g.health=.98*g.maxHealth;g.seed=0;
 T.step(g,8);
 assert.ok(g.health<=g.maxHealth&&g.health>g.maxHealth-1);
 g.critical={at:g.t,start:g.distance,total:10};
 T.step(g,8);assert.equal(g.soul.attempts,1);
});
test('old dark tickets with the hat in either top slot replay without modifying the issued ticket',()=>{
 const cfg=legacyTicket(),trace=[[0,9],[16,9],[45,2],[87,1],[166,5]];
 const expected=T.replay(cfg,trace);
 for(const [shirt,shirt2] of [['captainHat','captainJacket'],['captainJacket','captainHat']]){
  const legacy={...cfg,angler:{...cfg.angler,shirt,shirt2}};
  delete legacy.angler.hat;
  const original=JSON.stringify(legacy);
  const g=T.replay(legacy,trace);
  assert.equal(JSON.stringify(legacy),original);
  assert.equal(RPG.captainSet(g.config.angler),true);
  assert.deepEqual(structuredClone(g),structuredClone(expected));
 }
});
test('legacy soul pulses can accompany power, wind and drag and replay deterministically without adding a held action',()=>{
 const cfg=legacyTicket(),g=T.create(cfg),trace=[];
 while(g.t<T.ticks){
  let bits=['warning','rush'].includes(T.stage(g))?2:1;
  if(g.charge>=cfg.cooldown)bits|=4;
  if(T.soulReady(g))bits|=8;
  if(bits!==g.mode)trace.push([g.t,bits]);
  T.step(g,bits);
  assert.ok(g.mode<=2);
 }
 assert.ok(trace.some(([,bits])=>bits&8));
 assert.deepEqual(structuredClone(T.replay(cfg,trace)),structuredClone(g));
 assert.doesNotThrow(()=>T.replay(cfg,[[0,13],[10,14]]));
 for(const bits of [7,11,15,16])assert.throws(()=>T.replay(cfg,[[0,bits]]),/INVALID_DARK_INPUT/);
});
test('legacy and unequipped tickets keep the original trace validation and random stream',()=>{
 const cfg=legacyTicket(false);
 for(const ticket of [cfg,{...cfg,v:1}]){
  const g=T.create(ticket),baseline=T.create(ticket);
  assert.equal(g.soul,undefined);
  assert.throws(()=>T.replay(ticket,[[0,8]]),/INVALID_DARK_INPUT/);
  T.step(g,8);T.step(baseline,0);
  assert.deepEqual(g,baseline);
 }
});
