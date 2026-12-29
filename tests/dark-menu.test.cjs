'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const read = file => readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('index.html');
function section(start,end) {
  const a = html.indexOf(start), b = html.indexOf(end,a);
  assert.ok(a >= 0 && b > a, start);
  return html.slice(a,b);
}
function locationMenu() {
  const options = [...section('<select id="location"', '</select>').matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]
    .map(([,value,textContent]) => ({value,textContent}));
  return {value:'darkSea',options};
}

test('the fifteenth point states the two-minute cut-off, the minimum catch and the loss condition', () => {
  const nodes = { location:locationMenu(), seriHouseBtn:{}, spotName:{}, spotBoss:{}, start:{} };
  vm.runInNewContext([
    read('rpg/model.js'),read('rpg/fish.js'),read('rpg/dark/species.js'),read('rpg/dark/engine.js'),
    section('const locationNames=', 'const officialRecordsKey='),
    section('function updateSpot(){','let surgeClock='),
    'updateSpot();'
  ].join('\n'), {
    $:id=>nodes[id], currentLocation:'fishing', BABA:{hero:()=>null}, canvas:{setAttribute(){}},
    setStatusText:(node,text)=>{node.textContent=text;}
  });
  const option = nodes.location.options[14];
  assert.equal(option.value,'darkSea');
  assert.match(option.textContent,/^15\. 암흑의 공포 .*Lv\.97$/);
  assert.equal(nodes.spotName.textContent,'15. 암흑의 공포');
  assert.match(nodes.spotBoss.textContent,/2분.*50종.*6마리 이상.*20초에 1마리.*5마리 이하.*보상 없음/);
  assert.match(read('rpg/gate/logbook.js'),/2분 안에 6마리 이상.*평균 20초에 1마리.*5마리 이하.*6~7마리는 달빛 비늘 1개/);
  const hint=vm.runInNewContext([read('rpg/model.js'),read('rpg/fish.js'),read('rpg/dark/species.js'),
    read('rpg/dark/engine.js'),read('rpg/gate/logbook.js').split('const spot=document.')[0],
    'return pages.darkSea.hint;})()'].join('\n'));
  assert.match(hint,/챔피언은 30%.*메가급은 15%.*울트라급은 3\.75%.*돌진력이 1\.5배.*경험치가 가장 높은 한 마리만 인정.*울트라급은 10점/);
  assert.match(nodes.spotBoss.textContent,/경험치가 가장 높은 한 마리만 인정.*챔피언 30%.*메가급 15%.*울트라급 3\.75%/);
  assert.match(nodes.spotBoss.textContent,/낚시도서 착용 시 성공 1회당 1마리만 누적.*누적 5마리마다 추가 경험치/);
  assert.match(read('rpg/gate/logbook.js'),/잊혀진 낚시도서.*출조 성공 시 1마리만 누적.*일반 낚시.*5마리마다 추가 경험치/);
  assert.doesNotMatch(nodes.spotBoss.textContent,/보스|undefined/);
});

test('all darkSea fish appear in rankings and only verified catches reveal portraits in the journal', () => {
  const ranked = new Map();
  const nodes = {
    location:locationMenu(), journal:{}, journalSpot:{value:'darkSea',add(){}},
    journalContent:{querySelectorAll:()=>[]}, speciesRank:{appendChild:opt=>ranked.set(opt.value,opt.textContent)}
  };
  const {names,journalLocations,getCatchImage,landingFishArt,show} = vm.runInNewContext([
    read('rpg/model.js'),read('rpg/fish-labels.js'),read('rpg/fish.js'), read('rpg/dark/species.js'), read('rpg/dark/engine.js'), read('rpg/landing-fish.js'), read('windmill/fish-art.js'),
    section('const locationNames=', 'const officialRecordsKey='),
    section('function escapeRank(s){','async function refreshRank(){'),
    'const speciesData={};',
    section('const straitArt=', 'function caughtFish('),
    section('const rankSpecies=Object.keys(speciesData)', 'for(const [opened,other]'),
    '({names:catalog.darkSea,journalLocations,getCatchImage,landingFishArt,show(data){journalData=data;renderJournal()}})'
  ].join('\n'), {
    $:id=>nodes[id], BabaDialog:{picker(){}}, Option:class {}, Image:class {constructor(){this.dataset={};}},
    document:{createElement:()=>({})}
  });
  assert.ok(journalLocations.includes('darkSea'));
  assert.equal(names.length,50);
  assert.ok(names.every(name=>ranked.has(name)));
  const caught = species=>({location:'darkSea',species});
  const data = { nickname:'밤낚시',badges:[],roster:[],myRanks:{},totals:{} };
  show({...data,caught:[caught(names[0]),caught(names[0]),{location:'blackSea',species:names[1]}]});
  const content = ()=>nodes.journalContent.innerHTML;
  assert.match(content(),/암흑의 공포 도감 · 1 \/ 50/);
  assert.equal(content().match(/미발견/g).length,49);
  assert.equal(ranked.get(names[0]),'핏줄돌돔');
  assert.ok(content().includes('핏줄돌돔') && !content().includes('별가루돌돔'));
  assert.doesNotMatch(content(),/피라냐/);
  show({...data,caught:names.map(caught),badges:['darkSea']});
  assert.match(content(),/암흑의 공포 마스터 달성/);
  assert.doesNotMatch(content(),/미발견|대어 확률/);
  assert.equal((content().match(/src="rpg\/dark\/fish\/\d{3}\.webp"/g)||[]).length,50);
  for (const name of names) {
    const image = getCatchImage(name,'darkSea');
    assert.ok(landingFishArt[image.dataset.landingArt]);
    assert.ok(content().includes(image.src));
  }
});

test('only the Dark Sea journal shows a ten-place timing table and a separate personal best',()=>{
 const nodes={
  location:locationMenu(),journal:{},journalSpot:{value:'darkSea',add(){}},
  journalContent:{innerHTML:'',querySelectorAll:()=>[]}
 };
 const {show,format}=vm.runInNewContext([
  read('rpg/model.js'),read('rpg/fish-labels.js'),read('rpg/fish.js'),read('rpg/dark/species.js'),read('rpg/dark/engine.js'),read('windmill/fish-art.js'),
  section('const locationNames=', 'const officialRecordsKey='),
  section('function escapeRank(s){','async function refreshRank(){'),
  '({show(board){journalData={nickname:"나",badges:[],caught:[],roster:[],totals:{},myRanks:{},darkSix:board};renderJournal()},format:DarkTrial.sixTime})'
 ].join('\n'),{$:id=>nodes[id],BabaDialog:{picker(){}},Option:class{}});
 const content=()=>nodes.journalContent.innerHTML;
 assert.equal(format(1),'00:00.05');
 assert.equal(format(1199),'00:59.95');
 assert.equal(format(1200),'01:00.00');
 assert.equal(format(2400),'02:00.00');
 for(const n of [0,1.5,2401,null,undefined,'3'])assert.equal(format(n),'');
 show({top:[],mine:null});assert.match(content(),/아직 기록이 없어요/);
 const top=Array.from({length:11},(_,i)=>({place:i+1,nickname:'선수'+(i+1),ticks:1200+i}));
 top[0].nickname='<b>첫째</b>';
 const board={top:top.reverse(),mine:{place:11,ticks:1210}};
 show(board);
 assert.match(content(),/6마리 최단 시간 .*TOP 10/);
 assert.equal(content().match(/<tr(?: class="sixMine" aria-current="true")?><td>/g).length,10);
 assert.match(content(),/1위<\/td><td>&lt;b&gt;첫째&lt;\/b&gt;<\/td><td>01:00.00/);
 assert.match(content(),/10위<\/td><td>선수10<\/td><td>01:00.45/);
 assert.doesNotMatch(content(),/선수11|<b>첫째/);
 assert.match(content(),/내 최고 기록.*11위 · 01:00.50/);
 assert.ok(content().indexOf('sixRank')<content().indexOf('journalGrid'));
 assert.match(content(),/도감 완성자/);
 show({...board,mine:{place:3,ticks:1202}});
 assert.match(content(),/class="sixMine" aria-current="true"><td>3위/);
 nodes.journalSpot.value='fishing';show(board);
 assert.doesNotMatch(content(),/sixRank|6마리 최단 시간/);
});

test('count and time have separate top tens, personal records and fold states on refresh',()=>{
 const closed=new Set();
 const journalContent={querySelectorAll:selector=>selector==='.sixRank:not([open])'?
  Array.from(closed,board=>({dataset:{board}})):[]};
 const render=vm.runInNewContext([
  section('function escapeRank(s){','function kstMonth()'),
  section('function darkRankBoards(data){','function renderJournal(){'),
  'darkRankBoards'
 ].join('\n'),{$:id=>{assert.equal(id,'journalContent');return journalContent},
  DarkTrial:{sixTime:t=>t===500?'00:25.00':''}});
 const top=Array.from({length:11},(_,i)=>({place:i+1,nickname:'선수'+(i+1),count:30-i}));
 top[0].nickname='<첫째>';
 const data={darkMonth:"2026-12",darkSix:{top:[],mine:{place:3,ticks:500}},darkCount:{top:top.reverse(),mine:{place:11,count:20}}};
 let html=render(data);
 assert.match(html,/최다 마릿수 <span>TOP 10/);
 assert.match(html,/1위<\/td><td>&lt;첫째&gt;<\/td><td>30마리/);
 assert.match(html,/10위<\/td><td>선수10<\/td><td>21마리/);
 assert.equal(html.match(/<tbody>.*?<\/tbody>/g).length,1);
 assert.doesNotMatch(html,/선수11|<첫째>/);
 assert.match(html,/3위 · 00:25.00/);
 assert.match(html,/11위 · 20마리/);
 for(const [fold,visible] of [['darkSix','darkCount'],['darkCount','darkSix']]){
  closed.clear();closed.add(fold);
  html=render(data);
  assert.ok(html.includes('data-board="'+fold+'">'));
  assert.ok(html.includes('data-board="'+visible+'" open>'));
 }
 data.darkCount.mine={place:2,count:29};
 assert.match(render(data),/class="sixMine" aria-current="true"><td>2위<\/td><td>선수2<\/td><td>29마리/);
 data.darkCount={top:[{place:1,nickname:'bad',count:'<img>'}],mine:null};
 assert.doesNotMatch(render(data),/<img>|bad|undefined/);
});

test('standalone catch count uses the best single run per hero and breaks ties by settlement',()=>{
 let month='1970-01';
 const crew=Object.fromEntries(['a','b','c'].map((hero,i)=>[hero,{hero,darkCountBest:{count:i===2?8:15,at:3-i}}]));
 crew.c.darkSixBest={ticks:400,at:3};
 const local=vm.runInNewContext(require('./period-context.cjs')+section('function medals(c){','function localOp(action,p){')+'\nlocalJournal',
  {day:()=>month+'-01',RPG:{current:s=>s.crew.a,isMaster:()=>false,heroes:{a:['A'],b:['B'],c:['C']}},waters:{}});
 const {darkSix,darkCount}=local({crew});
 assert.equal(darkSix.top[0].nickname,'C');
 assert.equal(darkSix.mine,null);
 assert.deepEqual(Array.from(darkCount.top,r=>r.nickname),['B','A','C']);
 assert.deepEqual({...darkCount.mine},{place:2,count:15});
 month='1970-02';
 assert.equal(local({crew}).darkCount.mine,null);assert.equal(local({crew}).darkSix.top.length,0);
});
