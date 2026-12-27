'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const model=read('rpg/model.js'),edge=read('supabase/functions/baba-game-rpg/index.ts');
const RPG=runInNewContext(model+'\nRPG');
function profile(lv=100){
 const s=RPG.fresh();
 RPG.command(s,'create','nami');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(lv);
 return {s,c};
}
const bonus={
 strike:c=>RPG.instantLandCap(c,{}),harmony:c=>RPG.stats(c).wind,
 strength:c=>RPG.stats(c).maxHealth,wisdom:c=>RPG.treasureFactors(c).wingFind
};
for(const [id,value] of Object.entries(bonus))test(id+' toggles its effect without giving away its choice',()=>{
 const {s,c}=profile();
 const base=value(c);
 RPG.command(s,'chooseWing',id);
 const boosted=value(c);
 assert.ok(boosted>base);
 assert.throws(()=>RPG.command(s,'unequipWing','zoro'));
 RPG.command(s,'unequipWing',c.hero);
 RPG.command(s,'unequipWing',c.hero);
 assert.equal(value(c),base);
 assert.equal(c.wing,null,'timed replay input must not keep a bonus');
 assert.equal(RPG.activeWing(c),null);
 assert.equal(RPG.ownedWing(c),id);
 assert.throws(()=>RPG.command(s,'chooseWing','wisdom'));
 assert.throws(()=>RPG.command(s,'reselectWing','strike'));
 const saved=JSON.parse(JSON.stringify(s));
 RPG.poolInventory(saved);
 RPG.command(saved,'equipWing',c.hero);
 const restored=RPG.current(saved);
 assert.equal(value(restored),boosted);
 assert.equal(RPG.activeWing(restored),id);
 assert.equal(restored.storedWing,undefined);
 assert.equal(restored.wingChoiceVersion,2);
 assert.equal(restored.bag[id],undefined);
});
test('level gate, flight requirement and a legacy exchange survive storage',()=>{
 const {s,c}=profile(99);
 assert.throws(()=>RPG.command(s,'chooseWing','strength'),/100/);
 c.wing='harmony';
 assert.equal(RPG.activeWing(c),null);
 assert.throws(()=>RPG.command(s,'equipWing',c.hero),/100/);
 Object.assign(c,{xp:RPG.xpForLevel(195),nasrQuest:'claimed'});
 assert.equal(RPG.canReselectWing(c),true);
 RPG.command(s,'unequipWing',c.hero);
 assert.match(RPG.pointLevelLock(c,'lostSouls'),/장착/);
 assert.equal(RPG.canReselectWing(c),false);
 RPG.command(s,'create','zoro');
 assert.equal(RPG.ownedWing(RPG.current(s)),null);
 RPG.command(s,'select','nami');
 RPG.command(s,'equipWing',c.hero);
 assert.equal(RPG.pointLevelLock(c,'lostSouls'),'');
 assert.equal(RPG.canReselectWing(c),true);
 RPG.command(s,'reselectWing','wisdom');
 assert.equal(RPG.activeWing(c),'wisdom');
 assert.equal(RPG.canReselectWing(c),false);
});
test('the master title, the monthly title, and the polar seal are independent',()=>{
 const {s,c}=profile(200);
 assert.throws(()=>RPG.command(s,'equipMasterTitle',c.hero));
 assert.throws(()=>RPG.command(s,'equipMonthlyTitle',c.hero,1));
 c.journalComplete=true;
 for(const invalid of [0,6,1.2,'1',true,null])assert.equal(RPG.monthlyTitlePlace({monthlyTitlePlace:invalid}),0);
 for(let place=1;place<=5;place++){
  c.monthlyTitlePlace=place;
  const stats=RPG.stats(c);
  assert.equal(RPG.hasMasterTitle(c),true);
  assert.equal(RPG.activeMonthlyTitle(c),place);
  for(const op of ['unequipMasterTitle','unequipMonthlyTitle'])assert.throws(()=>RPG.command(s,op,'zoro'));
  RPG.command(s,'unequipMasterTitle',c.hero);
  assert.equal(RPG.hasMasterTitle(c),false);
  assert.equal(RPG.hasPolarSeal(c),true);
  assert.equal(RPG.activeMonthlyTitle(c),place);
  RPG.command(s,'unequipMonthlyTitle',c.hero);
  RPG.command(s,'equipMasterTitle',c.hero);
  assert.equal(RPG.activeMonthlyTitle(c),0);
  assert.equal(RPG.monthlyTitlePlace(c),place);
  assert.equal(RPG.hasMasterTitle(c),true);
  assert.deepEqual(RPG.stats(c),stats);
  RPG.command(s,'equipMonthlyTitle',c.hero);
  assert.equal(RPG.activeMonthlyTitle(c),place);
 }
 RPG.command(s,'unequipSeal',c.hero);
 assert.equal(RPG.hasPolarSeal(c),false);
 assert.equal(RPG.hasMasterTitle(c),true);
 assert.equal(RPG.activeMonthlyTitle(c),5);
});

test('authenticated rank is projected only, expires on KST rollover and ignores forged award fields',async()=>{
 assert.ok(edge.includes(model.trim()));
 let now=Date.parse('2027-01-31T14:59:59Z'),api,reads=0,commits=0;
 class Clock extends Date{
  constructor(...args){super(...(args.length?args:[now]))}
  static now(){return now}
 }
 const {s}=profile();
 RPG.command(s,'create','zoro');
 let record=JSON.stringify(s);
 const db={
  from(table){
   if(table==='baba_masters')return {select(){return this},eq(col,id){
    assert.equal(col,'member_id');assert.equal(id,'member');
    return {data:[{location:'fishing'},{location:'ghostIsland'}]};
   }};
   assert.equal(table,'baba_rpg_receipts');
   return {select(){return this},eq(){return this},maybeSingle(){return {data:null}}};
  },
  async rpc(name,args){
   if(name==='baba_previous_rank_title'){
    reads++;
    assert.equal(args.p_member_id,'member');
    return {data:reads===1?{month:'2026-12',place:3}:{month:'2027-01',place:0}};
   }
   if(name==='baba_rpg_read')return {data:{state:JSON.parse(record),revision:commits}};
   assert.equal(name,'baba_rpg_commit');
   commits++;
   record=JSON.stringify(args.body);
   return {data:{}};
  }
 };
 const code=stripTypeScriptTypes(edge.replace(/^import .*$/m,''));
 runInNewContext(code+`
   signingKey=async()=>null;
   verifiedMember=async()=>({id:'member',nickname:'same name'});
 `,{Deno:{serve:handler=>{api=handler},env:{get:()=>'stub'}},createClient:()=>db,
     Date:Clock,TextEncoder,TextDecoder,Response,Request,crypto,console});
 async function command(op,expected=200,slot=1){
  const payload={version:5,sessionToken:'fixture',action:'rpg',requestId:crypto.randomUUID(),
   expectedHero:'zoro',id:'zoro',op,xpCurveVersion:RPG.xpCurveVersion,titleHudVersion:1,
   memberId:'forged',monthlyTitlePlace:1,slot,month:'2099-01'};
  const response=await api(new Request('https://offline.invalid',{method:'POST',body:JSON.stringify(payload)}));
  const body=await response.json();
  assert.equal(response.status,expected,JSON.stringify(body).slice(0,120));
  return body.rpg?.crew;
 }
 const off=await command('unequipMonthlyTitle');
 assert.equal(off.zoro.monthlyTitleMonth,'2026-12');
 assert.equal(RPG.activeMonthlyTitle(off.zoro),0);
 assert.equal(RPG.activeMonthlyTitle(off.nami),3);
 assert.equal(JSON.parse(record).crew.zoro.monthlyTitleOff,true);
 assert.doesNotMatch(record,/monthlyTitlePlace|monthlyTitleMonth/);
 const on=await command('equipMonthlyTitle');
 assert.equal(RPG.activeMonthlyTitle(on.zoro),3);
 assert.equal(reads,1);
 now+=1000;
 await command('equipMonthlyTitle',400);
 assert.equal(reads,2);
 assert.equal(commits,2);
 await command('equipPointBadge',400,'rocks');
 await command('equipPointBadge',400,'homecoming');
 const worn=await command('equipPointBadge',200,'ghostIsland');
 assert.equal(worn.zoro.pointBadge,'ghostIsland');
 assert.equal(worn.nami.pointBadge,undefined);
 assert.deepEqual(worn.zoro.journalBadges,['fishing','ghostIsland']);
 assert.doesNotMatch(record,/journalBadges/);
 assert.equal((await command('unequipPointBadge')).zoro.pointBadge,undefined);
});
