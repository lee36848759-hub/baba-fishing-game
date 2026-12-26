'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
const {RPG,forgeItemStats,lookup}=vm.runInNewContext([
 ...['model','fish-labels','fish','ghost/species','crystal/species','castle/species','witch/species',
  'port/shops','port/sources'].map(name=>read('rpg/'+name+'.js')),
 html.match(/const locationNames=\{[^;]+;/)[0],
 html.match(/function gearEffect\(id,count=1\)\{[\s\S]*?\n \}/)[0],
 '({RPG,forgeItemStats,...shopSourceCatalog({RPG,waters,locationNames,blackRoadSources,gearEffect})})'
].join('\n'));

test('the castle guide shows the mirror once at its true source with both option ranges',()=>{
 const entry=lookup('queenMirror');
 assert.deepEqual([...entry.points],['crystalCastle']);
 assert.equal(entry.name,'여왕의 거울');
 assert.equal(entry.group,'acc');
 assert.equal(entry.level,115);
 assert.match(entry.detail,/라울.*뮤즈.*모두/);
 assert.match(entry.effect,/카운터 무효 확률 50%/);
 assert.ok(entry.effect.includes('로드·릴 내구도 손실 30% 감소 (고정)'));
 assert.equal(entry.effect.match(/10~30%/g)?.length,2);
 assert.equal(lookup('queenMirror_10_30'),entry);
 assert.equal(lookup('forge7_lab_queenMirror_30_10'),entry);
});

test('forge preview scales only health and treasure, keeping counter guard and wear reduction fixed',()=>{
 const rows=id=>Object.fromEntries(forgeItemStats(id));
 assert.deepEqual(rows('queenMirror_13_27'),{
  '보물 발견':'+27%','최대 체력':'+13%','카운터 무효 확률':'50%','로드·릴 내구도 손실':'30% 감소 (고정)'
 });
 assert.deepEqual(rows('forge7_lab_queenMirror_13_27'),{
  '보물 발견':'+48.6%','최대 체력':'+23.4%','카운터 무효 확률':'50%','로드·릴 내구도 손실':'30% 감소 (고정)'
 });
});

test('voyage log states the single equipment limit, including a paired castle landing',()=>{
 const log=read('rpg/gate/logbook.js');
 const court=log.split('<details class="castleRewards"')[1].split('</details>')[0];
 assert.match(court,/두 기사를 모두 잡으면.*라울의 수호 반지.*뮤즈의 공명 목걸이.*여왕의 거울.*최대 한 개/);
 assert.ok(court.includes('로드·릴 내구도 손실 30% 감소 (고정)'));
 assert.doesNotMatch(court,/두 개 모두/);
 assert.match(log,/한 번의 랜딩.*장비는 최대 한 개.*전용 장비가 우선.*보석과 제작 재료는 별도/);
});

test('the status panel reports reduced wear only while the mirror is equipped',()=>{
 const build=vm.runInNewContext(html.slice(html.indexOf(' function maxChancePanel('),html.indexOf(' function tradeLockButton('))+'\nmaxChancePanel',{RPG});
 const el=(tag,cls,value)=>({value,children:[],append(...nodes){this.children.push(...nodes)}});
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state);
 c.xp=RPG.xpForLevel(115);
 const notes=()=>build(c,RPG.fightStats(c),el).children.map(row=>row.value).join(' ');
 assert.doesNotMatch(notes(),/내구도 손실/);
 c.slots[0]='forge7_lab_queenMirror_10_30';
 assert.ok(notes().includes('여왕의 거울 · 로드·릴 내구도 손실 30% 감소 (고정)'));
});
