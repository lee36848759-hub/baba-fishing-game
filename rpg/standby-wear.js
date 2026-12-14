// Display the equipped pair only. Spare and unequipped starter gear have separate wear.
const StandbyWear=(()=>{
 const parts={rod:'로드',reel:'릴'};
 function read(c,type){
  const rod=type==='rod',id=c[type];
  if(!id&&RPG.tackleStyle(c,rod?'reel':'rod')==='B')
   return {text:'미장착',tone:'missing',value:0};
  if(RPG.baseId(id)===(rod?'staffUpper':'staffLower'))
   return {text:'무제한',tone:'unlimited',value:100};
  const value=Math.max(0,Math.min(100,c.condition?.[type]??100));
  return {text:value+'/100',tone:value===0?'broken':value<=20?'low':'normal',value};
 }
 function render(c){
  const pair=c&&Object.keys(parts).map(type=>({type,...read(c,type)}));
  for(const id of ['menuWear','readyWear']){
   const panel=document.getElementById(id);
   panel.hidden=!c;
   if(!c)continue;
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
  help.hidden=!pair||!pair.some(item=>item.tone==='broken');
 }
 return {read,render};
})();
