// The god is an ending, not a fourth catch. All times are in active fight
// seconds, so a pause freezes the swell, first charge and speech together.
const PoseidonStory=(()=>{
 const chargeAt=6.2,snapAt=7.55,endAt=20.4;
 const speech=['어리석은 인간들이여.','감히 바다의 신을 낚으려 했느냐?','줄만 끊어진 걸 다행으로 여겨라.'];
 const clamp=n=>Math.max(0,Math.min(1,n));
 const smooth=n=>clamp(n)**2*(3-2*clamp(n));
 function frame(t){
  const rush=clamp((t-chargeAt)/(snapAt-chargeAt));
  const line=t<8.55?-1:t<11?0:t<14.7?1:t<18.1?2:-1;
  const part=t<3?'rise':t<chargeAt?'fight':t<snapAt?'rush':t<8.55?'snap':t<18.1?'speech':'depart';
  return {part,line,words:speech[line]||'',rush,broken:t>=snapAt,done:t>=endAt,
   eyes:1-smooth(t/.85),rise:smooth(t/2.8)*(1-smooth((t-18.15)/2.1)),
   opacity:1-smooth((t-19.05)/1.3),attack:smooth((t-chargeAt)/1.2)*(1-smooth((t-snapAt)/.95)),
   speak:line<0?0:clamp(.6+.32*Math.sin(13*t)+.20*Math.sin(t*21))};
 }
 function draw(c,w,h,time,still,scene,swim){
  const f=scene||{eyes:1,attack:0};
  PoseidonSea.draw(c,w,h,time,{reduced:still,eyes:f.eyes,intensity:scene?f.attack:swim?.rush?1:.14});
  if(scene){
   SeaGod.draw(c,w,h,time,{...f,reduced:still});
   if(f.part==='snap'){
    const fade=1-(scene.age-snapAt);
    c.save();c.globalAlpha*=fade;
    const x=.54*w,y=.61*h;
    for(let i=0;i<27;i++){
     const angle=i*2.4,r=(1-fade)*Math.min(w,h)*(.13+(i%6)*.025);
     c.beginPath();c.moveTo(x+Math.cos(angle)*r,y+Math.sin(angle)*r);
     c.lineTo(x+Math.cos(angle)*(r+9),y+Math.sin(angle)*(r+9));
     c.strokeStyle=i%3?'#fcf5cd':'#ffd086';c.lineWidth=2;c.stroke();
    }
    c.restore();
   }
  }else if(swim?.image?.naturalWidth){
   const {point,image,progress,rush}=swim;
   const size=Math.min(w*.44,h*.37)*( .58+.38*progress+(rush?.16:0));
   const x=point.x,y=point.y;
   const rise=still?.6:Math.max(0,Math.sin(time*(rush?4.7:2.8)));
   const [jawX,jawY]=swim.pose||[.966,.5],cx=x+size*(jawX-.5);
   c.save();
   c.beginPath();c.rect(x-size,0,size*2,y+size*.10);c.clip();
   c.translate(x,y);c.scale(-1,1);
   c.rotate(still?.10:-.16+.42*rise);
   c.globalAlpha=.79+.21*rise;
   c.drawImage(image,-size*jawX,-size*.6*jawY,size,size*.6);
   c.restore();
   c.save();
   c.strokeStyle='#d9f9ffaf';c.lineWidth=1.5;
   for(let i=0;i<4;i++){
    const p=still?i/4:((time*1.5+i/4)%1);
    c.globalAlpha=1-p;
    c.beginPath();c.ellipse(cx,y+size*.09,size*(.27+.34*p),size*(.033+.056*p),0,0,Math.PI*2);c.stroke();
   }
   c.restore();
  }
 }
 let deck;
 function bow(c,w,h){
  const railY=h*.73;
  deck??=BabaArt.image('assets/newsea/boat-deck.webp');
  if(BabaArt.ready(deck)){
   // Pin the middle of the gunwale (row 185 of 724), excluding transparent sky.
   // Tall screens crop the sides. Cap its height in landscape to keep the floor under both feet.
   const width=Math.max(w*1.02,h*.60);
   const height=Math.min(width*724/1120,h*.66);
   c.drawImage(BabaArt.material(deck,'poseidonSea',1.45),(w-width)/2,railY-height*185/724,width,height);
   return;
  }
  // Keep a continuous floor under the cast during image decoding or on a slow connection.
  c.save();
  function layer(y,fill){
   c.beginPath();c.moveTo(0,y+h*.075);
   c.bezierCurveTo(w*.18,y-h*.025,w*.82,y-h*.025,w,y+h*.075);
   c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fillStyle=fill;c.fill();
  }
  layer(railY,'#a5937a');
  layer(railY+h*.01,'#1d4147');
  const timber=c.createLinearGradient(0,railY,0,h);
  timber.addColorStop(0,'#372923');timber.addColorStop(1,'#976643');
  layer(railY+h*.052,timber);
  c.clip();c.fillStyle='#28191688';
  for(let i=1;i<8;i++)c.fillRect(0,railY+(.052+i*.028)*h,w,1);
  c.restore();
 }
 return {frame,chargeAt,snapAt,endAt,speech,draw,bow};
})();
