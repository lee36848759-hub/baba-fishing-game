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
 ...['model','glacier/tailor','admin/test-play','fish','fish-labels','dark/species','dark/engine','poseidon/species',
     'poseidon/chain','ghost/species','crystal/species','castle/species','glacier/species','kuwa/species','kuwa/flight','kuwa/hunt','kuwa/fish-art','ocean/species','ocean/trial','ocean/fish-art','witch/species',
     'scientist/species','scientist/heartbeat','scientist/lab','volcano/species','harbor/species','harbor/duel','canal/species','nasr/species','souls/species'].map(name=>read('rpg/'+name+'.js')),
 part('function formatTripQuota(', '</script>'),
 part('const locationNames=', 'async function postGame('),
 part('async function getSession()', 'let adminConfirming=false;'),
 part('function refreshQuota(){','let treasurePending='),
 part('const pendingSaves=new Set()', '// Only a successful first landing'),
 "BABA.canSwitchPreset=()=>true;globalThis.api={RPG,BABA,gameApi,refreshQuota,officialRecordsKey,queueCatch,loadPending,forgetPending,pendingSaves};"
].join('\n'));

// Run the real browser inventory, API router and one-shot navigation marker
// with a signed-in member's existing low-level character as the server fixture.
function load({authorized=true,owner='member',marker='member',initialHero,version=5}={}){
 const nodes={},calls=[],saved=new Map(),noop=()=>{};
 const element=()=>({hidden:true,open:false,dataset:{},toggleAttribute(key,on){this[key]=on},replaceChildren:noop,querySelector:()=>({}),querySelectorAll:()=>[],
  options:[],add(option){this.options.push(option)},addEventListener(type,fn){this['on'+type]=fn},
  dispatchEvent(event){this['on'+event.type]?.(event)}});
 const $=id=>nodes[id]??=element();
 $('location').options=[...part('<select id="location"', '</select>').matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]
  .map(([,value,textContent])=>({value,textContent}));
 $('location').value='fishing';
 const document={getElementById:$,querySelector:$,body:element(),documentElement:element(),addEventListener:noop,createElement:element};
 const history={state:marker?{babaAdminTest:marker,babaTestHero:initialHero}:null,replaceState(next){this.state=next}};
 const window={sessionStorage:{getItem:()=> 'signed-in'},location:{reload(){this.reloaded=true}}};
 const localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
 const ctx=vm.createContext({
  // Keep regular quota assertions outside the two live Bungman windows.
  Date:class extends Date{static now(){return Date.parse('2026-12-01T11:00:00+09:00')}},
  $,document,history,window,location:{hash:''},localStorage,URLSearchParams,crypto:require('node:crypto').webcrypto,BabaDialog:{picker:noop},
  SetSpirits:{sheet:{addEventListener:noop}},PointBadges:{atlas:{addEventListener:noop},setFor:()=>null},ResizeObserver:class{observe(){}},StandbyWear:{render:noop},FightRig:{reducedMotion:element()},
  updateSpot:noop,Event:class{constructor(type){this.type=type}},Option:class{constructor(text,value){this.text=text;this.value=value}},
  showResetTimes:noop,showGift:noop,gateOpen:false,phase:'menu',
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
 return {...ctx.api,calls,saved,real,history,window,$,ctx};
}

test('the trial can inspect every journal card before catching anything, without mastery or extra records',async()=>{
 const {ctx,BABA,refreshQuota,gameApi,$,calls,saved}=load();
 assert.ok(await refreshQuota());
 const data=await gameApi('journal');
 assert.equal(data.caught.length,0);
 assert.equal(data.badges.length,0);
 assert.equal(BABA.hero().count,0);
 const journal=vm.runInContext([
  ...['rpg/landing-fish','windmill/fish-art','rpg/ghost/fish-art','rpg/crystal/fish-art',
    'rpg/castle/whales','rpg/glacier/fish-art','rpg/nasr/fish-art'].map(name=>read(name+'.js')),
  part('function escapeRank(s){','async function refreshJournal()'),
  part('const speciesData=', ';let w='),';',part('Object.assign(speciesData,','let playerHealth='),
  part('for(const name of windmillFish)', 'function displayFishArt('),
  'let assignedCatch=null,landedCatch=null;',
  `({waters,poses:landingFishArt,speciesData,render(data){journalData=data;renderJournal()},
    homeArt(name,point){assignedCatch={homeSource:point};return catchArtPath(name,"homecoming")},
    nativeArt:catchArtPath})`
 ].join('\n'),ctx);
 let total=0;
 for(const {value:loc} of $('journalSpot').options){
  $('journalSpot').value=loc;
  const size=journal.waters[loc].length;
  total+=size;
  journal.render(data);
  const html=$('journalContent').innerHTML;
  assert.ok(html.includes('전체 '+size+'종 공개 · 직접 발견 0종'),loc);
  assert.equal((html.match(/<img /g)||[]).length,size,loc);
  assert.doesNotMatch(html,/미발견|마스터 달성|="(?:undefined|null)"/,loc);
  if(loc!=='scientistIsland')assert.doesNotMatch(html,/No\.\d+/,loc);
  if(loc==='scientistIsland'){
   assert.equal(size,61);
   assert.match(html,/과학자들의 섬 도감/);
   assert.match(html,/포식왕 모비돈/);
   assert.match(html,/향유고래 머리·몸통·수평 꼬리/);
   const cards=[...html.matchAll(/<div class="labCard"><details><summary><small>No\.(\d{3})<\/small><img [^>]*src="([^"]+)"[^>]*>([^<]+)<\/summary><small>([^<]+)<br>([^<]+)<\/small>/g)];
   assert.equal(cards.length,size);
   for(const [i,[,number,src,name,parts,note]] of cards.entries()){
    assert.equal(number,String(i).padStart(3,'0'));
    assert.equal(name,journal.waters[loc][i]);
    assert.equal(src,'rpg/scientist/fish/'+number+'.webp');
    assert.ok(parts.includes('조립 부위')&&note.trim());
    assert.equal(fs.readFileSync(path.join(__dirname,'..',src)).toString('ascii',8,12),'WEBP');
   }
  }
  if(loc==='tradeHarbor'||loc==='knightCanal'){
   const canal=loc==='knightCanal';
   assert.equal(size,canal?31:20);
   assert.match(html,canal?/타락한 기사들의 쉼터 도감/:/거대 무역항 도감/);
   assert.doesNotMatch(html,/선원과의 시합|미스터 로빈슨|마스터 달성/);
   const cards=[...html.matchAll(/<summary><img [^>]*src="([^"]+)"[^>]*>([^<]+)<\/summary><small>([^<]+)<\/small>/g)];
   assert.equal(cards.length,size);
   assert.equal(new Set(cards.map(c=>c[1])).size,size);
   for(const [i,[,src,name,note]] of cards.entries()){
    if(canal&&i===0){
     assert.equal(src,'rpg/canal/serpent.webp');
     assert.equal(name,'거대 바다뱀');
    }else assert.match(src,/^rpg\/island\/fish\/\d{3}\.webp/);
    const imagePath=src.split('?')[0];
    assert.equal(fs.readFileSync(path.join(__dirname,'..',imagePath)).toString('ascii',8,12),'WEBP');
    assert.ok(journal.poses[imagePath],imagePath+' needs a landing pose');
    assert.equal(name,journal.waters[loc][i]);
    assert.ok(note.trim());
   }
  }
  if(loc==='lostSouls'){
   assert.equal(size,60);
   assert.match(html,/잃어버린 영혼 도감/);
   for(const [i,name] of journal.waters[loc].entries()){
    const imagePath='rpg/souls/fish/'+String(i+1).padStart(3,'0')+'.webp';
    assert.equal(journal.nativeArt(name,loc),imagePath);
    assert.equal(fs.readFileSync(path.join(__dirname,'..',imagePath)).toString('ascii',8,12),'WEBP');
    assert.ok(journal.poses[imagePath]&&journal.speciesData[name].note.trim());
   }
  }
  if(!['blackRoad','witchIsland'].includes(loc)){
   for(const name of journal.waters[loc]){
    const info=journal.speciesData[name];
    assert.ok(info?.power>0&&info.max>0,loc+'/'+name);
    assert.equal(journal.homeArt(name,loc),journal.nativeArt(name,loc));
   }
  }
  if(loc==='volcanoIsland'){
   assert.equal(size,61);
   assert.match(html,/화산섬의 비밀 도감/);
   assert.match(html,/화산왕 이그니온/);
   const cards=[...html.matchAll(/<summary><img [^>]*src="([^"]+)"[^>]*>([^<]+)<\/summary><small>([^<]+)<\/small>/g)];
   assert.equal(cards.length,size);
   for(const [i,[,src,name,note]] of cards.entries()){
    assert.equal(src,'rpg/volcano/fish/'+String(i).padStart(3,'0')+'.webp');
    assert.equal(name,journal.waters[loc][i]);
    assert.ok(note.trim());
   }
  }
  if(loc==='glacierRoad'){assert.match(html,/범고래/);assert.match(html,/흰긴수염고래/)}
  journal.render({...data,revealAll:false});
  assert.equal(($('journalContent').innerHTML.match(/미발견/g)||[]).length,size,loc);
  journal.render({...data,revealAll:false,caught:[{location:loc,species:journal.waters[loc][0]}]});
  const discovered=$('journalContent').innerHTML;
  assert.equal((discovered.match(/미발견/g)||[]).length,size-1,loc);
  assert.deepEqual(discovered.match(/No\.\d+/g)||[],loc==='scientistIsland'?['No.000']:[],loc);
 }
 assert.equal($('journalSpot').options.length,$('location').options.length-1);
 assert.equal($('location').options.at(-1).value,'homecoming');
 assert.ok(!$('journalSpot').options.some(o=>o.value==='homecoming'));
 assert.equal($('journalSpot').options.at(-1).value,'lostSouls');
 assert.equal(total,1246);
 assert.equal(Object.keys(BABA.hero().seen).length,0);
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
});

test('trial balance stays exact after debits, credits, retries, transfers of the shared wallet and landing',async()=>{
 const {BABA,gameApi,refreshQuota,real,calls,saved}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 const check=()=>{
  assert.equal(BABA.hero().coins,100_000_000);
  const state=JSON.parse(BABA.testPlay.storage.getItem('baba.rpg.local.1'));
  assert.equal(state.crew[state.active].coins,100_000_000);
 };
 check();
 const send=async(action,p)=>{const data=await gameApi(action,p);check();return data};
 await send('rpg',{op:'buy',id:'rodS0'});
 assert.equal(BABA.hero().bag.rodS0,1);
 await send('rpg',{op:'sell',id:'rodS0'});
 assert.equal(BABA.hero().bag.rodS0,0);
 for(let i=0;i<2;i++)await send('port',{op:'tickets',qty:2,requestId:'ticket'});
 assert.equal(BABA.shopState().ticketCount,2);
 await send('rpg',{op:'create',id:'nami'});
 assert.equal((await send('journal')).revealAll,true);
 await send('rpg',{op:'select',id:'luffy'});
 await send('start',{location:'fishing',playId:'trip'});
 await send('saveCatch',{playId:'trip'});
 assert.equal(BABA.hero().count,1);
 await send('rpg',{op:'settle'});
 assert.equal(BABA.hero().fish.length,0);
 assert.ok(await refreshQuota());check();
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});

test('real administrator opens a fresh test once and reload restores the original character',async()=>{
 const live=load({marker:null});
 assert.ok(await live.refreshQuota());
 assert.equal(live.$('testBossRow').hidden,true);
 assert.equal(live.BABA.hero().coins,12345);
 live.$('gameAdmin').open=true;
 live.$('adminTestStart').onclick();
 assert.equal(live.window.location.reloaded,true);
 const trial=load({marker:live.history.state.babaAdminTest});
 assert.equal(trial.history.state,null);
 assert.ok(await trial.refreshQuota());
 assert.equal(trial.$('testBossRow').hidden,false);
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
  assert.equal(game.$('testBossRow').hidden,true);
  assert.equal(game.$('testHeroRow').hidden,true);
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
 assert.equal(c.labUpgrade,c.reel);assert.equal(RPG.goods[c.reel].value,558);
 assert.ok(RPG.isMobidonReel(c));
 assert.equal(RPG.goods[c.reel].reflectGuard,undefined);
 assert.equal(c.jig,'scholarJig');assert.ok(RPG.captainSet(c));assert.equal(c.pants,'poseidonPants');
 assert.equal(RPG.activePreset(c),1);
 assert.equal(RPG.crystalStats(c).reflectGuard,.60);
 for(const [key,kind] of [[c.rod,'obsidianRod'],[c.reel,'mobidonReel']]){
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
 for(const location of ['fishing','blackRoad','darkSea','poseidonSea','crystalGate','crystalCastle','glacierRoad','scientistIsland','volcanoIsland','knightCanal','nasrSea']){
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

test('every boss choice opens at its own point on the first cast with no live account writes',async()=>{
 // Each trial has the regular 20 stamina. Start a fresh one for the 21st native boss.
 for(const [group,start] of [['native',0],['native',20],['blackRoad',0],['witchIsland',0]]){
  const {BABA,gameApi,refreshQuota,$,calls,saved,real}=load();
  const before=JSON.stringify(real);
  assert.ok(await refreshQuota());
  const picker=$('testBoss'),point=$('location');
  const options=picker.options.filter(o=>!o.value.startsWith('poseidonSea/')&&(group==='native'?!/^(blackRoad|witchIsland)\//.test(o.value):o.value.startsWith(group+'/')));
  assert.equal(options.length,{native:24,blackRoad:12,witchIsland:19}[group]);
  assert.equal(new Set(options.map(o=>o.value)).size,options.length);
  for(const {value} of options.slice(start,start+20)){
   const [location,name]=value.split('/');
   picker.value=value;picker.onchange();
   assert.equal(point.value,location);
   assert.equal(BABA.testPlay.bossAt(location),name);
   const {catch:f}=await gameApi('start',{location,playId:value});
   assert.equal(f.loc,location);
   assert.equal(f.petLevel,200);
   if(location==='tradeHarbor'){
    // The admin preview renders a human opponent, but the stored ticket
    // always starts with two fish and never grants a victory by itself.
    assert.equal(name,'미스터 로빈슨');
    assert.equal(f.harbor.stage,1);
    assert.notEqual(f.name,name);
    assert.ok(!f.boss&&!f.secondFish.boss);
    const rival=vm.runInNewContext(read('rpg/harbor/duel.js')+';HarborDuel.round(f,4)',{f});
    assert.equal(rival.name,name);
    assert.ok(rival.tug&&rival.champion&&rival.boss);
    assert.equal(BABA.hero().bag.robinsonMap,undefined);
    continue;
   }
   assert.equal(f.name,name);
   assert.equal(f.boss,true);
   if(location==='scientistIsland'){
    assert.equal(name,'포식왕 모비돈');
    assert.ok(f.ultra&&!f.mega&&!f.doubleHit);
   }
   if(location==='volcanoIsland'){
    assert.equal(name,'화산왕 이그니온');
    assert.ok(f.ultra&&!f.mega&&!f.champion&&!f.doubleHit);
    assert.equal(f.kingdomDrops.filter(id=>id==='obsidian').length,3);
   }
   if(location==='nasrSea'){
    assert.equal(name,'심해의 폭군 자하크');
    assert.ok(f.zahhak&&f.ultra&&!f.mega&&!f.champion&&!f.doubleHit);
    assert.ok(!f.kingdomDrops?.length&&!f.drop&&!f.extraDrop&&!f.papaPass);
    assert.equal(BABA.hero().nasrQuest,undefined);
   }
   if(location==='knightCanal'){
    assert.equal(name,'거대 바다뱀');
    assert.ok(f.serpent&&f.ultra&&!f.mega&&!f.champion&&!f.doubleHit);
    assert.equal(f.kingdomDrops.filter(id=>id==='serpentLeather').length,1);
    assert.ok(!BABA.shopState().canalUnlocked);
   }
   if(location==='glacierRoad'){
    assert.ok(f.ultra&&!f.mega&&!f.doubleHit);
    assert.ok(f.kingdomDrops.includes(name==='범고래'?'whaleLeather':'whaleBaleen'));
   }
   if(location==='crystalCastle'){
    assert.equal(f.doubleHit,true);
    assert.notEqual(f.secondFish.name,name);
    assert.equal(f.secondFish.boss,true);
   }
  }
  assert.equal(BABA.hero().count,0);
  assert.deepEqual(calls,['status']);
  assert.equal(saved.size,0);
  assert.equal(JSON.stringify(real),before);
 }
});

test('a test boss repeats until cleared and cannot follow the user to a different point',async()=>{
 const {BABA,gameApi,refreshQuota,$}=load();
 assert.ok(await refreshQuota());
 const picker=$('testBoss'),point=$('location');
 const select=value=>{picker.value=value;picker.onchange()};
 const boss=picker.options.find(o=>o.value.startsWith('blackRoad/'));
 select(boss.value);
 const start=playId=>gameApi('start',{location:point.value,playId});
 const first=await start('one');
 assert.equal(first.catch.boss,true);
 const receipt=await gameApi('saveCatch',{playId:'one'});
 assert.equal(receipt.nextPlayId,undefined);
 assert.equal(BABA.hero().count,1);
 assert.equal((await start('two')).catch.name,first.catch.name);
 select('');
 assert.equal(BABA.testPlay.bossAt(point.value),null);
 assert.equal((await start('three')).catch.boss,false);
 select(boss.value);
 point.value='rocks';point.onchange();
 assert.equal(picker.value,'');
 assert.equal(BABA.testPlay.bossAt('blackRoad'),null);
 select('rocks/unknown');
 assert.equal(BABA.testPlay.bossAt('rocks'),null);
 select('poseidonSea/포세이돈');
 assert.equal(point.value,'poseidonSea');
 assert.equal(BABA.testPlay.bossAt('poseidonSea'),'포세이돈');
 assert.ok(!picker.options.some(o=>/^(darkSea|descendantsSea|lostSouls|homecoming)\//.test(o.value)));
});

test('trial equips every catalog item and rolled epic grade with every permitted forge stage',async()=>{
 // A fresh trial for each stage keeps the temporary inventory small.
 let checks=0;
 for(let stage=0;stage<=7;stage++){
  const {BABA,RPG,gameApi,refreshQuota,real,calls,saved}=load();
  const before=JSON.stringify(real);
  assert.ok(await refreshQuota());
  for(let slot=0;slot<4;slot++)await gameApi('rpg',{op:'clear',id:null,slot});
  const types=new Set(['rod','reel','jig','hat','shirt','pants','boots','acc']);
  const ids=Object.keys(RPG.goods).filter(id=>types.has(RPG.goods[id].type));
  assert.equal(ids.length,289);assert.ok(ids.includes('robinsonBelt'));assert.ok(ids.includes('oceanCompass'));
  for(const family of Object.keys(RPG.epicEquipment)){
   const rolls=[1-Number.EPSILON,.70,.50,.10].map(r=>RPG.rollEpic(family,()=>r));
   assert.deepEqual(rolls.map(id=>RPG.goods[id].grade),['S','A','B','C']);
   ids.push(...rolls);
  }
  for(const kind of Object.keys(RPG.canalItems))ids.push(RPG.rollCanalItem(kind,()=>.5));
  assert.equal(new Set(ids).size,325);
  for(const id of ids){
   const key=id==='nasrNecklace'&&stage===0?id:RPG.grantItemKey(id,stage);
   if(!key)continue;
   const type=RPG.goods[id].type;
   const packet={op:'testEquip',id,stage,expectedHero:'luffy'};
   if(type==='acc')packet.slot=0;
   await gameApi('rpg',packet);
   const c=BABA.hero();
   assert.equal(type==='acc'?c.slots[0]:c[type],key,id);
   assert.ok(c.bag[key]>0,key);
   assert.ok(RPG.tackleReady(c),key);
   assert.equal(c.coins,100_000_000);
   checks++;
  }
  assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
  assert.equal(JSON.stringify(real),before);
 }
 // 282 upgradeable pieces × 8 stages, plus 43 fixed items.
 assert.equal(checks,2299);
});

test('every wearable option is selectable in its own test gear category, including both starters',()=>{
 const {RPG,ctx}=load();
 const catalog=vm.runInContext(read('rpg/admin/test-gear.js')+'\n;adminGearCatalog(RPG)',ctx);
 const entries=Object.entries(catalog).flatMap(([type,rows])=>Array.from(rows,row=>{
  assert.ok(row.label);
  if(!['starterRod','starterReel'].includes(row.id))assert.equal(RPG.goods[row.id].type,type);
  return row.id;
 }));
 const available=new Set(entries);
 assert.equal(entries.length,available.size);
 assert.equal(available.size,328);assert.ok(available.has('nasrNecklace'));assert.ok(available.has('robinsonBelt'));assert.ok(available.has('oceanCompass'));
 const mirrors=catalog.acc.filter(row=>row.family==='queenMirror');
 assert.equal(mirrors.length,1);
 assert.equal(mirrors[0].id,'queenMirror_30_30');
 assert.match(mirrors[0].label,/여왕의 거울.*Lv\.115/);
 for(const kind of Object.keys(RPG.canalItems)){
  assert.equal(entries.filter(id=>RPG.goods[id]?.canalKind===kind).length,1,kind);
 }
 for(const id of ['santaShirt','santaPants','ignionHat','ignionShirt','ignionPants','ignionBoots',...RPG.soulGear])assert.ok(available.has(id),id);
 assert.ok(available.has('starterRod')&&available.has('starterReel'));
 for(const [id,g] of Object.entries(RPG.goods)){
  assert.equal(available.has(id),['rod','reel','jig','acc','hat','shirt','pants','boots'].includes(g.type),id);
 }
 for(const kind of Object.keys(RPG.epicEquipment)){
  for(const roll of [1-Number.EPSILON,.70,.50,.10])assert.ok(available.has(RPG.rollEpic(kind,()=>roll)));
 }
});

test('trial changes both halves of paired tackles together, restores starter gear and equips the snow and Ignion sets',async()=>{
 const {BABA,RPG,gameApi,refreshQuota,real,calls,saved,ctx}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 const equip=(id,stage=0)=>gameApi('rpg',{op:'testEquip',id,stage,expectedHero:'luffy'});
 for(const [id,stage,kind] of [['staffUpper',7,'staff'],['electricReel',4,'electric'],['electricRod',1,'electric'],['staffLower',0,'staff']]){
  await equip(id,stage);
  const c=BABA.hero();
  const [rod,reel]=RPG.tackleSets[kind];
  assert.equal(c.rod,RPG.grantItemKey(rod,stage));
  assert.equal(c.reel,RPG.grantItemKey(reel,stage));
  assert.ok(RPG.tackleReady(c));
 }
 await equip('rodS0',1);
 assert.equal(BABA.hero().rod,'forge1_rodS0');
 assert.ok(!RPG.isStaff(BABA.hero())&&!RPG.isElectric(BABA.hero()));
 await equip('starterRod');await equip('starterReel');
 assert.equal(BABA.hero().rod,null);assert.equal(BABA.hero().reel,null);
 assert.ok(RPG.tackleReady(BABA.hero()));
 await equip('snowSet');
 assert.equal(RPG.snowCount(BABA.hero()),4);
 for(const id of RPG.glacierRecipes)assert.ok(BABA.hero().bag[id]>0);
 const fairy=()=>ctx.document.body['data-fire-fairy'];
 assert.equal(fairy(),false);
 for(const id of Object.keys(RPG.ignionRecipe)){
  assert.equal(fairy(),false);
  await equip(id);
 }
 assert.equal(fairy(),true);
 await equip('snowHat');
 assert.equal(fairy(),false);
 await equip('ignionHat');
 assert.equal(fairy(),true);
 assert.ok(RPG.ignionSet(BABA.hero()));
 assert.equal(RPG.snowCount(BABA.hero()),0);
 await gameApi('rpg',{op:'create',id:'nami'});
 assert.equal(RPG.level(BABA.hero()),200);
 await gameApi('rpg',{op:'testEquip',id:'rodS21High',stage:7,expectedHero:'nami'});
 assert.equal(BABA.hero().rod,'forge7_rodS21High');
 assert.equal(BABA.hero().coins,100_000_000);
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});

test('invalid trial equipment requests roll back without any member, device or temporary inventory mutation',async()=>{
 const {BABA,gameApi,refreshQuota,real,calls,saved}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 const valid={op:'testEquip',id:'orcaTooth',slot:3,stage:7,expectedHero:'luffy'};
 await gameApi('rpg',valid);
 assert.equal(BABA.hero().slots[3],'forge7_orcaTooth');
 const snapshot=()=>[JSON.stringify(BABA.shopState()),BABA.testPlay.storage.getItem('baba.rpg.local.1')];
 const initial=snapshot();
 for(const bad of [
  {id:'absentGear'},{id:'machineHeart'},{id:'smithHammer'},{id:'robinsonMap'},{id:'robinsonCompass'},{id:'obsidian'},{id:'ignionScale'},{id:'whaleLeather'},{id:'rustReel'},{id:'forge7_orcaTooth'},{id:'lab_orcaTooth'},
  {stage:8},{stage:-1},{stage:1.5},{slot:-1},{slot:4},{expectedHero:'nami'},
  {slot:1},{id:'soulNecklace',stage:1},{id:'snowSet',stage:7}
 ]){
  await assert.rejects(gameApi('rpg',{...valid,...bad}),JSON.stringify(bad));
  assert.deepEqual(snapshot(),initial);
 }
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});

test('test equipment cannot reach live accounts or run mid-fight',async()=>{
 for(const marker of [null,'member']){
  const {BABA,gameApi,refreshQuota,real,calls,saved}=load({marker});
  assert.ok(await refreshQuota());
  if(marker)BABA.canSwitchPreset=()=>false;
  const before=JSON.stringify([real,BABA.shopState()]);
  await assert.rejects(gameApi('rpg',{op:'testEquip',id:'snowSet',stage:0,expectedHero:'luffy'}));
  assert.deepEqual(calls,['status']);
  assert.equal(JSON.stringify([real,BABA.shopState()]),before);
  if(marker)assert.equal(saved.size,0);
 }
});

test('the admin can start as any hero and the one-use selection never replaces the live hero',async()=>{
 const live=load({marker:null});
 assert.ok(await live.refreshQuota());
 assert.equal(live.$('testHeroRow').hidden,true);
 const picker=live.$('adminTestHero'),heroes=Object.keys(live.RPG.heroes);
 assert.deepEqual(picker.options.map(o=>o.value),heroes);
 assert.equal(picker.value,'luffy');
 live.$('gameAdmin').open=true;
 for(const id of heroes){
  picker.value=id;
  live.$('adminTestStart').onclick();
  const {babaAdminTest:marker,babaTestHero:initialHero}=live.history.state;
  const {BABA,RPG,$,refreshQuota,history,calls}=load({marker,initialHero});
  assert.equal($('testHeroRow').hidden,true);
  assert.ok(await refreshQuota());
  assert.equal(history.state,null);
  assert.equal($('testHeroRow').hidden,false);
  assert.equal($('testHero').value,id);
  assert.ok($('testFlag').textContent.includes(RPG.heroes[id][0]+' Lv.200'));
  assert.equal(BABA.hero().hero,id);
  assert.equal(RPG.level(BABA.hero()),200);
  assert.equal(RPG.forgeLevel(BABA.hero().rod),7);
  assert.deepEqual(calls,['status']);
 }
 assert.equal(live.BABA.hero().hero,'luffy');
 assert.equal(live.BABA.hero().xp,1);
 const bad=load({initialHero:'bad'});
 assert.ok(await bad.refreshQuota());
 assert.equal(bad.BABA.hero().hero,'luffy');
});

test('switching all trial heroes preserves the chosen boss, gear, both presets and the shared trip count',async()=>{
 const {BABA,RPG,gameApi,refreshQuota,$,calls,saved,real}=load();
 const before=JSON.stringify(real),heroes=Object.keys(RPG.heroes);
 assert.ok(await refreshQuota());
 const picker=$('testHero'),boss=$('testBoss');
 assert.deepEqual(picker.options.map(o=>o.value),heroes);
 const select=async id=>{
  picker.value=id;await picker.onchange();
  assert.equal(BABA.hero().hero,id);
  assert.equal(picker.value,id);
  assert.ok($('testFlag').textContent.includes(RPG.heroes[id][0]+' Lv.200'));
 };
 boss.value='glacierRoad/범고래';boss.onchange();
 for(const id of heroes){
  await select(id);
  const c=BABA.hero();
  assert.equal(RPG.level(c),200);assert.equal(RPG.spentGrowth(c),199);
  assert.equal(RPG.activeWing(c),'strike');
  assert.equal(c.coins,100_000_000);
  assert.equal(RPG.petLevel(c,RPG.readyPet(c)),200);
  assert.equal(c.labUpgrade,c.reel);
  for(const key of [c.rod,c.reel]){
   assert.equal(RPG.goods[key].grade,'S');
   assert.equal(RPG.forgeLevel(key),7);
  }
  assert.equal(RPG.activePreset(c),1);
  await gameApi('rpg',{op:'switchPreset',id,slot:2});
  assert.equal(RPG.activePreset(BABA.hero()),2);
  const trip=await gameApi('start',{location:$('location').value,playId:'try-'+id});
  assert.equal(trip.catch.hero,id);
  assert.equal(trip.catch.name,'범고래');
  assert.equal(trip.catch.boss,true);
 }
 assert.equal(BABA.shopState().used,heroes.length);
 assert.equal(BABA.hero().bag[BABA.hero().rod],heroes.length);
 for(const id of heroes){
  await select(id);
  assert.equal(RPG.activePreset(BABA.hero()),2);
  await gameApi('rpg',{op:'switchPreset',id,slot:1});
  assert.equal(RPG.activePreset(BABA.hero()),1);
 }
 await select('nami');
 await gameApi('rpg',{op:'testEquip',id:'snowSet',stage:0,expectedHero:'nami'});
 await select('robin');assert.equal(RPG.snowCount(BABA.hero()),0);
 await select('nami');assert.equal(RPG.snowCount(BABA.hero()),4);
 assert.equal(BABA.hero().bag[BABA.hero().rod],heroes.length);
 assert.equal(BABA.shopState().used,heroes.length);
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});

test('the trial locker offers all heroes immediately and syncs with the lobby on selection',async()=>{
 const {BABA,RPG,ctx,gameApi,refreshQuota,$}=load();
 assert.ok(await refreshQuota());
 BABA.api=gameApi;
 ctx.Image=class{constructor(){this.dataset={}}};
 ctx.BabaArt={image:src=>({src}),ready:()=>true};
 const node=()=>({children:[],classList:{toggle(){}},append(...items){this.children.push(...items)},
   replaceChildren(...items){this.children=items}});
 ctx.document.createElement=node;
 $('cabinHero').parentElement=node();
 $('cabinWings').classList=node().classList;
 const rows=$('rpgRows');
 Object.assign(rows,node(),{parentElement:node()});
 BABA.open('crew');
 const ids=Object.keys(RPG.heroes);
 assert.equal(rows.children.length,ids.length);
 assert.equal(rows.children[0].children.at(-1).disabled,true);
 for(const id of ['sanji','luffy','sanji']){
  await rows.children[ids.indexOf(id)].children.at(-1).onclick();
  assert.equal(BABA.hero().hero,id);
  assert.equal($('testHero').value,id);
  assert.equal(RPG.level(BABA.hero()),200);
 }
});

test('mid-fight, pending saves and bad picker values cannot switch the trial hero',async()=>{
 const {BABA,refreshQuota,$,pendingSaves,calls}=load();
 assert.ok(await refreshQuota());
 const state=JSON.stringify(BABA.shopState());
 const picker=$('testHero');
 async function blocked(id){
  picker.value=id;await picker.onchange();
  assert.equal(picker.value,'luffy');assert.equal(picker.disabled,false);
  assert.equal(JSON.stringify(BABA.shopState()),state);
 }
 BABA.canSwitchPreset=()=>false;await blocked('nami');
 BABA.canSwitchPreset=()=>true;pendingSaves.add('pending');await blocked('robin');
 pendingSaves.clear();await blocked('unknown');
 assert.deepEqual(calls,['status']);
});

test('temporary Michael and master checkpoints preserve quest gates, native rewards and one charged summon on retry',async()=>{
 const {BABA,RPG,gameApi,refreshQuota,real,calls,saved}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 const equip=id=>gameApi('rpg',{op:'testEquip',id,stage:0,expectedHero:'luffy'});
 const cmd=op=>gameApi('rpg',{op,id:'luffy',expectedHero:'luffy',requestId:crypto.randomUUID()});
 const boss='화산왕 이그니온';
 const home=(playId,selectedBoss)=>gameApi('start',{location:'homecoming',playId,selectedBoss});
 assert.ok(!RPG.isMaster(BABA.hero()));
 await assert.rejects(home('not-yet'),/묵주/);
 await equip('heavenTrial');await equip('soulSet');
 assert.equal(RPG.soulForm(BABA.hero()),'guardian');
 const sky=await gameApi('start',{location:'lostSouls',playId:'heaven'});
 assert.ok(sky.catch.ultra&&!sky.catch.boss);
 await equip('rosaryTrial');
 assert.equal(BABA.hero().soulQuest,'pending');
 await cmd('returnRosary');
 assert.equal(BABA.hero().soulQuest,'claimed');
 await assert.rejects(home('no-seal',boss),/증표/);
 await equip('masterTrial');
 assert.ok(RPG.isMaster(BABA.hero())&&RPG.hasPolarSeal(BABA.hero()));
 const {badges}=await gameApi('journal');
 assert.equal(badges.filter(id=>id!=='master').length,29);
 assert.ok(badges.includes('master')&&!badges.includes('homecoming'));
 await cmd('unequipSeal');
 await assert.rejects(home('not-worn',boss),/증표/);
 await cmd('equipSeal');
 const first=await home('star',boss),retry=await home('star',boss);
 assert.ok(first.catch.starSummon&&first.catch.boss);
 assert.equal(first.catch.name,boss);assert.equal(first.catch.homeSource,'volcanoIsland');
 assert.equal(first.remaining,sky.remaining-1);assert.equal(retry.remaining,first.remaining);
 assert.equal(JSON.stringify(retry.catch),JSON.stringify(first.catch));
 await assert.rejects(home('another',boss),/이미/);
 const obsidian=BABA.hero().bag.obsidian;
 await gameApi('saveCatch',{playId:'star'});
 await gameApi('saveCatch',{playId:'star'});
 assert.equal(BABA.hero().bag.obsidian,obsidian+3);
 assert.equal(BABA.hero().count,1);
 assert.ok(!BABA.hero().seen['homecoming/'+boss]);
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});

test('only the selected Bungman point waives a trip, and its waiver ends at minute ten',async()=>{
 const {ctx,RPG,gameApi,refreshQuota}=load();
 const start=Date.parse('2026-12-01T09:00:00+09:00');
 const hit=Array.from({length:365},(_,day)=>start+day*86400000)
  .find(time=>RPG.bungmanLocation(time)==='fishing');
 assert.ok(hit);
 ctx.Date.now=()=>hit+599999;
 assert.ok(await refreshQuota());
 const cast=location=>gameApi('start',{location,playId:crypto.randomUUID()});
 assert.equal((await cast('fishing')).remaining,20);
 assert.equal((await cast('deep')).remaining,19);
 ctx.Date.now=()=>hit+600000;
 assert.equal((await cast('fishing')).remaining,18);
});

test('Kuwa slingshot and dock have separate costs, replay-safe exchange and zero-ticket casting',async()=>{
 const {gameApi,BABA,ctx,refreshQuota,calls}=load();
 assert.ok(await refreshQuota());
 const flight=vm.runInContext('KuwaFlight',ctx),storage=BABA.testPlay.storage,key='baba.rpg.local.1';
 const state=JSON.parse(storage.getItem(key));
 state.used=19;const c=state.crew[state.active];c.bag.kuwaFruit=0;c.bag.kuwaJig=0;
 storage.setItem(key,JSON.stringify(state));
 const hero=c.hero,request=(op,id,args={})=>gameApi('rpg',{op,requestId:id,expectedHero:hero,...args});
 const cast=id=>gameApi('start',{location:'kuwaIsland',playId:id});
 await assert.rejects(cast('empty'),/쿠와 지그/);
 const start=await request('kuwaStart','run');
 assert.equal(start.remaining,0);
 assert.equal((await request('kuwaStart','run')).crafted,start.crafted);
 const shots=[];
 for(let t=400;t<30000;t+=515){
  const status=flight.evaluate(start.crafted,shots);
  if(status.success)break;
  const bird=flight.frame(start.crafted,t,status).find(b=>b.fruit&&b.x>.15&&b.x<.85);
  if(bird)shots.push({x:bird.x,y:bird.y,t});
 }
 assert.equal(shots.length,5);
 const started=JSON.parse(storage.getItem(key));
 started.crew[hero].kuwaRun.at-=shots.at(-1).t+100;
 storage.setItem(key,JSON.stringify(started));
 const finish=()=>request('kuwaFinish','reward',{runId:'run',shots});
 assert.equal((await finish()).crafted,'kuwaFruit');
 await finish();
 await assert.rejects(request('kuwaFinish','again',{runId:'run',shots}),/종료/);
 assert.equal(BABA.hero().bag.kuwaFruit,5);
 const exchange=()=>request('kuwaExchange','exchange',{id:'kuwaJig',slot:1});
 await exchange();await exchange();
 assert.equal(BABA.hero().bag.kuwaFruit,0);assert.equal(BABA.hero().bag.kuwaJig,2);
 const first=await cast('k1');assert.equal(first.remaining,0);
 assert.equal(first.stamina,start.stamina);assert.equal(first.catch.boss,false);
 assert.equal((await cast('k1')).catch.name,first.catch.name);
 assert.equal(BABA.hero().bag.kuwaJig,1);
 await cast('k2');assert.equal(BABA.hero().bag.kuwaJig,0);
 await assert.rejects(cast('k3'),/쿠와 지그/);
 await assert.rejects(request('kuwaStart','another'),/출조권/);
 assert.deepEqual(calls,['status']);
});

test('Ocean trial starts once in the admin sandbox and only submits its own catches locally',async()=>{
 const {BABA,gameApi,refreshQuota,real,calls,saved,ctx}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 const T=vm.runInContext('OceanTrial',ctx);
 assert.equal(BABA.testPlay.bossAt('oceanLight'),null);
 const playId=crypto.randomUUID(),packet={playId,location:'oceanLight',darkRules:T.rules};
 const data=await gameApi('start',packet);
 assert.equal(data.remaining,19);
 assert.equal(data.oceanBest,0);
 assert.equal((await gameApi('start',packet)).remaining,19);
 await assert.rejects(gameApi('saveCatch',{playId}),/기록/);
 const g=T.create(data.catch.dark),trace=[];
 while(g.t<T.ticks){
  let bits=['warning','rush'].includes(T.stage(g))?2:1;
  if(!g.wait&&g.charge>=g.config.cooldown)bits|=4;
  if(bits!==g.mode)trace.push([g.t,bits]);
  T.step(g,bits);
 }
 const finish=()=>gameApi('oceanFinish',{playId,trace,abandoned:false,endTick:g.t});
 const result=await finish();
 assert.equal(result.count,g.caught.length);assert.ok(result.completed);
 assert.equal(result.totalWeight,T.weight(g.caught));
 const xp=BABA.hero().xp;
 assert.equal((await finish()).oceanBest,result.totalWeight);
 assert.equal(BABA.hero().xp,xp);
 const board=await gameApi('oceanRank');
 assert.equal(board.rank,1);assert.equal(board.best,result.totalWeight);
 assert.equal(board.rows[0].count,g.caught.length);
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});

test('Seri workshop, wardrobe, reusable quota and landing use the shared trial bag with no live writes',async()=>{
 const {BABA,RPG,gameApi,refreshQuota,$,calls,saved}=load();
 assert.ok(await refreshQuota());
 const cmd=(op,id,slot)=>gameApi('rpg',{op,id,slot,expectedHero:'luffy',requestId:crypto.randomUUID()});
 const status=()=>gameApi('status');
 assert.equal((await status()).remaining,20);
 for(const id of ['witchHat','witchCloak','seriOrb']){
  const job={op:'witchCraft',id,requestId:crypto.randomUUID(),expectedHero:'luffy'};
  assert.equal((await gameApi('rpg',job)).crafted,id);
  assert.equal((await gameApi('rpg',job)).crafted,id);
  assert.equal(BABA.hero().bag[id],1);
 }
 assert.equal(BABA.hero().bag.soulEssence,0);assert.equal(BABA.hero().bag.witchFragment,0);
 await cmd('equip','witchHat');await cmd('equip','witchCloak');
 assert.equal(RPG.witchSet(BABA.hero()),true);
 await cmd('equip','seriOrb',0);
 assert.match($('quotaHud').textContent,/25\/25/);
 const playId=crypto.randomUUID();
 const packet=await gameApi('start',{location:'witchIsland',playId});
 assert.equal(packet.remaining,24);
 assert.ok(packet.catch.boss&&packet.catch.witchSource);
 assert.equal(BABA.hero().bag.soulEssence,0);
 await gameApi('saveCatch',{playId});
 assert.equal(BABA.hero().bag.soulEssence,packet.catch.witchEssence);
 assert.equal(BABA.hero().bag.witchFragment,packet.catch.witchFragment);
 assert.equal(BABA.hero().seen['witchIsland/'+packet.catch.name],true);
 await cmd('clear',null,0);
 assert.ok(!BABA.hero().slots.includes('seriOrb'));
 assert.equal((await status()).remaining,24);
 await cmd('equip','seriOrb',0);
 assert.equal((await status()).remaining,24);
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
});

test('doctor workshop replays a lost last-heart receipt without rolling twice or touching the live account',async()=>{
 const {BABA,RPG,refreshQuota,gameApi,$,ctx,window,real,calls,saved}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 function checkStock(craftsLeft){
  const c=BABA.hero();
  for(const [id,n] of Object.entries(RPG.mobidonRecipe))assert.equal(c.bag[id],n*craftsLeft,id);
  assert.equal(c.coins,100_000_000);
  const made=Object.entries(c.bag).filter(([id])=>id.startsWith('mobidonReel_'));
  assert.equal(made.reduce((total,[,n])=>total+n,0),3-craftsLeft);
 }
 checkStock(3);
 const packet={op:'scientistCraft',id:'mobidonReel',expectedHero:'luffy',requestId:crypto.randomUUID()};
 await assert.rejects(gameApi('rpg',{...packet,expectedHero:'nami'}),/캐릭터/);
 await assert.rejects(gameApi('rpg',{...packet,requestId:null}),/캐릭터/);
 await assert.rejects(gameApi('rpg',{...packet,id:'crystalReel'}),/제작/);
 checkStock(3);

 // Mount the real workshop and drive its controls. Only the dialog platform,
 // confirmation and celebration are stubbed; all inventory changes use gameApi.
 const noop=()=>{},create=ctx.document.createElement;
 ctx.document.createElement=()=>Object.assign(create(),{
  classList:{toggle:noop},setAttribute:noop,showModal(){this.open=true},close(){this.open=false}
 });
 let doctor,link,dialog;
 $('islandStage').append=button=>{doctor=button};
 $('start').before=button=>{link=button};
 ctx.document.body.append=node=>{dialog=node};
 $('scienceMaterials').append=noop;
 $('scienceClose').focus=$('scienceAccept').focus=$('scienceNote').scrollIntoView=noop;
 const confirms=[],results=[],requests=[];
 window.BabaDialog={confirm:async(title,details)=>{confirms.push({title,details});return true}};
 BABA.notifyCrafted=id=>results.push(id);
 BABA.api=async(action,job)=>{
  const result=await gameApi(action,job);
  requests.push({...job,crafted:result.crafted});
  if(requests.length===3)throw Object.assign(Error('Lost response'),{code:'NETWORK'});
  return result;
 };
 const lab=vm.runInContext('ScienceLab.setup({BABA,RPG})',ctx);
 assert.ok(doctor.hidden&&link.hidden);
 $('location').value='scientistIsland';
 lab.sync();
 assert.ok(!doctor.hidden&&!link.hidden);
 const intro=lab.introduce('member');
 assert.ok(dialog.open&&!$('scienceStory').hidden);
 $('scienceAccept').onclick();
 assert.equal(await intro,true);
 assert.equal(lab.introduce('member'),true);
 assert.equal(dialog.open,false);
 doctor.onclick();
 assert.ok(dialog.open&&!$('scienceWorkshop').hidden);
 assert.equal($('scienceReel').textContent,'모비돈의 심장 릴');
 assert.ok($('scienceEffect').textContent.includes(RPG.mobidonEffect));
 const make=$('scienceMake');
 for(let left=2;left>=0;left--){
  assert.equal(make.disabled,false);
  await make.onclick();
  checkStock(left);
 }
 assert.equal(results.length,2);
 assert.equal(make.disabled,false);
 assert.equal(make.textContent,'제작 결과 다시 확인');
 $('scienceClose').onclick();
 link.onclick();
 await make.onclick();
 assert.equal(requests.length,4);
 assert.deepEqual(requests[3],requests[2]);
 assert.equal(new Set(requests.map(r=>r.requestId)).size,3);
 assert.equal(confirms.length,3);
 assert.ok(confirms.every(row=>row.details.includes('200,000코인')));
 assert.deepEqual(results,requests.slice(0,3).map(r=>r.crafted));
 assert.ok(results.every(id=>RPG.goods[id].art==='mobidonReel'));
 assert.match($('scienceNote').textContent,/제작 완료/);
 assert.equal(make.disabled,true);
 assert.match($('scienceShort').textContent,/기계 심장 1개/);
 checkStock(0);
 await assert.rejects(gameApi('rpg',{...packet,requestId:crypto.randomUUID()}),/기계 심장/);
 checkStock(0);
 assert.deepEqual(calls,['status']);assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});

test('the canal trial credits each landing and each random belt only once, without changing a live account',async()=>{
 const {gameApi,BABA,RPG,refreshQuota,$,calls,saved,real}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 const bag=()=>BABA.hero().bag,location='knightCanal',playId=crypto.randomUUID();
 const needed=RPG.canalRecipe.serpentLeather;
 assert.equal(bag().serpentLeather,needed*3);
 $('testBoss').value=location+'/거대 바다뱀';
 $('testBoss').onchange();
 const trip=await gameApi('start',{location,playId});
 assert.ok(trip.catch.boss&&trip.catch.ultra);
 assert.ok(!BABA.shopState().canalUnlocked);
 assert.equal(bag().serpentLeather,needed*3);
 for(let retry=0;retry<2;retry++){
  await gameApi('saveCatch',{playId});
  assert.equal(BABA.shopState().canalUnlocked,true);
  assert.equal(bag().serpentLeather,needed*3+1);
 }
 const make=()=>({op:'canalCraft',id:'serpentBelt',requestId:crypto.randomUUID(),expectedHero:BABA.hero().hero});
 for(let i=1;i<=3;i++){
  const job=make(),{crafted}=await gameApi('rpg',job);
  assert.equal(RPG.goods[crafted].canalKind,'serpentBelt');
  assert.equal((await gameApi('rpg',job)).crafted,crafted);
  assert.equal(bag().serpentLeather,needed*(3-i)+1);
 }
 await assert.rejects(gameApi('rpg',make()),/가죽조각/);
 assert.equal(Object.entries(bag()).filter(([id])=>id.startsWith('serpentBelt_')).reduce((n,[,count])=>n+count,0),3);
 assert.deepEqual(calls,['status']);
 assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});

test('the trial smith unlocks on landing, stays available to another hero and replays the last craft only once',async()=>{
 const {gameApi,BABA,RPG,refreshQuota,$,calls,saved,real,ctx}=load();
 const before=JSON.stringify(real);
 assert.ok(await refreshQuota());
 const hasFairy=()=>ctx.document.body['data-fire-fairy'];
 assert.equal(hasFairy(),false);
 const cost=RPG.obsidianRecipe.obsidian,hero=BABA.hero().hero;
 const bag=()=>BABA.hero().bag;
 const make=()=>({op:'volcanoCraft',id:'obsidianRod',requestId:crypto.randomUUID(),expectedHero:hero});
 const scales=bag().ignionScale||0;
 assert.equal(bag().obsidian,3*cost);
 assert.equal(RPG.hasSmithHammer(BABA.hero()),false);
 assert.equal(RPG.smithHammerMisses(BABA.shopState()),RPG.volcanoRules.hammerPity-1);
 await assert.rejects(gameApi('rpg',make()),/망치/);

 const location='volcanoIsland',boss='화산왕 이그니온',playId=crypto.randomUUID();
 $('testBoss').value=location+'/'+boss;
 $('testBoss').onchange();
 const trip=await gameApi('start',{location,playId});
 assert.equal(trip.catch.name,boss);
 assert.ok(trip.catch.kingdomDrops.includes('smithHammer'));
 assert.equal(hasFairy(),false);
 assert.equal(RPG.hasSmithHammer(BABA.hero()),false);
 await assert.rejects(gameApi('rpg',make()),/망치/);
 assert.equal(bag().obsidian,3*cost);

 const win=await gameApi('saveCatch',{playId});
 assert.equal(win.kingdomDrops.filter(id=>id==='smithHammer').length,1);
 assert.equal(win.kingdomDrops.filter(id=>id==='ignionScale').length,1);
 await gameApi('saveCatch',{playId});
 assert.equal(BABA.hero().count,1);
 assert.equal(bag().ignionScale,scales+1);
 assert.equal(BABA.shopState().fireFairyRescued,true);
 assert.equal(hasFairy(),false);
 for(const id of Object.keys(RPG.ignionRecipe)){
  assert.equal(hasFairy(),false);
  await gameApi('rpg',{op:'testEquip',id,stage:0,expectedHero:hero});
 }
 assert.equal(hasFairy(),true);
 for(const slot of [2,1]){
  await gameApi('rpg',{op:'switchPreset',id:hero,slot});
  assert.equal(hasFairy(),slot===1);
  assert.equal(BABA.shopState().fireFairyRescued,true);
 }
 assert.equal(bag().smithHammer,1);
 assert.equal(bag().obsidian,3*cost+3);
 assert.equal(RPG.smithHammerMisses(BABA.shopState()),0);
 await assert.rejects(gameApi('rpg',{...make(),requestId:null}),/캐릭터/);
 await assert.rejects(gameApi('rpg',{...make(),expectedHero:'nami'}),/캐릭터/);
 for(let remaining=2;remaining>=0;remaining--){
  const job=make();
  const {crafted}=await gameApi('rpg',job);
  assert.equal(RPG.goods[crafted].art,'obsidianRod');
  assert.equal((await gameApi('rpg',job)).crafted,crafted);
  assert.equal(bag().obsidian,remaining*cost+3);
  assert.equal(bag().smithHammer,1);
  assert.equal(BABA.hero().coins,100_000_000);
 }
 const made=Object.entries(bag()).filter(([id])=>id.startsWith('obsidianRod_'));
 assert.equal(made.reduce((sum,[,n])=>sum+n,0),3);
 await assert.rejects(gameApi('rpg',make()),/흑요석/);
 await gameApi('rpg',{op:'create',id:'nami'});
 assert.equal(BABA.hero().hero,'nami');
 assert.equal(RPG.hasSmithHammer(BABA.hero()),true);
 assert.equal(bag().obsidian,3);
 assert.equal(hasFairy(),false);
 assert.equal(BABA.shopState().fireFairyRescued,true);
 assert.deepEqual(calls,['status']);
 assert.equal(saved.size,0);
 assert.equal(JSON.stringify(real),before);
});
