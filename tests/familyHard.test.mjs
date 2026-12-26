// "What's hard for Kai?" (follow-up, design C11): the five ticks, the line on the child's page, and what "Save" sends.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import { HARD, asksWhatsHard, hardChanged, hardLine, hardPart } from '../src/areas/family/settings/hardRules.js';

const page = (helps = [], note = '') => ({ helps, note });

test('there are five ticks, each with a title and what it changes, in the words of the design', () => {
  assert.deepEqual(
    HARD.map(({ value }) => value),
    ['reading', 'writing', 'nervous', 'tired', 'steps']
  );
  assert.equal(HARD[2].small, 'The first two questions are easy. We don’t say how long it takes.');
  assert.ok(HARD.every(({ words, small }) => words && small));
});

test('the line on the child’s page says how many things are ticked and whether something is written, never which', () => {
  assert.equal(hardLine({}), 'Nothing ticked yet');
  assert.equal(hardLine({ helps: [], notes: '   ' }), 'Nothing ticked yet');
  assert.equal(hardLine({ helps: ['tired'] }), 'You ticked 1 thing');
  assert.equal(hardLine({ helps: ['reading', 'nervous'] }), 'You ticked 2 things');
  assert.equal(
    hardLine({ helps: ['reading', 'nervous'], notes: 'Loves football.' }),
    'You ticked 2 things and wrote a note'
  );
  assert.equal(hardLine({ helps: null, notes: 'Loves football.' }), 'You wrote a note');
  assert.equal(hardLine({ helps: ['a-newer-tick'] }), 'Nothing ticked yet');
});

test('Settings asks only while nothing is ticked and nothing written', () => {
  assert.equal(asksWhatsHard({}), true);
  assert.equal(asksWhatsHard({ helps: [], notes: ' ' }), true);
  assert.equal(asksWhatsHard({ helps: ['steps'] }), false);
  assert.equal(asksWhatsHard({ notes: 'Mixes up 6 and 9.' }), false);
});

test('nothing is unsaved until a tick or the note differs from how the page was opened', () => {
  const opened = page(['nervous', 'reading'], 'Loves football.');
  assert.equal(hardChanged(opened, page(['reading', 'nervous'], 'Loves football. ')), false, 'order and spaces');
  assert.equal(hardChanged(opened, page(['reading'], 'Loves football.')), true);
  assert.equal(hardChanged(opened, page(['reading', 'nervous'], 'Loves cricket.')), true);
  assert.equal(hardChanged(opened, page(['reading', 'nervous', 'a-newer-tick'], 'Loves football.')), false);
});

test('"Save" sends the ticks in the page’s order, and the note only when it was changed', () => {
  const opened = page([], 'An old note. ');
  assert.deepEqual(hardPart(opened, page(['steps', 'reading'], 'An old note.')), { helps: ['reading', 'steps'] });
  assert.deepEqual(hardPart(opened, page(['tired'], ' New. ')), { helps: ['tired'], notes: 'New.' });
  assert.deepEqual(hardPart(opened, page([], '   ')), { helps: [], notes: null }, 'emptied, it goes as null');
});
