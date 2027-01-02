const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path'),root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const source=read('rpg/model.js'),combat=read('rpg/crystal/combat.js');
const points='fishing rocks deep windmill mystery scylla egghead kingdom lighthouse sunkenGate dreamIsland blackRoad blackSea descendantsSea darkSea poseidonSea ghostIsland crystalGate crystalCastle glacierRoad kuwaIsland oceanLight witchIsland scientistIsland volcanoIsland tradeHarbor knightCanal nasrSea lostSouls homecoming'.split(' ');
function model(code){
 const c=vm.createContext({console});vm.runInContext(code+'\nglobalThis.RPG=RPG;',c);
 vm.runInContext(combat+'\nglobalThis.CrystalCombat=CrystalCombat;',c);return c;
}
const client=model(source);
const rand=(...a)=>{let i=0;return()=>{assert.ok(i<a.length,'unexpected random roll');return a[i++]}};
const empty={slots:[]};
for(const p of points){
 const active=points.indexOf(p)>=17 && p!=='oceanLight';
 for(const boss of [false,true]){
  test(p+' '+(boss?'boss':'ordinary')+' base and actual trigger',()=>{
   const expected=active?(boss?0.20:0.10):0;
   assert.equal(client.RPG.counterChance(p,boss),expected);
   
   const fish={loc:p,boss};
   if(!expected){assert.equal(client.CrystalCombat.counter(fish,empty,rand()),null);return;}
   assert.equal(client.CrystalCombat.counter(fish,empty,rand(expected-1e-8)),'reflect');
   assert.equal(client.CrystalCombat.counter(fish,empty,rand(expected)),null);
  });
 }
}
test('mixed double-hook uses one higher boss chance; two ordinary fish use one ordinary chance',()=>{
 const hero={slots:[]};
 for(const [first,second] of [[true,false],[false,true],[true,true],[false,false]]){
  const chance=(first||second)?0.2:0.1;
  const fish={loc:'homecoming',boss:first,doubleHit:true,secondFish:{boss:second}};
  assert.equal(client.CrystalCombat.counter(fish,hero,rand(chance-1e-8)),'reflect');
  assert.equal(client.CrystalCombat.counter(fish,hero,rand(chance)),null);
 }
});
test('reflect guard 50% and 90% cap still apply after a reflect trigger',()=>{
 const {RPG,CrystalCombat}=client;
 RPG.goods.fixture50={reflectGuard:.50,singleEquipKind:'fixture50'};
 RPG.goods.fixture60={reflectGuard:.60,singleEquipKind:'fixture60'};
 const h50={slots:['fixture50']},h90={slots:['fixture50','fixture60']},dup={slots:['fixture50','fixture50']};
 assert.equal(RPG.crystalStats(h50).reflectGuard,.50);
 assert.equal(RPG.crystalStats(h90).reflectGuard,.90);
 assert.equal(RPG.crystalStats(dup).reflectGuard,.50);
 const f={loc:'crystalGate',boss:true};
 assert.equal(CrystalCombat.counter(f,h50,rand(.199,.4999)),'guard');
 assert.equal(CrystalCombat.counter(f,h50,rand(.199,.5)),'reflect');
 assert.equal(CrystalCombat.counter(f,h90,rand(.199,.8999)),'guard');
 assert.equal(CrystalCombat.counter(f,h90,rand(.199,.9)),'reflect');
 assert.equal(CrystalCombat.counter(f,h90,rand(.2)),null);
 assert.match(RPG.counterSummary('crystalGate',false,h90),/실제 반사 확률 1%/);
 assert.match(RPG.counterSummary('crystalGate',true,h90),/실제 반사 확률 2%/);
});
test('display shows regular and boss separately and no timed change',()=>{
 const page=read('index.html'),log=read('rpg/gate/logbook.js');
 assert.match(page,/rpg\/model.js\?v=counter105-10-20-1/);
 assert.match(page,/rpg\/gate\/logbook.js\?v=counter105-10-20-1/);
 assert.match(page,/일반어 반사/);assert.match(log,/일반어 10%, 보스 20%/);
 assert.match(log,/대양 시간제 랭킹전은 별도/);
});
