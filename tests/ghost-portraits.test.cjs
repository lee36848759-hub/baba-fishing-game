'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const checkPortraits=require('./portrait-webp.cjs');
const read=file=>readFileSync(join(__dirname,'../rpg/ghost',file),'utf8');
const {rows,portrait}=runInNewContext([read('species.js'),read('fish-art.js'),
 '({rows:ghostSpecies.flatMap(f=>[{name:f.name},{name:f.ghostName}]),portrait:ghostFishPortrait})'
].join('\n'),{profiles:{},waters:{}});
test('80 paired Ghost Island paintings have distinct transparent sprites and landing anchors',async()=>{
 assert.equal(rows.length,80);
 await checkPortraits(rows,portrait,'ghost',512,288);
 assert.equal(portrait.poses.length,rows.length);
 for(const [index,pose] of portrait.poses.entries()){
  const [mouthX,mouthY,angle,span]=pose;
  assert.ok(mouthX>.48&&mouthX<1&&mouthY>0&&mouthY<1,rows[index].name);
  assert.ok(Math.abs(angle-270)<45&&span>.35&&span<=1.1,rows[index].name);
 }
});
test('Ghost Island rewards use transparent icons and the animated pendant embeds its matching artwork',()=>{
 for(const id of ['captainHat','captainJacket','captainBoots','soulNecklace','gemPouch']){
  const bytes=readFileSync(join(__dirname,'../rpg/ghost',id+'.webp'));
  assert.equal(bytes.toString('ascii',8,16),'WEBPVP8X',id);
  assert.equal(bytes[20]&0x10,0x10,id+' needs alpha');
  assert.equal(bytes.readUIntLE(24,3)+1,512,id);
  assert.equal(bytes.readUIntLE(27,3)+1,512,id);
  if(id==='soulNecklace'){
   const svg=read('soulNecklace.svg');
   assert.ok(svg.includes('data:image/webp;base64,'+bytes.toString('base64')));
   assert.match(svg,/<animateTransform\b/);
  }
 }
});
