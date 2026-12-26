// A child's test (Phase 1.71's follow-up, C7): which of its pages stands there, by what the server has.
// Area: family

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answered, gapsOf, lastStage, stageOf, viewOver } from '../src/areas/family/test/testRules.js';
import {
  afterWords,
  gapWords,
  hintFor,
  lacksWords,
  markingSteps,
  photoWords,
  questionsWords,
  sizeWords,
  stuckWords,
  writingWords,
} from '../src/areas/family/test/testWords.js';

const at = (more = {}) => ({ answers: {}, index: null, way: null, marking: null, result: null, ...more });
const marking = (more = {}) => ({ id: 'm1', status: 'completed', lacks: null, serious: false, ...more });

test('an empty answer is no answer', () => {
  assert.equal(answered(at({ answers: { q1: { pick: 0 }, q2: { text: '  ' }, q3: { text: '7' }, q4: {} } })), 2);
});

test('a test goes from ready to its marks', () => {
  assert.equal(stageOf(at()), 'ready');
  assert.equal(stageOf(at(), { begun: true }), 'begun');
  assert.equal(stageOf(at(), { begun: true, paper: true }), 'paper');
  assert.equal(stageOf(at(), { begun: true, handing: true }), 'handing');
  assert.equal(stageOf(at({ marking: marking({ status: 'running' }) })), 'marking');
  assert.equal(stageOf(at({ marking: marking({ status: 'needs_input', lacks: { missing: [9] } }) })), 'lacks');
  assert.equal(stageOf(at({ marking: marking({ status: 'failed' }) })), 'failed');
});

test('a test opens at its marks; in the visit that saw it handed in they wait for a press, as does anything serious', () => {
  assert.equal(stageOf(at({ marking: marking() })), 'result');
  assert.equal(stageOf(at({ marking: marking() }), { closed: true }), 'marks');
  assert.equal(stageOf(at({ marking: marking({ serious: true }) })), 'serious');
  assert.equal(stageOf(at({ marking: marking({ serious: true }) }), { closed: true }), 'marks');
  assert.equal(
    stageOf(at({ marking: marking({ serious: true }), result: {} })),
    'serious-marks',
    'after "Mark it now"'
  );
});

test('a new try stands before the old marks', () => {
  const old = at({ marking: marking() });
  assert.equal(stageOf(old, { begun: true }), 'begun');
  assert.equal(stageOf(old, { paper: true }), 'paper');
});

test('an older result opens over a new try, and only there', () => {
  const old = at({ marking: marking(), result: {} });
  const serious = at({ marking: marking({ serious: true }), result: {} });
  for (const stage of ['begun', 'paper']) {
    assert.equal(lastStage(at(), stage), '', 'the first try');
    assert.equal(lastStage(old, stage), 'result');
    assert.equal(lastStage(serious, stage), 'serious-marks');
    assert.equal(lastStage(at({ marking: marking({ serious: true }) }), stage), 'serious');
    assert.equal(lastStage(at({ marking: marking({ status: 'needs_input', lacks: {} }) }), stage), '');
    assert.equal(viewOver(stage, 'last', 'result'), 'last');
    assert.equal(viewOver(stage, 'last'), '');
    assert.equal(viewOver(stage, 'see-marks', 'serious-marks'), 'see-marks', 'from the page about something serious');
    assert.equal(viewOver(stage, 'see-marks', 'result'), '');
    assert.equal(viewOver(stage, 'share', 'result'), 'share');
    assert.equal(viewOver(stage, 'share', 'serious-marks'), '', 'nothing serious goes on a paper');
  }
  for (const stage of ['ready', 'handing', 'marking', 'lacks', 'marks', 'result'])
    assert.equal(lastStage(old, stage), '', stage);
});

test('an address left over from before opens nothing', () => {
  assert.equal(viewOver('begun', 'questions'), 'questions');
  assert.equal(viewOver('marking', 'questions'), '');
  assert.equal(viewOver('begun', 'look'), '', 'the answers are closed from the first question on');
  assert.equal(viewOver('ready', 'look'), 'look');
  assert.equal(viewOver('result', 'again'), 'again');
  assert.equal(viewOver('serious', 'see-marks'), '', 'nothing is marked yet');
  for (const name of ['see-marks', 'again', 'look']) assert.equal(viewOver('serious-marks', name), name);
  assert.equal(viewOver('ready', 'something'), '');
  assert.equal(viewOver('paper', 'sheet'), 'sheet');
  assert.equal(viewOver('handing', 'sheet'), '', 'the photos are on their way');
});

test('the questions without an answer, each with its place', () => {
  const questions = [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }];
  const answers = { q1: { pick: 0 }, q3: { text: ' ' } };
  assert.deepEqual(
    gapsOf(questions, answers).map(({ question, index }) => [question.id, index]),
    [
      ['q2', 1],
      ['q3', 2],
    ]
  );
});

test('how much a test is: a minute a mark, in fives', () => {
  const questions = (...marks) => marks.map((each) => ({ marks: each }));
  assert.equal(sizeWords(questions(1, 3, 4, 4, 3, 3)), '6 questions · 18 marks · about\u00a020\u00a0minutes');
  assert.equal(sizeWords(questions(4, 4, 4, 1)), '4 questions · 13 marks · about\u00a015\u00a0minutes');
  assert.equal(sizeWords(questions(1)), '1 question · 1 mark · about\u00a05\u00a0minutes');
  // A child who gets nervous in tests is told no minutes anywhere (design C11).
  const nervous = { helps: ['nervous'] };
  assert.equal(sizeWords(questions(4, 4, 4, 1), nervous), '4 questions · 13 marks');
  assert.equal(writingWords(questions(4, 4, 4, 1), nervous), 'Without help.');
  assert.equal(writingWords(questions(4, 4, 4, 1), { helps: ['tired'] }), 'About 15\u00a0minutes, without help.');
});

test('the small line under the field never asks for too little', () => {
  const short = (answer, marks = 1) => hintFor({ kind: 'short', answer, marks }, false);
  assert.equal(short('Oxygen'), 'A word is enough.');
  assert.equal(short('la salle à manger'), '');
  assert.equal(short('1066'), '');
  assert.equal(short('Petal, sepal, stamen', 3), '');
  assert.equal(hintFor({ kind: 'short', answer: 'odd', marks: 1 }, true), '', 'beside the signs');
  assert.equal(hintFor({ kind: 'long', marks: 3 }, false), 'Two or three sentences.');
  assert.equal(hintFor({ kind: 'long', marks: 4 }, false), '');
});

const failed = (status, detail) => ({ isAxiosError: true, response: status && { status, data: { detail } } });
const LATER = 'Leave this page open, and we try again. Or open the test later.';

test('"I’m done" and our server has a fault: it isn’t the internet, and not her fault', () => {
  for (const status of [500, 503, 408, 429])
    assert.deepEqual(stuckWords('Kai', failed(status)), {
      words: 'Kai’s answers are safe on this phone. We can’t mark them just now, and it’s not your fault.',
      small: LATER,
    });
  const { words } = stuckWords('Kai', failed(500), { paper: true });
  assert.equal(words, 'Your photos are safe. We can’t mark them just now, and it’s not your fault.');
});

test('"I’m done" without the internet', () => {
  assert.deepEqual(stuckWords('Kai', failed(), { atComputer: true }), {
    words: 'Kai’s answers are safe on this computer. We can’t mark them without the internet.',
    small: LATER,
  });
  const { words } = stuckWords('Kai', failed(), { paper: true });
  assert.equal(words, 'Your photos are safe. We can’t mark them without the internet.');
});

test('"I’m done" and a clear "no": its own sentence behind the first one, and it waits for a press', () => {
  const no = failed(409, 'This test changed on another page.');
  const own = 'This changed on another page or phone. Open it again from Home.';
  assert.deepEqual(stuckWords('Kai', no), { words: `Kai’s answers are safe on this phone. ${own}`, small: '' });
  assert.deepEqual(stuckWords('Kai', no, { paper: true }), { words: own, small: '' }); // it may be about the photos
});

test('the page that hands in, and the ones after it', () => {
  assert.deepEqual(gapWords(2, 'Kai'), {
    title: '2 questions have no answer yet',
    lead: 'You can still do them, Kai.',
  });
  assert.deepEqual(gapWords(1, 'Kai'), { title: '1 question has no answer yet', lead: 'You can still do it, Kai.' });
  assert.deepEqual(gapWords(0, 'Kai'), { title: 'That was the last question', lead: '' });
  const done = afterWords('Kai', { childHere: true });
  assert.deepEqual(done, {
    title: 'Well done, Kai!',
    lead: 'You’ve finished the test. Please give the phone back now.',
  });
  assert.match(afterWords('Kai', { childHere: true, atComputer: true }).lead, /Please say that you’re done\.$/);
  assert.equal(afterWords('Kai', { sent: true }).title, 'We’re marking Kai’s test');
  const states = (more) => markingSteps('Kai', more).map(({ state }) => state);
  assert.deepEqual(states({ sent: false }), ['now', '']);
  assert.deepEqual(states({ sent: true, step: 'checking' }), ['done', 'now']);
  assert.deepEqual(states({ sent: true, paper: true, step: 'reading' }), ['done', 'now', '']);
  assert.deepEqual(states({ sent: true, paper: true, step: 'checking' }), ['done', 'done', 'now']);
});

test('which questions, as one says it', () => {
  assert.equal(questionsWords([5]), 'question 5');
  assert.equal(questionsWords([5, 6]), 'questions 5 and 6');
  assert.equal(questionsWords([9, 10, 11, 12]), 'questions 9 to 12');
  assert.equal(questionsWords([2, 5, 9, 10, 11]), 'questions 2, 5 and 9 to 11');
});

test('what’s wrong with the photos: another test’s first, then a page that isn’t there, then what nobody can read', () => {
  const says = (lacks) => lacksWords({ other: false, missing: [], unreadable: [], ...lacks }, 'Kai', 'plants');
  const other = says({ other: true, missing: [1, 2] });
  assert.deepEqual([other.lead, other.then], ['This doesn’t look like Kai’s test about plants.', '']);
  const missing = says({ missing: [9, 10, 11, 12], unreadable: [3] });
  assert.equal(missing.lead, 'We can’t find questions 9 to 12 in your photos.');
  assert.equal(missing.then, 'Then questions 9 to 12 count as empty.');
  assert.equal(says({ missing: [4] }).then, 'Then question 4 counts as empty.');
  assert.equal(says({ unreadable: [5] }).title, 'We can’t read question 5');
});

test('without a touch screen a photo is added, not taken', () => {
  const says = (lacks) => lacksWords({ other: false, missing: [], unreadable: [], ...lacks }, 'Kai', 'plants').take;
  const buttons = [says({ missing: [4] }), says({ other: true }), says({ unreadable: [2] }), 'Take the photos'];
  assert.deepEqual(
    buttons.map((words) => photoWords(words, false)),
    ['Add one more photo', 'Add another photo', 'Add the new photo', 'Add the photos']
  );
  assert.deepEqual(
    buttons.map((words) => photoWords(words, true)),
    buttons
  );
});
