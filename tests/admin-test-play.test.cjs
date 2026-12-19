'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const page=read('index.html');
function part(a,b){
 const start=page.indexOf(a),end=page.indexOf(b,start);
 assert.ok(start>=0&&end>start,a);
 return page.slice(start,end);
}
const engine=new vm.Script([
 ...['model','admin/test-play','fish','fish-labels','dark/species','dark/engine','poseidon/species',
     'poseidon/chain','ghost/species','crystal/species','castle/species'].map(name=>read('rpg/'+name+'.js')),
 part('function formatTripQuota(', '</script>'),
 part('const officialRecordsKey=', 'async function postGame('),
 part('async function getSession()', 'let adminConfirming=false;'),
 part('function refreshQuota(){','let treasurePending='),
 part('const pendingSaves=new Set()', '// Only a successful first landing'),
 "BABA.canSwitchPreset=()=>true;globalThis.api={RPG,BABA,gameApi,refreshQuota,officialRecordsKey,queueCatch,loadPending,forgetPending,pendingSaves};"
].join('\n'));

// Run the real browser inventory, API router and one-shot navigation marker
// with a signed-in member's existing low-level character as the server fixture.
function load({authorized=true,owner='member',marker='member',version=5}={}){
 const nodes={},calls=[],saved=new Map(),noop=()=>{};
 const element=()=>({hidden:true,open:false,dataset:{},replaceChildren:noop,querySelector:()=>({}),addEventListener:noop});
 const $=id=>nodes[id]??=element();
 const document={getElementById:$,querySelector:$,body:element(),documentElement:element(),addEventListener:noop,createElement:element};
 const history={state:marker?{babaAdminTest:marker}:null,replaceState(next){this.state=next}};
 const window={sessionStorage:{getItem:()=> 'signed-in'},location:{reload(){this.reloaded=true}}};
 const localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
 const ctx=vm.createContext({
  $,document,history,window,location:{hash:''},localStorage,URLSearchParams,crypto:require('node:crypto').webcrypto,
  ResizeObserver:class{observe(){}},StandbyWear:{render:noop},FightRig:{reducedMotion:element()},
  updateSpot:noop,Event:class{},showResetTimes:noop,showGift:noop,gateOpen:false,phase:'menu',
  saving:false,pendingCast:null,payingMember:false,levelBusy:false,adminConfirming:false,resetBusy:false,
  postGame:async packet=>{
   calls.push(packet.action);
   assert.equal(packet.action,'status');
   return {ok:true,memberId:owner,canResetQuota:authorized,version,limit:20,remaining:2,stamina:2,revision:2,rpg:structuredClone(real)};
  }
 });
 window.dispatchEvent=noop;
 engine.runInContext(ctx);
 const {RPG}=ctx.api,real=RPG.fresh();
 RPG.command(real,'create','luffy');real.used=18;
 Object.assign(RPG.current(real),{xp:1,coins:12345});
 return {...ctx.api,calls,saved,real,history,window,$};
}

test('real administrator opens a fresh test once and reload restores the original character',async()=>{
 const live=load({marker:null});
 assert.ok(await live.refreshQuota());
 assert.equal(live.BABA.hero().coins,12345);
 live.$('gameAdmin').open=true;
 live.$('adminTestStart').onclick();
 assert.equal(live.window.location.reloaded,true);
 const trial=load({marker:live.history.state.babaAdminTest});
 assert.equal(trial.history.state,null);
 assert.ok(await trial.refreshQuota());
 assert.equal(trial.$('adminQuota').hidden,true);
 assert.equal(trial.officialRecordsKey,null);
 const back=load({marker:trial.history.state?.babaAdminTest??null});
 assert.ok(await back.refreshQuota());
 assert.equal(back.BABA.hero().xp,1);
 assert.equal(back.BABA.hero().coins,12345);
 assert.equal(back.BABA.hero().rod,null);
 assert.equal(back.BABA.shopState().used,18);
});

test('a marker alone cannot authorize a regular member, changed account or old session',async()=>{
 for(const opts of [{authorized:false},{owner:'another'},{version:4}]){
  const game=load(opts);
  assert.equal(await game.refreshQuota(),false);
  assert.ok(!game.BABA.hero());
  await assert.rejects(game.gameApi('start',{location:'fishing',playId:'bad'}));
  assert.deepEqual(game.calls,['status']);
 }
 const live=load({marker:null,authorized:false});
 assert.ok(await live.refreshQuota());
 live.$('gameAdmin').open=true;
 live.$('adminTestStart').onclick();
 assert.equal(live.history.state,null);
});

test('max rolls, +7 forged gear, one lab upgrade and two complete interchangeable presets',async()=>{
 const {BABA,RPG,refreshQuota,gameApi}=load();
 assert.ok(await refreshQuota());
 let c=BABA.hero();
 assert.equal(c.hero,'luffy');assert.equal(RPG.level(c),200);
 assert.equal(RPG.spentGrowth(c),199);assert.equal(RPG.activeWing(c),'strike');
 assert.equal(RPG.petLevel(c,RPG.readyPet(c)),200);
 assert.equal(c.labUpgrade,c.reel);assert.equal(RPG.goods[c.reel].value,522);
 assert.equal(c.jig,'scholarJig');assert.ok(RPG.captainSet(c));assert.equal(c.pants,'poseidonPants');
 assert.equal(RPG.activePreset(c),1);
 assert.ok(Math.abs(RPG.crystalStats(c).reflectGuard-(1-.85**5))<1e-8);
 for(const [key,kind] of [[c.rod,'crystalRod'],[c.reel,'crystalReel']]){
  assert.equal(RPG.goods[key].grade,'S');
  assert.equal(RPG.baseId(key),[kind,...RPG.epicEquipment[kind].ranges.map(range=>range[1])].join('_'));
 }
 const original=JSON.stringify(c.slots);
 for(const n of [2,1]){
  await gameApi('rpg',{op:'switchPreset',id:c.hero,slot:n});
  c=BABA.hero();
  assert.equal(RPG.activePreset(c),n);
  assert.equal(RPG.powerHookCooldown(c),n===2?3:6);
  assert.ok(RPG.tackleReady(c));
  for(const key of [c.rod,c.reel,...c.slots]){
   assert.equal(RPG.forgeLevel(key),7);assert.equal(c.bag[key],1);
  }
 }
 assert.equal(JSON.stringify(c.slots),original);
});

test('test casts, journal, settlement and retry queue never write to device or server',async()=>{
 const {BABA,refreshQuota,gameApi,real,calls,saved,queueCatch,forgetPending,loadPending,pendingSaves}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 for(const action of ['mail','market','contest','adminEquipment','grant','resetAllQuota'])
  await assert.rejects(gameApi(action));
 for(const location of ['fishing','blackRoad','darkSea','poseidonSea','crystalGate','crystalCastle']){
  const playId=location;
  const trip=await gameApi('start',{location,playId});
  assert.equal(trip.catch.hero,'luffy');
  assert.equal(trip.catch.petLevel,200);
  if(location==='fishing'){
   queueCatch(playId);loadPending();assert.equal(pendingSaves.size,1);
   await gameApi('saveCatch',{playId});
   await gameApi('saveCatch',{playId});
   forgetPending(playId);assert.equal(pendingSaves.size,0);
   assert.equal(BABA.hero().count,1);
   assert.equal((await gameApi('journal')).caught.length,1);
  }
 }
 assert.ok(await refreshQuota());
 assert.equal(BABA.hero().count,1);
 assert.deepEqual(calls,['status']);
 assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});
