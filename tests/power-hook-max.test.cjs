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
const chance = (c,fish={}) => RPG.powerHookMax(c,fish).chance;

// Integrate the real tier draw over all starting tiers and equal slices of the second roll.
function hits(c, fish={}) {
  let count=0;
  for (let tier=0;tier<16;tier++) for (let band=0;band<1500;band++) {
    let draws=0;
    const actual=RPG.hookTier(c,fish.boss,()=>draws++===0?(tier+.5)/16:(band+.5)/1500,fish.large,fish.mega,false,fish.pet);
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
  assert.equal(chance({...gear,stats:c.stats},{mega:true,boss:true}),.30);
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
test('boss and large conditions are distinct, mega overrides both caps',()=>{
  const boss={boss:true}, big={boss:true,large:true}, mega={...big,mega:true};
  assert.equal(chance(gear,boss),.39375);
  assert.equal(chance(gear,big),.425);
  assert.equal(chance(gear,{boss:true,champion:true}),.425);
  assert.equal(chance(gear,{boss:true,mega:true}),.30);
  assert.equal(chance({...gear,hero:'nami'},big),.175);
  assert.equal(chance(gear,{mega:true}),.175);
  assert.equal(hits(gear,big),10200);
  assert.equal(hits(gear,mega),7200);
  assert.equal(chance({...gear,slots:Array(4).fill('bladeNecklace')},{large:true}),.30);
});
test('ceilings remain effective when a future rod exceeds current roll limits',()=>{
  const c={...gear,rod:'futureRod'};
  RPG.goods.futureRod={maxBoost:1000};
  try{
    for(const [fish,cap] of [[{},.35],[{large:true},.40],[{boss:true},.45],[{boss:true,large:true},.45],[{mega:true},.30],[{boss:true,mega:true},.30]]){
      assert.equal(chance(c,fish),cap);
    }
  }finally{delete RPG.goods.futureRod}
});
test('a charged cast uses the same MAX ceilings in the live tier draw, even with growth and equipment',()=>{
  const c={...gear,jig:'fullMoonJig',shirt:'captainJacket',stats:[80],slots:Array(4).fill('bladeNecklace')};
  for(const [fish,cap] of [[{},.35],[{large:true},.40],[{boss:true},.45],[{mega:true},.30],[{boss:true,mega:true},.30]]){
    const ticket={...fish,pet:'bokgil'};
    assert.equal(chance(c,ticket),cap);
    assert.equal(hits(c,ticket),24000*cap);
  }
});
test('inventory distinguishes boss, large and mega results and uses actual MAX effects',()=>{
  const html=read('index.html');
  const build=vm.runInNewContext(html.slice(html.indexOf(' function maxChancePanel('),html.indexOf(' function renderShelves('))+'\nmaxChancePanel',{RPG});
  const node=(tag,cls,value)=>({tag,cls,value,children:[],append(...nodes){this.children.push(...nodes)}});
  const fight={instantLandChance:.3,powerHookStunChance:.9,powerStunSeconds:3};
  const panel=build({...gear,stats:[10,0,0,0]},fight,node);
  const grid=panel.children.find(x=>x.cls==='maxChanceGrid');
  assert.deepEqual(grid.children.map(x=>x.children[1].value),['14.475%','17.6%','39.475%','42.6%','17.6%','30%']);
  assert.match(panel.children.find(x=>x.value?.includes('후킹 1P당')).value,/현재 10P로 \+0\.1%p/);
  assert.match(panel.children.find(x=>x.cls==='maxChanceExtras').value,/30%.*3초 스턴 90%/);
  const active=build({...gear,pets:{active:'tan',owned:{tan:1},food:0}},fight,node);
  const cells=active.children.find(x=>x.cls==='maxChanceGrid').children;
  assert.match(active.children.find(x=>x.value?.includes('김탄')).value,/장비와 합산해 어종별 상한 적용/);
  assert.deepEqual(cells.map(x=>x.children[1].value),['24.375%','27.5%','45%','45%','27.5%','30%']);
  assert.deepEqual(cells.map(x=>x.children[2].value),grid.children.map(x=>x.children[2].value));
});
