// The head that every result has (Phase 1.71's follow-up, design C7): one rule for its title, the words for a quiz and
// for homework, and the line that says what it was.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { headOf, rightWords, whatItWas } from '../src/areas/family/result/headRules.js';

const NOW = new Date(2026, 11, 24, 19, 0);
const at = (day) => new Date(2026, 11, day, 18, 0).toISOString();

test('all of it, a number, or after a hard one a kind title with the number small under it', () => {
  const words = { all: 'All 20 marks!', number: 'so many of 20 marks' };
  const head = (right) => Object.values(headOf({ right, of: 20 }, words));
  assert.deepEqual(head(20), ['all', 'All 20 marks!', '']);
  assert.deepEqual(head(19), ['good', words.number, '']);
  assert.deepEqual(head(8), ['good', words.number, '']); // 40 %
  assert.deepEqual(head(7), ['hard', 'This was a hard one', words.number]);
  assert.deepEqual(head(0), ['hard', 'This was a hard one', words.number]);
});

test('questions are counted in good English, and never as "0 of 5"', () => {
  const words = (right, of) => Object.values(rightWords({ right, of }));
  assert.deepEqual(words(4, 5), ['All 5 are right!', '4 of 5 are right']);
  assert.deepEqual(words(1, 2), ['Both are right!', '1 of 2 is right']);
  assert.deepEqual(words(0, 5), ['All 5 are right!', 'None of the 5 is right yet']);
  assert.deepEqual(words(0, 1), ['It’s right!', 'It isn’t right yet']);
});

test('under it stands what it was, and when; a file’s name is no topic', () => {
  const was = (kind, title, day = 24) => whatItWas({ kind, title, at: at(day) }, NOW).replaceAll('\u00A0', ' ');
  assert.equal(was('quiz', 'Adding fractions'), 'Quiz: adding fractions · today');
  assert.equal(was('homework', 'Romans', 23), 'Homework: Romans · yesterday');
  assert.equal(was('homework', '', 12), 'Homework · 12 December'); // the day only once
  assert.equal(was('quiz', 'IMG_4711.jpg'), 'Quiz · today');
});
