// The parent side's words (Phase 1.37, S2.5; Phase 1.71, design A5): the school years a child can be in, with their ages.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { YEARS, yearWithAge } from '../src/areas/family/familyWords.js';

test('the year list runs from Reception to Year 13', () => {
  assert.equal(YEARS.length, 14);
  assert.deepEqual([YEARS[0], YEARS[1], YEARS[13]], ['Reception', 'Year 1', 'Year 13']);
});

test('a year says its ages; anything else stays as it is', () => {
  assert.equal(yearWithAge('Reception'), 'Reception (age 4 to 5)');
  assert.equal(yearWithAge('Year 1'), 'Year 1 (age 5 to 6)');
  assert.equal(yearWithAge('Year 13'), 'Year 13 (age 17 to 18)');
  assert.equal(yearWithAge('Grade 3'), 'Grade 3');
  assert.equal(yearWithAge(''), '');
});
