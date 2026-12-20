// Files follow the encounter list (the two whales, then the 50 regular
// species). Only the URL is registered until a card or a catch uses it.
const GlacierFish=(()=>{
 // Coordinates are proportional to each full transparent 512 x 282 frame.
 const jaws=[
  [0.934,0.606],[0.934,0.358],[0.939,0.489],[0.939,0.514],
  [0.937,0.482],[0.932,0.511],[0.937,0.511],[0.865,0.56],
  [0.873,0.489],[0.885,0.5],[0.939,0.521],[0.941,0.514],
  [0.939,0.553],[0.939,0.475],[0.937,0.493],[0.935,0.528],
  [0.941,0.447],[0.941,0.578],[0.939,0.521],[0.941,0.518],
  [0.941,0.521],[0.937,0.504],[0.939,0.472],[0.939,0.571],
  [0.939,0.539],[0.939,0.521],[0.941,0.528],[0.941,0.578],
  [0.939,0.521],[0.939,0.518],[0.943,0.496],[0.941,0.504],
  [0.939,0.479],[0.941,0.525],[0.941,0.511],[0.941,0.383],
  [0.939,0.426],[0.939,0.457],[0.941,0.528],[0.941,0.553],
  [0.939,0.535],[0.939,0.543],[0.941,0.539],[0.939,0.55],
  [0.941,0.518],[0.941,0.504],[0.939,0.454],[0.939,0.55],
  [0.941,0.543],[0.939,0.55],[0.941,0.518],[0.941,0.546]
 ];
 const styles={shark:'speed',salmon:'speed',silver:'speed',orca:'speed',blue:'grouper',ray:'flat',flat:'flat',eel:'eel',tail:'ribbon',dragon:'ribbon',rock:'grouper',tooth:'grouper',sculpin:'grouper'};
 function register(data,sources,poses){
  [...glacierBosses,...glacierSpecies].forEach(({name,power,color,family},i)=>{
   const url='rpg/glacier/fish/'+String(i+1).padStart(2,'0')+'.webp';
   data[name]={power,color,max:profiles[name][3],islandStyle:styles[family]||'standard'};
   sources[name]=url;
   poses[url]=[...jaws[i],270,.95];
  });
 }

 // The animal rolls to breathe before each rush. Keep its belly under the
 // waterline, anchor its wake to the line and stop the clock during pause.
 function surface(c,w,h,contact,fish,age,sprite,calm){
  if(!sprite?.naturalWidth||!fish?.boss)return;
  const orca=fish.name==='범고래',blue=fish.name==='흰긴수염고래';
  if(!orca&&!blue)return;
  const cycle=1+(fish.burstDuration||12)+.7+(fish.secondBurstDuration||3)+8;
  const seconds=age%cycle,span=orca?3.5:4.5;
  if(seconds>=span)return;
  const p=seconds/span,crest=Math.sin(p*Math.PI);
  const length=Math.min(w*(orca?.64:.87),h*(orca?.69:.83));
  const water=contact.y;
  const drift=calm?0:(p-.5)*length*(orca?.37:.18);
  const x=Math.max(length*.37,Math.min(w-length*.37,contact.x-.095*length+drift));
  const y=water+length*(calm?.01:(orca?.30-.36*crest:.16-.181*crest));
  c.save();
  c.globalAlpha*=Math.min(1,crest*5);
  c.beginPath();c.ellipse(x,water+length*.01,length*.47,length*.054,0,0,Math.PI*2);
  c.fillStyle='#06293959';c.fill();
  c.save();c.beginPath();c.rect(0,0,w,water+1);c.clip();
  c.translate(x,y);
  c.rotate(calm?0:(p-.51)*(orca?.85:.38));
  c.drawImage(sprite,-length*.5,-length*.275,length,length*.55);
  c.restore();
  // A brief spout expands and disperses leeward. Give the blue whale a
  // taller, broader mist plume than the orca.
  if(!calm&&p>.32&&p<.79){
   const t=(p-.32)/.47,reach=length*(blue?.33:.16);
   c.save();c.globalAlpha*=Math.sin(Math.PI*t)*.72;
   c.translate(x+length*.22,y-length*.09);
   for(let k=0;k<36;k++){
    const s=(k*.618)%1*t,side=(k*7%13)/6-1;
    const dy=-reach*s*(2-s),dx=reach*(side*.21-.24)*s*s;
    c.fillStyle=k%3?'#f0fcff99':'#badffc99';
    c.beginPath();c.arc(dx,dy,1+reach*(.012+s*.049),0,Math.PI*2);c.fill();
   }
   c.restore();
  }
  // Short glints break up the waterline instead of drawing the full silhouette.
  const wake=length*(.52+.49*crest);
  for(let j=0;j<46;j++){
   const n=j*.618%1-.5,dx=wake*n,dy=length*((j%5)*.005+.006*Math.sin(21*n+(calm?0:age*4)));
   c.strokeStyle=['#76c6debd','#d4effeda','#e5fbffff','#3b859fb3'][j%4];
   c.lineWidth=Math.max(.85,length*(.002+.001*(j%3)));
   c.beginPath();c.moveTo(x+dx,water+dy);c.lineTo(x+dx+length*(.014+.007*(j%8)),water+dy-1);c.stroke();
  }
  c.restore();
 }
 return {register,surface};
})();
