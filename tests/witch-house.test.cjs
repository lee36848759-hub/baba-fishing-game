'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const script=readFileSync(path.join(__dirname,'../rpg/witch/house.js'),'utf8');

function house(){
 const ui={location:{value:'witchIsland'}},orders=[],receipts=[],trips=[];
 function element(){
  return {
   hidden:false,disabled:false,open:false,dataset:{},children:[],classList:{toggle(){}},
   set innerHTML(markup){
    this.markup=markup;
    for(const [,id,attrs] of markup.matchAll(/id="([^"]+)"([^>]*)>/g)){
     ui[id]=element();ui[id].hidden=attrs.includes('hidden');
    }
   },
   append(...items){this.children.push(...items)},setAttribute(k,v){this[k]=v},
   addEventListener(){},focus(){},scrollIntoView(){},
   querySelector(selector){return ui[selector.slice(1)]},
   showModal(){this.open=true},close(){this.open=false}
  };
 }
 const document={createElement:element,getElementById:id=>ui[id],body:{append(el){ui[el.id]=el}}};
 const shared=vm.runInNewContext(readFileSync(path.join(__dirname,'../rpg/model.js'),'utf8')+'\nRPG');
 const recipes=shared.witchRecipes;
 const RPG={witchFragmentChance:shared.witchFragmentChance,witchRecipes:recipes,level:c=>c.lv,witchOwned:shared.witchOwned,goods:shared.goods,bungmanLocation:()=>null};
 const hero={hero:'luffy',lv:150,bag:{soulEssence:100,witchFragment:10}};
 const confirmation={confirm:async()=>true};
 const BABA={
  hero:()=>hero,
  async api(action,job){
   orders.push({...job,action});
   if(BABA.offline)throw Object.assign(Error('네트워크 오류'),{code:'NETWORK'});
   for(const [id,amount] of Object.entries(recipes[job.id]))hero.bag[id]-=amount;
   hero.bag[job.id]=1;
  },
  notifyCrafted:id=>receipts.push(id)
 };
 const {setup}=vm.runInNewContext(script+'\nWitchHouse',{document,crypto:require('node:crypto'),window:{BabaDialog:confirmation}});
 const {open,sync}=setup({BABA,RPG,onFish:()=>trips.push({dialogOpen:ui.witchHouse.open})});
 const choose=id=>ui.seriRecipes.children.find(btn=>btn.dataset.recipe===id).onclick();
 return {ui,hero,BABA,RPG,open,sync,choose,confirmation,orders,receipts,trips};
}

test('the orb follows the event at the island, not the summoned boss habitat',()=>{
 const {ui,open,sync,RPG}=house();
 assert.match(ui.witchHouse.markup,/의류 조각은 100%/);
 open();
 assert.match(ui.seriTripCost.textContent,/출조권 1장/);
 RPG.bungmanLocation=()=>'witchIsland';sync();
 assert.match(ui.seriTripCost.textContent,/벙맨.*출조권 차감 없이.*2배/);
 RPG.bungmanLocation=()=>'ghostIsland';sync();
 assert.match(ui.seriTripCost.textContent,/출조권 1장/);
});

test('the house can be viewed under Lv.150 and entering the sea only prepares a cast',()=>{
 const {ui,hero,open,sync,trips,orders}=house();
 hero.lv=149;open();
 assert.equal(ui.witchHouse.open,true);
 assert.ok(ui.seriFish.disabled&&ui.seriOrbTouch.hidden);
 ui.seriOrbTouch.onclick();assert.equal(trips.length,0);
 ui.seriVisit.onclick();assert.ok(ui.seriMake.disabled);
 hero.lv=150;sync();assert.ok(!ui.seriMake.disabled);
 ui.seriOrbTouch.onclick();assert.equal(trips.length,0);
 ui.seriBack.onclick();ui.seriOrbTouch.onclick();
 assert.deepEqual(trips,[{dialogOpen:false}]);
 assert.equal(orders.length,0);
});

test('crafting reflects current materials and ownership and ignores double taps',async()=>{
 const {ui,hero,open,sync,choose,confirmation,orders,receipts}=house();
 hero.bag.witchFragment=9;open();ui.seriVisit.onclick();
 assert.equal(ui.seriMake.disabled,false);choose('witchHat');
 assert.match(ui.seriEffect.textContent,/MAX 확률 \+70%.*100% 초과 시 30%.*물고기 2초 정지/);
 assert.ok(ui.seriMake.disabled);assert.match(ui.seriMissing.textContent,/1개 부족/);
 hero.bag.witchFragment=10;sync();assert.equal(ui.seriMissing.textContent,'');
 confirmation.confirm=async()=>false;await ui.seriMake.onclick();assert.equal(orders.length,0);
 confirmation.confirm=async()=>true;
 await Promise.all([ui.seriMake.onclick(),ui.seriMake.onclick()]);
 assert.equal(orders.length,1);assert.equal(orders[0].action,'rpg');assert.equal(orders[0].op,'witchCraft');
 assert.deepEqual(receipts,['witchHat']);assert.ok(ui.seriMake.disabled);
 choose('witchCloak');assert.match(ui.seriEffect.textContent,/버티기 한도 \+25%.*릴링 회수량 \+15%/);assert.match(ui.seriMissing.textContent,/10개 부족/);
});

test('an interrupted craft retries the same request and a changed hero cancels confirmation',async()=>{
 const {ui,hero,BABA,open,confirmation,orders,receipts}=house();
 open();ui.seriVisit.onclick();
 confirmation.confirm=async()=>{hero.hero='nami';return true};
 await ui.seriMake.onclick();assert.equal(orders.length,0);
 confirmation.confirm=async()=>true;BABA.offline=true;
 await ui.seriMake.onclick();assert.match(ui.seriMake.textContent,/다시 확인/);
 ui.seriClose.onclick();open();assert.equal(ui.seriWorkshop.hidden,false);
 BABA.offline=false;await ui.seriMake.onclick();
 assert.ok(orders[0].requestId);assert.deepEqual(orders[1],orders[0]);
 assert.deepEqual(receipts,['seriOrb']);
});
