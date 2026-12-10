const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../rpg/model.js'), 'utf8');
const RPG = vm.runInNewContext(source + '\nRPG');

// Sample the 16 starting tiers evenly and every 0.1% band of the gear roll.
// These loadouts have no other sources of MAX, so the counts are exact.
function maxHits(reel, necklaces) {
  const c = { hero: 'nami', reel, slots: Array(necklaces).fill('ruby') };
  let hits = 0;
  for (let tier = 0; tier < 16; tier++) {
    for (let band = 0; band < 1000; band++) {
      let draws = 0;
      const result = RPG.hookTier(c, false, () =>
        draws++ === 0 ? (tier + .5) / 16 : (band + .5) / 1000);
      assert.ok(draws <= 2, 'unexpected extra gear roll');
      if (result === 15) hits++;
      else assert.equal(result, tier);
    }
  }
  return hits;
}

test('each item boosts MAX by 30% relative to the unmodified chance', () => {
  assert.equal(maxHits(null, 0), 1000);
  assert.equal(maxHits('rainbowReel', 0), 1300);
  assert.equal(maxHits(null, 1), 1300);
  assert.equal(maxHits('rainbowReel', 1), 1690);
});

test('ruby copies add together before the reel multiplier', () => {
  assert.equal(maxHits(null, 2), 1600);
  assert.equal(maxHits(null, 4), 2200);
  assert.equal(maxHits('rainbowReel', 4), 2860);
});
