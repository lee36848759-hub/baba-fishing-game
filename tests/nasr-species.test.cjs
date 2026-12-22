'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const page=read('index.html');
const game=vm.runInNewContext([
 ...['model','fish','dark/species','dark/engine','poseidon/species','poseidon/chain','ghost/species','crystal/species','castle/species',
     'glacier/species','kuwa/species','ocean/species','witch/species','scientist/species','volcano/species',
     'harbor/species','canal/species','nasr/species','landing-fish','ghost/fish-art','crystal/fish-art',
     'castle/whales','glacier/fish-art','ocean/fish-art','kuwa/fish-art','nasr/fish-art'].map(name=>read('rpg/'+name+'.js')),
 read('windmill/fish-art.js'),'const speciesData={};',
 page.slice(page.indexOf('const straitArt='),page.indexOf('function displayFishArt(')),
 '({waters,profiles,nasrSpecies,speciesData,catchArtSources,landingFishArt,fishArtClips,bosses})'
].join('\n'));
const {waters,profiles,nasrSpecies,speciesData,catchArtSources:art,landingFishArt:poses,fishArtClips:clips,bosses}=game;

test('the 51 unique journal keys, field notes and SQL master roster agree',()=>{
 const names=Array.from(waters.nasrSea);
 assert.equal(names.length,51);
 assert.equal(new Set(names).size,51);
 assert.equal(new Set(nasrSpecies.map(row=>row.note)).size,51);
 assert.equal(names[0],bosses.nasrSea);
 assert.equal(names[0],'심해의 폭군 자하크');
 const previous=new Set(Object.entries(waters).filter(([key])=>key!=='nasrSea').flatMap(([,list])=>list));
 for(const [i,{name,note,number,boss,power}] of nasrSpecies.entries()){
  assert.equal(names[i],name);
  assert.ok(!previous.has(name),name);
  assert.ok(note.trim()&&speciesData[name].note===note);
  assert.equal(number,String(i).padStart(3,'0'));
  assert.equal(boss,i===0);
  const [lo,hi,minKg,maxKg]=profiles[name];
  assert.ok(lo>0&&hi>lo&&minKg>0&&maxKg>minKg&&speciesData[name].max===maxKg,name);
  if(boss)assert.deepEqual([lo,hi,minKg,maxKg],[4800,8000,39813.12,184320]);
  else assert.ok(power>0&&power<nasrSpecies[0].power);
 }
 const sql=read('supabase/migrations/20261222133501_nasr_sea.sql');
 const list=sql.match(/roster constant text\[\] := array\[([\s\S]+?)\];/)[1];
 assert.deepEqual(Array.from(list.matchAll(/'([^']+)'/g),match=>match[1]),names);
});

test('all Nasr portraits resolve through the game registry with the measured jaw and a separate palette',()=>{
 const original=name=>art[name].split('?')[0];
 const previous=new Set([...waters.tradeHarbor,...waters.knightCanal].map(original));
 assert.equal(new Set(waters.nasrSea.map(original)).size,51);
 for(const {name,boss} of nasrSpecies){
  const src=original(name),key=art[name];
  assert.ok(!previous.has(src),name);
  assert.equal(fs.readFileSync(path.join(__dirname,'..',src)).toString('ascii',8,12),'WEBP');
  assert.ok(poses[key]?.length===4&&poses[key].every(Number.isFinite),name);
  if(boss){
   assert.equal(key,'rpg/nasr/zahhak.webp');
   assert.ok(!clips.has(key));
  }else{
   assert.equal(poses[key],poses[src]);
   assert.ok(!clips.has(src));
   assert.equal(typeof clips.get(key),'function');
  }
 }
});

test('colour grading preserves cutout alpha, ink and highlights without changing the source pose',()=>{
 for(const name of waters.nasrSea.slice(1)){
  const rgba=new Uint8ClampedArray([13,17,19,0,0,0,0,255,128,128,128,140,255,255,255,255]);
  const canvas={getContext:()=>({drawImage(){},getImageData:()=>({data:rgba}),putImageData(){}})};
  clips.get(art[name])(canvas,{naturalWidth:4,naturalHeight:1});
  assert.equal(canvas.width,4);
  assert.equal(canvas.height,1);
  assert.deepEqual([...rgba.slice(0,8)],[13,17,19,0,0,0,0,255]);
  assert.notDeepEqual([...rgba.slice(8,11)],[128,128,128]);
  assert.deepEqual([...rgba.slice(11)],[140,255,255,255,255]);
 }
});
