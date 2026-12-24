'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const files=['model','fish','dark/species','dark/engine','poseidon/species','poseidon/chain','ghost/species','crystal/species','port/shops'];
const {RPG:R,waters,profiles,forgeAccessoryStats}=runInNewContext(
 files.map(file=>read('rpg/'+file+'.js')).join('\n')+'\n;({RPG,waters,profiles,forgeAccessoryStats})');
const id='christopherRing',name='크리스토퍼의 반지';
function player(level=1){
 const s=R.fresh();R.command(s,'create','nami');s.blackRoadUnlocked=true;
 const c=R.current(s);c.xp=R.xpForLevel(level);return {s,c};
}
test('the first logbook page introduces the fishing hero before the original discovery',()=>{
 const log=read('rpg/gate/logbook.js').split('  rocks:')[0];
 assert.match(log,/낚시 영웅 크리스토퍼를 따라.*처음으로 낚싯대를 잡았다/);
 assert.ok(log.includes(name)&&log.includes(id));
 assert.ok(log.indexOf('고대 왕국')>log.indexOf('반지'));
 assert.ok(log.includes('갯바위'));
});
test('the shared Christopher ring icon is a transparent WebP',()=>{
 const src='rpg/treasures/'+id+'.webp';
 assert.ok(read('index.html').includes("registerAsset('"+id+"','"+src+"')"));
 const icon=readFileSync(join(__dirname,'..',src));
 assert.equal(icon.toString('ascii',0,4),'RIFF');
 assert.equal(icon.readUInt32LE(4)+8,icon.length);
 assert.equal(icon.toString('ascii',8,16),'WEBPVP8X');
 assert.ok(icon[20]&0x10,'WebP alpha channel');
});
test('a separate 0.06% roll on all waters leaves existing common and chained rewards intact',()=>{
 assert.ok(waters.fishing&&waters.darkSea&&waters.ghostIsland&&waters.crystalGate);
 assert.equal(R.christopherRate,.0006);
 for(const loc of Object.keys(waters)){
  const factor=loc==='dreamIsland'?2.2:['kingdom','lighthouse','sunkenGate','blackSea','descendantsSea'].includes(loc)?1.1:1;
  for(const bonus of [1,2,16]){
   const expected=.0006*factor*Math.min(15,bonus);
   assert.ok(Math.abs(R.christopherRingChance(loc,bonus)-expected)<1e-12,loc);
  }
  if(loc==='darkSea')continue;
  const {s,c}=player(loc==='fishing'?1:105);
  let ticket=structuredClone(R.roll(s,loc,waters,profiles,()=>0,false,()=>.99));
  assert.ok(!c.bag[id]);assert.ok(ticket.drop,loc);
  let count=0;
  for(;ticket;ticket=ticket.nextFight){
   assert.equal(ticket.kingdomDrops.filter(x=>x===id).length,1,loc);
   R.land(s,ticket);
   assert.equal(c.bag[id],++count,loc);
  }
  assert.equal(count,loc==='poseidonSea'?3:loc==='blackRoad'?2:1,loc);
 }
});
test('each hook rolls separately at the ordinary or boosted boss boundary, before forge stones',()=>{
 for(const boss of [false,true])for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]]){
  const {s,c}=player(50);c.jig='lureJig';
  const cast=rand=>R.roll(s,'fishing',waters,profiles,rand,false,()=>.99);
  const opening=boss?0:.02,threshold=boss?.0018:.0006;
  let draws=0;cast(()=>{draws++;return opening});
  const queue=Array(draws-4).fill(opening).concat([threshold-a*1e-9,threshold-b*1e-9,.99,.99]);
  const f=cast(()=>queue.shift());
  assert.ok(f.doubleHit);
  assert.equal(f.boss,boss);assert.equal(f.secondFish.boss,boss);
  assert.equal(+(f.kingdomDrops||[]).includes(id),a);
  assert.equal(+(f.secondFish.kingdomDrops||[]).includes(id),b);
  R.land(s,f);assert.equal(c.bag[id]||0,a+b);
 }
});
test('Lv.1 ring is unique per angler, additive with other effects, with a fixed five-second duration',()=>{
 const {s,c}=player();c.bag[id]=2;
 R.command(s,'equip',id,0);
 assert.throws(()=>R.command(s,'equip',id,1),/1개/);
 assert.ok(R.canAnnounceItem(id));
 assert.match(R.accessoryEffect(id),/MAX 적중 시 5% 확률로 5초 스턴 .*즉사 확률 \+5%p/);
 const base=R.fightStats(c);
 assert.equal(base.christopherStunChance,.05);assert.equal(base.instantLandChance,.05);
 const both=R.fightStats({...c,slots:[id,'blackKnightSpearTip']});
 assert.equal(both.instantLandChance,.15);assert.equal(both.spearStunChance,.1);
 const enhanced='forge7_lab_'+id,f=R.fightStats({...c,slots:[enhanced]});
 assert.equal(f.christopherStunSeconds,5);
 assert.equal(f.christopherStunChance,.09);assert.equal(f.instantLandChance,.09);
 assert.equal(Object.fromEntries(forgeAccessoryStats(enhanced))['기절 시간'],'5초');
});
