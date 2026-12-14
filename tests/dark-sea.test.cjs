const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../rpg/dark/sea.js'),'utf8');

// Exercise the Canvas2D path without installing a graphics package on the server.
function canvasFixture(){
  const layers=[];
  function context(){
    const c={calls:[],depth:0,globalAlpha:1,
      save(){this.depth++;},restore(){assert.ok(this.depth-->0);},
      createLinearGradient(){return {addColorStop(){}};},
      createRadialGradient(){return {addColorStop(){}};},
      createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};},
      putImageData(image){this.frame=image.data.slice();this.uploads=(this.uploads||0)+1;}
    };
    for(const name of ['drawImage','translate','scale','rotate','ellipse','arc','moveTo','lineTo',
      'bezierCurveTo','quadraticCurveTo','closePath','fillRect','rect','stroke','clip','fill','beginPath']){
      c[name]=(...args)=>{
        for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),name);
        c.calls.push([name,...args.filter(n=>typeof n==='number'),typeof c.fillStyle==='string'?c.fillStyle:null]);
      };
    }
    return c;
  }
  const document={createElement(){
    const c=context();layers.push(c);
    return {getContext:()=>c};
  }};
  const sea=vm.runInNewContext(source+'\nDarkSea',{document});
  return {sea,layers,context};
}

test('moonlit ocean caches its sky, moves the water and keeps the horizon when rotated',()=>{
  const {sea,layers,context}=canvasFixture();
  for(const [w,h] of [[216,115],[120,236]]){
    const c=context();
    sea.draw(c,w,h,.25);
    const count=layers.length,water=layers.at(-1),first=water.frame;
    assert.equal(c.depth,0);
    assert.ok(c.calls.some(([name,x,y])=>name==='drawImage'&&y===h*.38));
    assert.ok(c.calls.filter(([name])=>name==='rotate').length>=3,'a shoal is airborne');
    sea.draw(c,w,h,.26);
    assert.equal(water.uploads,1);
    sea.draw(c,w,h,.81);
    assert.notDeepEqual(water.frame,first);
    assert.equal(layers.length,count,'reuses backing layers');
    assert.equal(c.depth,0);
    const reduced=t=>{const g=context();sea.draw(g,w,h,t,{reduced:true});return g.calls;};
    assert.deepEqual(reduced(1),reduced(7));
  }
});

test('all 50 fish render distinct marks and leave canvas transforms balanced',()=>{
  const {sea,context}=canvasFixture(),signatures=new Set();
  for(let id=0;id<50;id++){
    const c=context();
    sea.fish(c,60,40,100,0,id,1,{reduced:true});
    signatures.add(JSON.stringify(c.calls));
    assert.equal(c.depth,0);
  }
  assert.equal(signatures.size,50);
});
