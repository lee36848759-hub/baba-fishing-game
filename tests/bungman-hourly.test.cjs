const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'rpg/model.js'), 'utf8');
const HOUR = 3600000;
const MINUTE = 60000;
const monthStart = Date.parse('2026-12-01T00:00:00+09:00');
const picker = fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').split('id="location"')[1].split('</select>')[0];
const locations = Array.from(picker.matchAll(/<option[^>]*value="([^"]+)"/g), m=>m[1]);

function modelForBrowser(timezoneHours = 9, clock = monthStart) {
  // Change only the browser's local clock getters. Absolute UTC time stays equal.
  class BrowserDate extends Date {
    static now() { return clock; }
    getHours() { return new Date(this.getTime() + timezoneHours * HOUR).getUTCHours(); }
    getTimezoneOffset() { return -timezoneHours * 60; }
  }
  const context = vm.createContext({ Date: BrowserDate });
  vm.runInContext(source + '\n;globalThis.locationAt = RPG.bungmanLocation;', context);
  return context.locationAt;
}

const locationAt = modelForBrowser();
const drawHours = [9, 13, 17, 21];
const days = Array.from({length:365}, (_, day) => monthStart + day * 24 * HOUR);
const draws = days.flatMap(day => drawHours.map(hour => day + hour * HOUR));

test('all hours outside scheduled hours KST stay closed, including month and year boundaries', () => {
  for (const day of days) for (let hour = 0; hour < 24; hour++) {
    if (drawHours.includes(hour)) continue;
    for (const offset of [0, 5 * MINUTE, 10 * MINUTE - 1, 30 * MINUTE, HOUR - 1]) {
      assert.equal(locationAt(day + hour * HOUR + offset), null, 'closed hour ' + hour);
    }
  }
});

test('each draw lasts the first ten minutes, with no half-hour reroll', () => {
  for (const now of draws) {
    const expected = locationAt(now);
    assert.ok(expected === null || locations.includes(expected));
    for (const offset of [1, MINUTE, 5 * MINUTE, 10 * MINUTE - 1]) {
      assert.equal(locationAt(now + offset), expected, 'one shared result for the whole window');
    }
    for (const offset of [-1, 10 * MINUTE, 10 * MINUTE + 1, 30 * MINUTE, HOUR - 1]) {
      assert.equal(locationAt(now + offset), null, 'closed at offset ' + offset);
    }
  }
});

test('members in all timezones see the same draw regardless of query order', () => {
  const otherMember = modelForBrowser(-5);
  const reverseResults = new Map([...draws].reverse().map(now => [now, otherMember(now)]));
  for (const now of draws) assert.equal(locationAt(now), reverseResults.get(now));
  for (const hour of drawHours) {
    const sample = days.map(day => day + hour * HOUR).find(now => locationAt(now));
    assert.ok(sample !== undefined);
    for (const timezoneHours of [-8, 0, 9, 14]) {
      const browserNow = modelForBrowser(timezoneHours, sample + 5 * MINUTE);
      assert.equal(browserNow(), locationAt(sample), 'local UTC offset ' + timezoneHours);
    }
  }
});

test('all four windows roll separately, each active about half the time', () => {
  for (const hour of drawHours) {
    const hits = days.filter(day => locationAt(day + hour * HOUR)).length;
    assert.ok(hits / days.length >= .40 && hits / days.length <= .60, hour + ' KST: ' + hits);
  }
  const outcomes = days.map(day => drawHours.map(hour => Number(!!locationAt(day + hour * HOUR))).join(''));
  assert.deepEqual([...new Set(outcomes)].sort(), Array.from({length:16},(_,i)=>i.toString(2).padStart(4,'0')));
});

test('every playable point is eligible, including future additions to the level registry', () => {
  assert.ok(locations.includes('tradeHarbor'));
  assert.ok(locations.includes('knightCanal'));
  assert.ok(locations.includes('nasrSea'));
  assert.deepEqual([...new Set(draws.map(now => locationAt(now)).filter(Boolean))].sort(), [...locations].sort());
  const future=source.replace('const pointLevels={','const pointLevels={futureIsland:190,');
  const pick=vm.runInNewContext(future+'\nRPG.bungmanLocation');
  assert.ok(draws.some(now=>pick(now)==='futureIsland'));
});

test('client draw and server ticket agree for every point, including every stage and sale price',()=>{
  const edge=fs.readFileSync(path.join(__dirname,'..','supabase/functions/baba-game-rpg/index.ts'),'utf8');
  let now=monthStart;
  class Clock extends Date {static now(){return now}}
  const {RPG,waters,profiles}=vm.runInNewContext(edge.slice(0,edge.indexOf('import { createClient }'))+
    edge.slice(edge.indexOf('const profiles ='),edge.indexOf('const resetTime='))+'\n;({RPG,waters,profiles})',{Date:Clock});
  const schedule=new Map();
  for(let i=0;i<365*24;i++){
    const start=monthStart+i*HOUR,spot=locationAt(start);
    assert.equal(RPG.bungmanLocation(start),spot);
    if(spot)schedule.set(spot,start);
  }
  function cast(loc,start){
    now=start;
    const s=RPG.fresh();
    RPG.command(s,'create','nami');
    Object.assign(RPG.current(s),{xp:RPG.xpForLevel(200),nasrQuest:'claimed',soulQuest:'claimed',wing:'strike'});
    s.blackRoadUnlocked=s.crystalGateUnlocked=true;
    // Cross the window boundary mid-roll to catch a second event lookup.
    return RPG.roll(s,loc,waters,profiles,()=>{now=start+MINUTE;return .375});
  }
  for(const loc of locations){
    assert.ok(schedule.has(loc),loc);
    const time=schedule.get(loc)+10*MINUTE;
    let event=cast(loc,time-1),ordinary=cast(loc,time);
    assert.equal(event.loc,loc);
    if(loc==='nasrSea'){
      assert.ok(event.champion&&!event.mega&&!event.ultra);
      assert.ok(waters.nasrSea.includes(event.name));
    }
    if(loc==='knightCanal'){
      assert.ok(event.mega||event.ultra);
      assert.ok(waters.knightCanal.includes(event.name));
    }
    for(;ordinary;ordinary=ordinary.nextFight,event=event.nextFight){
      assert.equal(event.bungman,true,loc);
      assert.equal(ordinary.bungman,false,loc);
      if(ordinary.dark){
        assert.equal(event.dark.bungman,true);
        continue;
      }
      for(const key of ['first','secondFish']){
        const item=key==='first'?event:event[key],base=key==='first'?ordinary:ordinary[key];
        if(!base)continue;
        assert.equal(item.name,base.name,loc);
        assert.equal(item.price,base.price*2,loc);
        assert.equal(item.coinBonus,base.coinBonus,loc);
        assert.equal(RPG.catchXp(item),RPG.catchXp(base),loc);
      }
    }
    assert.equal(event,undefined);
  }
  assert.equal(cast('fishing',schedule.get('tradeHarbor')).bungman,false);
});
