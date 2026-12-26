'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const html=read('index.html'),point='ghostIsland';
function section(a,b){
 const start=html.indexOf(a),end=html.indexOf(b,start);
 assert.ok(start>=0&&end>start,a);
 return html.slice(start,end);
}
function location(){
 const options=[...section('<select id="location"','</select>').matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]
  .map(([,value,textContent])=>({value,textContent}));
 return {value:point,options};
}
const menu=section('const locationNames=', 'const officialRecordsKey=');
test('point 17 follows Poseidon and only opens from level 100',async()=>{
 let notice='';
 const RPG=vm.runInNewContext(read('rpg/model.js')+';RPG');
 const hero={hero:'nami',xp:RPG.xpForLevel(99)};
 const nodes={location:location(),spotName:{},spotBoss:{}};
 const ctx=vm.createContext({
  $:key=>nodes[key]??={classList:{add(){}}},currentLocation:'fishing',canvas:{setAttribute(){}},
  BABA:{shopState:()=>({}),hero:()=>hero},setStatusText:(node,text)=>{node.textContent=text},
  phase:'menu',needsLogin:false,startNavigation:0,boardScroller:{scrollTop:0},RPG,
  notice:text=>notice=text,
  FightRig:{prepareGear(){}},gearArt(){},anglerSprites(){},victorySprite(){},saving:false,pendingCast:null,
  quotaRemaining:1,pendingSaves:new Set(),renderSave(){},document:{body:{dataset:{}}},syncHarborMusic(){}
 });
 vm.runInContext([menu,section('function updateSpot(){','let surgeClock='),section('async function start(){','async function cast(){'),'updateSpot();'].join('\n'),ctx);
 assert.equal(nodes.location.options[15].value,'poseidonSea');
 assert.match(nodes.location.options[16].textContent,/^17\. 유령섬 .*Lv\.100$/);
 assert.equal(nodes.spotName.textContent,'17. 유령섬');
 assert.match(nodes.spotBoss.textContent,/둘러보기.*Lv\.100/);
 await ctx.start();
 assert.match(notice,/Lv\.100/);assert.equal(ctx.browsingPoint,true);
 assert.equal(nodes.cast.textContent,'📖 항해일지');
 ctx.phase='menu';hero.xp=RPG.xpForLevel(100);
 await ctx.start();
 assert.equal(ctx.browsingPoint,false);
 assert.match(nodes.spotBoss.textContent,/일반어 40종.*유령어 40종.*50%.*돌진력 3배.*메가급 30%.*울트라급 7\.5%.*해적선장.*메가급/);
 assert.equal(ctx.phase,'ready');assert.equal(ctx.currentLocation,point);assert.match(notice,/난파선/);
});

test('the journal pairs 40 living and 40 skeletal portraits and leaves the captain last',()=>{
 const ranks=new Set(),choices=[];
 const nodes={location:location(),journal:{},journalSpot:{value:point,add:opt=>choices.push(opt.value)},
  journalContent:{querySelectorAll:()=>[]},speciesRank:{appendChild:opt=>ranks.add(opt.value)}};
 const ctx=vm.createContext({
  BabaDialog:{picker(){}},$:key=>nodes[key],Image:class{dataset={}},Option:class{constructor(label,value){this.value=value}},
  document:{createElement:()=>({})},btoa
 });
 for(const file of ['rpg/model.js','rpg/fish-labels.js','rpg/fish.js','rpg/dark/species.js','rpg/dark/engine.js',
  'rpg/poseidon/species.js','rpg/poseidon/chain.js','rpg/ghost/species.js','rpg/ghost/fish-art.js',
  'rpg/landing-fish.js','windmill/fish-art.js']){
  vm.runInContext(read(file),ctx,{filename:file});
 }
 const {names,getCatchImage,landingFishArt,ghostSpecies,speciesData,show,fishDisplayName}=vm.runInContext([
  menu,section('function escapeRank(s){','async function refreshRank(){'),'const speciesData={};',
  section('const straitArt=', 'function caughtFish('),section('const rankSpecies=Object.keys(speciesData)', 'for(const [opened,other]'),
  '({names:catalog.ghostIsland,fishDisplayName,getCatchImage,landingFishArt,ghostSpecies,speciesData,show(data){journalData=data;renderJournal()}})'
 ].join('\n'),ctx);
 assert.equal(choices[16],point);assert.equal(new Set(names).size,81);assert.equal(names[80],'해적선장');
 assert.ok(names.every(n=>ranks.has(n)));
 const catchAt=species=>({location:point,species});
 const data={nickname:'항해자',badges:[],roster:[],myRanks:{},totals:{}};
 const content=()=>nodes.journalContent.innerHTML;
 show({...data,caught:[catchAt(names[0]),catchAt(names[0]),{location:'darkSea',species:names[1]}]});
 assert.match(content(),/유령섬 도감 · 1 \/ 81/);
 assert.equal(content().match(/미발견/g).length,80);
 assert.equal(content().includes(names[1]),false);
 show({...data,caught:names.map(catchAt),badges:[point]});
 assert.match(content(),/👻 17\. 유령섬 마스터 달성.*대어 확률 \+50%/);
 assert.doesNotMatch(content(),/미발견|undefined/);
 const paths=new Set();
 const cards=content().split('<img alt="" src="').slice(1);
 assert.equal(cards.length,81);
 for(const [i,name] of names.entries()){
  if(i<80){
   const pair=ghostSpecies[Math.floor(i/2)];
   assert.equal(name,i%2===0?pair.name:pair.ghostName);
   assert.equal(speciesData[name].power,pair.power);
  }
  const image=getCatchImage(name,point);
  if(i<80)assert.equal(image.src,'rpg/ghost/fish/'+String(i+1).padStart(3,'0')+'.webp');
  assert.equal(image.dataset.landingArt,image.src);
  assert.equal(landingFishArt[image.src].length,4);
  assert.ok(cards[i].startsWith(image.src+'">'+fishDisplayName(name)+'</div>'));
  paths.add(image.src);
 }
 assert.match(content(),/유령 보물함톱상어/);
 assert.doesNotMatch(content(),/철갑어/);
 assert.equal(paths.size,81);
 assert.ok(paths.has('rpg/ghost/pirateCaptain.webp'));
});
