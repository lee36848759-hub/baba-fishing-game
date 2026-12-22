'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const modules=['fish','volcano/species','harbor/species','canal/species'].map(file=>read('rpg/'+file+'.js'));
const {canalSpecies,waters,profiles,descendantsSpecies,registerCanalFish,harborSpecies}=vm.runInNewContext(
 modules.join('\n')+';({canalSpecies,waters,profiles,descendantsSpecies,registerCanalFish,harborSpecies})');

test('the canal has a separate solo boss and 30 permanent journal entries with valid size profiles',()=>{
 const names=waters.knightCanal;
 assert.equal(names.length,31);
 assert.equal(new Set(names).size,names.length);
 assert.equal(names[0],'거대 바다뱀');
 assert.equal(new Set(canalSpecies.map(row=>row.note)).size,names.length);
 const previous=new Set(Object.entries(waters).filter(([key])=>key!=='knightCanal').flatMap(([,pool])=>pool));
 for(const [i,row] of canalSpecies.entries()){
  const {name,number,boss}=row;
  assert.equal(name,names[i]);
  assert.ok(!previous.has(name),name);
  assert.equal(boss,i===0);
  assert.equal(number,String(i).padStart(3,'0'));
  const [minCm,maxCm,minKg,maxKg]=profiles[name];
  assert.ok(minCm>0&&maxCm>minCm&&minKg>0&&maxKg>minKg,name);
  if(!boss)assert.ok(row.power<canalSpecies[0].power);
 }
});

test('the fishing scene and journal use 31 distinct portraits and the serpent has a right jaw anchor',()=>{
 const data={},art={},poses={};
 descendantsSpecies.forEach(([name],i)=>{
  data[name]={islandStyle:'style'+i};
  art[name]='rpg/island/fish/'+String(i+1).padStart(3,'0')+'.webp?v=island-art-1';
 });
 registerCanalFish(data,art,poses);
 assert.equal(new Set(waters.knightCanal.map(name=>art[name])).size,31);
 const harbor=new Set(harborSpecies.map(row=>row.portrait));
 for(const {name,portrait,note,boss} of canalSpecies){
  assert.equal(data[name].note,note);
  assert.equal(data[name].max,profiles[name][3]);
  if(boss){
   assert.equal(art[name],'rpg/canal/serpent.webp');
   const [x,y,angle,span]=poses[art[name]];
   assert.ok(x>.9&&x<1&&y>0&&y<1&&Math.abs(angle-270)<20&&span>0);
  }else{
   assert.ok(!harbor.has(portrait));
   const [base]=descendantsSpecies[portrait-1];
   assert.equal(data[name].islandStyle,data[base].islandStyle);
   assert.equal(art[name],art[base]);
  }
 }
});
