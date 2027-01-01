// A draft's state in one word and in our words (Phase 1.73, W2), and a question paper that this tab is still sending:
// it's on its way until the list knows how that ended, and it's never sent twice.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { doing, isUnderWay, stateOf } from '../src/areas/assessments/readingState.js';
import { endOf, onPapers, papersOnTheWay, sendPaper, stopPaper } from '../src/areas/assessments/sendingPapers.js';

const later = () => new Promise((resolve) => setTimeout(resolve, 5));
const refused = (status, detail) => Object.assign(new Error('no'), { response: { status, data: { detail } } });

test("the server's word counts; without one it follows from what an older server sends", () => {
  assert.equal(stateOf({ state: 'named', status: 'completed' }), 'named');
  assert.equal(stateOf({ status: 'queued' }), 'waiting');
  assert.equal(stateOf({ status: 'running', stage: 'reading' }), 'reading');
  assert.equal(stateOf({ status: 'running', stage: 'preparing_reference' }), 'drafting');
  assert.equal(stateOf({ status: 'interrupted' }), 'failed');
  assert.equal(stateOf({ id: 'a1', questions: 58 }), 'read', "an older server's card is always read");
});

test('what happens, in words, and only while something does', () => {
  assert.equal(doing('sending'), 'Sending the question paper');
  assert.equal(doing('waiting'), 'Waiting its turn');
  assert.equal(doing('reading'), 'Reading the paper');
  assert.equal(doing('reading', true), 'Reading the paper again');
  assert.equal(doing('drafting', true), 'Writing the model answers');
  for (const state of ['named', 'failed', 'read', '']) {
    assert.equal(doing(state), '', state);
    assert.equal(isUnderWay(state), false, state);
  }
  assert.equal(['sending', 'waiting', 'reading', 'drafting'].every(isUnderWay), true);
});

test('how a request ended: accepted, refused with the words, or unsure without an answer', () => {
  const reading = { id: 'r1', state: 'waiting' };
  assert.deepEqual(endOf('r1', null, reading), { id: 'r1', reading });
  assert.deepEqual(endOf('r1', refused(400, 'Too big.'), null, 'No.'), { id: 'r1', refused: 'Too big.' });
  assert.deepEqual(endOf('r1', refused(422, [{ loc: [] }]), null, 'No.'), { id: 'r1', refused: 'No.' });
  assert.deepEqual(endOf('r1', refused(502)), { id: 'r1', unsure: true }, 'it may have arrived');
  assert.deepEqual(endOf('r1', new Error('Network Error')), { id: 'r1', unsure: true });
});

test('a paper is on its way until the list was brought up to date, and then a moment longer', async () => {
  const seen = [];
  const off = onPapers(() => seen.push(papersOnTheWay().length));
  let accept;
  const refresh = () => {
    seen.push('list');
    return Promise.resolve();
  };
  const run = () => new Promise((resolve) => (accept = resolve));
  const sent = sendPaper({ id: 'r1', draftId: 'd1', name: 'Random Forest', run, refresh });
  assert.deepEqual(papersOnTheWay(), [sent]);
  assert.equal(sent.name, 'Random Forest');
  accept({ id: 'r1', state: 'waiting' });
  assert.deepEqual(await sent.done, { id: 'r1', reading: { id: 'r1', state: 'waiting' } });
  assert.deepEqual(papersOnTheWay(), [sent], 'whoever shows it goes on first');
  await later();
  assert.deepEqual(papersOnTheWay(), []);
  assert.deepEqual(seen, [1, 'list', 0]);
  off();
});

test('Delete stops a paper by its draft or its own id, and that is no refusal', async () => {
  const run = (signal) => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('canceled'))));
  const refresh = () => Promise.resolve();
  const sent = sendPaper({ id: 'r2', draftId: 'd2', run, refresh });
  assert.equal(stopPaper('d1'), false);
  assert.equal(stopPaper('d2'), true);
  assert.deepEqual(await sent.done, { stopped: true });
  await later();
  assert.deepEqual(papersOnTheWay(), []);
});
