// Bigger writing (follow-up, design C11): the longest word of a text, which its letters give way to.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import { longestWord, wordStyle } from '../src/areas/family/ui/bigger.js';

test('the letters of the longest word are counted, with the sign that sticks to it', () => {
  assert.equal(longestWord('What is disproportionation?'), 19);
  assert.equal(longestWord('the roots', 'the flower', 'leaves'), 6);
  assert.equal(longestWord('a well-known word'), 5, 'a line may end at a hyphen');
  assert.equal(longestWord('3000\u00a0kg'), 7, 'and never at a fixed space');
  assert.equal(longestWord('ما هو التمثيل'), 7);
  assert.deepEqual(wordStyle('7', 'eight'), { '--word': 5 });
});

test('a formula is not counted, and nothing is one letter', () => {
  assert.equal(longestWord('What is $\\frac{2}{8} + \\frac{3}{8}$?'), 4);
  assert.equal(longestWord('$1.75 \\times 10^{-5}$'), 1);
  assert.equal(longestWord('', undefined), 1);
});
