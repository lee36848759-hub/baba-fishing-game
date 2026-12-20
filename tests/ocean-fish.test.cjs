'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const checkPortraits=require('./portrait-webp.cjs');
const read=path=>readFileSync(join(__dirname,'../rpg',path+'.js'),'utf8');
const species=read('ocean/species');
const older=['dark','poseidon','ghost','crystal','castle','glacier','kuwa'];
const {rows,art,old,waters,profiles,data,sources,poses}=runInNewContext([
 read('fish'),...older.map(area=>read(area+'/species')),
 'const old=new Set([...Object.keys(profiles),...Object.values(waters).flat(),...darkSpecies.map(f=>f.name),...ivorySpecies.map(f=>f.name)]);',
 species,read('ocean/fish-art'),
 'const data={},sources={},poses={};OceanFish.register(data,sources,poses);',
 '({rows:oceanSpecies,art:OceanFish,old,waters,profiles,data,sources,poses})'
].join('\n'));

test('all 40 timed ocean entries have distinct journal keys and match standalone replay data',()=>{
 const server=runInNewContext(species+'\noceanSpecies');
 assert.deepEqual(JSON.parse(JSON.stringify(rows)),JSON.parse(JSON.stringify(server)));
 assert.equal(rows.length,40);
 assert.equal(new Set(waters.oceanLight).size,40);
 assert.deepEqual(waters.oceanLight,rows.map(row=>row.name));
 assert.equal(rows.filter(row=>row.family==='tuna').length,20);
 assert.equal(rows.filter(row=>row.family==='billfish').length,20);
 for(const {name,family,minCm,maxCm,minKg,maxKg,power,note} of rows){
  assert.ok(!old.has(name),name);
  assert.match(name,family==='tuna'?/다랑어$/:/새치$/);
  assert.deepEqual([...profiles[name]],[minCm,maxCm,minKg,maxKg]);
  assert.ok(minCm>=180&&maxCm>minCm&&minKg>0&&maxKg>minKg,name);
  assert.ok(power>0&&note,name);
  assert.equal(data[name].note,note);
  assert.equal(data[name].power,power);
  assert.equal(data[name].max,maxKg);
 }
});

test('ocean portraits are distinct whole transparent images shared by the journal and the catch dialog',async()=>{
 const byIndex=new Map(rows.map(row=>[row.portrait-1,row.name]));
 await checkPortraits(rows,i=>art.url(byIndex.get(i)),'ocean',524,286);
 assert.equal(art.url('우럭'),'');
 assert.equal(art.pose('우럭'),undefined);
 for(const {name,family} of rows){
  const path=art.url(name);
  assert.equal(sources[name],path);
  assert.equal(art.pose(name),poses[path]);
  const [x,y,angle,span]=poses[path];
  // A billfish is hooked at its mouth, well behind the tip of its bill.
  assert.ok(family==='tuna'?x>.92&&x<1:x>.65&&x<.80,name);
  assert.ok(y>.4&&y<.70&&Math.abs(angle-270)<10&&span>.9&&span<=1,name);
 }
});
