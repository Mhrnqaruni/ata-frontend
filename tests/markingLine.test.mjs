// An assessment's card while it's being marked (Phase 1.73, design 12.6): the words of each step with the papers that are done,
// the bar that counts the AI's answers, and an older server that sends no wait.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { markingLine } from '../src/areas/assessments/progress/markingLine.js';
import { waitNow } from '../src/areas/assessments/progress/waitRules.js';

const wait = (step, more) => ({ state: 'running', step, since: 60, expected: 240, late: false, seen: 2, ...more });
const card = (more) => markingLine({ status: 'Processing', progress: { total: 30, processed: 0 }, ...more });

test('each step says what happens, and how many papers are done', () => {
  const queued = card({ status: 'Queued', wait: wait('sheets', { state: 'waiting' }) });
  assert.deepEqual([queued.what, waitNow(queued.wait).left], ['Waiting its turn', 'About 3 minutes left']);
  assert.equal(card({ wait: wait('sheets') }).what, 'Reading the answer sheets');

  const marking = card({ wait: wait('marking', { done: 24, total: 96 }) });
  assert.equal(marking.what, 'Marking 30 papers');
  assert.deepEqual([waitNow(marking.wait).part, waitNow(marking.wait).left], [0.25, 'About 3 minutes left']);
  const words = (total, processed) => card({ progress: { total, processed }, wait: wait('marking') }).what;
  assert.equal(words(30, 12), 'Marking 30 papers. 12 are done.');
  assert.equal(words(3, 1), 'Marking 3 papers. 1 is done.');
  assert.equal(words(1, 0), 'Marking 1 paper');

  const end = card({ status: 'Summarizing', wait: wait('finishing', { done: 96, total: 96, late: true }) });
  assert.equal(end.what, 'Finishing the results');
  assert.deepEqual([waitNow(end.wait).part, waitNow(end.wait).left], [null, '']);
});

test('an older server sends no wait: the same words, a bar that only moves, and no time', () => {
  const what = (status, progress) => {
    const line = markingLine({ status, progress });
    assert.deepEqual(waitNow(line.wait), { runs: true, share: 0, part: null, left: '' }, status);
    return line.what;
  };
  assert.equal(what('Queued', { total: 3, processed: 0 }), 'Waiting its turn');
  assert.equal(what('Processing', null), 'Reading the answer sheets');
  assert.equal(what('Processing', { total: 3, processed: 1 }), 'Marking 3 papers. 1 is done.');
  assert.equal(what('Summarizing', { total: 3, processed: 3 }), 'Finishing the results');
});

test('nothing runs: no line', () => {
  for (const status of ['Completed', 'Pending Review', 'Failed']) {
    assert.equal(markingLine({ status, progress: { total: 3, processed: 3 }, wait: null }), null);
  }
});
