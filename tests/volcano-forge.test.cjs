'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..','rpg',file),'utf8');
const script=new vm.Script(['model.js','fish.js','volcano/species.js','volcano/forge.js'].map(read).join('\n')+
 '\n;({RPG,waters,profiles,VolcanoForge})');
function shore(){
 const nodes={},jobs=[],replies=new Map(),results=[],bag=new Map();
 function node(){
  return {children:[],style:{setProperty(key,val){this[key]=val}},classList:{toggle(){}},
   setAttribute(k,v){this[k]=v},focus(){},scrollIntoView(){},addEventListener(event,fn){this[event]=fn},
   append(child){this.children.push(child);if(child.id)nodes[child.id]=child},
   before(child){this.append(child)},showModal(){this.open=true},close(){this.open=false},
   set innerHTML(s){for(const [,id] of s.matchAll(/id="(\w+)"/g))nodes[id]=node()}
  };
 }
 const document={body:node(),createElement:node,getElementById:id=>nodes[id]??=node()};
 nodes.location={value:'volcanoIsland'};nodes.rpgPanel={hidden:true};
 const window={BabaDialog:{confirm:async()=>true}};
 const {RPG,waters,profiles,VolcanoForge}=script.runInNewContext({document,window,crypto:{randomUUID:()=>String(jobs.length+1)}});
 const state=RPG.fresh();RPG.command(state,'create','luffy');
 const hero=RPG.current(state);hero.xp=RPG.xpForLevel(175);
 hero.coins=RPG.obsidianCraftCost;hero.bag.obsidian=RPG.obsidianRecipe.obsidian;
 const BABA={hero:()=>hero,shopState:()=>state,canSwitchPreset:()=>true,bagBusy:()=>false,
  testPlay:{storage:{getItem:k=>bag.get(k),setItem:(k,v)=>bag.set(k,v)}},
  async api(action,job){
   assert.equal(action,'rpg');assert.equal(job.op,'volcanoCraft');
   assert.ok(job.id==='obsidianRod'||Object.hasOwn(RPG.ignionRecipe,job.id));
   assert.equal(job.expectedHero,hero.hero);
   jobs.push(job.requestId);
   if(!replies.has(job.requestId)){
    const crafted=RPG.command(state,job.op,job.id,null,()=>.5);
    replies.set(job.requestId,crafted);
    if(BABA.loseReply)throw Object.assign(Error('응답 끊김'),{code:'NETWORK'});
   }
   return {crafted:replies.get(job.requestId)};
  },
  notifyCrafted:id=>results.push(id)
 };
 const forge=VolcanoForge.setup({BABA,RPG});
 const cast=()=>RPG.roll(state,'volcanoIsland',waters,profiles,()=>.5,false,()=>.5);
 return {forge,nodes,hero,state,cast,BABA,RPG,window,jobs,results};
}

test('the island story is replayable and the forge stays inaccessible while the hammer is missing',async()=>{
 const {forge,nodes:n,jobs,hero}=shore();
 assert.equal(n.volcanoSmith.hidden,false);
 assert.ok(n.volcanoSmith.disabled&&n.volcanoVisit.disabled);
 assert.match(n.volcanoVisit.textContent,/망치 찾기 0\/60.*흑요석 20개/);
 assert.equal(n.volcanoSmith.onclick(),false);
 assert.equal(n.volcanoVisit.onclick(),false);
 assert.ok(!n.volcanoForge.open);
 let entry=forge.introduce('guest');
 assert.ok(n.volcanoStory.hidden===false&&n.volcanoWorkshop.hidden);
 assert.match(n.volcanoQuest.textContent,/3%.*60번째/);
 await n.volcanoMake.onclick();
 n.volcanoClose.onclick();assert.equal(await entry,false);
 entry=forge.introduce('guest');n.volcanoAccept.onclick();
 assert.equal(await entry,true);
 assert.equal(forge.introduce('guest'),true);
 assert.equal(jobs.length,0);
 hero.bag.smithHammer=1;forge.sync();
 n.volcanoSmith.onclick();n.volcanoRead.onclick();assert.ok(n.volcanoWorkshop.hidden);
 n.volcanoAccept.onclick();assert.ok(!n.volcanoWorkshop.hidden);
});

test('the 60th successful landing immediately enables both buttons and all rod traits appear',()=>{
 const {forge,nodes:n,hero,state,cast,RPG}=shore();
 state.smithHammerMisses=59;
 const ticket=cast();forge.sync();
 assert.match(n.volcanoVisit.textContent,/59\/60/);
 assert.ok(n.volcanoSmith.disabled&&n.volcanoVisit.disabled);
 RPG.land(state,ticket);forge.sync();
 assert.equal(hero.bag.smithHammer,1);
 assert.ok(!n.volcanoSmith.disabled&&!n.volcanoVisit.disabled);
 assert.doesNotMatch(n.volcanoVisit.textContent,/망치 찾기/);
 assert.ok(n.volcanoVisit.onclick());
 assert.equal(n.volcanoWorkshop.hidden,false);
 const options=n.volcanoOptions.children.map(el=>el.textContent).join(' · ');
 assert.equal(options,RPG.epicEquipment.obsidianRod.options);
 assert.match(options,/MAX 적중 시 즉사/);
 assert.match(options,/카운터/);
 assert.match(options,/흑요석의 인내/);
 hero.xp=RPG.xpForLevel(174);forge.sync();
 assert.ok(n.volcanoSmith.hidden&&n.volcanoVisit.hidden&&!n.volcanoForge.open);
});

test('failed confirmation and a lost receipt cannot spend the last ore twice or consume the hammer',async()=>{
 const {hero,forge,nodes:n,jobs,window,results,BABA,RPG}=shore();
 hero.bag.smithHammer=1;hero.bag.obsidian=19;forge.sync();forge.open();
 const make=n.volcanoMake;
 assert.ok(make.disabled);assert.match(n.volcanoShort.textContent,/흑요석 1개/);
 hero.bag.obsidian=20;forge.sync();
 window.BabaDialog.confirm=async()=>false;await make.onclick();
 assert.equal(jobs.length,0);assert.equal(hero.coins,200000);
 window.BabaDialog.confirm=async()=>true;BABA.loseReply=true;
 await Promise.all([make.onclick(),make.onclick()]);
 assert.deepEqual(jobs,['1']);assert.equal(hero.bag.obsidian,0);assert.equal(hero.coins,0);
 n.volcanoClose.onclick();forge.open();assert.ok(!make.disabled);
 assert.match(make.textContent,/다시 확인/);
 await make.onclick();
 assert.deepEqual(jobs,['1','1']);assert.equal(results.length,1);
 assert.equal(RPG.goods[results[0]].art,'obsidianRod');assert.equal(hero.bag[results[0]],1);
 assert.equal(hero.bag.smithHammer,1);assert.ok(make.disabled&&!n.volcanoSmith.disabled);
});

test('before paying, recheck hammer ownership, location and the active fishing state',async()=>{
 const {hero,forge,nodes:n,jobs,window,BABA}=shore();
 for(const change of [()=>delete hero.bag.smithHammer,()=>n.location.value='scientistIsland',()=>BABA.canSwitchPreset=()=>false]){
  hero.bag.smithHammer=1;n.location.value='volcanoIsland';forge.sync();forge.open();
  window.BabaDialog.confirm=async()=>{change();return true};
  await n.volcanoMake.onclick();n.volcanoClose.onclick();
  assert.equal(jobs.length,0);assert.equal(hero.bag.obsidian,20);
 }
});

test('on a narrow deck the smith and his tap target shrink for the result view',()=>{
 const {forge,nodes:n}=shore(),style=n.volcanoSmith.style;
 for(const [height,ground,width,victory] of [[216,557,355,false],[152,328,355,true],[201,410,320,true]]){
  forge.place(height,ground,width,victory);
  const size=parseFloat(style['--smith-height']);
  assert.ok(size>80&&size<=Math.ceil(height*(victory ? .68 : .74)));
  assert.ok(size*2/3<=width*(victory ? .22 : .28)+1);
  assert.ok(parseFloat(style['--smith-feet'])<ground);
 }
});

test('the boss awards a scale before unlock, but the outfit tab cannot bypass the hammer',async()=>{
 const {forge,nodes:n,hero,state,jobs,RPG}=shore();
 const {waters,profiles}=vm.runInNewContext(read('fish.js')+'\n'+read('volcano/species.js')+';({waters,profiles})');
 const boss=RPG.roll(state,'volcanoIsland',waters,profiles,()=>.5,false,()=>.5,'화산왕 이그니온');
 RPG.land(state,boss);forge.sync();
 assert.ok(!RPG.hasSmithHammer(hero));
 assert.match(n.volcanoVisit.textContent,/비늘 1개/);
 n.volcanoOutfitTab.onclick();
 await n.volcanoMake.onclick();
 assert.ok(n.volcanoVisit.disabled&&!n.volcanoForge.open);
 assert.equal(jobs.length,0);
 hero.bag.smithHammer=1;forge.sync();forge.open();
 n.volcanoOutfitTab.onclick();
 assert.equal(n.volcanoOutfit.hidden,false);assert.ok(n.volcanoTackle.hidden);
 assert.equal(n.volcanoGear.children.length,4);
 assert.ok(n.volcanoMake.disabled);
 assert.match(n.volcanoShort.textContent,/비늘 1개 부족/);
});

test('one set costs ten scales, consumes no coins or ore and shows the actual equipped count',async()=>{
 const {forge,nodes:n,hero,results,RPG,jobs}=shore();
 hero.bag.smithHammer=1;hero.bag.ignionScale=10;hero.coins=0;
 forge.sync();forge.open();
 n.volcanoOutfitTab.onclick();
 assert.equal(n.volcanoBonus.textContent,RPG.ignionSetEffect);
 assert.match(n.volcanoBonus.textContent,/\+3%p/);
 const ids=['ignionHat','ignionShirt','ignionPants','ignionBoots'];
 for(const id of ids){
  const item=RPG.goods[id],left=hero.bag.ignionScale,need=RPG.ignionRecipe[id];
  n['vf-'+id].onclick();
  assert.equal(n['vf-'+id]['aria-pressed'],'true');
  assert.equal(n.volcanoScaleCount.textContent,left+' / '+need);
  assert.ok(n.volcanoPiece.textContent.includes(item.name));
  assert.equal(n.volcanoEffect.textContent,item.effect.replace(' · '+RPG.ignionSetEffect,''));
  await n.volcanoMake.onclick();
  assert.equal(hero.bag.ignionScale,left-need);
  assert.equal(hero.bag[id],1);
  assert.ok(n.volcanoMake.disabled);
  await n.volcanoMake.onclick();
  hero[item.type]=id;
  forge.sync();
 }
 assert.deepEqual(results,ids);
 assert.equal(jobs.length,4);
 assert.equal(hero.bag.ignionScale||0,0);
 assert.equal(hero.coins,0);assert.equal(hero.bag.obsidian,20);
 assert.equal(hero.bag.smithHammer,1);
 assert.match(n.volcanoWorn.textContent,/4 \/ 4/);
});

test('switching tabs after a lost outfit reply keeps each request bound to one recipe',async()=>{
 const {forge,nodes:n,hero,results,RPG,jobs,BABA}=shore();
 hero.bag.smithHammer=1;hero.bag.ignionScale=5;BABA.loseReply=true;
 forge.sync();forge.open();n.volcanoOutfitTab.onclick();
 n['vf-ignionShirt'].onclick();
 await n.volcanoMake.onclick();
 assert.equal(hero.bag.ignionScale,2);
 assert.match(n.volcanoMake.textContent,/다시 확인/);
 BABA.loseReply=false;
 n.volcanoRodTab.onclick();assert.match(n.volcanoMake.textContent,/흑요석 로드 제작하기/);
 await n.volcanoMake.onclick();
 assert.equal(RPG.goods[results[0]].art,'obsidianRod');
 n.volcanoOutfitTab.onclick();n['vf-ignionBoots'].onclick();
 await n.volcanoMake.onclick();
 assert.equal(results[1],'ignionBoots');
 n.volcanoClose.onclick();forge.open();
 assert.match(n.volcanoMake.textContent,/다시 확인/);
 assert.ok(!n.volcanoMake.disabled);
 await n.volcanoMake.onclick();
 assert.equal(results[2],'ignionShirt');
 assert.deepEqual(jobs,['1','2','3','1']);
 assert.equal(hero.bag.ignionScale||0,0);
 assert.equal(hero.bag.ignionShirt,1);assert.ok(n.volcanoMake.disabled);
});

test('the forge and replay describe a single rescue and a willing travelling companion',async()=>{
 const {forge,nodes:n,hero,state}=shore();
 const entering=forge.introduce('guest');
 assert.match(n.volcanoTapping.textContent,/똑, 똑[.] … 똑[.].*비늘을 두드리며/);
 n.volcanoAccept.onclick();await entering;
 hero.bag.smithHammer=1;forge.sync();forge.open();
 assert.match(n.volcanoWelcome.textContent,/구해 주게/);
 state.fireFairyRescued=true;forge.sync();
 assert.match(n.volcanoWelcome.textContent,/여행/);
 n.volcanoRead.onclick();
 assert.match(n.volcanoTapping.textContent,/처음.*풀려났다.*같이 여행할래/);
 assert.doesNotMatch(n.volcanoTapping.textContent,/꺼내 줘/);
});
