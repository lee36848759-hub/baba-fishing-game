const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../rpg/kuwa/flight.js'),'utf8');
const game=vm.runInNewContext(source+'\nKuwaFlight');
const seed='fresh-trip';
const target=(t,state,fruit=true,s=seed)=>game.frame(s,t,state).find(b=>b.fruit===fruit&&b.x>.11&&b.x<.89);
const shot=(b,t)=>({t,x:b.x,y:b.y});
function win(s){
 const shots=[];
 for(let t=500;t<30000;t+=500){
  const state=game.evaluate(s,shots);
  const b=target(t,state,true,s);
  if(b)shots.push(shot(b,t));
  if(shots.length===5)break;
 }
 return shots;
}
test('seven staggered slots keep at least five visible and spawn exactly two fruits per five arrivals',()=>{
 const seen=new Map();
 for(let t=0;t<30000;t+=35){
  const birds=game.frame(seed,t,0);
  const visible=birds.filter(b=>b.x>=0&&b.x<=1);
  assert.ok(visible.length>=5&&visible.length<=7);
  for(const b of birds){
   assert.ok(b.y>.14&&b.y<.56);
   seen.set(b.id,b.fruit);
  }
 }
 for(let n=0;n<45;n+=5)assert.equal([0,1,2,3,4].filter(i=>seen.get(n+i)).length,2);
 assert.notDeepEqual(game.frame(seed,400,0),game.frame('different',400,0));
});
test('real positions win before the deadline and acceleration starts continuously on hit three',()=>{
 for(let i=0;i<64;i++){
  const s='seed-'+i,shots=win(s),state=game.evaluate(s,shots);
  assert.equal(state.hits,5);assert.equal(state.success,true);assert.equal(state.failed,false);
  assert.equal(state.fastAt,shots[2].t);
  const t=state.fastAt;
  const before=game.frame(s,t,game.evaluate(s,shots.slice(0,2)));
  const after=game.frame(s,t,state);
  assert.equal(after[0].x,before[0].x);
  assert.notEqual(game.frame(s,t+250,state)[0].x,game.frame(s,t+250,0)[0].x);
  assert.throws(()=>game.evaluate(s,[...shots,{t:29000,x:.2,y:.5}]));
 }
});
test('empty bird immediately loses, consumed fruit cannot be counted twice, and misses spend ammunition',()=>{
 const empty=shot(target(500,0,false),500);
 const fail=game.evaluate(seed,[empty]);
 assert.equal(fail.reason,'flock');assert.equal(fail.success,false);assert.equal(fail.failed,true);
 assert.throws(()=>game.evaluate(seed,[empty,{...empty,t:1200}]));
 const first=win(seed)[0],once=game.evaluate(seed,[first]);
 const same=game.frame(seed,first.t+300,once).find(b=>b.id===once.lastBird);
 assert.equal(same.fruit,false);
 assert.equal(game.evaluate(seed,[first,shot(same,first.t+300)]).reason,'flock');
 const misses=Array.from({length:8},(_,i)=>({t:i*300,x:.5,y:.9}));
 assert.equal(game.evaluate(seed,misses.slice(0,7)).failed,false);
 assert.equal(game.evaluate(seed,misses).reason,'empty');
 assert.throws(()=>game.evaluate(seed,[...misses,{t:3000,x:0,y:0}]));
});
test('invalid or rapid input is rejected before rewarding',()=>{
 const miss={t:500,x:.5,y:.9};
 for(const bad of [null,{},[{...miss,t:-1}],[{...miss,t:30000}],[{...miss,t:1.4}],[{...miss,x:1.2}],
  [{...miss,y:-.01}],[{...miss,x:'0'}],[{...miss,y:NaN}],[miss,{...miss,t:799}],[miss,miss],[null]]){
   assert.throws(()=>game.evaluate(seed,bad));
  }
 assert.equal(game.evaluate(seed,[{...miss,t:29999}]).lastTime,29999);
});
