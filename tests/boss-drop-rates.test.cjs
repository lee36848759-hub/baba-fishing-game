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

test('all boss landings use one equipment slot, including summons, doubles and the Robinson belt',()=>{
 const modules=['fish','ghost/species','crystal/species','castle/species','glacier/species',
  'witch/species','scientist/species','volcano/species','harbor/species','canal/species','nasr/species','souls/species'];
 const {RPG,waters,profiles}=runInNewContext([model,...modules.map(name=>read('rpg/'+name+'.js')),
  ';({RPG,waters,profiles})'].join('\n'));
 const sources=RPG.witchBossSources(waters);
 for(const point of ['scientistIsland','volcanoIsland','knightCanal','nasrSea'])sources[waters[point][0]]=point;
 assert.equal(Object.keys(sources).length,23);
 function verify(point,boss,draw){
  const state=RPG.fresh();RPG.command(state,'create','nami');
  state.crystalGateUnlocked=true;
  const hero=RPG.current(state);
  Object.assign(hero,{xp:RPG.xpForLevel(200),wing:'wisdom',soulQuest:'claimed',jig:'lureJig',shirt:'santaShirt',pants:'santaPants'});
  const rand=()=>draw;
  const ticket=RPG.roll(state,point,waters,profiles,rand,false,()=>.5,boss);
  if(point==='tradeHarbor')ticket.harbor={stage:4,since:Date.now()-10000};
  else assert.ok(ticket.boss);
  RPG.land(state,ticket,rand);
  const ids=[ticket.drop,ticket.extraDrop,...RPG.landedFish(ticket).flatMap(f=>f.kingdomDrops||[])].filter(Boolean);
  const items=ids.filter(id=>RPG.goods[id].type!=='part');
  assert.ok(items.length<=1,point+' '+boss+' '+items);
  if(items.length)assert.equal(hero.bag[items[0]],1);
  if(point!=='crystalCastle')assert.ok(!ids.some(id=>id.startsWith('queenMirror_')));
  if(point==='tradeHarbor'&&draw===0)assert.deepEqual(items,['robinsonBelt']);
 }
 for(const draw of [0,.00001,.005,.01,.024,.049,.075,.125,.22,.5,.999]){
  for(const [boss,source] of Object.entries(sources)){
   verify(source,boss,draw);
   if(waters.witchIsland.includes(boss))verify('witchIsland',boss,draw);
   verify('homecoming',boss,draw);
  }
  verify('tradeHarbor',null,draw);
 }
});
