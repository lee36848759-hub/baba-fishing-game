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
 // A wet timber gunwale below the angler. The gate and the fish remain in view.
 function bow(c,w,h){
  const x=w*.34,y=h*.755;
  c.save();c.beginPath();c.moveTo(x,y);c.lineTo(w*1.2,h*1.15);c.lineTo(-.2*w,h*1.15);c.closePath();c.clip();
  const grad=c.createLinearGradient(0,y,0,h);
  grad.addColorStop(0,'#497682');grad.addColorStop(.22,'#253f4a');grad.addColorStop(1,'#0c1c29');
  c.fillStyle=grad;c.fillRect(0,y,w,h);
  for(let i=-8;i<10;i++){
   c.strokeStyle='#060e1f88';c.lineWidth=2;c.beginPath();c.moveTo(x+i*w*.021,y);c.lineTo(x+i*w*.11,h);c.stroke();
  }
  for(const end of [-.2*w,w*1.2]){
   c.beginPath();c.moveTo(x,y);c.lineTo(end,h*1.15);c.strokeStyle='#0a2030';c.lineWidth=22;c.stroke();
   c.strokeStyle='#90c6c7';c.lineWidth=5;c.stroke();
  }
  c.restore();
 }
 return {frame,chargeAt,snapAt,endAt,speech,draw,bow};
})();
