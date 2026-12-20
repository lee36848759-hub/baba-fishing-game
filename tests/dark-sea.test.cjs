const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../rpg/dark/sea.js'),'utf8');

// Exercise the Canvas2D path without installing a graphics package on the server.
function canvasFixture(browser={}){
  const layers=[];
  function context(){
    const c={calls:[],drawn:[],depth:0,globalAlpha:1,
      save(){this.depth++;},restore(){assert.ok(this.depth-->0);},
      createLinearGradient(){return {addColorStop(){}};},
      createRadialGradient(){return {addColorStop(){}};},
      createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};},
      putImageData(image){this.frame=image.data.slice();this.uploads=(this.uploads||0)+1;}
    };
    for(const name of ['drawImage','translate','scale','rotate','ellipse','arc','moveTo','lineTo',
      'bezierCurveTo','quadraticCurveTo','closePath','fillRect','rect','stroke','clip','fill','beginPath']){
      c[name]=(...args)=>{
        if(name==='drawImage')c.drawn.push(args[0]);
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
  const sea=vm.runInNewContext(source+'\nDarkSea',{document,...browser});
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
    const fight=context();
    sea.draw(fight,w,h,.25,{fight:true});
    assert.ok(!fight.calls.some(([name])=>name==='rotate'),'no airborne shoal in first person');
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

const art=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../rpg/dark/species.js'),'utf8')+'\ndarkFishPortrait');
function spriteBrowser(){
  const urls=[],frames=[],images=[];
  class Image {
    set src(url){urls.push(url);images.push(this)}
  }
  const {sea,context,layers}=canvasFixture({Image,darkFishPortrait:art,requestAnimationFrame:cb=>frames.push(cb)});
  function advance(){
    assert.equal(frames.length,1,'at most one sprite starts per frame');
    frames.shift()();
  }
  return {sea,context,layers,urls,images,frames,advance};
}

test('one illustration feeds both small and large fish, with one cached decode per species',async()=>{
  const {sea,context,urls,images,frames,advance}=spriteBrowser();
  assert.equal(urls.length,0);
  const active=context();
  const pending=sea.prepare([0,1,2,3,4]);
  sea.fish(active,30,20,220,Math.PI,3,1,{bite:true});
  advance();advance();
  assert.equal(urls[0],art(3),'the hooked fish gets priority over the school');
  assert.equal(frames.length,0,'two outstanding decodes at most');
  images[0].onload();images[1].onload();
  while(frames.length){advance();images.at(-1).onload()}
  await pending;
  assert.equal(urls.length,5);
  let raster;
  for(const length of [16,29,87,253,364]){
    const c=context();
    sea.fish(c,30,20,length,Math.PI,3,1,{bite:true});
    assert.equal(c.drawn.length,1);
    raster??=c.drawn[0];
    assert.equal(c.drawn[0],raster,'jump and attack sizes use the same stable sprite');
    assert.equal(raster.getContext('2d').drawn[0],images[0]);
    assert.equal(c.depth,0);
    assert.ok(c.calls.some(([name,sx,sy])=>name==='scale'&&sx===1&&sy===-1));
    assert.ok(c.calls.some(([name,x,y,w,h])=>name==='drawImage'&&w===length&&h===length*252/408));
  }
  assert.equal(urls.length,5);
  assert.equal(frames.length,0);
});

test('one-shot logbook frames preload only the visible jumps and use the actual portrait URIs',async()=>{
  const {sea,context,urls,images,frames,advance}=spriteBrowser();
  const ready=sea.prepareScene(.2);
  while(frames.length){advance();images.at(-1).onload()}
  await ready;
  assert.ok(urls.length>0&&urls.length<50);
  const c=context();sea.draw(c,430,220,.2);
  const rendered=c.drawn.slice(2).map(raster=>raster.getContext('2d').drawn[0]);
  assert.equal(rendered.length,urls.length);
  assert.ok(rendered.every(image=>images.includes(image)));
  assert.ok(urls.every(uri=>/^rpg\/dark\/fish\/\d{3}\.webp$/.test(uri)));
  assert.equal(c.depth,0);
});

test('an unavailable illustration keeps a drawable fallback and never retries on the render loop',async()=>{
  const {sea,context,urls,images,advance,frames}=spriteBrowser();
  const ready=sea.prepare([23]);
  advance();images[0].onerror();await ready;
  for(let t=0;t<4;t++){
    const c=context();sea.fish(c,50,0,91,.67,23,t);
    assert.ok(c.calls.some(([name])=>name==='fill'));
    assert.equal(c.depth,0);
  }
  assert.equal(urls.length,1);
  assert.equal(frames.length,0);
});
