// Draw a family before its options. A brooch with 51 possible rolls
// has the same selection weight as a rolled tiara of the same level.
const AuctionCatalog=(()=>{
 const families=new Map(),qualityByItem=new Map(),epics=new Map();
 const optionFields={ambrosia:'find',guardianRing:'maxBoost',knightBelt:'stunSeconds',crystalBrooch:'find',crystalTiara:'reflectGuard'};
 // Fishing Papa's four treasure departments. This also excludes apparel,
 // rusty scrap, recipes, parts and regular shop accessories.
 for(const [id,g] of Object.entries(RPG.goods)){
  if(!g.treasure||g.buybackOnly||!['rod','reel','jig','acc'].includes(g.type)||g.lab||g.forgeLevel)continue;
  const family=g.singleEquipKind||id;
  if(!families.has(family))families.set(family,[]);
  families.get(family).push(id);
 }
 // All current option widths divide 8400. Keep full precision through the
 // final coin rounding, even when two options display the same whole score.
 const unit=8400;
 for(const [family,items] of families){
  if(items.length===1){qualityByItem.set(items[0],null);continue;}
  const field=optionFields[family],values=items.map(id=>{
   const value=RPG.goods[id][field];
   return field==='reflectGuard'?Math.round(100*value):value;
  });
  const low=Math.min(...values),high=Math.max(...values);
  if(!(high>low))throw Error('경매 옵션 범위가 없습니다. '+family);
  items.forEach((id,i)=>qualityByItem.set(id,(values[i]-low)*unit/(high-low)));
 }
 // The queen's recipes are craft-only, even though they share the five-roll format.
 const auctionEpics=Object.keys(RPG.epicEquipment).filter(kind=>!RPG.epicEquipment[kind].buybackOnly);
 for(const kind of auctionEpics){
  const spec=RPG.epicEquipment[kind];
  epics.set(spec.keyPrefix||kind,spec.ranges);
 }
 const pool=[...families.values(),...auctionEpics].map(family=>{
  // A deterministic minimum roll reads the model's level without using RNG.
  const sample=Array.isArray(family)?family[0]:RPG.rollEpic(family,()=>0);
  const level=RPG.goods[sample].level;
  return {family,weight:level<=100?111-level:11*.95**(level-100)};
 });
 function quote(item){
  if(typeof item!=='string'||item.length>90)return null;
  let score=qualityByItem.get(item),maximum=unit;
  if(score===undefined){
   const [prefix,...parts]=item.split('_'),ranges=epics.get(prefix);
   // Accept only current, canonical rolls, never legacy aliases or
   // enhanced, preview, malformed or out-of-range inventory keys.
   if(!ranges||parts.length!==ranges.length||!Object.hasOwn(RPG.goods,item))return null;
   score=0;
   maximum=unit*ranges.length;
   for(let i=0;i<ranges.length;i++){
    const value=Number(parts[i]),[lo,hi]=ranges[i];
    if(!Number.isSafeInteger(value)||String(value)!==parts[i]||value<lo||value>hi)return null;
    score+=(value-lo)*unit/(hi-lo);
   }
  }
  const g=RPG.goods[item],basePrice=g.price;
  if(!Number.isSafeInteger(basePrice)||basePrice<1)return null;
  // Match the existing epic labels, including the keeper's afterglow rod.
  const epic=!!(g.epic||g.grade||(['rod','reel'].includes(g.type)&&/^에픽(?:\s|$)/.test(g.effect||'')));
  const quality=score===null?null:Math.round(100*score/maximum);
  // Both bonuses use the store price: +100% for epics plus 0–100% for rolls.
  const startPrice=Math.round(basePrice*((epic?2:1)*maximum+(score??0))/maximum);
  return {item,basePrice,startPrice,quality,epic};
 }
 function draw(count,random=Math.random){
  if(!Number.isSafeInteger(count)||count<1||count>pool.length)throw RangeError('경매 출품 개수를 확인해 주세요.');
  function roll(){
   const value=random();
   if(!Number.isFinite(value)||value<0||value>=1)throw RangeError('경매 추첨값을 확인해 주세요.');
   return value;
  }
  const remaining=pool.slice();
  return Array.from({length:count},()=>{
   // Recompute after removal. The final interval also absorbs any floating
   // point residue at the upper boundary for fractional post-100 weights.
   const total=remaining.reduce((sum,entry)=>sum+entry.weight,0);
   let ticket=roll()*total,i=0;
   while(i+1<remaining.length&&ticket>=remaining[i].weight){
    ticket-=remaining[i].weight;
    i++;
   }
   const [{family}]=remaining.splice(i,1);
   let item;
   if(Array.isArray(family))item=family[Math.floor(roll()*family.length)];
   else{
    item=RPG.rollEpic(family,roll);
    // Only a rolled S grade can be replaced. Accept the second roll as-is,
    // including another S, without changing crafting or fishing drops.
    if(RPG.goods[item].grade==='S'&&roll()<.5)item=RPG.rollEpic(family,roll);
   }
   const lot=quote(item);
   if(!lot)throw Error('경매 출품 정보를 확인해 주세요.');
   return lot;
  });
 }
 return Object.freeze({draw,quote,size:pool.length});
})();
