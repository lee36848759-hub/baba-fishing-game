'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'../rpg',file),'utf8');
const source=read('poseidon/species.js');
const {ivorySpecies,ivoryFishPortrait}=runInNewContext(source+'\n;({ivorySpecies,ivoryFishPortrait})');

test('60 ivory fish have unique journal and leaderboard names, and the server needs no artwork',()=>{
 const [data,art]=source.split('// END IVORY DATA');
 assert.ok(art.includes('function ivoryFishPortrait('));
 const rows=runInNewContext(data+'\n;ivorySpecies');
 assert.equal(JSON.stringify(rows),JSON.stringify(ivorySpecies));
 const {waters,darkSpecies}=runInNewContext([read('fish.js'),read('dark/species.js'),
  ';({waters,darkSpecies})'].join('\n'),{ivorySpecies});
 const other=new Set(Object.entries(waters).filter(([loc])=>loc!=='poseidonSea')
  .flatMap(([,names])=>names).concat(darkSpecies.map(row=>row.name)));
 const designs=new Set();
 assert.equal(rows.length,60);
 for(const {name,minCm,maxCm,power,family,pattern} of rows){
  assert.match(name,/^[가-힣]+$/u);
  assert.ok(!other.has(name),name);other.add(name);
  assert.ok(90<=minCm&&minCm<maxCm&&maxCm<=500,name);
  assert.ok(2.4<=power&&power<=3.8,name);
  assert.ok(Number.isInteger(family)&&Number.isInteger(pattern));
  designs.add(family+'/'+pattern);
 }
 assert.equal(designs.size,60);
});

test('the poseidon catalogue resolves to distinct transparent WebP portraits', async () => {
  const checkPortraits = require('./portrait-webp.cjs');
  await checkPortraits(ivorySpecies, ivoryFishPortrait, 'poseidon', 480, 288);
});
