// Choosing on "Practise" (Phase 1.71's follow-up, design C6): what a parent can choose for a quiz and a test, what the page
// says about it, and the wish that's sent, also the same one again.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answersFor,
  cardProblems,
  choiceLine,
  countsWith,
  exampleFor,
  isEmpty,
  levelHint,
  LEVELS,
  MOST,
  OTHER,
  QUIZ_COUNTS,
  QUIZ_FULL,
  QUIZ_MOST,
  QUIZ_START,
  quizNow,
  TEST_FULL,
  testChoices,
  testNow,
  testProblems,
  testStart,
  tooMany,
} from '../src/areas/family/practise/choiceRules.js';
import { countTyped, levelTyped } from '../src/areas/family/practise/countTyped.js';
import { aboutNewest, wish, wishLike } from '../src/areas/family/practise/wishes.js';
import { itemPath } from '../src/areas/family/familyPaths.js';
import { YEARS } from '../src/areas/family/familyWords.js';
import { numberIn } from '../src/areas/family/numberIn.js';

const offered = (year) => answersFor(year).offered.map(({ value }) => value);

test('which kinds of answers are offered and ticked follows the school year', () => {
  for (const year of YEARS) {
    const small = ['Reception', 'Year 1', 'Year 2'].includes(year);
    const big = ['Year 10', 'Year 11', 'Year 12', 'Year 13'].includes(year);
    assert.deepEqual(offered(year), small ? ['pick', 'short'] : ['pick', 'short', 'long'], year);
    const ticked = small ? ['pick'] : big ? ['pick', 'short', 'long'] : ['pick', 'short'];
    assert.deepEqual(answersFor(year).ticked, ticked, year);
  }
  // A year that isn't on our list, or none, gets what most children get.
  for (const year of ['Grade 5', '', undefined]) assert.deepEqual(answersFor(year), answersFor('Year 4'));
});

test('the example over the field fits the school year', () => {
  const example = (year) => [year, exampleFor(year)];
  assert.deepEqual(
    ['Reception', 'Year 2', 'Year 3', 'Year 6', 'Year 7', 'Year 9', 'Year 10', 'Year 11', 'Year 12', 'Year 13'].map(
      example
    ),
    [
      ['Reception', 'adding up to 20'],
      ['Year 2', 'adding up to 20'],
      ['Year 3', 'the 7 times table'],
      ['Year 6', 'the 7 times table'],
      ['Year 7', 'percentages'],
      ['Year 9', 'percentages'],
      ['Year 10', 'quadratic equations'],
      ['Year 11', 'quadratic equations'],
      ['Year 12', 'acids and bases'],
      ['Year 13', 'acids and bases'],
    ]
  );
  assert.equal(exampleFor(undefined), 'the 7 times table');
});

test('a quiz starts with 5 normal questions, a test with 10 and the kinds of the year', () => {
  assert.deepEqual(quizNow(QUIZ_START), { count: 5, level: 'Standard' });
  assert.deepEqual(testNow(testStart('Reception'), ''), {
    count: 10,
    typed: '',
    level: 'Standard',
    answerKinds: ['pick'],
  });
  assert.deepEqual(testStart('Year 13').answerKinds, ['pick', 'short', 'long']);
});

test('for a child who gets tired quickly, 3 and 5 are chosen already, and she can choose more', () => {
  const child = { helps: ['tired'] };
  assert.equal(quizNow(QUIZ_START, '', child).count, 3);
  assert.equal(testNow(testStart('Year 4'), '', child).count, 5);
  assert.equal(quizNow({ ...QUIZ_START, count: 10 }, '', child).count, 10);
  assert.equal(quizNow(QUIZ_START, '7 questions on halves', child).count, 7);
  assert.equal(testNow({ ...testStart('Year 4'), count: 15 }, '', child).count, 15);
});

test('the line says what is chosen', () => {
  assert.equal(choiceLine(quizNow(QUIZ_START)), '5 questions, normal');
  assert.equal(choiceLine({ count: 1, level: 'Standard' }), '1 question, normal');
  assert.equal(choiceLine({ count: 10, level: 'Challenge' }), '10 questions, hard');
  assert.equal(choiceLine({ count: 3, level: 'Easy' }), '3 questions, easy');
});

test('under "How hard?" it says that the questions stay in the child’s year', () => {
  const hints = (year) => LEVELS.map(({ value }) => levelHint(value, year));
  assert.deepEqual(hints('Year 4'), [
    'Easier than usual, but still Year 4.',
    'Fits Year 4.',
    'Harder than usual, but still Year 4.',
  ]);
  assert.equal(levelHint('Standard', 'Reception'), 'Fits Reception.');
  assert.deepEqual(hints(''), ['Easier than usual.', 'Not too easy and not too hard.', 'Harder than usual.']);
  assert.equal(levelHint('Standard', '\u0633\u0627\u0644'), 'Fits \u2068\u0633\u0627\u0644\u2069.');
});

test('another number is one from 1 to 20, also in Arabic or Persian digits', () => {
  for (const [typed, number] of [
    ['12', 12],
    [' 7 ', 7],
    ['1', 1],
    ['20', 20],
    ['\u0661\u0662', 12],
    ['\u06F1\u06F5', 15],
    ['', null],
    ['0', null],
    ['21', null],
    ['1.5', null],
    ['-3', null],
    ['ten', null],
  ])
    assert.equal(numberIn(typed, MOST), number, typed);
});

// QA's 38 wordings (24 Dec 2026), and a few more that were wrong at first.
const COUNTED = [
  ['10 questions on acids, bases and buffers', 10],
  ['10 questions: acids, bases, buffers and transition metals', 10],
  ['ten questions about plants', 10],
  ['Twenty questions on the heart', 20],
  ['12 hard questions about rivers', 12],
  ['10 chemistry questions', 10],
  ['5 easy maths problems', 5],
  ['8 quick sums with money', 8],
  ['fractions, 10 questions', 10],
  ['fractions: 10 questions, please', 10],
  ['Give me 6 questions on the heart', 6],
  ['a test with twelve questions on plants', 12],
  ['Kai needs just 3 questions about the clock', 3],
  ['one question about volcanoes', 1],
  ['30 questions on verbs', 30],
  ['a quiz of 8 questions about plants', 8],
  ['Give me 8 hard multiple choice questions on the 7 times table', 8],
  ['Year 10 chemistry: 4 questions on acids', 4],
  ['a 7-question quiz', 7],
  ['acids (12 questions)', 12],
  ['twenty-five questions on acids', 99],
  ['one hundred questions', 99],
];
const NOT_COUNTED = [
  'the 7 times table',
  '7 times table questions',
  'Year 4 questions about plants',
  'year 10 questions on forces',
  'World War 2 questions',
  'Macbeth Act 3 questions',
  'GCSE maths paper 2 questions',
  'chapter 5 questions',
  '11 plus questions',
  '11 plus maths questions',
  '6 mark questions on photosynthesis',
  '6-mark questions',
  '3 digit sums',
  '2 step problems',
  'KS2 questions',
  'GCSE 9-1 questions',
  'question 10',
  'a question about plants',
  'questions 5 to 9 of the worksheet',
  '10 green bottles',
  'problems with 2 numbers',
  '0 questions',
  '',
  '2024 maths questions',
  'chapter 3 and 4 questions',
  'chapter 3 and some questions',
  'Year 10 maths questions',
  'two-digit multiplication questions',
  '11+ questions',
  'questions 1 to 10 on page 5',
  'in Year 4, maths questions',
  '5 plants and questions about them',
  'ten',
];
test('a number of questions in her own words counts, and nothing that only looks like one', () => {
  for (const [text, count] of COUNTED) assert.equal(countTyped(text), count, text);
  for (const text of NOT_COUNTED) assert.equal(countTyped(text), null, text);
});

test('"hard" and "easy" in her own words count, and nothing that only looks like it', () => {
  const said = {
    Challenge: [
      '12 hard questions on acids',
      'hard questions about rivers',
      'Give me 8 hard multiple choice questions on the 7 times table',
      '10 HARD chemistry questions',
      'fractions, some really hard sums',
      '5 harder questions',
      'Make a hard test about solving equations',
      'can we have a hard maths quiz',
      'a harder exam on acids',
    ],
    Easy: ['5 easy maths problems', 'easy questions please', 'acids: easier questions', 'an easy exam, please'],
    null: [
      'only the hard words',
      'fractions are hard, 10 questions',
      'not too hard questions',
      'no hard questions please',
      'please don’t make hard questions, hers aren’t hard questions',
      '5 easy questions and 5 hard questions',
      'the questions were hard',
      'hardly any questions',
      'he has a hard test tomorrow about acids',
      'fractions, after the hard exam',
      'not a hard test',
      'it’s hard to test',
      '',
    ],
  };
  for (const [level, texts] of Object.entries(said))
    for (const text of texts) assert.equal(String(levelTyped(text)), level, text);
});

test('the level she picked stays, whatever she writes, and the line says what counts', () => {
  const hard = '10 hard questions on acids';
  assert.equal(choiceLine(quizNow(QUIZ_START, hard)), '10 questions, hard');
  assert.equal(choiceLine(quizNow({ ...QUIZ_START, level: 'Standard' }, hard)), '10 questions, normal');
  assert.equal(choiceLine(quizNow(QUIZ_START)), '5 questions, normal', 'the topic above her words');
  const start = testStart('Year 9');
  assert.equal(testNow(start, hard).level, 'Challenge');
  assert.equal(testChoices(testNow({ ...start, count: 5 }, '12 easy questions')).level, 'Easy');
  assert.equal(testNow({ ...start, level: 'Easy' }, hard).level, 'Easy');
});

test('more than there is: the most is chosen, and a line says why', () => {
  const many = '12 questions on acids';
  assert.equal(quizNow(QUIZ_START, many).count, 10);
  assert.equal(tooMany(QUIZ_START, many, QUIZ_MOST, QUIZ_FULL), 'A quiz has up to 10 questions. A test can have 20.');
  assert.equal(tooMany({ count: 5 }, many, QUIZ_MOST, QUIZ_FULL), ''); // she picked one since
  assert.equal(tooMany(QUIZ_START, '10 questions', QUIZ_MOST, QUIZ_FULL), '');
  const start = testStart('Year 4');
  assert.equal(testNow(start, '30 questions on verbs').count, 20);
  assert.equal(tooMany(start, '30 questions on verbs', MOST, TEST_FULL), 'Up to 20.');
});

test('a number without a button of its own is one more, and it is chosen', () => {
  const values = (count) => countsWith(QUIZ_COUNTS, count).map(({ value }) => value);
  assert.deepEqual(values(5), [3, 5, 10]);
  assert.deepEqual(values(8), [3, 5, 10, 8]);
});

test('the number she picked stays, whatever she writes', () => {
  assert.equal(quizNow(QUIZ_START, '10 questions on acids').count, 10);
  assert.equal(quizNow({ ...QUIZ_START, count: 3 }, '10 questions on acids').count, 3);
  const start = testStart('Year 9');
  assert.equal(testNow(start, '15 questions on acids').count, 15);
  // A number without a button of its own stands in the field of "Other", where she can change it.
  const twelve = testNow(start, '12 questions on acids');
  assert.deepEqual([twelve.count, twelve.typed, testChoices(twelve).count], [OTHER, '12', 12]);
  assert.equal(testChoices(testNow({ ...start, count: OTHER, typed: '7' }, '12 questions on acids')).count, 7);
  assert.equal(testNow({ ...start, count: 5 }, '12 questions on acids').count, 5);
});

test('"Make the test" says what is missing, and only that', () => {
  const chosen = testNow(testStart('Year 4'), 'adding fractions');
  assert.deepEqual(testProblems(chosen), {});
  assert.deepEqual(cardProblems({ text: 'adding fractions', rows: [] }), {});
  assert.deepEqual(cardProblems({ text: ' ', rows: [] }), { topic: 'Write a few words, or add a photo.' });
  assert.deepEqual(testProblems({ ...chosen, count: OTHER, typed: '30', answerKinds: [] }), {
    count: 'Type a number from 1 to 20.',
    answerKinds: 'Tick at least one.',
  });
  assert.deepEqual(testProblems({ ...chosen, count: OTHER, typed: '12' }), {});
  assert.deepEqual(testProblems({ ...chosen, count: 15, typed: '30' }), {}, 'the typed number no longer counts');
});

test('a quiz is asked for as before, with the number and the level that were chosen', () => {
  const asBefore = {
    kind: 'quiz',
    count: 5,
    basis: 'topic',
    materialId: null,
    materialIds: [],
    topic: 'the 7 times table',
    focus: '',
    difficulty: 'Standard',
    madeFrom: 'section',
  };
  // One that names no number goes without it: making.js gives the child's usual one.
  const unnumbered = { ...asBefore };
  delete unnumbered.count;
  assert.deepEqual(wish({ kind: 'quiz', topic: ' the 7 times table ' }), unnumbered);
  const now = quizNow(QUIZ_START, 'the 7 times table');
  assert.deepEqual(wish({ kind: 'quiz', topic: 'the 7 times table', ...now }), asBefore);
  assert.deepEqual(wish({ kind: 'quiz', topic: 'the 7 times table', count: 10, level: 'Challenge' }), {
    ...asBefore,
    count: 10,
    difficulty: 'Challenge',
  });
  // Kinds of answers belong to a test only: the server refuses them for anything else.
  assert.ok(!('answerKinds' in wish({ kind: 'quiz', topic: 'x', answerKinds: ['pick'] })));
});

test('a test is asked for with its kinds of answers, always from easy to hard', () => {
  const chosen = {
    ...testStart('Year 4'),
    count: OTHER,
    typed: '12',
    level: 'Challenge',
    answerKinds: ['long', 'short'],
  };
  const asked = wish({ kind: 'test', topic: 'adding fractions', ...testChoices(chosen) });
  assert.equal(asked.kind, 'test');
  assert.equal(asked.count, 12);
  assert.equal(asked.difficulty, 'Challenge');
  assert.deepEqual(asked.answerKinds, ['short', 'long']);
  assert.ok(!('typed' in asked) && !('level' in asked));
});

test('"Make another one like this" takes everything over', () => {
  // As the server shows a test about a topic: without files it lists "None".
  const about = {
    id: 't1',
    kind: 'test',
    basis: 'topic',
    count: 12,
    difficulty: 'Challenge',
    answerKinds: ['short', 'long'],
    focus: '',
    settings: { topic: 'the chain rule' },
    title: 'The chain rule',
    materialId: null,
    materialIds: ['None'],
  };
  const same = { kind: 'test', count: 12, level: 'Challenge', answerKinds: ['short', 'long'], from: 't1' };
  assert.deepEqual(wishLike(about), wish({ ...same, topic: 'the chain rule' }));

  // From files: the files and the part of them, not the topic the AI found in them.
  const filed = { ...about, basis: 'materials', settings: {}, materialId: 'm1', materialIds: ['m1', 'm2'] };
  assert.deepEqual(
    wishLike({ ...filed, focus: 'only the hard words' }),
    wish({ ...same, materialIds: ['m1', 'm2'], focus: 'only the hard words' })
  );
  assert.deepEqual(wishLike({ ...filed, materialIds: undefined }).materialIds, ['m1']);
});

test('a quiz can be made again, too, and one from a talk by its title', () => {
  const quiz = { id: 'q1', kind: 'quiz', count: 3, difficulty: 'Easy', answerKinds: null, focus: 'halves' };
  const again = wishLike({ ...quiz, title: 'Adding fractions', basis: 'conversation', materialIds: [] });
  assert.deepEqual(
    again,
    wish({ kind: 'quiz', topic: 'Adding fractions', count: 3, level: 'Easy', focus: 'halves', from: 'q1' })
  );
  assert.equal(again.fromActivityId, 'q1');
  assert.ok(!('answerKinds' in again));
});

test('a press on the newest topic takes the files along that it comes from', () => {
  const home = {
    topic: 'The Battle of Hill Farm',
    hard: true,
    topicFrom: { activityId: 'a1', materialIds: ['m1', 'm2'] },
  };
  const asked = wish({ kind: 'quiz', ...aboutNewest(home), count: 5 });
  assert.deepEqual([asked.basis, asked.materialIds, asked.focus], ['materials', ['m1', 'm2'], home.topic]);
  assert.equal(asked.fromActivityId, 'a1');
  const typed = wish({ kind: 'story', ...aboutNewest({ ...home, topicFrom: { activityId: 'a1', materialIds: [] } }) });
  assert.deepEqual([typed.basis, typed.materialIds, typed.topic], ['topic', [], home.topic]);
  const before = wish({ kind: 'quiz', ...aboutNewest({ topic: 'Plants' }) }); // an answer from before
  assert.deepEqual([before.basis, before.topic, 'fromActivityId' in before], ['topic', 'Plants', false]);
  assert.equal(aboutNewest().topic, '', 'while Home is asked for');
});

// Chapters from "Books" or "Topics" (design C12): their ids in the wish, never fewer questions than parts.
test('chapters go with the wish, and a thing from them is made again from them', () => {
  const chosen = wish({ kind: 'quiz', chapters: ['b/energetics', 'b/kinetics'], count: 5 });
  assert.deepEqual([chosen.basis, chosen.topic, chosen.chapters], ['topic', '', ['b/energetics', 'b/kinetics']]);
  assert.ok(!('chapters' in wish({ kind: 'quiz', topic: 'acids' })));
  const made = {
    id: 'q2',
    kind: 'quiz',
    count: 4,
    difficulty: 'Standard',
    settings: { topic: '' },
    title: 'Energetics and Kinetics',
    materialIds: ['None'],
    sourceChapters: [{ id: 'b/energetics' }, { id: 'b/kinetics' }],
  };
  const again = wishLike(made);
  assert.deepEqual([again.chapters, again.topic, again.fromActivityId], [['b/energetics', 'b/kinetics'], '', 'q2']);
  const home = { topic: 'catalysts', topicFrom: { activityId: 'q2', materialIds: [], chapters: ['b/kinetics'] } };
  assert.deepEqual(wish({ kind: 'quiz', ...aboutNewest(home) }).chapters, ['b/kinetics']);
});

test('there are never fewer questions than chapters, and the files are one more part', () => {
  assert.equal(quizNow({ ...QUIZ_START, count: 3 }, '', undefined, 4).count, 4);
  assert.equal(quizNow({ ...QUIZ_START, count: 3 }, '', undefined, 3).count, 3);
  assert.equal(quizNow(QUIZ_START, '', undefined, 6).count, 6);
  const start = testStart('Year 13');
  const six = testNow({ ...start, count: 5 }, '', undefined, 6);
  assert.deepEqual([six.count, six.typed, testChoices(six).count], [OTHER, '6', 6]);
  assert.equal(testNow({ ...start, count: 10 }, '', undefined, 6).count, 10);
  assert.equal(testNow(start, '', undefined, 6).count, 10);
  assert.equal(isEmpty({ text: '', rows: [], chapters: [{}] }), false);
  assert.equal(isEmpty({ text: ' ', rows: [], chapters: [] }), true);
});

test('under "How hard?" it names the year of the chapters, or each of the two years', () => {
  assert.equal(levelHint('Challenge', 'Year 13', ['Year 11']), 'Harder than usual, but still Year 11.');
  assert.equal(levelHint('Standard', 'Year 13', ['Year 12', 'Year 13']), 'Fits each of the two years.');
  assert.equal(
    levelHint('Easy', 'Year 13', ['Year 9', 'Year 11', 'Year 13']),
    'Easier than usual, for each of the years.'
  );
});

test('a test has an address of its own', () => {
  assert.equal(itemPath('c1', 'test', 't1'), '/family/children/c1/tests/t1');
});
