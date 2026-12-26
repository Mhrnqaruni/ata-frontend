// The papers to print (Phase 1.71's follow-up, C9): the room to write in, the pages, the file's name, and what the
// child's paper says of a result.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  biggestSize,
  fileName,
  hasBigLetters,
  isYoung,
  packed,
  printed,
  roomFor,
  sharedOut,
  withoutGap,
} from '../src/areas/family/paper/paperRules.js';
import { directionIn, directionOf, inOrder } from '../src/areas/family/ui/inSentence.js';
import { sheetOfHomework, sheetOfQuiz, sheetOfTest } from '../src/areas/family/paper/resultSheet.js';

const written = (text, marks, answer = 'x') => ({ kind: 'short', text, marks, answer });

test('room to write: by the marks, and by how long the answer is', () => {
  assert.deepEqual(roomFor({ kind: 'pick', text: 'Which part?', marks: 1, options: ['a', 'b'] }), { tick: true });
  assert.deepEqual(roomFor(written('What gas do plants give out?', 1, 'Oxygen')), { lines: 1 });
  assert.deepEqual(roomFor(written('How does the wind help?', 1, 'It carries their seeds to new places.')), {
    lines: 2,
  });
  assert.deepEqual(
    [2, 3, 4, 6].map((marks) => roomFor(written('Why are leaves green?', marks)).lines),
    [3, 5, 7, 7]
  );
});

test('"Name three parts" gets three numbered lines, and long ones two each', () => {
  assert.deepEqual(roomFor(written('Name three parts of a flower.', 3, 'petal, sepal, stamen')), { list: 3, lines: 1 });
  const reasons =
    'Edward promised him the throne. Harold swore an oath to him. He was a cousin of Edward the Confessor.';
  assert.deepEqual(roomFor(written('Give 3 reasons why William claimed the throne.', 3, reasons)), {
    list: 3,
    lines: 2,
  });
});

test('to work something out there is a squared field, and the place for what is sought', () => {
  assert.deepEqual(roomFor(written('… 100 g of $SO_3$. Calculate $K_c$ and give its units.', 3)), {
    squares: 10,
    sought: '$K_c$',
  });
  assert.deepEqual(roomFor(written('Solve $6x + 5 = 2x - 9$. Show your working.', 2)), { squares: 8, sought: '' });
  assert.deepEqual(roomFor(written('(a) Calculate the speed.\n(b) Calculate the energy.', 4)), {
    squares: 14,
    sought: null,
  });
  assert.deepEqual(roomFor(written('Work out 3 + 4.', 1, '7')), { lines: 1 });
});

test('the first school years write their numbers into boxes', () => {
  assert.deepEqual(['Reception', 'Year 2', 'Year 3', 'Grade 1', undefined].map(isYoung), [
    true,
    true,
    false,
    false,
    false,
  ]);
  assert.deepEqual(roomFor(written('3 + 4 = ?', 1, '7'), true), { box: true, after: true });
  assert.deepEqual(roomFor(written('How many apples now?', 1, '8'), true), { box: true, after: false });
  assert.deepEqual(roomFor(written('What do cows eat?', 1, 'grass'), true), { lines: 1 });
  assert.deepEqual(['3 + 4 = ?', '3 + 4 =', '3 + 4 = ___'].map(withoutGap), ['3 + 4 =', '3 + 4 =', '3 + 4 =']);
  // the AI's own box, inside a formula, behind one, or as a sign
  const drawn = ['$8 - 5 = \\square$', '$8 - 5 = \\square$.', '$$8 - 5 = \\Box$$', '8 - 5 = $\\square$', '8 - 5 = □'];
  for (const text of drawn) assert.deepEqual(roomFor(written(text, 1, '3'), true), { box: true, after: true }, text);
  assert.deepEqual(drawn.map(withoutGap), ['$8 - 5 =$', '$8 - 5 =$', '$$8 - 5 =$$', '8 - 5 =', '8 - 5 =']);
  assert.equal(roomFor(written('$\\square = 8 - 5$', 1, '3'), true).after, false); // the box stands under this one
});

test('big letters for the first school years, and where a parent ticked that small writing is hard to read', () => {
  assert.equal(hasBigLetters({ gradeLevel: 'Year 2' }), true);
  assert.equal(hasBigLetters({ gradeLevel: 'Year 3', helps: ['nervous'] }), false);
  assert.equal(hasBigLetters({ gradeLevel: 'Year 9', helps: ['writing'] }), true);
});

test('what is too tall for a page gets the biggest letters with which it fits, in a handful of looks', () => {
  const looks = [];
  const fits = (most) => (size) => looks.push(size) && size <= most;
  const size = biggestSize(fits(0.8), 0.5);
  assert.ok(size <= 0.8 && size > 0.78, `${size}`);
  assert.equal(looks.length, 6);
  assert.equal(biggestSize(fits(1), 0.5), 1);
  assert.equal(looks.length, 7); // what fits as it is needs one look
  assert.equal(biggestSize(fits(0.4), 0.5), 0.5); // never below `least`: Sheets sees to what's still too tall
});

test('one question alone on the last page moves onto the page before, with a little less air between them', () => {
  // the head, `count` questions of `height` px with 24 px of air, and the last words
  const shared = (count, height, head = 330) => {
    const rows = Array.from({ length: count }, (_, n) => ({ question: true, keep: n === count - 1 }));
    const heightsAt = (air) => [head, ...rows.map(() => height + 24 * air), 40];
    const { pages, air } = sharedOut([{}, ...rows, {}], heightsAt, 950);
    return { on: pages.map((page) => page.length), air };
  };
  assert.deepEqual(shared(5, 90), { on: [7], air: 1 }); // it fits as it is
  const five = shared(5, 100);
  assert.deepEqual(five.on, [7]);
  assert.ok(five.air < 0.67 && five.air > 0.63, `${five.air}`); // no closer than it takes
  assert.deepEqual(shared(5, 110), { on: [5, 2], air: 1 }); // a little less isn't enough: all stays as it is
  assert.deepEqual(shared(6, 110), { on: [5, 3], air: 1 }); // two on the last page aren't alone
  assert.deepEqual(
    sharedOut([{}, {}], () => [900, 900], 950),
    { pages: [[0], [1]], air: 1 }
  ); // a test to write on
});

test('no question is cut in two, and a heading stays with what follows it', () => {
  const plain = (count) => Array.from({ length: count }, () => ({}));
  assert.deepEqual(packed(plain(4), [400, 400, 400, 400], 900), [
    [0, 1],
    [2, 3],
  ]);
  assert.deepEqual(packed([{}, { keep: true }, { keep: true }, {}], [700, 50, 50, 200], 900), [[0], [1, 2, 3]]);
  assert.deepEqual(packed(plain(2), [1200, 100], 900), [[0], [1]]); // one that's too tall has a page of its own
  assert.deepEqual(packed([{ keep: true }], [100], 900), [[0]]);
});

test('a file has a name that every computer takes, in every alphabet', () => {
  const at = new Date(2026, 11, 24, 0, 30).toISOString(); // half past midnight at home is still that day
  const named = (name, topic) => fileName(name, 'test', topic, at);
  assert.equal(named('Kai', 'plants'), 'Kai-test-plants-2026-12-24.pdf');
  assert.equal(named('سارة', 'الكسور'), 'سارة-test-الكسور-2026-12-24.pdf');
  assert.equal(named('Łucja', 'x²/2'), 'Łucja-test-x2-2-2026-12-24.pdf');
  assert.equal(named('Kai', 'H₂SO₄ and ½'), 'Kai-test-H2SO4-and-1-2-2026-12-24.pdf');
  assert.equal(named('Anne-Marie O’Neil', 'Why?'), 'Anne-Marie-O-Neil-test-Why-2026-12-24.pdf');
  assert.equal(named('अनिका', 'हिन्दी'), 'अनिका-test-हिन्दी-2026-12-24.pdf');
  assert.equal(named('Kai', ''), 'Kai-test-2026-12-24.pdf');
  assert.equal(named('Kai', 'a'.repeat(39) + ' bcd'), `Kai-test-${'a'.repeat(39)}-2026-12-24.pdf`);
  const long = 'How plants grow and what they need in the first weeks';
  assert.equal(named('Kai', long), 'Kai-test-How-plants-grow-and-what-they-need-in-2026-12-24.pdf');
});

test('on paper quotes are curly, but not in a formula, and never for inches', () => {
  assert.equal(printed('Say "half" of it.'), 'Say “half” of it.');
  assert.equal(printed("It's the plants' food. Don't stop."), 'It’s the plants’ food. Don’t stop.');
  assert.equal(printed('A line of 5" and one of 6\''), 'A line of 5" and one of 6\'');
  assert.equal(printed("Find $f'(x)$ of \"it\", it's $g'(2)$"), "Find $f'(x)$ of “it”, it’s $g'(2)$");
});

test('an English sentence stays English with a name in Persian letters in front', () => {
  assert.equal(directionOf('سارة, you know the roots.'), 'ltr');
  assert.equal(directionOf('سارة, 3 or 4?'), 'ltr'); // words count, not letters
  assert.equal(directionOf('ما هو photosynthesis؟'), 'rtl');
  assert.equal(directionOf('ما هو ناتج $\\frac{3}{8} + \\frac{1}{8}$ ؟'), 'rtl');
  assert.equal(directionOf('3 + 4 = ?'), 'ltr');
  assert.equal(printed('سارة, 3 of 5 are right.'), '\u2068سارة\u2069, 3 of 5 are right.');
  assert.equal(printed('كم عدد أجزاء النبات؟'), 'كم عدد أجزاء النبات؟');
  // a formula draws its own way
  assert.equal(inOrder('Look at it, سارة: $\\text{سارة}$'), 'Look at it, \u2068سارة\u2069: $\\text{سارة}$');
});

test('a line of the talk runs as its words do, whatever letters its formulas have', () => {
  const text = (value) => ({ type: 'text', value });
  const formula = { type: 'element', properties: { className: ['katex'] }, children: [text('x + y = zabcdefghijkl')] };
  const line = (...children) => ({ type: 'element', tagName: 'p', properties: {}, children });
  assert.equal(directionIn(line(text('سارة, you know '), line(text('the roots.')))), 'ltr');
  assert.equal(directionIn(line(text('ما هو ناتج '), formula)), 'rtl');
  assert.equal(directionIn(line(formula)), 'ltr');
});

const KAI = { displayName: 'Kai', gradeLevel: 'Year 4' };
const AT = '2026-12-24T10:00:00Z';

/** A marked test: `rows` are [kind, marks, got, what came back] for each question. */
function marked(rows, words = {}) {
  const questions = rows.map(([kind, marks], n) => ({
    id: `q${n}`,
    kind,
    marks,
    text: `Question ${n}`,
    options: kind === 'pick' ? ['one', 'two'] : [],
    correctIndex: 1,
    answer: 'the key',
    explanation: 'So.',
    points: [],
  }));
  const came = rows.map(([, , got, more = {}], n) => ({
    id: `q${n}`,
    answer: null,
    why: 'Kai forgot it.',
    got,
    ...more,
  }));
  const counted = rows.filter(([, , got]) => typeof got === 'number');
  const sum = (of) => counted.reduce((all, row) => all + row[of], 0);
  const open = rows.filter(([, , got]) => got === null).length;
  const result = { right: sum(2), of: sum(1), open, out: 0, say: 'For the parent only', questions: came, ...words };
  return { test: { id: 't', title: 'plants', result: { questions } }, marking: { createdAt: AT }, result };
}
const wrote = (text) => ({ answer: { text } });

test('the paper of a test has the marks of its page, and a sign for each', () => {
  const state = marked(
    [
      ['pick', 1, 1, { answer: { pick: 1 } }],
      ['short', 3, 2, wrote('petal, stem')],
      ['short', 1, 0, wrote('carbon')],
      ['short', 1, 0],
      ['short', 2, 2, { ...wrote('mine'), byParent: true }],
    ],
    { forChild: 'You know the roots.', canTopic: 'Roots', hardTopic: 'Light' }
  );
  const sheet = sheetOfTest(state, KAI);
  assert.deepEqual([sheet.title, sheet.count, sheet.percent], ['Well done, Kai!', '5 of 8 marks', 63]);
  assert.deepEqual([sheet.forChild, sheet.can, sheet.next], ['You know the roots.', 'Roots', 'Light']);
  assert.deepEqual(
    sheet.rows.map(({ sign, mark, picked, wrote: words, answer, why }) => [sign, mark, picked, words, answer, why]),
    [
      ['right', '1 of 1', true, 'two', '', ''],
      ['part', '2 of 3', false, 'petal, stem', 'the key', 'So.'],
      ['not', '0 of 1', false, 'carbon', 'the key', 'So.'],
      ['none', '0 of 1', false, '', 'the key', 'So.'],
      ['right', '2 of 2', false, 'mine', '', ''], // the parent put it right
    ]
  );
  assert.ok(!/For the parent only|Kai forgot it/.test(JSON.stringify(sheet))); // nothing about the child
});

test('what isn’t sure yet is neither right nor wrong on paper, and there’s no circle', () => {
  const sheet = sheetOfTest(
    marked([
      ['short', 2, 2, wrote('a')],
      ['short', 1, null, wrote('b')],
    ]),
    KAI
  );
  assert.equal(sheet.percent, null);
  assert.deepEqual([sheet.rows[1].mark, sheet.rows[1].sign, sheet.rows[1].answer], ['Not marked yet', '', '']);
  assert.ok(!JSON.stringify(sheet).includes('the key'));
});

test('where our own answer may be wrong, the child reads neither it nor its reason', () => {
  const { rows } = sheetOfTest(marked([['short', 1, 0, { ...wrote('a'), ours: true, byParent: true }]]), KAI);
  assert.deepEqual([rows[0].mark, rows[0].answer, rows[0].why], ['0 of 1', '', '']);
});

test('after a hard one the title only says what’s true', () => {
  const title = (...rows) => sheetOfTest(marked(rows), KAI).title;
  assert.equal(title(['short', 5, 2, wrote('a')]), 'Well done, Kai!'); // 40 per cent
  assert.equal(title(['short', 5, 1, wrote('a')]), 'You did it to the end, Kai!');
  assert.equal(title(['short', 5, 1, wrote('a')], ['short', 1, 0]), 'That was a hard one, Kai.');
});

test('the paper of a quiz: what was picked, and a sentence that’s always true', () => {
  const questions = ['a', 'b'].map((id) => ({
    id,
    text: id,
    options: ['one', 'two'],
    correctIndex: 1,
    explanation: 'So.',
  }));
  const activity = { title: 'plants', result: { questions } };
  const sheet = (a, b, score) =>
    sheetOfQuiz({ activity, attempt: { answers: { a, b }, score, total: 2, createdAt: AT }, child: KAI });
  const half = sheet(1, 0, 1);
  assert.deepEqual([half.title, half.count, half.percent], ['Well done, Kai!', '1 of 2 is right', 50]);
  assert.deepEqual([half.rows[0].answer, half.rows[0].why], ['', '']);
  assert.deepEqual([half.rows[1].wrote, half.rows[1].answer, half.rows[1].why], ['one', 'two', 'So.']);
  assert.match(half.forChild, /look again at the ones that were hard/);
  assert.match(sheet(1, 1, 2).forChild, /You got every question right/);
  assert.equal(sheet(0, 0, 0).count, 'None of the 2 is right yet.');
});

test('the paper of homework: none before an answer is marked, and a text has no marks', () => {
  const check = (judgement, studentAnswer) => ({
    judgement,
    studentAnswer,
    question: 'q',
    expectedAnswer: 'key',
    feedback: 'Kai forgot it.',
    say: judgement === 'correct' ? '' : '"You have 3, and 2 more. How many is that?"',
  });
  const sheet = (checks, more = {}) =>
    sheetOfHomework({ title: 'sums', createdAt: AT, result: { checks, ...more } }, KAI);
  assert.equal(sheet([check('needs_work', ''), check('needs_work', '')]), null);
  assert.equal(sheet([]), null);
  assert.equal(sheet([check('uncertain', '1'), check('needs_work', '')]), null); // "Well done, Kai!" about nothing
  const mixed = sheet([
    check('correct', '1'),
    check('needs_work', '2'),
    check('needs_work', ''),
    check('uncertain', '4'),
  ]);
  assert.deepEqual(
    mixed.rows.map(({ sign, mark, answer, why }) => [sign, mark, answer, why]),
    [
      ['right', 'Right', '', ''],
      ['not', 'Not right', '', 'You have 3, and 2 more. How many is that?'], // one is still to do: no right answers yet
      ['none', 'No answer yet', '', 'You have 3, and 2 more. How many is that?'],
      ['', 'Not marked yet', '', ''],
    ]
  );
  assert.deepEqual(
    mixed.rows.map(({ nothing }) => nothing), // "No answer yet" stands at the right already
    ['', '', '', 'We couldn’t read it.']
  );
  assert.equal(mixed.percent, null);
  assert.equal(mixed.count, '1 right, 1 not done yet');
  assert.equal(sheet([check('correct', '1'), check('needs_work', '2')]).rows[1].answer, 'key');
  const photos = sheet([1, 2].map((photo) => ({ ...check('correct', '1'), photo })));
  assert.deepEqual(
    photos.rows.map((row) => row.sheet),
    ['Photo 1', 'Photo 2']
  );
  const text = sheet([check('needs_work', 'We goed')], { writing: true });
  assert.deepEqual([text.title, text.count, text.heading], ['Well done, Kai!', '', 'Look at this again']);
  assert.deepEqual([text.rows[0].mark, text.rows[0].better, text.rows[0].answer], ['', true, 'key']);
});

test('a right answer by luck: the child learns it, but nothing under a mark that a parent set', () => {
  const luck = 'The answer is right. Crossing out the 6s was luck, though.';
  const why = (feedback, more) => {
    const checks = [
      { judgement: 'correct', studentAnswer: '1/4', question: 'q', expectedAnswer: '1/4', feedback, ...more },
    ];
    return sheetOfHomework({ title: 'sums', createdAt: AT, result: { checks } }, KAI).rows[0].why;
  };
  assert.equal(why(luck), luck);
  assert.equal(why('This one is right.'), '');
  assert.equal(why(undefined), '');
  assert.equal(why('Right, but your learner skipped a step.'), ''); // "Kai skipped a step" speaks about the child
  assert.equal(why('Forgot to multiply 2 by 3 as well.', { aiJudgement: 'needs_work' }), ''); // counted as right by a parent
});
