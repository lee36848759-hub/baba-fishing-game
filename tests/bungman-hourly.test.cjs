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
const daytimeHours = Array.from({ length: 31 }, (_, day) =>
  Array.from({ length: 16 }, (_, i) => monthStart + day * 24 * HOUR + (8 + i) * HOUR)).flat();

test('Korean midnight through 07:59 is closed, including month and year boundaries', () => {
  for (const date of ['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01']) {
    const midnight = Date.parse(date + 'T00:00:00+09:00');
    assert.equal(locationAt(midnight - 1), null, `${date}: previous day 23:59:59.999`);
    for (let hour = 0; hour < 8; hour++) for (const offset of [0, 5 * MINUTE, 10 * MINUTE - 1]) {
      assert.equal(locationAt(midnight + hour * HOUR + offset), null,
        `${date}: closed hour ${hour}, offset ${offset}`);
    }
    assert.equal(locationAt(midnight + 8 * HOUR - 1), null, `${date}: 07:59:59.999`);
  }
});

test('08:00 opens the hourly draw and its result lasts exactly the first ten minutes', () => {
  const eightOClock = Array.from({ length: 31 }, (_, day) => monthStart + day * 24 * HOUR + 8 * HOUR);
  const activeEight = eightOClock.find(now => locationAt(now) !== null);
  assert.ok(activeEight !== undefined, '08:00 is eligible rather than permanently excluded');
  assert.equal(locationAt(activeEight - 1), null, 'the final millisecond before opening is closed');
  for (const now of daytimeHours) {
    const expected = locationAt(now);
    assert.ok(expected === null || locations.includes(expected));
    for (const offset of [1, MINUTE, 5 * MINUTE, 10 * MINUTE - 1]) {
      assert.equal(locationAt(now + offset), expected, `${now}: the hour keeps one shared result`);
    }
    assert.equal(locationAt(now + 10 * MINUTE), null, `${now}: expires at minute ten`);
  }
});

test('there is no extra half-hour draw or lingering event after the ten-minute window', () => {
  for (const now of daytimeHours) for (const offset of [10 * MINUTE + 1, 30 * MINUTE, HOUR - 1]) {
    assert.equal(locationAt(now + offset), null, `${now}: offset ${offset}`);
  }
});

test('each new hour can change the result without depending on query order or user timezone', () => {
  const otherMember = modelForBrowser(-5);
  const reverseResults = new Map([...daytimeHours].reverse().map(now => [now, otherMember(now)]));
  let changes = 0;
  for (let day = 0; day < 31; day++) for (let hour = 8; hour < 24; hour++) {
    const now = monthStart + day * 24 * HOUR + hour * HOUR;
    assert.equal(locationAt(now), reverseResults.get(now), 'members share one result for an absolute hour');
    if (hour > 8 && locationAt(now) !== locationAt(now - HOUR)) changes++;
  }
  assert.ok(changes > 31, 'the daytime result is recomputed by hour, rather than frozen for a day');
  const sample = daytimeHours.find(now => locationAt(now) !== null);
  assert.ok(sample !== undefined);
  for (const timezoneHours of [-8, 0, 9, 14]) {
    const browserNow = modelForBrowser(timezoneHours, sample + 5 * MINUTE);
    assert.equal(browserNow(), locationAt(sample), `local UTC offset ${timezoneHours}`);
  }
});

test('a fixed month has roughly half of daytime draws active and every playable point is eligible', () => {
  const active = daytimeHours.map(now => locationAt(now)).filter(location => location !== null);
  const share = active.length / daytimeHours.length;
  // A broad fixed-sample check catches a stale 10% rule without demanding exactly 50%.
  assert.ok(share >= 0.40 && share <= 0.60, `${active.length}/${daytimeHours.length} active hours`);
  assert.ok(locations.includes('tradeHarbor'));
  assert.ok(locations.includes('knightCanal'));
  const year=Array.from({length:365*24},(_,i)=>locationAt(monthStart+i*HOUR));
  assert.deepEqual([...new Set(year.filter(Boolean))].sort(), [...locations].sort());
});

test('a future point participates as soon as it has an entry level',()=>{
  const future=source.replace('const pointLevels={','const pointLevels={futureIsland:190,');
  const pick=vm.runInNewContext(future+'\nRPG.bungmanLocation');
  assert.ok(daytimeHours.some(now=>pick(now)==='futureIsland'));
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
    RPG.current(s).xp=RPG.xpForLevel(200);
    s.blackRoadUnlocked=s.crystalGateUnlocked=true;
    // Cross the window boundary mid-roll to catch a second event lookup.
    return RPG.roll(s,loc,waters,profiles,()=>{now=start+MINUTE;return .375});
  }
  for(const loc of locations){
    assert.ok(schedule.has(loc),loc);
    const time=schedule.get(loc)+10*MINUTE;
    let event=cast(loc,time-1),ordinary=cast(loc,time);
    assert.equal(event.loc,loc);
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
