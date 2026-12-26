'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const read=file=>readFileSync(require('node:path').join(__dirname,'..',file),'utf8');
const html=read('index.html');
const RPG=runInNewContext(read('rpg/model.js')+';RPG');
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
function fixture(){
 const c={hero:'sanji',xp:RPG.xpForLevel(100),wing:'harmony'};
 const log=[];
 const ctx={save(){},restore(){},translate(...a){log.push(['move',...a])},rotate(v){log.push(['angle',v])},
  drawImage(...a){log.push(['paint',...a])}};
 const scratch={drawImage(){}};
 const aura=name=>({draw(_ctx,...a){log.push([name,...a])}});
 const scope={ctx,RPG,BABA:{hero:()=>c},currentLocation:'deep',phase:'menu',time:7.3,calmMotion:{matches:true},
  Image:class{width=768;height=512;},document:{createElement:()=>({getContext:()=>scratch})},
  BabaArt:{ready:()=>true,material:i=>i,silhouette:i=>i},landedCatch:null,resultWon:false,
  paintAngler(){log.push(['body'])},drawRod(){log.push(['rod'])},CaptainAura:aura('red'),PoseidonAura:aura('green')};
 const code=html.slice(html.indexOf('function drawFigure('),html.indexOf('function drawStage('));
 const {WingArt,drawFigure}=runInNewContext(read('rpg/glacier/tailor.js')+'\n'+read('rpg/wings/art.js')+code+';({WingArt,drawFigure})',scope);
 return {c,art:WingArt,drawFigure,ctx,log,scope};
}

test('all four wings follow the upper spine for each angler and all six views',()=>{
 const {c,art}=fixture();
 for(const hero of Object.keys(RPG.heroes)){
  c.hero=hero;
  const p={hero,baseline:.98,width:140,height:320,bodyHeight:300,sourceWidth:140,img:{naturalHeight:320}};
  const angles=new Set();
  for(const frame of [-2,-1,0,1,2,3]){
   Object.assign(p,{frame,front:frame===-1,original:frame===-2,casting:frame>=0});
   const base=art.position(c,p,300);
   assert.ok(Math.abs(base.dx)<p.width*.25);
   const y=base.dy/p.height+p.baseline;
   assert.ok(hero==='chopper'?y>.54&&y<.65:y>.20&&y<.36);
   assert.equal(base.turn>0,p.original||frame>0);
   if(p.front)assert.ok(Math.abs(base.roll)<.03);
   if(p.original)assert.ok(Math.abs(base.roll)>.10);
   if(frame>=0)angles.add(base.roll);
   for(const wing of Object.keys(RPG.wings)){
    const pose=art.position({...c,wing},p,300);
    for(const k of ['dx','dy','roll','turn'])close(pose[k],base[k]);
    const fitted=art.position({...c,wing},{...p,width:p.width*.87},130);
    close(Math.tan(fitted.roll),Math.tan(base.roll)*.87);
    assert.ok(fitted.span<=130);
   }
  }
  assert.equal(angles.size,4);
 }
});

test('the equipped set traces projected feathers and body in sync, never the shadow or clasp',()=>{
 const {c,art,drawFigure,ctx,log,scope}=fixture();
 const p={hero:c.hero,original:true,frame:0,baseline:1,width:120,height:300,bodyHeight:300,
  img:{naturalHeight:300},sourceWidth:120,x:140,ground:430,lift:14};
 p.wing=art.position(c,p,300);
 let mask;
 for(const color of ['red','green','none']){
  Object.assign(c,color==='red'?{hat:'captainHat',shirt:'captainJacket',boots:'captainBoots'}:
   {shirt:'poseidonShirt',pants:'poseidonPants',slots:color==='green'?['poseidonManica']:[]});
  log.length=0;
  art.draw(ctx,p.wing,'deep','shadow',scope.CaptainAura);
  const shadow=log.find(e=>e[0]==='paint');
  drawFigure(p);
  const lights=log.filter(e=>e[0]==='green'||e[0]==='red');
  if(color==='none'){assert.equal(lights.length,0);continue}
  assert.deepEqual(lights.map(e=>e[0]),[color,color]);
  const [wing,body]=lights;
  assert.ok(log.indexOf(wing)<log.findIndex(e=>e[0]==='body'));
  const [kind,texture,x,y,w,h]=log.at(-1);
  assert.equal(kind,'paint');assert.equal(wing[8],texture);
  assert.ok(w<p.wing.span);assert.deepEqual(shadow.slice(2),[x,y,w,h]);
  close(wing[1],x+w/2);assert.deepEqual(wing.slice(2,7),[y,w,h,scope.time,true]);
  assert.equal(body[8],p.img);assert.deepEqual(body.slice(5,7),wing.slice(5,7));
  assert.equal(log.filter(e=>e[0]==='angle'&&e[1]===p.wing.roll).length,3);
  if(mask)assert.equal(mask,texture);
  mask=texture;
 }
 assert.equal(art.position({...c,wing:null},p,300),undefined);
 assert.equal(art.position({...c,xp:0},p,300),undefined);
 assert.equal(art.position({...c,hero:'other'},p,300),undefined);
});

test('rear feathers cover the rod and body in every cast cell, front portraits keep the body in front',()=>{
 const {c,art,drawFigure,log}=fixture();
 for(const hero of Object.keys(RPG.heroes))for(const wing of Object.keys(RPG.wings)){
  Object.assign(c,{hero,wing});
  const p={hero,x:120,ground:380,lift:0,baseline:1,width:140,height:300,bodyHeight:300,
   img:{naturalHeight:300},sourceWidth:140};
  for(const cell of [-2,-1,0,1,2,3]){
   Object.assign(p,{original:cell===-2,front:cell===-1,casting:cell>=0,frame:Math.max(0,cell)});
   p.wing=art.position(c,p,300);
   for(const lit of [false,true]){
    Object.assign(c,{shirt:lit?'poseidonShirt':null,pants:'poseidonPants',slots:['poseidonManica']});
    log.length=0;
    drawFigure(p);
    const order=log.map(e=>e[0]).filter(k=>['paint','rod','body'].includes(k));
    assert.deepEqual(order,p.front?['paint','rod','body']:['rod','body','paint'],hero+' '+wing+' '+cell);
    const [,texture,,,width,height]=log.find(e=>e[0]==='paint');
    assert.equal(height,p.wing.height);
    close(width/p.wing.span,texture.width/p.wing.img.width);
    if(lit)assert.equal(texture,log.find(e=>e[0]==='green')[8]);
   }
  }
 }
});

test('the locker moves the character and wings as one layer in local coordinates',()=>{
 assert.match(html,/<div class="roomActor" hidden><canvas hidden id="cabinWings"[^>]*><\/canvas><img id="cabinHero"/);
 const {c,art,ctx,log}=fixture();
 Object.assign(ctx,{setTransform(){},clearRect(){}});
 const portrait={naturalWidth:140,naturalHeight:300,complete:true};
 const area={left:10,top:20,width:800,height:640,bottom:660};
 function draw(x,y){
  log.length=0;
  const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({left:x-140,top:y-375,width:280,height:375})};
  art.cabin(canvas,c,portrait,{left:x-70,right:x+70,bottom:y,width:140,height:300},area,{left:700,top:35},2,()=>{});
  assert.equal(canvas.hidden,false);
  assert.equal(canvas.width,560);assert.equal(canvas.height,750);
  const moves=log.filter(e=>e[0]==='move');
  assert.deepEqual(moves[0],['move',140,375]);
  assert.equal(moves.length,2);
  assert.ok(log.some(e=>e[0]==='paint'));
  return moves[1];
 }
 assert.deepEqual(draw(260,575),draw(272,564));
});
