'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => readFileSync(path.join(__dirname,'..',file),'utf8');
const html = read('index.html');
const RPG = vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const {waters,fishDisplayName,breadDisplayName} = vm.runInNewContext(read('rpg/fish.js')+'\n'+read('rpg/fish-labels.js')+'\n;({waters,fishDisplayName,breadDisplayName})');
const options = Array.from(html.match(/<select id="location".*?<\/select>/s)[0]
  .matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g), ([,value,textContent])=>({value,textContent}));

// Exercise the actual bakery controls without the network or the rest of the game.
function bakery() {
  const state=RPG.fresh(),rows=[],controls=[];
  RPG.command(state,'create','nami');
  const c=RPG.current(state);
  const element=()=>({setAttribute(key,value){this[key]=value;},classList:{toggle(){}}});
  const ui={location:{options},rpgBack:{},rpgMsg:{}},orders=[],prompts=[];
  const context={
    RPG,state,c,waters,fishDisplayName,breadDisplayName,category:'all',breadArt:{},document:{createElement:element},
    $:key=>ui[key],busy:false,picker:false,section:'bakery',hero:()=>c,crypto:require('node:crypto'),
    window:{BabaDialog:{confirm:async(...args)=>{prompts.push(args);return context.accept;}}},
    BABA:{api:async(action,order)=>{
      assert.equal(action,'rpg');
      orders.push(order);
      RPG.command(state,order.op,order.id,order.slot);
      return {};
    }},
    tabs:{append:tab=>controls.push(tab)},
    button:(textContent,onclick,disabled=false)=>({...element(),textContent,onclick,disabled}),
    row(title,sub,actions){const entry={title,sub,actions};rows.push(entry);return entry;},
    act:(...args)=>{
      if(['depositAll','claimBreadAll'].includes(args[0]))return bulkAction(...args);
      RPG.command(state,...args);context.render();
    }
  };
  const bulkAction=vm.runInNewContext('(()=>{'+html.slice(html.indexOf(' function confirmShopAction('),
    html.indexOf(' const button=(text,fn,disabled='))+'\nreturn act;})()',context);
  const start=html.indexOf(" if(section==='bakery'){"),end=html.indexOf(" if(section==='papa'){",start);
  assert.ok(start>0&&end>start);
  const draw=vm.runInNewContext("()=>{const section='bakery';"+html.slice(start,end)+"}",context);
  context.render=()=>{rows.length=controls.length=0;draw();};
  context.render();
  return {c,rows,controls,render:context.render,context,ui,orders,prompts};
}

test('bulk action previews the selected tab, allows cancel, and submits once even on a double tap',async()=>{
  const {c,rows,controls,render,context,ui,orders,prompts}=bakery();
  const bulk=()=>rows[0].actions[0];
  assert.equal(bulk().textContent,'물고기 일괄 적립');
  assert.ok(bulk().disabled);
  c.deposits={braid:2};
  c.fish.push({name:'우럭',price:900},{name:'우럭',price:100},{name:'대왕뱀장어',boss:true,price:500});
  render();
  assert.match(rows[0].sub,/2종.*2마리/);
  context.accept=false;
  await bulk().onclick();
  assert.match(prompts[0][1],/600코인/);
  assert.match(prompts[0][1],/대왕붕장어/);
  assert.equal(c.fish.length,3);
  assert.equal(orders.length,0);
  assert.equal(ui.rpgBack.disabled,false);
  controls.find(tab=>tab.textContent==='일반 영구빵').onclick();
  context.accept=true;
  const button=bulk();
  await Promise.all([button.onclick(),button.onclick()]);
  assert.equal(orders.length,1);
  assert.equal(orders[0].id,'normal');
  assert.ok(orders[0].requestId);
  assert.doesNotMatch(prompts[1][1],/대왕붕장어/);
  assert.match(prompts[1][1],/우럭 1마리.*3\/3/);
  assert.match(ui.rpgMsg.textContent,/1마리 적립 완료.*1종/);
  assert.equal(c.deposits.braid,3);
  assert.equal(c.fish.length,2);
  assert.ok(bulk().disabled);
  controls.find(tab=>tab.textContent==='보스 영구빵').onclick();
  await bulk().onclick();
  assert.equal(orders[1].id,'boss');
  assert.equal(c.deposits.kingEelTwist,1);
  assert.equal(c.fish[0].price,900);
});

test('one tap collects the completed bread after a bulk deposit, including boss bread',async()=>{
  const {c,rows,render,context,orders,ui,prompts}=bakery();
  const claim=()=>rows[1].actions[0];
  assert.equal(claim().textContent,'빵 일괄 받기');
  assert.ok(claim().disabled);
  c.deposits={braid:2,kingEelTwist:4,bean:1};
  c.fish.push({name:'우럭',price:100},{name:'대왕뱀장어',boss:true,price:500});
  context.accept=true;
  render();
  await rows[0].actions[0].onclick();
  const button=claim();
  assert.equal(button.disabled,false);
  assert.match(rows[1].sub,/2종.*2개/);
  const pending=button.onclick();
  assert.ok(claim().disabled&&ui.rpgBack.disabled);
  await Promise.all([pending,button.onclick()]);
  assert.deepEqual(orders.map(order=>order.op),['depositAll','claimBreadAll']);
  assert.equal(orders[1].id,'all');
  assert.ok(orders[1].requestId);
  assert.equal(prompts.length,1,'only the deposit needs confirmation');
  assert.equal(c.bread.braid,1);
  assert.equal(c.bread.kingEelTwist,1);
  assert.equal(c.deposits.bean,1);
  assert.ok(claim().disabled&&!ui.rpgBack.disabled);
  assert.match(ui.rpgMsg.textContent,/2개.*보관함/);
});

test('the bakery only collects the selected tab and refreshes after a stale selection',async()=>{
  const {c,rows,controls,render,orders,ui}=bakery();
  const pick=label=>controls.find(tab=>tab.textContent===label).onclick();
  const claim=()=>rows[1].actions[0];
  c.deposits={braid:3,bean:4,kingEelTwist:5};
  render();
  pick('보스 영구빵');
  await claim().onclick();
  assert.equal(c.bread.kingEelTwist,1);
  assert.equal(c.deposits.braid,3);
  assert.equal(claim().disabled,true);
  pick('일반 영구빵');
  const stale=claim();
  rows.find(row=>row.title===breadDisplayName(RPG.events.bean[0])).actions[1].onclick();
  await stale.onclick();
  assert.equal(orders.length,1);
  assert.match(ui.rpgMsg.textContent,/다시 확인/);
  assert.equal(ui.rpgBack.disabled,false);
  await claim().onclick();
  assert.deepEqual(orders.map(o=>o.id),['boss','normal']);
  assert.equal(c.bread.braid,1);
  assert.equal(c.bread.bean,1);
  assert.equal(claim().disabled,true);
});

test('bakery keeps purchases in the full list and separates normal and boss recipes',()=>{
  const {rows,controls}=bakery();
  const recipes=()=>rows.filter(r=>r.className?.includes('breadRecipe'));
  assert.equal(recipes().length,40);
  assert.match(rows.find(row=>row.title==='붕장어 왕꽈배기').sub,/대왕붕장어/);
  for(const [title] of Object.values(RPG.breads))assert.ok(rows.some(r=>r.title===breadDisplayName(title)));
  for(const [group,label,size] of [['normal','일반 영구빵',30],['boss','보스 영구빵',10]]){
    controls.find(tab=>tab.textContent===label).onclick();
    assert.equal(recipes().length,size);
    for(const [title,species,need,effect,,kind='normal'] of Object.values(RPG.events)){
      const row=recipes().find(r=>r.title===breadDisplayName(title));
      assert.equal(!!row,kind===group,title);
      if(!row)continue;
      assert.ok(row.sub.includes(fishDisplayName(species)+' 0/'+need+'마리'),title);
      assert.ok(row.sub.includes(effect),title);
      assert.match(row.sub,/추천 지역/);
      assert.equal(row.className.includes('breadBoss'),kind==='boss');
    }
  }
});

test('boss recipe uses only the matching boss and enables claim after the last deposit',()=>{
  const {c,rows,controls,render}=bakery();
  const [id,[title,name,need]]=Object.entries(RPG.events).find(([,entry])=>entry[5]==='boss');
  controls.find(tab=>tab.textContent==='보스 영구빵').onclick();
  const buttons=()=>rows.find(row=>row.title===breadDisplayName(title)).actions;
  c.fish.push({name,boss:false});
  render();
  assert.ok(buttons()[0].disabled);
  for(let n=0;n<need;n++){
    c.fish.push({name,boss:true});
    render();
    assert.ok(!buttons()[0].disabled&&buttons()[1].disabled);
    buttons()[0].onclick();
    assert.equal(c.deposits[id],n+1);
  }
  assert.equal(c.fish.length,1);
  assert.equal(c.fish[0].boss,false);
  assert.ok(buttons()[0].disabled&&!buttons()[1].disabled);
  buttons()[1].onclick();
  assert.equal(c.bread[id],1);
  assert.equal(c.deposits[id],0);
  assert.ok(buttons()[1].disabled);
});

test('100 stored breads still allow completed recipes and bulk purchases',()=>{
  const {c,rows,controls,render}=bakery();
  c.bread={plain:99,coralTart:1};
  c.deposits={coralTart:4,grouperRoll:3,kingEelTwist:5};
  c.coins=150*RPG.breads.plain[1];
  render();
  for(const id of ['coralTart','grouperRoll','kingEelTwist']){
    const [title,,,,,group='normal']=RPG.events[id];
    controls.find(tab=>tab.textContent===(group==='normal'?'일반 영구빵':'보스 영구빵')).onclick();
    const actions=()=>rows.find(row=>row.title===breadDisplayName(title)).actions;
    assert.equal(actions()[1].disabled,false);
    actions()[1].onclick();
    assert.equal(c.deposits[id],0);
    assert.equal(c.bread[id],id==='coralTart'?2:1);
    assert.equal(actions()[1].disabled,true);
  }
  controls.find(tab=>tab.textContent==='전체').onclick();
  const buy=()=>rows.find(row=>row.title===RPG.breads.plain[0]).actions;
  const [input,button]=buy();
  assert.equal(input.max,150);
  assert.equal(button.disabled,false);
  input.valueAsNumber=150;
  button.onclick();
  assert.equal(c.coins,0);
  assert.equal(c.bread.plain,249);
  assert.equal(RPG.breadCount(c),253);
  assert.equal(buy()[1].disabled,true);
  assert.ok(rows.every(row=>!row.sub.includes('가득 찼어요')));
});

test('invalid or unaffordable bread purchases leave stock and balance unchanged',()=>{
  const state=RPG.fresh();
  RPG.command(state,'create','nami');
  const c=RPG.current(state);
  c.coins=300;
  c.bread={plain:100};
  for(const qty of [0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER,11]){
    assert.throws(()=>RPG.command(state,'buyBread','plain',qty));
    assert.equal(c.coins,300);
    assert.equal(c.bread.plain,100);
  }
});

test('permanent effects in the cabin show full decimal stacks and distinguish boss bread',()=>{
  const start=html.indexOf("   const breadPanel=element('details'"),end=html.indexOf('   box.append(breadPanel);',start);
  assert.ok(start>0&&end>start);
  const c={breadEffects:{peachDanish:5,armorRye:3,braid:2}};
  const panel=vm.runInNewContext(html.slice(start,end)+'\nbreadPanel',{
    RPG,c,breadDisplayName,breadEffectsOpen:false,document:{createTextNode:text=>text},
    element:(tag,css,text)=>({text,children:[],append(...items){this.children.push(...items);},addEventListener(){}})
  });
  const notes=panel.children.slice(1).map(row=>row.children[0].text+row.children[1]).join('\n');
  assert.match(notes,/복숭아 데니시 5\/5 · 릴링 파워 \+12\.5%/);
  assert.match(notes,/보스 · 장갑상어 호밀빵 3\/5 · 버티기 중 장력 증가 속도 −10\.5%/);
  assert.match(notes,/릴링 꽈배기 2\/5 · 릴링 미스 확률 −2%p/);
});
