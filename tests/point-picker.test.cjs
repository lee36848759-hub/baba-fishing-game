const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const picker=vm.runInNewContext(read('rpg/points/picker.js')+';PointPicker',{
 document:{getElementById:()=>null}
});
const select=read('index.html').match(/<select id="location".*?<\/select>/s)[0];
const points=[...select.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]
 .map(([,value,label],i)=>picker.describe({value,textContent:String(i+1).padStart(2,'0')+'. '+label}));

test('point chapters match game levels, including Ghost Island at the end of chapter 1',()=>{
 const model=read('rpg/model.js');
 const levels=vm.runInNewContext(model.slice(model.indexOf('const healthPointLevels='),model.indexOf('const cursedPoint='))+';pointLevels');
 for(const point of points){
  assert.equal(point.level,levels[point.key],point.key);
  assert.equal(point.chapter,levels[point.key]<=100?1:2,point.key);
 }
 const island=points.find(p=>p.key==='ghostIsland');
 assert.equal(island.level,100);
 assert.equal(island.chapter,1);
});
test('the level of the destination determines the chapter regardless of order or star count',()=>{
 for(const [level,chapter] of [[101,2],[100,1],[200,2],[99,1]]){
  const point=picker.describe({value:'next',textContent:'01. 다음 항구 · Lv.'+level});
  assert.equal(point.title,'01. 다음 항구');
  assert.equal(point.chapter,chapter);
 }
});
test('the picker preserves numbers, ratings, fishing levels and extra conditions',()=>{
 const byKey=key=>points.find(p=>p.key===key);
 assert.equal(byKey('fishing').title,'01. 낚시터');
 assert.equal(byKey('fishing').level,1);
 assert.equal(byKey('dreamIsland').detail,'심해');
 assert.equal(byKey('blackRoad').level,85);
 assert.equal(byKey('blackRoad').detail,'몽환섬지기 포획');
 assert.equal(byKey('blackRoad').stars,'★★★★★★★');
 const science=byKey('scientistIsland');
 assert.equal(science.title,'24. 과학자들의 섬');
 assert.equal(science.level,160);
 assert.equal(science.chapter,2);
 assert.match(science.detail,/메가급 이상 합성어 60종.*울트라급 포식왕 모비돈/);
 const volcano=byKey('volcanoIsland');
 assert.equal(volcano.title,'25. 화산섬의 비밀');
 assert.equal(volcano.level,175);
 assert.equal(volcano.chapter,2);
 assert.match(volcano.detail,/60종.*화산왕 이그니온/);
 const harbor=byKey('tradeHarbor');
 assert.equal(harbor.title,'26. 거대 무역항');
 assert.equal(harbor.level,183);
 assert.equal(harbor.chapter,2);
 assert.match(harbor.detail,/챔피언급 이상 20종.*선원 3명.*로빈슨/);
 const nasr=byKey('nasrSea');
 assert.equal(nasr.title,'28. 빈 나스르의 부탁');
 assert.equal(nasr.level,191);
 assert.equal(nasr.chapter,2);
 assert.match(nasr.detail,/챔피언급 50종.*울트라급 자하크/);
 assert.equal(byKey('lostSouls').title,'29. 잃어버린 영혼');
 assert.equal(byKey('lostSouls').level,195);
 assert.equal(byKey('homecoming').title,'30. 집으로');
 assert.equal(byKey('homecoming').level,199);
 const canal=byKey('knightCanal');
 assert.equal(canal.title,'27. 타락한 기사들의 쉼터');
 assert.equal(canal.level,188);
 assert.equal(canal.chapter,2);
 assert.match(canal.detail,/메가급 이상.*30종.*울트라급 거대 바다뱀/);
});

test('a new player can visit every destination and read each corresponding log without starting a trip',async()=>{
 const RPG=vm.runInNewContext(read('rpg/model.js')+';RPG');
 const state=RPG.fresh();RPG.command(state,'create','nami');
 const BABA={shopState:()=>state,hero:()=>RPG.current(state),shopImage:key=>key+'.webp'};
 const before=JSON.stringify(state);
 class Element {
  children=[];nodes={};events={};dataset={};style={setProperty(){}};classList={toggle(){},add(){},contains(){return false}};
  addEventListener(name,fn){(this.events[name]??=[]).push(fn)}
  dispatchEvent(evt){for(const fn of this.events[evt.type]||[])fn(evt)}
  append(...items){this.children.push(...items)}
  prepend(...items){this.children.unshift(...items)}
  replaceChildren(...items){this.children=items}
  after(el){ids[el.id]=el}
  get childElementCount(){return this.children.length}
  get options(){return this.children.flatMap(el=>el.children)}
  get selectedIndex(){return this.options.findIndex(o=>o.value===this.value)}
  set selectedIndex(i){this.value=this.options[i]?.value}
  get length(){return this.options.length}
  querySelector(q){return this.nodes[q]??=new Element()}
  querySelectorAll(q){return q==='[role="tab"]'?tabs:this.children}
  setAttribute(k,v){this[k]=v}
  getAttribute(k){return this[k]}
  removeAttribute(k){delete this[k]}
  focus(){} closest(){return this}
  showModal(){this.open=true}
  close(){this.open=false;this.dispatchEvent(new Event('close'))}
  getContext(){return {}}
  toDataURL(){return 'data:image/webp'}
 }
 const ids={},byId=id=>ids[id]??=new Element();
 const tabs=['one','two'].map(id=>Object.assign(new Element(),{'aria-controls':id}));
 const spot=byId('location'),book=new Element();
 spot.append({children:points.map(p=>({value:p.key,textContent:p.label}))});
 spot.selectedIndex=0;
 const document={getElementById:byId,head:new Element(),body:new Element(),querySelector:byId,
  createTextNode:text=>text,createElement:tag=>tag==='dialog'?book:new Element()};
 const previews=[];
 const GlacierTailor={portrait:(...args)=>new Promise(resolve=>previews.push({args,resolve}))};
 const context=vm.createContext({RPG,BABA,GlacierTailor,document,Event,Image:class{},window:new Element(),BabaDialog:{picker(){}},
  Option:class{constructor(label,key){this.textContent=label;this.value=key}},
  GlacierCombat:{limits:'30초'},DarkSea:{draw(){}},PoseidonSea:{draw(){}},DarkTrial:{ultraChance:.0125}});
 // Assemble the same native drop catalog used by the page, including the
 // non-enumerable homecoming school and the actual in-game effect formatter.
 const html=read('index.html');
 for(const [,file] of html.matchAll(/<script src="(rpg\/(?:fish|fish-labels|\w+\/species|dark\/engine|poseidon\/chain|port\/sources)\.js)/g)){
  vm.runInContext(read(file),context,{filename:file});
 }
 context.locationNames=Object.fromEntries(points.map(p=>[p.key,p.title]));
 vm.runInContext(html.match(/function gearEffect\(id,count=1\)\{[\s\S]*?\n \}/)[0],context);
 BABA.gearEffect=context.gearEffect;
 vm.runInContext(html.split('\n').find(line=>line.includes('BABA.shopGuide=setupShopSources(')),context);
 const first=new Map();
 for(const file of ['rpg/harbor/duel.js','rpg/points/picker.js','rpg/gate/logbook.js'])vm.runInContext(read(file),context);
 const page=book.querySelector('select'),nav=book.querySelector('.logNav');
 assert.equal(page.length,points.length);
 assert.deepEqual(page.options.map(o=>o.value),points.map(p=>p.key));
 for(const p of points){
  BABA.showBungman(p.key);
  const banner=ids.bungmanNews.children[0];
  assert.equal(banner.querySelector('.bungmanPlace').textContent,p.title);
  assert.match(banner['aria-label'],p.key==='kuwaIsland'?/지그 1개 사용.*판매가 2배/:/출조 횟수 차감 없음.*판매가 2배/);
  ids.choosePoint.dispatchEvent(new Event('click'));
  const panel=p.chapter===1?ids.one:ids.two;
  const row=panel.children.find(el=>el.value===p.key);
  assert.equal(row['aria-describedby'],'bungmanShortcut');
  BABA.showBungman(null);
  assert.equal(ids.bungmanNews.children.length,0);
  assert.equal(row['aria-label'].includes('둘러보기'),p.level>1,p.key);
  panel.dispatchEvent({type:'click',target:row});
  assert.equal(spot.value,p.key,p.key);
  ids.openLogbook.onclick();
  assert.equal(page.value,p.key,p.key);
  assert.ok(book.querySelector('.entry').children.length,p.key);
  assert.ok(book.querySelector('.logScene').src,p.key);
  const loot=book.querySelector('.logLoot'),body=loot.querySelector('.lootBody');
  assert.equal(loot.hidden,false);
  loot.open=true;loot.ontoggle();
  for(const card of body.children.filter(el=>el.dataset.item)){
   const id=card.dataset.item,copy=card.children.at(-1);
   assert.equal(card.children[0].src,id==='gemPouch'?'rpg/ghost/gemPouch.webp?v=paint-2':BABA.shopImage(id));
   assert.ok(!first.has(id),'duplicate description for '+id);
   first.set(id,p.key);
   const effect=copy.children.at(-1).textContent;
   assert.ok(effect&&!/undefined|NaN/.test(effect),id);
   const item=BABA.shopGuide.entries.get(id);
   if(item){
    assert.equal(effect,item.effect,id);
    if(item.group!=='part')assert.equal(copy.children[0].children[0].textContent,'Lv.'+item.level,id);
   }
  }
  if(p.key==='deep'){
   const refs=body.children.find(el=>el.className==='lootRefs');
   refs.children.find(el=>el.dataset.source==='rocks').onclick();
   assert.equal(page.value,'rocks');
   assert.equal(spot.value,'deep');
   assert.equal(loot.open,true);
   page.value=p.key;page.onchange();
  }
  if(p.key==='nasrSea')assert.equal(loot.querySelector('summary span').textContent,'드랍 없음');
  const nasr=book.querySelector('.nasrRewards');
  assert.equal(nasr.hidden,p.key!=='nasrSea');
  if(p.key==='nasrSea'){
   assert.match(row['aria-label'],/울트라급 자하크.*현상금/);
   assert.match(book.querySelector('.pencil').textContent,/Lv.191.*50종.*자하크.*드롭되지/);
   assert.equal(book.querySelector('.logScene').src,'rpg/nasr/prince.webp');
   nasr.open=true;nasr.ontoggle();
   const reward=nasr.querySelector('.gearList').children[0];
   assert.equal(reward.children[0].src,'nasrNecklace.webp');
   assert.match(reward.children[2].textContent,/신의 가호/);
  }
  const souls=book.querySelector('.soulRewards');
  assert.equal(souls.hidden,p.key!=='lostSouls');
  if(p.key==='lostSouls'){
   assert.ok(row.children[0].style.background.includes('rpg/souls/sky.webp'));
   assert.match(book.querySelector('.pencil').textContent,/Lv.195.*60종.*울트라급/);
   assert.match(book.querySelector('.pencil').textContent,/천사의 묵주.*2%/);
   assert.equal(book.querySelector('.logScene').src,'rpg/souls/sky.webp');
   assert.equal(previews.length,0);
   const gallery=souls.querySelector('.soulGallery'),current=BABA.hero;
   for(const selected of [...Object.keys(RPG.heroes),null]){
    BABA.hero=()=>selected?{hero:selected}:null;
    souls.open=true;souls.ontoggle();
    const hero=selected||'nami';
    assert.deepEqual(previews.map(p=>p.args),[
     [hero,'rpg/front/'+hero+'.webp?v=grip2',true,'souls'],
     [hero,'rpg/art/'+hero+'.webp',false,'souls']
    ]);
    previews.splice(0).forEach(job=>job.resolve('painted-'+job.args[1]));
    await Promise.resolve();
    assert.deepEqual(gallery.children.map(f=>f.children[0].src),[
     'painted-rpg/front/'+hero+'.webp?v=grip2','painted-rpg/art/'+hero+'.webp'
    ]);
    assert.deepEqual(gallery.children.map(f=>f.children[1].textContent),
     ['앞모습','뒷모습'].map(side=>RPG.heroes[hero][0]+' · '+side));
    souls.open=false;souls.ontoggle();
   }
   BABA.hero=current;
   assert.deepEqual(souls.querySelector('.gearList').children.map(row=>row.children[0].src),
    ['soulHat.webp','soulShirt.webp','soulPants.webp','soulBoots.webp']);
  }
  if(p.key==='homecoming'){
   assert.ok(row.children[0].style.background.includes('rpg/scene-hd/fishing.webp'));
   assert.equal(book.querySelector('.logScene').src,'rpg/scene-hd/fishing.webp');
   assert.match(book.querySelector('.pencil').textContent,/Lv.199.*원래 포인트/);
   assert.match(book.querySelector('.pencil').textContent,/Lv.200.*마스터.*하루 한 번/);
  }
  const canal=book.querySelector('.canalRewards');
  assert.equal(canal.hidden,p.key!=='knightCanal');
  if(p.key==='knightCanal'){
   assert.match(row['aria-label'],/메가급 이상 30종.*울트라급 거대 바다뱀.*가죽조각 0개.*수문 닫힘/);
   assert.ok(row.children[0].style.background.includes('rpg/canal/canal.webp'));
   assert.equal(book.querySelector('.logScene').src,'rpg/canal/canal.webp');
   const story=book.querySelector('.entry').children.map(e=>e.textContent).join('');
   assert.match(story,/회색 벽돌.*해협.*조드.*통행료 1억 코인.*못 지나가지.*거대 바다뱀/);
   assert.doesNotMatch(story,/수문을 올렸다/);
   const hint=book.querySelector('.pencil').textContent;
   assert.match(hint,/Lv\.188.*30종.*메가급 이상.*울트라급 거대 바다뱀/);
   assert.match(hint,/통행료는 받지 않습니다/);
   assert.match(hint,/6% 확률로 데스, 15% 확률로 속박/);
   assert.doesNotMatch(hint,/스턴 25%|25% 확률로 스턴/);
   assert.match(hint,/가죽조각 1개.*바다뱀의 가죽벨트.*가죽조각 5개.*100,000코인/);
   canal.open=true;canal.ontoggle();
   const gear=canal.querySelector('.gearList').children;
   assert.equal(gear.length,4);
   for(const key of ['pearlNecklace','ancientKnightRing','overlordHelm','serpentBelt']){
    const [,name,effect]=gear.find(row=>row.children[0].src==='rpg/canal/'+key+'.webp').children;
    assert.ok(name.textContent.includes(RPG.canalItems[key].name));
    assert.equal(effect.textContent,RPG.canalItems[key].options);
    assert.match(effect.textContent,/\d+~\d+/);
   }
  }
  if(p.key==='egghead'){
   assert.equal(p.level,55);
   assert.match(p.title,/\. 로봇섬$/);
   assert.equal(page.options[page.selectedIndex].textContent,p.label);
   assert.match(book.querySelector('.entry').children[0].textContent,/‘로봇섬’/);
   assert.match(book.querySelector('.pencil').textContent,/로봇섬.*전동 세트/);
  }
  if(p.key==='kuwaIsland')assert.match(book.querySelector('.pencil').textContent,/출조권 1장.*쿠와 지그 2개/);
  if(p.key==='scientistIsland'){
   assert.match(row['aria-label'],/메가급 이상 합성어 60종.*울트라급 포식왕 모비돈.*기계 심장 0개/);
   assert.ok(row.children[0].style.background.includes('rpg/scientist/island.webp'));
   assert.equal(book.querySelector('.logScene').src,'rpg/scientist/island.webp');
   assert.match(book.querySelector('.pencil').textContent,/울트라급.*100%.*기계 심장.*모비돈의 심장 릴/);
  }
  if(p.key==='tradeHarbor'){
   assert.ok(row.children[0].style.background.includes('rpg/harbor/harbor.webp'));
   assert.equal(book.querySelector('.logScene').src,'rpg/harbor/harbor.webp');
   const story=book.querySelector('.entry').children.map(e=>e.textContent).join('');
   assert.match(story,/고향으로 가는 길.*미스터 로빈슨.*나를 이기면 알려 주지/);
   assert.doesNotMatch(story,/작은 만/);
   assert.match(book.querySelector('.pencil').textContent,/Lv\.183.*20종.*출조 1회[\s\S]*메가급[\s\S]*일반급 선원[\s\S]*챔피언급 로빈슨[\s\S]*스턴.*데스.*카운터 무효/);
   const rewards=book.querySelector('.harborRewards');
   assert.equal(rewards.hidden,false);
   rewards.open=true;rewards.ontoggle();
   const [image,gearName,effect]=rewards.querySelector('.gearList').children[0].children;
   assert.equal(image.src,BABA.shopImage('robinsonBelt'));
   assert.match(gearName.textContent,/로빈슨의 벨트.*183/);
   assert.match(effect.textContent,/선장의 반격/);
  }
  if(p.key==='volcanoIsland'){
   assert.match(row['aria-label'],/메가급 이상 붉은 어종 60종.*울트라급 화산왕 이그니온.*흑요석 0개.*망치 찾는 중/);
   assert.ok(row.children[0].style.background.includes('rpg/volcano/island.webp'));
   assert.equal(book.querySelector('.logScene').src,'rpg/volcano/island.webp');
   const story=book.querySelector('.entry').children.map(p=>p.textContent).join(' ');
   assert.match(story,/용암.*귤밭.*물고기.*붉.*대장장이.*망치.*화산왕 이그니온/);
   const hint=book.querySelector('.pencil').textContent;
   assert.match(hint,/Lv\.175.*60종.*메가급 이상.*울트라급 화산왕 이그니온/);
   assert.match(hint,/대장장이의 잃어버린 망치.*영구 개방.*6%.*이그니온.*24%.*60번째/);
   assert.match(hint,/흑요석.*처음부터.*50%.*보스.*3개.*쌍걸이/);
   assert.match(hint,/흑요석 로드 제작.*흑요석 20개.*200,000코인/);
   assert.match(hint,/망치 찾는 중.*0 \/ 60회/);
  }
  const rewards=book.querySelector('.witchRewards');
  assert.equal(rewards.hidden,p.key!=='witchIsland');
  if(p.key==='witchIsland'){
   assert.equal(p.level,150);
   assert.match(row['aria-label'],/보스 19종.*정수 0개.*의류 조각 0개/);
   assert.ok(row.children[0].style.background.includes('rpg/witch/island.webp'));
   assert.equal(book.querySelector('.logScene').src,'rpg/witch/island.webp');
   assert.ok(book.querySelector('.entry').children.some(el=>el.src==='rpg/witch/house.webp'));
   assert.match(book.querySelector('.pencil').textContent,/보스 19종.*100%.*마녀의 의류 조각 1개/);
   rewards.open=true;rewards.ontoggle();
   const gear=rewards.querySelector('.gearList').children;
   assert.equal(gear.length,3);
   for(const key of ['seriOrb','witchHat','witchCloak']){
    const [,name,effect]=gear.find(row=>row.children[0].src===BABA.shopImage(key)).children;
    assert.ok(name.textContent.includes(RPG.goods[key].name));
    assert.match(effect.textContent,key==='seriOrb'?/정수 100개/:/정수 30개/);
    if(key!=='seriOrb')assert.match(effect.textContent,/조각 10개/);
   }
  }
  book.close();
 }
 for(const item of BABA.shopGuide.entries.values()){
  const point=points.find(p=>item.points.includes(p.key));
  if(point)assert.equal(first.get(item.id),point.key,item.id);
 }
 for(const [id,key] of Object.entries({christopherRing:'fishing',papaPass:'fishing',cursedRing:'rocks',coinBag:'scylla',
  electricRod:'egghead',electricReel:'egghead',knightReel:'kingdom',royalRod:'sunkenGate',gemPouch:'ghostIsland',polarSeal:'homecoming'})){
  assert.equal(first.get(id),key,id);
 }
 assert.equal(first.size,BABA.shopGuide.entries.size+3);
 ids.openLogbook.onclick();
 assert.equal(page.value,'homecoming');
 assert.equal(nav.querySelector('.next').disabled,true);
 nav.querySelector('.prev').onclick();assert.equal(page.value,'lostSouls');
 nav.querySelector('.prev').onclick();assert.equal(page.value,'nasrSea');
 nav.querySelector('.prev').onclick();assert.equal(page.value,'knightCanal');
 nav.querySelector('.prev').onclick();assert.equal(page.value,'tradeHarbor');
 assert.equal(book.querySelector('.canalRewards').hidden,true);
 nav.querySelector('.prev').onclick();assert.equal(page.value,'volcanoIsland');
 assert.equal(book.querySelector('.harborRewards').hidden,true);
 nav.querySelector('.prev').onclick();assert.equal(page.value,'scientistIsland');
 nav.querySelector('.prev').onclick();assert.equal(page.value,'witchIsland');
 assert.equal(book.querySelector('.witchRewards').hidden,false);
 nav.querySelector('.prev').onclick();assert.equal(page.value,'oceanLight');
 assert.equal(book.querySelector('.witchRewards').hidden,true);
 nav.querySelector('.prev').onclick();assert.equal(page.value,'kuwaIsland');
 nav.querySelector('.prev').onclick();assert.equal(page.value,'glacierRoad');
 nav.querySelector('.next').onclick();assert.equal(page.value,'kuwaIsland');
 assert.equal(spot.value,'homecoming');
 book.close();
 assert.equal(JSON.stringify(state),before);
 BABA.hero().xp=RPG.xpForLevel(149);
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.match(ids.two.children.find(row=>row.value==='witchIsland')['aria-label'],/둘러보기/);
 ids.pointPicker.close();
 BABA.hero().xp=RPG.xpForLevel(150);
 ids.choosePoint.dispatchEvent(new Event('click'));
 const locked=()=>[...ids.one.children,...ids.two.children].filter(row=>row['aria-label'].includes('둘러보기')).map(row=>row.value);
 assert.deepEqual(locked(),['blackRoad','crystalCastle','scientistIsland','volcanoIsland','tradeHarbor','knightCanal','nasrSea','lostSouls','homecoming']);
 ids.pointPicker.close();
 BABA.hero().xp=RPG.xpForLevel(159);
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.deepEqual(locked(),['blackRoad','crystalCastle','scientistIsland','volcanoIsland','tradeHarbor','knightCanal','nasrSea','lostSouls','homecoming']);
 ids.pointPicker.close();
 BABA.hero().xp=RPG.xpForLevel(160);
 BABA.hero().bag.machineHeart=2;
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.deepEqual(locked(),['blackRoad','crystalCastle','volcanoIsland','tradeHarbor','knightCanal','nasrSea','lostSouls','homecoming']);
 assert.match(ids.two.children.find(row=>row.value==='scientistIsland')['aria-label'],/낚시 Lv\.160.*기계 심장 2개/);
 ids.pointPicker.close();
 BABA.hero().xp=RPG.xpForLevel(174);
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.deepEqual(locked(),['blackRoad','crystalCastle','volcanoIsland','tradeHarbor','knightCanal','nasrSea','lostSouls','homecoming']);
 ids.pointPicker.close();
 BABA.hero().xp=RPG.xpForLevel(175);
 BABA.hero().bag.obsidian=9;
 state.smithHammerMisses=59;
 const volcano=()=>ids.two.children.find(row=>row.value==='volcanoIsland')['aria-label'];
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.deepEqual(locked(),['blackRoad','crystalCastle','tradeHarbor','knightCanal','nasrSea','lostSouls','homecoming']);
 spot.value='volcanoIsland';
 assert.match(volcano(),/낚시 Lv\.175.*흑요석 9개.*망치 찾는 중/);
 ids.pointPicker.close();
 ids.openLogbook.onclick();
 assert.match(book.querySelector('.pencil').textContent,/망치 찾는 중.*59 \/ 60회/);
 assert.equal(book.querySelector('.keepsakes').children[0].src,'obsidian.webp');
 book.close();
 BABA.hero().bag.smithHammer=1;
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.match(volcano(),/흑요석 9개.*대장간 개방/);
 ids.pointPicker.close();
 ids.openLogbook.onclick();
 assert.match(book.querySelector('.pencil').textContent,/대장간 개방.*대장장이를 누르세요/);
 assert.doesNotMatch(book.querySelector('.pencil').textContent,/망치 찾는 중/);
 assert.equal(book.querySelector('.keepsakes').children[0].src,'smithHammer.webp');
 book.close();
 spot.value='tradeHarbor';
 BABA.hero().xp=RPG.xpForLevel(182);
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.deepEqual(locked(),['blackRoad','crystalCastle','tradeHarbor','knightCanal','nasrSea','lostSouls','homecoming']);
 ids.pointPicker.close();
 BABA.hero().xp=RPG.xpForLevel(183);
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.deepEqual(locked(),['blackRoad','crystalCastle','knightCanal','nasrSea','lostSouls','homecoming']);
 ids.pointPicker.close();
 BABA.hero().bag.robinsonMap=1;
 ids.openLogbook.onclick();
 const text=()=>book.querySelector('.entry').children.map(e=>e.textContent).join('');
 assert.doesNotMatch(text(),/작은 만/);
 book.close();
 BABA.hero().bag.robinsonCompass=1;
 const winnings=JSON.stringify(state);
 ids.openLogbook.onclick();
 assert.match(text(),/작은 만.*아마 너희 고향은 이쪽일 거야/);
 assert.match(book.querySelector('.pencil').textContent,/지도와 나침반을 모두 보관 중/);
 assert.equal(book.querySelector('.keepsakes').children.length,4);
 book.close();
 assert.equal(JSON.stringify(state),winnings);
 spot.value='knightCanal';
 BABA.hero().xp=RPG.xpForLevel(188)-1;
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.ok(locked().includes('knightCanal'));
 ids.pointPicker.close();
 BABA.hero().xp++;
 BABA.hero().bag.serpentLeather=5;
 state.canalUnlocked=true;
 const canalState=JSON.stringify(state);
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.deepEqual(locked(),['blackRoad','crystalCastle','nasrSea','lostSouls','homecoming']);
 assert.match(ids.two.children.find(row=>row.value==='knightCanal')['aria-label'],/낚시 Lv\.188.*가죽조각 5개.*수문 열림/);
 ids.pointPicker.close();
 ids.openLogbook.onclick();
 assert.match(text(),/수문을 올렸다/);
 assert.match(book.querySelector('.pencil').textContent,/수문이 열렸습니다[\s\S]*보유한 가죽조각 5개/);
 assert.equal(book.querySelector('.keepsakes').children[0].src,'serpentLeather.webp');
 book.close();
 assert.equal(JSON.stringify(state),canalState);
 spot.value='nasrSea';
 BABA.hero().xp=RPG.xpForLevel(191);
 ids.choosePoint.dispatchEvent(new Event('click'));
 assert.deepEqual(locked(),['blackRoad','crystalCastle','lostSouls','homecoming']);
 ids.pointPicker.close();
 BABA.hero().nasrQuest='claimed';
 ids.openLogbook.onclick();
 assert.match(text(),/마지막 한 명.*목걸이/);
 assert.match(book.querySelector('.pencil').textContent,/의뢰 완료/);
 book.close();
 const endLocks=()=>{
  ids.choosePoint.dispatchEvent(new Event('click'));
  const keys=locked().filter(k=>k==='lostSouls'||k==='homecoming');
  ids.pointPicker.close();
  return keys;
 };
 const hero=BABA.hero();
 hero.xp=RPG.xpForLevel(195);
 assert.deepEqual(endLocks(),['lostSouls','homecoming']);
 hero.wing='wisdom';
 delete hero.nasrQuest;
 assert.deepEqual(endLocks(),['lostSouls','homecoming']);
 hero.nasrQuest='claimed';
 assert.deepEqual(endLocks(),['homecoming']);
 hero.soulQuest='pending';spot.value='lostSouls';
 ids.openLogbook.onclick();
 assert.match(book.querySelector('.pencil').textContent,/묵주를 찾았습니다/);
 assert.doesNotMatch(text(),/돌아갈 곳|집으로 보내/);
 assert.equal(book.querySelector('.keepsakes').children[0].src,'angelRosary.webp');
 book.close();
 hero.xp=RPG.xpForLevel(199);
 assert.deepEqual(endLocks(),['homecoming']);
 hero.soulQuest='claimed';
 assert.deepEqual(endLocks(),[]);
 ids.openLogbook.onclick();
 assert.match(text(),/집으로 보내.*로빈슨.*나침반/);
 assert.equal(book.querySelector('.keepsakes').children.length,0);
 book.close();
 hero.xp=RPG.xpForLevel(200);hero.journalComplete=true;
 spot.value='homecoming';
 ids.openLogbook.onclick();
 assert.equal(book.querySelector('.keepsakes').children[0].src,'polarSeal.webp');
 book.close();
});

test('the two introductions and Michael’s exchange are bound to the current hero',async()=>{
 const RPG=vm.runInNewContext(read('rpg/model.js')+';RPG');
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const hero=RPG.current(state);
 Object.assign(hero,{xp:RPG.xpForLevel(199),nasrQuest:'claimed',wing:'wisdom'});
 const nodes={},stored=new Map();
 class Element{
  dataset={};children={};
  append(child){nodes[child.id]=child}
  setAttribute(){}
  querySelector(key){return this.children[key]??=new Element()}
  getContext(){return {}}
  focus(){}
  showModal(){this.open=true}
  close(){this.open=false}
  dispatchEvent(event){assert.equal(event.type,'change')}
 }
 const at=id=>nodes[id],document={getElementById:at,createElement:()=>new Element(),head:new Element(),body:new Element()};
 nodes.islandStage=new Element();
 nodes.location=Object.assign(new Element(),{value:'lostSouls'});
 let calls=0,refreshed=0;
 const BABA={hero:()=>RPG.current(state),api:async(action,params)=>{
  calls++;
  assert.equal(action,'rpg');assert.equal(params.op,'returnRosary');
  assert.equal(params.id,hero.hero);assert.equal(params.expectedHero,hero.hero);
  RPG.command(state,params.op,params.id);
 }};
 const scene=vm.runInNewContext(read('rpg/souls/scene.js')+';SoulsScene',{
  RPG,BABA,document,Event,crypto:{randomUUID:()=>String(calls)},matchMedia:()=>({matches:true}),
  requestAnimationFrame:()=>1,cancelAnimationFrame(){},localStorage:{getItem:key=>stored.get(key),setItem:(key,v)=>stored.set(key,v)}
 });
 scene.setup({member:()=>'member',refresh:()=>refreshed++});
 scene.sync('lostSouls',true);
 const tap=at('soulGuide'),dialog=at('soulStory'),next=dialog.querySelector('.next');
 assert.equal(tap.hidden,false);
 const cancelled=scene.introduce('lostSouls');
 assert.equal(dialog.open,true);dialog.oncancel({preventDefault(){}});
 assert.equal(await cancelled,false);
 const first=scene.introduce('lostSouls');
 dialog.querySelector('.later').onclick();
 assert.equal(await first,true);assert.equal(dialog.open,false);
 assert.equal(await scene.introduce('lostSouls'),true);
 assert.equal(calls,0);
 hero.soulQuest='pending';scene.sync('lostSouls',true);tap.onclick();
 assert.match(dialog.querySelector('[role=status]').textContent,/거대 무역항/);
 await next.onclick();assert.equal(calls,0);
 hero.bag.robinsonMap=1;hero.bag.robinsonCompass=1;
 tap.onclick();
 assert.equal(next.textContent,'묵주 돌려주기');
 await Promise.all([next.onclick(),next.onclick()]);
 assert.equal(calls,1);assert.equal(refreshed,1);assert.equal(hero.soulQuest,'claimed');
 assert.equal(RPG.canFinishJourney(hero),true);
 await next.onclick();
 assert.equal(nodes.location.value,'homecoming');
 const home=scene.introduce('homecoming');
 for(let i=0;i<3;i++)await next.onclick();
 assert.equal(await home,true);assert.equal(dialog.open,false);
 assert.equal(await scene.introduce('homecoming'),true);
 assert.equal(stored.size,2);
 RPG.command(state,'create','robin');
 const other=scene.introduce('lostSouls');
 assert.equal(dialog.open,true);dialog.oncancel({preventDefault(){}});
 assert.equal(await other,false);
 scene.sync('homecoming',false);assert.equal(tap.hidden,true);
});
