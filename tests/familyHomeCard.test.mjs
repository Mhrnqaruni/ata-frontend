// The words of Home's card (Phase 1.71's follow-up, design C10): above what was, below what comes next, for every row of the
// design's table, with and without an AI's words, and for a child who gets nervous or tired.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepCard } from '../src/areas/family/home/cardWords.js';
import { stepTarget } from '../src/areas/family/home/nextStep.js';

const NOW = new Date(2026, 11, 23, 19, 0);
const day = (date) => new Date(2026, 11, date, 18, 0).toISOString();
const KAI = { displayName: 'Kai' };
const SAME = { topic: 'adding fractions with the same bottom number', words: '' };
const DIFFERENT = 'fractions with different bottom numbers';

// A step as the server sends it, with nothing said by an AI yet.
const step = (row, more = {}) => ({
  row,
  kind: 'quiz',
  activityId: 'a1',
  materialIds: ['m1'],
  title: 'Adding fractions',
  name: 'Adding fractions',
  at: day(23),
  marking: null,
  can: null,
  next: null,
  empty: null,
  ...more,
});
const homework = (row, more) => step(row, { kind: 'homework', name: 'Fractions', ...more });
const aTest = (row, more) => step(row, { kind: 'test', title: 'Plants', name: 'Plants', questions: 12, ...more });
const card = (one, child = KAI) => stepCard(one, child, NOW);
/** The card as its reader sees it: the circle or the picture, what was, what comes next, the button, and the last line. */
function read(one, child) {
  const { percent, kind, was, next, action, later, ai } = card(one, child);
  const place = (part) => part && [part.small, part.title, part.text];
  const last = [ai && 'AI', later && 'Later'].filter(Boolean).join(' · ');
  return [percent ?? kind, place(was), place(next), action?.words ?? '', last];
}
const PRACTISE = 'Practise this with Kai';
const MINUTES = 'About\u00a05\u00a0minutes'; // in one line
const FIVE = '5 questions, about\u00a05\u00a0minutes';

test('the same evening: well done, what went well, and tomorrow', () => {
  assert.deepEqual(read(step('today', { right: 4, of: 5, can: SAME, next: DIFFERENT })), [
    80,
    ['Today', 'Well done, Kai!', 'This went well: adding fractions with the same bottom number.'],
    ['Tomorrow', 'Fractions with different bottom numbers', FIVE],
    '',
    'AI',
  ]);
  const said = { topic: 'Fractions', words: 'Kai can add fractions with the same bottom number.' };
  assert.deepEqual(read(homework('today', { right: 6, of: 6, empty: 0, can: said })), [
    100,
    ['Today', 'Well done, Kai!', said.words],
    ['Tomorrow', 'Something a bit harder', MINUTES],
    '',
    'AI',
  ]);
  // Without words from an AI: today's sentences, and nobody else wrote them.
  assert.deepEqual(read(step('today', { right: 4, of: 5 })), [
    80,
    ['Today', 'Well done, Kai!', '4 of 5 were right.'],
    ['Tomorrow', 'Adding fractions, one more time', MINUTES],
    '',
    '',
  ]);
  const marks = aTest('today', { right: 14, of: 18 });
  assert.equal(card(marks).was.text, '14 of 18 marks.');
  assert.equal(card({ ...marks, right: 18 }).was.text, 'All 18 marks!');
  assert.deepEqual(read(homework('today', { writing: true })), [
    'homework',
    ['Done for today', 'Well done, Kai!', ''],
    null,
    '',
    '',
  ]);
});

test('what went well is a short sentence, and never what comes next', () => {
  const text = (can, more) => card(aTest('today', { right: 14, of: 18, can, ...more })).was.text;
  const long = 'Kai understands how water travels through stems and why plants need sunlight to make food.';
  assert.equal(text({ topic: 'How plants make food', words: long }), 'This went well: how plants make food.');
  assert.equal(
    text({ topic: 'Photosynthesis, and why a leaf in the shade is bigger', words: long }),
    '14 of 18 marks.'
  );
  const plants = { topic: 'Plants and light', words: 'Kai knows what plants need.' };
  assert.equal(text(plants, { next: 'plants and light' }), '14 of 18 marks.');
  assert.equal(text(plants, { next: 'plants and light in winter' }), '14 of 18 marks.');
  assert.equal(text(plants, { next: 'how roots take in water' }), 'Kai knows what plants need.');
  assert.equal(text({ topic: '', words: '' }), '14 of 18 marks.');
});

test('a hard day has kind words, and one example tomorrow', () => {
  const hard = step('today', { right: 1, of: 5, next: DIFFERENT });
  assert.deepEqual(read(hard), [
    20,
    ['Today', 'That was a hard one', 'Kai kept going to the end. That’s what counts.'],
    ['Tomorrow', 'One example, together', MINUTES],
    '',
    '',
  ]);
  const gaps = (empty) => card(aTest('today', { right: 4, of: 18, empty })).was.text;
  assert.deepEqual(
    [gaps(9), gaps(1), gaps(0)],
    ['9 have no answer.', '1 has no answer.', 'Kai kept going to the end. That’s what counts.']
  );
  assert.equal(card(step('today', { right: 2, of: 5 })).was.title, 'Well done, Kai!'); // 40 per cent
  // The parent hasn't said yet what we couldn't read: neither well done nor hard, and no circle.
  assert.deepEqual(read(aTest('today', { right: 3, of: 16, unsure: 2 })).slice(0, 2), [
    'test',
    ['Today', 'Test: plants', '3 of 16 marks so far.'],
  ]);
});

test('after homework: what it was, and what to practise next', () => {
  assert.deepEqual(read(homework('mistakes', { right: 3, of: 6, empty: 0, next: DIFFERENT })), [
    50,
    ['Today', 'Homework: fractions', '3 of 6 are right.'],
    ['Next', 'Fractions with different bottom numbers', FIVE],
    PRACTISE,
    'AI · Later',
  ]);
  assert.deepEqual(read(homework('mistakes', { right: 3, of: 6, name: '', at: day(22) })), [
    50,
    ['Yesterday', 'Homework', '3 of 6 are right.'],
    ['Next', 'Adding fractions', FIVE],
    PRACTISE,
    'Later',
  ]);
  assert.equal(card(homework('mistakes', { title: '' })).next.title, 'Practise together');
  // While something is open there's no circle, and the words say what is so.
  const open = (more) => read(homework('mistakes', { right: 3, of: 9, ...more })).slice(0, 2);
  const gaps = (words) => ['homework', ['Today', 'Homework: fractions', words]];
  assert.deepEqual(open({ empty: 4 }), gaps('3 right, 2 not right, 4 not done yet.')); // as the list says it
  assert.deepEqual(open({ empty: 6 }), gaps('3 right, 6 not done yet.'));
  assert.deepEqual(open({ right: 0, empty: 9 }), gaps('No answers yet.'));
  assert.deepEqual(open({ right: 0, unsure: 9 }), gaps('We’re not sure yet.'));
  assert.deepEqual(open({ unsure: 1 }), ['homework', ['Today', 'Homework: fractions', '3 of 9 are right so far.']]);
});

test('the next days: what it was, and today', () => {
  assert.deepEqual(read(step('again', { right: 4, of: 5, at: day(22), next: DIFFERENT })), [
    80,
    ['Yesterday', 'Adding fractions', '4 of 5 were right.'],
    ['Today', 'Fractions with different bottom numbers', FIVE],
    PRACTISE,
    'AI · Later',
  ]);
  const own = (row, more) => read(step(row, { right: 4, of: 5, at: day(20), ...more })).slice(1);
  const sunday = ['Sunday', 'Adding fractions', '4 of 5 were right.'];
  assert.deepEqual(own('again'), [sunday, ['Today', 'Adding fractions, one more time', FIVE], PRACTISE, 'Later']);
  assert.deepEqual(own('harder', { right: 5 }), [
    ['Sunday', 'Adding fractions', 'All 5 were right.'],
    ['Today', 'Something a bit harder', FIVE],
    PRACTISE,
    'Later',
  ]);
  assert.deepEqual(own('together', { right: 1 }), [
    ['Sunday', 'Adding fractions', '1 of 5 was right.'],
    ['Today', 'Look at adding fractions together', 'See another way to explain it.'],
    'See how',
    'Later',
  ]);
  // It gets old: a weekday, and from the seventh day on the date.
  const small = (at) => card(step('again', { at })).was.small;
  assert.deepEqual([small(day(17)), small(day(16)), small(undefined)], ['Thursday', '16\u00A0December', 'Earlier']);
  assert.equal(card(aTest('again', { right: 14, of: 18 })).was.title, 'Test: plants');
});

test('how hard the next quiz is', () => {
  const level = (row, more) => card(step(row, { of: 5, ...more })).action.level;
  assert.equal(level('mistakes', { right: 3 }), 'Standard');
  assert.equal(level('mistakes', { right: 1, next: DIFFERENT }), 'Easy');
  assert.equal(level('mistakes', { right: 2 }), 'Standard'); // 40 per cent, as under the result
  assert.equal(level('again', { right: 4, next: DIFFERENT }), 'Standard');
  assert.equal(level('together', { right: 1, next: DIFFERENT }), 'Easy');
  assert.equal(level('harder', { right: 5 }), 'Challenge');
  assert.equal(level('harder', { right: 5, next: 'multiplying fractions' }), 'Standard'); // a new topic
});

test('the same words above and below: only what comes next', () => {
  assert.deepEqual(read(homework('mistakes', { right: 3, of: 6, next: 'fractions' })).slice(1, 3), [
    null,
    ['Next', 'Fractions', FIVE],
  ]);
  const own = homework('mistakes', { right: 3, of: 6, name: 'Adding fractions' }); // without an AI's words
  assert.deepEqual(read(own).slice(1, 3), [null, ['Next', 'Adding fractions', FIVE]]);
  assert.notEqual(card(homework('mistakes', { right: 3, of: 6, next: DIFFERENT })).was, null);
  assert.notEqual(card(step('again', { right: 4, of: 5, name: '' })).was, null);
});

test('words that are too long make room for ours', () => {
  const next = 'adding fractions where one bottom number is a multiple of the other';
  assert.deepEqual(read(step('again', { right: 4, of: 5, next })).slice(2), [
    ['Today', 'Adding fractions, one more time', FIVE],
    PRACTISE,
    'Later',
  ]);
  const title = 'Fractions with different bottom numbers';
  assert.equal(card(step('again', { title })).next.title, 'One more time');
  assert.equal(card(step('together', { title: `${title} and more` })).next.title, 'Look at it together');
  // Two long titles would push the ways to help off the page, so the upper one says only what kind of work it was.
  const above = (more) => card(homework('mistakes', { name: 'Adding and taking away', ...more })).was.title;
  assert.equal(above({ next: 'multiplying fractions' }), 'Homework: adding and taking away');
  assert.equal(above({ next: DIFFERENT }), 'Homework');
  assert.equal(card(step('again', { name: title, next: DIFFERENT.replace('different', 'many') })).was.title, 'Quiz');
});

test('a test with an empty answer has its circle, as in the list', () => {
  assert.equal(card(aTest('today', { right: 5, of: 13, unsure: 0, empty: 1 })).percent, 38);
  assert.equal(card(aTest('today', { right: 5, of: 13, unsure: 2, empty: 1 })).percent, null);
  assert.equal(card(homework('today', { right: 5, of: 13, unsure: 0, empty: 1 })).percent, null);
});

test('a test has words of its own', () => {
  assert.deepEqual(read(aTest('paper')), [
    'test',
    ['On paper', 'Kai’s test: plants', 'Has Kai finished? Take a photo of every page.'],
    null,
    'Take the photos',
    'Later',
  ]);
  assert.deepEqual([card(aTest('paper')).action.act, card(aTest('paper')).action.photo], ['open', true]);
  assert.equal(card(aTest('paper', { name: '' })).was.title, 'Kai’s test');
  assert.deepEqual(read(aTest('goon', { done: 5 })), [
    'test',
    ['Not finished', 'Test: plants', '5 of 12 done.'],
    null,
    'Finish the test',
    'Later',
  ]);
  assert.deepEqual(read(aTest('goon', { done: 0 })).slice(1, 4), [
    ['Not finished', 'Test: plants', '12 questions wait for Kai.'],
    null,
    'Start the test',
  ]);
  assert.deepEqual(read(aTest('ready')).slice(1), [
    ['Ready', 'Kai’s test is ready', '12 questions about plants.'],
    null,
    'Look at it',
    '',
  ]);
  const marking = (row) => read(aTest(row, { marking: 'k1', materialIds: [], right: 5, of: 18 }));
  assert.deepEqual(marking('making').slice(0, 2), [
    'test', // never the circle of the time before
    ['Right now', 'We’re marking Kai’s test', 'About a minute. You can close the app, we don’t stop.'],
  ]);
  assert.deepEqual(marking('failed').slice(1), [
    ['', 'We couldn’t mark Kai’s test', 'Kai’s answers are safe.'],
    null,
    'Look at it',
    'Later',
  ]);
  assert.equal(card(aTest('failed', { marking: 'k1' })).action.act, 'open'); // "again" would make another test
  assert.deepEqual(marking('onemore').slice(1, 4), [
    ['', 'We need one more photo', 'We couldn’t find all the answers.'],
    null,
    'Add a photo',
  ]);
  assert.deepEqual(read(aTest('making')).slice(1, 2), [
    ['Right now', 'We’re making Kai’s test', 'About a minute. You can close the app, we don’t stop.'],
  ]);
  assert.equal(card(aTest('failed')).was.title, 'We couldn’t make Kai’s test');
  assert.equal(card(aTest('ready', { serious: true })).was.title, 'We’ve looked at Kai’s test');
});

test('what is being made, what is ready, and what went wrong', () => {
  assert.deepEqual(read(homework('making')), [
    'homework',
    ['Right now', 'We’re checking Kai’s homework', 'About 20 seconds. You can close the app, we don’t stop.'],
    null,
    'See how far we are',
    '',
  ]);
  assert.match(card(step('making')).was.text, /^About half a minute\./); // from a photo
  assert.match(card(step('making', { materialIds: [] })).was.text, /^About 20 seconds\./);
  assert.deepEqual(read(homework('ready', { right: 3, of: 6, empty: 0 })), [
    50,
    ['Ready', 'Kai’s homework is checked', '3 of 6 are right.'],
    null,
    'Look at it',
    '',
  ]);
  assert.deepEqual(read(step('ready', { questions: 5 })).slice(1), [
    ['Ready', 'Kai’s quiz is ready', '5 questions about adding fractions.'],
    null,
    'Start the quiz',
    '',
  ]);
  for (const [kind, readyTitle, readyText, failedTitle, makingTitle] of [
    ['quiz', 'quiz is ready', 'Some questions about times tables.', 'quiz', 'a quiz'],
    ['flashcards', 'cards are ready', 'Cards about times tables.', 'cards', 'cards'],
    ['story', 'story is ready', 'A story about times tables.', 'story', 'a story'],
    ['mindmap', 'mind map is ready', 'Everything about times tables on one page.', 'mind map', 'a mind map'],
  ]) {
    const made = (row) => card(step(row, { kind, title: 'Times tables' }));
    assert.deepEqual([made('ready').was.title, made('ready').was.text], [`Kai’s ${readyTitle}`, readyText]);
    assert.equal(made('failed').was.title, `We couldn’t make Kai’s ${failedTitle}`);
    assert.equal(made('making').was.title, `We’re making ${makingTitle} for Kai`);
    assert.deepEqual([made('ready').action.act, made('failed').action.act], ['open', 'again']);
  }
  assert.deepEqual(read(homework('failed')).slice(1), [
    ['', 'We couldn’t check Kai’s homework', 'Everything is still here.'],
    null,
    'Try again',
    'Later',
  ]);
  assert.equal(card(step('failed')).was.text, 'It’s not your fault.');
  assert.deepEqual(card(homework('onemore', { ask: 'Please add the second page.' })).was, {
    small: '',
    title: 'We need one more photo',
    text: 'Please add the second page.',
  });
  assert.equal(card(homework('onemore')).was.text, 'Take a photo of the next page.');
  // "page 24 of the book": nothing was photographed yet.
  const named = card(step('onemore', { materialIds: [], ask: 'We can’t see page 24.' })).was;
  assert.deepEqual([named.title, named.text], ['We need a photo of it', 'We can’t see page 24.']);
  assert.deepEqual(read(homework('gaps', { right: 4, of: 6, empty: 2, missing: ['5', '6'] })), [
    'homework',
    ['Next for Kai', 'Finish the homework', 'Numbers 5 and 6 have no answer yet.'],
    null,
    'Show me how',
    'Later',
  ]);
  assert.deepEqual(read(step('goon', { done: 2, questions: 5 })).slice(1), [
    ['Go on', 'Quiz: adding fractions', '2 of 5 done.'],
    null,
    'Go on',
    'Later',
  ]);
  assert.deepEqual(read(step('goon', { done: null, of: 5, name: '' })).slice(1, 4), [
    ['Go on', 'Kai’s quiz', '5 questions wait for Kai.'],
    null,
    'Start the quiz',
  ]);
  // Words that ask for help, and a piece of writing: no number, and no word about why.
  const quiet = (more) => read(homework('ready', { right: 1, of: 2, ...more })).slice(0, 2);
  assert.deepEqual(quiet({ writing: true }), ['homework', ['Ready', 'We read Kai’s homework', '']]);
  assert.deepEqual(quiet({ serious: true }), ['homework', ['Ready', 'We’ve looked at Kai’s homework', '']]);
  assert.deepEqual(quiet({ serious: true, kind: 'quiz' }), [
    'homework',
    ['Ready', 'We’ve looked at Kai’s homework', ''],
  ]);
});

test('one, none and all are said properly', () => {
  const ready = (more) => card(homework('ready', more)).was.text;
  assert.equal(ready({ right: 1, of: 6 }), '1 of 6 is right.');
  assert.equal(ready({ right: 6, of: 6 }), 'All 6 are right.');
  assert.equal(ready({ right: 0, of: 6 }), 'None of the 6 is right yet.');
  assert.equal(ready({ right: 1, of: 1 }), 'It is right.');
  assert.equal(ready({ right: 0, of: 1 }), 'It isn’t right yet.');
  assert.equal(ready({ right: 0, of: 4, unsure: 4 }), 'We’re not sure yet.');
  assert.equal(ready({ right: 0, of: 4, empty: 4 }), 'No answers yet.');
  assert.equal(ready({}), 'See what we found.');
  const missing = (numbers) => card(homework('gaps', { missing: numbers })).was.text;
  assert.equal(missing(['3']), 'Number 3 has no answer yet.');
  assert.equal(missing(['2', '4', '6']), 'Numbers 2, 4 and 6 have no answer yet.');
  assert.equal(missing(['1', '2', '3', '4', '5']), '5 questions have no answer yet.');
  assert.equal(missing(undefined), 'Some questions have no answer yet.');
  assert.equal(card(step('goon', { questions: 1 })).was.text, '1 question waits for Kai.');
  assert.equal(card(step('ready', { questions: 1 })).was.text, '1 question about adding fractions.');
  assert.equal(card(step('ready', { title: '', questions: 5 })).was.text, '5 questions for Kai.');
  // A name such as "Romans" keeps its capital in the middle of a sentence.
  assert.equal(card(step('ready', { title: 'The Romans', questions: 5 })).was.text, '5 questions about The Romans.');
});

test('what’s hard for the child: no minutes for a nervous one, fewer questions for one who gets tired', () => {
  const sizes = (helps) => {
    const next = (row, more) => card(step(row, { right: 4, of: 5, ...more }), { displayName: 'Kai', helps }).next.text;
    return [next('again', { next: DIFFERENT }), next('today'), next('today', { right: 1 })];
  };
  assert.deepEqual(sizes(undefined), [FIVE, MINUTES, MINUTES]);
  assert.deepEqual(sizes(['nervous']), ['5 questions', '', '']);
  assert.deepEqual(sizes(['tired']), [
    '3 questions, about\u00a03\u00a0minutes',
    'About\u00a03\u00a0minutes',
    'About\u00a03\u00a0minutes',
  ]);
  assert.deepEqual(sizes(['tired', 'nervous', 'writing']), ['3 questions', '', '']);
});

test('a name from right to left is set apart, also in the AI’s own sentence', () => {
  const sara = { displayName: 'سارة' };
  const can = { topic: 'Adding', words: 'سارة adds numbers up to 20.' };
  const one = card(homework('today', { right: 6, of: 6, can }), sara);
  assert.equal(one.was.title, 'Well done, \u2068سارة\u2069!');
  assert.equal(one.was.text, '\u2068سارة\u2069 adds numbers up to 20.');
  assert.equal(card(aTest('paper'), sara).was.title, '\u2068سارة\u2069’s test: plants');
});

test('a step from before today’s words, without the new fields, has today’s sentences', () => {
  const NEW = ['name', 'marking', 'can', 'next', 'empty'];
  const old = (row, more) =>
    read(Object.fromEntries(Object.entries(step(row, more)).filter(([field]) => !NEW.includes(field))));
  assert.deepEqual(old('mistakes', { kind: 'homework', right: 3, of: 6 }).slice(1), [
    null,
    ['Next', 'Adding fractions', FIVE],
    PRACTISE,
    'Later',
  ]);
  assert.deepEqual(old('goon', { done: 2, of: 5 })[1], ['Go on', 'Quiz: adding fractions', '2 of 5 done.']);
  assert.deepEqual(old('today', { right: 4, of: 5 })[2], ['Tomorrow', 'Adding fractions, one more time', MINUTES]);
});

test('the card’s quiz is made from the chapters of its thing, but not after all was right', () => {
  const made = (more) =>
    stepTarget(
      step('today', { materialIds: [], title: 'Kinetics', chapters: ['b/5'], ...more }),
      { act: 'quiz' },
      {
        childId: 'c1',
        home: { topic: 'kinetics' },
      }
    ).wish;
  const same = made({ right: 4, of: 5 });
  assert.deepEqual([same.chapters, same.topic, same.from], [['b/5'], '', 'a1']);
  const fresh = made({ right: 5, of: 5, next: DIFFERENT });
  assert.deepEqual([fresh.chapters, fresh.topic], [undefined, 'Fractions with different bottom numbers']);
});
