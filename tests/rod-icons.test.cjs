'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const page=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=page.slice(page.indexOf('function setupRodIcons('),page.indexOf('// Grip positions are measured'));
function setup(){
 let load,resize,observed;
 const style={setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}};
 const img={tagName:'IMG',style,dataset:{}};
 const context={
  document:{addEventListener(name,fn,capture){assert.equal(name,'load');assert.equal(capture,true);load=fn}},
  ResizeObserver:class{
   constructor(fn){resize=fn}
   observe(el){observed=el}
   unobserve(){observed=null}
  }
 };
 const angle=vm.runInNewContext(code+';setupRodIcons(rodIconAngle);rodIconAngle',context);
 function show(name,w,h,suffix=''){
  Object.assign(img,{src:'https://example.test/rpg/items/'+name+'.webp'+suffix,naturalWidth:w,naturalHeight:h});
  load({target:img});
 }
 function display(width,height){
  if(observed)resize([{target:observed,contentRect:{width,height}}]);
  return style['--rod-transform'];
 }
 return {angle,img,show,display};
}

test('all rod sprites follow the generated rod angle with the grip below and to the left',()=>{
 const {angle,show,display}=setup();
 assert.match(code,/pen\.rotate\(rodIconAngle\)/);
 assert.ok(Math.abs(angle+.98)<.001);
 for(const [id,w,h,original] of [
  ['electricRod',308,316,-46],['crystalRod',404,520,-54],['deepSeaRod',680,452,-33],
  ['blackKnightRod',320,320,-45],['royalRod',320,320,-45],['fusionRod',1510,104,180],
  ['afterglowRod',900,600,-33],['staff',108,560,-90],['staffUpper',280,408,-90],
  ['cursedRod',512,512,-45]
 ]){
  show(id,w,h,'?v=2#s-grade');
  for(const [width,height] of [[54,64],[86,48],[160,54]]){
   const [a,x,y,b,dx,dy]=display(width,height).match(/[-+.\d]+(?:e-?\d+)?/g).map(Number);
   assert.ok([a,x,y,b,dx,dy].every(Number.isFinite));
   assert.equal(a,angle);
   assert.ok(x>0&&Math.abs(original+b*180/Math.PI)<1,id);
   assert.equal(y<0,id==='fusionRod');
   if(id==='fusionRod'){
    const span=x*Math.min(width/w,height/h)*1436;
    assert.ok(span*Math.cos(a)<width);
    assert.ok(-span*Math.sin(a)>.8*height&&-span*Math.sin(a)<height);
   }
  }
 }
});

test('a reused item window drops the previous rotation without changing grade or forge art',()=>{
 const {img,show,display}=setup();
 show('fusionRod',1510,104,'#s-grade');
 const before=display(54,64);
 assert.ok(before);
 assert.match(img.src,/\.webp#s-grade$/);
 img.className='forgeAura';
 show('crystalRod',404,520);
 assert.notEqual(display(54,64),before);
 assert.equal(img.className,'forgeAura');
 show('fusionReel',320,320);
 assert.equal(display(54,64),undefined);
 assert.equal(img.dataset.rodIcon,undefined);
});
