const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../rpg/fight-rig.js'), 'utf8');

function render(hero, atlas, phase) {
  const reel = {naturalWidth: atlas ? 1233 : 0, naturalHeight: 260};
  const icon = {naturalWidth: 316, naturalHeight: 291};
  const hands = {};
  const rig = vm.runInNewContext(source + '\nFightRig', {
    window: {matchMedia: () => ({matches: true})},
    BabaArt: {reels:{}, material: img => img, image: url => url.includes('electric-reel') ? reel : {}},
    GripArt: {
      palm(ctx, id, at, angle, size, scene, back) { if (!back) hands.support = at; },
      hoof(ctx, part, at) { hands.support = at; },
      knob(ctx, id, at, size, right) { assert.ok(right); hands.handle = at; }
    }
  });
  const stack = [];
  let rotation = 0, body;
  const ctx = new Proxy({
    save() { stack.push(rotation); }, restore() { rotation = stack.pop(); },
    rotate(v) { rotation += v; },
    drawImage(img, sx) { if (img === reel || img === icon) body = {img, sx, rotation}; }
  }, {get: (o,k) => o[k] ?? (()=>{})});
  rig.paint(ctx, {rod:'electricRod',reel:'electricReel',bait:true,img:icon,scene:'egghead'}, hero, [182,147], phase);
  assert.equal(stack.length, 0);
  assert.equal(body.img, atlas ? reel : icon);
  assert.equal(body.sx, 0);
  // The control panel points up the diagonal rod. The shaft extends toward the right hand.
  assert.ok(body.rotation < 0 && body.rotation > -Math.PI/2);
  assert.ok(hands.handle[0] > hands.support[0] + 45);
  assert.ok([...hands.handle, ...hands.support].every(Number.isFinite));
  return [...hands.handle, ...hands.support];
}

for (const atlas of [true,false]) {
  test('electric reel keeps a stable two-hand grip on ' + (atlas ? 'the fight atlas' : 'the fallback'), () => {
    for (const hero of ['sanji','luffy','zoro','nami','robin','usopp','chopper']) {
      assert.deepEqual(render(hero,atlas,0), render(hero,atlas,Math.PI),hero);
    }
  });
}
