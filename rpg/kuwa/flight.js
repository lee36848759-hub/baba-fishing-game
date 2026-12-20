// Shared by the browser and the authenticated game function. Replay the input
// coordinates instead of accepting a client-supplied hit count or win flag.
const KuwaFlight=(()=>{
 const duration=30000,capacity=8,goal=5,reload=300;
 const mod=(n,m)=>((n%m)+m)%m;
 const rows=[0,1,2,1,0,2,1];
 function noise(seed,id){
  let v=Math.imul(1597334677,id+127);
  for(let i=0;i<seed.length;i++)v=Math.imul(v^seed.charCodeAt(i),16777619);
  v=Math.imul(v^(v>>>16),0x45d9f3b);
  return ((v^(v>>>16))>>>0)/4294967296;
 }
 // Each five consecutive arrivals in a group carry two fruits, shuffled by
 // seed. There cannot be a long fruitless wait after collecting a pair.
 function hasFruit(seed,id){
  const group=Math.floor(id/5),first=Math.floor(5*noise(seed,group*2));
  const next=1+Math.floor(4*noise(seed,group*2+1));
  const index=mod(id,5);
  return index===first||index===(first+next)%5;
 }
 function frame(seed,ms,state=0){
  const key=String(seed),fastAt=typeof state==='number'?(state>=3?0:null):state.fastAt;
  const fast=fastAt==null?0:Math.max(0,ms-fastAt);
  const clock=(ms+.45*fast)/610+noise(key,800),last=Math.floor(clock);
  const wobble=Math.min(1,fast/360),reverse=noise(key,801)<.5;
  const birds=[];
  // Seven staggered crossings keep five to seven targets visible. The same
  // bird never yields a second fruit even if struck more than once.
  for(let i=0;i<7;i++){
   const id=last-i,slot=mod(id,7),row=rows[slot],q=(clock-id)/7;
   const phase=noise(key,id+240)*6.283,dir=(row===1)!==reverse?-1:1;
   const turn=q*12+phase;
   const dx=.016*Math.sin(turn)+wobble*.047*Math.sin(q*32+phase);
   const x=.5+dir*((q-.5)*1.18+dx);
   const y=.202+row*.145+.025*Math.sin(turn)+wobble*.021*Math.sin(q*36+phase);
   const size=.195+.045*noise(key,id+440);
   birds.push({id,slot,x,y,size,dir,fruit:hasFruit(key,id)&&!state.collected?.includes(id)});
  }
  return birds;
 }
 function hit(birds,shot){
  let best=null,distance=1;
  for(const bird of birds){
   // Ellipses are normalized to the same fixed 9:16 field on every device.
   const dx=(bird.x-shot.x)/(bird.size*.48),dy=(bird.y-shot.y)/(bird.size*.266);
   const d=dx*dx+dy*dy;
   if(d<=distance){best=bird;distance=d}
  }
  return best;
 }
 function evaluate(seed,shots){
  if(!Array.isArray(shots)||shots.length>capacity)throw Error('새총은 최대 8발까지 쏠 수 있습니다.');
  const state={hits:0,collected:[],fastAt:null,lastTime:null,lastBird:null,success:false,failed:false,reason:''};
  for(const shot of shots){
   const {t,x,y}=shot||{};
   if(state.success||state.failed||!Number.isSafeInteger(t)||t<0||t>=duration||
      (state.lastTime!==null&&t-state.lastTime<reload)||
      !Number.isFinite(x)||x<0||x>1||!Number.isFinite(y)||y<0||y>1)
     throw Error('새총 발사 기록을 확인해 주세요.');
   state.lastTime=t;
   const bird=hit(frame(seed,t,state),shot);
   state.lastBird=bird?.id??null;
   if(!bird)continue;
   if(!bird.fruit){state.failed=true;state.reason='flock';continue}
   state.collected.push(bird.id);
   if(++state.hits===3)state.fastAt=t;
   if(state.hits===goal)state.success=true;
  }
  if(!state.success&&!state.failed&&shots.length===capacity){state.failed=true;state.reason='empty'}
  return state;
 }
 return {duration,capacity,goal,reload,frame,evaluate};
})();
