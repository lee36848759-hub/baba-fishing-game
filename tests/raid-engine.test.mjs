import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, publicState } from '../supabase/functions/baba-raid/engine.mjs';

// Absolute ticks already exceed 32 bits in production. Starting at this
// multiple of 3 also fixes the recovery cadence in the test fixtures.
const T = 7_188_900_000;
function fixture(values = {}) {
  return {
    t:T, go:T, end:T+1200, next:T+40, wave:0, target:-1, rush:0, stun:0,
    phase:'fight', stage:1, fish:'방어', boss:'대왕돗돔', hp:1900, max:1900,
    party:[0,1,2].map(i=>({
      m:'private-'+i,n:'test-'+i,rev:8,attempt:2,seen:T,lv:70,vital:140,power:5,
      hp:140,act:'hold',ten:18,guard:0,damage:0,help:0,score:0,down:0,mark:-1,cycle:-1,items:[],
    })),
    ...values,
  };
}

test('matches the two-stage playthrough in black-road-raid.sql', () => {
  let g = fixture({t:T-16});
  for (const p of g.party) p.seen = g.t;
  let stage2 = null;
  for (let step=0; step<=600 && g.phase==='fight'; step++) {
    const tick = T + 2*step;
    for (let seat=0; seat<3; seat++) {
      const drag = g.party[seat].ten>56 || g.rush>tick;
      g = advance(g, tick, seat, drag?'drag':'reel', (tick-g.go)%60===46);
      if (g.stage===2 && !stage2) stage2=g;
    }
  }
  assert.equal(stage2.t, T+88);
  assert.equal(stage2.hp, 6400);
  assert.equal(stage2.go, stage2.t+16);
  assert.equal(stage2.end, T+1200);
  assert.equal(g.phase, 'win');
  assert.equal(g.t, T+359);
  assert.deepEqual(g.party.map(p=>p.score), [2803,2850,2845]);
  assert.equal(g.party.reduce((sum,p)=>sum+p.damage,0), 8300);
  for (const p of g.party) assert.equal(p.score, p.damage+p.guard+p.help);
  assert.deepEqual(advance(g, T+1201, 1, 'drag', true), g);
});

test('elapsed time is processed once and never affected by later input', () => {
  const g = fixture(), snapshot = structuredClone(g);
  let turn = advance(g, T, 0, 'reel');
  turn = advance(turn, T+4, 1, 'drag');
  assert.equal(turn.hp, 1880);
  assert.equal(turn.party[0].ten, 26);
  assert.equal(turn.party[1].ten, 10);
  assert.deepEqual(advance(turn,T+3,0,'drag',true),turn);
  assert.deepEqual(advance(turn,T+4,1,'drag'),turn);
  assert.deepEqual(g, snapshot);
  assert.deepEqual(advance(g,T,3,'reel',true),g);
  assert.equal(advance(g,T,0,'invalid').party[0].act,'hold');
  assert.throws(()=>advance(g, T+.5), /RAID_TICK/);
});

test('controller heartbeat expires at 2s, and recovery has bounded work and no deadline extension', () => {
  const g = advance(fixture(), T, 0, 'reel');
  const stale = advance(g, T+10);
  assert.equal(stale.hp, 1900-8*5);
  assert.equal(stale.party[0].seen, T);
  const heartbeat = advance(advance(g, T+7, 0, 'reel'), T+10);
  assert.equal(heartbeat.hp, 1900-10*5);
  const recovered = advance({...g,next:T+800}, T+700);
  assert.equal(recovered.hp, 1900);
  assert.equal(recovered.end, T+1200);
  const lost = advance(recovered,T+1201,0,'reel',true);
  assert.equal(lost.phase,'loss');
  assert.equal(lost.reason,'time');
  assert.equal(lost.t, T+1200);
  assert.equal(lost.hp,1900);
});

test('normal and MAX hook boundaries, duplicate suppression and synchronized MAX bonus', () => {
  const g = fixture({next:T+100});
  const early = advance({...g,t:T-3},T-1,1,'reel',true);
  assert.equal(early.party[1].cycle,-1);
  const normal = advance(g,T+43,0,'hold',true);
  assert.equal(normal.hp,1871);
  assert.equal(advance(normal,T+59,0,'hold',true).hp,1871);
  assert.equal(advance(normal,T+60,0,'hold',true).hp,1842);
  let all = advance(g,T+44,0,'hold',true);
  assert.equal(all.hp,1808);
  all = advance(all,T+49,1,'hold',true);
  const late = advance(all,T+57,2,'hold',true);
  assert.equal(late.stun,0);
  all = advance(all,T+56,2,'reel',true);
  assert.equal(all.stun,T+96);
  assert.equal(all.next,T+112);
  assert.equal(all.rush,T+56);
  assert.equal(all.hp,1900-3*192);
  assert.ok(all.party.every(p=>p.score===192 && p.mark===-1));
  const next = advance(all,T+57);
  assert.equal(next.hp,all.hp-7);
  assert.equal(next.party[2].ten,all.party[2].ten);
  let remainder = fixture({stage:2,hp:281,next:T+100});
  for (let i=0;i<3;i++) remainder=advance(remainder,T+44,i,'hold',true);
  assert.equal(remainder.hp,2);
});

test('rush thresholds, targeting, defense and support follow the original quarter-second rules', () => {
  for (const [hp,target,duration,rest] of [[701,-1,14,46],[700,0,14,36],[400,0,17,23],[100,-1,24,16]]) {
    const g = fixture({hp,max:1000,next:T+1});
    const turn = advance(g,T+1);
    assert.equal(turn.target,target);
    assert.equal(turn.rush,T+1+duration);
    assert.equal(turn.next,turn.rush+rest);
  }
  const g = fixture({hp:700,max:1000,next:T+1});
  g.party[0].act='drag';
  g.party[1].act=g.party[2].act='reel';
  const turn = advance(g,T+1);
  assert.equal(turn.rush,T+14);
  assert.equal(turn.party[0].guard,3);
  assert.equal(turn.party[0].ten,12);
  assert.equal(turn.party[1].help,2);
  assert.equal(turn.party[2].score,7);
  g.party[0].down=1;
  assert.equal(advance(g,T+1).target,-1);
  assert.equal(advance({...g,wave:1,hp:300},T+1).target,-1);
});

test('downed players cannot deal damage or revive, and all lines snapping ends combat', () => {
  const g = fixture({rush:T+10});
  Object.assign(g.party[0],{ten:99,act:'reel'});
  g.party[1].hp=2;
  const down = advance(g,T+1,0,'reel',true);
  assert.equal(down.party[0].cause,'line');
  assert.equal(down.party[1].cause,'hp');
  assert.equal(down.party[0].score,0);
  assert.equal(down.party[0].act,'hold');
  const boss = advance({...down,hp:1},T+1,2,'drag',true);
  assert.equal(boss.stage,2);
  assert.deepEqual(boss.party.map(p=>p.hp),[0,0,140]);
  assert.deepEqual(boss.party.map(p=>p.down),[1,1,0]);
  assert.equal(boss.party[2].cycle,-1);
  assert.equal(boss.party[2].ten,15);
  g.party[2].ten=99;
  const loss=advance(g,T+1);
  assert.equal(loss.phase,'loss');
  assert.equal(loss.reason,'lines');
  assert.ok(loss.party.every(p=>p.down===1));
});

test('last tick allows earned boss damage but cannot start a new stage or hook', () => {
  const g=fixture({end:T+1,hp:1});
  assert.equal(advance(g,T+1,0,'reel',true).hp,1);
  g.party[0].act='reel';
  assert.equal(advance(g,T+1).reason,'time');
  assert.equal(advance({...g,stage:2},T+1).phase,'win');
});

test('battle frames omit private fields and cannot change earned items', () => {
  const g=fixture({loot:{secret:1},code:'private-code',owner:'private-worker'});
  g.party[0].items=['prize-A'];
  g.party[1].items=['prize-B'];
  g.party[1].internal='private-control';
  const view=publicState(g,1,'room');
  assert.equal(view.id,'room');
  assert.equal(view.me,1);
  assert.equal(view.now,T);
  assert.deepEqual(view.party[1].items,['prize-B']);
  assert.doesNotMatch(JSON.stringify(view),/private|prize-A|secret|"rev"|"attempt"/);
  view.party[1].items.pop();
  assert.deepEqual(g.party[1].items,['prize-B']);
  assert.throws(()=>publicState({...g,phase:'wait'},1,'room'),/RAID_PHASE/);
  assert.throws(()=>publicState(g,3,'room'),/RAID_SEAT/);
});

test('electric protection is per angler and stage, persists across recovery and never revives depleted HP',()=>{
  let g=fixture({rush:T+12});
  Object.assign(g.party[0],{reel:'electricReel',ten:90,act:'reel'});
  Object.assign(g.party[1],{reel:'lab_electricReel',ten:96,act:'reel'});
  Object.assign(g.party[2],{reel:'reelS0',ten:90,act:'reel'});
  g=advance(g,T+1);
  assert.deepEqual(g.party.map(p=>[p.ten,p.down]),[[100,0],[0,0],[100,1]]);
  const next=advance(g,T+2);
  assert.equal(next.party[0].ten,0);
  assert.equal(publicState(next,0,'x').party[0].electricResetAt,T+2);
  const saved=JSON.parse(JSON.stringify(next));
  saved.party[0].ten=96;
  assert.equal(advance(saved,T+3).party[0].cause,'line');
  const boss=advance({...next,hp:1,rush:0},T+3);
  assert.equal(boss.stage,2);
  for (const p of boss.party.slice(0,2)) Object.assign(p,{ten:99,act:'reel',seen:boss.go});
  boss.party[1].hp=1;
  const turn=advance(boss,boss.go);
  assert.equal(turn.party[0].ten,0);
  assert.equal(turn.party[0].down,0);
  assert.equal(turn.party[1].cause,'hp');
});
