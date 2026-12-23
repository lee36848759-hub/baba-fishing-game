'use strict';
// One transparent strip per companion. Paws share a baseline across the
// three hand-drawn idle poses and the fourth, exhausted pose.
const StandbyPets=(()=>{
 // The delays are seconds on the existing scene clock. Draw the quick
 // parts of a peck or a head tilt once, with a longer hold at its apex.
 const actions={
  kkoko: {size:.39,rest:1.7,beats:[[1,.18],[0,.24],[1,.15],[0,.28],[2,.33]]},
  pair:  {size:.37,rest:1.5,beats:[[1,.68],[2,1.02],[1,.61]]},
  geumju:{size:.39,rest:2.1,beats:[[1,.24],[2,1.12],[1,.29]]},
  tan:   {size:.39,rest:1.8,beats:[[1,.18],[2,.27],[1,.17],[0,.2],[1,.19]]},
  bbaggu:{size:.40,rest:3.1,beats:[[1,.29],[2,1.28],[1,.33]]},
  daol:  {size:.4, rest:1.9,beats:[[1,.32],[2,.50],[1,.32]]},
  kkul:  {size:.39,rest:2.0,beats:[[1,.43],[2,.75],[1,.40]]},
  bokgil:{size:.40,rest:2.4,beats:[[1,.48],[2,.36],[1,.20],[2,.44],[1,.24]]}
 };
 let current;
 function pose(pet,action,time,sleep,reduce){
  if(sleep||reduce){
   pet.next=0;pet.beat=-1;
   return sleep?3:0;
  }
  if(!pet.next||time>pet.next+1){
   pet.beat=-1;
   pet.next=time+.8+Math.random();
  }else if(time>=pet.next){
   if(++pet.beat===action.beats.length)pet.beat=-1;
   pet.next=time+(pet.beat<0?action.rest*(.8+Math.random()):action.beats[pet.beat][1]);
  }
  return pet.beat<0?0:action.beats[pet.beat][0];
 }
 function draw(ctx,c,hero,w,h,scene,guests,time,reduce,contact){
  const id=c&&RPG.petState(c).active;
  if(!id||!Object.hasOwn(actions,id)){current=null;return}
  if(current?.id!==id){
   current={id,img:BabaArt.image('rpg/pets/'+id+'-idle.webp')};
  }
  const {img}=current;
  if(!BabaArt.ready(img))return;
  const sleep=!RPG.readyPet(c),action=actions[id];
  const frame=pose(current,action,time,sleep,reduce);
  const sw=img.naturalWidth/4,sh=img.naturalHeight;
  // During an event at sea the couple stands on the right. A landed
  // fish also hangs from the right hand on the returned point selector.
  // Reserve the rod-hand side from the first landing frame, before the turn.
  const left=hero.finished||hero.victory||(guests&&SailingShip.aboard(scene));
  const sign=left?-1:1;
  const small=!hero.soul&&hero.hero==='chopper',unit=hero.bodyHeight/(small?.56:1);
  const margin=Math.min(w*.039,unit*.09);
  const extent=Math.max(hero.width/2,small&&hero.wing?hero.wing.span*.54:0);
  // On a captain landing the angler moves to the far left. Keep a small
  // foreground spot for the pet even when a wing reaches the screen edge.
  const captain=scene==='tradeHarbor'||scene==='ghostIsland';
  const edge=left&&hero.finished&&captain?Math.max(w*.18,hero.x-extent):hero.x+sign*extent;
  const room=(left?edge:w-edge)-margin;
  if(room<=0)return;
  const limit=Math.min(unit*action.size,h*.23,w*.218);
  const pad=Math.min(unit*.058,room*.12);
  const scale=Math.min(limit/sw,limit/sh,(room-pad)/sw);
  const dw=sw*scale,dh=sh*scale;
  const ground=Math.min(h*.955,hero.ground+dh*.07);
  let x=edge+sign*(pad+dw/2);
  // On the shared deck, keep the companion in front of the gap between boots.
  if(scene==='tradeHarbor'&&!left)x=Math.min(x,w*.39);
  let lift=0;
  if(!sleep&&!reduce){
   if(id==='pair')x+=sign*Math.min(dw*.21,room-pad-dw)*(.5+.5*Math.sin(time*.51));
   if(id==='tan'&&frame===2){
    const t=Math.max(0,Math.min(1,(current.next-time)/action.beats[current.beat][1]));
    lift=dh*.117*4*t*(1-t);
   }
  }
  const light=BabaArt.lights[scene]||BabaArt.lights.fishing;
  const paint=image=>ctx.drawImage(image,frame*sw,0,sw,sh,-dw*.5,-dh,dw,dh);
  ctx.save();ctx.translate(x,ground);
  ctx.save();ctx.globalCompositeOperation='multiply';
  ctx.globalAlpha=.78-2*lift/dh;
  // The atlas leaves eight transparent rows below the paws. Start the
  // projected shadow at the same baseline so it touches the feet.
  const baseline=dh*(8/256);
  ctx.drawImage(contact,-dw*.5,-baseline-dh*.091,dw,dh*.155);
  const shadow=BabaArt.silhouette(img);
  if(shadow){
   ctx.globalAlpha=light.opacity;
   ctx.translate(light.dx*lift,light.dy*lift-baseline);
   ctx.transform(1,0,-light.dx,-light.dy,0,0);
   paint(shadow);
  }
  ctx.restore();
  ctx.translate(0,-lift);
  paint(BabaArt.material(img,scene));
  if(sleep){
   const wave=reduce?0:Math.sin(time*2.4)*dh*.036;
   ctx.textAlign='center';ctx.lineJoin='round';
   ctx.strokeStyle='#203645';ctx.fillStyle='#fff5c6';
   for(let i=0;i<2;i++){
    const size=Math.max(9,dh*(.17+.046*i));
    ctx.font='bold '+size+'px sans-serif';ctx.lineWidth=size*.24;
    const zx=sign*dw*(.16+.19*i),zy=-dh*(.79+.17*i)+wave;
    ctx.strokeText('Z',zx,zy);ctx.fillText('Z',zx,zy);
   }
  }
  ctx.restore();
 }
 return {draw};
})();
