const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const { RPG, waters, profiles } = vm.runInNewContext(
  read('rpg/model.js') + '\n' + read('rpg/fish.js') + '\n;({ RPG, waters, profiles })'
);

function setup() {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'luffy');
  const hero = RPG.current(state);
  hero.coins = 10000;
  const trade = (op, id, qty = 1) => RPG.portTrade(state, op, id, qty, '2026-12-11', () => 0.5);
  function trip(draws = []) {
    let i = 0;
    return RPG.roll(state, 'fishing', waters, profiles, () => draws[i++] ?? 0.25, false, () => 0.99);
  }
  return { state, hero, trade, trip };
}

const saved = value => JSON.parse(JSON.stringify(value));

test('purchased meals remain available until applied; pausing and resuming preserve portions and coins', () => {
  const { state, hero, trade, trip } = setup();
  trade('meal', 'sashimi', 2);
  assert.equal(hero.coins, 9800);
  assert.equal(RPG.mealCount(state), 2);
  assert.equal(trip().meal, null);
  trade('chooseMeal', 'sashimi');
  assert.equal(hero.meal.left, 20);
  const boosted = trip();
  assert.equal(boosted.meal, 'sashimi');
  assert.equal(hero.meal.left, 19);
  trade('pauseMeal', 'sashimi');
  const stock = saved(hero.mealQueue);
  trade('pauseMeal', 'sashimi');
  const plain = trip();
  assert.equal(plain.meal, null);
  assert.deepEqual(saved(hero.mealQueue), stock);
  assert.equal(RPG.mealCount(state), 2);
  // Starting a later trip must not change the stats captured for a previous fight.
  assert.ok(RPG.stats(hero, boosted).hook > RPG.stats(hero, plain).hook);
  assert.equal(RPG.stats(hero).hook, RPG.stats(hero, plain).hook);
  assert.equal(RPG.fightStats(hero).hookMax, RPG.fightStats(hero, plain).hookMax);
  assert.ok(RPG.fightStats(hero, boosted).hookMax > RPG.fightStats(hero, plain).hookMax);
  trade('chooseMeal', 'sashimi');
  trade('chooseMeal', 'sashimi');
  assert.equal(hero.meal.left, 19);
  assert.equal(RPG.stats(hero).hook, RPG.stats(hero, boosted).hook);
  assert.equal(hero.coins, 9800);
  assert.equal(RPG.mealCount(state), 2);
});

test('a legacy active serving stays enabled; paused remainders and queued servings keep their own trip counts', () => {
  const { state, hero, trade, trip } = setup();
  hero.meal = { id: 'flatfish', left: 2 };
  hero.mealQueue = [{ id: 'herring', qty: 1, left: 7 }, { id: 'herring', qty: 2 }];
  assert.equal(trip().meal, 'flatfish');
  trade('pauseMeal', 'flatfish');
  trade('meal', 'sashimi');
  assert.equal(trip().meal, null);
  trade('chooseMeal', 'herring');
  assert.equal(hero.meal.left, 7);
  assert.throws(() => trade('pauseMeal', 'flatfish'));
  assert.equal(trip().meal, 'herring');
  trade('chooseMeal', 'flatfish');
  assert.equal(hero.meal.left, 1);
  assert.equal(trip().meal, 'flatfish');
  assert.equal(hero.meal.id, 'herring');
  assert.equal(hero.meal.left, 6);
  for (let i = 0; i < 6; i++) assert.equal(trip().meal, 'herring');
  assert.equal(hero.meal.id, 'herring');
  assert.equal(hero.meal.left, 20);
  assert.equal(RPG.mealCount(state), 3);
});

test('only applied flatfish and herring affect the catch size and treasure rolls', () => {
  const { trade, trip } = setup();
  // Level one, ordinary fish; 13% falls between the plain and flatfish size thresholds.
  const sizeDraws = [0.9, 0.5, 0.13];
  trade('meal', 'flatfish');
  trade('chooseMeal', 'flatfish');
  assert.equal(trip(sizeDraws).large, true);
  trade('pauseMeal', 'flatfish');
  assert.equal(trip(sizeDraws).large, false);
  // Same treasure draw falls on opposite sides of the first accessory cutoff.
  const lootDraws = [0.9, 0.5, 0.9, 0.5, 0.0022];
  trade('meal', 'herring');
  trade('chooseMeal', 'herring');
  assert.equal(trip(lootDraws).drop, 'a0');
  trade('pauseMeal', 'herring');
  assert.equal(trip(lootDraws).drop, 'a1');
});

test('other characters can buy beyond 100 meals but cannot apply another character’s serving', () => {
  const { state, hero, trade, trip } = setup();
  trade('meal', 'herring', 100);
  trade('chooseMeal', 'herring');
  trip();
  trade('pauseMeal', 'herring');
  RPG.command(state, 'create', 'nami');
  const other = RPG.current(state);
  other.coins = 15000;
  assert.throws(() => trade('chooseMeal', 'herring'));
  trade('meal', 'herring', 125);
  trade('chooseMeal', 'herring');
  trade('meal', 'herring', 25);
  assert.equal(other.meal.left, 20);
  assert.equal(other.mealQueue[0].qty, 149);
  assert.equal(other.coins, 0);
  assert.throws(() => trade('meal', 'herring'), /코인/);
  assert.equal(RPG.mealCount(state), 250);
  assert.equal(hero.mealQueue[0].left, 19);
});

// Open the actual restaurant and exercise its controls, confirmation and re-render.
async function restaurant(coins) {
  const {state,hero,trade}=setup();
  hero.coins=coins;
  const make=tag=>({
    tag,children:[],dataset:{},
    append(...nodes){this.children.push(...nodes);},
    replaceChildren(...nodes){this.children=nodes;},
    setAttribute(key,value){this[key]=value;},
    add(option){this.children.push(option);},
    get options(){return this.children;},
    querySelector(key){return this[key]??=make(key);},
    addEventListener(){},showModal(){this.open=true;}
  });
  const nodes={},open=make('button'),storage=new Map(),confirmations=[];
  open.dataset.portOpen='restaurant';
  const context={
    RPG,clearInterval,Option:class {},crypto:{randomUUID:()=>String(confirmations.length)},
    document:{createElement:make,getElementById:id=>nodes[id]??=make(id),querySelectorAll:()=>[open]},
    sessionStorage:{
      getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
    }
  };
  const init=vm.runInNewContext(read('rpg/port/shops.js')+'\nsetupPort',context);
  let accept=true;
  context.confirmTrade=(...details)=>{
    const recipe=Object.keys(RPG.meals).find(id=>RPG.meals[id][0]===details[1]);
    assert.equal(details[6],'rpg/port/'+recipe+'.svg?v=1');
    confirmations.push(details.slice(0,4));
    return accept;
  };
  init({hero:()=>hero,mealCount:()=>RPG.mealCount(state),member:()=>'test',
    api:async(action,p)=>{assert.equal(action,'port');return trade(p.op,p.choice,p.qty);}
  });
  await open.onclick();
  function order(id) {
    const name=RPG.meals[id][0];
    const row=nodes.portControls.children.find(r=>r.className==='mealOrder'&&r.children[1].children[0].textContent===name);
    const [dish,details,actions]=row.children;
    assert.equal(row.tag,'article');
    assert.equal(dish.src,'rpg/port/'+id+'.svg?v=1');
    assert.ok(read(dish.src.split('?')[0]).startsWith('<svg'));
    assert.equal(details.className,'rpgDetail');
    assert.equal(details.children[1].textContent,RPG.meals[id][1]+' · 출조 20회');
    const [input,buy,minus,plus,ten]=actions.children;
    assert.equal(buy.textContent,'구매');
    assert.equal(input['aria-label'],name+' 구매 수량');
    assert.equal(buy.className,'shopBuy');
    return {minus,input,plus,ten,buy,stock:details.children[2],total:details.children[3],enter(n){input.value=String(n);input.oninput();}};
  }
  return {state,hero,order,controls:nodes.portControls,confirmations,accept:value=>{accept=value;}};
}

test('separate meal quantities, prices and confirmations survive other menu purchases',async()=>{
  const {state,hero,order,confirmations,accept,controls}=await restaurant(30000);
  const a=order('flatfish'),b=order('herring'),c=order('sashimi');
  a.ten.onclick();a.plus.onclick();a.minus.onclick();
  b.enter(14);c.enter(150);
  assert.deepEqual([a.input.value,b.input.value,c.input.value],['11','14','150']);
  assert.deepEqual([a.total.textContent,b.total.textContent,c.total.textContent],['합계 1,100코인','합계 1,400코인','합계 15,000코인']);
  accept(false);
  await b.buy.onclick();
  assert.equal(hero.coins,30000);
  assert.equal(order('herring').input.value,'14');
  accept(true);
  controls.scrollTop=130;
  await c.buy.onclick();
  assert.equal(controls.scrollTop,130);
  assert.deepEqual(confirmations,[['구매','청어구이',14,1400],['구매','모듬회',150,15000]]);
  assert.equal(order('flatfish').input.value,'11');
  assert.equal(order('herring').input.value,'14');
  assert.equal(order('sashimi').input.value,'1');
  assert.equal(order('sashimi').input.max,'150');
  assert.equal(order('sashimi').stock.textContent,'100코인 · 보관 150개');
  await order('flatfish').buy.onclick();
  await order('herring').buy.onclick();
  assert.equal(hero.coins,12500);
  assert.equal(RPG.mealCount(state),175);
  assert.deepEqual(saved(hero.mealQueue),[{id:'sashimi',qty:150},{id:'flatfish',qty:11},{id:'herring',qty:14}]);
});

test('meal controls validate each quantity against remaining coins after a purchase',async()=>{
  const {hero,order}=await restaurant(27500);
  const fish=order('flatfish'),other=order('sashimi');
  for(const qty of ['',0,-1,1.5,276]){
    fish.enter(qty);
    assert.equal(fish.buy.disabled,true);
    assert.equal(other.buy.disabled,false);
  }
  fish.enter(125);other.enter(151);
  await fish.buy.onclick();
  const next=order('sashimi');
  assert.equal(next.input.max,'150');
  assert.equal(next.input.value,'151');
  assert.equal(next.buy.disabled,true);
  next.minus.onclick();
  assert.equal(next.plus.disabled,true);
  assert.equal(next.ten.disabled,true);
  assert.equal(next.buy.disabled,false);
  await next.buy.onclick();
  assert.equal(hero.coins,0);
  for(const id of Object.keys(RPG.meals))assert.equal(order(id).buy.disabled,true);
});
