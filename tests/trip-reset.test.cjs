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

function harness({ at = '2026-12-10T08:59:59.999+09:00', day = '2026-12-10', period = `${new Date(Date.parse(day + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10)}-21`, timezoneHours = 9, state: override = {} } = {}) {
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
    ticketDay: day, ticketCount: 0, periodTicketOffset: 0, periodTicketCarry: 0,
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

test('09:00 KST restores twenty trips after the previous-day 21 window', () => {
  const h = harness();
  const before = h.run();
  assert.equal(before.remaining, 0);
  assert.equal(before.rpg.used, 20);
  assert.equal(before.rpg.quotaPeriod, '2026-12-09-21');
  h.at('2026-12-10T09:00:00.000+09:00');
  const after = h.run();
  assert.equal(after.remaining, 20);
  assert.equal(after.dailyLimit, 20);
  assert.equal(after.limit, 20);
  assert.equal(after.rpg.used, 0);
  assert.equal(after.rpg.quotaPeriod, '2026-12-10-9');
});

test('repeated reads within one window preserve trips already used', () => {
  const h = harness({ at: '2026-12-10T09:00:00+09:00' });
  h.run();
  h.update(s => { s.used = 3; });
  for (const at of ['2026-12-10T09:00:00.001+09:00', '2026-12-10T12:00:00+09:00', '2026-12-10T12:59:59.999+09:00']) {
    h.at(at);
    const result = h.run();
    assert.equal(result.remaining, 17, at);
    assert.equal(result.rpg.used, 3, at);
    assert.equal(result.rpg.quotaPeriod, '2026-12-10-9', at);
  }
});

test('13, 17 and 21 boundaries reset exactly once', () => {
  for (const [from, to] of [[9, 13], [13, 17], [17, 21]]) {
    const h = harness({
      period: `2026-12-10-${from}`,
      at: `2026-12-10T${String(to - 1).padStart(2, '0')}:59:59.999+09:00`,
    });
    assert.equal(h.run().remaining, 0);
    h.at(`2026-12-10T${to}:00:00.000+09:00`);
    const after = h.run();
    assert.equal(after.remaining, 20);
    assert.equal(after.rpg.quotaPeriod, `2026-12-10-${to}`);
    h.update(s => { s.used = 2; });
    h.at(`2026-12-10T${to}:00:00.001+09:00`);
    assert.equal(h.run().remaining, 18);
  }
});

test('midnight keeps the previous 21 window through day, month and year rollover', () => {
  for (const [day, nextDay] of [
    ['2026-12-10', '2026-12-11'],
    ['2026-11-30', '2026-12-01'],
    ['2026-12-31', '2027-01-01'],
  ]) {
    const h = harness({ day, period: `${day}-21`, at: `${day}T23:59:59.999+09:00`, state: { used: 7 } });
    assert.equal(h.run().remaining, 13);
    for (const time of ['00:00:00.000', '06:00:00.000', '08:59:59.999']) {
      h.at(`${nextDay}T${time}+09:00`);
      const result = h.run();
      assert.equal(result.remaining, 13);
      assert.equal(result.rpg.used, 7);
      assert.equal(result.rpg.quotaPeriod, `${day}-21`);
      assert.equal(result.day, nextDay);
    }
    h.at(`${nextDay}T09:00:00.000+09:00`);
    assert.equal(h.run().remaining, 20);
    assert.equal(h.read().quotaPeriod, `${nextDay}-9`);
  }
});

test('obsolete 06, 12 and 18 boundaries no longer reset trips', () => {
  for (const [period, before, after] of [
    ['2026-12-09-21', '05:59:59.999', '06:00:00.000'],
    ['2026-12-10-9', '11:59:59.999', '12:00:00.000'],
    ['2026-12-10-17', '17:59:59.999', '18:00:00.000'],
  ]) {
    const h = harness({ period, at: `2026-12-10T${before}+09:00`, state: { used: 6 } });
    assert.equal(h.run().remaining, 14);
    h.at(`2026-12-10T${after}+09:00`);
    assert.equal(h.run().remaining, 14);
    assert.equal(h.read().quotaPeriod, period);
  }
});

test('late returns grant one current window and legacy states migrate only once', () => {
  const late = harness({ at: '2026-12-13T21:20:00+09:00' });
  assert.equal(late.run().remaining, 20, 'missed windows do not accumulate');
  assert.equal(late.read().quotaPeriod, '2026-12-13-21');
  for (const legacyPeriod of [undefined, '2026-12-10-6']) {
    const legacy = harness({ at: '2026-12-10T09:30:00+09:00' });
    legacy.update(s => {
      if (legacyPeriod === undefined) delete s.quotaPeriod;
      else s.quotaPeriod = legacyPeriod;
    });
    assert.equal(legacy.run().remaining, 20);
    legacy.update(s => { s.used = 1; });
    assert.equal(legacy.run().remaining, 19);
    assert.equal(legacy.read().quotaPeriod, '2026-12-10-9');
  }
});

test('purchased trips expire at the next window while the daily purchase cap stays in force', () => {
  const h = harness({ state: { ticketCount: 3 } });
  h.update(s => { s.crew.luffy.coins = 37 * 70; });
  assert.equal(h.run().remaining, 3);
  h.at('2026-12-10T09:00:00+09:00');
  const reset = h.run();
  assert.equal(reset.remaining, 20);
  assert.equal(reset.rpg.periodTicketOffset, 3);
  assert.equal(reset.ticketCount, 3);
  const bought = h.run('port', { op: 'tickets', qty: 2, requestId: 'ticket-buy-1' });
  assert.equal(bought.dailyLimit, 22);
  assert.equal(bought.remaining, 22);
  assert.equal(bought.ticketCount, 5);
  const oldCap = h.run('port', { op: 'tickets', qty: 25, requestId: 'ticket-buy-2' });
  assert.equal(oldCap.ticketCount, 30);
  const capped = h.run('port', { op: 'tickets', qty: 10, requestId: 'ticket-buy-3' });
  assert.equal(capped.ticketCount, 40);
  assert.equal(capped.dailyLimit, 57);
  assert.equal(h.read().crew.luffy.coins, 0);
  assert.throws(() => h.run('port', { op: 'tickets', qty: 1, requestId: 'ticket-over-limit' }), /하루에 최대 40회/);
  h.at('2026-12-10T13:00:00+09:00');
  const next = h.run();
  assert.equal(next.remaining, 20);
  assert.equal(next.rpg.periodTicketOffset, 40);
  assert.equal(next.ticketCount, 40);
  assert.throws(() => h.run('port', { op: 'tickets', qty: 1, requestId: 'ticket-after-reset' }), /하루에 최대 40회/);
});

test('the alley sells 40 trips at once for 2,800 coins and never charges twice for a retry', () => {
  const h = harness({ at: '2026-12-10T21:00:00+09:00' });
  h.update(s => { s.crew.luffy.coins = 5600; });
  const purchase = { op: 'tickets', qty: 40, requestId: 'all-tickets' };
  assert.throws(() => h.run('port', { ...purchase, qty: 41 }), /하루에 최대 40회/);
  assert.equal(h.run('port', purchase).remaining, 60);
  assert.equal(h.run('port', purchase).ticketCount, 40);
  assert.equal(h.read().crew.luffy.coins, 2800);
  h.at('2026-12-11T00:00:00+09:00');
  assert.equal(h.run().ticketCount, 0);
  assert.equal(h.run('port', { ...purchase, requestId: 'next-day' }).remaining, 100);
  assert.equal(h.read().crew.luffy.coins, 0);
});

test('21-window purchased trips survive midnight without carrying over the daily purchase cap', () => {
  const h = harness({
    at: '2026-12-10T23:59:59.999+09:00',
    period: '2026-12-10-21',
    state: { used: 21, ticketCount: 7, periodTicketOffset: 5 },
  });
  assert.equal(h.run().remaining, 1);
  h.at('2026-12-11T00:00:00+09:00');
  let after = h.run();
  assert.equal(after.dailyLimit, 22);
  assert.equal(after.remaining, 1);
  assert.equal(after.rpg.used, 21);
  assert.equal(after.ticketCount, 0);
  assert.equal(after.rpg.periodTicketCarry, 2);
  for (let i = 0; i < 3; i++) assert.equal(h.run().dailyLimit, 22, 'carry is counted only once');
  const purchase = { op: 'tickets', qty: 3, requestId: 'after-midnight' };
  after = h.run('port', purchase);
  assert.equal(after.dailyLimit, 25);
  assert.equal(after.remaining, 4);
  assert.equal(after.ticketCount, 3);
  assert.equal(h.run('port', purchase).dailyLimit, 25, 'retry does not double the purchase');
  h.at('2026-12-11T08:59:59.999+09:00');
  assert.equal(h.run().remaining, 4);
  h.at('2026-12-11T09:00:00+09:00');
  after = h.run();
  assert.equal(after.remaining, 20);
  assert.equal(after.rpg.periodTicketCarry, 0);
  assert.equal(after.rpg.periodTicketOffset, 3);
  assert.equal(after.ticketCount, 3);
});

test('same-day trip resets preserve stamina, buffs, bread, meals, coins, fish and pending catches', () => {
  for (const stamina of [0, 7, 17]) {
    const h = harness({ state: { stamina } });
    const before = h.read();
    h.at('2026-12-10T09:00:00+09:00');
    const result = h.run();
    assert.equal(result.stamina, stamina);
    assert.equal(result.rpg.staminaDay, before.staminaDay);
    const preserved = h.read();
    preserved.used = before.used;
    preserved.quotaPeriod = before.quotaPeriod;
    assert.deepEqual(preserved, before);
  }
});

test('midnight preserves the existing daily stamina renewal without resetting trip usage or bread buffs', () => {
  const h = harness({ at: '2026-12-10T23:59:59.999+09:00', period: '2026-12-10-21', state: { used: 15, stamina: 4 } });
  const before = h.run();
  assert.equal(before.stamina, 4);
  h.at('2026-12-11T00:00:00+09:00');
  const after = h.run();
  assert.equal(after.remaining, 5);
  assert.equal(after.rpg.used, 15);
  assert.equal(after.stamina, 20);
  assert.equal(after.rpg.staminaDay, '2026-12-11');
  assert.deepEqual(after.rpg.crew, before.rpg.crew);
  assert.deepEqual(after.rpg.inventory, before.rpg.inventory);
});

test('09, 13, 17 and 21 do not reset daily dice or lottery caps', () => {
  const h = harness({ state: { diceCount: 10, lotteryCount: 10 } });
  for (const hour of [9, 13, 17, 21]) {
    const at = `2026-12-10T${String(hour).padStart(2, '0')}:00:00+09:00`;
    h.at(at);
    assert.equal(h.run('diceStatus').diceCount, 10);
    assert.equal(h.run('lotteryStatus').lotteryCount, 10);
    assert.throws(() => h.run('port', { op: 'dice', qty: 1, choice: 'odd', requestId: `dice-${at}` }), error => error.code === 'DICE_DAILY_LIMIT');
    assert.throws(() => h.run('port', { op: 'lottery', qty: 1, requestId: `lottery-${at}` }), error => error.code === 'LOTTERY_DAILY_LIMIT');
    assert.equal(h.read().diceDay, '2026-12-10');
    assert.equal(h.read().lotteryDay, '2026-12-10');
  }
});

test('daily casino limits still renew at midnight while the trip window remains unchanged', () => {
  const h = harness({
    at: '2026-12-10T23:59:59.999+09:00', period: '2026-12-10-21',
    state: { used: 7, diceCount: 10, lotteryCount: 10 },
  });
  h.run();
  h.at('2026-12-11T00:00:00+09:00');
  assert.equal(h.run('diceStatus').diceCount, 0);
  assert.equal(h.run('lotteryStatus').lotteryCount, 0);
  assert.equal(h.run('port', { op: 'dice', qty: 1, choice: 'odd', requestId: 'new-day-dice' }).diceCount, 1);
  assert.equal(h.run('port', { op: 'lottery', qty: 1, requestId: 'new-day-lottery' }).lotteryCount, 1);
  assert.equal(h.run().remaining, 13);
  assert.equal(h.read().quotaPeriod, '2026-12-10-21');
});

test('absolute UTC timestamps select KST windows regardless of browser timezone', () => {
  const browserHours = new Set();
  for (const timezoneHours of [-12, -8, 0, 9, 14]) {
    const h = harness({ at: '2026-12-09T23:59:59.999Z', timezoneHours });
    browserHours.add(h.browserHour());
    assert.equal(h.run().rpg.quotaPeriod, '2026-12-09-21');
    h.at('2026-12-10T00:00:00.000Z');
    const result = h.run();
    assert.equal(result.day, '2026-12-10');
    assert.equal(result.rpg.quotaPeriod, '2026-12-10-9');
    assert.equal(result.remaining, 20);
  }
  assert.equal(browserHours.size, 5, 'different local hours are actually exercised');
});
