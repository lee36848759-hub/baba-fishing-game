'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const scripts = ['model.js','fish.js','standby-wear.js'].map(file =>
  readFileSync(join(__dirname,'..','rpg',file),'utf8'));
const { RPG, waters, profiles, StandbyWear } = runInNewContext(
  scripts.join('\n') + '\n;({RPG,waters,profiles,StandbyWear})');

function profile() {
  const state = RPG.fresh();
  RPG.command(state,'create','nami');
  const hero = RPG.current(state);
  hero.xp = RPG.xpForLevel(100);
  hero.coins = 100000;
  return state;
}

function expectWear(state,type,text,tone='normal') {
  const actual = StandbyWear.read(RPG.current(state),type);
  assert.equal(actual.text,text,type);
  assert.equal(actual.tone,tone,type);
}

test('starter condition defaults to full and warns independently for each piece without changing the save',()=>{
  const state = profile(), hero = RPG.current(state);
  expectWear(state,'rod','100/100');
  expectWear(state,'reel','100/100');
  hero.condition = {rod:21,reel:20};
  expectWear(state,'rod','21/100','low');
  expectWear(state,'reel','20/100','low');
  hero.condition = {rod:50,reel:49.7};
  expectWear(state,'rod','50/100');
  expectWear(state,'reel','49.7/100','low');
  hero.condition = {rod:49.3,reel:50};
  expectWear(state,'rod','49.3/100','low');
  expectWear(state,'reel','50/100');
  hero.condition = {rod:1,reel:0};
  expectWear(state,'rod','1/100','low');
  expectWear(state,'reel','0/100','broken');
  hero.condition = {rod:-9};
  const saved = JSON.stringify(state);
  expectWear(state,'rod','0/100','broken');
  expectWear(state,'reel','100/100');
  assert.equal(JSON.stringify(state),saved);
});

test('cast wear, extra rod damage, recovery and repairs use the equipped condition',()=>{
  const state = profile(), hero = RPG.current(state);
  for (const id of ['rodS1','reelS1','brownShorts']) {
    hero.bag[id]=1;
    RPG.command(state,'equip',id);
  }
  hero.condition = {rod:27,reel:74};
  // Ordinary fish with a 10-point rod hit, without additional champion wear.
  const fish = RPG.roll(state,'fishing',waters,profiles,()=>0.04,false,()=>0.9);
  expectWear(state,'rod','26/100','low');
  expectWear(state,'reel','73/100');
  assert.equal(fish.rodDamage,10);
  state.trips.cast = fish;
  RPG.command(state,'fightWear','cast');
  expectWear(state,'rod','16/100','low');
  expectWear(state,'reel','73/100');
  RPG.land(state,fish);
  expectWear(state,'rod','17/100','low');
  expectWear(state,'reel','74/100');
  RPG.command(state,'repair',hero.rod,hero.hero);
  expectWear(state,'rod','100/100');
  expectWear(state,'reel','74/100');
});

test('the combined electric set keeps its wear separate from the starter pair across hero swaps and reloads',()=>{
  let state = profile();
  const hero = RPG.current(state);
  hero.condition = {rod:12,reel:53};
  hero.bag.electricRod = hero.bag.electricReel = 1;
  RPG.command(state,'electricOn');
  expectWear(state,'rod','100/100');
  expectWear(state,'reel','100/100');
  hero.condition = {rod:45,reel:19};
  RPG.command(state,'create','sanji');
  expectWear(state,'rod','100/100');
  expectWear(state,'reel','100/100');
  state = JSON.parse(JSON.stringify(state));
  RPG.command(state,'select','nami');
  expectWear(state,'rod','45/100','low');
  expectWear(state,'reel','19/100','low');
  RPG.command(state,'electricOff');
  expectWear(state,'rod','12/100','low');
  expectWear(state,'reel','53/100');
  RPG.command(state,'electricOn');
  expectWear(state,'rod','45/100','low');
  expectWear(state,'reel','19/100','low');
});

test('both versions of the staff are exempt from wear while electric gear still wears out',()=>{
  const state = profile(), hero = RPG.current(state);
  const cast = () => RPG.roll(state,'fishing',waters,profiles,()=>0.55,false,()=>0.9);
  for(const prefix of ['','lab_']){
    hero.bag[prefix+'staffUpper'] = hero.bag[prefix+'staffLower'] = 1;
    RPG.command(state,'staffOn');
    assert.equal(hero.rod,prefix+'staffUpper');
    cast();
    expectWear(state,'rod','무제한','unlimited');
    expectWear(state,'reel','무제한','unlimited');
    RPG.command(state,'staffOff');
  }
  hero.bag.electricRod = hero.bag.electricReel = 1;
  RPG.command(state,'electricOn');
  cast();
  expectWear(state,'rod','99/100');
  expectWear(state,'reel','99/100');
});

test('the main lobby and casting display follow the same active hero and hide when signed out',()=>{
  const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
  assert.match(html,/<script src="rpg\/standby-wear\.js\?v=[^"]+"><\/script>/);
  function panel(id){
    const markup=html.match(new RegExp('<div id="'+id+'"[^>]*hidden>(.*?)</div>','s'))[1];
    const parts={};
    for(const key of ['rod','reel']){
      assert.ok(markup.includes('data-part="'+key+'"'));
      const b={};
      parts[key]={dataset:{},style:{setProperty(k,v){this[k]=v}},querySelector:s=>s==='b'?b:null,b};
    }
    assert.match(markup,/릴 성능 <b class="reelPerformance">/);
    const performance={dataset:{},b:{},small:{},'.reelPerformance':{dataset:{}},querySelector(key){return this[key]}};
    return {parts,performance,querySelector:s=>s==='.rodPerformance'?performance:parts[s.match(/"(.*?)"/)[1]]};
  }
  assert.ok(html.indexOf('id="babaQuota"')<html.indexOf('id="menuWear"'));
  assert.ok(html.indexOf('id="menuWear"')<html.indexOf('id="start"'));
  assert.match(html,/body:not\(\[data-phase="ready"\]\):not\(\[data-phase="waiting"\]\):not\(\[data-phase="bite"\]\) #readyWear\{display:none\}/);
  const nodes={menuWear:panel('menuWear'),readyWear:panel('readyWear'),repairHint:{},rpgPanel:{hidden:true},rpgShop:{}};
  const $=id=>nodes[id];
  const state=profile();
  const refresh=html.slice(html.indexOf(' function refresh(){'),html.indexOf(' function sellItems('));
  const update=runInNewContext(scripts[2]+'\n'+refresh+'\nrefresh',{
    testPlay:null,state,RPG,$,document:{getElementById:$,body:{toggleAttribute(key,value){nodes[key]=value}}},hero:()=>RPG.current(state),renderBreadQuota(){},setStatusText(){}
  });
  const c=RPG.current(state);
  c.condition={rod:18,reel:-2};
  update();
  assert.equal(nodes.repairHint.hidden,false);
  for(const display of [nodes.menuWear,nodes.readyWear]){
    assert.equal(display.hidden,false);
    assert.equal(display.performance.b.textContent,'68%');
    assert.equal(display.performance['.reelPerformance'].textContent,'사용 불가');
    assert.equal(display.parts.rod.b.textContent,'18/100');
    assert.equal(display.parts.rod.dataset.tone,'low');
    assert.equal(display.parts.rod.style['--remaining'],'18%');
    assert.equal(display.parts.reel.dataset.tone,'broken');
    assert.equal(display.parts.reel.b.textContent,'0/100');
  }
  assert.match(nodes.repairHint.textContent,/릴 내구도가 0/);
  c.condition={rod:49.3,reel:46.5};
  update();
  for(const display of [nodes.menuWear,nodes.readyWear]){
    assert.equal(display.performance.b.textContent,'99.3%');
    assert.equal(display.performance['.reelPerformance'].textContent,'96.5%');
    assert.equal(display.performance['.reelPerformance'].dataset.tone,'low');
    assert.equal(display.parts.reel.style['--remaining'],'46.5%');
    assert.equal(display.parts.reel.b.textContent,'46.5/100');
  }
  c.condition={rod:0,reel:12};
  update();
  assert.match(nodes.repairHint.textContent,/로드 내구도가 0/);
  for(const display of [nodes.menuWear,nodes.readyWear]){
    assert.equal(display.performance.b.textContent,'사용 불가');
    assert.equal(display.performance['.reelPerformance'].textContent,'62%');
    assert.match(display.parts.rod.title,/수리 필요/);
  }
  RPG.command(state,'create','sanji');
  update();
  assert.equal(nodes.repairHint.hidden,true);
  assert.equal(nodes.menuWear.parts.rod.b.textContent,'100/100');
  assert.equal(nodes.readyWear.parts.reel.dataset.tone,'normal');
  assert.equal(nodes['data-fire-fairy'],false);
  state.fireFairyRescued=true;
  update();
  assert.equal(nodes['data-fire-fairy'],false);
  const active=RPG.current(state);
  active.xp=RPG.xpForLevel(175);
  for(const id of Object.keys(RPG.ignionRecipe)){
    active.bag[id]=1;
    active[RPG.goods[id].type]=id;
  }
  update();
  assert.equal(nodes['data-fire-fairy'],true);
  for(const slot of ['hat','shirt','pants','boots']){
    const item=active[slot];
    active[slot]=null;update();
    assert.equal(nodes['data-fire-fairy'],false);
    active[slot]=item;update();
    assert.equal(nodes['data-fire-fairy'],true);
    assert.equal(state.fireFairyRescued,true);
  }
  state.active=null;
  update();
  assert.equal(nodes['data-fire-fairy'],false);
  assert.ok(nodes.menuWear.hidden&&nodes.readyWear.hidden&&nodes.repairHint.hidden);
});

test('fight wear notice shows only actual losses in tenths, including extra rod damage',()=>{
  const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
  const code=html.slice(html.indexOf('function fightWearNotice('),html.indexOf('let megaWarning='));
  const hero={condition:{rod:20,reel:20}},BABA={hero:()=>hero};
  const notice=runInNewContext(code+'\nfightWearNotice',{RPG,BABA});
  assert.equal(notice({rodDamage:0.7}),'로드 내구도가 0.7 추가 감소했습니다.');
  const fish={cm:210,champion:true,rodDamage:4.9,reelDamage:2.1};
  assert.match(notice(fish),/로드·릴 각각 −2\.1\n로드 추가 파손 −2\.8$/);
  hero.condition={rod:1.4,reel:.7};
  assert.match(notice(fish),/로드 −1\.4 · 릴 −0\.7$/);
  hero.condition={rod:.3,reel:10};
  assert.match(notice(fish),/로드 −0\.3 · 릴 −2\.1$/);
});
