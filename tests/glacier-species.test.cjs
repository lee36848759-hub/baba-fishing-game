'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..','rpg',p+'.js'),'utf8');
const {waters,profiles,previousNames,glacierSpecies,GlacierFish}=vm.runInNewContext([
 ...['fish','dark/species','poseidon/species','ghost/species','crystal/species','castle/species'].map(read),
 'const previousNames=Object.keys(profiles);',read('glacier/species'),read('glacier/fish-art'),
 '({waters,profiles,previousNames,glacierSpecies,GlacierFish})'
].join('\n'));

test('Glacier Road adds 50 species and two bosses without replacing an existing profile',()=>{
 const pool=waters.glacierRoad;
 assert.equal(glacierSpecies.length,50);
 assert.deepEqual([...pool.slice(0,2)],['범고래','흰긴수염고래']);
 assert.deepEqual([...pool.slice(2)],Array.from(glacierSpecies,f=>f.name));
 assert.equal(new Set(pool).size,52);
 for(const name of pool){
  assert.ok(!previousNames.includes(name),name);
  const [lo,hi,min,max]=profiles[name];
  assert.ok(hi>lo&&lo>0&&max>min&&min>0,name);
 }
});

test('Journal, landing and trade share lazy, unique, self-contained portrait URLs and hook poses',()=>{
 const sources={},poses={},data={};
 GlacierFish.register(data,sources,poses);
 assert.equal(Object.keys(poses).length,0);
 const unique=new Set();
 for(const n of waters.glacierRoad){
  const src=sources[n];
  assert.match(src,/^data:image\/svg\+xml;charset=UTF-8,/);
  assert.equal(src,sources[n]);
  const svg=decodeURIComponent(src.slice(src.indexOf(',')+1));
  assert.match(svg,/^<svg .*width="600" height="330".*<\/svg>$/);
  assert.doesNotMatch(svg,/NaN|undefined|Infinity|<script|href=/);
  assert.equal(data[n].max,profiles[n][3]);
  assert.ok(data[n].power>=4);
  const [x,y,angle,span]=poses[src.split('?')[0]];
  assert.ok(x>.9&&x<1&&y>.4&&y<.6&&angle===270&&span>.9);
  unique.add(src);
 }
 assert.equal(unique.size,52);
});

test('Boss animation clips at the hook waterline, and leaves the scene once the rush starts',()=>{
 for(const name of ['범고래','흰긴수염고래']){
  let stack=0,clipped=false,drawn=0;
  const ctx={globalAlpha:1,save(){stack++},restore(){stack--},translate(){},rotate(){},
   beginPath(){},ellipse(){},fill(){},arc(){},moveTo(){},lineTo(){},stroke(){},
   rect(x,y,w,height){assert.equal(height,457)},clip(){clipped=true},
   drawImage(){assert.ok(clipped);drawn++}};
  const render=(t,calm=false)=>GlacierFish.surface(ctx,360,760,{x:196,y:456},{name,boss:true,burstDuration:13},t,{naturalWidth:600},calm);
  render(2);render(2,true);render(8);
  assert.equal(drawn,2);assert.equal(stack,0);
 }
});
