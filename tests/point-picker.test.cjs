const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const picker=vm.runInNewContext(read('rpg/points/picker.js')+';PointPicker',{
 document:{getElementById:()=>null}
});
const select=read('index.html').match(/<select id="location".*?<\/select>/s)[0];
const points=[...select.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]
 .map(([,value,label],i)=>picker.describe({value,textContent:String(i+1).padStart(2,'0')+'. '+label}));

test('point chapters match game levels, including Ghost Island at the end of chapter 1',()=>{
 const model=read('rpg/model.js');
 const levels=vm.runInNewContext(model.slice(model.indexOf('const healthPointLevels='),model.indexOf('const cursedPoint='))+';pointLevels');
 for(const point of points){
  assert.equal(point.level,levels[point.key],point.key);
  assert.equal(point.chapter,levels[point.key]<=100?1:2,point.key);
 }
 const island=points.find(p=>p.key==='ghostIsland');
 assert.equal(island.level,100);
 assert.equal(island.chapter,1);
});
test('the level of the destination determines the chapter regardless of order or star count',()=>{
 for(const [level,chapter] of [[101,2],[100,1],[200,2],[99,1]]){
  const point=picker.describe({value:'next',textContent:'01. 다음 항구 · Lv.'+level});
  assert.equal(point.title,'01. 다음 항구');
  assert.equal(point.chapter,chapter);
 }
});
test('the picker preserves numbers, ratings, recommendations and extra entry conditions',()=>{
 const byKey=key=>points.find(p=>p.key===key);
 assert.equal(byKey('fishing').title,'01. 낚시터');
 assert.equal(byKey('fishing').recommended,true);
 assert.equal(byKey('dreamIsland').detail,'심해');
 assert.equal(byKey('blackRoad').recommended,false);
 assert.equal(byKey('blackRoad').detail,'몽환섬지기 포획');
 assert.equal(byKey('blackRoad').stars,'★★★★★★★');
});
