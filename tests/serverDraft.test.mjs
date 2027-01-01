// The server draft's rules (Phase 1.64, T-C2): opening uses the saved edits, or else what was read; a closed draft
// gives one line by its reason, before the other space; and the saver: debounced, one save at a time, baseSavedAt,
// a 409 stops it unless it came after the wizard's own Start, and a failed save says so until one works; Start;
// and where a failed Read again goes back to.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RETRY_MS,
  WAIT_MS,
  backTo,
  closedWords,
  createSaver,
  opening,
  refusalWords,
  saveOutcome,
  savingState,
  startDraft,
} from '../src/areas/assessments/serverDraftRules.js';

const result = { sections: [{ id: 's1', title: 'A', questions: [{ id: 'q1', text: 'Name a gas.', maxScore: 1 }] }] };
const savedConfig = { ...result, sections: [{ ...result.sections[0], title: 'Section A' }] };
const conflict = (reason, message = 'The server says so.') =>
  Object.assign(new Error(message), { status: 409, reason });

test('opening uses the saved edits when there are some, or else what was read', () => {
  const draft = { assessmentName: 'Year 6 science test', savedAt: '2026-12-10T16:20:00.123456+00:00' };
  assert.deepEqual(opening({ result, draft: { ...draft, savedConfig } }), {
    closed: '',
    otherSpace: false,
    config: savedConfig,
  });
  assert.equal(opening({ result, draft: { assessmentName: 'Year 6 science test' } }).config, result);
  assert.equal(opening({ status: 'running', result: null, draft: {} }).config, null, 'nothing yet while it reads');
});

test('a closed draft gives its one line by its reason, before the other space', () => {
  const started = opening({ result, closed_reason: 'started', other_space: true });
  assert.equal(started.closed, 'This draft has already been started.');
  assert.equal(started.otherSpace, false);
  assert.equal(opening({ result, closed_reason: 'removed' }).closed, 'This draft was deleted.');
  assert.equal(opening({ result, closed_reason: 'replaced' }).closed, 'This draft was read again elsewhere.');
});

test('an open draft in the other space gives the switch line', () => {
  assert.deepEqual(opening({ result, closed_reason: null, other_space: true }), {
    closed: '',
    otherSpace: true,
    config: result,
  });
});

test('the closed and refused lines come from one function, by reason', () => {
  assert.equal(closedWords('changed'), 'This draft was changed on another device.');
  assert.equal(closedWords(undefined), '');
  assert.equal(refusalWords(conflict('started')), 'This draft has already been started.');
  assert.equal(refusalWords(conflict('changed')), 'This draft was changed on another device.');
  assert.equal(refusalWords(conflict(undefined, 'Saved draft not found.')), 'Saved draft not found.');
});

test("a save's answer: a 409 stops the saving, unless it came after the wizard's own Start; other errors fail", () => {
  assert.equal(saveOutcome(null), 'saved');
  assert.equal(saveOutcome(conflict('changed')), 'stopped');
  assert.equal(saveOutcome(conflict('started'), { started: true }), 'ignored');
  assert.equal(saveOutcome(Object.assign(new Error('Network Error'), { status: undefined })), 'failed');
  assert.equal(saveOutcome(Object.assign(new Error('Server error'), { status: 500 }), { started: true }), 'failed');
});

// The saver with a stand-in save and a clock the test runs by hand.
function harness(answer = () => Promise.resolve({ savedAt: 'S1' })) {
  const jobs = new Map();
  let next = 0;
  const clock = {
    later: (run, ms) => (jobs.set(++next, { run, ms }), next),
    cancel: (id) => jobs.delete(id),
  };
  const saves = [];
  const outlived = []; // for each save: sent so that it outlives a closing tab
  const reports = [];
  const saver = createSaver(
    (id, body, outlives) => (saves.push({ id, ...body }), outlived.push(outlives), answer(saves.length)),
    (news) => reports.push(news),
    clock
  );
  const waiting = () => [...jobs.values()].map((job) => job.ms);
  const runAll = async () => {
    const due = [...jobs.values()];
    jobs.clear();
    for (const job of due) await job.run();
  };
  return { saver, saves, outlived, reports, waiting, runAll };
}
const body = (name) => JSON.stringify({ assessmentName: name, audience: null, config: result });

test('opening saves nothing; changes are saved once, about a second after the last, with the savedAt it last saw', async () => {
  const { saver, saves, reports, waiting, runAll } = harness((n) => Promise.resolve({ savedAt: `S${n}` }));
  assert.equal(saver.see('a1', null, null), null, 'nothing while it reads');
  assert.equal(saver.see('a1', body('Year 6'), 'S0'), 'opened');
  assert.deepEqual(waiting(), []);
  saver.see('a1', body('Year 6 sc'), 'S0');
  saver.see('a1', body('Year 6 science'), 'S0');
  assert.deepEqual(waiting(), [WAIT_MS], 'one waiting save');
  await runAll();
  assert.deepEqual(saves, [
    { id: 'a1', assessmentName: 'Year 6 science', audience: null, config: result, baseSavedAt: 'S0' },
  ]);
  assert.deepEqual(reports, [{ waiting: true }, { failed: false, waiting: false }], 'Saving…, then Draft saved');
  saver.see('a1', body('Year 6 science test'), 'S0');
  await runAll();
  assert.equal(saves[1].baseSavedAt, 'S1', 'the savedAt the last save got back');
  saver.see('a1', body('Year 6 science test'), 'S0');
  assert.deepEqual(waiting(), [], 'nothing new to save');
});

test('one save at a time: a change made while a save runs is saved after it', async () => {
  let finish;
  const { saver, saves, waiting, runAll } = harness((n) =>
    n === 1 ? new Promise((resolve) => (finish = () => resolve({ savedAt: 'S1' }))) : Promise.resolve({ savedAt: 'S2' })
  );
  saver.see('a1', body('A'), null);
  saver.see('a1', body('B'), null);
  const first = runAll();
  saver.see('a1', body('C'), null);
  await runAll(); // the second timer finds the first save still running
  assert.equal(saves.length, 1);
  finish();
  await first;
  assert.deepEqual(waiting(), [WAIT_MS], 'the change is saved next');
  await runAll();
  assert.deepEqual(
    saves.map((s) => [s.assessmentName, s.baseSavedAt]),
    [
      ['B', null],
      ['C', 'S1'],
    ]
  );
});

test('Start cancels a waiting save, and a save refused after it is ignored (Q1-11)', async () => {
  const waitingSave = harness();
  waitingSave.saver.see('a1', body('A'), null);
  waitingSave.saver.see('a1', body('B'), null);
  waitingSave.saver.stop();
  assert.deepEqual(waitingSave.waiting(), []);
  let refuse;
  const inFlight = harness(() => new Promise((_, reject) => (refuse = () => reject(conflict('started')))));
  inFlight.saver.see('a1', body('A'), null);
  inFlight.saver.see('a1', body('B'), null);
  const running = inFlight.runAll();
  inFlight.saver.stop();
  refuse();
  await running;
  assert.deepEqual(inFlight.reports, [{ waiting: true }], 'no line: the wizard started it itself');
});

test('a 409 stops the saving with its words (Q1-12); a failed save says so and tries again', async () => {
  const changed = harness(() => Promise.reject(conflict('changed')));
  changed.saver.see('a1', body('A'), 'S0');
  changed.saver.see('a1', body('B'), 'S0');
  await changed.runAll();
  const words = 'This draft was changed on another device.';
  assert.deepEqual(changed.reports, [{ waiting: true }, { refused: words, successor: undefined }]);
  changed.saver.see('a1', body('C'), 'S0');
  assert.deepEqual(changed.waiting(), [], 'nothing saves after it');
  const flaky = harness((n) =>
    n === 1 ? Promise.reject(new Error('Network Error')) : Promise.resolve({ savedAt: 'S1' })
  );
  flaky.saver.see('a1', body('A'), null);
  flaky.saver.see('a1', body('B'), null);
  await flaky.runAll();
  assert.deepEqual(flaky.reports, [{ waiting: true }, { failed: true }]);
  assert.deepEqual(flaky.waiting(), [RETRY_MS]);
  await flaky.runAll();
  assert.deepEqual(flaky.reports.at(-1), { failed: false, waiting: false }, 'Draft saved again');
});

// Phase 1.73, QA's find 2: the last words typed were lost when the page was left within a second.
test('left or closed within a second: the waiting change goes at once, and one made during a save goes after it', async () => {
  const closing = harness();
  closing.saver.see('a1', body('A'), 'S0');
  closing.saver.see('a1', body('B'), 'S0');
  assert.equal(closing.saver.close(), false, 'the browser need not ask');
  assert.deepEqual([closing.saves.length, closing.outlived, closing.waiting()], [1, [true], []]);
  const long = harness();
  long.saver.see('a1', body('A'), 'S0');
  long.saver.see('a1', body('ö'.repeat(31000)), 'S0');
  assert.equal(long.saver.close(), true, 'too long to outlive the page: sent at once, and the browser asks');
  assert.deepEqual(long.outlived, [false]);
  let finish;
  const left = harness((n) =>
    n === 1 ? new Promise((resolve) => (finish = () => resolve({ savedAt: 'S1' }))) : Promise.resolve({ savedAt: 'S2' })
  );
  left.saver.see('a1', body('A'), 'S0');
  left.saver.see('a1', body('B'), 'S0');
  const first = left.runAll();
  left.saver.see('a1', body('C'), 'S0');
  left.saver.end();
  assert.equal(left.saves.length, 1, 'one save at a time');
  finish();
  await first;
  assert.deepEqual(left.waiting(), [0]);
  await left.runAll();
  assert.deepEqual(
    left.saves.map((s) => s.assessmentName),
    ['B', 'C']
  );
  const nothing = harness();
  nothing.saver.see('a1', body('A'), 'S0');
  nothing.saver.end();
  assert.equal(nothing.saves.length, 0, 'nothing to send');
});

test('left without a connection: it tries five times and then gives up; a change taken back is no change', async () => {
  const { saver, saves, reports, waiting, runAll } = harness(() => Promise.reject(new Error('Network Error')));
  saver.see('a1', body('A'), 'S0');
  saver.see('a1', body('B'), 'S0');
  saver.end();
  for (let i = 0; i < 9; i += 1) {
    await Promise.resolve();
    await runAll();
  }
  assert.equal(saves.length, 5);
  assert.deepEqual(waiting(), []);
  const back = harness();
  back.saver.see('a1', body('A'), 'S0');
  back.saver.see('a1', body('B'), 'S0');
  back.saver.see('a1', body('A'), 'S0');
  assert.deepEqual(back.reports, [{ waiting: true }, { waiting: false }]);
  assert.equal(reports[0].waiting, true);
});

test('a new reading opens its own draft: nothing is sent for it until it changes', async () => {
  const { saver, saves, runAll } = harness();
  saver.see('a1', body('A'), 'S0');
  saver.see('a1', null, 'S0'); // Read again runs: nothing saves
  assert.equal(saver.see('a2', body('A'), null), 'opened');
  saver.see('a2', body('B'), null);
  await runAll();
  assert.deepEqual(
    saves.map((s) => [s.id, s.baseSavedAt]),
    [['a2', null]]
  );
});

test('a draft that was read somewhere else names its successor, and that one saves again (Phase 1.73)', async () => {
  const replaced = Object.assign(conflict('replaced'), { successor: 'a2' });
  const { saver, saves, reports, waiting, runAll } = harness((n) =>
    n === 1 ? Promise.reject(replaced) : Promise.resolve({ savedAt: 'S9' })
  );
  saver.see('a1', body('A'), 'S0');
  saver.see('a1', body('B'), 'S0');
  await runAll();
  assert.deepEqual(reports.at(-1), { refused: 'This draft was read again elsewhere.', successor: 'a2' });
  assert.equal(saver.see('a2', body('A'), 'S5'), 'opened');
  assert.deepEqual(reports.at(-1), { refused: '' });
  saver.see('a2', body('C'), 'S5');
  assert.deepEqual(waiting(), [WAIT_MS]);
  await runAll();
  assert.deepEqual([saves[1].id, saves[1].baseSavedAt], ['a2', 'S5']);
});

test('a failed Start lets saving go on; a save refused before it keeps everything stopped', async () => {
  const failedStart = harness();
  failedStart.saver.see('a1', body('A'), null);
  failedStart.saver.see('a1', body('B'), null);
  failedStart.saver.stop();
  failedStart.saver.resume();
  assert.deepEqual(failedStart.waiting(), [WAIT_MS], 'the change waits to be saved again');
  await failedStart.runAll();
  assert.deepEqual(failedStart.saves.length, 1);
  const refused = harness(() => Promise.reject(conflict('changed')));
  refused.saver.see('a1', body('A'), null);
  refused.saver.see('a1', body('B'), null);
  await refused.runAll();
  refused.saver.stop();
  refused.saver.resume();
  refused.saver.see('a1', body('C'), null);
  assert.deepEqual(refused.waiting(), []);
});

// Start through startDraft with a stand-in saver, which records what it was told.
function starting() {
  const calls = [];
  const saver = { stop: () => calls.push('stop'), resume: () => calls.push('resume') };
  const notes = { refuse: (words) => calls.push(`refuse: ${words}`), refresh: () => calls.push('refresh') };
  return { calls, saver, notes };
}

test('Start stops the saver first, and a started draft leaves the drafts list', async () => {
  const { calls, saver, notes } = starting();
  const job = await startDraft(saver, () => (calls.push('run'), Promise.resolve({ jobId: 'j1' })), notes);
  assert.deepEqual(job, { jobId: 'j1' });
  assert.deepEqual(calls, ['stop', 'run', 'refresh']);
});

test("a Start refused with 409 shows its words once, and saving doesn't go on (design §3.6)", async () => {
  const { calls, saver, notes } = starting();
  const used = Object.assign(new Error('This draft has already been started.'), { status: 409 });
  await assert.rejects(
    startDraft(saver, () => Promise.reject(used), notes),
    (error) => error === used && error.shown === true
  );
  assert.deepEqual(calls, ['stop', 'refuse: This draft has already been started.']);
  const removed = Object.assign(new Error('Conflict'), { status: 409, reason: 'removed' });
  await assert.rejects(startDraft(saver, () => Promise.reject(removed), notes));
  assert.equal(calls.at(-1), 'refuse: This draft was deleted.', 'by its reason when the error keeps one');
});

test("any other failed Start goes on to the wizard's own message, and saving goes on", async () => {
  const { calls, saver, notes } = starting();
  const invalid = Object.assign(new Error('Add answer sheets.'), { status: 422 });
  await assert.rejects(
    startDraft(saver, () => Promise.reject(invalid), notes),
    (error) => error === invalid && error.shown === false
  );
  assert.deepEqual(calls, ['stop', 'resume']);
});

test('a failed Read again goes back to the draft it was to replace, also after a reload (Q2-19)', () => {
  const reading = (status) => ({ status, replaces_analysis_id: 'a1', draft: {} });
  assert.equal(backTo(reading('failed')), 'a1', 'the status view keeps it, so a reloaded page has it too');
  assert.equal(backTo(reading('interrupted')), 'a1');
  assert.equal(backTo(reading('running')), null, 'not while it reads');
  assert.equal(backTo(reading('completed')), null, 'a success takes its place');
  assert.equal(backTo({ status: 'failed', replaces_analysis_id: null }), null, 'a first reading has nowhere to go');
});

test('a refused Draft with AI leaves the draft saving, and paused saving never reads Draft saved (QD gap 3, D44)', () => {
  const draft = { retry: false, closed: '', otherSpace: false, analysisId: 'a1', draftId: 'a1', config: result };
  // Draft with AI cleared `analysis` for its request; the 422 left it cleared, and the wizard is back in set-up.
  assert.deepEqual(savingState({ ...draft, analysis: null, status: 'setup' }), { ready: true, paused: false });
  assert.deepEqual(savingState({ ...draft, analysis: null, status: 'parsing' }), { ready: false, paused: false });
  // Left on a failed reading with no way back: the edits can't save, so the subtitle says so.
  const failed = { ...draft, analysisId: 'b2', analysis: { status: 'failed' }, status: 'setup' };
  assert.deepEqual(savingState(failed), { ready: false, paused: true });
  const replaced = { ...draft, analysisId: 'b2', analysis: { status: 'completed' }, status: 'reviewing' };
  assert.deepEqual(savingState(replaced), { ready: true, paused: false }, 'a new reading opens its own draft');
  assert.deepEqual(savingState({ ...draft, closed: 'This draft was deleted.', status: 'setup' }), {
    ready: false,
    paused: false,
  });
});

test('a draft with no questions yet saves its name and students: named, or a first reading that failed (Phase 1.73)', () => {
  const draft = { retry: false, closed: '', otherSpace: false, analysisId: 'a1', config: null, status: 'reviewing' };
  const named = { ...draft, analysis: { status: 'completed', state: 'named' } };
  assert.deepEqual(savingState(named), { ready: true, paused: false });
  const failed = { ...draft, analysis: { status: 'failed', state: 'failed', replaces_analysis_id: null } };
  assert.deepEqual(savingState(failed), { ready: true, paused: false });
  const again = { ...failed, analysis: { ...failed.analysis, replaces_analysis_id: 'a0' } };
  assert.equal(savingState(again).ready, false, 'it goes back to its own draft');
  assert.equal(savingState({ ...named, status: 'parsing' }).ready, false, 'not while its paper is on its way');
  assert.equal(savingState({ ...named, analysisId: null }).ready, false, 'not before the address has it');
  assert.equal(savingState({ ...draft, analysis: { status: 'completed' } }).ready, false, 'an older server has none');
});
