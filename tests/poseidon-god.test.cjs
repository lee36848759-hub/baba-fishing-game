const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../rpg/poseidon/god.js'),'utf8');

// Record the actual canvas commands without relying on native browser libraries.
function context(){
 const stack=[],calls=[];
 const c={calls,globalAlpha:1,
  save(){stack.push(this.globalAlpha)},
  restore(){assert.ok(stack.length>0);this.globalAlpha=stack.pop()},
  check(){assert.equal(stack.length,0);assert.equal(this.globalAlpha,1)}
 };
 for(const op of ['scale','translate','rotate','fillRect','beginPath','moveTo','lineTo','fill',
   'stroke','closePath','ellipse','quadraticCurveTo','bezierCurveTo','drawImage','clip','rect',
   'createRadialGradient','createLinearGradient']){
  c[op]=(...args)=>{
   for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),op);
   calls.push([op,...args.map(x=>typeof x==='object'?x.id:x)]);
   if(op.endsWith('Gradient'))return {addColorStop(){}};
  };
 }
 return c;
}
function fixture(){
 const layers=[];
 const document={createElement(name){
  assert.equal(name,'canvas');
  const layer=context();layers.push(layer);
  return {id:layers.length,getContext:()=>layer};
 }};
 const god=vm.runInNewContext(source+'\nSeaGod',{document});
 function frame(options,t=1,w=390,h=844){
  const c=context();god.draw(c,w,h,t,options);c.check();
  layers.forEach(layer=>layer.check());
  return c.calls;
 }
 return {frame,layers};
}

test('Poseidon stays hidden before surfacing and disappears entirely at the end',()=>{
 const {frame,layers}=fixture();
 for(const options of [{rise:0},{opacity:0},{rise:-1}])assert.deepEqual(frame(options),[]);
 assert.equal(layers.length,0);
 const surfaced=frame({rise:1});
 assert.deepEqual(surfaced[0],['translate',195,844*.65]);
 assert.ok(surfaced.some(cmd=>cmd[0]==='clip'));
 assert.equal(surfaced.filter(cmd=>cmd[0]==='drawImage').length,5);
 const sizes=layers.map(layer=>layer.calls.length);
 const rising=frame({rise:.35},2,1120,630);
 assert.ok(rising[0][2]>630*.48&&rising[0][2]<630*.65);
 assert.deepEqual(layers.map(layer=>layer.calls.length),sizes);
 assert.deepEqual(frame({opacity:0}),[]);
});

test('rush lightning and speaking animate independently, with stable reduced motion',()=>{
 const {frame}=fixture();
 const idle=frame({}),thunder=frame({attack:1}),talking=frame({speak:1});
 const strokes=commands=>commands.filter(cmd=>cmd[0]==='stroke').length;
 assert.ok(strokes(thunder)>strokes(idle));
 assert.notDeepEqual(talking,idle);
 assert.notDeepEqual(talking,frame({speak:1},1.25));
 const staticFrame=t=>frame({attack:1,speak:1,reduced:true},t);
 assert.deepEqual(staticFrame(1),staticFrame(2.8));
});
