'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=f=>readFileSync(join(__dirname,'..',f),'utf8');

function setup(){
 const art={complete:false,naturalWidth:0}, marks=[],stars=[];
 const gradient=()=>({addColorStop(){}});
 const nib={createLinearGradient:gradient,createRadialGradient:gradient,stroke(){},fill(){},fillRect(){},
   drawImage(source){assert.equal(source,art);this.loads=(this.loads||0)+1}};
 const document={head:{append(){}},createElement:()=>({getContext:()=>nib})};
 const model=runInNewContext(read('rpg/model.js')+';RPG');
 const RPG={headTitle:model.headTitle,monthlyTitlePlace:model.monthlyTitlePlace,isMaster:c=>!!c?.master,hasPolarSeal:c=>c.worn,goods:{overlordHelm:{art:'overlordHelm'}}};
 const env={PointBadges:{paint:(g,id,x,y,w)=>g.fillText(id,x,y,w)},document,BABA:{assets:{polarSeal:art}},RPG,Path2D:class{}};
 const {MasterUI,BabaArt}=runInNewContext(read('rpg/angler-art.js')+'\n'+read('rpg/souls/master.js')+'\n;({MasterUI,BabaArt})',env);
 const ctx={globalAlpha:.7,save(){this.before=this.globalAlpha},restore(){this.globalAlpha=this.before},
  drawImage(icon,x,y,w,h){marks.push({icon,x,y,w,h,alpha:this.globalAlpha})},
  beginPath(){},lineTo(){},closePath(){},fill(){stars.push(this.globalAlpha)}};
 const ready=()=>Object.assign(art,{complete:true,naturalWidth:420});
 const draw=(c,p={})=>MasterUI.draw(ctx,c,{hero:'robin',front:true,width:160,x:130,ground:410,lift:0,bodyHeight:250,...p},1,true);
 return {ctx,marks,stars,nib,draw,ready,BabaArt};
}

test('master crest waits for the seal texture, reuses its engraving and respects parent opacity',()=>{
 const {ctx,marks,stars,nib,draw,ready}=setup();
 draw({master:true});ready();draw({master:false});
 assert.equal(marks.length,0);
 draw({master:true,worn:false});
 assert.equal(marks.length,1);assert.equal(stars.length,0);
 draw({master:true,worn:true});
 assert.equal(marks.length,2);assert.ok(stars.length>0);
 assert.equal(marks[0].icon,marks[1].icon);assert.equal(nib.loads,1);
 assert.ok(marks[0].alpha>0&&marks[0].alpha<.7);assert.equal(ctx.globalAlpha,.7);
});

test('the seal follows the head in standby, four cast frames and landing, including a jump',()=>{
 const {marks,draw,ready,BabaArt}=setup();ready();
 for(const hero of Object.keys(BabaArt.poses)){
  for(let i=0;i<6;i++){
   const p={hero,original:i===0,front:i===5,frame:i-1,lift:i===5?24:0,baseline:1,height:250};
   const [u]=BabaArt.headSocket(p);
   draw({hero,master:true},p);
   const {x,y,w,h}=marks.at(-1);
   assert.ok(Math.abs(x+.51*w-(130+(u-.5)*160))<.1);
   assert.ok(y>=0&&y+h<=410-250-p.lift);
  }
 }
 assert.equal(marks.length,42);
});

test('one centered head mark survives in-place changes while seal sparks stay independent',()=>{
 const {ctx,marks,draw,ready,stars,BabaArt}=setup();
 const center=130+(BabaArt.headSocket({hero:'robin',front:true})[0]-.5)*160;
 ready();
 const log=[];
 Object.assign(ctx,{createLinearGradient:()=>({addColorStop(){}}),stroke(){},fillText:(id,x)=>log.push([id,x])});
 const c={master:true,worn:true,monthlyTitlePlace:3,pointBadge:'ghostIsland'};
 const check=(expected,m)=>{
  marks.length=log.length=stars.length=0;
  draw(c);
  assert.ok(stars.length>0);assert.equal(marks.length,m);
  assert.equal(log.length,expected?1:0);
  if(expected){assert.equal(log[0][0],expected);assert.ok(Math.abs(log[0][1]-center)<.1)}
 };
 check('ghostIsland',0);
 delete c.pointBadge;
 check('III',0);
 c.monthlyTitleOff=true;
 check('',1);
 c.masterTitleOff=true;
 check('',0);
});
