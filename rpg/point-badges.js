'use strict';
// Six columns, six rows. Only the first 29 cells are journal awards.
// Body-independent sizing keeps the same icon height in the cabin and on deck.
const PointBadges=(()=>{
 const ids=Object.freeze(['fishing','rocks','deep','windmill','mystery','scylla',
  'egghead','kingdom','lighthouse','sunkenGate','dreamIsland','blackRoad',
  'blackSea','descendantsSea','darkSea','poseidonSea','ghostIsland','crystalGate',
  'crystalCastle','glacierRoad','kuwaIsland','oceanLight','witchIsland','scientistIsland',
  'volcanoIsland','tradeHarbor','knightCanal','nasrSea','lostSouls']);
 const atlas=new Image();
 const src='rpg/point-badges.webp?v=1';
 atlas.src=src;
 const slots=new Map([...ids,'santa','snow','souls','witch','poseidon','captain','ignion'].map((id,i)=>[id,i]));
 const style=document.createElement('style');
 style.textContent=`
 .pointMedal{
  display:inline-block;vertical-align:middle;flex:none;width:22px;height:22px;
  background:url("${src}") var(--mx) var(--my) / 600% 600% no-repeat;
  filter:drop-shadow(0 1px 1px #020c1eb0);pointer-events:none
 }
 #journalContent .journalBadge .pointMedal,#rpgRows .pointMark .pointMedal{width:30px;height:30px}
 .badgeRow:has(.pointMedal){display:inline-block;vertical-align:middle;line-height:1;margin:1px 0}
 `;
 document.head.append(style);
 function mark(id,label){
  const i=slots.get(id),node=document.createElement('span');
  if(i===undefined)return node;
  node.className='pointMedal';node.dataset.badge=id;
  node.setAttribute('role','img');node.setAttribute('aria-label',label+' 배지');
  node.style.setProperty('--mx',(i%6*20)+'%');node.style.setProperty('--my',Math.floor(i/6)*20+'%');
  return node;
 }
 function paint(ctx,id,x,y,size){
  const i=slots.get(id);
  if(i===undefined||!atlas.naturalWidth)return;
  const cell=atlas.naturalWidth/6;
  ctx.drawImage(atlas,i%6*cell,Math.floor(i/6)*cell,cell,cell,x-size/2,y-size/2,size,size);
 }
 function setFor(c){
  if(!c)return '';
  if(RPG.soulSet(c))return 'souls';
  if(RPG.snowCount(c)===4)return 'snow';
  if(RPG.hasSantaSet(c))return 'santa';
  if(RPG.witchSet(c))return 'witch';
  if(RPG.ignionSet(c))return 'ignion';
  if(RPG.captainSet(c))return 'captain';
  if(RPG.poseidonSet(c))return 'poseidon';
  return '';
 }
 return Object.freeze({ids,mark,paint,setFor,atlas});
})();
