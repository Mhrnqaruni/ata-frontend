// Which words get "Listen": English ones, in every browser, as our server has the voice (follow-up 2, K5). The voice
// itself is tried in familyVoice.test.mjs, the words of sums in familySumWords.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { isEnglish, offer, wordsOf } from '../src/areas/family/ui/listen.js';

const box = (text) => ({ cloneNode: () => ({ textContent: text, querySelectorAll: () => [] }) });

test('"Listen" comes for English words, whatever voices the device has', () => {
  const told = [];
  offer(box('Show me 8 counters. Now take 3 away. How many are there?'), (offered) => told.push(offered));
  offer(box('Pokaż mi osiem guzików i zabierz trzy.'), (offered) => told.push(offered));
  assert.deepEqual(told, [true, false]);
});

test('a minus in front of a fraction in our own letters is said', () => {
  // as it stands once the fraction is its two numbers with a stroke between them
  const sum = { textContent: 'x = - 1/2 ' };
  const copy = {
    querySelectorAll: (one) => (one === '.pa-sum' ? [sum] : []),
    get textContent() {
      return sum.textContent;
    },
  };
  assert.equal(wordsOf({ cloneNode: () => copy }, true), 'x equals minus a half');
});

test('a sum is English by its words, not by its numbers', () => {
  assert.ok(isEnglish('What is 1/4 + 2/4?'));
  assert.ok(isEnglish('Multiply 3p by 2 to get 6p, and multiply 5 by 2 to get 10.'));
  assert.ok(!isEnglish('Ile to jest 1/4 + 2/4?'));
  assert.ok(!isEnglish('3 + 4 = 7'));
});
