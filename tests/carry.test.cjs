const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const base=fs.existsSync(path.join(root,'game/rpg/model.js'))?'game/rpg':'rpg';
const {RPG,DarkTrial,OceanTrial,ContestEngine}=vm.runInNewContext(['model','fish','dark/species','dark/engine','ocean/species','ocean/trial','raid/contest-engine'].map(n=>fs.readFileSync(path.join(root,base,n+'.js'),'utf8')).join('\n')+'\n;({RPG,DarkTrial,OceanTrial,ContestEngine})');
for(const [name,T] of [['darkSea',DarkTrial],['oceanLight',OceanTrial]]){
 function ticket(){
  const s=RPG.fresh();RPG.command(s,'create','nami');const c=RPG.current(s);
  Object.assign(c,{xp:RPG.xpForLevel(140),stats:[52,58,0,29],rod:'rodS15High',reel:'reelS15High',pants:'snowPants'});
  return T.entry(c,()=>.12).dark
 }
 for(const hp of [0,30,10000])test(name+' carries health and active healing clocks, '+hp,()=>{
  const cfg=ticket();assert.equal(cfg.rules,T===DarkTrial?23:22);
  const g=T.create(cfg);g.health=hp;g.wait=1;g.kit.elapsed=T.rate*10-1;T.step(g,0);
  const before=Math.min(hp,g.maxHealth);
  assert.equal(g.health,before);assert.equal(g.kit.elapsed,T.rate*10-1);
  T.step(g,0);assert.ok(g.health<=g.maxHealth);assert.equal(g.kit.next10,20);
  if(hp<100)assert.ok(g.health>hp);
  const fresh=T.create(cfg);assert.equal(fresh.health,fresh.maxHealth);
  const old=T.create({...cfg,rules:21});old.health=hp;old.wait=1;T.step(old,0);assert.equal(old.health,old.maxHealth);
 });
 test(name+' live controls, checkpoint resume, fatigue, settlement replay',()=>{
  const cfg=ticket(),g=T.create(cfg),trace=[];let transitions=0;
  while(g.t<T.ticks){
   let bits=T.stage(g)==='rush'?2:1;
   if(!g.wait&&g.charge>=cfg.cooldown)bits|=4;
   if(bits!==g.mode)trace.push([g.t,bits]);
   const hp=g.health,w=g.wave;T.step(g,bits);
   if(g.wave!==w){assert.equal(g.health,hp);transitions++}
   if(g.t===T.ticks/2)assert.deepEqual(T.replay(cfg,trace,g.t),g);
  }
  assert.ok(transitions>1);assert.ok(g.caught.length>=T.target);
  assert.deepEqual(T.replay(cfg,trace),g);
 });
}
for(const m of ['bingo','count'])test('cup '+m+' remains on its own rules',()=>{
 const cfg=ContestEngine.make(m,42,0);assert.equal(cfg.rules,21);
 const g=ContestEngine.create(cfg);g.health=0;g.wait=1;ContestEngine.step(g,0);assert.equal(g.health,g.maxHealth);
});
