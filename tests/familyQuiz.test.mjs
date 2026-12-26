// What a quiz shows when (Phase 1.71, design B7): a question before and after "Check answer", which page it is, the
// result's words and next step, and what "another way" and "a bit harder" ask for.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STILL_MS,
  begunWords,
  explainWords,
  freshDraft,
  furtherQuiz,
  harderWish,
  helpName,
  helpState,
  helpsOf,
  lastResult,
  missedQuestions,
  moreHelp,
  oneColumn,
  practiceEnd,
  practiseWords,
  questionView,
  resultView,
  rowsOf,
  screenOf,
  shownAttempt,
  tooSoon,
  readsAloud,
  triesOf,
} from '../src/areas/family/quiz/quizRules.js';

const q = (id, extra = {}) => ({
  id,
  text: `$\\frac{2}{8} + \\frac{3}{8}$ = ?`,
  options: ['5/16', '5/8', '6/8', '1/8'],
  correctIndex: 1,
  explanation: 'The **bottom** number stays 8.',
  hint: 'How many slices has the pizza?',
  ...extra,
});
const questions = [q('a'), q('b'), q('c')];
const draft = (extra) => ({ ...freshDraft(false, 'x'), ...extra });

test('before "Check answer" an option is pressed or not, and help is offered', () => {
  const view = questionView({ questions, draft: draft({ answers: { a: 0 } }) });
  assert.equal(view.count, 'Question 1 of 3');
  assert.deepEqual(
    view.options.map((option) => option.pressed),
    [true, false, false, false]
  );
  assert.equal(view.button, 'check');
  assert.deepEqual(view.helps, ['How many slices has the pizza?']);
  assert.equal(view.say, '');
  assert.equal(view.back, false);
});

test('after it the answers say whose is which, the words to say take the place of the help', () => {
  const view = questionView({ questions, draft: draft({ index: 1, answers: { b: 0 }, checked: { b: true } }) });
  assert.deepEqual(
    view.options.map((option) => [option.state, option.label]),
    [
      ['not', 'theirs'],
      ['right', 'right'],
      ['rest', undefined],
      ['rest', undefined],
    ]
  );
  assert.equal(view.right, false);
  assert.equal(view.say, 'The **bottom** number stays 8.'); // ui/Words.jsx takes the stars away
  assert.deepEqual(view.helps, []);
  assert.equal(view.button, 'next');
  assert.equal(view.back, true);
  const right = questionView({ questions, draft: draft({ index: 2, answers: { c: 1 }, checked: { c: true } }) });
  assert.equal(right.right, true);
  assert.equal(right.button, 'result');
});

test('a question has up to three helps, else its one hint; empty ones do not count', () => {
  const hint = 'How many slices has the pizza?';
  assert.deepEqual(helpsOf(q('a')), [hint]);
  assert.deepEqual(helpsOf(q('a', { helps: ['one', '', '  ', 'two'] })), ['one', 'two'], 'and they win over the hint');
  assert.deepEqual(helpsOf(q('a', { helps: ['1', '2', '3', '4'] })), ['1', '2', '3']);
  assert.deepEqual(helpsOf(q('a', { helps: ['', ' '] })), [hint]);
  assert.deepEqual(helpsOf(q('a', { helps: null, hint: '' })), []);
  assert.deepEqual(helpsOf({ id: 'a' }), []);
});

test("the help's button goes after the last help, and each help has its name", () => {
  const words = (count) => [0, 1, 2, 3].map((opened) => moreHelp(opened, count));
  assert.deepEqual(words(3), ['Help with this one', 'More help', 'More help', '']);
  assert.deepEqual(words(2), ['Help with this one', 'More help', '', '']);
  assert.deepEqual(words(1), ['Help with this one', '', '', '']);
  assert.deepEqual(words(0), ['', '', '', '']);
  assert.deepEqual([helpName(0, 3), helpName(2, 3), helpName(1, 2)], ['Help 1 of 3', 'Help 3 of 3', 'Help 2 of 2']);
  assert.equal(helpName(0, 1), 'Help');
});

test('while helps 2 and 3 are on their way a press waits, and its help then stands there by itself', () => {
  const stands = (count, asked, coming) => Object.values(helpState({ count, asked, coming }));
  // [the help that stands there, the press waits, the button, the last help]
  assert.deepEqual(stands(1, 0, true), [0, false, 'Help with this one', false]);
  assert.deepEqual(stands(1, 1, true), [1, false, 'More help', false]);
  assert.deepEqual(stands(1, 2, true), [1, true, 'One moment…', false]);
  assert.deepEqual(stands(3, 2, false), [2, false, 'More help', false], 'they came');
  assert.deepEqual(
    stands(1, 2, false),
    [1, false, '', true],
    'a minute without: the button goes, "Still stuck?" stays'
  );
  // the first help said the answer: nothing can stand there before the next one comes
  assert.deepEqual(stands(0, 0, true), [0, false, 'Help with this one', false]);
  assert.deepEqual(stands(0, 1, true), [0, true, 'One moment…', false]);
  assert.deepEqual(stands(0, 1, false), [0, false, '', false]);
});

test('long answers get a line of their own; a fraction is short', () => {
  assert.equal(oneColumn(['$\\frac{5}{16}$', '5/8', '1/8', '6/8']), false);
  assert.equal(oneColumn(['a half', 'a quarter of the cake', 'all', 'none']), true);
  assert.equal(oneColumn(['Rain', 'Evaporation', 'Snow', 'Wind']), true); // never "Evaporatio|n"
  assert.equal(oneColumn(['Tuesday', 'Two and a half', '75 cm', '£12,500']), false);
  // In bigger writing two stand in a row only up to 8 letters (follow-up, design C11), and a word of at most 5.
  assert.equal(oneColumn(['a cat', 'Mouse', '8 m/s', '$\\frac{5}{16}$'], true), false);
  assert.equal(oneColumn(['one of them', 'none'], true), true);
  assert.equal(oneColumn(['Mammal', 'Bird'], true), true); // cut in half a line on the smallest phone
  assert.equal(oneColumn(['Mammal', 'Bird']), false);
  assert.equal(oneColumn(['30 kg', '3000 kg'], true), true); // the number keeps its unit
  assert.equal(oneColumn(['30 kg', '3000 kg']), false);
});

test('a double tap does not skip the answer', () => {
  assert.equal(tooSoon(1000, 1000 + STILL_MS - 1), true);
  assert.equal(tooSoon(1000, 1000 + STILL_MS), false);
});

test('the page is a question, the wait for the result, the result, or practising the hard ones', () => {
  const recorded = [{ id: 'x1' }];
  assert.equal(screenOf({ draft: draft(), recorded: [] }), 'question');
  assert.equal(screenOf({ draft: draft(), recorded }), 'result');
  assert.equal(screenOf({ draft: draft({ finishedAttempt: 'new' }), recorded }), 'saving');
  assert.equal(screenOf({ draft: draft(), recorded, practising: true, run: { done: false } }), 'practising');
  assert.equal(screenOf({ draft: draft(), recorded, practising: true, run: { done: true } }), 'practised');
  assert.equal(screenOf({ draft: draft(), recorded, practising: true, run: null }), 'result');
  assert.equal(shownAttempt([{ id: 'new' }, { id: 'old' }], draft({ finishedAttempt: 'old' })).id, 'old');
  assert.equal(screenOf({ draft: draft({ finishedAttempt: 'new' }), recorded: [] }), 'saving', 'on the other phone');
});

test('the try that was just finished stands on top until the server gives it, too, and only once', () => {
  const [old, now] = [{ id: 'old' }, { id: 'now' }];
  assert.deepEqual(triesOf({ attempts: [old] }, null), [old]);
  assert.deepEqual(triesOf({ attempts: [] }, now), [now]);
  assert.deepEqual(triesOf({ attempts: [old] }, now), [now, old]);
  assert.deepEqual(triesOf({ attempts: [now, old] }, now), [now, old]);
});

test('a quiz that is begun again shows its old result, and its questions at an address of their own', () => {
  const recorded = [{ id: 'x1' }];
  const more = { answers: { a: 1, b: 0 }, checked: { a: true }, practising: true };
  assert.equal(screenOf({ draft: draft(more), recorded }), 'result');
  assert.equal(screenOf({ draft: draft(more), recorded, again: true }), 'question');
  assert.equal(screenOf({ draft: draft({ practising: true }), recorded, again: true }), 'question', 'just begun');
  assert.equal(screenOf({ draft: draft(), recorded, again: true }), 'result', 'the other phone has finished it');
  assert.equal(screenOf({ draft: draft(more), recorded: [] }), 'question', 'the first try has no address of its own');

  const words = (patch) => begunWords({ draft: draft(patch), questions, name: 'Kai' });
  assert.equal(words(more), 'Kai has started it again: 1\u00a0of\u00a03 done.', 'the number stays in one line');
  assert.equal(words({ ...more, checked: {} }), 'Kai has started it again.');
  assert.equal(words({ practising: true }), '', 'without an answer the result is as always');
  assert.equal(words({ answers: { a: 1 } }), '', 'nothing is under way');
});

const attempt = (score, extra) => ({ id: 'n', score, total: 5, createdAt: '2026-12-23T10:00', ...extra });

test('the result says how many are right, and only when it is better, than what', () => {
  const homework = { kind: 'homework', right: 3, of: 6 };
  const good = resultView({ attempt: attempt(4), before: homework });
  assert.deepEqual([good.tone, good.title, good.number, good.percent], ['good', '4 of 5 are right', '', 80]);
  assert.equal(good.lead, 'That’s better than the homework. It was 3\u00A0of\u00A06.');
  assert.equal(resultView({ attempt: attempt(3), before: { kind: 'quiz', right: 4, of: 5 } }).lead, '');
  const all = resultView({ attempt: attempt(5) });
  assert.deepEqual([all.tone, all.title, all.percent], ['all', 'All 5 are right!', 100]);
});

test('two phones on one quiz: the further place goes on, and a finished one is furthest', () => {
  const one = draft({ answers: { a: 0 } });
  const two = draft({ index: 1, answers: { a: 1, b: 2 }, checked: { a: true, b: true } });
  assert.equal(furtherQuiz(one, two), two);
  assert.equal(furtherQuiz(two, one), two);
  const done = draft({ finishedAttempt: 'x' });
  assert.equal(furtherQuiz(two, done), done);
  assert.equal(furtherQuiz(done, two), done);
  const other = draft({ answers: { a: 2 } });
  assert.equal(furtherQuiz(one, other), other); // as far as each other: the saved one stays
});

test('under 40 % it was a hard one: a kind title, the number small under it, never "0 of 5"', () => {
  const hard = resultView({ attempt: attempt(1), before: { kind: 'quiz', right: 0, of: 5 } });
  assert.deepEqual([hard.tone, hard.title, hard.number], ['hard', 'This was a hard one', '1 of 5 is right']);
  assert.equal(hard.lead, 'That’s OK. Look at it together first.');
  assert.equal(resultView({ attempt: attempt(0) }).number, 'None of the 5 is right yet');
  assert.equal(resultView({ attempt: attempt(2) }).tone, 'good'); // 2 of 5 is 40 %
});

test('each question’s card: what the child picked in its colour, and the right one where it wasn’t', () => {
  const rows = rowsOf({ questions, attempt: { answers: { a: 1, b: 0 } } }, 'Kai');
  assert.deepEqual(
    rows.map(({ number, state, fields }) => [
      number,
      state,
      ...fields.map(({ label, text, is }) => `${label}: ${text} (${is})`),
    ]),
    [
      [1, 'right', 'Kai’s answer: 5/8 (right)'],
      [2, 'not', 'Kai’s answer: 5/16 (not)', 'Right answer: 5/8 (right)'],
      [3, 'none', 'Right answer: 5/8 (right)'],
    ]
  );
});

test('better than last time is measured against the try before this one', () => {
  const shown = attempt(4);
  const before = attempt(2, { id: 'o', createdAt: '2026-12-22T10:00' });
  const later = attempt(5, { id: 'z', createdAt: '2026-12-24T10:00' });
  assert.deepEqual(lastResult([later, shown, before], shown, null), { kind: 'quiz', right: 2, of: 5 });
  assert.deepEqual(lastResult([shown], shown, { kind: 'homework', right: 3, of: 6 }).of, 6);
});

test('the missed ones are practised, and the end says how it went', () => {
  const answers = { a: 1, b: 0 };
  assert.deepEqual(
    missedQuestions(questions, { answers }).map((question) => question.id),
    ['b', 'c']
  );
  assert.equal(practiseWords(1), 'Practise the one that was hard');
  assert.equal(practiseWords(2), 'Practise the 2 that were hard');
  const run = { questions: questions.slice(1), draft: { answers: { b: 1, c: 1 } } };
  assert.equal(practiceEnd(run), 'All 2 right this time!');
  assert.equal(practiceEnd({ ...run, draft: { answers: {} } }), 'Not this time. That’s OK.');
});

test('"another way" asks about the topic, else about the first hard question; "harder" about the same', () => {
  assert.equal(
    explainWords({ title: 'Adding fractions', name: 'Kai' }),
    'How can I explain adding fractions in another way? Kai finds it hard.'
  );
  assert.ok(
    explainWords({ title: 'IMG_4711.jpg', missed: [q('a', { text: 'What is **6 × 7**?' })], name: 'Kai' }).includes(
      '“What is 6 × 7?”'
    )
  );
  assert.deepEqual(harderWish({ id: 'q1', title: 'Adding fractions', settings: {}, materialIds: [] }), {
    kind: 'quiz',
    materialIds: [],
    topic: 'Adding fractions',
    focus: '',
    from: 'q1',
    level: 'Challenge',
  });
  assert.deepEqual(harderWish({ id: 'q1', title: 'Fractions', materialId: 'm1', focus: 'adding' }).materialIds, ['m1']);
});

test('Listen is offered on an English quiz and on sums, not on another language', () => {
  const quiz = (text, options) => [{ text, options }];
  assert.equal(readsAloud(quiz('What is half of 8?', ['2', '4', '6', '8'])), true); // numbers are no words
  assert.equal(readsAloud(quiz('Which of these numbers is the half of 8?', ['2', '4', '6', '8'])), true);
  assert.equal(readsAloud(quiz('$\\frac{2}{8} + \\frac{3}{8}$ = ?', ['$\\frac{5}{8}$', '1'])), true);
  assert.equal(readsAloud(quiz('Ile to jest dwa i trzy?', ['pięć', 'sześć'])), false);
});

test('a harder one from chapters takes them all along, and their names are no topic', () => {
  const made = harderWish({
    id: 'q1',
    title: 'Kinetics',
    settings: {},
    materialIds: [],
    sourceChapters: [{ id: 'b/5' }],
  });
  assert.deepEqual([made.chapters, made.topic], [['b/5'], '']);
});
