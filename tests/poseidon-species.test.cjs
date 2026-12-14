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

test('all 60 right-facing ivory portraits have complete local gradients, scales and clip paths',()=>{
 const uris=new Set(),outlines=new Set();
 for(let i=0;i<ivorySpecies.length;i++){
  const uri=ivoryFishPortrait(i);
  assert.equal(uri,ivoryFishPortrait(i));
  assert.match(uri,/^data:image\/svg\+xml[^,]*,/);
  const svg=decodeURIComponent(uri.slice(uri.indexOf(',')+1));
  assert.match(svg,/^<svg .*viewBox="0 0 480 288"[^>]*>.*<\/svg>$/);
  assert.doesNotMatch(svg,/undefined|NaN|Infinity|<script|<image|<text|href=/);
  const defs=new Set();
  for(const [,id] of svg.matchAll(/\sid="([a-z]+)"/g)){
   assert.ok(!defs.has(id),id);defs.add(id);
  }
  for(const [,target] of svg.matchAll(/url\(#([a-z]+)\)/g))assert.ok(defs.has(target),target);
  assert.ok(['stone','nacre','lamella','iris','pupil','gill','dust'].every(id=>defs.has(id)));
  outlines.add(svg.match(/<clipPath id="body"><path d="([^"]+)"/)[1]);
  uris.add(uri);
 }
 assert.equal(uris.size,60);
 assert.equal(outlines.size,10);
 for(const value of [-1,60,2.3,null,'0',Infinity])assert.equal(ivoryFishPortrait(value),'');
});
