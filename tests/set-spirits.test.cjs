'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const root=join(__dirname,'..');
const read=file=>readFileSync(join(root,'rpg',file),'utf8');
const {PointBadges,SetSpirits}=runInNewContext(['model.js','point-badges.js','set-spirits.js'].map(read).join('\n')+'\n;({PointBadges,SetSpirits})',{
 Image:class{},document:{head:{append(){}},createElement:()=>({})}
});
const outfits={
 captain:{hat:'captainHat',shirt:'captainJacket',boots:'captainBoots'},
 snow:{hat:'snowHat',shirt:'snowShirt',pants:'snowPants',boots:'snowBoots'},
 witch:{hat:'witchHat',shirt:'witchCloak'},
 souls:{hat:'soulHat',shirt:'soulShirt',pants:'soulPants',boots:'soulBoots'},
 poseidon:{shirt:'poseidonShirt',pants:'poseidonPants',slots:['poseidonManica']},
 santa:{shirt:'santaShirt',pants:'santaPants'},
 ignion:{hat:'ignionHat',shirt:'ignionShirt',pants:'ignionPants',boots:'ignionBoots'}
};
const p={x:155,bodyHeight:172,ground:361,lift:0};
function render(id,pose=p,right=390,t=0,reduced=false){
 const calls=[];
 const ctx={save(){},restore(){},globalAlpha:1,beginPath(){},moveTo(){},lineTo(){},fill(){},
  getTransform:()=>({a:2}),translate(x,y){Object.assign(this,{x,y})},
  drawImage(image,sx,sy,sw,sh,x,y,w,h){
   assert.equal(image,SetSpirits.sheet);assert.equal(sw,192);assert.equal(sh,192);
   assert.equal(w,h);calls.push({i:sx/192,x:this.x+x,y:this.y+y,w});
  }};
 SetSpirits.draw(ctx,id,pose,right,t,reduced);
 return calls;
}
test('a complete outfit gets its own companion independently of the point medal',()=>{
 Object.assign(SetSpirits.sheet,{naturalWidth:1344,naturalHeight:192});
 assert.deepEqual(render(''),[]);
 for(const [id,pieces] of Object.entries(outfits)){
  const c={...pieces,pointBadge:'ghostIsland',titleEquipped:false,wingEquipped:false};
  assert.equal(PointBadges.setFor(c),id);
  const calls=render(id);
  assert.equal(calls.length,1);
  assert.equal(calls[0].i,Object.keys(SetSpirits.names).indexOf(id));
  for(const part of Object.keys(pieces)){
   const incomplete={...c,[part]:null};
   assert.equal(PointBadges.setFor(incomplete),'');
   assert.deepEqual(render(PointBadges.setFor(incomplete)),[]);
   assert.equal(incomplete.pointBadge,'ghostIsland');
  }
 }
});
test('sprite follows the actor, clears the right edge and stops for reduced motion',()=>{
 Object.assign(SetSpirits.sheet,{naturalWidth:1344,naturalHeight:192});
 for(const [pose,edge] of [[p,390],[{...p,x:49,cabin:true,bodyHeight:212},115],[{...p,wing:true},320]]){
  const [a]=render('captain',pose,edge,0);
  assert.ok(a.x>pose.x&&a.x+a.w<=edge);
  assert.notEqual(a.y,render('captain',pose,edge,.52)[0].y);
  assert.deepEqual(a,render('captain',pose,edge,.52,true)[0]);
  assert.equal(a.y-12,render('captain',{...pose,lift:12},edge,0)[0].y);
 }
 SetSpirits.sheet.naturalWidth=0;
 assert.deepEqual(render('captain'),[]);
});
