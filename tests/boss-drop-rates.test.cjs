'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const model=read('rpg/model.js').trim();

test('the same boss drop rules run in the browser, solo game and contest',()=>{
 for(const file of ['baba-game-rpg/index.ts','baba-contest/rules.generated.ts']){
  assert.ok(read('supabase/functions/'+file).includes(model),file);
 }
});

test('first point preserves encounter and ordinary rates while raising boss common loot by 50%, including Santa',()=>{
 const {RPG,waters,profiles}=runInNewContext(model+'\n'+read('rpg/fish.js')+'\n;({RPG,waters,profiles})');
 for(const santa of [false,true]){
  const state=RPG.fresh();
  RPG.command(state,'create','nami');
  const hero=RPG.current(state);
  if(santa)for(const id of ['santaShirt','santaPants']){
   hero.bag[id]=1;
   RPG.command(state,'equip',id);
  }
  const encounter=.00134; // Lv.1 with no boss-finding gear
  for(const boss of [false,true]){
   const threshold=(boss?.0075:.002)*(santa?3:1);
   for(const delta of [-1e-10,1e-10]){
    // Only the boss rolls for champion status at Lv.1.
    const draws=[encounter+(boss?-1e-10:1e-10),.5,.5,.5,...(boss?[.5]:[]),threshold+delta];
    const fish=RPG.roll(state,'fishing',waters,profiles,()=>draws.shift()??.9,false,()=>.9);
    assert.equal(fish.boss,boss);
    assert.equal(fish.drop,delta<0?'a0':'a1');
   }
  }
 }
});
