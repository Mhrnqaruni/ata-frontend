// What every result has (Phase 1.71's follow-up, design C7): one rule for its title, the words for a quiz and for
// homework, the line that says what it was, and the cards of its questions (follow-up 2, K7).
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { headOf, rightWords, whatItWas } from '../src/areas/family/result/headRules.js';
import { toSay } from '../src/areas/family/result/sayRules.js';
import { bySheet, choicesOf, field, firstOpen, isLong } from '../src/areas/family/result/segments.js';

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

test('the first question that isn’t right stands open, and never one without an answer', () => {
  const open = (...states) => firstOpen(states.map((state, id) => ({ id, state })));
  assert.equal(open('right', 'none', 'unsure', 'not', 'not'), 3);
  assert.equal(open('right', 'some', 'not'), 1);
  assert.equal(open('right', 'none', 'unsure'), undefined); // the right answer isn't given away by itself
  assert.equal(open('', ''), 0); // writing: each of them is something to look at again
});

test('from eight questions on one can choose which ones to look at, while there are both', () => {
  const rows = (...states) => states.map((state, id) => ({ id, state }));
  const eight = rows('right', 'not', 'none', 'unsure', 'some', 'right', 'right', 'not');
  assert.deepEqual(choicesOf(eight), [
    { name: 'all', words: 'All 8', ids: [0, 1, 2, 3, 4, 5, 6, 7] },
    { name: 'look', words: 'Look at these 5', ids: [1, 2, 3, 4, 7] },
    { name: 'right', words: 'Right 3', ids: [0, 5, 6] },
  ]);
  assert.deepEqual(choicesOf(eight.slice(1)), []); // seven
  assert.deepEqual(choicesOf(rows(...Array(9).fill('right'))), []);
  assert.deepEqual(choicesOf(rows(...Array(9).fill('none'))), []);
  assert.deepEqual(choicesOf(rows(...Array(9).fill(''))), []); // a piece of writing
});

test('an answer without words is no field, and from 40 letters on they stand one under the other', () => {
  assert.deepEqual(
    [...field('Right answer', ''), ...field('Kai wrote', '7', 'not')],
    [{ label: 'Kai wrote', text: '7', is: 'not' }]
  );
  assert.equal(isLong([{ text: 'x'.repeat(40) }, { text: '7' }]), false);
  assert.equal(isLong([{ text: '7' }, { text: 'x'.repeat(41) }]), true);
});

test('the questions stand under the name of their photo; those of a test or a quiz have none', () => {
  const sheets = (rows) => bySheet(rows).map(({ sheet, rows: its }) => [sheet, its.length]);
  assert.deepEqual(sheets([{ sheet: 'Photo 1' }, { sheet: 'Photo 1' }, { sheet: 'Photo 2' }]), [
    ['Photo 1', 2],
    ['Photo 2', 1],
  ]);
  assert.deepEqual(sheets([{}, {}]), [['', 2]]);
  assert.deepEqual(sheets([]), []);
});

test('“When Kai has answered:” stands over the second line, so its own start goes, and nothing else', () => {
  const second = (line, name = 'Kai', first = '“How many is that?”') => toSay([first, line], name)[1];
  for (const start of [
    'When Kai has answered:',
    'When Kai answers, say: ',
    'When the answer comes: ',
    'When Kai says 8: ',
    'Then: ',
    'Then say: ',
  ]) {
    assert.equal(second(`${start}“Yes, still 8.”`), 'Yes, still 8.');
    assert.equal(second(`${start}"Yes, still 8."`), 'Yes, still 8.');
  }
  assert.equal(second('When Kid 1 answers: “Yes!”', 'Kid 1'), 'Yes!');
  assert.equal(second('When سارة answers: “Yes!”', 'سارة'), 'Yes!');
  const stays = (line, ...more) => assert.equal(second(line, ...more), line);
  stays('When Leo answers: “Yes!”'); // somebody else
  stays('When Kaia answers: “Yes!”');
  stays('When Kai answers: “Yes!”', 'kai');
  stays('When Kid 12 answers: “Yes!”', 'Kid 1');
  stays('When ليلى answers: “Yes!”', 'سارة');
  stays('When we add, the 8 stays: it never changes.');
  stays('When we add: “8” stays 8.');
  stays('When Kai says it: “8” or “9”.');
  stays('If Kai isn’t sure: “Count with me.”');
  stays('Then say: “Yes!”', 'Kai', 'Look at the 8.'); // no question, so nothing stands over it
  assert.deepEqual(toSay(['Then say: “Is it 8?”'], 'Kai'), ['Then say: “Is it 8?”']);
});

test('what’s to be said has no quotation marks around it, and those of a word in it stay', () => {
  const said = (line) => toSay([line], 'Kai')[0];
  assert.equal(said('“Look at the 8 again.”'), 'Look at the 8 again.');
  assert.equal(said('"Look at the 8 again."'), 'Look at the 8 again.');
  assert.equal(said('“Read “ship” out loud.”'), 'Read “ship” out loud.');
  assert.deepEqual(toSay(['“Look at the 8.', 'It stays.”'], 'Kai'), ['Look at the 8.', 'It stays.']); // over two lines
  const stays = (line) => assert.equal(said(line), line);
  stays('“There” is a place.');
  stays('Which one is it, “there” or “their”?');
  stays('It’s “their”');
  stays('“Yes.” Or: “Try again.”');
  assert.equal(said('"There" is a place.'), '“There” is a place.');
});
