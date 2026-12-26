const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

// A small fixed shoal keeps size rolls deterministic without needing any artwork.
const waters={dreamIsland:['keeper','fish'],fishing:['boss','fish']};
const profiles={keeper:[120,180,40,120],boss:[120,180,40,120],fish:[100,150,.1,.15]};
const src=['rpg/model.js','rpg/dark/species.js','rpg/dark/engine.js'].map(read).join('\n');
const {RPG,DarkTrial}=vm.runInNewContext(src+'\n;({RPG,DarkTrial})',{waters,profiles});
function trip(loc='dreamIsland',roll=.5,equipment={}){
 const s=RPG.fresh();
 RPG.command(s,'create','luffy');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(110);
 for(const [slot,id] of Object.entries(equipment)){c.bag[id]=1;c[slot]=id}
 const f=s.trips.cast=RPG.roll(s,loc,waters,profiles,()=>roll);
 return {s,c,f};
}
const condition=c=>[c.condition.rod??100,c.condition.reel??100];

test('only champions contribute, once per 100cm, rounded and capped after combining both hooks',()=>{
 const champ=cm=>({cm,champion:true});
 const other={cm:1200,large:true,mega:true,boss:true};
 const both=(a,b)=>RPG.championWear({...a,doubleHit:true,secondFish:b});
 assert.equal(RPG.championWear(other),0);
 for(const [cm,points] of [[1,1],[100,1],[101,2],[999,10],[3500,10]]){
  assert.equal(RPG.championWear({...champ(cm),boss:true,mega:true}),points);
 }
 assert.equal(both(other,champ(101)),2);
 assert.equal(both(champ(45),other),1);
 assert.equal(both(champ(45),champ(55)),1);
 assert.equal(both(champ(750),champ(450)),10);
});

test('casting costs one, the fight charges both pieces even on loss, and landing never charges twice',()=>{
 const {s,c,f}=trip();
 const extra=Math.ceil(f.cm/100);
 assert.equal(f.champion,true);
 assert.deepEqual([f.rodDamage,f.reelDamage],[extra,extra]);
 assert.deepEqual(condition(c),[99,99]);
 RPG.command(s,'fightWear','cast');
 assert.deepEqual(condition(c),[99-extra,99-extra]);
 RPG.command(s,'fightWear','cast');
 RPG.land(s,f);
 assert.deepEqual(condition(c),[99-extra,99-extra]);
});

test('paired catch uses final length plus the existing random rod damage on landing fallback',()=>{
 const {s,c,f}=trip('dreamIsland',.04,{jig:'lureJig'});
 assert.ok(f.doubleHit&&f.secondFish.champion);
 const extra=Math.min(10,Math.ceil((f.cm+f.secondFish.cm)/100));
 assert.deepEqual([f.rodDamage,f.reelDamage],[10+extra,extra]);
 RPG.land(s,f);
 assert.deepEqual(condition(c),[89-extra,99-extra]);
});

test('non-champions and legacy rod-only tickets keep their original costs',()=>{
 const {s,c,f}=trip('fishing',.04);
 assert.ok(!f.champion);
 assert.deepEqual([f.rodDamage,f.reelDamage??0],[10,0]);
 delete f.reelDamage;
 RPG.command(s,'fightWear','cast');
 assert.deepEqual(condition(c),[89,99]);
});

test('upgraded staff remains immune to cast, champion and random wear',()=>{
 const {s,c,f}=trip('dreamIsland',.04,{rod:'forge3_lab_staffUpper',reel:'forge3_staffLower'});
 assert.ok(f.champion);
 RPG.command(s,'fightWear','cast');
 RPG.land(s,f);
 assert.deepEqual(condition(c),[100,100]);
});

test('delayed wear follows the cast starter or stored copy, not the replacement equipment',()=>{
 const {s,c,f}=trip('dreamIsland',.5,{reel:'rainbowReel'});
 c.bag.deepSeaRod=1;
 RPG.command(s,'equip','deepSeaRod');
 RPG.command(s,'starter','reel');
 RPG.command(s,'fightWear','cast');
 assert.deepEqual(condition(c),[100,100]);
 assert.equal(c.starterCondition.rod,99-f.rodDamage);
 assert.equal(c.wornStock.rainbowReel[0],99-f.reelDamage);
});

test('a destroyed rod does not cancel pending reel damage',()=>{
 const {s,c,f}=trip('dreamIsland',.5,{rod:'forge6_deepSeaRod'});
 c.coins=100000;c.bag.forgeStone=7;
 assert.equal(RPG.command(s,'forge',c.rod,'rod',()=>.99).outcome,'destroyed');
 RPG.command(s,'fightWear','cast');
 assert.deepEqual(condition(c),[100,99-f.reelDamage]);
});

test('Dark Trial charges actual champion waves on failure or early departure, preserving old tickets',()=>{
 for(const end of [1,DarkTrial.ticks,null]){
  const {s,c,f}=trip('darkSea',1/2**32);
  assert.ok(f.dark.championWear);
  if(end===null)delete f.dark.championWear;
  const g=DarkTrial.create(f.dark);
  let total=0,wave=0;
  while(g.t<(end??DarkTrial.ticks)){
   if(g.wave!==wave){wave=g.wave;total+=RPG.championWear(g.fish)}
   DarkTrial.step(g);
  }
  assert.ok(total>0);
  const failed=DarkTrial.settle(s,'cast',[],end===1,()=>.5,end??undefined);
  assert.equal(failed.completed,false);
  const hp=end===null?99:99-total;
  assert.deepEqual(condition(c),[hp,hp]);
  assert.throws(()=>DarkTrial.settle(s,'cast',[],false),/INVALID_OR_EXPIRED_PLAY/);
 }
});

test('successful Dark Trial replay bills each wave once, including lure pairs',()=>{
 const {s,c,f}=trip('darkSea',9/2**32,{rod:'deepSeaRod',reel:'rainbowReel',jig:'lureJig'});
 const g=DarkTrial.create(f.dark),trace=[];
 let total=0,wave=0;
 while(g.t<DarkTrial.ticks){
  if(g.wave!==wave){wave=g.wave;total+=RPG.championWear(g.fish)}
  const input=(DarkTrial.stage(g)==='rush'?2:1)|(g.charge>=g.config.cooldown?4:0);
  if(input!==g.mode)trace.push([g.t,input]);
  DarkTrial.step(g,input);
 }
 assert.ok(total>0&&g.caught.length>=DarkTrial.target);
 // An arbitrary short end tick must be ignored for a completed run.
 const result=DarkTrial.settle(s,'cast',trace,false,()=>.5,1);
 assert.equal(result.completed,true);
 assert.equal(result.championWear,total);
 assert.deepEqual(condition(c),[99-total,99-total]);
});
