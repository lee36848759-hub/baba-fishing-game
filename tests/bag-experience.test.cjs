const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const read = file => readFileSync(join(__dirname, '..', file), 'utf8');
const html = read('index.html');
const RPG = runInNewContext(read('rpg/model.js') + '\nRPG');
const GlacierTailor = runInNewContext(read('rpg/glacier/tailor.js') + '\nGlacierTailor', {RPG});
const xp = RPG.xpForLevel;

function element(tag) {
  return {
    tag, dataset: {}, children: [], classList: {toggle() {}},
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    set textContent(value) { this.text = value; this.replaceChildren(); },
    get textContent() { return this.text; },
    setAttribute(key, value) { this[key] = value; },
  };
}
const document = {createElement: element, getElementById: () => true};
const meter = runInNewContext(html.slice(html.indexOf('function bagExperience('),
  html.indexOf('function renderContents(')) + '\nbagExperience', {RPG, document});

test('experience uses the current level interval and resets exactly at each threshold', () => {
  for (let level = 1; level < RPG.maxLevel; level++) {
    const cost = xp(level + 1) - xp(level);
    for (const earned of [0, Math.floor(cost / 2), cost - 1]) {
      const [label, percent, bar] = meter({xp: xp(level) + earned}).children;
      assert.equal(bar.tag, 'progress');
      assert.equal(bar.max, cost);
      assert.equal(bar.value, earned);
      assert.equal(bar['aria-label'], 'Lv.' + level + ' 경험치');
      assert.ok(bar['aria-valuetext'].endsWith('다음 레벨까지 ' + (cost - earned) + ' 경험치'));
      assert.equal(label.textContent.replaceAll(',', ''), '경험치 ' + earned + ' / ' + cost);
      const shown = parseFloat(percent.textContent);
      assert.ok(Math.abs(shown - earned / cost * 100) <= 0.00501 && shown < 100);
      assert.equal(shown === 0, earned === 0);
    }
  }
});

test('the level cap stays full even after additional catches', () => {
  for (const extra of [0, 15]) {
    const [label, percent, bar] = meter({xp: xp(RPG.maxLevel) + extra}).children;
    assert.equal(label.textContent, '최고 레벨');
    assert.equal(percent.textContent, '100%');
    assert.ok(bar.max > 0 && bar.value === bar.max);
    assert.doesNotMatch(bar['aria-valuetext'], /다음|201|NaN/);
  }
});

test('the bag header follows the active hero across tabs without duplicating the gauge', () => {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'nami');
  RPG.command(state, 'create', 'robin');
  state.crew.nami.xp = xp(90) + 117;
  state.crew.robin.xp = xp(200) - 1;
  const nodes = {};
  const $ = id => nodes[id] ??= element(id);
  $('cabinHero').parentElement = element('div');
  const ctx = {
    document, RPG, state, $, hero: () => RPG.current(state), labels: {},
    GlacierTailor, assets: {}, breadArt: {}, breadDisplayName: id => id, setEpicItemText() {}, busy: false, testPlay: null,
    BABA: {canSwitchPreset: () => true, wingLocker: {eligible: () => false}},
    section: 'bag', category: 'status', scheduleTackle() {}, renderShelves() {},
  };
  const render = runInNewContext(html.slice(html.indexOf('const button=(text,fn'),
    html.indexOf('function gearEffect(')) + '\nrenderContents', ctx);
  const gauges = () => $('rpgSub').children.filter(node => node.className === 'bagXp');
  const presets = () => $('rpgSub').children.filter(node => node.className === 'equipmentSwitch');
  RPG.command(state, 'select', 'nami');
  render();
  assert.equal(gauges()[0].children[0].textContent, '경험치 117 / 135');
  assert.equal(presets().length, 1);
  assert.equal(presets()[0].children[0]['aria-pressed'], 'true');
  assert.equal(presets()[0].children[1].disabled, false);
  RPG.command(state, 'switchPreset', 'nami', 2);
  ctx.category = 'bread';
  render();
  assert.equal(gauges().length, 1);
  assert.equal(gauges()[0].children[2].value, 117);
  assert.equal(presets().length, 1);
  assert.equal(presets()[0].children[1]['aria-pressed'], 'true');
  RPG.command(state, 'select', 'robin');
  ctx.category = 'rod';
  render();
  assert.equal(gauges().length, 1);
  assert.equal(gauges()[0].children[0].textContent, '경험치 967 / 968');
  state.crew.robin.xp++;
  ctx.category = 'locks';
  render();
  assert.equal(gauges()[0].children[1].textContent, '100%');
  ctx.section = 'crew';
  ctx.crewOrigin = 'bag';
  ctx.picker = false;
  render();
  assert.equal(gauges().length, 0);
  assert.equal(presets().length, 0);
});

test('the locker and crew rows follow each hero’s worn snow set across preset changes', async () => {
  const state = RPG.fresh();
  RPG.command(state, 'create', 'nami');
  RPG.command(state, 'create', 'luffy');
  RPG.command(state, 'select', 'luffy');
  const c = RPG.current(state), nodes = {};
  c.xp = xp(200);
  const $ = id => nodes[id] ??= element(id);
  const actor = $('cabinHero');
  actor.parentElement = element('div');
  const ctx = {
    document, RPG, state, $, hero: () => RPG.current(state), labels: {},
    Image: class { dataset = {}; }, assets: {luffy:{src:'rear-luffy'},nami:{src:'rear-nami'}},
    setEpicItemText() {}, busy: false, testPlay: null, picker: false, crewOrigin: 'bag',
    BABA: {canSwitchPreset: () => true, wingLocker: {eligible: () => false}},
    GlacierTailor: {...GlacierTailor, portrait: async (hero, src, face) => hero + (face ? '-front-white' : '-back-white')},
    section: 'bag', category: 'status', scheduleTackle() {}, renderShelves() {},
  };
  const render = runInNewContext(html.slice(html.indexOf('const button=(text,fn'),
    html.indexOf('function gearEffect(')) + '\nrenderContents', ctx);
  for (const id of RPG.glacierRecipes) {
    c.bag[id] = 1;
    RPG.command(state, 'equip', id);
    render();
    await Promise.resolve();
    if (RPG.snowCount(c) < 4) assert.match(actor.src, /front\/luffy\.webp/);
  }
  assert.equal(actor.src, 'luffy-front-white');
  RPG.command(state, 'switchPreset', c.hero, 2);
  render();
  assert.match(actor.src, /front\/luffy\.webp/);
  RPG.command(state, 'switchPreset', c.hero, 1);
  render();
  await Promise.resolve();
  assert.equal(actor.src, 'luffy-front-white');
  ctx.section = 'crew';
  render();
  await Promise.resolve();
  assert.deepEqual($('rpgRows').children.map(row => row.children[0].src).sort(), ['luffy-back-white','rear-nami']);
});
