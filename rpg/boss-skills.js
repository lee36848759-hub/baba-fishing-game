// Only elapsed fight time counts. Independent hits can overlap if the
// first charge was delayed by a stun just before a second charge.
const BossDamage=(()=>{
 const duration=3,loss=.20;
 function create(){
  const active=[];
  let previous=0;
  return {
   advance(now,hit){
    let elapsed=0;
    for(const start of active)elapsed+=Math.min(now,start+duration)-previous;
    while(active.length&&now>=active[0]+duration)active.shift();
    previous=now;
    if(hit)active.push(now);
    return elapsed*loss/duration;
   },
   get age(){return active.length?previous-active[active.length-1]:null;}
  };
 }
 return {create,duration};
})();

const EelShock=(()=>{
 const {duration}=BossDamage,chance=.30;
 function create(random=Math.random){
  const damage=BossDamage.create();
  let lastRush=null;
  return {
   advance(now,rush){
    // Keep misses too. Stun and release during one rush never grant a reroll.
    const started=rush!=null&&rush!==lastRush;
    if(started)lastRush=rush;
    return damage.advance(now,started&&random()<chance);
   },
   get age(){return damage.age;}
  };
 }
 // Follow the live line (quadratic for the staff, cubic for a reel) and
 // the bent blank in the same coordinate system as the angler's wrist.
 function draw(ctx,age,reduced,wire,rod,scale){
  if(age==null||age<0||age>=duration)return;
  const [water,b,c,d]=wire,tip=d||c,grip=rod[rod.length-1];
  const unit=1/scale;
  // Cosmetic sparks must never consume rolls used by the fight.
  let seed=(reduced?0:Math.floor(age*13))+713;
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  const path=[water],steps=Math.max(8,Math.ceil(Math.hypot(tip.x-water.x,tip.y-water.y)*scale/9));
  for(let i=1;i<=steps;i++){
   const t=i/steps,s=1-t;
   const axis=k=>d?s*s*s*water[k]+3*s*s*t*b[k]+3*s*t*t*c[k]+t*t*t*d[k]:
    s*s*water[k]+2*s*t*b[k]+t*t*c[k];
   path.push({x:axis('x'),y:axis('y')});
  }
  for(const end of rod){
   const start=path[path.length-1],dx=end.x-start.x,dy=end.y-start.y;
   const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*scale/10));
   for(let j=1;j<=n;j++)path.push({x:start.x+dx*j/n,y:start.y+dy*j/n});
  }
  ctx.save();
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.globalAlpha*=Math.min(1,(duration-age)*5);
  const count=path.length-1,head=reduced?count:Math.min(count,Math.floor(count*age/.23));
  function glow(point,radius,power){
   const {x,y}=point,r=radius*unit;
   const g=ctx.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,'#fffff0');g.addColorStop(.16,'#ffe585');g.addColorStop(.5,'rgba(255,183,25,.48)');g.addColorStop(1,'rgba(255,155,5,0)');
   ctx.save();ctx.globalAlpha*=power;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  }
  function trace(width,color){ctx.lineWidth=width*unit;ctx.strokeStyle=color;ctx.stroke();}
  function ray(x,y,angle,len){
   ctx.moveTo(x,y);
   for(let k=1;k<=4;k++){
    const turn=angle+(rand()-.5)*1.7;
    x+=Math.cos(turn)*len*unit/4;y+=Math.sin(turn)*len*unit/4;
    ctx.lineTo(x,y);
   }
  }
  glow(water,31,.90);
  if(head>=steps)glow(tip,24,.96);
  if(head===count)glow(grip,42,.83);
  const pulse=head<count?head:Math.floor((age*1.74%1)*count);
  if(!reduced)glow(path[pulse],23,.85);
  ctx.beginPath();ctx.moveTo(water.x,water.y);
  const forks=[];
  for(let i=1;i<=head;i++){
   const p=path[i],q=path[i-1],angle=Math.atan2(p.y-q.y,p.x-q.x);
   const amplitude=i<=steps?4.6:9.5;
   const offset=i===steps||i===count?0:(rand()*2-1)*amplitude*unit;
   const x=p.x-Math.sin(angle)*offset,y=p.y+Math.cos(angle)*offset;
   ctx.lineTo(x,y);
   if(rand()<(i<=steps?.12:.28))forks.push([x,y,angle+(rand()>.5?1:-1)*(1+rand()),9+rand()*20]);
  }
  trace(19,'rgba(255,187,26,.085)');trace(9,'rgba(255,209,62,.24)');
  trace(4,'rgba(255,221,92,.83)');trace(1.75,'#fffffa');
  ctx.beginPath();
  for(const fork of forks)ray(...fork);
  for(let i=0;i<10;i++)ray(water.x,water.y,-Math.PI*(i+.3)/10,9+rand()*19);
  if(head===count)for(let i=0;i<7;i++)ray(grip.x,grip.y,i*.9,19+rand()*23);
  trace(3.8,'rgba(255,197,18,.60)');trace(1.25,'#ffffe1');
  ctx.beginPath();
  for(let i=0;i<22;i++){
   const p=path[Math.floor(rand()*(head+1))],size=(1.2+rand()*3.7)*unit;
   const x=p.x+(rand()-.5)*54*unit,y=p.y+(rand()-.5)*54*unit;
   ctx.moveTo(x-size*.6,y);ctx.lineTo(x+size*.6,y);
   ctx.moveTo(x,y-size);ctx.lineTo(x,y+size);
  }
  trace(1.1,'#fffcd9');ctx.restore();
 }
 function pull(age){
  const t=Math.max(0,Math.min(1,age/.3,(duration-age)/.4));
  return t*t*(3-2*t);
 }
 return {create,draw,pull};
})();
