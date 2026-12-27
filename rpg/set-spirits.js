'use strict';
// One transparent sprite for each complete outfit, independent of titles and pets.
const SetSpirits=(()=>{
 const kinds={
  captain:[0,'해적선장 유령','#4ffff0'],
  snow:[1,'얼음 정령','#8aeaff'],
  witch:[2,'꼬마 마녀','#f39aff'],
  souls:[3,'작은 천사','#fff5ab'],
  poseidon:[4,'꼬마 해신','#70ffd1'],
  santa:[5,'작은 루돌프','#ffcb76'],
  ignion:[6,'불의 정령','#ff9a2b']
 };
 const names=Object.freeze(Object.fromEntries(Object.entries(kinds).map(([key,v])=>[key,v[1]])));
 const sheet=new Image();
 sheet.src='rpg/set-spirits.webp?v=1';
 function draw(ctx,id,p,right,time,still){
  if(!Object.hasOwn(kinds,id)||!sheet.naturalWidth||!(p.bodyHeight>0))return;
  const [index,,color]=kinds[id],H=p.bodyHeight;
  // The locker sheet sometimes leaves only a narrow strip to the actor's right.
  const space=right-p.x-3;
  if(space<12)return;
  const size=Math.min(58,Math.max(28,H*.255),space*.67);
  const t=still?0:time;
  const compact=p.hero==='chopper'&&!p.full;
  const dx=H*(compact ? .79 : p.wing ? .54 : .45)+size*.033*Math.sin(t*1.47);
  const x=p.x+Math.min(space-size/2,dx);
  const high=p.cabin ? (compact ? .28 : .51) : p.wing ? .54 : p.front ? .64 : .71;
  const y=Math.max(size*.54,p.ground-(p.lift||0)-H*high+size*.081*Math.sin(t*2.32));
  const tile=sheet.naturalHeight;
  ctx.save();
  ctx.translate(x,y);
  ctx.shadowColor=color;
  ctx.shadowBlur=Math.min(14,size*.13*ctx.getTransform().a);
  ctx.drawImage(sheet,index*tile,0,tile,tile,-size/2,-size/2,size,size);
  ctx.shadowBlur=0;
  // Three fading sparks rise around the outline. No particles persist on unequip.
  const alpha=ctx.globalAlpha;
  for(let i=0;i<3;i++){
   const u=(t*.52+.18+i/3)%1;
   const a=Math.sin(u*Math.PI),r=(.039+.023*a)*size;
   const sx=(i===1?-1:1)*(.3+Math.sin(u*4+i)*.14)*size,sy=(.62-u)*size;
   ctx.globalAlpha=alpha*a;
   ctx.fillStyle=i===1?color:'#fffddd';
   ctx.beginPath();
   ctx.moveTo(sx,sy-r*1.4);ctx.lineTo(sx+r*.22,sy-r*.2);ctx.lineTo(sx+r,sy);
   ctx.lineTo(sx+r*.22,sy+r*.2);ctx.lineTo(sx,sy+r*1.4);ctx.lineTo(sx-r*.22,sy+r*.2);
   ctx.lineTo(sx-r,sy);ctx.lineTo(sx-r*.22,sy-r*.2);ctx.fill();
  }
  ctx.restore();
 }
 return Object.freeze({names,sheet,draw});
})();
