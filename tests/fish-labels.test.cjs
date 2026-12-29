'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
function section(start,end){
 const from=html.indexOf(start),to=html.indexOf(end,from);
 assert.ok(from>=0&&to>from,start);
 return html.slice(from,to);
}
const scripts=['model','fish','fish-labels','dark/species','dark/engine','poseidon/species','poseidon/chain','ghost/species','crystal/species','castle/species','glacier/species'];
const {waters,fishDisplayName,RPG}=vm.runInNewContext(scripts.map(name=>read('rpg/'+name+'.js')).join('\n')+
 '\n;({waters,fishDisplayName,RPG})');
test('each stored species has a distinct marine label across all waters and ghost pairs',()=>{
 const ids=new Set(Object.values(waters).flat());
 const seen=new Set();
 for(const id of ids){
  const label=fishDisplayName(id);
  assert.ok(label&&!seen.has(label),id+' / '+label);
  seen.add(label);
  assert.doesNotMatch(label,/피라냐|잉어|메기|가물치|뱀장어|철갑상어|철갑어|송어/);
  assert.equal(fishDisplayName(label),label);
  if(id.startsWith('유령 '))assert.equal(label,'유령 '+fishDisplayName(id.slice(3)));
 }
 assert.equal(fishDisplayName('벽옥비단잉어'),'벽옥비단참돔');
 assert.equal(fishDisplayName('칠흑가물치'),'칠흑꼬치고기');
 assert.equal(fishDisplayName('대왕뱀장어'),'대왕붕장어');
 assert.equal(fishDisplayName('대왕곰치'),'대왕곰치');
 assert.equal(fishDisplayName('유리 고래'),'유리 고래');
 assert.equal(fishDisplayName('미등록 어종'),'미등록 어종');
});

test('polar species use 극해 even in the middle of a name while catches retain their original IDs',()=>{
 const ids=waters.glacierRoad;
 assert.equal(ids.length,52);
 assert.equal(ids.filter(id=>id!==fishDisplayName(id)).length,18);
 for(const id of ids){
  assert.equal(fishDisplayName(id),id.replace(/남극|북극/g,'극해'));
 }
 assert.equal(fishDisplayName('초승달북극고래'),'초승달극해고래');
 assert.equal(fishDisplayName('북극성일각고래'),'북극성일각고래');
 assert.ok(ids.includes('북극대구')&&ids.includes('줄무늬남극암치'));
});
const escape=section('function escapeRank(s){','function kstMonth(){');
test('leaderboard requests keep saved IDs, including for a monthly best and local records',async()=>{
 const species='금테비단잉어',fish={species,nickname:'피라냐',weight_kg:15,length_cm:102,rank:1};
 const el={speciesRank:{value:species},rankMonth:{setAttribute(){}},onlineRank:{},score:{},best:{}};
 let query;
 const ctx={fishDisplayName,rankRequest:0,selectedMonth:'2026-12',kstMonth:()=>'2026-12',
  gameApi:async(action,params)=>{query={action,...params};return {top:[fish],myOverall:fish,mine:[fish],speciesTop:[fish]}},
  badgeRow:()=>'',records:{[species]:{kg:15,cm:102}},$:id=>el[id]};
 await vm.runInNewContext(require('./period-context.cjs')+escape+section('async function refreshRank(){','const pendingSaves=')+
  section('function recordValue(r){','async function start(){')+'\nupdateRecords();refreshRank()',ctx);
 assert.equal(query.action,'leaderboard');
 assert.equal(query.species,species);
 assert.doesNotMatch(el.onlineRank.innerHTML,/잉어/);
 assert.match(el.onlineRank.innerHTML,/피라냐.*금테비단참돔/);
 assert.match(el.onlineRank.innerHTML,/금테비단참돔 무게 TOP 10/);
 assert.match(el.score.innerHTML,/금테비단참돔: 15.00kg/);
});

test('both landing cards show the new names and use unchanged catch keys for their art',()=>{
 const fish=name=>({name,kg:14,cm:128,price:1200});
 const double={...fish('긴수염메기'),loc:'blackSea',doubleHit:true,secondFish:fish('흑요송어')};
 let result;
 const art=[];
 const ctx={fishDisplayName,RPG,landedCatch:double,resultWon:true,currentLocation:'blackSea',locationNames:{blackSea:'심연의 흑해'},
  openingGate:()=>false,bosses:{},boardScroller:{},getCatchImage:id=>{art.push(id)},sizeLabel:()=>'길이',
  showMenu:(_,body)=>{result=body},document:{querySelectorAll:()=>[{},{}]},BABA:{showNextTreasure(){}},$:()=>({}),renderSave(){}};
 vm.runInNewContext(require('./period-context.cjs')+escape+section('function gemResult(item){',"let currentLocation='fishing'")+'\nshowFinalResult()',ctx);
 assert.match(result,/긴수염쏠종개.*흑요농어/);
 assert.doesNotMatch(result,/메기|송어/);
 assert.deepEqual(art,['긴수염메기','흑요송어']);
});
