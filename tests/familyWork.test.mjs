// The words of what was made or asked for a child (Phase 1.71, design B9, K17): titles that say what it's about, the line
// that says what's true, whether it waits for somebody, and the day each stands under.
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
  openWords,
  percentOf,
  rowOf,
  rowTitle,
  shortDate,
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
  assert.equal(plain(shortDate(at(22), NOW)), '22 Dec');
  assert.equal(plain(shortDate(at(3, 4), NOW)), '3 May');
  assert.equal(plain(shortDate(at(3, 8, 2025), NOW)), '3 Sep 2025');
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

/** A row as [its sign, its words, their tone, its button], without what isn't there. */
const said = (item, isNew) => {
  const { look, news, words, tone, press } = rowOf({ kind: 'quiz', state: 'ready', ...item }, { isNew });
  return [look, news, plain(words), tone, press].filter(Boolean);
};

test('what waits for somebody has an empty circle or "!", sand words and a button', () => {
  const open = (item) => said({ finished: false, of: 8, ...item });
  assert.deepEqual(open({}), ['open', 'Not started', 'need', 'Start']);
  assert.deepEqual(open({ done: 0, new: true }), ['open', 'Not started', 'need', 'Start']); // it says that it's new
  assert.deepEqual(open({ done: 3 }), ['open', '3 of 8 done', 'need', 'Go on']);
  const aTest = { kind: 'test', of: null, questions: 12 };
  assert.deepEqual(open(aTest), ['open', 'Not started', 'need', 'Start']);
  assert.deepEqual(open({ ...aTest, done: 5 }), ['open', '5 of 12 done', 'need', 'Go on']);
  assert.deepEqual(open({ ...aTest, paper: true }), ['open', 'On paper', 'need', 'Add']);
  const failed = (item) => said({ state: 'failed', finished: false, ...item });
  assert.deepEqual(failed({ kind: 'homework', ask: 'Page 2.' }), ['need', 'We need another photo', 'need', 'Add']);
  assert.deepEqual(failed({ ask: 'We can’t see page 24.' }), ['need', 'We need a photo', 'need', 'Add']);
  for (const kind of ['quiz', 'homework', 'story', 'question'])
    assert.deepEqual(failed({ kind }), ['need', 'It didn’t work', 'need', 'Try again']);
});

test('what is being made turns, and nobody has to do anything', () => {
  const making = (item) => said({ state: 'making', finished: false, ...item });
  assert.deepEqual(making({}), ['turns', 'We’re making it…']);
  assert.deepEqual(making({ kind: 'story' }), ['turns', 'We’re making it…']);
  assert.deepEqual(making({ kind: 'homework' }), ['turns', 'We’re checking it…']);
  assert.deepEqual(making({ kind: 'question' }), ['Question']);
});

test('what is finished says how it went', () => {
  assert.deepEqual(said({ kind: 'homework', right: 3, of: 6 }), ['3 of 6 right', 'some']);
  assert.deepEqual(said({ kind: 'homework', right: 3, of: 6 }, true), ['New result', '3 of 6 right', 'some']);
  assert.deepEqual(said({ right: 5, of: 5, done: 5 }), ['5 of 5 right', 'all']);
  assert.deepEqual(said({ right: 0, of: 5, done: 5 }), ['0 of 5 right', 'some']);
  assert.deepEqual(said({ right: 4, of: 5, done: 1, finished: true }), ['4 of 5 right', 'some']); // begun again
  assert.deepEqual(said({ kind: 'question' }, true), ['Question']);
  assert.deepEqual(said({ kind: 'flashcards', cards: 10 }), ['10 cards']);
  assert.deepEqual(said({ kind: 'flashcards', cards: 1 }, true), ['New', '1 card']);
  assert.deepEqual(said({ kind: 'story' }, true), ['New']);
  assert.deepEqual(said({ kind: 'story' }), []);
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
  const words = (item) => plain(rowOf(row(item)).words);
  assert.equal(words({ serious: true, right: 3, of: 9 }), '');
  assert.equal(words({ right: 7, of: 13, unsure: 0, done: 12 }), '7 of 13 marks');
  assert.equal(words({ right: 13, of: 16, unsure: 1 }), '13 of 16 marks, not sure about 1');
  assert.equal(words({ right: 0, of: 0, unsure: null }), 'We’re not sure yet');
  assert.equal(words({ right: 1, of: 1 }), '1 of 1 mark');
  assert.equal(words({ state: 'making' }), 'We’re marking it…');
  assert.equal(words({ state: 'making', questions: 0 }), 'We’re making it…');
  assert.equal(words({ state: 'failed', ask: 'Page 2.' }), 'We need another photo');
  assert.equal(words({ state: 'failed', ask: 'Page 24.', questions: null }), 'We need a photo');
  assert.equal(percentOf(row({ right: 7, of: 13, unsure: 0 })), 54);
  assert.equal(percentOf(row({ right: 13, of: 16, unsure: 1 })), null);
});

test('homework with gaps, or with answers nobody can read, says parts that add up', () => {
  const open = (right, of, empty = 0, unsure = 0) => {
    const words = plain(openWords({ right, of, empty, unsure }));
    assert.equal(plain(rowOf({ kind: 'homework', state: 'ready', right, of, empty, unsure }).words), words);
    const count = (words.match(/\d+/g) ?? []).reduce((sum, one) => sum + Number(one), 0);
    if (count) assert.equal(count, of, words);
    return words;
  };
  assert.equal(open(8, 10, 2), '8 right, 2 not done yet');
  assert.equal(open(5, 10, 2), '5 right, 3 not right, 2 not done yet');
  assert.equal(open(6, 8, 0, 2), '6 right, not sure about 2');
  assert.equal(open(3, 10, 4, 2), '3 right, 1 not right, 4 not done yet, not sure about 2');
  assert.equal(open(0, 5, 3), '2 not right, 3 not done yet');
  assert.equal(open(0, 5, 5), 'No answers yet'); // as its own page says
  assert.equal(open(0, 4, 0, 4), 'We’re not sure yet');
  assert.equal(open(0, 5, 3, 2), 'We’re not sure yet');
  assert.equal(openWords({ right: 3, of: 5, unsure: 0, empty: null }), ''); // nothing is open
});

test('homework that lacks a page asks for one more photo, as its own page does', () => {
  const item = { kind: 'homework', finished: true, right: 0, of: 8, unsure: 8, needsPage: true };
  assert.deepEqual(said(item, true), ['need', 'We need one more photo', 'need', 'Add']);
  assert.deepEqual(said({ ...item, unsure: 6, empty: 2 }), ['need', 'We need one more photo', 'need', 'Add']);
  assert.deepEqual(said({ ...item, needsPage: false }), ['We’re not sure yet', 'some']);
  // With marks its page's title counts them, and so does the row.
  assert.deepEqual(said({ ...item, right: 6, unsure: 2 }), ['6 right, not sure about 2', 'some']);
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
  assert.deepEqual(said({ serious: true, of: 5 }, true), []);
  assert.deepEqual(said({ kind: 'homework', writing: true, right: 0, of: 5 }), []);
  assert.deepEqual(said({ kind: 'homework', writing: true }, true), ['New result']);
  assert.deepEqual(said({ kind: 'question', serious: true }), ['Question']);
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
