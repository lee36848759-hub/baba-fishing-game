'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('rpg/dark/species.js');
const { darkSpecies, darkFishPortrait } = vm.runInNewContext(source + '\n({darkSpecies,darkFishPortrait})');

test('darkSea has 50 unique small, high-rush fish and a DOM-free server catalogue', () => {
  const [data, art] = source.split('// END DARK DATA');
  assert.ok(art?.includes('function darkFishPortrait('));
  const dataOnly = vm.runInNewContext(data + '\ndarkSpecies');
  assert.deepEqual(JSON.parse(JSON.stringify(dataOnly)),JSON.parse(JSON.stringify(darkSpecies)));
  const waters = vm.runInNewContext(read('rpg/fish.js') + '\nwaters', {darkSpecies});
  const existing = new Set(Object.entries(waters).filter(([loc]) => loc!=='darkSea').flatMap(([,pool])=>pool));
  assert.equal(darkSpecies.length, 50);
  for (const {name,minCm,maxCm,power,color,pattern} of darkSpecies) {
    assert.match(name, /^[가-힣]+$/u);
    assert.ok(!existing.has(name),name);
    existing.add(name);
    assert.ok(14<=minCm && minCm<maxCm && maxCm<=60,name);
    assert.ok(2.5<=power && power<=4,name);
    assert.match(color,/^#[a-f0-9]{6}$/i);
    assert.ok(Number.isInteger(pattern) && pattern>=0 && pattern<10);
  }
});

test('the dark catalogue resolves to distinct transparent WebP portraits', async () => {
  const checkPortraits = require('./portrait-webp.cjs');
  await checkPortraits(darkSpecies, darkFishPortrait, 'dark', 408, 252);
});
