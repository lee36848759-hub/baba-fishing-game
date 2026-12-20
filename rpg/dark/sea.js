// A moonlit open ocean. The sky is painted once per viewport; two moving
// fields of wave normals scatter the moonlight across the sea below it.
const DarkSea = (() => {
  const {PI, sin, cos, pow, floor, abs, min, max, sqrt, atan2} = Math;
  const TAU = PI * 2;
  const sat = n => min(1, max(0, n));
  const ease = n => n * n * (3 - 2 * n);
  function sequence(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  let noise, normals, backdrop;
  function lattice(x,y) {
    const i=floor(x), j=floor(y), a=i&255, b=(i+1)&255, c=(j&255)<<8, d=((j+1)&255)<<8;
    const h=ease(x-i), v=ease(y-j);
    return (noise[c+a]*(1-h)+noise[c+b]*h)*(1-v)+(noise[d+a]*(1-h)+noise[d+b]*h)*v;
  }
  function mist(x,y) {
    let shade=0, weight=.53;
    for(let n=0;n<5;n++) {
      shade+=weight*lattice(x,y);
      const old=x;
      x=1.82*x-.91*y+31; y=.91*old+1.82*y-13;
      weight*=.51;
    }
    return shade;
  }
  function surface(w,h) {
    let c;
    if(typeof document!=='undefined' && document.createElement) c=document.createElement('canvas');
    else if(typeof OffscreenCanvas!=='undefined') c=new OffscreenCanvas(w,h);
    if(!c?.getContext || typeof c.getContext('2d')?.createImageData!=='function') return null;
    c.width=w;c.height=h;
    return c;
  }
  function rect(c,paint,x,y,w,h){c.fillStyle=paint;c.fillRect(x,y,w,h);}
  function stops(g,list) {for(const [at,paint] of list)g.addColorStop(at,paint);return g;}
  function fog(c,x,y,rx,ry,color) {
    c.save();c.translate(x,y);c.scale(rx,ry);
    const light=stops(c.createRadialGradient(0,0,0,0,0,1),[[0,color],[1,'rgba(120,198,255,0)']]);
    rect(c,light,-1,-1,2,2);c.restore();
  }
  function oval(c,x,y,rx,ry,paint,rotation=0) {
    c.beginPath();c.ellipse(x,y,rx,ry,rotation,0,TAU);c.fillStyle=paint;c.fill();
  }
  function paintClouds(c,w,h,mx,my,r) {
    const sw=min(620,Math.ceil(w*.63)), sh=min(265,Math.ceil(h*.72)), canvas=surface(sw,sh);
    if(!canvas)return;
    const g=canvas.getContext('2d'), pixels=g.createImageData(sw,sh), data=pixels.data;
    const density=new Float32Array(sw*(sh+1)), scale=4*h/sh;
    for(let y=0;y<=sh;y++){
      const v=y/sh;
      for(let x=0;x<sw;x++){
        const u=x/sw, dx=(u*w-mx)/r, dy=(v*h-my)/r;
        const k=x+y*sw, warp=.55*sin(5*u+v*3)+.13*sin(13*v+u*4);
        const n=mist(29+u*w/h*1.7,72+v*6+warp);
        const radial=sat((dx*dx+dy*dy)*.37);
        const gap=(1-radial)*.26;
        density[k]=sat((n-.449-gap+(.14*sat((v-.69)*5)))*5.2);
      }
    }
    for(let y=0,k=0;y<sh;y++){
      const v=y/sh;
      for(let x=0;x<sw;x++,k++){
        const dx=(x*w/sw-mx)/r, dy=(v*h-my)/r;
        const l=1/(1+.31*(dx*dx+dy*dy)), n=density[k];
        const rim=sat((density[k+sw]-n)*scale+(1-n)*.28);
        const bright=l*(.21+rim*.91)+v*.1;
        data[k*4]=6+bright*159;
        data[k*4+1]=15+bright*211;
        data[k*4+2]=34+bright*237;
        data[k*4+3]=floor(239*n*sat((1-v)*9));
      }
    }
    g.putImageData(pixels,0,0);
    c.drawImage(canvas,0,0,w,h);
  }
  function paintMoon(c,x,y,r,random) {
    fog(c,x,y,4.8*r,3.5*r,'rgba(96,201,255,.68)');
    fog(c,x,y,1.7*r,1.7*r,'rgba(178,244,255,.92)');
    c.save();c.translate(x,y);c.scale(r,r);
    c.beginPath();c.arc(0,0,1,0,TAU);c.clip();
    const disc=stops(c.createRadialGradient(.12,-.31,.04,0,0,1),[
      [0,'#fffff4'],[.64,'#fffde1'],[.9,'#dae9df'],[.983,'#f6fff4'],[1,'#ffffff']
    ]);
    rect(c,disc,-1,-1,2,2);
    // Broken edges and rough maria on the lunar disk, softened near its limb.
    const d=min(320,max(72,Math.ceil(r*1.7))), rock=surface(d,d);
    if(rock){
      const g=rock.getContext('2d'), photo=g.createImageData(d,d);
      for(let v=0;v<d;v++)for(let u=0;u<d;u++){
        const px=2*u/d-1,py=2*v/d-1,q=px*px+py*py;
        if(q>=1)continue;
        const z=sqrt(1-q), k=4*(u+v*d);
        const n=mist(6+px*3.6+z,2+py*3.6);
        photo.data[k]=63;photo.data[k+1]=101;photo.data[k+2]=133;
        photo.data[k+3]=(sat((n-.46)*5.8)*64+18*random())*sat(z*2);
      }
      g.putImageData(photo,0,0);c.drawImage(rock,-1,-1,2,2);
    }
    for(let i=0;i<56;i++){
      const a=TAU*random(),v=sqrt(random()),u=cos(a)*v,b=sin(a)*v;
      const radius=.013+random()**3*.105;
      oval(c,u,b,radius*(1-.6*v),radius,'rgba(70,103,141,.09)',a);
      oval(c,u,b+radius*.23,radius*(1-.6*v),radius*.85,'rgba(255,255,234,.18)',a);
    }
    for(let i=0;i<23;i++){
      const a=random()*TAU;
      c.beginPath();c.moveTo(-.19,.54);c.lineTo(-.19+.7*cos(a),.54+.7*sin(a));
      c.strokeStyle='rgba(255,255,245,.39)';c.lineWidth=.007;c.stroke();
    }
    oval(c,-.19,.54,.055,.054,'#fffff3');
    c.restore();
    fog(c,x,y,1.9*r,1.9*r,'rgba(242,255,255,.19)');
  }
  function paintSky(c,w,h,mx,my,r) {
    const random=sequence(513);
    const sky=stops(c.createLinearGradient(0,0,0,h),[
      [0,'#030618'],[.34,'#0a1938'],[.68,'#173959'],[.91,'#397297'],[1,'#84b8ca']
    ]);
    rect(c,sky,0,0,w,h);
    fog(c,mx,h,w*.49,h*.8,'rgba(129,220,247,.51)');
    const scale=max(.6,min(h/200,1.7));
    for(let i=0;i<280;i++){
      const x=random()*w,y=random()*h,bright=random()**6;
      const radius=(.28+bright*.86)*scale;
      if(bright>.91) {
        fog(c,x,y,radius*5,radius*5,'rgba(104,183,255,.56)');
        rect(c,'#b9e3ff9c',x-radius*.14,y-radius*3.1,radius*.28,radius*6.2);
        rect(c,'#b9e3ff77',x-radius*3.1,y-radius*.12,radius*6.2,radius*.24);
      }
      oval(c,x,y,radius,radius,bright>.76?'#ecfaff':'#bae0f8ab');
    }
    paintMoon(c,mx,my,r,random);
    paintClouds(c,w,h,mx,my,r);
    fog(c,mx,h,w*.42,h*.18,'rgba(158,214,241,.29)');
    // Distant volcanic stacks, in three layers. The channel remains open.
    for(let k=0;k<3;k++)for(const right of [false,true]){
      c.save();
      if(right){c.translate(w,0);c.scale(-1,1);}
      const reach=(right?.21:.41)*w*(1-k*.25);
      const height=(right?.105:.175)*h;
      c.beginPath();c.moveTo(0,h);
      for(let j=0;j<=140;j++){
        const u=j/140,spine=lattice(u*8,3.1+k+(right?90:0))*.61+lattice(u*27,k+90)*.25+random()*.1;
        const z=pow(1-u,.73)*height*(.36+.86*spine)*(.6+k*.32);
        c.lineTo(u*reach,h-z);
      }
      c.lineTo(reach,h);c.closePath();c.fillStyle=['#24507396','#123455c9','#071c35'][k];c.fill();
      c.restore();
    }
    fog(c,mx,h,w*.38,h*.041,'rgba(187,235,255,.37)');
  }
  function waveTexture(){
    // Periodic normal noise allows the wave fields to travel continuously.
    const p=new Float32Array(256*256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=x+256*y;
      p[i]=(lattice(x*.03125,y*.125)-.5)*1.39+
        (lattice(x*.125,y*.25)-.5)*.83+
        (lattice(x*.25,y*.5)-.5)*.39+(noise[i]-.5)*.2;
    }
    return p;
  }
  function makeScene(w,h) {
    if(!noise)noise=Float32Array.from({length:65536},sequence(3741));
    const horizon=.38*h,mx=.65*w,my=.188*h,r=min(.112*h,.167*w);
    const scale=min(1.25,1370/w,650/horizon);
    const sky=surface(Math.ceil(w*scale),Math.ceil(horizon*scale));
    if(sky){
      const g=sky.getContext('2d');
      g.scale(sky.width/w,sky.height/horizon);
      paintSky(g,w,horizon,mx,my,r);
    }
    // Keep more samples along the short axis of each horizontal highlight.
    const pixelRatio=min(1.08,sqrt(156000/(w*(h-horizon))));
    const water=surface(max(1,Math.ceil(w*pixelRatio*.66)),max(1,Math.ceil((h-horizon)*pixelRatio)));
    const g=water?.getContext('2d');
    const pixels=g?.createImageData(water.width,water.height);
    if(pixels&&!normals)normals=waveTexture();
    return {w,h,horizon,sky,mx,my,r,water,g,pixels,stamp:-1};
  }
  function paintWater(scene,seconds) {
    const {pixels,g}=scene;
    const w=pixels.width,h=pixels.height,data=pixels.data;
    const ratio=scene.w/(scene.h-scene.horizon), nx=scene.mx/scene.w;
    let i=0;
    for(let y=0;y<h;y++){
      const t=(y+.5)/h, depth=t+.124, z=185/depth;
      const high=sat(1-t*4.1), shine=sat(1-t*.68);
      const fog=high*high, swell=sin(z*.51+seconds*1.6)*.062;
      const glintWidth=(.14+.36*t)*min(1.7,1/ratio**.38);
      const step=ratio*103/w/depth;
      const yc=z*1.67+seconds*19,yd=z*.88-seconds*11;
      const a=(floor(yc)&255)<<8, b=(a+256)&65535,c=(floor(yd)&255)<<8,d=(c+256)&65535;
      const fx=yc-floor(yc),fy=yd-floor(yd);
      let u=-step*w*.5+z*.083+sin(seconds*.45+z*.11)*3;
      let v=-step*w*.84-z*.083+cos(seconds*.37+z*.064)*5;
      let dx=-nx/glintWidth;
      const inc=1/(w*glintWidth);
      for(let x=0;x<w;x++,dx+=inc,u+=step,v+=step*1.76){
        const j=floor(u)&255,k=floor(v)&255;
        const n=normals[a+j]*(1-fx)+normals[b+j]*fx;
        const p=normals[c+k]*(1-fy)+normals[d+k]*fy;
        const wave=n*.72+p*.55+swell;
        const drift=dx+n*.54+p*.2;
        const cone=1/(1+drift*drift*6);
        const ray=sat((wave-.232)*5.7);
        const ice=sat((p*.71-n*.25-.48)*3.7);
        const reflected=cone*shine*(.11+ray*ray*1.55)+ice*.17;
        const crest=sat(wave*.98+.47)*(.8-.57*t);
        data[i++]=2+6*crest+fog*18+reflected*228;
        data[i++]=7+21*crest+fog*40+reflected*245+(1-t)*7;
        data[i++]=19+31*crest+fog*61+reflected*249+(1-t)*13;
        data[i++]=255;
      }
    }
    g.putImageData(pixels,0,0);
  }

  // Use the journal's exact profile for jumping schools and the hooked fish.
  // Rasterize each SVG only once, not again at every changing jump angle
  // and size. At most 50 × 306 × 189 pixels (~11 MiB), all lazy.
  const portraits=new Array(50),pending=[];
  let scheduled=false,decoding=0;
  function pump(){
    if(scheduled||!pending.length||decoding>=2)return;
    scheduled=true;
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(decodeNext);
    else decodeNext();
  }
  function decodeNext(){
    scheduled=false;
    const slot=pending.shift();
    slot.queued=false;
    decoding++;
    let image;
    function complete(sprite){
      if(!slot.done)return;
      if(image)image.onload=image.onerror=null;
      slot.sprite=sprite;
      slot.readyAt=typeof performance!=='undefined'&&performance.now?performance.now():null;
      slot.done(!!sprite);slot.done=null;
      decoding--;pump();
    }
    try{
      const url=darkFishPortrait(slot.id);
      if(!url){complete(null);return}
      image=new Image();
      image.decoding='async';
      image.onload=()=>{
        let sprite=image;
        try{
          const buffer=surface(306,189);
          if(buffer){
            buffer.getContext('2d').drawImage(image,0,0,306,189);
            sprite=buffer;
          }
        }catch{/* The decoded original also works on browsers without offscreen canvases. */}
        complete(sprite);
      };
      image.onerror=()=>complete(null);
      image.src=url;
    }catch{complete(null)}
    pump();
  }
  function requestPortrait(id,priority=false){
    if(typeof darkFishPortrait!=='function'||typeof Image!=='function')return null;
    let slot=portraits[id];
    if(!slot){
      slot=portraits[id]={id,queued:true};
      slot.ready=new Promise(done=>{slot.done=done});
      if(priority)pending.unshift(slot);else pending.push(slot);
      pump();
    }else if(priority&&slot.queued&&pending[0]!==slot){
      pending.splice(pending.indexOf(slot),1);pending.unshift(slot);
    }
    return slot;
  }
  // One-shot illustrations wait only for the species visible in this frame.
  async function prepare(ids=Array.from({length:50},(_,i)=>i)){
    const slots=Array.from(new Set(ids),id=>requestPortrait(id)).filter(Boolean);
    await Promise.all(slots.map(s=>s.ready));
    for(const slot of slots)slot.readyAt=null;
  }
  function prepareScene(time){
    const visible=[];
    for(let i=0;i<3;i++)school(null,1,1,time,i,0,false,visible);
    return prepare(visible);
  }
  // Muted silver and slate while a profile loads or if SVG is unavailable.
  const pigments=['#496072','#41606a','#565f71','#4d606d','#425a6a',
    '#495e62','#54565e','#435e65','#4c5567','#495d63'];
  function fin(c,paint,x0,y0,x1,y1,x2,y2) {
    c.fillStyle=paint;c.beginPath();c.moveTo(x0,y0);
    c.lineTo(x1,y1);c.lineTo(x2,y2);c.closePath();c.fill();
  }
  function fish(c,x,y,length,angle,speciesIndex=0,time=0,opts={}) {
    if(!(length>0))return;
    const id=abs(floor(speciesIndex)||0)%50;
    const slot=requestPortrait(id,!opts.school&&opts.alpha==null);
    const alpha=typeof opts.alpha==='number'?sat(opts.alpha):1;
    let blend=0;
    if(slot?.sprite&&typeof c.drawImage==='function'){
      blend=opts.reduced||slot.readyAt==null?1:sat((performance.now()-slot.readyAt)/110);
      const height=length*252/408;
      const [jawX,jawY]=darkFishPortrait.poses[id];
      c.save();c.translate(x,y);c.rotate(angle||0);
      if(cos(angle||0)<0)c.scale(1,-1);
      if(!opts.reduced){
        // Pivot at the mouth to keep the hook fixed as the body sweeps.
        const pivot=length*(jawX-.5);
        c.translate(pivot,0);
        c.rotate(sin(time*17+id*2.3)*(opts.bite?.055:.033));
        c.translate(-pivot,0);
      }
      c.globalAlpha*=alpha*blend;
      // Mip-filter distant shoals so scale highlights do not shimmer between jumps.
      c.imageSmoothingEnabled=true;
      if(length<100)c.imageSmoothingQuality='medium';
      c.drawImage(slot.sprite,-length*.5,-height*jawY,length,height);
      c.restore();
      if(blend===1)return;
    }
    const silver='#c8b89f',blue=pigments[id%10],red='#a57e69',kind=floor(id/10);
    const stroke=opts.reduced?0:sin(time*17+id*2.3),scale=length/100;
    const depth=[1,.80,1.09,.9,.74][kind], crest=[0,6,2,8,4][kind];
    const jaw=opts.bite===true?9:4+2.6*stroke;
    const tail=stroke*4;
    c.save();c.translate(x,y);c.rotate(angle||0);
    c.scale(scale,scale*depth*(cos(angle||0)<0?-1:1));
    c.globalAlpha*=alpha*(1-blend);
    const back='#222631', light='#fff4d1';
    fin(c,blue,-24,-4,-50,-21+tail,-44,tail);
    fin(c,red,-23,4,-50,20+tail,-44,tail);
    fin(c,back,-24,-7,-46,tail,-25,7);
    fin(c,blue,-21,-12,-20,-34-crest,15,-18);
    fin(c,back,-18,-14,-23,-35-crest,8,-18);
    fin(c,red,-18,-10,-25,-32-crest,-10,-15);
    fin(c,back,-26,5,-26,24,-1,18);
    fin(c,red,-13,13,-6,31,12,17);
    const flank=stops(c.createLinearGradient(1,-25,-3,24),[
      [0,'#2a4563'],[.17,back],[.42,blue],[.56,silver],[.61,'#fff4d1'],[.9,red],[1,back]
    ]);
    c.beginPath();c.moveTo(-33,-4);
    c.bezierCurveTo(-12,-10,-7,-33,19,-24);
    c.quadraticCurveTo(29,-21,37,-11);c.lineTo(49,-6);c.lineTo(44,4);
    c.lineTo(49,8+jaw*.6);
    c.bezierCurveTo(37,22,17,30,1,22);
    c.bezierCurveTo(-13,18,-20,7,-33,4);c.closePath();
    c.fillStyle=flank;c.fill();c.lineWidth=1.7;c.strokeStyle=back;c.stroke();
    // The moon hits the top of the arched back and the flared gill plate.
    c.beginPath();c.moveTo(-28,-6);c.bezierCurveTo(-7,-17,3,-39,36,-12);
    c.strokeStyle=silver;c.lineWidth=2.2;c.stroke();
    for(let i=0;i<4;i++){
      const a=14-i*7;
      fin(c,'#010f28a6',a,-17+2*i,a-5,-16+2*i,a-7,-3+i);
      if(length>54)oval(c,a-7,3+(id+i)%4,1.8,1.3,blue);
    }
    c.beginPath();c.moveTo(21,-14);c.quadraticCurveTo(9,2,19,16);
    c.strokeStyle=back;c.lineWidth=2.1;c.stroke();
    fin(c,blue,15,3,-8,16+tail,3,4);
    fin(c,silver,15,3,-8,16+tail,6,6);
    // Recessed eye socket, red iris and pointed, underslung lower jaw.
    oval(c,31,-7.4,6.9,6.5,back);
    oval(c,31.7,-7.4,4.8,4.7,'#bd7a41');
    oval(c,32.4,-7.2,2.4,3,'#270d20');
    oval(c,30.5,-9,1.8,1.8,'#ffefa8');
    fin(c,light,21,-18,39,-11,35,-9);
    fin(c,back,25,6,50,-4,49,7+jaw);
    const teeth=length>=45?5:3;
    for(let i=0;i<teeth;i++){
      const q=i/teeth,a=48-q*18,b=-2+q*7;
      fin(c,light,a,b,a-2,b+6*(1-q)+1,a-18/teeth+.7,b+1);
      if(length>=38)fin(c,'#e6e6d3',a,6+jaw-q*jaw,a-1,1+jaw*.4,a-3,6+jaw-q*jaw);
    }
    c.restore();
  }

  function splash(c,x,y,size,age,sign,index) {
    if(age<0||age>1.05)return;
    c.save();c.translate(x,y);c.scale(sign*size,size);
    const life=sat(age/.72), reach=.14+age*1.7;
    c.globalAlpha*=(1-age/1.05);
    c.lineWidth=.038;
    c.strokeStyle='#a3efff';
    for(let j=0;j<2;j++){
      const r=reach*(j?.7:1);
      c.beginPath();c.ellipse(0,0,r,r*.147,0,.06*PI,1.07*PI);c.stroke();
      c.beginPath();c.ellipse(0,0,r,r*.147,0,1.21*PI,1.96*PI);c.stroke();
    }
    if(life<1){
      for(let i=0;i<15;i++){
        const k=i*13.48+index*4.21;
        const dx=sin(k)*.91-.16, height=.34+.76*cos(k*1.7)**2;
        const t=life*(1.12+.32*sin(k*3));
        if(t>=1)continue;
        const px=dx*(t+.1),py=-4*height*t*(1-t);
        const a=atan2(-4*height*(1-2*t),dx);
        const wide=i%4===0?.056:.029;
        oval(c,px,py,wide*(1+abs(.5-t)*4),wide*.58,i%3===0?'#fff':'#8bd8f8',a);
        if(i%4===0 && t<.39){
          fin(c,'#73cff8aa',px,py,0,0,dx*.28,0);
        }
      }
    }
    c.restore();
  }

  function school(c,w,h,seconds,index,intensity,reduced,visible) {
    const unit=min(w,h);
    const phase=seconds/4.8+[.16,.82,.49][index];
    const cycle=floor(phase),age=(phase-cycle)*4.8;
    const random=sequence(665+index*213+cycle*53);
    const sign=(cycle+index)%2===0?1:-1;
    const cx=w*([.39,.60,.50][index]+(random()-.5)*.24);
    const depth=[.49,.60,.735][index]*h;
    const k=[.59,.89,1.1][index];
    const size=unit*(.085+.016*intensity)*k;
    const span=min(.52*w,unit*.57)*(.56+.4*k);
    const count=index===2?11:13;
    for(let i=0;i<count;i++){
      const lane=(i%3-1)*size*.38,offset=(random()-.5)*span*.63;
      const length=size*(.67+random()*.51);
      const startX=cx-span*.5*sign+offset, startY=depth+lane+i*size*.087;
      const velocity=span*(.75+.45*random())*sign;
      const rise=min(h*.216,unit*.25)*(.50+.44*random())*k;
      const flight=(.89+.36*random())*sqrt(k);
      const deltaY=length*(.8*random()-.1);
      const launch=age-i*.165-random()*.14;
      const species=(i+cycle*11+index*17)%50;
      if(launch<-.07){
        // Start decoding before this fish breaks the surface.
        if(!visible&&launch>-.46)requestPortrait(species);
        continue;
      }
      if(launch>flight+1.06)continue;
      if(visible){
        if(launch<flight*1.08)visible.push(species);
        continue;
      }
      const t=launch/flight,x=startX+velocity*t,water=startY+deltaY*t;
      const y=water-4*t*(1-t)*rise;
      const angle=atan2(deltaY-4*rise*(1-2*t),velocity);
      if(t<1.08){
        // The fish disappears below its own point of impact, tail last.
        c.save();c.beginPath();c.rect(x-length,0,2*length,water+1);c.clip();
        fish(c,x,y,length,angle,species,seconds,{reduced,school:true});
        c.restore();
        if(t>0&&t<1){
          oval(c,x,water+1,length*.5,length*.088,'rgba(2,8,19,.59)');
          // Drops follow the tangent at release instead of moving as a rigid tail.
          for(let j=0;j<5;j++){
            const lag=(j+1)*.033;
            if(lag>t)continue;
            const a=x-velocity*lag*.86;
            const b=y+length*(lag*lag*21+.1*j)-lag*(deltaY-4*rise*(1-2*t));
            if(b<water)oval(c,a,b,max(.55,length*.025),max(.55,length*.025),'#b4def3c0');
          }
        }
      }
      splash(c,startX,startY,length*.69,launch,sign,i);
      splash(c,startX+velocity,startY+deltaY,length*.86,launch-flight,sign,i+5);
    }
  }

  function draw(c,w,h,time,opts={}) {
    if(!(w>0&&h>0))return;
    const reduced=!!opts.reduced, intensity=sat(opts.intensity??.4);
    const t=reduced?.17:max(0,time||0);
    if(!backdrop||backdrop.w!==w||backdrop.h!==h)backdrop=makeScene(w,h);
    const s=backdrop,seam=s.horizon;
    c.save();
    if(s.sky)c.drawImage(s.sky,0,0,w,seam+1);
    else paintSky(c,w,seam,s.mx,s.my,s.r);
    if(s.pixels){
      const stamp=floor(t*20);
      if(s.stamp!==stamp){paintWater(s,stamp/20);s.stamp=stamp;}
      c.drawImage(s.water,0,seam,w,h-seam);
    }else{
      rect(c,stops(c.createLinearGradient(0,seam,0,h),[[0,'#2c6286'],[1,'#020716']]),0,seam,w,h-seam);
      fog(c,s.mx,seam,w*.25,h*.67,'rgba(165,214,244,.62)');
    }
    // During a fight the hooked fish and its submerged shoal are drawn by play.js.
    if(!opts.fight)for(let i=0;i<3;i++)school(c,w,h,t,i,intensity,reduced);
    c.restore();
  }
  return {draw,fish,prepare,prepareScene};
})();
