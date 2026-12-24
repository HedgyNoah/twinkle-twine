#!/usr/bin/env node
/* Usage: node tools/test-rules.js */
const assert = require('assert');
const R = require('../js/rules.js');
const line = (a, b, c = 0, r = 26) => {
  const n = Math.ceil(R.dist(a, b) / 14);
  return { c, r, p: Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]) };
};
const tests = {
  'an ornament on a string blocks it until its own string is gone'() {
    const g = R.newGame({ strings: [line([100, 500], [900, 500]), line([500, 500], [500, 900], 1)] });
    const bump = R.tap(g, 0, 0);
    assert.equal(bump.type, 'bump'); assert.equal(bump.by, 1); assert.equal(g.hearts, 2);
    assert.equal(R.tap(g, 1, 0).type, 'clear');
    assert.equal(R.tap(g, 0, 0).type, 'clear');
    assert.equal(g.status, 'won');
  },
  'strings that only cross do not block'() {
    const g = R.newGame({ strings: [line([100, 500], [900, 500]), line([500, 100], [500, 900], 1)] });
    assert.deepEqual(R.freeStrings(g), [0, 1]);
  },
  'a bump stops at the first touch, seen from the tapped end'() {
    const g = R.newGame({ strings: [line([100, 500], [900, 500]), line([300, 500], [300, 900], 1)] });
    const left = R.tap(g, 0, 0).point, right = R.tap(g, 0, 1).point;
    assert(left < right, `${left} < ${right}`);
  },
  'three bumps lose, revive carries on with the same strings gone'() {
    const g = R.newGame({ strings: [line([100, 500], [900, 500]), line([500, 500], [500, 900], 1), line([100, 100], [900, 100], 2)] });
    R.tap(g, 2, 0); R.tap(g, 0, 0); R.tap(g, 0, 0); R.tap(g, 0, 0);
    assert.equal(g.status, 'lost'); assert.equal(R.tap(g, 1, 0), null);
    R.revive(g);
    assert.equal(g.status, 'playing'); assert.equal(g.hearts, 1); assert.equal(g.left, 2);
  },
  'a hint is always playable and hints run out'() {
    const g = R.newGame({ strings: [line([100, 500], [900, 500]), line([500, 500], [500, 900], 1)] });
    assert.equal(R.hint(g), 1); R.hint(g); R.hint(g); assert.equal(R.hint(g), null);
  },
  'a cleared string cannot be tapped again'() {
    const g = R.newGame({ strings: [line([100, 500], [900, 500]), line([100, 700], [900, 700], 1)] });
    R.tap(g, 0, 0); assert.equal(R.tap(g, 0, 0), null); assert.equal(g.left, 1);
  },
};
for (const [name, run] of Object.entries(tests)) { run(); console.log('ok  ' + name); }
