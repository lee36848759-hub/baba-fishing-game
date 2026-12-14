'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => readFileSync(path.join(__dirname,'..',file),'utf8');
const html = read('index.html');
const RPG = vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const waters = vm.runInNewContext(read('rpg/fish.js')+'\nwaters');
const options = Array.from(html.match(/<select id="location".*?<\/select>/s)[0]
  .matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g), ([,value,textContent])=>({value,textContent}));

// Exercise the actual bakery controls without the network or the rest of the game.
function bakery() {
  const state=RPG.fresh(),rows=[],controls=[];
  RPG.command(state,'create','nami');
  const c=RPG.current(state);
  const element=()=>({setAttribute(key,value){this[key]=value;},classList:{toggle(){}}});
  const context={
    RPG,state,c,waters,category:'all',breadArt:{},document:{createElement:element},
    $:key=>{assert.equal(key,'location');return {options};},
    tabs:{append:tab=>controls.push(tab)},
    button:(textContent,onclick,disabled=false)=>({...element(),textContent,onclick,disabled}),
    row(title,sub,actions){const entry={title,sub,actions};rows.push(entry);return entry;},
    act:(...args)=>{RPG.command(state,...args);context.render();}
  };
  const start=html.indexOf(" if(section==='bakery'){"),end=html.indexOf(" if(section==='papa'){",start);
  assert.ok(start>0&&end>start);
  const draw=vm.runInNewContext("()=>{const section='bakery';"+html.slice(start,end)+"}",context);
  context.render=()=>{rows.length=controls.length=0;draw();};
  context.render();
  return {c,rows,controls,render:context.render};
}

test('bakery keeps purchases in the full list and separates normal and boss recipes',()=>{
  const {rows,controls}=bakery();
  const recipes=()=>rows.filter(r=>r.className?.includes('breadRecipe'));
  assert.equal(recipes().length,40);
  for(const [title] of Object.values(RPG.breads))assert.ok(rows.some(r=>r.title===title));
  for(const [group,label,size] of [['normal','일반 영구빵',30],['boss','보스 영구빵',10]]){
    controls.find(tab=>tab.textContent===label).onclick();
    assert.equal(recipes().length,size);
    for(const [title,species,need,effect,,kind='normal'] of Object.values(RPG.events)){
      const row=recipes().find(r=>r.title===title);
      assert.equal(!!row,kind===group,title);
      if(!row)continue;
      assert.ok(row.sub.includes(species+' 0/'+need+'마리'),title);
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
  const buttons=()=>rows.find(row=>row.title===title).actions;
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

test('permanent effects in the cabin show full decimal stacks and distinguish boss bread',()=>{
  const start=html.indexOf("   const breadPanel=element('details'"),end=html.indexOf('   box.append(breadPanel);',start);
  assert.ok(start>0&&end>start);
  const c={breadEffects:{peachDanish:5,armorRye:3,braid:2}};
  const panel=vm.runInNewContext(html.slice(start,end)+'\nbreadPanel',{
    RPG,c,breadEffectsOpen:false,document:{createTextNode:text=>text},
    element:(tag,css,text)=>({text,children:[],append(...items){this.children.push(...items);},addEventListener(){}})
  });
  const notes=panel.children.slice(1).map(row=>row.children[0].text+row.children[1]).join('\n');
  assert.match(notes,/복숭아 데니시 5\/5 · 릴링 파워 \+12\.5%/);
  assert.match(notes,/보스 · 장갑상어 호밀빵 3\/5 · 버티기 중 장력 증가 속도 −10\.5%/);
  assert.match(notes,/릴링 꽈배기 2\/5 · 릴링 미스 확률 −2%p/);
});
