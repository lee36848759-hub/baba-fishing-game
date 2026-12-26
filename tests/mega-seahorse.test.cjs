const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const boss='검은 해마';
const waters={blackSea:[boss,'fish']};
const profiles={[boss]:[258,522,36,174],fish:[100,150,1,3]};
const src=fs.readFileSync(path.join(__dirname,'../rpg/model.js'),'utf8');
const RPG=vm.runInNewContext(src+'\n;RPG',{waters,profiles});

function cast({first=.5,rest=.5,grade=.5,forced=null,lure=false}={}){
 const s=RPG.fresh();
 RPG.command(s,'create','luffy');
 const c=RPG.current(s);
 c.xp=RPG.xpForLevel(90);
 if(lure){c.jig='lureJig';c.bag.lureJig=1}
 let start=true;
 const rand=()=>{if(!start)return rest;start=false;return first};
 const f=RPG.roll(s,'blackSea',waters,profiles,rand,false,()=>grade,forced);
 return {c,f};
}

function checkBoss(c,f){
 assert.equal(f.name,boss);
 assert.ok(f.boss&&f.mega&&!f.ultra);
 assert.equal(RPG.powerHookMax(c,f).cap,.30);
 assert.equal(RPG.catchXp(f),5);
 assert.equal(f.price,RPG.fishPrice({kg:f.kg,boss:true}));
}

test('natural and scheduled black seahorses always use Mega combat, including on an Ultra draw',()=>{
 for(const forced of [null,boss])for(const grade of [0,.065,.999]){
  const {c,f}=cast({first:forced ? .5 : .00999,forced,grade});
  checkBoss(c,f);
  assert.equal(RPG.megaRush(f,3).warning,'first');
  assert.equal(f.overload,false);
 }
});

test('the black seahorse on the second lure hook is Mega without changing the first fight',()=>{
 const {c,f}=cast({first:.5,rest:.001,lure:true});
 assert.ok(f.doubleHit&&!f.boss&&!f.mega&&!f.ultra);
 checkBoss(c,f.secondFish);
});

test('Black Sea keeps the boss threshold and triples non-boss Mega and Ultra chances',()=>{
 for(const [grade,expected] of [[.05999,'mega'],[.06,'ultra'],[.07499,'ultra'],[.075,'normal']]){
  const {f}=cast({first:.01,grade});
  assert.ok(!f.boss);
  assert.equal(f.mega?'mega':f.ultra?'ultra':'normal',expected);
 }
});
