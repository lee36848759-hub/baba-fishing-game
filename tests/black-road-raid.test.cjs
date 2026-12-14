'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(process.env.RAID_SOURCE||'supabase/functions/baba-game-rpg/index.ts','utf8');
const {RPG,raidBuild,raidRequest,waters,profiles,blackRoadBosses}=vm.runInNewContext([
 src.slice(0,src.indexOf('import { createClient }')),src.slice(src.indexOf('const profiles ='),src.indexOf('const selectableBosses=')),
 fs.readFileSync('supabase/functions/baba-raid/lobby.ts','utf8').replace(/^import .*$/gm,'').replaceAll('export ',''),
 '({RPG,raidBuild,raidRequest,waters,profiles,blackRoadBosses})'].join('\n'),{crypto:globalThis.crypto});
function profile(member_id,lv=70){
 const state=RPG.fresh();RPG.command(state,'create','nami');RPG.current(state).xp=RPG.xpForLevel(lv);
 return {state,revision:1,member_id};
}
test('raid starts at 70 and the normal crossing still requires level 85',()=>{
 assert.throws(()=>raidBuild(profile('a',69)),/70/);
 const p=profile('a');assert.equal(raidBuild(p).lv,70);
 assert.throws(()=>RPG.roll(p.state,'blackRoad',waters,profiles),/85/);
 const eligible=profile('b',85).state;eligible.blackRoadUnlocked=true;
 assert.ok(RPG.roll(eligible,'blackRoad',waters,profiles).nextFight);
});
test('all 52 shared species roll inventory items without changing solo catches, XP or gear',()=>{
 const a=profile('a'),before=JSON.stringify(a);
 assert.equal(waters.blackRoad.length,52);
 for(const name of waters.blackRoad){
  for(const value of [0,.003,.3,.93]){
   const loot=RPG.raidLoot(RPG.current(a.state),name,blackRoadBosses.includes(name),waters,profiles,()=>value);
   for(const id of loot)assert.ok(RPG.goods[id],id);
   if(name==='성문지기 백각일각고래')assert.ok(loot.includes('whiteHorn'));
  }
 }
 assert.equal(JSON.stringify(a),before);
});
test('session identity and server-side builds override untrusted room, damage, rank and loot input',async()=>{
 const calls=[],data=['a','b','c'].map(id=>profile(id));
 const db={from(){return {select(){return {in:async()=>({data}),eq:()=>({maybeSingle:async()=>({data:data[0]})})}}}},
  async rpc(name,a){assert.equal(name,'baba_black_raid');calls.push(a);return {data:a.op==='prepare'?{members:['a','b','c']}:{phase:'test'}}}};
 const send=op=>raidRequest(db,{id:'a',nickname:'real'},{id:'room',op,m:'b',score:999999,ready:true,act:'reel',hook:true,build:{lv:200},entries:{admin:{}},loot:['a1'],boss:'fake'});
 assert.ok((await send('sync')).error);assert.equal(calls.length,0);
 await send('ready');assert.equal(calls[0].m,'a');assert.equal(calls[0].args.build.lv,70);
 await send('start');assert.equal(calls[1].op,'prepare');
 const result=calls[2].args;
 assert.deepEqual(Object.keys(result.entries),['a','b','c']);
 assert.ok(blackRoadBosses.includes(result.boss));
 assert.ok(waters.blackRoad.slice(-40).includes(result.fish));
 for(const {loot} of Object.values(result.entries))assert.equal(loot.length,2);
 assert.ok((await send('prepare')).error);
});
