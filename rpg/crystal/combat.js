// Counters resolve once, after the single winning MAX effect (or passive)
// is known. Unrelated encounters and unequipped guards consume no rolls.
const CrystalCombat=(()=>{
 function counter(fish,hero,rand=Math.random){
  const point=fish?.witchSource||fish?.loc;
  if(point!=='crystalGate'&&point!=='crystalCastle')return null;
  // One counter check per landed effect, even when both knights are in the water.
  const chance=point==='crystalCastle'?.50:
   Math.max(...RPG.landedFish(fish).map(item=>item.counterChance??(item.boss?.50:.30)));
  if(rand()>=chance)return null;
  const {reflectGuard}=RPG.crystalStats(hero);
  return reflectGuard>0&&rand()<reflectGuard?'guard':'reflect';
 }
 const failure='chaos! · 즉사가 반사되어 미션에 실패했습니다.';
 let layer,title,detail,ctx,pixels,lastFrame=-1;
 function prepare(){
  layer=document.createElement('div');
  layer.id='crystalCounter';
  layer.innerHTML='<canvas width="224" height="224" aria-hidden="true"></canvas><div role="status"><strong></strong><span></span></div>';
  title=layer.querySelector('strong');
  detail=layer.querySelector('span');
  ctx=layer.querySelector('canvas').getContext('2d');
  pixels=ctx.createImageData(224,224);
  document.body.append(layer);
 }
 // Give the static its own random stream, independent of gameplay rolls.
 function staticFrame(frame){
  if(frame===lastFrame)return;
  lastFrame=frame;
  let seed=frame+1;
  const data=pixels.data;
  for(let i=0;i<data.length;i+=4){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   data[i]=data[i+1]=data[i+2]=seed>>>24;
   data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
 }
 function display(mode,seconds,time,reduced,guardedEffect){
  if(!mode){
   if(layer&&!layer.hidden)layer.hidden=true;
   return;
  }
  if(!layer)prepare();
  if(layer.hidden)layer.hidden=false;
  if(layer.dataset.mode!==mode){
   layer.dataset.mode=mode;
   title.textContent=mode==='guard'?'카운터 무효':'chaos!';
  }
  const label=mode==='guard'?(guardedEffect==='death'?'즉사와':'스턴과')+' 반사 모두 취소':mode==='death'?'즉사 반사 · 미션 실패':'스턴 반사 · 조작 불가 '+seconds+'초';
  if(detail.textContent!==label)detail.textContent=label;
  if(mode!=='guard')staticFrame(reduced?0:Math.floor(time*12));
 }
 return {counter,display,failure};
})();
