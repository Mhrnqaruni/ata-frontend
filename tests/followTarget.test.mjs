import test from 'node:test';
import assert from 'node:assert/strict';
import { followTarget, isSendRun } from '../src/areas/family/notebook/followTarget.js';

// A parent at the bottom, nothing sent, a short newest answer: what each case changes.
const where = (change) =>
  followTarget({ first: false, nearBottom: true, sending: false, answerTall: false, ...change });

// Walks the chat's tails as the layout effect sees them: each change, with the one before it.
const walk = (tails, tall, near = true) =>
  tails.slice(1).map((tail, i) =>
    followTarget({
      first: false,
      nearBottom: near,
      sending: isSendRun(tail, tails[i]),
      answerTall: tall(tail),
    })
  );

test('a chat opens at its newest message: a long answer at its start, otherwise the bottom', () => {
  assert.equal(where({ first: true, answerTall: true }), 'start');
  assert.equal(where({ first: true }), 'bottom');
  // The first view ignores where the log is, as before.
  assert.equal(where({ first: true, nearBottom: false, answerTall: true }), 'start');
});

test('sending goes to the bottom, even when the newest answer is long (#394)', () => {
  assert.equal(where({ sending: true, answerTall: true }), 'bottom');
  assert.equal(where({ sending: true }), 'bottom');
});

test('a long new answer opens at its start, a short one at the bottom', () => {
  assert.equal(where({ answerTall: true }), 'start');
  assert.equal(where({}), 'bottom');
  // One question's tails: the old answer, the question on its way, queued, running, then the new long answer.
  const tails = ['3:t7:completed', 'out:1796677000000', '4:t8:queued', '4:t8:running', '4:t8:completed'];
  assert.deepEqual(
    walk(tails, (tail) => tail === '4:t8:completed'),
    ['bottom', 'bottom', 'bottom', 'start']
  );
});

test('a parent who scrolled up is not moved', () => {
  assert.equal(where({ nearBottom: false }), null);
  assert.equal(where({ nearBottom: false, answerTall: true }), null);
  // Scrolled up while "Thinking" shows: the answer arrives without moving the view.
  const tails = ['3:t7:completed', 'out:1796677000000', '4:t8:queued', '4:t8:completed'];
  assert.deepEqual(
    walk(tails, () => true, false),
    [null, null, null]
  );
});

test('a failed send after a long answer goes to the bottom, not up to that answer', () => {
  // The long answer is the tail again once the send has failed: the first change after `out:`.
  const tails = ['3:t7:completed', 'out:1796677000000', '3:t7:completed'];
  assert.deepEqual(
    walk(tails, () => true),
    ['bottom', 'bottom']
  );
  assert.equal(isSendRun('3:t7:completed', 'out:1796677000000'), true);
  // Only that first change counts: the polls after it are ordinary.
  assert.equal(isSendRun('4:t8:running', '4:t8:queued'), false);
  assert.equal(isSendRun('3:t7:completed', null), false);
});
