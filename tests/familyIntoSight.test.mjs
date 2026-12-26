// What a press brought comes into sight, between the bar on top and the bar at the foot (ui/intoSight.js).
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import intoSight from '../src/areas/family/ui/intoSight.js';

/** How far the page moves. A phone: the bar at the foot begins at 560, the one on top ends at `topBar`. */
function moved(top, bottom, topBar = 64) {
  const moves = [];
  const box = (rect) => ({ getBoundingClientRect: () => rect });
  globalThis.window = { scrollBy: (x, y) => moves.push(y) };
  globalThis.document = { querySelector: () => box({ bottom: topBar }) };
  intoSight(box({ top, bottom }), box({ top: 560 }));
  return moves;
}

test('where everything is in sight, nothing moves', () => {
  assert.deepEqual(moved(100, 400), []);
  assert.deepEqual(moved(70, 544), []);
});

test('what the foot covers comes up, but its beginning never goes under the bar on top', () => {
  assert.deepEqual(moved(300, 600), [56]);
  assert.deepEqual(moved(100, 900), [24]);
});

test('what begins out of sight above comes down', () => {
  assert.deepEqual(moved(-240, 300), [-316]);
  assert.deepEqual(moved(20, 300), [-56]);
  assert.deepEqual(moved(-100, 900), [-176]);
});

test('on a computer the bar on top goes away with the page and covers nothing', () => {
  assert.deepEqual(moved(20, 300, -200), []);
  assert.deepEqual(moved(-30, 300, -200), [-106]);
});
