// The words of what was made or asked for a child (Phase 1.71, design B9): titles that say what it's about, the small
// line that says what's true, and the day each stands under.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  byDay,
  dateWords,
  dayHeading,
  inSentence,
  isHard,
  isolated,
  percentOf,
  rowSmall,
  rowTitle,
  shortDay,
  whenWords,
} from '../src/areas/family/work/workWords.js';

const NOW = new Date(2026, 11, 23, 19, 0);
const at = (day, month = 11, year = 2026) => new Date(year, month, day, 18, 0).toISOString();
const plain = (text) => text.replaceAll('\u00A0', ' ');

test('days are said the way a parent says them', () => {
  assert.equal(dayHeading(at(23), NOW), 'Today');
  assert.equal(dayHeading(at(22), NOW), 'Yesterday');
  assert.equal(plain(dayHeading(at(21), NOW)), 'Monday, 21 December');
  assert.equal(plain(dayHeading(at(3, 0, 2025), NOW)), 'Friday, 3 January 2025');
  assert.equal(dayHeading('', NOW), 'Earlier');
  assert.equal(whenWords(at(22), NOW), 'yesterday');
  assert.equal(plain(whenWords(at(12), NOW)), '12 December');
  assert.equal(dateWords(at(12), NOW), '12\u00A0December'); // never split over two lines
  assert.equal(shortDay(at(23), NOW), 'Today');
  assert.equal(plain(shortDay(at(12), NOW)), '12 December');
});

test('a title says what it is about, never the file', () => {
  const title = (kind, words) => plain(rowTitle({ kind, title: words, at: at(12) }, NOW));
  assert.equal(title('homework', 'Fractions'), 'Homework: fractions');
  assert.equal(title('quiz', 'Adding fractions'), 'Quiz: adding fractions');
  assert.equal(title('flashcards', '7 times table'), 'Cards: 7 times table');
  assert.equal(title('story', 'The Romans'), 'Story: The Romans');
  assert.equal(title('mindmap', 'Plants'), 'Mind map: plants');
  assert.equal(title('explanation', 'Telling the time'), 'Explanation: telling the time');
  assert.equal(title('homework', ''), 'Homework from 12 December');
  assert.equal(title('quiz', 'Plants worksheet.pdf'), 'Quiz from 12 December');
  assert.equal(title('question', 'How do I explain fractions?'), 'How do I explain fractions?');
  assert.equal(title('question', ''), 'Question from 12 December');
  assert.equal(inSentence('Romans in Britain'), 'Romans in Britain');
  assert.equal(inSentence('Subtracting Negative Numbers'), 'subtracting negative numbers'); // as the AIs like to write
  assert.equal(inSentence('Fractions with Different Denominators'), 'fractions with different denominators');
  assert.equal(inSentence('Reading a Map of Egypt'), 'Reading a Map of Egypt');
});

test('the small line says what is true now', () => {
  const small = (item, isNew) => rowSmall({ kind: 'quiz', state: 'ready', ...item }, { isNew });
  assert.equal(small({ kind: 'homework', right: 3, of: 6 }), '3 of 6 right');
  assert.equal(small({ kind: 'homework', state: 'making' }), 'Being checked…');
  assert.equal(small({ state: 'making' }), 'Being made…');
  assert.equal(small({ state: 'failed' }), 'Didn’t work. Try again');
  assert.equal(small({ kind: 'homework', state: 'failed', ask: 'Take page 2.' }), 'We need another photo');
  assert.equal(small({ kind: 'quiz', state: 'failed', ask: 'We can’t see page 24.' }), 'We need a photo');
  assert.equal(small({ done: 2, of: 5 }), '2 of 5 done');
  assert.equal(small({ of: 5 }, true), 'New · 5 questions');
  assert.equal(small({ of: 1 }), '1 question');
  assert.equal(small({ right: 0, of: 5, done: 5 }), '0 of 5 right');
  assert.equal(small({ kind: 'homework', right: 0, of: 4, unsure: 4 }), 'We’re not sure yet'); // as its own page says
  assert.equal(small({ kind: 'homework', right: 0, of: 4, unsure: 3 }), '0 right · not sure about\u00a03');
  assert.equal(small({ kind: 'question' }, true), 'Question');
  assert.equal(small({ kind: 'question', state: 'making' }), 'Question');
  assert.equal(small({ kind: 'flashcards', cards: 10 }), '10 cards');
  assert.equal(small({ kind: 'story' }, true), 'New');
  assert.equal(small({ kind: 'story' }), '');
});

test('a test’s row has its own word, counts marks, and says whether it is being made or marked', () => {
  const row = (item) => ({
    kind: 'test',
    title: 'Acids and Bases',
    state: 'ready',
    questions: 12,
    at: at(22),
    ...item,
  });
  assert.equal(rowTitle(row(), NOW), 'Test: Acids and Bases');
  assert.equal(rowTitle(row({ title: '', serious: true }), NOW), 'Test'); // nothing else, not even the day
  assert.equal(rowSmall(row({ serious: true, right: 3, of: 9 })), '');
  assert.equal(rowSmall(row({ done: 0 }), { isNew: true }), 'New · 12 questions');
  assert.equal(rowSmall(row({ done: 5 })), '5 of 12 done');
  assert.equal(rowSmall(row({ right: 7, of: 13, unsure: 0, done: 12 })), '7 of 13 marks');
  assert.equal(rowSmall(row({ right: 13, of: 16, unsure: 1 })), '13 of 16 marks · not sure about\u00a01');
  assert.equal(rowSmall(row({ right: 0, of: 0, unsure: null })), 'We’re not sure yet');
  assert.equal(rowSmall(row({ right: 1, of: 1 })), '1 of 1 mark');
  assert.equal(rowSmall(row({ state: 'making' })), 'Being marked…');
  assert.equal(rowSmall(row({ state: 'making', questions: 0 })), 'Being made…');
  assert.equal(rowSmall(row({ state: 'failed', ask: 'Page 2.' })), 'We need another photo');
  assert.equal(rowSmall(row({ state: 'failed', ask: 'Page 24.', questions: null })), 'We need a photo');
  assert.equal(percentOf(row({ right: 7, of: 13, unsure: 0 })), 54);
  assert.equal(percentOf(row({ right: 13, of: 16, unsure: 1 })), null);
});

test('homework with gaps, or with answers nobody can read, never says that the others are wrong', () => {
  const small = (item) => rowSmall({ kind: 'homework', state: 'ready', unsure: 0, empty: 0, ...item });
  assert.equal(small({ right: 3, of: 8, empty: 4 }), '3 of 8 right · 4 not done yet'); // one is wrong
  assert.equal(small({ right: 3, of: 10, empty: 4, unsure: 2 }), '3 right · 4 not done yet');
  assert.equal(small({ right: 0, of: 5, empty: 3 }), '0 of 5 right · 3 not done yet');
  assert.equal(small({ right: 0, of: 5, empty: 5 }), 'No answers yet'); // as its own page says
  assert.equal(small({ right: 0, of: 5, empty: 3, unsure: 2 }), 'We’re not sure yet');
  assert.equal(small({ right: 3, of: 5, unsure: 2 }), '3 right · not sure about\u00a02');
  assert.equal(small({ right: 3, of: 5 }), '3 of 5 right');
});

test('a circle stands only where every question has an answer that could be marked', () => {
  const quiz = (item) => percentOf({ kind: 'quiz', state: 'ready', unsure: null, empty: null, ...item });
  const homework = (item) => percentOf({ kind: 'homework', state: 'ready', unsure: 0, empty: 0, ...item });
  assert.equal(quiz({ right: 4, of: 5 }), 80);
  assert.equal(quiz({ right: 2, of: 5, done: 1 }), 40); // finished, and begun again: the last result stays
  assert.equal(quiz({ right: null, of: 5, done: 3 }), null); // only begun
  assert.equal(quiz({ right: null, of: 5 }), null); // nobody opened it
  assert.equal(homework({ right: 9, of: 10 }), 90);
  assert.equal(homework({ right: 3, of: 10, empty: 4 }), null);
  assert.equal(percentOf({ kind: 'test', state: 'ready', right: 5, of: 13, empty: 1 }), 38); // no marks (D50)
  assert.equal(homework({ right: 3, of: 10, unsure: 2 }), null);
  assert.equal(homework({ right: 0, of: 4, unsure: 4 }), null);
  assert.equal(homework({ right: 3, of: 5, writing: true }), null);
  assert.equal(homework({ right: 3, of: 5, serious: true }), null);
  assert.equal(homework({ state: 'making', right: null, of: null }), null);
  assert.equal(homework({ state: 'failed', right: 3, of: 5 }), null);
  for (const kind of ['question', 'flashcards', 'story', 'mindmap', 'explanation'])
    assert.equal(percentOf({ kind, state: 'ready', right: null, of: null }), null);
});

test('100 per cent means all of them, 0 per cent none', () => {
  const share = (right, of) => percentOf({ kind: 'quiz', state: 'ready', right, of });
  assert.equal(share(5, 5), 100);
  assert.equal(share(0, 5), 0);
  assert.equal(share(199, 200), 99);
  assert.equal(share(999, 1000), 99);
  assert.equal(share(1, 400), 1);
  assert.equal(share(1, 3), 33);
  assert.equal(share(2, 3), 67);
});

test('a hard one is under 40 per cent, wherever that is asked', () => {
  assert.equal(isHard({ right: 2, of: 5 }), false);
  assert.equal(isHard({ right: 39, of: 100 }), true);
  assert.equal(isHard({ right: 0, of: 1 }), true);
  assert.equal(isHard({ right: null, of: 5 }), false); // nobody has done it yet
  assert.equal(isHard({ right: 0, of: 0 }), false);
});

test('a serious thing says nothing, and a piece of writing has no numbers', () => {
  const title = (item) => plain(rowTitle({ title: 'My weekend', at: at(22), ...item }, NOW));
  assert.equal(title({ kind: 'quiz', serious: true }), 'Homework');
  assert.equal(title({ kind: 'homework', writing: true }), 'Homework: My weekend');
  assert.equal(rowSmall({ kind: 'quiz', state: 'ready', serious: true, of: 5 }, { isNew: true }), '');
  assert.equal(rowSmall({ kind: 'homework', state: 'ready', writing: true, right: 0, of: 5 }), '');
  assert.equal(rowSmall({ kind: 'homework', state: 'ready', writing: true }, { isNew: true }), 'New');
  assert.equal(rowSmall({ kind: 'question', state: 'ready', serious: true }), 'Question');
});

test('rows are gathered under their days, newest first', () => {
  const rows = [
    { id: 1, at: at(22) },
    { id: 2, at: at(22) },
    { id: 3, at: at(21) },
  ];
  assert.deepEqual(
    byDay(rows, NOW).map(({ day, items }) => [plain(day), items.map((item) => item.id)]),
    [
      ['Yesterday', [1, 2]],
      ['Monday, 21 December', [3]],
    ]
  );
  assert.deepEqual(byDay([], NOW), []);
});

test('a right-to-left name is set apart, so that an English sentence stays in order', () => {
  assert.equal(isolated('Kai'), 'Kai');
  assert.equal(isolated('\u0645\u062D\u0645\u062F'), '\u2068\u0645\u062D\u0645\u062F\u2069');
});
