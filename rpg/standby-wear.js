// Display the equipped pair only. Spare and unequipped starter gear have separate wear.
const StandbyWear=(()=>{
 const parts={rod:'로드',reel:'릴'};
 function read(c,type){
  const rod=type==='rod',id=c[type];
  if(!id&&!RPG.tackleReady(c))
   return {text:'미장착',tone:'missing',value:0};
  if(RPG.baseId(id)===(rod?'staffUpper':'staffLower'))
   return {text:'무제한',tone:'unlimited',value:100};
  const value=RPG.scaledWear(Math.max(0,Math.min(100,c.condition?.[type]??100)));
  return {text:value+'/100',tone:value===0?'broken':value<50?'low':'normal',value};
 }
 function render(c){
  const pair=c&&Object.keys(parts).map(type=>({type,...read(c,type)}));
  const equipped=c&&RPG.tackleReady(c);
  const broken=equipped&&pair[0].tone==='broken';
  const performance=(part,rate)=>!equipped?'—':part.tone==='broken'?'사용 불가':Number((rate(c)*100).toFixed(1))+'%';
  const rod=c&&performance(pair[0],RPG.rodPerformance),reel=c&&performance(pair[1],RPG.reelPerformance);
  const limit=broken?'수리 필요':equipped?'버티기 '+RPG.rodLimit(c).toLocaleString('ko-KR',{maximumFractionDigits:1}):'세트 장비 필요';
  for(const id of ['menuWear','readyWear']){
   const panel=document.getElementById(id);
   panel.hidden=!c;
   if(!c)continue;
   const info=panel.querySelector('.rodPerformance');
   info.dataset.tone=pair[0].tone;
   info.querySelector('b').textContent=rod;
   const reelInfo=info.querySelector('.reelPerformance');
   reelInfo.dataset.tone=pair[1].tone;
   reelInfo.textContent=reel;
   info.querySelector('small').textContent=limit;
   for(const {type,text,tone,value} of pair){
    const cell=panel.querySelector('[data-part="'+type+'"]');
    const number=cell.querySelector('b');
    if(number.textContent===text&&cell.dataset.tone===tone)continue;
    cell.dataset.tone=tone;
    cell.style.setProperty('--remaining',value+'%');
    number.textContent=text;
    const warning=tone==='broken'?' · 수리 필요':tone==='low'?' · 내구도 낮음':'';
    cell.title=parts[type]+' 내구도 '+text+warning;
   }
  }
  const help=document.getElementById('repairHint');
  const warning=equipped?RPG.fishingLock(c):'';
  help.hidden=!warning;
  help.textContent=warning;
 }
 return {read,render};
})();
