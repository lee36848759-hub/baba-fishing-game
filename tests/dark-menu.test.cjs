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
  const nodes = { location:locationMenu(), spotName:{}, spotBoss:{} };
  vm.runInNewContext([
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
  assert.doesNotMatch(nodes.spotBoss.textContent,/보스|메가급|undefined/);
});

test('all darkSea fish appear in rankings and only verified catches reveal portraits in the journal', () => {
  const ranked = new Set();
  const nodes = {
    location:locationMenu(), journal:{}, journalSpot:{value:'darkSea',add(){}},
    journalContent:{querySelectorAll:()=>[]}, speciesRank:{appendChild:opt=>ranked.add(opt.value)}
  };
  const {names,journalLocations,getCatchImage,landingFishArt,show} = vm.runInNewContext([
    read('rpg/fish.js'), read('rpg/dark/species.js'), read('rpg/dark/engine.js'), read('rpg/landing-fish.js'), read('windmill/fish-art.js'),
    section('const locationNames=', 'const officialRecordsKey='),
    section('function escapeRank(s){','async function refreshRank(){'),
    'const speciesData={};',
    section('const straitArt=', 'function caughtFish('),
    section('Object.keys(speciesData).sort()', 'for(const [opened,other]'),
    '({names:catalog.darkSea,journalLocations,getCatchImage,landingFishArt,show(data){journalData=data;renderJournal()}})'
  ].join('\n'), {
    $:id=>nodes[id], Option:class {}, Image:class {constructor(){this.dataset={};}},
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
  assert.ok(content().includes(names[0]) && !content().includes(names[1]));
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
