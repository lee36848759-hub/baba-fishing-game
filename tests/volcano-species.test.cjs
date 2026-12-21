'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'../rpg',file+'.js'),'utf8');
const existing=['model','fish','fish-labels','dark/species','dark/engine','poseidon/species','poseidon/chain',
 'ghost/species','crystal/species','castle/species','glacier/species','kuwa/species','ocean/species',
 'witch/species','scientist/species'];
const context=vm.createContext({});
const {waters,profiles,fishDisplayName}=vm.runInContext(existing.map(read).join('\n')+
 '\n;({waters,profiles,fishDisplayName})',context);
const previous=new Set([...Object.keys(profiles),...Object.values(waters).flat().map(fishDisplayName)]);
const roster=vm.runInContext(read('volcano/species')+'\n;volcanoSpecies',context);

test('the volcano portrait numbers, catch keys and journal labels stay in sync without replacing older species',()=>{
 const expected=[
  '화산왕 이그니온',
  ...'불여울흉상어 모루귀상어 홍옥뱀상어 불채찍환도상어 흑요톱상어 불별고래상어 열풍청상아리 잿불백상아리 석류표범상어 화구마귀상어'.split(' '),
  ...'불낫황다랑어 화염돛새치 적검황새치 불방패갈전갱이 불화살꼬치삼치 노을만새기 홍련녹새치 화산개이빨다랑어 불띠가다랑어 홍관수탉고기'.split(' '),
  ...'불꽃쏠배감펭 불왕관대왕바리 화로참돔 노을줄퉁돔 동백나비고기 숯불쥐치 산호불비늘돔 석류혹놀래기 불밤송이가시복 불부채제비활치'.split(' '),
  ...'심홍대왕곰치 홍비단리본장어 불침동갈치 적동갈치 불뿔용곰치 벼락불전기가오리 홍익매가오리 화산쥐가오리 노을부채가오리 용골가래상어'.split(' '),
  ...'분화구대왕오징어 홍귀덤보문어 노을갑오징어 불나선앵무조개 홍련고리문어 비단불흰꼴뚜기 화산닭새우 불망치갯가재 흑요투구게 홍갑왕게'.split(' '),
  ...'불씨초롱아귀 용암독사고기 불점샛비늘치 홍우산긴팔오징어 홍련주름상어 불도끼고기 적갑성대 불송곳은상어 용암띠산갈치'.split(' '),
  '태고의 홍옥실러캔스'
 ];
 assert.equal(roster.length,61);
 assert.deepEqual([...waters.volcanoIsland],expected);
 assert.equal(new Set(waters.volcanoIsland).size,61);
 for(const [i,row] of roster.entries()){
  assert.equal(row.name,expected[i]);
  assert.equal(row.number,String(i).padStart(3,'0'));
  assert.equal(row.portrait,i);
  assert.equal(row.boss,i===0);
  assert.equal(previous.has(row.name),false,row.name);
  assert.equal(fishDisplayName(row.name),row.name);
 }
});

test('each red island species has its own field note, a valid size range and a red palette',()=>{
 assert.equal(new Set(roster.map(row=>row.note)).size,61);
 assert.match(roster[0].note,/흑요석.*실러캔스.*용암.*불의 요정.*비늘을 두드리는.*구조 신호/);
 for(const row of roster){
  const [lo,hi,light,heavy]=profiles[row.name];
  assert.equal(lo,row.minCm);
  assert.equal(hi,row.maxCm);
  assert.ok(hi>lo&&lo>0&&heavy>light&&light>0&&row.power>0&&row.density>0,row.name);
  assert.ok(row.note&&row.family,row.name);
  assert.match(row.color,/^#[a-f0-9]{6}$/i);
  const [red,green,blue]=row.color.slice(1).match(/../g).map(hex=>parseInt(hex,16));
  assert.ok(red>2*green&&red>2*blue,row.name);
 }
});

test('all 61 red fish register distinct WebP portraits and the hook lands on a visible mouth or beak',async()=>{
 const page=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const start=page.indexOf('if(waters.volcanoIsland&&'),end=page.indexOf('\n}',start);
 assert.ok(start>0&&end>start);
 const {poses,paths,details}=vm.runInNewContext([
  read('landing-fish'),page.slice(start,end+2),'({poses:landingFishArt,paths:catchArtSources,details:speciesData})'
 ].join('\n'),{waters,profiles,volcanoSpecies:roster,catchArtSources:{},speciesData:{}});
 const seen=new Set();
 let canvas;
 try{canvas=require('@napi-rs/canvas')}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error}
 for(const {name,number,boss} of roster){
  const file=paths[name];
  assert.equal(file,'rpg/volcano/fish/'+number+'.webp',name);
  assert.equal(details[name].number,number);
  const data=fs.readFileSync(path.join(__dirname,'..',file));
  assert.equal(data.toString('ascii',8,12),'WEBP',name);
  const hash=require('node:crypto').createHash('sha256').update(data).digest('hex');
  assert.ok(!seen.has(hash),'Duplicate portrait for '+name);
  seen.add(hash);
  const [x,y,degrees,span]=poses[file];
  assert.ok(x>.55&&x<1&&y>0&&y<1,name);
  assert.ok(degrees>=250&&degrees<=310&&span>.9&&span<1.3,name);
  if(boss)assert.ok(x>.96&&Math.abs(y-.43)<.025,name);
  if(!canvas)continue;
  const img=await canvas.loadImage(data);
  const c=canvas.createCanvas(img.width,img.height).getContext('2d');
  c.drawImage(img,0,0);
  const pixel=c.getImageData(Math.floor(x*img.width),Math.floor(y*img.height),1,1);
  assert.ok(pixel.data[3]>180,name+' mouth must touch the hook');
  assert.equal(c.getImageData(0,0,1,1).data[3],0,name+' needs a transparent background');
 }
});
