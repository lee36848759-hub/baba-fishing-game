'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {RPG,profiles,waters}=runInNewContext(['model','fish'].map(name=>
  readFileSync(join(__dirname,'../rpg',name+'.js'),'utf8')).join('\n')+'\n;({RPG,profiles,waters})');
const charms=['eclipseRing','predatorNecklace'],gear=[...charms,'fullMoonJig'];
function player(level=97){
  const state=RPG.fresh();
  const cmd=(...args)=>RPG.command(state,...args);
  cmd('create','nami');
  const c=RPG.current(state);
  c.xp=RPG.xpForLevel(level);
  return {state,c,cmd};
}
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-10, value+' ≠ '+expected);

test('moon scales exchange in exact stacks of 30, preserving duplicate jigs, other stock and coins',()=>{
  assert.equal(RPG.moonScaleCost,30);
  for(const qty of [0,29,30,31,60]){
    const {c,cmd}=player();
    Object.assign(c.bag,{moonScale:qty,fullMoonJig:1,rustRod:1});
    const balance=c.coins=313;
    cmd('equip','fullMoonJig');
    for(let i=1;i<=Math.floor(qty/30);i++){
      assert.equal(cmd('exchangeMoonJig','fullMoonJig'),'fullMoonJig');
      assert.equal(c.bag.moonScale,qty-i*30);
      assert.equal(c.bag.fullMoonJig,i+1);
    }
    const before=JSON.stringify(c);
    assert.throws(()=>cmd('exchangeMoonJig','fullMoonJig'),/달빛 비늘 30개/);
    assert.equal(JSON.stringify(c),before);
    assert.equal(c.coins,balance);
    assert.equal(c.jig,'fullMoonJig');
    assert.equal(c.bag.rustRod,1);
  }
});
test('fixed treasures retain their exact trade keys and scales are not vendor stock or sale items',()=>{
  const {state,c,cmd}=player();
  c.bag.moonScale=30;c.coins=100000;c.papaPasses=1;
  const before=JSON.stringify(state);
  for(const op of ['buy','sell','papaBuy','papaSell','buyGem','sellGem','buyScroll'])
    assert.throws(()=>cmd(op,'moonScale',1),/달빛 비늘/);
  assert.throws(()=>cmd('exchangeMoonJig','eclipseRing'));
  assert.equal(JSON.stringify(state),before);
  assert.equal(RPG.newsItem('moonScale'),false);
  assert.equal(RPG.gemBuyPrice('moonScale'),0);
  for(const id of [...gear,'moonScale']){
    assert.equal(RPG.soldInShop(RPG.goods[id]),false);
    assert.equal(RPG.requestKey(id),id);
    assert.equal(RPG.goods[id].grade,undefined);
    assert.equal(RPG.requestCatalog().filter(x=>x.id===id).length,1);
    assert.equal(Object.hasOwn(RPG.epicEquipment,id),false);
  }
  for(const id of charms)assert.equal(RPG.goods[id].epic,true);
  for(const id of gear)assert.equal(RPG.newsItem(id),true);
});
test('Lv.97 is required to equip all four accessory variants and the jig, including after a level decrease',()=>{
  const {state,c,cmd}=player(96);
  const both=charms.flatMap(id=>[id,'lab_'+id]);
  for(const id of [...both,'fullMoonJig']){
    c.bag[id]=2;
    assert.equal(RPG.goods[id].level,97);
    assert.throws(()=>cmd('equip',id,0),/레벨/);
  }
  c.xp=RPG.xpForLevel(97);
  for(const [slot,id] of charms.entries()){
    cmd('equip',id,slot);
    assert.throws(()=>cmd('equip',id,3),/1개/);
    assert.throws(()=>cmd('equip','lab_'+id,3),/1개/);
    cmd('equip','lab_'+id,slot);
    assert.throws(()=>cmd('equip',id,3),/1개/);
  }
  cmd('equip','fullMoonJig');
  assert.deepEqual([...c.slots],['lab_eclipseRing','lab_predatorNecklace',null,null]);
  c.xp=RPG.xpForLevel(96);
  RPG.poolInventory(state);
  assert.ok(c.slots.every(x=>x===null));assert.equal(c.jig,null);
  for(const id of [...both,'fullMoonJig'])assert.equal(c.bag[id],2);
});
test('ring and necklace stack with each other, with a distinct 30% fish health boundary',()=>{
  for(const [prefix,rate] of [['',1],['lab_',1.2]]){
    const {c}=player(),base=RPG.fightStats(c),wind=RPG.stats(c).wind,limit=RPG.rodLimit(c);
    c.slots[0]=prefix+'eclipseRing';
    const ring=RPG.fightStats(c);
    near(ring.rushTension,1-.3*rate);near(ring.dragDistance,1-.3*rate);
    near(RPG.rodLimit(c),limit*(1+.15*rate));
    near(ring.tension,base.tension);near(ring.line,base.line);
    c.slots[1]=prefix+'predatorNecklace';
    for(const hp of [100,30.01,30,0]){
      const multiplier=(1+.2*rate)*(hp<=30?1+.3*rate:1);
      const fight=RPG.fightStats(c,{},false,hp);
      near(fight.reelMiss,base.reelMiss*(1-.2*rate));
      near(fight.predatorWind,1+.2*rate);near(fight.predatorFinish,1+.3*rate);
      near(RPG.stats(c,{},hp).wind,wind*multiplier);
      near(fight.line,base.line/multiplier);
    }
    assert.match(RPG.accessoryEffect(c.slots[0]),rate===1?/−30%/:/−36%/);
    assert.match(RPG.accessoryEffect(c.slots[1]),/체력 30% 이하/);
  }
});
test('full moon jig boosts MAX and grants a five-second charge block without altering stun chance',()=>{
  const {c}=player();
  const base=RPG.fightStats(c),before=RPG.powerHookMax(c);
  c.jig='fullMoonJig';
  near(RPG.powerHookMax(c).chance,before.chance*1.5);
  assert.equal(base.rushBlockSeconds,0);
  assert.equal(RPG.fightStats(c).rushBlockSeconds,5);
  near(base.powerHookStunChance,RPG.fightStats(c).powerHookStunChance);
});
test('full moon jig increases the chance of unrecorded species from 20% to 30% on a 100-species point',()=>{
  for(const [jig,target] of [['j0',20],['fullMoonJig',30]]){
    const {state,c}=player();
    c.jig=jig;
    for(const id of waters.descendantsSea.slice(0,80))c.seen['descendantsSea/'+id]=true;
    let unseen=0;
    for(let i=0;i<100;i++){
      const draws=[.9,(i+.5)/100];
      const fish=RPG.roll(state,'descendantsSea',waters,profiles,()=>draws.shift()??.9,false,()=>.9);
      if(!c.seen['descendantsSea/'+fish.name])unseen++;
    }
    assert.equal(unseen,target);
  }
});
test('full moon jig scales the ordinary treasure candidate threshold by 1.5 exactly once',()=>{
  for(const [jig,threshold] of [['j0',.0015],['fullMoonJig',.00225]]){
    const {state,c}=player();
    c.jig=jig;
    for(const delta of [-1e-10,1e-10]){
      const draws=[.99,.5,.5,.5,.5,threshold+delta,.99];
      const fish=RPG.roll(state,'fishing',waters,profiles,()=>draws.shift()??0,false,()=>.99);
      assert.equal(fish.drop,delta<0?'a0':'a1');
    }
  }
});
