// How far the feedback is (Phase 1.73, design part 4): the one call's answer as the pages read it, the line on a
// student's paper, the one over all students, each row's words, and one clock for everything that shows it.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import * as f from '../src/areas/assessments/progress/feedbackRules.js';
import { waitNow } from '../src/areas/assessments/progress/waitRules.js';

const wait = (more) => ({ state: 'running', step: 'writing', since: 60, expected: 400, late: false, seen: 2, ...more });
const student = (state, more) => ({
  state,
  step: 'writing',
  done: 0,
  total: 2,
  drawing_only: false,
  reason: '',
  ...more,
});
const answer = (students, all = null) => f.readProgress({ wait: all, students });
const line = (state, more, ran = false) => f.paperLine(answer({ a: student(state, more) }).students.a ?? null, ran);

test('the one call is read safely: an older server, a missing field and an unknown state say nothing', () => {
  for (const odd of [null, undefined, {}, { students: null }, { students: { a: { state: 'needed' }, b: null } }])
    assert.deepEqual(f.readProgress(odd), { wait: null, students: {} });
  const read = answer({ a: { state: 'failed', drawing_only: true } }).students.a;
  assert.deepEqual(read, {
    state: 'failed',
    step: 'writing',
    done: 0,
    total: 0,
    drawingOnly: true,
    interrupted: false,
    reason: '',
    wait: null,
  });
});

test("a student's paper: waiting, writing, drawing, ready, failed and changed, in the design's words", () => {
  assert.equal(line('waiting', { wait: wait({ state: 'waiting' }) }).what, 'The feedback is waiting its turn');
  const writing = line('running', { wait: wait() });
  assert.deepEqual([writing.what, writing.wait.expected, writing.button], ['Writing the feedback', 400, undefined]);
  const drawing = { step: 'drawing', done: 1, total: 3, wait: wait({ step: 'drawing' }) };
  assert.equal(line('running', drawing).what, 'Putting the comments on page 2 of 3');
  assert.equal(line('running', { ...drawing, done: 3 }).what, 'Putting the comments on page 3 of 3');
  assert.deepEqual(line('running', {}).wait, { state: 'running' }, 'without a time the bar only moves');

  assert.deepEqual(line('ready', {}, true), {
    wait: { state: 'done' },
    what: "The feedback is ready. You'll find it under Download.",
  });
  assert.equal(line('ready', {}), null, 'on a later visit the line under the title says it');

  const failed = line('failed', { reason: 'The AI is busy right now.' });
  assert.equal(failed.what, "The feedback couldn't be written. The AI is busy right now. The marks are safe.");
  assert.deepEqual([failed.wait.state, failed.button, failed.costs], ['stopped', 'Try again', undefined]);
  const notDrawn = "The comments couldn't be put on the paper. The report is ready under Download.";
  assert.equal(line('failed', { drawing_only: true, reason: 'No answer.' }).what, notDrawn);
  const stopped = { interrupted: true, reason: 'It was interrupted on our side.' };
  assert.equal(
    line('failed', stopped).what,
    'The feedback stopped. It was interrupted on our side. The marks are safe.'
  );

  const changed = line('changed');
  assert.deepEqual(
    [changed.what, changed.button, changed.costs],
    ['A mark changed after the feedback was written.', 'Write it again', 1]
  );
  assert.equal(f.paperLine(undefined, true), null);
});

// `n` students in one state each: many('ready', 28, 'failed', 2).
function many(...pairs) {
  const students = {};
  for (let i = 0; i < pairs.length; i += 2)
    for (let n = 0; n < pairs[i + 1]; n += 1) students[`${pairs[i]}${n}`] = student(pairs[i]);
  return students;
}
const over = (students, all = null, ran = false) => f.classLine(answer(students, all), () => 'Charlot Jones', ran);

test('over all students: who is written for, how many are ready, and the wait for all', () => {
  const one = over(many('running', 1, 'ready', 4), wait());
  assert.deepEqual([one.what, one.wait.since], ['Writing the feedback for Charlot Jones', 60]);
  const what = (...pairs) => over(many(...pairs), wait()).what;
  assert.equal(what('running', 3, 'waiting', 24, 'ready', 3), 'Writing the feedback for 30 students. 3 are ready.');
  assert.equal(what('running', 2, 'ready', 1), 'Writing the feedback for 3 students. 1 is ready.');
  assert.equal(what('running', 2, 'waiting', 28), 'Writing the feedback for 30 students');
  assert.equal(what('running', 2, 'ready', 27, 'failed', 1), 'Writing the feedback for 30 students. 27 are ready.');
  const brief = f.classLine(answer(many('running', 3, 'ready', 27), wait()), () => 'Charlot Jones', false, true);
  assert.equal(brief.what, 'Writing the feedback for 30 students', 'the window has said how many are ready');
  const queue = wait({ state: 'waiting' });
  assert.equal(over(many('waiting', 1), queue).what, 'The feedback for Charlot Jones is waiting its turn');
  assert.equal(over(many('waiting', 3), queue).what, 'The feedback for 3 students is waiting its turn');
});

test('over all students, at the end: ready, or some failed; a changed mark is for the row and the paper', () => {
  assert.deepEqual(over(many('ready', 30), null, true), {
    wait: { state: 'done' },
    what: 'The feedback for 30 students is ready.',
  });
  assert.equal(over(many('ready', 1), null, true).what, 'The feedback for Charlot Jones is ready.');
  assert.equal(over(many('ready', 30)), null, 'not on a later visit');
  assert.equal(over({}, null, true), null);

  const failed = over(many('ready', 28, 'failed', 2));
  assert.equal(failed.what, "28 of 30 are ready. 2 couldn't be written.");
  assert.deepEqual(
    [failed.button, failed.again, failed.costs],
    ['Try these 2 again', ['failed0', 'failed1'], undefined]
  );
  const both = over(many('ready', 1, 'failed', 1, 'changed', 1));
  assert.equal(both.what, "1 of 3 is ready. 1 couldn't be written.");
  assert.deepEqual([both.button, both.again], ['Try again', ['failed0']]);
  assert.equal(over(many('failed', 1)).what, "The feedback for Charlot Jones couldn't be written.");
  assert.equal(over(many('ready', 28, 'changed', 2)), null);
  assert.equal(over(many('ready', 28, 'changed', 2), null, true).what, 'The feedback for 28 students is ready.');
});

const rows = ['a', 'b', 'c'].map((entityId) => ({ entityId, status: 'TEACHER_GRADED' }));
const absent = { entityId: 'd', status: 'ABSENT' };

test("each row's small line, and one line under the title once everyone has feedback", () => {
  const some = answer({ a: student('ready'), b: student('running'), c: student('failed') });
  const text = (lines) => Object.fromEntries(Object.entries(lines).map(([id, { text, warns }]) => [id, [text, warns]]));
  assert.deepEqual(text(f.rowLines(some, rows)), {
    a: ['Feedback ready', undefined],
    b: ['Writing feedback', undefined],
    c: ['Feedback failed', true],
  });
  const others = f.rowLines(answer({ a: student('waiting'), b: student('changed') }), rows);
  assert.deepEqual([others.a.text, others.b.text, others.b.warns], ['Feedback waiting', 'Mark changed since', true]);
  assert.equal(f.allReadyWords(some, rows), '');

  const all = answer({ a: student('ready'), b: student('ready'), c: student('ready') });
  assert.deepEqual(f.rowLines(all, [...rows, absent]), {}, 'an absent student needs none');
  assert.equal(f.allReadyWords(all, [...rows, absent]), 'Feedback ready for all 3 students');
  assert.equal(f.allReadyWords(all, [rows[0]]), 'Feedback ready');
  assert.equal(f.rowLines(all, [...rows, { entityId: 'e', status: 'AI_GRADED' }]).a.text, 'Feedback ready');
  assert.equal(f.allReadyWords(all, []), '');
});

test('a paper goes to a student, or comes back: nothing blinks while one of the two answers is still the old one', () => {
  const papers = (...ids) => ids.map((entityId) => ({ entityId, status: 'AI_GRADED' }));
  const unmatched = [...papers('a', 'b', 'paper'), { entityId: 'charlot', status: 'ABSENT' }];
  const matched = papers('a', 'b', 'charlot');
  const feedback = (id, state) => answer({ a: student('ready'), b: student('ready'), [id]: student(state) });
  for (const [its, list, id] of [
    ['paper', matched, 'charlot'],
    ['charlot', unmatched, 'paper'],
  ]) {
    assert.equal(f.allReadyWords(feedback(its, 'ready'), list), 'Feedback ready for all 3 students');
    assert.deepEqual(f.rowLines(feedback(its, 'ready'), list), {}, 'no line of their own in the other rows');
    assert.equal(f.allReadyWords(feedback(its, 'changed'), list), '');
    const lines = f.rowLines(feedback(its, 'changed'), list);
    assert.deepEqual([Object.keys(lines), lines[id].text], [['a', 'b', id], 'Mark changed since']);
  }
  // Two papers without feedback, one feedback without a paper: whose it is can't be said, so no row says it.
  assert.deepEqual(f.rowLines(answer({ paper: student('ready') }), papers('b', 'charlot')), {});
});

test("the Download menu's line says the step and the time, and only the step when nobody knows", () => {
  const entry = answer({ a: student('running', { wait: wait() }) }).students.a;
  assert.equal(f.menuWords(entry), 'Writing the feedback · about 6 minutes left');
  assert.equal(
    f.menuWords({ ...entry, wait: wait({ late: true }) }),
    'Writing the feedback · taking longer than usual'
  );
  assert.equal(f.menuWords({ ...entry, wait: null }), 'Writing the feedback');
});

test('when the oldest of several ends, the wait for all goes on from its press, so the bar does not go back', () => {
  const at = 1_000_000;
  const [begin, first] = f.fromFirstPress(wait({ since: 400, expected: 830 }), at, null);
  assert.deepEqual([begin.since, begin.expected, first], [400, 830, at - 400_000]);
  // 30 s later that one is ready, and the server counts from the next one's press.
  const [later, still] = f.fromFirstPress(wait({ since: 60, expected: 460 }), at + 30_000, first);
  assert.deepEqual([later.since, later.expected, still], [430, 830, first]);
  assert.deepEqual(f.fromFirstPress(null, at, first), [null, first]);
});

test('one more student is pressed while a class is written: the bar stands still, the words show the new time', () => {
  const [before, first] = f.fromFirstPress(wait({ since: 400, expected: 800 }), 1_000_000, null);
  const stood = waitNow(before);
  assert.deepEqual([stood.part, stood.left], [0.5, 'About 7 minutes left']);
  const [longer] = f.fromFirstPress(wait({ since: 405, expected: 1300 }), 1_005_000, first);
  const now = waitNow(longer, 0, stood.share);
  assert.deepEqual([now.part, now.left], [0.5, 'About 15 minutes left']);
  assert.ok(waitNow(longer, 400, now.share).part > 0.6, 'and it goes on from there');
});
