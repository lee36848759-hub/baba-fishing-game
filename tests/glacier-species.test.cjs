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

test('Each journal and landing portrait has a matching WebP file and a measured hook position',()=>{
 const sources={},poses={},data={},art=new Set();
 GlacierFish.register(data,sources,poses);
 for(const [i,n] of waters.glacierRoad.entries()){
  const src=sources[n];
  assert.equal(src,'rpg/glacier/fish/'+String(i+1).padStart(2,'0')+'.webp');
  const bytes=fs.readFileSync(path.join(__dirname,'..',src));
  assert.equal(bytes.toString('ascii',8,16),'WEBPVP8X',n);
  assert.ok(bytes[20]&16,'missing transparency: '+n);
  assert.equal(bytes.readUIntLE(24,3)+1,512);
  assert.equal(bytes.readUIntLE(27,3)+1,282);
  assert.equal(data[n].max,profiles[n][3]);
  assert.ok(data[n].power>=4);
  const [x,y,angle,span]=poses[src];
  assert.ok(x>.85&&x<.96&&y>.35&&y<.62&&angle===270&&span>.9,n);
  art.add(require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
 }
 assert.equal(art.size,52);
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
