// The god is an ending, not a fourth catch. All times are in active fight
// seconds, so a pause freezes the swell, first charge and speech together.
const PoseidonStory=(()=>{
 const chargeAt=6.2,snapAt=7.55,endAt=20.4;
 const speech=['크크크… 어리석은 인간들이여.','감히 바다의 신을 낚으려 했느냐?','줄만 끊어진 걸 다행으로 여겨라.'];
 const clamp=n=>Math.max(0,Math.min(1,n));
 const smooth=n=>clamp(n)**2*(3-2*clamp(n));
 function frame(t){
  const rush=clamp((t-chargeAt)/(snapAt-chargeAt));
  const line=t<8.55?-1:t<12.1?0:t<14.7?1:t<18.1?2:-1;
  const part=t<3?'rise':t<chargeAt?'fight':t<snapAt?'rush':t<8.55?'snap':t<18.1?'speech':'depart';
  return {part,line,words:speech[line]||'',rush,broken:t>=snapAt,done:t>=endAt,
   eyes:1-smooth(t/.85),rise:smooth(t/2.8)*(1-smooth((t-18.15)/2.1)),
   opacity:1-smooth((t-19.05)/1.3),attack:smooth((t-chargeAt)/1.2)*(1-smooth((t-snapAt)/.95)),
   speak:line<0?0:clamp(.6+.32*Math.sin(13*t)+.20*Math.sin(t*21))};
 }
 function draw(c,w,h,time,still,scene,swim){
  const f=scene||{eyes:1,attack:0};
  PoseidonSea.draw(c,w,h,time,{reduced:still,eyes:f.eyes,intensity:scene?f.attack:swim?.rush?1:.14,swim:scene?null:swim});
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
  }
 }
 return {frame,chargeAt,snapAt,endAt,speech,draw};
})();
