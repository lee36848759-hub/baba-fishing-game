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

test('the last point introduces the chain of champions without spoiling the first charge',()=>{
 const nodes={location:location(),spotName:{},spotBoss:{}};
 vm.runInNewContext(menu+section('function updateSpot(){','let surgeClock=')+'\nupdateSpot();',{
  $:key=>nodes[key],currentLocation:'fishing',canvas:{setAttribute(){}},BABA:{hero:()=>null},
  setStatusText:(node,text)=>{node.textContent=text}
 });
 assert.equal(nodes.location.options.at(-1).value,point);
 assert.equal(nodes.location.options[14].value,'darkSea');
 assert.match(nodes.location.options[15].textContent,/^16\. 포세이돈과의 조우 .*Lv\.99$/);
 assert.equal(nodes.spotName.textContent,'16. 포세이돈과의 조우');
 assert.match(nodes.spotBoss.textContent,/백옥빛.*60종.*챔피언 이상.*체력과 상태.*3마리.*연속/);
 assert.doesNotMatch(nodes.spotBoss.textContent,/장력|결말|첫 돌진|undefined/);
});

test('only the 60 ivory fish count toward the last journal badge and appear in the species rankings',()=>{
 const ranked=new Set(),choices=[];
 const nodes={location:location(),journal:{},journalSpot:{value:point,add:opt=>choices.push(opt.value)},
  journalContent:{querySelectorAll:()=>[]},speciesRank:{appendChild:opt=>ranked.add(opt.value)}};
 const ctx=vm.createContext({
  $:key=>nodes[key],Image:class{dataset={}},Option:class{constructor(label,value){this.value=value}},
  document:{createElement:()=>({})}
 });
 for(const file of ['rpg/model.js','rpg/fish.js','rpg/dark/species.js','rpg/dark/engine.js',
  'rpg/poseidon/species.js','rpg/poseidon/chain.js','rpg/landing-fish.js']){
  vm.runInContext(read(file),ctx,{filename:file});
 }
 const {names,show,getCatchImage,landingFishArt}=vm.runInContext([
  menu,section('function escapeRank(s){','async function refreshRank(){'),'const speciesData={};',
  section('const straitArt=', 'function caughtFish('),section('Object.keys(speciesData).sort()', 'for(const [opened,other]'),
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
 assert.doesNotMatch(content(),/미발견|대어 확률|undefined/);
 assert.equal(content().match(/src="data:image\/svg/g).length,60);
 for(const name of names){
  const image=getCatchImage(name,point);
  assert.equal(image.dataset.landingArt,point);
  assert.ok(landingFishArt[image.dataset.landingArt][0]>.9);
  assert.ok(content().includes(image.src),name);
 }
});

test('the sea god and the three lines appear only when the player deliberately opens the unlocked ending',()=>{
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
 vm.runInNewContext(read('rpg/gate/logbook.js'),{
  document,Image:class{},Option:class{},RPG:{healthPerPoint:4},BABA:{hero:()=>hero},
  PoseidonSea:{draw:(_ctx,_w,_h,_t,o)=>calls.push('eyes'+o.eyes)},
  SeaGod:{draw:()=>calls.push('god')},DarkSea:{draw:()=>calls.push('dark')}
 });
 const ending=book.querySelector('.poseidonEnding'),body=ending.querySelector('.entry');
 const expand=()=>{ending.open=true;ending.ontoggle()};
 open.onclick();
 assert.equal(ending.hidden,true);assert.equal(book.querySelector('.commonControls').hidden,true);
 assert.equal(book.querySelector('.logNav').querySelector('.next').disabled,true);
 assert.match(book.querySelector('.entry').children.map(p=>p.textContent).join(''),/붉은 불빛.*백옥/);
 assert.equal(book.querySelector('.logScene').src,'eyes1');
 expand();
 assert.equal(body.childElementCount,0);
 hero.poseidonEncountered=true;open.onclick();
 assert.equal(ending.hidden,false);assert.equal(ending.open,false);
 assert.deepEqual(calls,['eyes1']);
 expand();
 assert.deepEqual(calls,['eyes1','eyes0','god']);
 assert.equal(body.children.find(e=>e.textContent?.includes('어리석은')).textContent,
  '어리석은 인간이여.\n신을 이길 수 있을 거라 생각했냐?\n너희는 신을 이길 수 없다.');
 assert.match(body.children.map(p=>p.textContent).join(''),/처음으로 돌진.*줄이 터졌다.*사라졌다/s);
 spot.value='darkSea';open.onclick();
 assert.equal(ending.hidden,true);assert.equal(body.childElementCount,0);
 spot.value=point;open.onclick();
 assert.equal(ending.open,false);assert.equal(body.childElementCount,0);
 assert.equal(book.querySelector('.logScene').src,'eyes1');
});
