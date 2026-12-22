'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const options=read('index.html').split('id="location"')[1].split('</select>')[0];
const points=Array.from(options.matchAll(/<option[^>]*value="([^"]+)"/g),m=>m[1]);
const hosts={naturalWidth:413,naturalHeight:720},boat={naturalWidth:720,naturalHeight:492};
const BabaArt={
 image:url=>url.endsWith('tender.webp')?boat:hosts,
 ready:Boolean,material:image=>image
};
const ship=vm.runInNewContext(read('rpg/sail/foredeck.js')+';SailingShip',{BabaArt});
function draw(point,w,h,view,t){
 const sprites=[];
 const ctx={save(){},restore(){},translate(){},scale(){},fillRect(){},
  createRadialGradient:()=>({addColorStop(){}}),beginPath(){},moveTo(){},quadraticCurveTo(){},stroke(){},
  drawImage(image,x,y,width,height){sprites.push({image,x,y,width,height})}};
 ship.guests(ctx,w,h,point,view,t);
 return sprites;
}
const sizes=[[320,278],[390,414],[390,750],[508,1180],[844,290],[1280,720]];

test('every selectable point and a new scene draw one visible Bungman pair',()=>{
 assert.ok(points.includes('knightCanal'));
 for(const point of [...points,'futureCove'])for(const [w,h] of sizes){
  const view={ih:h,fit:1,sy:0};
  for(const time of [0,1,3]){
   const sprites=draw(point,w,h,view,time);
   assert.equal(sprites.filter(s=>s.image===hosts).length,1,point);
   for(const s of sprites){
    assert.ok(s.x>=0&&s.y>=0&&s.width>0&&s.height>0&&s.x+s.width<=w&&s.y+s.height<=h,point);
   }
  }
 }
});

test('a custom pier needs no image transform and the launch clears residents and Robinson',()=>{
 const residents=['descendantsSea','crystalCastle','glacierRoad','kuwaIsland','scientistIsland','volcanoIsland','tradeHarbor','knightCanal'];
 for(const [w,h] of sizes)for(const point of residents){
  const view=point==='tradeHarbor'?{captain:{},castY:h*.665}:point==='knightCanal'?{zod:{x:w*.76},castY:h*.664}:{castY:h*.62};
  for(const time of [0,1,3]){
   const [hull,pair]=draw(point,w,h,view,time);
   assert.equal(hull.image,boat);
   assert.equal(pair.image,hosts);
   assert.ok(hull.x+hull.width<w*.37,point);
   assert.ok(Math.abs(hull.y+hull.height*.986-(view.captain?h*.55:view.castY))<=h*.003,point);
   assert.ok(Math.abs(pair.y+pair.height-(hull.y+hull.height*.748))<.001,point);
  }
 }
});
