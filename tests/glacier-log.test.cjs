'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const RPG=vm.runInNewContext(read('rpg/model.js')+';RPG');
const point={value:'glacierRoad',textContent:'20. 빙하의 길 ★★★★★★★ · Lv.123'};

test('the ice road in chapter 2 opens at 123 without requiring a gate or a queen',()=>{
 const {lockFor,describe}=vm.runInNewContext(read('rpg/points/picker.js')+';PointPicker',{
  document:{getElementById:()=>null},RPG
 });
 const info=describe(point);
 assert.equal(info.chapter,2);
 assert.match(lockFor(info,{},null),/Lv.123/);
 const hero=x=>({xp:RPG.xpForLevel(x)});
 assert.match(lockFor(info,{crystalGateUnlocked:true},hero(122)),/Lv.123/);
 assert.equal(lockFor(info,{},hero(123)),'');
 assert.equal(lockFor(info,{},hero(200)),'');
 assert.match(lockFor({key:'crystalCastle'},{},hero(200)),/유리 고래/);
});

function voyage(storage=new Map()){
 const spot={value:point.value,options:[point,{value:'fishing',textContent:'낚시터'}]};
 class Element extends EventTarget{
  children=[];nodes=new Map();open=false;classList={add(){},remove(){}};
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
  showModal(){this.open=true}
  close(value){this.returnValue=value;this.open=false;this.dispatchEvent(new Event('close'))}
 }
 const book=new Element(),open=new Element();
 const document={head:new Element(),body:new Element(),getElementById:id=>id==='location'?spot:open,
  createElement:tag=>tag==='dialog'?book:new Element()};
 const BABA={shopState:()=>({}),shopImage:id=>'art/'+id,hero:()=>({bag:{}})};
 vm.runInNewContext(read('rpg/gate/logbook.js'),{
  RPG,BABA,document,BabaDialog:{picker(){}},Image:class{},Option:class{},DarkTrial:{ultraChance:RPG.ultraChance*2.5},
  window:{localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}}
 });
 return {book,open,spot,visit:BABA.glacierIntroduction};
}
test('intro can be cancelled and reread, continues once per member and exposes all gear',async()=>{
 const saved=new Map();
 const {book,open,spot,visit}=voyage(saved);
 const first=visit('A');
 assert.equal(book.open,true);
 assert.match(book.querySelector('.entry').children.map(p=>p.textContent).join(''),/북극성.*한기.*아침.*세 척.*어부 두 명/);
 assert.match(book.querySelector('.entry').children.at(-1).textContent,/30초.*고래.*1분.*줄은 감을 수.*방한복.*3분 안에/);
 const hint=book.querySelector('.pencil').textContent;
 assert.match(hint,/파이팅이 시작될 때마다.*0%로 초기화.*시간은 새로.*시간에 비례.*일반 어종은 30초.*보스는 60초.*최대 60% 감소/);
 assert.match(hint,/40%로 유지.*모든 조작이 가능/);
 assert.match(hint,/일반 어종과 보스 모두 파이팅 시작 후 3분이 지나면 실패/);
 assert.match(hint,/설원 방한복 네 부위.*결빙과 시간 제한이 사라/);
 assert.doesNotMatch(hint,/절반|멈춥니다|조작 불가/);
 book.close('');
 assert.equal(await first,false);
 assert.equal(saved.size,0);
 const again=visit('A');
 book.close('sail');
 assert.equal(await again,true);
 assert.equal(await voyage(saved).visit('A'),true);
 const other=visit('B');
 assert.equal(book.open,true);
 book.close('sail');
 await other;
 open.onclick();
 const section=book.querySelector('.glacierRewards');
 assert.equal(section.hidden,false);
 section.open=true;section.ontoggle();
 const cards=section.querySelector('.gearList').children;
 assert.deepEqual(cards.map(row=>row.children[0].src),[...RPG.glacierAccessories,...RPG.glacierRecipes].map(id=>'art/'+id));
 assert.ok(cards.every(row=>row.children[1].textContent.endsWith('Lv.123')&&row.children[2].textContent));
 assert.ok([...book.nodes.values()].some(e=>e.src==='rpg/glacier/voyage.webp'));
 book.close('');
 spot.value='fishing';open.onclick();
 assert.equal(section.hidden,true);
 assert.equal(section.open,false);
});

test('journal displays 50 polar fish then the two whales, counts distinct catches and shows the ice medal',()=>{
 const page=read('index.html');
 const section=(a,b)=>page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)));
 const options=[...section('<select id="location"','</select>').matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]
  .map(([,value,textContent])=>({value,textContent}));
 assert.equal(options.find(o=>o.value===point.value).textContent,'빙하의 길 ★★★★★★★ · Lv.123 · 일반 30초 · 보스 60초에 능력치 최대 −60% · 파이팅 3분 제한');
 const nodes={location:{options},journal:{},journalSpot:{value:'glacierRoad',add(){}},journalContent:{querySelectorAll:()=>[]}};
 const boot=['rpg/model.js','rpg/fish-labels.js','rpg/fish.js','rpg/glacier/species.js','rpg/glacier/fish-art.js','rpg/landing-fish.js','windmill/fish-art.js'];
 const ctx=vm.createContext({$:id=>nodes[id],BabaDialog:{picker(){}},Option:class{},Image:class{dataset={}},document:{createElement:()=>({})}});
 for(const file of boot)vm.runInContext(read(file),ctx,{filename:file});
 const view=vm.runInContext([
   section('const locationNames=', 'const officialRecordsKey='),
   section('function escapeRank(s){','async function refreshRank(){'),
   'const speciesData={};',section('const straitArt=', 'function caughtFish('),
   '({names:catalog.glacierRoad,show(data){journalData=data;renderJournal()}})'
 ].join('\n'),ctx);
 assert.equal(new Set(view.names).size,52);
 assert.deepEqual([...view.names.slice(-2)],['범고래','흰긴수염고래']);
 const caught=view.names.map(species=>({species,location:'glacierRoad'}));
 const data={nickname:'테스트',badges:[],roster:[],myRanks:{},totals:{}};
 view.show({...data,caught:[caught[0],caught[0],{...caught[1],location:'ghostIsland'}]});
 assert.match(nodes.journalContent.innerHTML,/빙하의 길 도감 · 1 \/ 52/);
 view.show({...data,caught,badges:['glacierRoad']});
 const cards=nodes.journalContent.innerHTML;
 assert.match(cards,/극해대구/);
 assert.match(cards,/에메랄드극해암치/);
 assert.doesNotMatch(cards,/북극|남극/);
 assert.match(cards,/빙하의 길 도감 · 52 \/ 52/);
 assert.match(cards,/❄️ .*빙하의 길 마스터 달성/);
 assert.equal((cards.match(/src="rpg\/glacier\/fish\/\d{2}\.webp/g)||[]).length,52);
 assert.doesNotMatch(cards,/미발견|undefined|대어 확률/);
});
