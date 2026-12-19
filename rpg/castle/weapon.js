// Screen-space layer. Use only the fight clock and a private visual seed.
// Neither animation frequency nor reduced motion changes the combat roll.
const CastleWeapon=(()=>{
 const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
 const blue={light:'#adf7ff',mid:'#26dfff',dark:'#104da5',shade:'#132f77'};
 const violet={light:'#ffdcff',mid:'#ea89ff',dark:'#8b37c4',shade:'#431964'};
 const gold=['#71351c','#d38a47','#fff6b6','#ffc968'];
 function polygon(c,points,color,edge,width){
  c.beginPath();
  for(let i=0;i<points.length;i++){
   const [x,y]=points[i];if(i)c.lineTo(x,y);else c.moveTo(x,y);
  }
  if(color){c.closePath();c.fillStyle=color;c.fill()}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
 }
 function glow(c,x,y,r,color,alpha){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#ffffff');g.addColorStop(.19,color);g.addColorStop(1,color+'00');
  c.save();c.globalAlpha*=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
 }

 // Project a faceted blade and hilt. Local y runs from point (0) to pommel (1).
 // As the weapon pitches toward the viewer, the tip overtakes the guard.
 function throwFrame(c,w,h,p,dir,gem,x,y,reduced){
  const u=Math.min(w,h),sword=dir<0;
  const sourceX=w/2+dir*209*Math.max(w,Math.min(w*1.79,h*1.68))/1672;
  const sourceY=h*(.49+.09*clamp(w/h-.5))+u*.119;
  const q=reduced?.68:p,depth=3.65-3.01*q;
  const pitch=.13+1.13*q*q*q,cos=Math.cos(pitch),sin=Math.sin(pitch);
  const angle=dir*(.76+2.78*Math.pow(1-q,1.22)),ax=Math.sin(angle),ay=-Math.cos(angle);
  const scale=u*(sword?.84:.95),pivot=scale*.43*cos/(depth-.43*sin);
  const cx=reduced?x:sourceX+(x-sourceX)*q+ax*pivot*q;
  const cy=reduced?y:sourceY+(y-sourceY)*q+ay*pivot*q-u*.21*4*q*(1-q);
  function point(a,b,z=0){
   const d=b-.43,k=scale/(depth+d*sin-z*cos);
   return [cx+k*(-ay*a+ax*(d*cos+z*sin)),cy+k*(ax*a+ay*(d*cos+z*sin))];
  }
  const line=Math.max(.55,u*.0035/depth);
  const face=(points,color,edge,weight=1)=>polygon(c,points.map(v=>point(...v)),color,edge,line*weight);
  function diamond(b,r,len,colors){
   const top=[0,b-len],end=[0,b+len],center=[0,b,.45*r],left=[-r,b],right=[r,b];
   face([top,left,end,right],colors[0],'#442336');
   for(const [i,outer] of [[1,left],[3,right]]){
    face([outer,end,center],colors[i-1]);
    face([outer,top,center],colors[i]);
   }
   face([top,center,right],null,'#ffffeb',.62);
  }
  function collar(b,r,len){
   for(let i=0;i<4;i++){
    const l=(i/2-1)*r,t=l+.5*r;
    face([[l,b],[t,b],[t,b+len],[l,b+len]],gold[i]);
   }
   face([[-r,b],[r,b]],null,'#fff2cd',.8);
   face([[-r,b+len],[r,b+len]],null,'#632e22',.85);
  }
  const tip=point(0,0),mid=point(0,.4);
  c.save();c.lineJoin='round';
  if(!reduced){
   const ripple=clamp(q*2.6);
   c.save();c.globalAlpha*=1-ripple;
   glow(c,sourceX,sourceY,u*.15,gem.mid,.84);
   c.beginPath();c.ellipse(sourceX,sourceY,u*(.03+.14*ripple),u*(.01+.02*ripple),0,0,tau);
   c.lineWidth=2;c.strokeStyle=gem.light;c.stroke();
   for(let i=0;i<16;i++){
    const a=i*2.4;
    c.beginPath();c.arc(sourceX+u*.18*ripple*Math.cos(a),sourceY-u*(.12+.07*Math.cos(a*7))*4*ripple*(1-ripple),u*.004,0,tau);c.fillStyle=gem.light;c.fill();
   }
   c.restore();
   c.save();c.globalCompositeOperation='lighter';
   for(const sign of [-1,1]){
    c.beginPath();c.moveTo(...point(sign*.035,.2));
    c.quadraticCurveTo(cx+u*(.12*dir+.06*sign),cy-u*.15,sourceX,sourceY);
    c.quadraticCurveTo(cx+u*(.12*dir+.085*sign),cy-u*.12,...mid);
    c.globalAlpha=.3*clamp(4*p);c.fillStyle=gem.mid;c.fill();
   }
   c.restore();
  }
  glow(c,...mid,u*.34/depth,gem.mid,.52);
  const guard=sword?.67:.27;
  collar(guard,.021,.91-guard);
  if(sword){
   face([[-.019,.71],[.019,.71],[.019,.91],[-.019,.91]],'#391932','#e3a450');
   for(let i=0;i<6;i++)face([[-.018,.72+i*.03],[.018,.742+i*.03]],null,'#da9b69');
  }else{
   collar(.34,.031,.05);collar(.85,.026,.014);
  }
  collar(.90,.034,.025);diamond(.953,.032,.047,gold);
  const blade=sword?[[0,0],[.04,.12],[.036,.55],[.063,.62],[.026,guard]]:
    [[0,0],[.064,.18],[.039,.23],[.018,guard]];
  const ridge=[0,sword?.57:.18,.028];
  for(const side of [-1,1]){
   const pts=blade.map(([a,b])=>[a*side,b]);
   face([...pts,[0,guard]],side<0?'#f5fbff':gem.shade,'#412b38');
   face([pts[0],pts[1],ridge],side<0?'#ffffff':gem.mid);
   face([pts[1],pts[2],ridge],side<0?gem.light:gem.dark);
   face([ridge,pts[2],pts[3],[0,guard]],side<0?'#fffff5':gem.mid);
   face(pts,null,sword?'#e6fcff':'#ffda8d',1.2);
   face([[0,.055],[.012*side,.19],[0,sword?.55:.25]],side<0?gem.mid:'#ffffff');
   const wing=(sword?[[0,.61],[.091,.65],[.174,.62],[.122,.688],[.052,.68],[0,.748]]:
    [[0,.222],[.06,.162],[.11,.216],[.087,.297],[.064,.242],[0,.333]]).map(([a,b])=>[a*side,b]);
   face(wing,'#b36931','#552926',1.4);
   face([wing[0],wing[1],wing[2],[side*.078,guard]],'#fff4b9');
   face([wing[2],wing[3],wing[4]],'#f3b85d');
   face(wing.slice(0,3),null,'#fffde3');
  }
  diamond(guard,.061,.085,gold);
  diamond(guard,.037,.058,[gem.shade,gem.mid,gem.dark,gem.light]);
  glow(c,...point(0,guard),u*.05/depth,gem.light,.67);
  glow(c,...tip,u*.063/depth,gem.light,.7);
  c.restore();
 }

 // Generate the fracture once per strike. Neighbouring radii share vertices
 // with the partial rings, so the cracks stay joined even on narrow phones.
 let cached;
 function fracture(w,h,x,y,dir,gem,ratio){
  const layer=document.createElement('canvas');
  layer.width=Math.ceil(w*ratio);layer.height=Math.ceil(h*ratio);
  const g=layer.getContext('2d');g.scale(ratio,ratio);g.translate(x,y);
  const u=Math.min(w,h),ink=Math.max(.9,Math.min(1.7,u/395));
  let seed=dir===-1?8859:6321;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const between=(a,b)=>a+random()*(b-a);
  const rays=[],links=[],flakes=[],count=17,facets=new Path2D();
  function crack(pts,strength){
   g.save();g.translate(.77*ink,ink*.89);
   polygon(g,pts,null,'#071123dc',ink*(strength+.8));g.restore();
   polygon(g,pts,null,strength>1?'#f5fefff7':'#e9fbffc9',strength*ink);
  }
  // Irregular radiating fissures, some stopping at the first few rings.
  for(let i=0;i<count;i++){
   const a=tau*(i+between(-.31,.31))/count;
   const pts=[[0,0]],reach=i%4===0?between(.22,.45)*u:Math.hypot(w,h);
   let r=0,bend=0;
   for(let k=0;r<reach&&k<44;k++){
    r+=u*(k<5?[.022,.026,.033,.05,.078][k]*between(.72,1.27):between(.036,.125));
    bend=bend*.68+between(-.29,.29);
    const angle=a+bend*(k<5?.45:.85);
    const prev=pts[pts.length-1],step=r-Math.hypot(...prev);
    pts.push([prev[0]+Math.cos(angle)*step,prev[1]+Math.sin(angle)*step]);
    if(k>2&&random()<.22){
     const branch=[prev],side=random()>.5?1:-1;
     for(let j=0;j<4;j++){
      const b=angle+side*between(.29,.95),length=between(.008,.038)*u;
      branch.push([branch[j][0]+Math.cos(b)*length,branch[j][1]+Math.sin(b)*length]);
     }
     links.push([branch,.45]);
    }
   }
   rays.push(pts);
  }
  for(let i=0;i<count;i++){
   const a=rays[i],b=rays[(i+1)%count];
   for(let j=1;j<8;j++){
    if(!a[j]||!b[j]||random()<[0,.08,.08,.17,.25,.48,.75,.88][j])continue;
    const [ax,ay]=a[j],[bx,by]=b[j],n=between(.24,.72),k=between(.87,1.08);
    const edge=[a[j],[(ax+(bx-ax)*n)*k,(ay+(by-ay)*n)*k],b[j]];
    links.push([edge,between(.68,1.39)]);
    if(random()<.76){
     const poly=[a[j-1],...edge,b[j-1]];
     if(j<=5&&(i+j)%2===0){
      facets.moveTo(...poly[0]);
      for(const p of poly.slice(1))facets.lineTo(...p);
      facets.closePath();
     }
     const shine=g.createLinearGradient(ax,ay,bx,by);
     shine.addColorStop(0,random()<.4?'#07193744':gem.light+'52');
     shine.addColorStop(.27,'#e6faff08');shine.addColorStop(1,'#e4fcff2e');
     polygon(g,poly,shine);
    }
   }
   if(i%3===1){
    const n=Math.min(5,b.length-1);
    polygon(g,[a[1],a[n],b[3]],gem.mid+'16');
   }
  }
  for(const [line,width] of links)crack(line,width);
  for(const line of rays){
   crack(line.slice(0,4),between(1.3,2.8));
   crack(line.slice(3,7),between(.8,1.6));
   if(line.length>7)crack(line.slice(6),between(.52,1.15));
  }
  // Frosted impact pit with reflected edges and loose splinters.
  glow(g,0,0,u*.105,gem.mid,.32);
  for(let i=0;i<75;i++){
   const a=random()*tau,r=u*.085*random()**2,z=between(.003,.021)*u;
   g.save();g.rotate(a);g.translate(r,0);
   polygon(g,[[0,0],[z*between(1,2.8),z*.19],[z*.4,z*.54]],i%4?'#f1ffffab':'#152347ad',gem.light,.5);g.restore();
   if(i<28)flakes.push({a,z,speed:between(.16,.86),spin:between(-15,15)});
  }
  return {layer,flakes,facets,w,h,x,y,ratio};
 }
 function hitFrame(c,w,h,age,dir,gem,x,y,reduced){
  const u=Math.min(w,h);
  const ratio=Math.min(2,Math.sqrt(1900000/(w*h)),c.canvas.width/w);
  if(!cached||cached.w!==w||cached.h!==h||cached.x!==x||cached.ratio!==ratio)
   cached=fracture(w,h,x,y,dir,gem,ratio);
  const fade=clamp((BossDamage.duration-age)/.38);
  c.save();c.globalAlpha*=fade;
  if(!reduced&&age<.14){
   c.beginPath();c.arc(x,y,u*.07+Math.hypot(w,h)*(1-(1-age/.14)**2),0,tau);c.clip();
  }
  // Refract a few slivers of the live view in a single clipped pass.
  // Read only the impact area and leave all HTML gauges and inputs intact.
  if(!reduced){
   const r=u*.31,d=u*.015*dir;
   c.save();c.translate(x,y);c.clip(cached.facets);
   c.drawImage(c.canvas,(x-r)*c.canvas.width/w,(y-r)*c.canvas.height/h,
    2*r*c.canvas.width/w,2*r*c.canvas.height/h,-r+d,-r+u*.009,2*r,2*r);
   c.restore();
  }
  c.drawImage(cached.layer,0,0,w,h);
  if(!reduced&&age<.78){
   const burst=clamp(1-age/.21);
   if(burst)glow(c,x,y,u*(.31-.2*burst),gem.light,burst);
   c.globalAlpha*=clamp(1-age/.78);
   for(const {a,z,speed,spin} of cached.flakes){
    const dist=u*speed*age;
    c.save();c.translate(x+Math.cos(a)*dist,y+Math.sin(a)*dist+u*.96*age*age);
    c.rotate(a+age*spin);c.scale(1,Math.cos(age*spin*1.4));
    polygon(c,[[0,-z],[z*.62,0],[0,z*1.5],[-z*.34,0]],gem.mid+'c9','#ffffff',.8);
    polygon(c,[[0,-z],[z*.62,0],[0,z*1.5]],'#fcfeffbc');c.restore();
   }
  }
  c.restore();
 }
 function draw(c,w,h,time,weapon,reduced){
  const dir=weapon.name==='라울'?-1:1,gem=dir<0?blue:violet;
  const x=w*.5+dir*Math.min(w,h)*.115,y=h*.47;
  if(!weapon.damage){
   throwFrame(c,w,h,clamp((time-weapon.launchedAt)/CastleBattle.flight),dir,gem,x,y,reduced);
  }else if(weapon.damage.age!=null){
   hitFrame(c,w,h,weapon.damage.age,dir,gem,x,y,reduced);
  }
 }
 return {draw};
})();
