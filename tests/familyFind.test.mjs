// The search in a child's work (Phase 1.71's follow-up, C4): from when on it looks for something, and what it says about
// what it found.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { foundWords, KINDS, nothingWords, wordOf } from '../src/areas/family/work/findRules.js';

test('it looks from two letters on, or from one number', () => {
  for (const [typed, word] of [
    ['', ''],
    ['c', ''],
    ['  c ', ''],
    ['ch', 'ch'],
    [' chain   rule ', 'chain rule'],
    ['7', '7'],
    ['50%', '50%'],
    ['%', ''],
    ['_-?', ''], // the server would find nothing to look for and send everything
    ['é', ''],
    ['\u0627\u0644', '\u0627\u0644'],
    ['٣', '٣'],
  ])
    assert.equal(wordOf(typed), word, typed);
});

test('it says how many it found, and never more than it knows', () => {
  assert.equal(foundWords(1, false), '1 thing found');
  assert.equal(foundWords(3, false), '3 things found');
  assert.equal(foundWords(20, true), 'Many things found');
});

test('nothing found anywhere leads back to everything', () => {
  for (const kind of ['all', 'quiz'])
    assert.deepEqual(nothingWords({ word: 'chian rule', kind }), {
      title: 'Nothing with “chian rule”',
      text: 'Check the spelling, or try one word.',
      button: 'Show everything again',
    });
});

test('nothing under a pressed kind says what the other kinds have', () => {
  const words = (kind, others, more) => nothingWords({ word: 'chain rule', kind, others, more });
  assert.deepEqual(words('question', 3), {
    title: 'No questions with “chain rule”',
    text: '3 other things have it.',
    button: 'Show those 3',
  });
  assert.deepEqual(words('homework', 1), {
    title: 'No homework with “chain rule”',
    text: '1 other thing has it.',
    button: 'Show it',
  });
  assert.equal(words('quiz', 20, true).text, 'Many other things have it.');
  assert.equal(words('quiz', 20, true).button, 'Show them');
  assert.equal(words('test', 3).title, 'No tests with “chain rule”');
  assert.equal(words('other', 3).title, 'No cards, stories or mind maps with “chain rule”');
  for (const { value, none } of KINDS.slice(1)) assert.ok(words(value, 2).title.startsWith(`${none} with`));
});

test('a word from the right to the left keeps the sentence in order', () => {
  assert.equal(nothingWords({ word: '\u0627\u0644', kind: 'all' }).title, 'Nothing with “\u2068\u0627\u0644\u2069”');
});
