// Finding something in a child's work (Phase 1.71, design K17): how an address keeps the filters, from when on it looks for
// a word, and what it says about what it found.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addressOf,
  chosenIn,
  FILTERS,
  filtersFor,
  foundWords,
  mayBeElsewhere,
  nothingWords,
  wordOf,
} from '../src/areas/family/work/findRules.js';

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

test('the address keeps what was chosen, and only what stands in a list', () => {
  for (const chosen of [{}, { kind: 'quiz' }, { finished: 'no' }, { kind: 'other', finished: 'yes' }])
    assert.deepEqual(chosenIn(addressOf(chosen)), chosen);
  assert.equal(addressOf({ kind: 'quiz', finished: 'no' }), '?kind=quiz&finished=no');
  assert.equal(addressOf({ kind: '', finished: '' }), ''); // both taken off again
  assert.deepEqual(chosenIn('?kind=lunch&finished=maybe&page=2'), {});
  assert.deepEqual(chosenIn('?finished=no&kind=test'), { kind: 'test', finished: 'no' });
  const all = { kind: 'quiz', finished: 'no', marks: 'hard', subject: 'Art and design' };
  assert.equal(addressOf(all), '?kind=quiz&finished=no&marks=hard&subject=Art+and+design');
  assert.deepEqual(chosenIn(addressOf(all)), all);
  assert.deepEqual(chosenIn(`?marks=easy&subject=${'a'.repeat(61)}`), {});
});

test('a label is a word of her own, so no address has it', () => {
  assert.equal(addressOf({ label: 'For the tutor' }), '');
  assert.equal(addressOf({ marks: 'right', label: 'For the tutor' }), '?marks=right');
  assert.deepEqual(chosenIn('?label=Exam&marks=right'), { marks: 'right' });
});

test('each filter shows its choices, and how many are behind them', () => {
  const counts = {
    kind: { homework: 84, quiz: 0 },
    marks: { right: 12, some: 0, hard: 3 },
    subject: { Maths: 80, Others: 4 },
    label: { Exam: 2 },
  };
  const shown = (...asked) =>
    Object.fromEntries(
      filtersFor('Ben', ...asked).map(({ name, choices }) => [name, choices.map(({ words, count }) => [words, count])])
    );
  const all = shown(counts, {});
  assert.deepEqual(all.kind.slice(0, 3), [
    ['All kinds', undefined],
    ['Homework', 84],
    ['Quizzes', 0],
  ]);
  assert.deepEqual(all.marks.slice(1), [
    ['Everything right', 12],
    ['Some not right', 0],
    ['Hard for Ben', 3],
  ]);
  assert.deepEqual(all.subject, [
    ['All subjects', undefined],
    ['Maths', 80],
    ['Others', 4],
  ]);
  assert.deepEqual(all.label, [
    ['All my labels', undefined],
    ['Exam', 2],
  ]);
  // Before the numbers are there, without a label of hers, and while nothing has a subject. What's chosen stands there in any case.
  assert.deepEqual(Object.keys(shown(undefined, {})), ['kind', 'finished', 'marks']);
  assert.deepEqual(Object.keys(shown({ label: {}, subject: { Others: 4 } }, {})), ['kind', 'finished', 'marks']);
  assert.deepEqual(shown({ subject: { Others: 4 } }, { subject: 'Others' }).subject.slice(1), [['Others', 4]]);
  assert.equal('label' in shown({ label: { Others: 1 } }, {}), true); // a label of that name is hers
  const chosen = shown({ label: {}, subject: { Maths: 3 } }, { label: 'Exam', subject: 'Maths' });
  assert.deepEqual(chosen.label.slice(1), [['Exam', undefined]]);
  assert.deepEqual(chosen.subject.slice(1), [['Maths', 3]]);
});

test('the first choice of a filter takes it off, and every kind can say that it has nothing', () => {
  for (const { choices } of FILTERS) assert.equal(choices[0].value, '');
  for (const { value, none } of FILTERS[0].choices.slice(1))
    assert.ok(nothingWords({ word: 'chain rule', kind: value }, 2).title.startsWith(`${none} with`));
});

test('it says how many it found', () => {
  assert.equal(foundWords(1), '1 found');
  assert.equal(foundWords(84), '84 found');
});

test('a word that nothing has leads back to everything', () => {
  for (const asked of [{ word: 'chian rule' }, { word: 'chian rule', kind: 'quiz' }])
    assert.deepEqual(nothingWords(asked), {
      title: 'Nothing with “chian rule”',
      text: 'Check the spelling, or try one word.',
      button: 'Show everything again',
    });
});

test('a word that only other kinds have leads to those', () => {
  const words = (kind, others) => nothingWords({ word: 'chain rule', kind }, others);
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
  assert.equal(words('other', 3).title, 'No cards, stories or mind maps with “chain rule”');
});

test('with any other filter one choice too many may be the reason', () => {
  const CROSS = { title: 'Nothing found', text: 'Press a cross to take one choice away.' };
  for (const asked of [
    { kind: 'test' },
    { finished: 'no' },
    { kind: 'test', finished: 'no' },
    { word: 'chain rule', finished: 'no' },
    { word: 'chain rule', kind: 'test', finished: 'no' },
  ]) {
    assert.deepEqual(nothingWords(asked), CROSS);
    assert.equal(mayBeElsewhere(asked), false);
  }
  assert.equal(mayBeElsewhere({ word: 'chain rule' }), false);
  assert.equal(mayBeElsewhere({ word: 'chain rule', kind: 'test' }), true);
});

test('a word from the right to the left keeps the sentence in order', () => {
  assert.equal(nothingWords({ word: '\u0627\u0644' }).title, 'Nothing with “\u2068\u0627\u0644\u2069”');
});
