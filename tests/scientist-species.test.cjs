'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const option={value:'scientistIsland',textContent:'과학자들의 섬 ★★★★★★★ · Lv.160 · 메가급 이상'};

test('the island catalogue preserves specimen numbers, Korean labels and server profiles',()=>{
 const pools={waters:{},profiles:{}};
 const rows=vm.runInNewContext(read('rpg/scientist/species.js')+'\nscientistSpecies',pools);
 const display=vm.runInNewContext(read('rpg/fish-labels.js')+'\nfishDisplayName');
 const names=['포식왕 모비돈',...[
  '톱날철갑상어 망치날개상어 붉은돛백상어 쌍꼬리청상어 가시턱뱀상어 등불악상어 낫꼬리망치상어 황금비늘톱상어 전격이빨상어 칠성갑옷상어',
  '망치머리곰치 톱코전격장어 붉은날개곰치 철갑독장어 쌍머리심해곰치 등불이빨장어 칼날꼬리곰치 가시복뱀장어 창턱바다장어 검은돛곰치',
  '백상턱가오리 쌍독침가오리 망치눈전기가오리 톱날날개가오리 철갑방패가오리 등불심해가오리 창코독가오리 붉은가시가오리 갈퀴꼬리가오리 사익비행가오리',
  '톱코참다랑어 철갑황새치 쌍돛청새치 백상턱다랑어 망치머리돛새치 전격창새치 가시등참다랑어 사익황다랑어 낫꼬리흑새치 붉은이빨새치',
  '망치머리가시복 톱날독복 철갑돌돔 백상턱참돔 등불가시복 날개독가시돔 쌍꼬리황금복 전격돌돔 창코갑옷복 붉은돛강담돔',
  '삼두심해아귀 칠성흡혈아귀 쌍등불악귀어 철갑송곳니어 망치눈유령어 톱날심해룡 전격등불아귀 사안괴물곰치 삼중턱악마어 백골갑옷산갈치'
 ].flatMap(group=>group.split(' '))];
 assert.deepEqual([...pools.waters.scientistIsland],names);
 assert.equal(rows.length,61);
 assert.equal(new Set(rows.map(row=>row.observation)).size,61);
 assert.match(rows[0].parts,/향유고래.*수평 꼬리.*메갈로돈.*턱.*등지느러미/);
 assert.equal(rows[1].parts,'톱상어 머리 + 철갑상어 몸통 + 참치 꼬리');
 assert.equal(rows[60].parts,'노출된 상어 골격 + 철갑 골판 + 산갈치 몸통');
 for(const [i,row] of rows.entries()){
  assert.equal(row.name,names[i]);
  assert.equal(display(row.name),names[i]);
  assert.equal(row.portrait,i);
  assert.equal(row.number,String(i).padStart(3,'0'));
  assert.equal(row.boss,i===0);
  assert.ok(row.parts&&row.observation&&row.note.includes(row.parts)&&row.note.includes(row.observation));
  const [min,max,light,heavy]=pools.profiles[row.name];
  assert.equal(min,row.minCm);
  assert.equal(max,row.maxCm);
  assert.ok(min>0&&max>min&&light>0&&heavy>light&&row.power>0);
 }
});

test('No.000 to No.060 have separate WebP portraits, including the boss',()=>{
 const rows=vm.runInNewContext(read('rpg/scientist/species.js')+'\nscientistSpecies',{waters:{},profiles:{}});
 const seen=new Set();
 for(const {name,number} of rows){
  const image=fs.readFileSync(path.join(__dirname,'../rpg/scientist/fish',number+'.webp'));
  assert.equal(image.toString('ascii',8,12),'WEBP',name);
  const hash=createHash('sha256').update(image).digest('hex');
  assert.ok(!seen.has(hash),'Repeated portrait for '+name);
  seen.add(hash);
 }
});

test('the landing line follows a visible jaw on every stitched fish instead of the dorsal fin',async()=>{
 const page=read('index.html');
 const register=page.slice(page.indexOf('if(waters.scientistIsland&&'),page.indexOf('if(waters.glacierRoad&&typeof GlacierFish'));
 const {waters,poses,paths}=vm.runInNewContext([
  read('rpg/scientist/species.js'),read('rpg/landing-fish.js'),register,
  '({waters,poses:landingFishArt,paths:catchArtSources})'
 ].join('\n'),{waters:{},profiles:{},speciesData:{},catchArtSources:{}});
 let canvas;
 try{canvas=require('@napi-rs/canvas')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
 for(const name of waters.scientistIsland){
  const pathKey=paths[name],[x,y,angle,span]=poses[pathKey];
  assert.ok(x>.64&&x<1&&y>0&&y<1,name);
  assert.ok(angle>=250&&angle<=285&&span>.9&&span<1.1,name);
  if(name==='포식왕 모비돈')assert.ok(x>.95&&Math.abs(y-.45)<.025);
  if(!canvas)continue;
  const img=await canvas.loadImage(path.join(__dirname,'..',pathKey));
  const c=canvas.createCanvas(img.width,img.height).getContext('2d');
  c.drawImage(img,0,0);
  const pixel=c.getImageData(Math.floor(x*img.width),Math.floor(y*img.height),1,1);
  assert.ok(pixel.data[3]>180,name+' mouth must touch the hook');
 }
});

test('scientist island is in chapter two, with the same Lv.160 lock in picker and model',()=>{
 const document={getElementById:()=>null};
 const picker=vm.runInNewContext(read('rpg/points/picker.js')+'\nPointPicker',{RPG,document});
 const point=picker.describe(option);
 assert.equal(point.chapter,2);
 assert.equal(point.title,'과학자들의 섬');
 for(const level of [159,160]){
  const hero={xp:RPG.xpForLevel(level)};
  const lock=picker.lockFor(point,{},hero);
  assert.equal(lock,level<160?'Lv.160부터 낚시 가능':'');
  assert.equal(!!RPG.pointLevelLock(hero,point.key),level<160);
 }
});

test('voyage log describes Mobidon, live recipe costs and a collected heart',()=>{
 class Element{
  nodes=new Map();children=[];
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  querySelector(key){
   if(!this.nodes.has(key))this.nodes.set(key,new Element());
   return this.nodes.get(key);
  }
  get childElementCount(){return this.children.length}
  get selectedIndex(){return this.value===option.value?0:-1}
  setAttribute(){}
  showModal(){}
 }
 const book=new Element(),open={},spot={value:option.value,options:[option]};
 const document={head:new Element(),body:new Element(),getElementById:id=>id==='location'?spot:open,
  createTextNode:text=>text,createElement:tag=>tag==='dialog'?book:new Element()};
 const hero={bag:{}};
 const BABA={hero:()=>hero,shopState:()=>({}),shopImage:id=>'art/'+id};
 vm.runInNewContext(read('rpg/gate/logbook.js'),{document,BabaDialog:{picker(){}},Image:class{},Option:class{},RPG,BABA});
 open.onclick();
 assert.equal(book.querySelector('.logScene').src,'rpg/scientist/island.webp');
 assert.match(book.querySelector('.entry').children.map(p=>p.textContent).join(''),/No\.000 포식왕 모비돈/);
 const hint=book.querySelector('.pencil').textContent;
 assert.match(hint,/Lv\.160.*60종.*메가급 이상.*울트라급.*100%.*기계 심장/);
 assert.ok(hint.includes(RPG.epicEquipment.mobidonReel.name));
 assert.ok(hint.includes(RPG.mobidonCraftCost.toLocaleString('ko-KR')+'코인'));
 for(const [id,n] of Object.entries(RPG.mobidonRecipe))assert.ok(hint.includes(RPG.goods[id].name+' '+n+'개'));
 const keepsakes=book.querySelector('.keepsakes');
 assert.equal(keepsakes.children.length,0);
 hero.bag.machineHeart=1;
 open.onclick();
 assert.equal(keepsakes.children[0].src,'art/machineHeart');
});
