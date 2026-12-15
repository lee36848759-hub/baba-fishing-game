const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const RPG=vm.runInNewContext(read('rpg/model.js')+'\nRPG');
const html=read('index.html');
const slice=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const rig=read('rpg/fight-rig.js')+'\n'+slice('let equippedView;','function drawFigure(')+'\n({FightRig,gearArt})';

test('every forged bag item keeps the matching original artwork, including S grade and research',()=>{
 const assets={};
 const thumbnail=vm.runInNewContext([
  slice(' function lazyAsset(', ' const breadArt='),
  slice(' function thumbnail(', ' // Grip positions'),
  'thumbnail'
 ].join('\n'),{RPG,assets,Image:class{},scheduleTackle(){},
  document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}}),toDataURL:()=>'data:image/png;base64,test'})}});
 const epic=RPG.rollEpic('royalrod',()=>.99);
 for(const id of [...Object.keys(RPG.goods),epic]){
  if(!['rod','reel','acc'].includes(RPG.goods[id].type))continue;
  const base=thumbnail(id,RPG.goods[id]);
  assert.ok(assets[base].src,id);
  for(const key of ['forge1_'+id,'forge7_lab_'+id])assert.equal(thumbnail(key,RPG.goods[key]),base,key);
 }
 assert.match(assets[thumbnail(epic,RPG.goods[epic])].src,/#s-grade$/);
});

function lights(rod,reel,now=0,reduced=false){
 const art={naturalWidth:316,naturalHeight:291},colors=[],stack=[];
 const {FightRig,gearArt}=vm.runInNewContext(rig,{
  RPG,performance:{now:()=>now},window:{matchMedia:()=>({matches:reduced})},currentLocation:'windmill',
  BabaArt:{image:()=>art,material:x=>x,reels:{},lights:{windmill:{ambient:"#7388a2",strength:.49}}},
  BABA:{hero:()=>({rod,reel}),assets:{[RPG.baseId(reel)]:art}}
 });
 const ctx=new Proxy({
  globalAlpha:1,save(){stack.push([this.fillStyle,this.globalAlpha])},
  restore(){[this.fillStyle,this.globalAlpha]=stack.pop()},
  createRadialGradient(){return {addColorStop(at,value){if(at===.24)this.hue=value}}},
  fillRect(){if(this.fillStyle.hue)colors.push(this.fillStyle.hue)}
 },{get:(obj,key)=>obj[key]??(()=>{})});
 const gear=gearArt();
 if(gear.sGradeRod||gear.forgeRod)FightRig.fightRodAura(ctx,gear,[{x:206,y:172},{x:100,y:40}]);
 FightRig.stageReel(ctx,gear,0,0,0,300);
 assert.equal(stack.length,0);
 return [...new Set(colors)];
}

test('rainbow lights follow the equipped rod or reel, animate and respect reduced motion',()=>{
 assert.deepEqual(lights('lab_rodS0','reelS0'),[]);
 for(const pair of [['forge1_rodS0','reelS0'],['rodS0','forge7_lab_reelS0'],['electricRod','forge6_electricReel'],['rodB1','forge2_reelB1']]){
  const still=lights(...pair,0,true);
  assert.equal(still.length,7,pair.join('/'));
  assert.deepEqual(lights(...pair,1300,true),still);
  assert.notDeepEqual(lights(...pair,1300),still);
 }
});
