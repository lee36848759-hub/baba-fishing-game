const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const html=read('index.html');
const slice=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const rig=read('rpg/glacier/tailor.js')+'\n'+read('rpg/fight-rig.js')+'\n'+slice('let equippedView;','function drawFigure(')+'\n({FightRig,gearArt})';
const epics=Object.keys(RPG.epicEquipment).map(kind=>RPG.rollEpic(kind,()=>.99));

test('every forged bag item keeps the matching original artwork, including S grade and research',()=>{
 const assets={};
 const thumbnail=vm.runInNewContext([
  read('rpg/glacier/tailor.js'),
  slice(' function lazyAsset(', ' const breadArt='),
  slice(' function thumbnail(', ' // Grip positions'),
  'thumbnail'
 ].join('\n'),{RPG,assets,Image:class{},scheduleTackle(){},
  document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}}),toDataURL:()=>'data:image/png;base64,test'})}});
 for(const id of Object.keys(RPG.goods)){
  if(!['rod','reel','acc'].includes(RPG.goods[id].type))continue;
  const base=thumbnail(id,RPG.goods[id]);
  assert.ok(assets[base].src,id);
  if(RPG.goods[id].fixedOptions)continue;
  for(const key of ['forge1_'+id,'forge7_lab_'+id])assert.equal(thumbnail(key,RPG.goods[key]),base,key);
 }
 for(const kind of Object.keys(RPG.canalItems)){
  const id=RPG.rollCanalItem(kind,()=>.5);
  for(const prefix of ['','lab_','forge7_lab_']){
   const key=prefix+id;
   assert.equal(assets[thumbnail(key,RPG.goods[key])].src,'rpg/canal/'+kind+'.webp',key);
  }
 }
 for(const id of epics)for(const prefix of ['','lab_']){
  const art=RPG.goods[id].art==='obsidianRod'?'blazingRod':RPG.goods[id].art;
  for(let n=0;n<=7;n++){
   const key=(n?'forge'+n+'_':'')+prefix+id,g=RPG.goods[key];
   assert.equal(g.grade,'S',key);
   assert.equal(assets[thumbnail(key,g)].src,assets[art].src+(n===7?'':'#s-grade'),key);
  }
 }
});

function equipped(rod,reel,now=0,reduced=false){
 const art={naturalWidth:316,naturalHeight:291};
 return vm.runInNewContext(rig,{
  RPG,performance:{now:()=>now},window:{matchMedia:()=>({matches:reduced})},currentLocation:'windmill',
  BabaArt:{image:()=>art,ready:()=>true,material:x=>x,reels:{},lights:{windmill:{ambient:"#7388a2",strength:.49}}},
  BABA:{hero:()=>({rod,reel}),assets:{[RPG.baseId(reel)]:art}}
 });
}

function renderLights(rod,reel,now=0,reduced=false){
 const {FightRig,gearArt}=equipped(rod,reel,now,reduced),colors=[],stack=[],stops=[],shadows=[];
 const ctx=new Proxy({
  globalAlpha:1,getTransform:()=>({b:0,d:1}),save(){stack.push([this.fillStyle,this.globalAlpha])},
  restore(){[this.fillStyle,this.globalAlpha]=stack.pop()},
  set shadowColor(value){shadows.push(value)},
  createRadialGradient(){return {addColorStop(at,value){stops.push(value);if(at===.24)this.hue=value}}},
  fillRect(){if(this.fillStyle.hue)colors.push(this.fillStyle.hue)}
 },{get:(obj,key)=>obj[key]??(()=>{})});
 const gear=gearArt();
 if(gear.sGradeRod||gear.forgeRod)FightRig.fightRodAura(ctx,gear,[{x:206,y:172},{x:100,y:40}]);
 FightRig.stageReel(ctx,gear,0,0,0,300);
 assert.equal(stack.length,0);
 return {gear,colors:[...new Set(colors)],stops,shadows};
}
const lights=(...args)=>renderLights(...args).colors;

test('each S-grade piece uses only its own stage effect, with no epic glow underneath +7',()=>{
 for(const id of epics)for(const prefix of ['','lab_']){
  const rod=RPG.goods[id].type==='rod';
  for(let n=0;n<=7;n++){
   const key=(n?'forge'+n+'_':'')+prefix+id;
   const {gear,colors,stops,shadows}=renderLights(rod?key:'rodS0',rod?'reelS0':key);
   if(rod){
    assert.equal(gear.sGradeRod,n<7,key);
    assert.equal(gear.forgeRod,n===7,key);
   }else assert.equal(gear.reelGlow,n===7?'forge':'epic',key);
   assert.equal(colors.length,n===7?7:0,key);
   assert.equal(stops.includes(rod?'rgba(133,231,255,.88)':'#fff5b8'),n<7,key);
   assert.equal(shadows.includes('#ffefa8'),!rod&&n<7,key);
   if(n===7)assert.deepEqual(shadows,[],key);
  }
 }
});

test('an S-grade +6 partner keeps its own effect next to a +7 piece',()=>{
 const rod=RPG.rollEpic('royalrod',()=>.99),reel=RPG.rollEpic('knight',()=>.99);
 for(const [r,n] of [[6,7],[7,6],[7,7]]){
  const {colors,stops,shadows}=renderLights('forge'+r+'_'+rod,'forge'+n+'_'+reel,0,true);
  assert.equal(colors.length,7);
  assert.equal(stops.includes('rgba(133,231,255,.88)'),r===6);
  assert.equal(stops.includes('#fff5b8'),n===6);
  assert.equal(shadows.includes('#ffefa8'),n===6);
 }
});

test('only +7 rods and reels get the rainbow lights, which respect reduced motion',()=>{
 assert.deepEqual(lights('lab_rodS0','reelS0'),[]);
 for(let n=1;n<=6;n++){
  assert.deepEqual(lights('forge'+n+'_rodS0','forge'+n+'_lab_reelS0'),[]);
  assert.deepEqual(lights('electricRod','forge'+n+'_electricReel'),[]);
 }
 for(const pair of [['forge7_rodS0','reelS0'],['rodS0','forge7_lab_reelS0'],['electricRod','forge7_electricReel'],['forge7_lab_electricRod','electricReel']]){
  const still=lights(...pair,0,true);
  assert.equal(still.length,7,pair.join('/'));
  assert.deepEqual(lights(...pair,1300,true),still);
  assert.notDeepEqual(lights(...pair,1300),still);
 }
});

test('a combined staff needs a +7 half and other gear keeps intrinsic effects',()=>{
 assert.equal(equipped('forge6_staffUpper','forge6_staffLower').gearArt().forgeRod,false);
 assert.equal(equipped('forge7_staffUpper','forge6_staffLower').gearArt().forgeRod,true);
 assert.equal(equipped('forge6_staffUpper','forge7_staffLower').gearArt().forgeRod,true);
 assert.equal(equipped(null,'forge6_rainbowReel').gearArt().reelGlow,'rainbow');
 assert.equal(equipped('forge6_rodS0','forge7_reelS0').gearArt().forgeRod,false);
 assert.equal(equipped('forge7_rodS0','forge6_reelS0').gearArt().reelGlow,null);
});

test('bag tiles and the reused detail popup show a rainbow only on +7 items, including accessories',()=>{
 const state=RPG.fresh();
 RPG.command(state,'create','nami');
 const c=RPG.current(state),nodes={};
 class Node{
  children=[];style={};
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  showModal(){this.open=true}
 }
 const $=id=>nodes[id]??=new Node();
 const {display,showBagItem}=vm.runInNewContext([
  slice(' function showBagItem(', ' function renderShelves('),
  slice('  function display(grid,title,imgKey', '  const starterRod=thumbnail('),
  '({display,showBagItem})'
 ].join('\n'),{
  RPG,c,state,$,category:'acc',stockType:'acc',busy:false,canLock:()=>false,Image:Node,document:{createElement:()=>new Node()},
  element:(_,className)=>Object.assign(new Node(),{className}),assets:{item:{src:'item.webp'}},thumbnail:()=>'item',
  gearEffect:()=>'',setEpicItemText:e=>e,tradeLockButton:()=>new Node()
 });
 for(const id of ['forge7_lab_poseidonManica','forge6_lab_poseidonManica','forge7_ruby','forge1_ruby','ruby','forge7_rodS0','forge6_reelS0']){
  const grid=new Node(),item=RPG.goods[id],max=RPG.forgeLevel(id)===7;
  c.bag[id]=1;
  display(grid,item.name,'item','',null,'',id);
  const stage=grid.children[0].children[0];
  assert.equal(stage.className.includes('forgeCharm'),max&&item.type==='acc',id);
  assert.equal(stage.children[0].className==='forgeAura',max,id);
  showBagItem(id,'');
  assert.equal($('bagItemImage').className==='forgeAura',max,id);
  $('bagItemDialog').open=false;
 }
});
