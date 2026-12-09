const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const model = fs.readFileSync(path.join(root, 'rpg/model.js'), 'utf8');
const start = html.indexOf('function localOp(action,p){');
const end = html.indexOf('async function request(action,p,remote){', start);
assert.ok(start >= 0 && end > start, 'test the active inline local operation');
const localOperation = html.slice(start, end);
const plain = value => JSON.parse(JSON.stringify(value));

function harness({ at = '2026-12-10T05:59:59.999+09:00', day = '2026-12-10', period = `${day}-0`, timezoneHours = 9, state: override = {} } = {}) {
  let clock = Date.parse(at);
  const NativeDate = Date;
  // The clock is absolute. Local browser getters deliberately vary, while UTC
  // getters and ISO formatting retain normal Date behavior.
  class BrowserDate extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return clock; }
    getTimezoneOffset() { return -timezoneHours * 60; }
    getHours() { return new NativeDate(this.getTime() + timezoneHours * 3600000).getUTCHours(); }
    getDate() { return new NativeDate(this.getTime() + timezoneHours * 3600000).getUTCDate(); }
    getMonth() { return new NativeDate(this.getTime() + timezoneHours * 3600000).getUTCMonth(); }
    getFullYear() { return new NativeDate(this.getTime() + timezoneHours * 3600000).getUTCFullYear(); }
  }
  const storage = new Map();
  const context = vm.createContext({
    Date: BrowserDate,
    store: 'test-baba-state',
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  vm.runInContext(model + '\n' + localOperation + '\n;globalThis.subject = { RPG, localOp };', context);
  const { RPG, localOp } = context.subject;
  const state = RPG.fresh();
  RPG.command(state, 'create', 'luffy');
  Object.assign(state, {
    day, quotaPeriod: period, used: 20, staminaDay: day, stamina: 7,
    ticketDay: day, ticketCount: 0, periodTicketOffset: 0,
    diceDay: day, diceCount: 6, lotteryDay: day, lotteryCount: 8,
  }, override);
  const hero = RPG.current(state);
  Object.assign(hero, {
    coins: 2000,
    bag: { diamondGem: 8, rubyGem: 4, secretScroll: 1 },
    bread: { plain: 9, power: 2, luck: 3 },
    buffs: { power: 3, luck: 2 },
    selectedBread: 'plain',
    breadEffects: { knightScone: 2 },
    meal: { id: 'sashimi', left: 11 },
    mealQueue: [{ id: 'herring', qty: 2, left: 20 }],
    fish: [{ name: '우럭', kg: 1.5, cm: 32, price: 105 }],
  });
  state.trips = { previous: { hero: 'luffy', loc: 'kingdom', name: '산호광어', kingdomDrops: ['rubyGem', 'rubyGem'] } };
  RPG.poolInventory(state);
  storage.set('test-baba-state', JSON.stringify(state));
  return {
    at(value) { clock = Date.parse(value); assert.ok(Number.isFinite(clock)); },
    run(action = 'status', parameters = {}) { return plain(localOp(action, parameters)); },
    read() { return JSON.parse(storage.get('test-baba-state')); },
    update(change) {
      const current = this.read(); change(current);
      storage.set('test-baba-state', JSON.stringify(current));
    },
    browserHour() { return new BrowserDate().getHours(); },
  };
}

test('06:00 KST restores twenty trips exactly at the new boundary', () => {
  const h = harness();
  const before = h.run();
  assert.equal(before.remaining, 0);
  assert.equal(before.rpg.used, 20);
  assert.equal(before.rpg.quotaPeriod, '2026-12-10-0');
  h.at('2026-12-10T06:00:00.000+09:00');
  const after = h.run();
  assert.equal(after.remaining, 20);
  assert.equal(after.dailyLimit, 20);
  assert.equal(after.limit, 20);
  assert.equal(after.rpg.used, 0);
  assert.equal(after.rpg.quotaPeriod, '2026-12-10-6');
});

test('repeated status reads in the 06 to 12 window preserve trips already used', () => {
  const h = harness({ at: '2026-12-10T06:00:00+09:00' });
  h.run();
  h.update(s => { s.used = 3; });
  for (const at of ['2026-12-10T06:00:00.001+09:00', '2026-12-10T09:30:00+09:00', '2026-12-10T11:59:59.999+09:00']) {
    h.at(at);
    const result = h.run();
    assert.equal(result.remaining, 17, at);
    assert.equal(result.rpg.used, 3, at);
    assert.equal(result.rpg.quotaPeriod, '2026-12-10-6', at);
  }
});

test('12, 18 and 00 boundaries retain their behavior through month and year rollover', () => {
  const cases = [
    ['2026-12-10', '6', '2026-12-10T11:59:59.999+09:00', '2026-12-10T12:00:00+09:00', '2026-12-10-12'],
    ['2026-12-10', '12', '2026-12-10T17:59:59.999+09:00', '2026-12-10T18:00:00+09:00', '2026-12-10-18'],
    ['2026-12-10', '18', '2026-12-10T23:59:59.999+09:00', '2026-12-11T00:00:00+09:00', '2026-12-11-0'],
    ['2026-11-30', '18', '2026-11-30T23:59:59.999+09:00', '2026-12-01T00:00:00+09:00', '2026-12-01-0'],
    ['2026-12-31', '18', '2026-12-31T23:59:59.999+09:00', '2027-01-01T00:00:00+09:00', '2027-01-01-0'],
  ];
  for (const [day, period, before, after, expected] of cases) {
    const h = harness({ day, period: `${day}-${period}`, at: before });
    assert.equal(h.run().remaining, 0, before);
    h.at(after);
    const result = h.run();
    assert.equal(result.remaining, 20, after);
    assert.equal(result.rpg.quotaPeriod, expected, after);
    assert.equal(result.day, expected.slice(0, 10), after);
  }
});

test('a late return grants one current window and a legacy state crosses the new 06 boundary once', () => {
  const late = harness({ at: '2026-12-10T18:20:00+09:00' });
  assert.equal(late.run().remaining, 20, 'missed windows are not accumulated');
  assert.equal(late.read().quotaPeriod, '2026-12-10-18');
  const legacy = harness();
  legacy.update(s => { delete s.quotaPeriod; });
  assert.equal(legacy.run().remaining, 0);
  legacy.at('2026-12-10T06:00:00+09:00');
  assert.equal(legacy.run().remaining, 20);
  legacy.update(s => { s.used = 1; });
  assert.equal(legacy.run().remaining, 19);
});

test('purchased trips expire by window while the daily purchase cap remains in force', () => {
  const h = harness({ state: { ticketCount: 3 } });
  assert.equal(h.run().remaining, 3);
  h.at('2026-12-10T06:00:00+09:00');
  const reset = h.run();
  assert.equal(reset.remaining, 20);
  assert.equal(reset.rpg.periodTicketOffset, 3);
  assert.equal(reset.ticketCount, 3);
  const bought = h.run('port', { op: 'tickets', qty: 2, requestId: 'ticket-buy-1' });
  assert.equal(bought.dailyLimit, 22);
  assert.equal(bought.remaining, 22);
  assert.equal(bought.ticketCount, 5);
  const capped = h.run('port', { op: 'tickets', qty: 5, requestId: 'ticket-buy-2' });
  assert.equal(capped.ticketCount, 10);
  assert.equal(capped.dailyLimit, 27);
  assert.throws(() => h.run('port', { op: 'tickets', qty: 1, requestId: 'ticket-over-limit' }), /하루에 최대 10회/);
  h.at('2026-12-10T12:00:00+09:00');
  const noon = h.run();
  assert.equal(noon.remaining, 20);
  assert.equal(noon.rpg.periodTicketOffset, 10);
  assert.equal(noon.ticketCount, 10);
  assert.throws(() => h.run('port', { op: 'tickets', qty: 1, requestId: 'ticket-after-noon' }), /하루에 최대 10회/);
});

test('the new reset preserves stamina, buffs, bread, meals, coins, fish, inventory and pending catches', () => {
  for (const stamina of [0, 7, 17]) {
    const h = harness({ state: { stamina } });
    const before = h.read();
    h.at('2026-12-10T06:00:00+09:00');
    const result = h.run();
    assert.equal(result.stamina, stamina);
    assert.equal(result.rpg.staminaDay, before.staminaDay);
    const preserved = h.read();
    // Only the two quota fields should change in this same-day transition.
    preserved.used = before.used;
    preserved.quotaPeriod = before.quotaPeriod;
    assert.deepEqual(preserved, before);
  }
});

test('06 and 12 do not reset daily dice or lottery counters or bypass their caps', () => {
  const h = harness({ state: { diceCount: 10, lotteryCount: 10 } });
  for (const at of ['2026-12-10T06:00:00+09:00', '2026-12-10T12:00:00+09:00']) {
    h.at(at);
    assert.equal(h.run('diceStatus').diceCount, 10);
    assert.equal(h.run('lotteryStatus').lotteryCount, 10);
    assert.throws(() => h.run('port', { op: 'dice', qty: 1, choice: 'odd', requestId: `dice-${at}` }), error => error.code === 'DICE_DAILY_LIMIT');
    assert.throws(() => h.run('port', { op: 'lottery', qty: 1, requestId: `lottery-${at}` }), error => error.code === 'LOTTERY_DAILY_LIMIT');
    assert.equal(h.read().diceDay, '2026-12-10');
    assert.equal(h.read().lotteryDay, '2026-12-10');
  }
});

test('absolute UTC boundary timestamps select KST windows regardless of browser timezone', () => {
  const browserHours = new Set();
  for (const timezoneHours of [-12, -8, 0, 9, 14]) {
    const h = harness({ at: '2026-12-09T20:59:59.999Z', timezoneHours });
    browserHours.add(h.browserHour());
    assert.equal(h.run().rpg.quotaPeriod, '2026-12-10-0');
    h.at('2026-12-09T21:00:00.000Z');
    const result = h.run();
    assert.equal(result.day, '2026-12-10');
    assert.equal(result.rpg.quotaPeriod, '2026-12-10-6');
    assert.equal(result.remaining, 20);
  }
  assert.equal(browserHours.size, 5, 'the test actually exercises different local hours');
});
