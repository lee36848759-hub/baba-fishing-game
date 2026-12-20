const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function section(first, last) {
  const start = html.indexOf(first), end = html.indexOf(last, start);
  assert.ok(start >= 0 && end > start, first);
  return html.slice(start, end);
}
const functions = [
  section('let boardReturnTop=', "$('boardTop').onclick="),
  section('function showMenu(', 'function recordValue('),
  section('async function start(){', 'function bite(){'),
].join('\n');

function lobby() {
  const base=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../rpg/model.js'),'utf8')+'\nRPG');
  const nodes = new Map(), calls = [], hero = { hero: 'nami', xp:0 }, noop = () => {};
  function $(id) {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, {
        classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
        hidden: false, textContent: '', addEventListener(event, fn) { this[event] = fn; }, focus() {},
      });
    }
    return nodes.get(id);
  }
  $('modalTitle').textContent = '바바 대물낚시';
  $('location').value = 'fishing'; $('blockedMain').hidden = true;
  const ctx = vm.createContext({
    $, phase: 'menu', boardScroller: { scrollTop: 91 }, document: { body: { dataset: {} }, hidden: false },
    BABA: { shopState: () => ({}), hero: () => hero }, RPG: { pointLevelLock:base.pointLevelLock, crystalGateLock: () => '', level: () => 1, tackleReady: () => true, breadStock: () => 0, bungmanLocation: () => null },
    needsLogin: false, currentLocation: 'fishing', locationNames: { fishing: '앞바다', rocks: '갯바위' }, saving: false,
    FightRig: { prepareGear: noop }, gearArt: noop, anglerSprites: noop, victorySprite: noop, updateSpot: noop,
    syncHarborMusic: noop, updateRecords: noop, refreshTreasureNews: noop, renderSave: noop, displayQuota: noop,
    getCatchImage: noop, notice: noop, tone: noop, quotaRemaining: 1, quotaBusy: false, quotaRevision: 0,
    fishingPaused: false, pendingCast: null, pendingSaves: new Set(), vibrationFocused: true,
    crypto: { randomUUID: (() => { let id = 0; return () => String(++id); })() },
    refreshQuota: async () => true,
    gameApi: async (_, data) => { calls.push(data.playId); return { playId: data.playId, catch: { name: '우럭' } }; },
  });
  vm.runInContext(functions, ctx);
  return { $, ctx, calls, hero };
}

test('trip info folds independently of location and start, and remembers the last choice', () => {
  const area = section('<select id="location"', '<button id="start">');
  const fold = area.slice(area.indexOf('</select>') + '</select>'.length).trim();
  assert.match(fold, /^<details id="tripDetails"[^>]*>\s*<summary>출조 정보 · 적용 효과/);
  assert.ok(fold.endsWith('</details>'));
  for (const id of ['spotBoss', 'babaQuota', 'menuWear', 'repairHint', 'mealNextTrip', 'breadNextTrip']) {
    assert.ok(fold.includes('id="' + id + '"'), id);
  }
  const setup = section('function readStored(', 'const fromProgram=') +
    section('const tripDetails=', '// Keep a way back');
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  function load(localStorage = storage) {
    const panel = { addEventListener(name, fn) { this[name] = fn; }, querySelector() { return this; } };
    vm.runInNewContext(setup, { window: {localStorage}, $: id => id === 'tripDetails' && panel });
    return panel;
  }
  const first = load();
  assert.equal(first.open, false);
  first.open = true; first.toggle();
  const next = load();
  assert.equal(next.open, true);
  next.open = false; next.toggle();
  assert.equal(load().open, false);
  const privateTab = load(null);
  privateTab.open = true; privateTab.toggle();
  assert.equal(privateTab.open, true);
});

test('ready lobby exit costs no trip and restores the chosen spot, scroll, and original lobby', async () => {
  const { $, ctx, calls } = lobby();
  await ctx.start();
  assert.equal(ctx.phase, 'ready');
  $('readyMain').click();
  assert.equal(ctx.phase, 'menu'); assert.equal(ctx.boardScroller.scrollTop, 91);
  assert.equal($('location').value, 'fishing'); assert.equal($('modalTitle').textContent, '바바 대물낚시');
  assert.equal($('start').textContent, '낚시 시작'); assert.equal(calls.length, 0);
});

test('quota, level and equipment blocks offer a return without sending a cast', async () => {
  const { $, ctx, calls } = lobby();
  for (const block of ['level', 'quota', 'gear']) {
    $('location').value = block === 'level' ? 'scylla' : 'fishing';
    ctx.quotaRemaining = block === 'quota' ? 0 : 1;
    await ctx.start();
    if (block === 'level') {
      assert.equal(ctx.phase,'ready');
      assert.equal($('cast').textContent,'📖 항해일지');
      let read=0;$('openLogbook').click=()=>read++;
      await ctx.cast();assert.equal(read,1);assert.equal(calls.length,0);
      $('readyMain').click();assert.equal(ctx.phase,'menu');continue;
    }
    if (block === 'gear') {
      ctx.RPG.tackleReady = () => false; ctx.RPG.tackleMessage = '장비를 확인해 주세요.';
      await ctx.cast();
    }
    assert.equal($('blockedMain').hidden, false, block);
    $('blockedMain').click();
    assert.equal(ctx.phase, 'menu'); assert.equal($('blockedMain').hidden, true);
  }
  assert.equal(calls.length, 0);
  ctx.quotaRemaining = 0; ctx.RPG.bungmanLocation = () => 'fishing';
  await ctx.start(); assert.equal(ctx.phase, 'ready', '벙맨 keeps its free outing');
});

test('an unresolved cast cannot navigate away mid-request and reuses its play ID after a lost response', async () => {
  const { $, ctx } = lobby();
  const ids = [];
  let rejectFirst;
  ctx.gameApi = (_, data) => {
    ids.push(data.playId);
    return ids.length === 1 ? new Promise((_, reject) => { rejectFirst = reject; }) :
      Promise.resolve({playId: data.playId, catch: {name: '우럭'}});
  };
  await ctx.start();
  const unresolved = ctx.cast();
  $('readyMain').click(); assert.equal(ctx.phase, 'ready'); assert.equal($('readyMain').disabled, true);
  rejectFirst(Object.assign(Error('연결 끊김'), {code:'NETWORK'})); await unresolved;
  assert.equal($('readyMain').disabled, false);
  $('readyMain').click(); assert.equal(ctx.phase, 'menu');
  ctx.quotaRemaining = 0;
  await ctx.start(); assert.equal(ctx.phase, 'ready');
  await ctx.cast(); assert.equal(ctx.phase, 'waiting');
  assert.deepEqual(ids, ['1','1']);
  $('readyMain').click(); assert.equal(ctx.phase, 'waiting');
});

test('blocked stamina can return to the game lobby while a later quota refresh is outstanding', async () => {
  const { $, ctx } = lobby();
  ctx.gameApi = async () => { throw Object.assign(Error('스태미나 소진'), {code:'STAMINA_EMPTY'}); };
  await ctx.start(); await ctx.cast();
  assert.equal(ctx.phase, 'menu'); assert.equal($('modalTitle').textContent, '스태미나 소진');
  assert.equal($('blockedMain').hidden, false); assert.equal(ctx.pendingCast, null);
  ctx.quotaRemaining = null;
  let finishCheck;
  ctx.refreshQuota = () => new Promise(resolve => { finishCheck = resolve; });
  const pending = ctx.start();
  $('blockedMain').click(); ctx.quotaRemaining = 5; finishCheck(true);
  await pending;
  assert.equal(ctx.phase, 'menu'); assert.equal($('modalTitle').textContent, '바바 대물낚시');
});

test('point numbers and star ratings follow the selector order without changing saved keys',()=>{
 const options=[...section('<select id="location"', '</select>').matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]
  .map(([,value,textContent])=>({value,textContent}));
 const keys=options.map(o=>o.value);
 const names=vm.runInNewContext(section('const locationNames=', 'const officialRecordsKey=')+';locationNames',{$:()=>({options})});
 assert.deepEqual(options.map(o=>o.value),keys);
 for(const [i,o] of options.entries()){
  assert.ok(o.textContent.startsWith(String(i+1).padStart(2,'0')+'. '));
  assert.equal(o.textContent.split('★')[0].trim(),names[o.value]);
 }
 for(const [i,key,stars,level] of [[11,'blackRoad',7,85],[12,'blackSea',7,90],[13,'descendantsSea',5,95]]){
  assert.equal(options[i].value,key);
  assert.equal(options[i].textContent.split('★').length-1,stars);
  assert.ok(options[i].textContent.includes('Lv.'+level));
 }
});

test('Black Road always admits visitors but only allows fishing at Lv85 after the Dream Island boss',async()=>{
  const { $, ctx, calls, hero } = lobby();
  const RPG = vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../rpg/model.js'),'utf8')+'\nRPG');
  const state = {active:hero.hero,crew:{[hero.hero]:hero}};
  ctx.BABA.blackRoadLock=()=>RPG.blackRoadLock(state);
  $('location').value='blackRoad';
  ctx.locationNames.blackRoad='흑해로 가는 길';
  hero.xp=RPG.xpForLevel(100);
  await ctx.start();
  assert.equal(ctx.phase,'ready');
  assert.equal($('cast').textContent,'📖 항해일지');
  $('readyMain').click();
  state.blackRoadUnlocked=true;
  hero.xp=RPG.xpForLevel(84);
  await ctx.start();
  assert.equal(ctx.phase,'ready');
  assert.equal($('cast').textContent,'📖 항해일지');
  $('readyMain').click();
  hero.xp=RPG.xpForLevel(85);
  await ctx.start();
  assert.equal(ctx.phase,'ready');
  assert.equal($('cast').textContent,'채비 투하');
  assert.equal(calls.length,0);
});

test('all 23 scenery previews skip timed dialogs, tickets, NPC challenges and play locks',async()=>{
 const {ctx,$,calls,hero}=lobby();
 ctx.PoseidonSea={prepare:async()=>{}};
 ctx.DarkSea={prepareScene:async()=>{}};
 ctx.BABA.blackRoadLock=()=> '몽환섬지기';
 let reads=0;$('openLogbook').click=()=>reads++;
 const points=[...section('<select id="location"','</select>').matchAll(/<option value="([^"]+)">[^<]*Lv\.(\d+)/g)];
 assert.equal(points.length,23);
 const RPG=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../rpg/model.js'),'utf8')+'\nRPG');
 for(const [,spot,level] of points){
  $('location').value=spot;
  hero.xp=RPG.xpForLevel(Number(level));
  assert.equal(RPG.pointLevelLock(hero,spot),'',spot);
  ctx.quotaRemaining=0;
  await ctx.enterPoint(true);assert.equal(ctx.phase,'ready',spot);
  assert.equal($('cast').textContent,'📖 항해일지');
  await ctx.cast();$('readyMain').click();
  if(level==='1')continue;
  hero.xp=RPG.xpForLevel(Number(level)-1);
  assert.ok(RPG.pointLevelLock(hero,spot).includes('Lv.'+level));
  await ctx.start();assert.equal(ctx.phase,'ready',spot);
  assert.equal($('cast').textContent,'📖 항해일지');
  await ctx.cast();$('readyMain').click();
 }
 assert.equal(reads,45);assert.deepEqual(calls,[]);
});

test('the house can be visited before paying and the orb opens one ready scene',async()=>{
 const {ctx,$,hero,calls}=lobby();
 let visits=0;
 const RPG=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../rpg/model.js'),'utf8')+'\nRPG');
 $('location').value='witchIsland';hero.xp=RPG.xpForLevel(150);
 ctx.WitchHouse={setup:({onFish})=>({open(){visits++},onFish})};
 vm.runInContext(section('BABA.witchHouse=WitchHouse.setup','BABA.syncGlacierTailor=GlacierTailor.setup'),ctx);
 ctx.quotaRemaining=0;
 await ctx.start();assert.equal(visits,1);assert.equal(ctx.phase,'menu');
 ctx.quotaRemaining=1;
 await ctx.BABA.witchHouse.onFish();
 assert.equal(visits,1);assert.equal(ctx.phase,'ready');assert.deepEqual(calls,[]);
 $('seriHouseBtn').onclick();assert.equal(visits,2);
 await ctx.BABA.witchHouse.onFish();assert.deepEqual(calls,[]);
 await ctx.cast();assert.equal(calls.length,1);
});
