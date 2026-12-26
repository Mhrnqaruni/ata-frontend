// What the result of a child's test shows, and when (Phase 1.71's follow-up, design C7): every case of resultRules.js.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  askedOf,
  cardOf,
  eachChapter,
  fieldsOf,
  gotWords,
  headOfTest,
  lastTime,
  noteOf,
  pointWords,
  testView,
} from '../src/areas/family/test/resultRules.js';

// [marks, got, more]: the questions of a test, as the server sends them after the marking.
function state(list, more = {}) {
  const numbers = list.filter(([, got]) => typeof got === 'number');
  const sum = (at) => numbers.reduce((all, one) => all + one[at], 0);
  const made = (n, marks) => ({
    id: `q${n}`,
    kind: 'short',
    text: `Question ${n}?`,
    marks,
    answer: 'Oxygen',
    points: Array.from({ length: marks }, (_, p) => `Point ${p + 1}`),
    explanation: 'Plants give it out.',
    skill: `skill ${n}`,
  });
  return {
    test: {
      id: 't1',
      title: 'Plants',
      materialIds: ['m1'],
      result: { questions: list.map(([marks], n) => made(n + 1, marks)) },
    },
    result: {
      right: sum(1),
      of: sum(0),
      open: list.filter(([, got]) => got === null).length,
      out: list.filter(([, got]) => got === 'out').length,
      canTopic: 'Roots',
      can: 'Kai knows roots.',
      hardTopic: 'Leaves',
      hard: 'Kai mixes up two gases.',
      say: '“What gas is it?”\n“Yes!”',
      ...more,
      questions: list.map(([, got, extra], n) => ({
        id: `q${n + 1}`,
        answer: { pick: null, text: 'carbon', unread: false },
        why: '',
        ours: false,
        byParent: false,
        got,
        ...extra,
      })),
    },
  };
}
const view = (list, more) => testView(state(list, more), 'Kai');

test('the older result on the page of a new try is its row in the list, without a number when it was serious', () => {
  const of = (result, serious = false) => lastTime({ marking: { serious }, result });
  const row = (percent, words, tone = 'some') => ({ percent, news: '', words, tone });
  assert.deepEqual(of({ right: 5, of: 6, open: 0 }), row(83, '5 of 6 marks'));
  assert.deepEqual(of({ right: 6, of: 6, open: 0 }), row(100, '6 of 6 marks', 'all'));
  assert.deepEqual(of({ right: 5, of: 6, open: 1 }), row(null, '5 of 6 marks, not sure about\u00a01'));
  assert.deepEqual(of({ right: 0, of: 0, open: 3 }), row(null, 'We’re not sure yet'));
  for (const result of [null, { right: 5, of: 6, open: 0 }])
    assert.deepEqual(of(result, true), { percent: null, words: 'Please read this first' });
});

test('the title and the circle: all of it, a number, and a kind one under 40 %', () => {
  const head = (right, of, open = 0, out = 0) => {
    const { title, percent, lines } = headOfTest({ right, of, open, out });
    return [title, percent, lines.filter(Boolean)];
  };
  assert.deepEqual(head(18, 18), ['All 18 marks!', 100, []]);
  assert.deepEqual(head(14, 18), ['14 of 18 marks', 78, []]);
  assert.deepEqual(head(3, 20), ['This was a hard one', 15, ['3 of 20 marks']]);
  assert.deepEqual(head(0, 20), ['This was a hard one', 0, ['No marks this time']]);
  assert.deepEqual(head(13, 16, 1), ['13 of 16 marks so far', null, []]);
  assert.deepEqual(head(1, 9, 1), ['1 of 9 marks so far', null, []]); // too early for "a hard one"
  assert.deepEqual(head(0, 0, 3), ['We’re not sure yet', null, []]);
  assert.deepEqual(head(13, 16, 0, 1), ['13 of 16 marks', 81, ['1 left out']]);
  assert.deepEqual(head(0, 0, 0, 2), ['No marks this time', null, ['2 left out']]);
  assert.deepEqual(
    [head(1, 1)[0], head(2, 2)[0], head(1, 1, 1)[0]],
    ['It’s right!', 'Both marks!', '1 of 1 mark so far']
  );
});

test('each question’s marks in words, and what the parent said about it', () => {
  const rows = view([
    [2, 2],
    [3, 2],
    [1, 0],
    [2, null],
    [1, 'out', { byParent: true }],
    [2, 2, { byParent: true }],
    [2, 1, { byParent: true }],
    [2, 0, { byParent: true }],
  ]).rows;
  assert.deepEqual(
    rows.map((row) => row.state),
    ['all', 'some', 'none', 'open', 'out', 'all', 'some', 'none']
  );
  assert.deepEqual(rows.slice(0, 5).map(gotWords), ['2 of 2', '2 of 3', '0 of 1', 'You decide', 'Left out']);
  assert.deepEqual(
    rows.slice(3).map((row) => row.said),
    [
      '',
      'You left this out.',
      'You counted this as right.',
      'You gave this 1 of 2 marks.',
      'You counted this as not right.',
    ]
  );
});

test('what to do next follows the marks, and goes with the last mistake', () => {
  const some = view([
    [2, 2],
    [2, 1],
  ]);
  assert.equal(some.next, 'practise');
  assert.deepEqual(
    some.cards.map((card) => card.kind),
    ['can', 'more']
  );
  assert.deepEqual(some.practise, {
    kind: 'quiz',
    materialIds: ['m1'],
    topic: 'Plants',
    focus: 'Leaves. Kai mixes up two gases.',
    level: 'Standard',
    from: 't1',
  });
  // After the parent's word the server has emptied its sentences: the skills of what was lost stay.
  assert.equal(
    view(
      [
        [1, 0],
        [1, 0],
        [3, 3],
      ],
      { hardTopic: '', hard: '', say: '' }
    ).practise.focus,
    'skill 1; skill 2'
  );
  const low = view([
    [4, 1],
    [1, 0],
  ]);
  assert.deepEqual([low.next, low.practise.level], ['explain', 'Easy']);
  const all = view([[2, 2, { byParent: true }]], { hardTopic: '', hard: '', say: '' });
  assert.deepEqual([all.next, all.harder.level, all.say], ['harder', 'Challenge', []]);
  assert.deepEqual(
    all.cards.map((card) => card.kind),
    ['can']
  );
  const waiting = view([
    [2, 2],
    [2, null],
  ]);
  assert.deepEqual([waiting.next, waiting.open.map((row) => row.number)], ['', [2]]);
});

test('an answer is what was written or picked; our own mistake keeps our explanation out', () => {
  const made = state([
    [1, 0],
    [1, 1, { ours: true }],
    [1, null, { answer: { unread: true } }],
    [1, 0, { answer: null }],
  ]);
  Object.assign(made.test.result.questions[0], { kind: 'pick', options: ['Oxygen', 'Carbon'], correctIndex: 0 });
  made.result.questions[0].answer = { pick: 1 };
  const [picked, ours, unread, empty] = testView(made, 'Kai').rows;
  assert.deepEqual([picked.wrote, picked.answer, picked.why], ['Carbon', 'Oxygen', 'Plants give it out.']);
  assert.deepEqual([ours.ours, ours.why], [true, '']);
  assert.deepEqual([unread.unread, unread.wrote, empty.unread, empty.wrote], [true, '', false, '']);
  // On paper a child may write its own words where a letter belongs.
  made.result.questions[0].answer = { text: '10' };
  const [own] = testView(made, 'Kai').rows;
  assert.deepEqual([own.picked, own.wrote, own.answer], [false, '10', 'Oxygen']);
});

test('each question’s card: its colour, and what stands on it', () => {
  const nothing = { answer: null };
  const unread = { answer: { unread: true } };
  const rows = view([
    [2, 2],
    [2, 1],
    [1, 0],
    [1, 0, nothing],
    [1, 0, unread],
    [1, null],
    [1, 'out', { byParent: true }],
    [1, 1, { byParent: true }],
    [1, 1, { ...unread, byParent: true }],
    [1, 1, { answer: { text: 'oxygen' }, byParent: true }],
    [1, 1, { ours: true }],
  ]).rows;
  const seen = rows.map((row) => [
    cardOf(row),
    noteOf(row),
    ...fieldsOf(row, 'Kai').map(({ label, text, is }) => `${label}: ${text} (${is})`),
  ]);
  assert.deepEqual(seen, [
    ['right', '', 'Kai wrote: carbon (right)'],
    ['some', '', 'Kai wrote: carbon (some)', 'Right answer: Oxygen (right)'],
    ['not', '', 'Kai wrote: carbon (not)', 'Right answer: Oxygen (right)'],
    ['none', 'No answer.', 'Right answer: Oxygen (right)'],
    ['none', 'We couldn’t read it.', 'Right answer: Oxygen (right)'],
    ['unsure', ''], // the parent decides: ResultDecide shows both
    ['none', '', 'Kai wrote: carbon (none)', 'Right answer: Oxygen (right)'], // left out: grey, and nothing to explain
    ['right', '', 'Kai wrote: carbon (right)'], // the parent counted the child's
    ['right', 'We couldn’t read it.', 'Right answer: Oxygen (right)'],
    ['right', '', 'Kai wrote: oxygen (right)'], // the same words
    ['right', '', 'Kai wrote: carbon (right)'], // our own answer was wrong
  ]);
});

test('a question to the chat says nothing that we aren’t sure of', () => {
  const told = (...one) => {
    const { state, wrote, answer } = askedOf(view([one]).rows[0]);
    return [state, wrote, answer];
  };
  const unread = { answer: { text: 'carb', unread: true } };
  assert.deepEqual(told(1, 0), ['not', 'carbon', 'Oxygen']);
  assert.deepEqual(told(1, null), ['unsure', 'carbon', 'Oxygen']);
  assert.deepEqual(told(1, null, unread), ['unsure', '', 'Oxygen']); // the writing
  assert.deepEqual(told(1, null, { ours: true }), ['unsure', 'carbon', '']); // our own answer
  assert.deepEqual(told(1, 1, { ours: true }), ['right', 'carbon', '']);
  assert.deepEqual(told(1, 0, { ours: true, byParent: true }), ['not', 'carbon', 'Oxygen']); // she said that ours is right
});

test('what each mark is for: one line for two short ones, else a list, and nothing that doesn’t add up', () => {
  assert.equal(
    pointWords(['chlorophyll', 'it catches the light.'], 2).short,
    'One for “chlorophyll”, one for “it catches the light”.'
  );
  assert.deepEqual(pointWords(['a', 'b', 'c.'], 3), { short: '', points: ['a', 'b', 'c'] });
  assert.deepEqual(pointWords(['a'], 2), { short: '', points: [] });
});

// A test from two chapters and a file: each question says which it's about (null: the file).
function fromChapters(gots) {
  const one = state([
    [2, gots[0]],
    [2, gots[1]],
    [1, gots[2]],
  ]);
  const parts = ['b/4', 'b/5', null];
  one.test.title = 'Energetics and Kinetics';
  one.test.sourceChapters = [
    { id: 'b/4', kind: 'book', number: '4', name: 'Energetics' },
    { id: 'b/5', kind: 'book', number: '5', name: 'Kinetics' },
  ];
  one.test.result.questions.forEach((question, n) => (question.part = parts[n]));
  one.result.chapters = one.test.sourceChapters.map(({ id }, n) => {
    const got = gots[n];
    return { id, right: got ?? 0, of: got === null ? 0 : 2, open: got === null ? 1 : 0, out: 0 };
  });
  return one;
}

test('how each chapter went: its marks, and no circle while one waits', () => {
  assert.deepEqual(
    eachChapter(fromChapters([2, 1, 1])).map((row) => [row.title, row.percent, row.words]),
    [
      ['4 Energetics', 100, '2 of 2 marks'],
      ['5 Kinetics', 50, '1 of 2 marks'],
    ]
  );
  assert.deepEqual(eachChapter(fromChapters([2, null, 1]))[1].percent, null);
  const single = fromChapters([2, 1, 1]);
  single.test.sourceChapters.length = 1;
  assert.deepEqual(eachChapter(single), []);
});

test('what was hard is practised from the chapters that lost marks, and the file only if it did', () => {
  const made = (gots) => testView(fromChapters(gots), 'Kai').practise;
  const one = made([2, 1, 1]);
  assert.deepEqual([one.chapters, one.materialIds, one.topic], [['b/5'], [], '']);
  const both = made([1, null, 0]);
  assert.deepEqual([both.chapters, both.materialIds], [['b/4', 'b/5'], ['m1']]);
  const file = made([2, 2, 0]);
  assert.deepEqual([file.chapters, file.materialIds], [undefined, ['m1']]);
  // an old test doesn't say which question was about what: all of it; a harder one takes all of it, too
  const old = fromChapters([2, 1, 1]);
  old.test.result.questions.forEach((question) => delete question.part);
  assert.deepEqual(testView(old, 'Kai').practise.chapters, ['b/4', 'b/5']);
  const harder = testView(fromChapters([2, 2, 1]), 'Kai').harder;
  assert.deepEqual([harder.chapters, harder.materialIds, harder.topic], [['b/4', 'b/5'], ['m1'], '']);
});

test('without a count by chapter (the server sends null for now) the part isn’t there, and all of it is practised', () => {
  const one = fromChapters([2, 1, 1]);
  one.result.chapters = null;
  assert.deepEqual(eachChapter(one), []);
  assert.deepEqual(testView(one, 'Kai').practise.chapters, ['b/4', 'b/5']);
});
