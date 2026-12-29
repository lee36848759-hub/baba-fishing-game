'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const html=read('index.html');
const {RPG,waters,profiles,PoseidonChain,DarkTrial}=runInNewContext(
  ['model','fish','dark/species','dark/engine','poseidon/species','poseidon/chain']
    .map(name=>read('rpg/'+name+'.js')).join('\n')+'\n;({RPG,waters,profiles,PoseidonChain,DarkTrial})');
const shirt='poseidonShirt',pants='poseidonPants',arm='poseidonManica',lab='lab_'+arm;
const gear=[shirt,pants,arm],near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' ≠ '+expected);
const pieceRate=.0015*.75;
function player(level=99){
  const state=RPG.fresh(),cmd=(...args)=>RPG.command(state,...args);
  cmd('create','nami');
  const c=RPG.current(state);
  Object.assign(c,{xp:RPG.xpForLevel(level),rod:'blackKnightRod',reel:'blackKnightReel'});
  return {state,cmd,c};
}

test('all three fixed Poseidon treasures and the enhanced manica require Lv.99',()=>{
  assert.deepEqual([...RPG.poseidonGear],gear);
  assert.equal(RPG.poseidonGearChance,pieceRate);
  const {cmd,c,state}=player(98);
  for(const [id,type] of [[shirt,'shirt'],[pants,'pants'],[arm,'acc'],[lab,'acc']]){
    const g=RPG.goods[id];
    assert.equal(g.level,99);
    assert.equal(g.type,type);
    assert.equal(g.treasure,true);
    assert.equal(g.epic,true);
    assert.equal(g.grade,undefined);
    assert.ok(!Object.hasOwn(RPG.epicEquipment,id));
    assert.equal(RPG.newsItem(id),true);
    assert.equal(RPG.soldInShop(g),false);
    assert.equal(RPG.requestKey(id),id);
    c.bag[id]=2;
    assert.throws(()=>cmd('equip',id,0),/레벨/);
  }
  c.xp=RPG.xpForLevel(99);
  for(const id of gear)cmd('equip',id,0);
  assert.equal(RPG.poseidonSet(c),true);
  for(const id of [arm,lab]){
    cmd('equip',id,0);
    for(const other of [arm,lab])assert.throws(()=>cmd('equip',other,1),/1개/);
  }
  c.xp=RPG.xpForLevel(98);
  RPG.poolInventory(state);
  assert.ok(!c.shirt&&!c.pants&&c.slots.every(x=>!x));
  for(const id of [...gear,lab])assert.equal(c.bag[id],2);
});

test('the shirt grants exactly 20% rod capacity and max health, pants heal 10 and reduce drag distance',()=>{
  const {c}=player();
  c.stats[3]=3;
  const limit=RPG.rodLimit(c),health=RPG.stats(c).maxHealth;
  c.shirt='blackTee';
  near(RPG.rodLimit(c),limit*1.1);
  c.shirt=shirt;
  near(RPG.rodLimit(c),limit*1.2);
  assert.equal(RPG.stats(c).maxHealth,Math.round(health*1.2));
  for(const ring of [null,'eclipseRing']){
    c.pants=null;c.slots[0]=ring;
    const base=RPG.fightStats(c),kit=RPG.healthEquipment(c);
    c.pants=pants;
    const fight=RPG.fightStats(c);
    near(fight.dragDistance,base.dragDistance*.8);
    near(fight.rushTension,base.rushTension);
    assert.equal(RPG.healthEquipment(c).heal10,kit.heal10+10);
  }
});

test('manica enhancement improves reeling tension and hook range but leaves the cooldown reduction at one second',()=>{
  const {cmd,c}=player();
  c.slots[1]='ancientRoyalCrown';
  const base=RPG.fightStats(c),cooldown=RPG.powerHookCooldown(c);
  c.bag[arm]=1;c.coins=RPG.labCost;
  cmd('equip',arm,0);
  for(const [id,bonus] of [[arm,.20],[lab,.24]]){
    if(id===lab)assert.equal(cmd('enhanceLab',arm,'acc0'),lab);
    assert.equal(c.slots[0],id);
    const fight=RPG.fightStats(c);
    near(fight.tension,base.tension*(1-bonus));
    near(fight.hookMin,base.hookMin*(1+bonus));
    near(fight.hookMax,base.hookMax*(1+bonus));
    near(fight.rushTension,base.rushTension);
    near(fight.dragDistance,base.dragDistance);
    assert.equal(RPG.powerHookCooldown(c),cooldown-1);
  }
});

test('only a complete set grants one guaranteed 30% rescue, preserving Hebe for the next crossing',()=>{
  for(const variant of [arm,lab]){
    const {c}=player();
    for(const missing of [...gear,null]){
      c.shirt=missing===shirt?null:shirt;c.pants=missing===pants?null:pants;
      c.slots=[missing===arm?null:variant,'hebeBlessing',null,null];
      assert.equal(RPG.poseidonSetCount(c),missing===null?3:2);
      assert.equal(RPG.poseidonSet(c),missing===null);
      assert.equal(RPG.healthEquipment(c).poseidonGuard,missing===null);
    }
    const kit=RPG.healthEquipment(c);
    let draws=0;
    const ctx={assignedCatch:{healthKit:kit},playerHealth:88.5,playerMaxHealth:200,notice(){},
      Math:Object.assign(Object.create(Math),{random(){draws++;return 0}})};
    runInNewContext(html.slice(html.indexOf('const anglerHealthLossMultiplier='),html.indexOf('function anglerStrength(')),ctx);
    ctx.tickHealthGear(9.99);
    assert.equal(ctx.playerHealth,88.5);
    ctx.tickHealthGear(.01);
    assert.equal(ctx.playerHealth,98.5);
    ctx.spendFightHealth(25); // 98.5 - 25 × 1.54 = 60, exactly 30%.
    assert.equal(ctx.playerHealth,160);
    assert.equal(kit.poseidonGuard,false);
    assert.equal(kit.hebeAttemptsLeft,2);
    assert.equal(kit.maxReady,false);
    assert.equal(draws,0);
    ctx.playerHealth=98.5;
    ctx.spendFightHealth(25);
    assert.equal(ctx.playerHealth,160);
    assert.equal(kit.hebeAttemptsLeft,1);
    assert.equal(kit.maxReady,true);
    assert.equal(draws,1);
  }
});

test('Dark Sea replay uses the manica hook, cooldown and reeling reduction, plus pants drag protection',()=>{
  function start(id){
    const {c,state}=player();
    if(id){c.pants=pants;c.slots[0]=id}
    return RPG.roll(state,'darkSea',waters,profiles,()=>.375).dark;
  }
  function movement(config,button,rush=false){
    const g=DarkTrial.create(config);
    if(rush)g.t=g.rush;
    const {distance,tension}=g;
    DarkTrial.step(g,button);
    return {distance:g.distance-distance,tension:g.tension-tension};
  }
  const base=start();
  for(const [id,bonus] of [[arm,.20],[lab,.24]]){
    const config=start(id);
    const g=DarkTrial.create(config);
    g.charge=DarkTrial.cooldown-DarkTrial.rate;
    DarkTrial.step(g,4);
    assert.equal(g.flash.key,'power');
    const plain=DarkTrial.create(base);
    plain.charge=base.cooldown;DarkTrial.step(plain,4);
    near(g.initial-g.distance,(plain.initial-plain.distance)*(1+bonus));
    assert.equal(config.cooldown,base.cooldown-DarkTrial.rate);
    near(movement(config,1).tension,movement(base,1).tension*(1-bonus));
    const pressure=cfg=>movement(cfg,1,true).tension-movement(cfg,0,true).tension;
    near(pressure(config),pressure(base)*(1-bonus));
    for(const rush of [false,true])near(movement(config,2,rush).distance,movement(base,2,rush).distance*.8);
  }
});

// Keep common loot fixed at a0 and drive only the independent draw after the mega check.
function cast(state,draws){
  let afterMega=false,i=0;
  const rand=()=>{if(!afterMega)return .001;afterMega=false;return draws[i++]};
  const mega=()=>{afterMega=true;return .8};
  const f=RPG.roll(state,'poseidonSea',waters,profiles,rand,false,mega);
  assert.equal(i,3);
  return [f,f.nextFight,f.nextFight.nextFight];
}

test('each stage has three disjoint 0.1125% windows, scaled once by both treasure and find bonuses',()=>{
  for(const boosted of [false,true]){
    const factor=boosted?1.5*1.2:1;
    for(const delta of [1e-8,pieceRate-1e-8,pieceRate+1e-8]){
      const {state,c}=player();
      if(boosted){c.jig='fullMoonJig';c.meal={id:'herring',left:1}}
      const chain=cast(state,gear.map((_,i)=>(i*pieceRate+delta)*factor));
      chain.forEach((f,i)=>{
        const expected=gear[i+Number(delta>pieceRate)];
        assert.equal(f.drop,expected||'a0');
        assert.equal(f.extraDrop??null,expected?'a0':null);
        assert.ok(gear.every(id=>!c.bag[id]),'unlanded catches cannot add stock');
      });
    }
  }
});

test('mega champions remain eligible and extreme find bonuses cap each piece at 1.6875 percent',()=>{
  const {state}=player();
  const mega=RPG.roll(state,'poseidonSea',waters,profiles,()=>.0005,false,()=>.001);
  for(const f of [mega,mega.nextFight,mega.nextFight.nextFight]){
    assert.equal(f.mega,true);
    assert.equal(f.drop,shirt);
    assert.equal(f.extraDrop,'a0');
  }
  // Synthetic boost exercises the probability cap independently of live item values.
  const actor=player();
  const jig=RPG.goods.fullMoonJig,find=jig.find;
  try{
    jig.find=20000;
    actor.c.jig='fullMoonJig';
    const cap=15*pieceRate;
    const chain=cast(actor.state,[cap-1e-8,cap+1e-8,2*cap+1e-8]);
    assert.deepEqual(chain.map(f=>f.drop),gear);
    const boundaries=cast(actor.state,[2*cap-1e-8,3*cap-1e-8,3*cap+1e-8]);
    assert.deepEqual(boundaries.map(f=>f.drop),[pants,arm,'a0']);
  }finally{jig.find=find}
});

test('Poseidon treasures never replace a reward at another point',()=>{
  for(const point of ['fishing','blackRoad','blackSea','descendantsSea','darkSea']){
    const {state}=player();
    if(point==='blackRoad')state.blackRoadUnlocked=true;
    const ticket=RPG.roll(state,point,waters,profiles,()=>.001,false,()=>.8);
    for(const id of gear)assert.ok(!JSON.stringify(ticket).includes(id),point+' awarded '+id);
  }
});

test('each saved stage credits both items exactly once, including after receipt replay',()=>{
  const {state}=player();
  let id=crypto.randomUUID();
  state.trips[id]=cast(state,[.001,.002,.003])[0];
  state.trips[id].overload=true;
  const aborted=JSON.stringify(state);
  let stored=aborted;
  const localStorage={getItem:()=>stored,setItem(_,value){stored=value}};
  const localOp=runInNewContext(require('./period-context.cjs')+html.slice(html.indexOf('function localOp('),html.indexOf('// Keep the last level seen'))+'\n;localOp',
    {localStorage,store:'test',crypto,day:()=>'2026-12-14',RPG,waters,PoseidonChain});
  assert.throws(()=>localOp('saveCatch',{playId:id}),/버티지/);
  assert.equal(stored,aborted);
  state.trips[id].overload=false;
  stored=JSON.stringify(state);
  for(const [i,item] of gear.entries()){
    const result=localOp('saveCatch',{playId:id});
    assert.equal(result.landedDrop,item);
    assert.equal(result.landedExtraDrop,'a0');
    const c=RPG.current(result.rpg);
    assert.equal(c.bag.a0,i+1);
    assert.deepEqual(gear.map(id=>c.bag[id]||0),gear.map((_,k)=>Number(k<=i)));
    const before=stored,retry=localOp('saveCatch',{playId:id});
    assert.equal(retry.nextPlayId,result.nextPlayId);
    assert.equal(retry.landedDrop,item);
    assert.equal(stored,before);
    id=result.nextPlayId;
  }
});

test('the crossing and Poseidon reduce final low-level treasure and scrap intervals by 25%',()=>{
  for(const point of ['blackRoad','poseidonSea']){
    // The crossing opens on a fishing-point champion. Both tables include the same accessories.
    function first(draw){
      const {state}=player();
      state.blackRoadUnlocked=true;
      const opening=point==='blackRoad'?[0,0]:[0];
      const draws=[...opening,.9,.9,.9,draw];
      return RPG.roll(state,point,waters,profiles,()=>draws.shift()??.9,false,()=>.9).drop;
    }
    // Original conditional weights were 0.12% ancient and the remaining 5.88% scrap.
    // Scale the final intervals after retention, keeping the scrap split even.
    const empty=1-.0078,ancientEnd=(.0078+empty*.0012)*.75,scrapEnd=(.0078+empty*.06)*.75;
    for(const [cutoff,before,after] of [
      [.0015,'a0','a1'],
      [ancientEnd,'ancientreel0','rustRod'],
      [(ancientEnd+scrapEnd)/2,'rustRod','rustReel'],
      [scrapEnd,'rustReel',null]
    ]){
      assert.equal(first(cutoff-1e-12),before,point);
      assert.equal(first(cutoff+1e-12),after,point);
    }
  }
});
