'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const html=read('index.html');
const point='poseidonSea';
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

test('the sixteenth point introduces the chain of champions without spoiling the first charge',()=>{
 const nodes={location:location(),spotName:{},spotBoss:{},seriHouseBtn:{},start:{}};
 vm.runInNewContext(read('rpg/model.js')+'\n'+menu+section('function updateSpot(){','let surgeClock=')+'\nupdateSpot();',{
  $:key=>nodes[key],currentLocation:'fishing',canvas:{setAttribute(){}},BABA:{hero:()=>null},
  setStatusText:(node,text)=>{node.textContent=text}
 });
 assert.equal(nodes.location.options[15].value,point);
 assert.equal(nodes.location.options[14].value,'darkSea');
 assert.match(nodes.location.options[15].textContent,/^16\. 포세이돈과의 조우 .*Lv\.99$/);
 assert.equal(nodes.spotName.textContent,'16. 포세이돈과의 조우');
 assert.match(nodes.spotBoss.textContent,/백옥빛.*60종.*챔피언 이상.*메가급 6%.*울트라급 1\.5%.*체력과 상태.*3마리.*연속/);
 assert.doesNotMatch(nodes.spotBoss.textContent,/장력|결말|첫 돌진|undefined/);
});

test('only the 60 ivory fish count toward the sixteenth journal badge and appear in the species rankings',()=>{
 const ranked=new Set(),choices=[];
 const nodes={location:location(),journal:{},journalSpot:{value:point,add:opt=>choices.push(opt.value)},
  journalContent:{querySelectorAll:()=>[]},speciesRank:{appendChild:opt=>ranked.add(opt.value)}};
 const ctx=vm.createContext({
  BabaDialog:{picker(){}},$:key=>nodes[key],Image:class{dataset={}},Option:class{constructor(label,value){this.value=value}},
  document:{createElement:()=>({})}
 });
 for(const file of ['rpg/model.js','rpg/fish-labels.js','rpg/fish.js','rpg/dark/species.js','rpg/dark/engine.js',
  'rpg/poseidon/species.js','rpg/poseidon/chain.js','rpg/landing-fish.js','windmill/fish-art.js']){
  vm.runInContext(read(file),ctx,{filename:file});
 }
 const {names,show,getCatchImage,landingFishArt}=vm.runInContext([
  menu,section('function escapeRank(s){','async function refreshRank(){'),'const speciesData={};',
  section('const straitArt=', 'function caughtFish('),section('const rankSpecies=Object.keys(speciesData)', 'for(const [opened,other]'),
  '({names:catalog.poseidonSea,getCatchImage,landingFishArt,show(data){journalData=data;renderJournal()}})'
 ].join('\n'),ctx);
 assert.equal(choices.at(-1),point);
 assert.equal(names.length,60);
 assert.ok(names.every(n=>ranked.has(n)));
 assert.ok(!ranked.has('포세이돈'));
 const catchAt=species=>({location:point,species});
 const data={nickname:'항해자',badges:[],roster:[],myRanks:{},totals:{}};
 const content=()=>nodes.journalContent.innerHTML;
 show({...data,caught:[catchAt(names[0]),catchAt(names[0]),catchAt('포세이돈'),{location:'darkSea',species:names[1]}]});
 assert.match(content(),/포세이돈과의 조우 도감 · 1 \/ 60/);
 assert.equal(content().match(/미발견/g).length,59);
 assert.ok(!content().includes(names[1]));
 show({...data,caught:names.map(catchAt),badges:[point]});
 assert.match(content(),/🔱 16\. 포세이돈과의 조우 마스터 달성/);
 assert.doesNotMatch(content(),/미발견|대어 확률|undefined|잉어|철갑상어/);
 assert.match(content(),/별빛비단참돔/);
 assert.equal((content().match(/src="rpg\/poseidon\/fish\/\d{3}\.webp"/g)||[]).length,60);
 for(const name of names){
  const image=getCatchImage(name,point);
  assert.equal(image.dataset.landingArt,image.src);
  const [mx,my,angle,span]=landingFishArt[image.dataset.landingArt];
  assert.ok(mx>.72&&mx<1&&my>.3&&my<.75&&span>.7&&angle===270,name);
  assert.ok(content().includes(image.src),name);
 }
});

test('the temple voyage entry stops at the encounter, even after clearing the point and reopening the log',()=>{
 const spot=location(),open={},hero={},calls=[];
 class Element{
  children=[];nodes=new Map();
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  get childElementCount(){return this.children.length}
  querySelector(key){
   if(!this.nodes.has(key))this.nodes.set(key,new Element());
   return this.nodes.get(key);
  }
  get selectedIndex(){return spot.options.findIndex(o=>o.value===this.value)}
  get length(){return spot.options.length}
  setAttribute(){}
  showModal(){}
  getContext(){return {}}
  toDataURL(){return calls.join('/')}
 }
 const book=new Element();
 const document={head:new Element(),body:new Element(),getElementById:id=>id==='location'?spot:open,
   createElement:tag=>tag==='dialog'?book:new Element()};
 const RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
 const PoseidonStory=vm.runInNewContext(read('rpg/poseidon/play.js')+'\nPoseidonStory');
 vm.runInNewContext(read('rpg/gate/logbook.js'),{
  document,BabaDialog:{picker(){}},Image:class{},Option:class{},RPG,BABA:{hero:()=>hero,shopState:()=>({}),shopImage:id=>'art/'+id},
  PoseidonSea:{draw:(_ctx,_w,_h,_t,o)=>calls.push('eyes'+o.eyes)},
  SeaGod:{draw:()=>calls.push('god')},DarkSea:{draw:()=>calls.push('dark')}
 });
 const verifyEncounterOnly=()=>{
  const paragraphs=book.querySelector('.entry').children.map(p=>p.textContent);
  assert.match(paragraphs.at(-1),/마침내 우리는 바다의 신 포세이돈과 마주했다\.$/);
  const journal=[...paragraphs,book.querySelector('.pencil').textContent,book.innerHTML].join('\n');
  assert.doesNotMatch(journal,/마지막 기록|결말|poseidonEnding|줄이 터졌다|포세이돈은 바닷속|첫 돌진/);
  for(const line of PoseidonStory.speech)assert.equal(journal.includes(line),false);
  assert.equal(book.querySelector('.logScene').src,'eyes1');
  assert.ok(!calls.includes('god'));
 };
 open.onclick();
 verifyEncounterOnly();
 assert.equal(book.querySelector('.commonControls').hidden,true);
 assert.equal(book.querySelector('.logNav').querySelector('.next').disabled,false);
 assert.match(book.querySelector('.entry').children.map(p=>p.textContent).join(''),/붉은 불빛.*백옥/);
 assert.equal(book.querySelector('.logScene').src,'eyes1');
 const treasures=book.querySelector('.templeTreasures'),gear=treasures.querySelector('.gearList');
 assert.equal(treasures.hidden,false);
 assert.match(book.querySelector('.pencil').textContent,/첫 번째부터 세 번째까지.*포세이돈의 장비/);
 const treasureText=book.innerHTML.split('<details class="templeTreasures" hidden>')[1].split('</details>')[0];
 assert.match(treasureText,/백옥빛 물고기를 낚으면 세 장비 중 최대 한 개/);
 assert.ok(!treasureText.includes(RPG.poseidonGearChance*100+'%'));
 assert.ok(RPG.poseidonBlessing&&book.innerHTML.includes(RPG.poseidonBlessing));
 treasures.open=true;treasures.ontoggle();
 assert.equal(gear.childElementCount,3);
 gear.children.forEach((row,i)=>{
  const key=RPG.poseidonGear[i],item=RPG.goods[key];
  assert.equal(row.children[0].src,'art/'+key);
  assert.ok(row.children[1].textContent.includes(item.name));
  assert.equal(row.children[2].textContent,item.effect);
 });
 assert.deepEqual(calls,['eyes1']);
 hero.poseidonEncountered=true;open.onclick();
 verifyEncounterOnly();
 assert.deepEqual(calls,['eyes1']);
 spot.value='darkSea';open.onclick();
 assert.equal(treasures.hidden,true);assert.equal(treasures.open,false);
 spot.value='descendantsSea';open.onclick();
 const recipes=book.querySelector('.islandRecipes');
 assert.equal(recipes.hidden,false);assert.equal(treasures.hidden,true);
 recipes.open=true;recipes.ontoggle();
 assert.deepEqual(recipes.querySelector('.gearList').children.map(row=>row.children[0].src),
   ['rpg/island/fusionRod.webp','rpg/island/fusionReel.webp','rpg/island/scholarJig.webp']);
 spot.value=point;open.onclick();
 verifyEncounterOnly();
 assert.equal(recipes.hidden,true);assert.equal(treasures.open,false);
 treasures.open=true;treasures.ontoggle();
 assert.equal(gear.childElementCount,3);
 assert.equal(book.querySelector('.logScene').src,'eyes1');
});
