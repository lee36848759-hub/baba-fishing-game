'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..','rpg',file),'utf8');
function visit(){
 const nodes={},receipts=new Map(),requests=[],notices=[];
 function element(){
  return {style:{setProperty(){}},classList:{toggle(){}},setAttribute(){},focus(){},scrollIntoView(){},
   append(child){if(child.id)nodes[child.id]=child},before(child){this.append(child)},
   addEventListener(event,fn){this[event]=fn},showModal(){this.open=true},close(){this.open=false},
   set innerHTML(s){for(const [,id] of s.matchAll(/id="(\w+)"/g))nodes[id]=element()}};
 }
 const document={body:element(),createElement:element,getElementById:id=>nodes[id]??=element()};
 nodes.location={value:'scientistIsland'};nodes.rpgPanel={hidden:true};
 const window={BabaDialog:{confirm:async()=>true}};
 const {RPG,ScienceLab}=vm.runInNewContext([read('model.js'),read('scientist/lab.js'),';({RPG,ScienceLab})'].join('\n'),
  {document,window,crypto:{randomUUID:()=>String(requests.length+1)}});
 const state=RPG.fresh();RPG.command(state,'create','luffy');
 const hero=RPG.current(state);hero.xp=RPG.xpForLevel(160);hero.coins=RPG.mobidonCraftCost;
 Object.assign(hero.bag,RPG.mobidonRecipe);
 const BABA={hero:()=>hero,canSwitchPreset:()=>true,bagBusy:()=>false,
  async api(action,job){
   assert.equal(action,'rpg');assert.equal(job.op,'scientistCraft');assert.equal(job.expectedHero,hero.hero);
   requests.push(job.requestId);
   if(!receipts.has(job.requestId)){
    const result=RPG.command(state,job.op,job.id);
    receipts.set(job.requestId,result);
    throw Object.assign(Error('연결 실패'),{code:'NETWORK'});
   }
   return {crafted:receipts.get(job.requestId)};
  },
  notifyCrafted:id=>notices.push(id)
 };
 const lab=ScienceLab.setup({BABA,RPG});
 return {hero,RPG,nodes,lab,window,requests,notices};
}
test('the doctor introduces the escaped fish on the first accepted visit, with a replay in the workshop',async()=>{
 const {lab,nodes,hero,RPG}=visit();
 let intro=lab.introduce('guest');
 nodes.scienceClose.onclick();assert.equal(await intro,false);
 intro=lab.introduce('guest');
 nodes.scienceAccept.onclick();assert.equal(await intro,true);
 assert.equal(await lab.introduce('guest'),true);assert.equal(nodes.scienceLab.open,false);
 nodes.scienceDoctor.onclick();assert.equal(nodes.scienceWorkshop.hidden,false);
 nodes.scienceRead.onclick();assert.equal(nodes.scienceStory.hidden,false);
 nodes.scienceAccept.onclick();assert.equal(nodes.scienceWorkshop.hidden,false);
 nodes.scienceClose.onclick();hero.xp=RPG.xpForLevel(159);lab.sync();
 assert.ok(nodes.scienceDoctor.hidden&&nodes.scienceVisit.hidden);
 lab.open();assert.equal(nodes.scienceLab.open,false);
});
test('the doctor steps back for a landed fish and stays accessible on a narrow deck',()=>{
 const {nodes,lab}=visit(),styles={};
 nodes.scienceDoctor.style.setProperty=(key,value)=>styles[key]=parseFloat(value);
 for(const [height,ground,width,victory] of [[216,557,355,false],[152,328,355,true],[201,410,320,true]]){
  lab.place(height,ground,width,victory);
  const h=styles['--doctor-height'];
  assert.ok(h>80&&h<=Math.ceil(height*(victory ? .68 : .74)));
  assert.ok(h*2/3<=width*(victory ? .22 : .28)+1);
  assert.ok(styles['--doctor-feet']<ground);
 }
 nodes.scienceDoctor.onclick();
 assert.equal(nodes.scienceWorkshop.hidden,false);
});
test('a declined craft consumes nothing and a lost scientist reply retrieves the same roll after reopening',async()=>{
 const {lab,nodes,hero,window,requests,notices}=visit();
 nodes.scienceVisit.onclick();
 const make=nodes.scienceMake;
 hero.bag.machineHeart=0;lab.sync();assert.match(nodes.scienceHeartLine.textContent,/100%/);assert.ok(make.disabled);assert.match(nodes.scienceShort.textContent,/기계 심장/);
 hero.bag.machineHeart=1;lab.sync();assert.ok(!make.disabled);
 window.BabaDialog.confirm=async()=>false;await make.onclick();
 assert.equal(requests.length,0);assert.equal(hero.coins,200000);
 window.BabaDialog.confirm=async()=>true;await make.onclick();
 assert.equal(hero.coins,0);assert.equal(hero.bag.machineHeart,0);
 nodes.scienceClose.onclick();lab.open();
 assert.ok(!make.disabled);await make.onclick();
 assert.deepEqual(requests,['1','1']);assert.equal(notices.length,1);
 assert.match(notices[0],/^mobidonReel_/);assert.equal(hero.bag[notices[0]],1);
 assert.ok(make.disabled);
});
