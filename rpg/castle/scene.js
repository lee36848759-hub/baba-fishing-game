// The landing, the two guards and the opening share the coordinates of the palace painting.
const CastleScene=(()=>{
 const sea=620,axis=836,half=154;
 const clamp=n=>Math.max(0,Math.min(1,n));
 const ease=n=>{const x=clamp(n);return x*x*(3-2*x)};
 const images={};
 function sprite(key){
  const art=images[key]??=BabaArt.image('rpg/castle/'+key+'.webp'+(key==='queen'?'?v=hem-2':''));
  return BabaArt.ready(art)?art:null;
 }
 let leaf,arch;
 function panel(){
  const cv=document.createElement('canvas');cv.width=308;cv.height=708;
  const c=cv.getContext('2d');c.scale(2,2);
  const glass=c.createLinearGradient(0,0,144,354);
  ['#0e578c','#23afd7','#16528f','#11336c','#369bb7','#1e5f94'].forEach((s,i)=>glass.addColorStop(i/5,s));
  c.fillStyle=glass;c.fillRect(0,0,154,354);
  const trim=c.createLinearGradient(0,33,0,351);
  ['#fffed6','#d49547','#ffeda6','#fffde0','#b17333','#ffe688','#fffaea'].forEach((s,i)=>trim.addColorStop(i/6,s));
  function line(d,width=2,fill=null){
   const path=new Path2D(d);
   if(fill){c.fillStyle=fill;c.fill(path)}
   c.lineWidth=width+2;c.strokeStyle='#453567aa';c.stroke(path);
   c.lineWidth=width;c.strokeStyle=trim;c.stroke(path);
  }
  for(let i=0;i<5;i++){
   const x=i*30;
   const facet=c.createLinearGradient(x,0,x+30,0);
   facet.addColorStop(0,'#bcecff77');facet.addColorStop(.12,'#9adaff29');facet.addColorStop(.7,'#00348140');facet.addColorStop(1,'#90edff69');
   c.fillStyle=facet;c.fillRect(x,0,30,354);
  }
  c.fillStyle='#fffef030';c.fill(new Path2D('M0 202L154 75V105L0 232ZM0 247L154 120V128L0 255ZM60 355L154 260V300Z'));
  line('M4 0V354M148 0V354M0 348H154',6);
  line('M15 340V45Q136 117 136 196V340ZM29 327V124Q94 147 104 207V327Z');
  line('M0 63Q45 171 136 201Q42 245 0 341M15 277L136 167M47 340Q79 282 136 257');
  line('M0 130Q100 208 0 286Z',4,'#0d3768ca');
  line('M0 146L13 191L53 170L25 203L79 208L25 215L53 246L13 225L0 270Z',2,'#ffe6a8');
  line('M0 180L17 208L0 236Z',2,'#57ecff');
  line('M75 240L87 265L75 291L63 265Z',2,'#a792ff');
  return cv;
 }
 function doors(c,open){
  if(open>=1)return;
  leaf??=panel();
  arch??=new Path2D('M682 620V467Q682 353 836 277Q990 353 990 467V620Z');
  c.save();c.clip(arch);
  c.globalAlpha=.93;
  for(const dir of [-1,1]){
   c.save();c.translate(axis+dir*half*open,266);c.scale(dir,1);c.drawImage(leaf,0,0,half,354);c.restore();
  }
  c.restore();
 }
 function light(c,x,y,r,a){
  if(a<.04)return;
  c.save();c.translate(x,y);c.scale(r,r);c.globalAlpha=clamp(a);
  c.fillStyle='#fffffa';c.beginPath();
  c.moveTo(0,-1);c.quadraticCurveTo(.04,-.06,.8,0);c.quadraticCurveTo(.04,.08,0,1);
  c.quadraticCurveTo(-.04,.08,-.8,0);c.quadraticCurveTo(-.04,-.06,0,-1);c.fill();c.restore();
 }
 function draw(c,w,h,t,{unlocked=false,fighter,won,introduceQueen=true,age=0,reduced=false,preparing=false}={}){
  const width=Math.max(w,Math.min(w*1.79,h*1.68)),x=(w-width)/2;
  // Keep the right sentry below the sound / exit / pause controls on phones.
  const horizon=h*(preparing&&w<h*.75?.54:.49+.09*clamp(w/h-.5)),sy=horizon/sea,sx=width/1672;
  const base=sprite('open');
  if(!base){c.fillStyle='#337aac';c.fillRect(0,0,w,h);return horizon}
  const run=fighter?.knights;
  if(run)sprite('queen');
  const opening=won?(reduced||!introduceQueen?1:ease((age-.32)/1.45)):Number(unlocked&&!run);
  c.drawImage(base,0,0,1672,sea,x,0,width,horizon+1);
  c.drawImage(base,0,sea,1672,321,x,horizon,width,h-horizon);
  c.save();c.translate(x,0);c.scale(sx,sy);doors(c,opening);c.restore();
  if(!reduced){
   const stars=[[286,345],[544,130],[648,443],[787,256],[837,216],[943,305],[1136,205],[1273,472],[1003,522],[562,545]];
   for(const [i,[u,v]] of stars.entries()){
    const a=Math.sin(t*(1+i*.082)+i*3.55)**16;
    light(c,x+sx*u,v*sy,Math.min(w,h)*(.014+a*.022),a);
   }
   for(let i=0;i<28;i++){
    const a=(i*.382)%1,y=horizon+h*(.012+.35*a+.003*Math.sin(2*t+i));
    const alpha=Math.sin(2*t+i*.7)**12;
    light(c,w*((i*.618+.22)%1),y,w*(.006+.009*a),alpha*.8);
   }
   if(opening>0&&opening<1)for(let i=0;i<18;i++){
    light(c,w*.5+sx*(i%2?-1:1)*(147*opening-9*Math.cos(i)),sy*(613-266*((i*.618+opening)%1)),w*.033,Math.sin(opening*Math.PI));
   }
  }
  const actorH=Math.min(227*sy,w*.305);
  function actor(img,cx,bottom,height,alpha=1){
   if(!img||alpha<=0)return;
   const aw=height*img.width/img.height;
   c.save();c.globalAlpha=alpha;
   c.fillStyle='#11274655';c.beginPath();c.ellipse(cx,bottom,aw*.41,height*.026,0,0,2*Math.PI);c.fill();
   c.drawImage(img,cx-aw/2,bottom-height,aw,height);c.restore();
  }
  if(won){
   if(!introduceQueen)return horizon;
   const rise=reduced?1:ease((age-1.2)/.8);
   actor(sprite('queen'),w*.5,sy*(580+24*rise),actorH*(.69+.46*rise),rise);
   return horizon;
  }
  for(const [dir,name,art] of [[-1,'라울','raul'],[1,'뮤즈','muse']]){
   const start=run&&(run.pair.name===name?run.enteredAt:run.calledAt);
   const elapsed=start==null?-1:reduced?2:t-start;
   if(elapsed>1.12)continue;
   const p=clamp(elapsed/.69),cx=w*.5+dir*sx*(303-p*94);
   const y=horizon+Math.min(w,h)*.119;
   if(p<1){
    const foot=sy*592+(y-sy*592+actorH)*p*p-actorH*.39*Math.sin(p*Math.PI);
    c.save();c.beginPath();c.rect(0,0,w,y);c.clip();
    actor(sprite(art),cx,foot,actorH);c.restore();
   }
   if(elapsed>.43){
    const q=clamp((elapsed-.43)/.69);
    c.save();c.strokeStyle='#d3fcff';c.fillStyle='#fff';c.globalAlpha=Math.sin(q*Math.PI);
    c.lineWidth=2;c.beginPath();c.ellipse(cx,y,w*(.05+.125*q),w*(.013+.03*q),0,0,Math.PI*2);c.stroke();
    for(let i=0;i<28;i++){
     const angle=i*2.4;c.beginPath();c.arc(cx+Math.cos(angle)*w*q*.22,y-Math.sin(q*Math.PI)*w*(.021+.101*((i*.618)%1)),w*(.003+i%3*.0016),0,2*Math.PI);c.fill();
    }
    c.restore();
   }
  }
  return horizon;
 }
 return {draw,queenReady:()=>!!sprite('queen')};
})();
