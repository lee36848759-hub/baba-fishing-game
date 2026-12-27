const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const RPG = vm.runInNewContext(read('rpg/model.js') + '\nRPG');
const plain = { hero:'nami', slots:[] };
const gear = { hero:'luffy', slots:Array(4).fill('strawHat'), rod:'deepSeaRod', reel:'rainbowReel', jig:'poseidonShard' };
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' vs '+b);
const chance = (c,fish={}) => RPG.powerHookMax(c,fish).chance;

// Integrate the real tier draw over all starting tiers and equal slices of the second roll.
function hits(c, fish={}) {
  let count=0;
  for (let tier=0;tier<16;tier++) for (let band=0;band<1500;band++) {
    let draws=0;
    const actual=RPG.hookTier(c,fish.boss,()=>draws++===0?(tier+.5)/16:(band+.5)/1500,fish.large,fish.mega,false,fish.pet,undefined,fish.petLevel,fish.ultra);
    if(actual===15)count++;
    else assert.equal(actual,tier);
  }
  return count;
}
test('MAX uses one additive pool including copies, not separate gear multipliers',()=>{
  assert.equal(chance(plain),.0625);
  assert.equal(chance({...plain,reel:'rainbowReel'}),.08125);
  assert.equal(chance({...plain,slots:['ruby']}),.08125);
  assert.equal(chance({...plain,slots:['ruby'],reel:'rainbowReel'}),.10);
  assert.equal(chance({...gear,slots:['ruby','bladeNecklace','bladeNecklace','bladeNecklace']}),.25625);
  assert.equal(chance({...gear,slots:['bladeNecklace','keeperFang','ruby','ruby']}),.225);
  assert.equal(hits({...gear,slots:Array(4).fill('bladeNecklace')}),6450);
});
test('allocated hooking points add percentage points once after equipment and update the live tier roll',()=>{
  const state=RPG.fresh();
  RPG.command(state,'create','nami');
  const c=RPG.current(state);
  c.xp=RPG.xpForLevel(100);
  c.reel='rainbowReel';
  const base=chance(c);
  function borderlineHook(){
    const draws=[0,.0001];
    return RPG.hookTier(c,false,()=>draws.shift());
  }
  assert.equal(RPG.powerHookMax(c).growthBonus,0);
  RPG.command(state,'stat',null,1);
  assert.equal(chance(c),base);
  RPG.command(state,'reset');
  const reel=c.reel;c.reel=null;
  assert.equal(borderlineHook(),0);
  RPG.command(state,'stat',null,0);
  assert.equal(borderlineHook(),15);
  c.reel=reel;
  for(let i=1;i<99;i++)RPG.command(state,'stat',null,0);
  assert.ok(Math.abs(chance(c)-base-.0099)<1e-12);
  near(chance({...gear,stats:c.stats},{mega:true,boss:true}),.2649);
  RPG.command(state,'reset');
  assert.equal(chance(c),base);
});
test('royal options and set bonuses count once and only with the correct equipment',()=>{
  assert.equal(chance({...plain,rod:'blackKnightRod'}),.0625);
  assert.equal(chance({...plain,rod:'blackKnightRod',reel:'blackKnightReel'}),.125);
  assert.equal(chance({...plain,rod:'afterglowRod'}),.125);
  assert.equal(chance({...plain,rod:'royalrod_2000_45_63_20_4'}),.101875);
  assert.equal(chance({...plain,rod:'deepSeaRod',reel:'rainbowReel'}),.14375);
});
test('different gear bonuses scale the corresponding grade, including bosses with a higher grade',()=>{
  const boss={boss:true},big={...boss,large:true},mega={...big,mega:true};
  near(chance(gear,boss),.315);
  near(chance(gear,big),.34);
  near(chance(gear,{boss:true,champion:true}),.34);
  near(chance(gear,{boss:true,mega:true}),.255);
  near(chance({...gear,hero:'nami'},big),.14);
  near(chance(gear,{mega:true}),.105);
  near(chance(gear,{ultra:true}),.07);
  near(chance(gear,{ultra:true,boss:true}),.17);
  for(const fish of [big,mega,{ultra:true},{boss:true,ultra:true}]){
    // Each of 15 starting non-MAX tiers contributes half a bin of rounding at most.
    assert.ok(Math.abs(hits(gear,fish)-24000*chance(gear,fish))<=7.5);
  }
  assert.equal(chance({...gear,slots:Array(4).fill('bladeNecklace')},{large:true}),.30);
});
test('both the displayed and drawn base chances descend by grade, below the old 1/16 floor',()=>{
  for(const [fish,rate] of [[{},.0625],[{large:true},.0625],[{champion:true},.0625],[{boss:true},.05],
    [{mega:true},.0375],[{mega:true,boss:true},.0375],[{ultra:true},.025],[{ultra:true,boss:true},.025]]){
    const {base,chance:actual}=RPG.powerHookMax(plain,fish);
    assert.equal(base,rate);assert.equal(actual,rate);
    const counts=Array(16).fill(0),size=12000;
    for(let i=0;i<size;i++){
      const tier=RPG.hookTier(plain,fish.boss,()=>(i+.5)/size,fish.large,fish.mega,false,null,undefined,1,fish.ultra);
      counts[tier]++;
    }
    assert.equal(counts[15],size*rate);
    for(const n of counts.slice(0,15))assert.ok(Math.abs(n-size*(1-rate)/15)<1);
    const legacy=RPG.powerHookMax(plain,fish,12);
    assert.equal(legacy.chance,1/16);
    assert.equal(RPG.hookTier(plain,fish.boss,()=>.94,fish.large,fish.mega,false,null,12,1,fish.ultra),15);
    assert.equal(RPG.powerHookMax(plain,fish,14).chance,rate);
    assert.equal(RPG.hookTier(plain,fish.boss,()=>.94,fish.large,fish.mega,false,null,14,1,fish.ultra)===15,rate===1/16);
  }
});
test('Dark Trial rule 13 preserves the previous mega and ultra odds when replayed',()=>{
  for(const [fish,previous,roll] of [[{mega:true},.04,.961],[{ultra:true},.03,.972]]){
    for(const boss of [false,true]){
      assert.equal(RPG.powerHookMax(plain,{...fish,boss},13).chance,previous);
      const tier=rules=>RPG.hookTier(plain,boss,()=>roll,true,fish.mega,false,null,rules,1,fish.ultra);
      assert.equal(tier(13),15);
      assert.equal(tier(14),14);
    }
  }
});
test('a charged pet raises the limit only and both tiers and inventory respect the new limit',()=>{
  const c={...gear,rod:'futureRod',stats:[80]};
  RPG.goods.futureRod={maxBoost:1500};
  try{
    for(const [fish,cap] of [[{},.40],[{large:true},.40],[{boss:true},.35],[{boss:true,large:true},.35],
      [{mega:true},.30],[{boss:true,mega:true},.30],[{ultra:true},.25],[{ultra:true,boss:true},.25]]){
      near(chance(c,fish),cap);
      for(const [petLevel,add] of [[1,.01],[200,.05]]){
        const ticket={...fish,pet:'bokgil',petLevel};
        near(chance(c,ticket),cap+add);
        assert.equal(hits(c,ticket),Math.round(24000*(cap+add)));
      }
    }
  }finally{delete RPG.goods.futureRod}
});
test('inventory displays base, effective probability and ceiling per grade, with conditional gear separately',()=>{
  const html=read('index.html');
  const build=vm.runInNewContext(html.slice(html.indexOf(' function maxChancePanel('),html.indexOf(' function tradeLockButton('))+'\nmaxChancePanel',{RPG});
  const node=(tag,cls,value)=>({tag,cls,value,children:[],append(...nodes){this.children.push(...nodes)}});
  const fight={instantLandChance:.3,powerHookStunChance:.9,powerStunSeconds:3};
  const panel=build({...gear,stats:[10,0,0,0]},fight,node);
  const grid=panel.children.find(x=>x.cls==='maxChanceGrid');
  assert.deepEqual(grid.children.map(x=>x.children[0].value),['일반 · 기본 6.25%','보스 · 기본 5%','메가급 · 기본 3.75%','울트라급 · 기본 2.5%']);
  assert.deepEqual(grid.children.map(x=>x.children[1].value),['14.475%','31.6%','10.6%','7.1%']);
  assert.deepEqual(grid.children.map(x=>x.children[2].value),['상한 40%','상한 35%','상한 30%','상한 25%']);
  assert.match(panel.children.find(x=>x.value?.includes('조건부 장비')).value,/대어·챔피언 17.6%.*울트라급 보스 17.1%/);
  assert.match(panel.children.find(x=>x.value?.includes('후킹 1P당')).value,/현재 10P로 \+0\.1%p/);
  assert.match(panel.children.find(x=>x.cls==='maxChanceExtras').value,/3초 스턴 90%/);
  const odds=p=>p.children.find(x=>x.cls==='instantOdds').children[2].children.map(row=>row.children.map(td=>td.value));
  assert.deepEqual(odds(panel),[['일반','30%','70%'],['챔피언','30%','60%'],['보스','30%','50%'],['메가','45%','60%'],['울트라','30%','30%']]);
  const strike={...gear,stats:[10,0,0,0],xp:RPG.xpForLevel(115),wing:'strike'};
  assert.deepEqual(odds(build(strike,RPG.fightStats(strike),node)),[
   ['일반','60%','85%'],['챔피언','60%','75%'],['보스','60%','65%'],['메가','75%','75%'],['울트라','45%','45%']]);
  const active=build({...gear,stats:[0,0,0,0],pets:{active:'tan',owned:{tan:1},food:0}},fight,node);
  const cells=active.children.find(x=>x.cls==='maxChanceGrid').children;
  assert.match(active.children.find(x=>x.value?.includes('김탄')).value,/상한 \+1%p/);
  assert.deepEqual(cells.map(x=>x.children[1].value),['14.375%','31.5%','10.5%','7%']);
  assert.deepEqual(cells.map(x=>x.children[2].value),['상한 41%','상한 36%','상한 31%','상한 26%']);
});
