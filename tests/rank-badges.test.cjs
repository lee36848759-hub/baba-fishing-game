'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const page=readFileSync(join(__dirname,'..','index.html'),'utf8');
function section(start,end){
 const from=page.indexOf(start),to=page.indexOf(end,from);
 assert.ok(from>=0&&to>from,start);
 return page.slice(from,to);
}
const journalLocations=Array.from(section('<select id="location"','</select>').matchAll(/value="(\w+)"/g),m=>m[1]).filter(id=>id!=='homecoming');
const badges=Object.fromEntries(journalLocations.map(id=>[id,id]));
const member=runInNewContext(section('function escapeRank(', 'function kstMonth(')+
 section('const masterLabel=', 'let journalData=')+'rankedMember',{journalLocations,badges,locationNames:badges});
const cells=html=>Array.from(html.matchAll(/<span class="badgeRow"[^>]*>(.*?)<\/span>/g),m=>m[1]);

test('rank medals keep point slots regardless of gaps, title, name and award order',()=>{
 const a=member(1,{nickname:'가',badges:['lostSouls','master','deep','deep','unknown']});
 const b=member(10,{nickname:'<긴 이름>',badges:[...journalLocations].reverse()});
 assert.deepEqual(cells(b),journalLocations);
 assert.deepEqual(cells(a),journalLocations.map(id=>['lostSouls','deep'].includes(id)?id:''));
 assert.ok(a.indexOf('M 마스터')<a.indexOf('class="rankMedals"'));
 assert.match(b,/&lt;긴 이름&gt;/);
 assert.doesNotMatch(b,/M 마스터/);
 assert.doesNotMatch(member(2,{nickname:'나',badges:['unknown']}),/rankMedals/);
 assert.doesNotMatch(member(3,{nickname:'다'}),/rankMedals/);
 assert.deepEqual(cells(member(4,{badges:['rocks']})),['','rocks']);
});

test('local overall and species ranks use the record holder’s awards without changing history',()=>{
 const s={active:'a',crew:{a:['rocks'],b:['fishing']},history:{week:{
  a:{fish:{hero:'a',species:'우럭',score:8,weight_kg:3}},
  b:{fish:{hero:'b',species:'우럭',score:10,weight_kg:2}}
 }}};
 const before=JSON.stringify(s);
 const out=runInNewContext("let out;"+section("if(action==='leaderboard'){","// The verified trial")+'out',
  {s,medals:c=>c,action:'leaderboard',p:{month:'week',species:'우럭'}});
 assert.deepEqual(Array.from(out.top,x=>x.badges),[['fishing'],['rocks']]);
 assert.deepEqual(Array.from(out.speciesTop,x=>x.badges),[['rocks'],['fishing']]);
 assert.equal(out.myOverall.rank,2);
 assert.equal(JSON.stringify(s),before);
});
