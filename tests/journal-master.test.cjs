'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const test = require('node:test');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => readFileSync(path.join(root, file), 'utf8');
const page = read('index.html');
const model = read('rpg/model.js');
const species = read('rpg/fish.js');
const waters = vm.runInNewContext(species + '\n;waters');
const episodes = '20261212153308_black_sea_episodes.sql';

function section(start, end) {
  const from = page.indexOf(start), to = page.indexOf(end, from);
  assert.ok(from >= 0 && to > from, start);
  return page.slice(from, to);
}

test('each selectable point has a distinct journal badge, including Scylla and Poseidon', () => {
  const keys = [...section('<select id="location"','</select>').matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
  const badges = vm.runInNewContext(section('const badges=', 'const journalLocations=') + 'badges');
  assert.equal(badges.scylla, '🌀');
  assert.equal(badges.poseidonSea, '🔱');
  assert.deepEqual(Object.keys(badges).sort(), [...keys].sort());
  assert.equal(new Set(keys.map(k=>badges[k])).size, keys.length);
});

test('the game journal requires exactly the species found in each of the fourteen point pools', () => {
  const catalog = vm.runInNewContext(species + '\n' + section('const catalog=', 'const villageFishIndex=') + '\n;catalog');
  assert.equal(Object.keys(catalog).length, 14);
  for (const [location, names] of Object.entries(waters)) {
    assert.deepEqual([...catalog[location]].sort(), [...new Set(names)].sort(), location);
  }
});

test('both Black Sea catalogs match their server lists, with every returning boss and no repeated species', () => {
  const migration = read('supabase/migrations/' + episodes);
  for (const [loc, size] of [['blackRoad', 52], ['blackSea', 46]]) {
    const list = migration.split("SELECT '" + loc + "'::text, unnest(ARRAY[")[1]?.split(']::text[]')[0];
    assert.ok(list, loc);
    const names = Array.from(list.matchAll(/'([^']+)'/g), match => match[1]);
    assert.equal(new Set(names).size, size);
    assert.deepEqual(names.sort(), [...waters[loc]].sort());
  }
  const returning = Object.entries(waters).filter(([key]) => !['blackRoad','blackSea','descendantsSea'].includes(key));
  const bosses = returning.flatMap(([key, names]) => names.slice(0, key === 'scylla' ? 2 : 1));
  assert.deepEqual([...waters.blackRoad.slice(0, -40)].sort(), bosses.sort());
  assert.equal(waters.blackSea[0], '검은 해마');
  const previous = new Set(returning.flatMap(([, names]) => names));
  assert.ok(waters.blackRoad.every(name => previous.has(name)));
  assert.ok(waters.blackSea.every(name => !previous.has(name)));
});

test('all 100 island species have distinct profiles and exactly match their server and sprite order', () => {
  const {profiles,descendantsSpecies} = vm.runInNewContext(species + '\n;({profiles,descendantsSpecies})');
  const migration = read('supabase/migrations/20261213012000_descendants_island.sql');
  const list = migration.split("SELECT 'descendantsSea'::text, unnest(ARRAY[")[1]?.split(']::text[]')[0];
  assert.ok(list);
  const names = Array.from(list.matchAll(/'([^']+)'/g), match => match[1]);
  const old = new Set(Object.entries(waters).filter(([loc]) => loc !== 'descendantsSea').flatMap(([,pool]) => pool));
  assert.equal(new Set(names).size, 100);
  assert.equal(names.length, 100);
  assert.deepEqual(names, [...waters.descendantsSea]);
  assert.deepEqual(names, Array.from(descendantsSpecies, ([name]) => name));
  for (const name of names) {
    assert.ok(!old.has(name), name);
    const [lo,hi,light,heavy] = profiles[name];
    assert.ok(0 < lo && lo < hi && 0 < light && light < heavy, name);
    assert.ok(Number.isFinite(Math.log(heavy/light)/Math.log(hi/lo)), name);
  }
});

test('island landing art and journal use all 100 numbered sprites without a boss offset', async () => {
  const seen = new Set();
  let canvas;
  try { canvas = require('@napi-rs/canvas'); }
  catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  const display = vm.runInNewContext(species + '\nconst speciesData={},catchArtSources={};\n' +
    section('// All island entries', 'const catchImageCache=') + '\n;({speciesData,catchArtSources})');
  const poses = vm.runInNewContext(read('rpg/landing-fish.js') + '\n;landingFishArt');
  for(const [i,name] of waters.descendantsSea.entries()){
    const record=display.speciesData[name];
    const [file,version] = display.catchArtSources[name].split('?');
    assert.equal(file, 'rpg/island/fish/'+String(i+1).padStart(3,'0')+'.webp');
    assert.match(version, /^v=[a-z0-9.-]+$/i, name);
    assert.ok(poses[file], name);
    const sprite=readFileSync(path.join(root, file));
    const sha=createHash('sha256').update(sprite).digest('hex');
    assert.ok(!seen.has(sha), 'Duplicate island sprite for '+name);
    seen.add(sha);
    if(canvas){
      const image=await canvas.loadImage(sprite);
      const ctx=canvas.createCanvas(image.width,image.height).getContext('2d');
      ctx.drawImage(image,0,0);
      const [u,v]=poses[file];
      const x=Math.floor(u*image.width),y=Math.floor(v*image.height);
      assert.ok(ctx.getImageData(x,y,1,1).data[3]>=160, name+' landing line misses sprite');
      assert.equal(ctx.getImageData(0,0,1,1).data[3],0,name+' needs transparency');
    }
    assert.equal(sprite.toString('ascii',8,12), 'WEBP', name);
    assert.ok(record.max>0 && record.power>0 && Number.isFinite(record.max*record.power), name);
  }
  assert.ok(page.includes('<option value="descendantsSea">후손들의 섬'));
  assert.ok(page.includes("BabaArt.image('rpg/island/deck.webp')"));
});

test('every landing image resolves to a mouth on its own sprite, including reused fish names across points', () => {
  const art = vm.runInNewContext([
    model, species, read('rpg/landing-fish.js'), read('windmill/fish-art.js'), section('const windmillFish=', 'const catalog='),
    section('const villageFishIndex=', 'const badges='), 'const speciesData={};',
    section('const straitArt=', 'function caughtFish('), '({getCatchImage,landingFishArt,fishArtClips,catchArtPath})'
  ].join('\n'), {
    Image: class { constructor(){ this.dataset={}; } }
  });
  for(const [loc,names] of Object.entries(waters)){
    for(const name of names){
      const key=art.getCatchImage(name,loc)?.dataset.landingArt;
      const pose=art.landingFishArt[key];
      assert.ok(pose,loc+' · '+name);
      const [x,y,angle,span]=pose;
      assert.ok(x>=0&&x<=1&&y>=0&&y<=1&&Number.isFinite(angle)&&span>0,key);
    }
  }
  const poseAt=(name,loc)=>art.landingFishArt[art.getCatchImage(name,loc).dataset.landingArt];
  const [left,,leftAngle]=poseAt('그림자넙치','lighthouse');
  const [right,,rightAngle]=poseAt('침선대구','lighthouse');
  assert.ok(left<.10&&leftAngle>60&&leftAngle<120);
  assert.ok(right>.90&&rightAngle>240&&rightAngle<300);
  assert.notEqual(art.getCatchImage('광어','mystery'),art.getCatchImage('광어','fishing'));
  for(const name of waters.windmill)assert.ok(art.fishArtClips.has(art.catchArtPath(name,'windmill')),name);
  for(const name of ['광어','갑오징어','한치'])assert.ok(art.fishArtClips.has(art.catchArtPath(name,'mystery')),name);
  for(const name of ['황다랑어','폭풍돛새치','만새기','꼬치삼치']){
    assert.equal(art.getCatchImage(name,'blackRoad'),art.getCatchImage(name,'windmill'),name);
  }
});

test('the road dialog waits for the clean sprite and ignores a previous slow catch', async () => {
  const pending = new Map();
  const display = vm.runInNewContext(section('function displayFishArt(', 'function getCatchImage(') + '\ndisplayFishArt', {
    fishArtClips: new Set(['tuna','marlin']),
    getClippedFishArt: path => ({ready:new Promise(resolve=>pending.set(path,resolve))})
  });
  const img={isConnected:true,dataset:{},src:'older',removeAttribute(key){delete this[key]}};
  display(img,'tuna');
  assert.equal(img.src,undefined);
  display(img,'marlin');
  pending.get('marlin')({url:'clean marlin'});
  await Promise.resolve();
  assert.equal(img.src,'clean marlin');
  pending.get('tuna')({url:'clean tuna'});
  await Promise.resolve();
  assert.equal(img.src,'clean marlin');
  display(img,'regular.webp');
  assert.equal(img.src,'regular.webp');
});

test('island results combine tranium with conventional gems and leave other drops alone', () => {
  const format = vm.runInNewContext(model + '\n' + section('function gemResult(item){','function openResult()') + '\n;gemResult');
  assert.equal(format({kingdomDrops:['tranium','tranium']}),'<br>조합 재료 획득 · 트라니륨 2개');
  assert.equal(format({kingdomDrops:['rubyGem','tranium','secretScroll']}),'<br>조합 재료 획득 · 루비 1개 · 트라니륨 1개');
});

test('the landed fish view credits a lure pair and the second road fight only after landing, once per member and point', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec("ATTACH ':memory:' AS public");
    db.exec('CREATE TABLE public.baba_catalog(location TEXT, species TEXT, PRIMARY KEY(location,species))');
    db.exec('CREATE TABLE public.baba_game_plays_v3(id INTEGER PRIMARY KEY, member_id TEXT, nickname TEXT, location TEXT, species TEXT, weight_kg REAL, length_cm INTEGER, caught_at TEXT, second_fish TEXT)');
    // SQLite JSON already yields numbers and ISO timestamp strings.
    function view(name, file) {
      const ddl = read('supabase/migrations/' + file);
      const match = ddl.match(new RegExp('create(?: or replace)? view public\\.' + name + '(?: with \\([^)]+\\))? as\\s*([\\s\\S]+?);', 'i'));
      assert.ok(match, name);
      db.exec('CREATE VIEW public.' + name + ' AS ' + match[1].replace(/::(?:numeric|integer|timestamptz)\b/gi, ''));
    }
    view('baba_landed_fish', episodes);
    const addSpecies = db.prepare('INSERT INTO public.baba_catalog VALUES (?,?)');
    for (const [spot, names] of Object.entries(waters)) for (const name of names) addSpecies.run(spot, name);
    const add = db.prepare('INSERT INTO public.baba_game_plays_v3(member_id,nickname,location,species,weight_kg,length_cm,caught_at,second_fish) VALUES (?, ?, ?, ?, 3, 25, ?, ?)');
    const record = (member, location, first, second = null, landed = true) =>
      add.run(member, member, location, first, landed ? '2026-12-10' : null, second && JSON.stringify({ name: second, kg: 8.4, cm: 56 }));
    const required = waters.kingdom;
    assert.equal(required.length, 45);
    for (const member of ['pair', 'incomplete', 'solo']) {
      for (const name of required.slice(0, -1)) record(member, 'kingdom', name);
      record(member, 'kingdom', required[0], required[0]);
    }
    record('pair', 'kingdom', required[0], required.at(-1));
    record('solo', 'kingdom', required.at(-1));
    record('incomplete', 'kingdom', '은퇴한 어종');
    record('incomplete', 'kingdom', required[0], required.at(-1), false);
    record('incomplete', 'fishing', required.at(-1));
    for (const name of waters.fishing) record('incomplete', 'fishing', name);
    // All catches exist before the new view is applied, matching legacy accounts.
    view('baba_masters', '20261211015529_baba_master_landed_fish.sql');
    const winners = db.prepare('SELECT member_id,location FROM public.baba_masters ORDER BY member_id,location');
    assert.deepEqual(winners.all().map(r => [r.member_id, r.location]),
      [['incomplete','fishing'], ['pair','kingdom'], ['solo','kingdom']]);
    const [lastBoss, ...others] = waters.blackRoad;
    for (const name of others) record('crossing', 'blackRoad', name);
    record('crossing', 'fishing', lastBoss);
    assert.equal(winners.all().length, 3);
    const landedAt = '2026-12-11T00:00:05Z';
    const boss = JSON.stringify({ name: lastBoss, kg: 55, cm: 240, landedAt });
    db.prepare("UPDATE public.baba_game_plays_v3 SET second_fish=? WHERE member_id='crossing' AND location='blackRoad' AND species=?").run(boss, others.at(-1));
    assert.deepEqual(winners.all().map(r => [r.member_id, r.location]),
      [['crossing','blackRoad'], ['incomplete','fishing'], ['pair','kingdom'], ['solo','kingdom']]);
    assert.equal(db.prepare("SELECT caught_at FROM public.baba_landed_fish WHERE location='blackRoad' AND species=?").get(lastBoss).caught_at, landedAt);
    const [firstIslandFish,...rest] = waters.descendantsSea;
    for (const name of rest) record('island','descendantsSea',name);
    record('island','descendantsSea',rest[0]);
    assert.ok(!winners.all().some(row => row.member_id === 'island'));
    record('island','descendantsSea',firstIslandFish);
    assert.equal(winners.all().filter(row => row.member_id === 'island' && row.location === 'descendantsSea').length, 1);
  } finally {
    db.close();
  }
});

test('journal shows the selected point’s verified master, ignores unknown fish and retains the last valid result for the same member', async () => {
  const spot = 'kingdom';
  const required = waters[spot];
  const nodes = {
    journal: {}, journalSpot: { value: spot, add() {} }, location: { options: [{ value: 'rocks' }, { value: spot }] },
    journalContent: { innerHTML: '', querySelectorAll: () => [], replaceChildren() { this.innerHTML = ''; } },
    journalStatus: { textContent: '' },
  };
  const caught = name => ({ location: spot, species: name });
  const partial = { nickname: '테스트', caught: [...required.slice(0, -1).map(caught), caught(required[0]), caught('은퇴한 어종'), { location: 'rocks', species: required.at(-1) }], badges: [], roster: [], totals: {}, myRanks: {} };
  let reply = partial;
  const context = vm.createContext({
    BabaDialog: { picker() {} }, $: id => nodes[id], Option: class {}, locationNames: { rocks: '갯바위', kingdom: '가라앉은 왕국' },
    catchArtSources: {}, straitArt: {}, islandCatchArt: {}, memberId: 'example',
    gameApi: async action => { assert.equal(action, 'journal'); return reply; },
  });
  vm.runInContext(model + '\n' + species + '\n' + read('rpg/fish-labels.js') + '\n' + read('windmill/fish-art.js') + '\n' + section('function escapeRank(s){', 'async function refreshRank(){'), context);
  await context.refreshJournal();
  const content = () => nodes.journalContent.innerHTML;
  assert.match(content(), /44 \/ 45/);
  assert.match(content(), /왕좌의 백상아리/);
  assert.doesNotMatch(content(), /철갑상어/);
  assert.match(content(), /미발견/);
  assert.doesNotMatch(content(), /마스터 달성/);
  assert.match(content(), /내 순위<\/strong> · 미달성/);
  reply = { ...partial, caught: [...partial.caught, caught(required.at(-1))], badges: [spot],
    totals: { [spot]: 12 }, myRanks: { [spot]: 11 },
    roster: [{ nickname: '열번째', badges: [spot], ranks: { [spot]: 10 } },
      { nickname: '첫번째', badges: [spot,'rocks'], ranks: { [spot]: 1 } },
      { nickname: '다른 포인트 회원', badges: [spot,'rocks'], ranks: { rocks: 1 } }] };
  await context.refreshJournal();
  assert.match(content(), /45 \/ 45/);
  assert.match(content(), /가라앉은 왕국 마스터 달성/);
  assert.match(content(), /완성자 · 12명<\/h4>1위 · 첫번째 .*🪨.*👑.*10위 · 열번째/);
  assert.match(content(), /내 순위<\/strong> · 11위/);
  assert.match(context.badgeRow([spot,'rocks']), /🪨.*👑/);
  assert.doesNotMatch(content(), /미발견|다른 포인트 회원/);
  const complete = content();
  reply = {};
  await context.refreshJournal();
  assert.equal(content(), complete);
  assert.match(nodes.journalStatus.textContent, /마지막으로 확인한 도감/);
  context.memberId = 'other-user';
  await context.refreshJournal();
  assert.equal(content(), '');
});

test('standalone journal excludes false seen flags and keeps masters specific to each crew member', () => {
  let saved;
  const context = vm.createContext({ day: () => '2026-12-21', store: 'test', localStorage: { getItem: () => saved, setItem: (_, value) => { saved = value; } } });
  vm.runInContext(require('./period-context.cjs')+species + '\n' + model + '\n' + section('function medals(c){', 'async function request(action,p,remote){') + '\n;globalThis.game = RPG;', context);
  const game = context.game, state = game.fresh();
  for (const hero of ['luffy','zoro']) game.command(state, 'create', hero);
  const names = waters.kingdom;
  for (const hero of Object.values(state.crew)) {
    hero.seen = Object.fromEntries(names.map(name => ['kingdom/' + name, true]));
  }
  state.crew.zoro.seen['kingdom/' + names.at(-1)] = false;
  state.active = 'zoro';
  saved = JSON.stringify(state);
  const journal = context.localOp('journal', {});
  assert.equal(journal.caught.length, names.length - 1);
  assert.equal(journal.badges.includes('kingdom'), false);
  assert.equal(journal.myRanks.kingdom, undefined);
  assert.equal(journal.totals.kingdom, 1);
  assert.deepEqual(Array.from(journal.roster.filter(member => member.badges.includes('kingdom')), member => member.nickname), ['루피']);
  state.crew.zoro.seen['kingdom/' + names.at(-1)] = true;
  state.crew.zoro.masteredAt = { kingdom: 100 };
  state.crew.luffy.masteredAt = { kingdom: 200 };
  saved = JSON.stringify(state);
  const ranked = context.localOp('journal', {});
  assert.equal(ranked.myRanks.kingdom, 1);
  assert.equal(ranked.roster.find(row => row.nickname === '루피').ranks.kingdom, 2);
});
