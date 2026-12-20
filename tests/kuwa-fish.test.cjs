'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const files=['rpg/fish.js','rpg/glacier/species.js','rpg/landing-fish.js','windmill/fish-art.js'];
const ctx=runInNewContext([
 ...files.map(read),'const old=new Set(Object.keys(profiles));',
 read('rpg/kuwa/species.js'),read('rpg/kuwa/fish-art.js'),
 'const sources={},data={};KuwaFish.register(data,sources,landingFishArt);',
 '({data,sources,waters,old,profiles,fishArtClips,landingFishArt,clippedFishCache})'
].join('\n'));
const {data,sources,waters,old,profiles,fishArtClips,landingFishArt,clippedFishCache}=ctx;

test('fifty distinct Kuwa species have journal notes, valid profiles and their own lazily tinted pose keys',()=>{
 assert.equal(waters.kuwaIsland.length,50);
 assert.equal(new Set(Object.values(sources)).size,50);
 assert.equal(clippedFishCache.size,0);
 for(const name of waters.kuwaIsland){
  assert.ok(!old.has(name),name);
  const [lo,hi,light,heavy]=profiles[name];
  assert.ok(lo>0&&hi>lo&&light>0&&heavy>light&&data[name].max===heavy);
  assert.ok(data[name].note&&data[name].power>0);
  const key=sources[name],base=key.split('?')[0];
  assert.ok(key.endsWith('#kuwa'));
  assert.equal(typeof fishArtClips.get(key),'function');
  assert.ok(!fishArtClips.has(base+'?v=island-art-1'));
  assert.equal(landingFishArt[key],landingFishArt[base]);
  assert.equal(landingFishArt[key].length,4);
 }
});

test('pearlescent material preserves alpha, dark markings and highlights',()=>{
 const d=Uint8ClampedArray.from([11,22,33,0,0,0,0,255,255,255,255,255,129,129,129,189,129,129,129,255]);
 const canvas={getContext:()=>({drawImage(){},getImageData:()=>({data:d}),putImageData(){}})};
 const expected=d.slice(0,12);
 fishArtClips.get(sources[waters.kuwaIsland[0]])(canvas,{naturalWidth:5,naturalHeight:1});
 assert.deepEqual(d.slice(0,12),expected);
 assert.equal(d[15],189);
 assert.equal(d[19],255);
 assert.notDeepEqual(d.slice(12,15),d.slice(16,19));
 assert.ok(Math.max(...d.slice(12,15))-Math.min(...d.slice(12,15))>35);
});

test('landing, journal and sale reuse one fully painted whole-frame portrait',async()=>{
 let loaded=0,painted=0;
 const env={
  Image:class {
   constructor(){this.dataset={};this.naturalWidth=1;this.naturalHeight=1}
   set src(v){this.url=v;loaded++;queueMicrotask(()=>this.onload())}
  },
  document:{createElement:()=>({
   getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8ClampedArray([120,120,120,255])}),putImageData(){painted++}}),
   toDataURL:()=>'data:image/png;base64,trial'
  })}
 };
 const {first,again,key}=runInNewContext([
  ...files.map(read),read('rpg/kuwa/species.js'),read('rpg/kuwa/fish-art.js'),
  'const targets={};KuwaFish.register({},targets,landingFishArt);',
  'const key=targets[waters.kuwaIsland[0]];({key,first:getClippedFishArt(key),again:getClippedFishArt(key)})'
 ].join('\n'),env);
 assert.equal(first,again);
 assert.equal(await first.ready,first);
 assert.equal(first.image.dataset.landingArt,key);
 assert.equal(first.image.url,first.url);
 assert.equal(loaded,2);
 assert.equal(painted,1);
});
