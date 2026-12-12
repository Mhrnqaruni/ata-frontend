// Adding files never loses the questions (Phase 1.64, T-C1): a file change after a reading keeps them, and "the files
// differ" is worked out from the files that were read, by names, sizes and order, with no flag and no hashing.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { filesChanged, initialStateV2, wizardReducerV2 } from '../src/pages/assessments/NewAssessmentV2.state.js';

const paper = { name: 'year6-science-paper.png', size: 40960 };
const page2 = { name: 'year6-science-paper-page2.png', size: 38912 };
const key = { name: 'year6-science-answer-key.png', size: 38000 };
const questions = (text) => ({ sections: [{ id: 's1', title: 'A', questions: [{ id: 'q1', text, maxScore: 1 }] }] });
const reading = questions('What does a plant need to make food?');

const run = (state, ...actions) => actions.reduce(wizardReducerV2, state);
const setPaper = (payload) => ({ type: 'SET_QUESTION_FILES', payload });
const setKey = (payload) => ({ type: 'SET_ANSWER_KEY_FILES', payload });
// The wizard's poll: a reading's files download (RESTORE_ANALYSIS), then its result is applied, or it fails.
const download = (questionFiles, answerKeyFiles, extra = {}) => ({
  type: 'RESTORE_ANALYSIS',
  payload: { assessmentName: 'Year 6 science test', questionFiles, answerKeyFiles, ...extra },
});
const opened = (questionFiles = [paper], answerKeyFiles = [key]) =>
  run(initialStateV2, { type: 'START_PARSING' }, download(questionFiles, answerKeyFiles), {
    type: 'PARSE_SUCCESS',
    payload: reading,
  });

test('just opened, the files are the same; a file added keeps the questions, and the files differ', () => {
  const state = opened();
  assert.equal(filesChanged(state), false);
  const added = run(state, setPaper([paper, page2]));
  assert.equal(added.config, reading, 'the questions are kept');
  assert.equal(filesChanged(added), true);
  assert.equal(filesChanged(run(state, setKey([{ name: 'new-key.pdf', size: 1200 }]))), true, 'the key replaced');
  assert.equal(filesChanged(run(state, setKey([]))), true, 'the key removed');
});

test('adding a file and removing it gives the same files; another order, name or size differs', () => {
  const state = opened([paper, page2]);
  const back = run(
    state,
    setPaper((files) => [...files, key]),
    setPaper((files) => files.filter((f) => f !== key))
  );
  assert.equal(filesChanged(back), false);
  assert.equal(back.config, reading);
  assert.equal(filesChanged(run(state, setPaper([page2, paper]))), true, 'another order');
  assert.equal(filesChanged(run(state, setPaper([paper, { ...page2, size: 1 }]))), true, 'another size');
  assert.equal(filesChanged(run(state, setPaper([paper, { ...page2, name: 'p2.png' }]))), true, 'another name');
  // A new copy of the same files (new objects, the same names and sizes) is the same.
  assert.equal(filesChanged(run(state, setPaper([{ ...paper }, { ...page2 }]))), false);
});

test('Read again: while it runs and after a failure the files still differ; after success they are the same', () => {
  const changed = run(opened(), setPaper([paper, page2]));
  // Read again posts every file; the new reading's copies come back while it runs.
  const running = run(changed, { type: 'START_PARSING' }, download([paper, page2], [key]));
  assert.equal(running.config, reading, 'the old questions stay on screen');
  assert.equal(filesChanged(running), true);
  const failed = run(running, { type: 'PARSE_FAILURE', payload: 'The documents could not be read.' });
  assert.equal(filesChanged(failed), true, 'still read-only');
  assert.equal(failed.config, reading);
  assert.equal(filesChanged(run(failed, setPaper([paper]))), false, 'removing the added file makes them match again');
  const newReading = questions('What does a plant need to grow?');
  const done = run(running, { type: 'PARSE_SUCCESS', payload: newReading });
  assert.equal(filesChanged(done), false);
  assert.equal(done.config, newReading, 'the new questions replace the old ones');
});

test('while a draft opens, nothing differs: before its files download, and with a set-up it carries', () => {
  assert.equal(filesChanged(run(initialStateV2, { type: 'START_PARSING' })), false);
  // A Draft with AI reading opened after a reload carries its questions in the draft (draft.config).
  const carried = run(initialStateV2, { type: 'START_PARSING' }, download([paper], [key], { config: reading }));
  assert.equal(filesChanged(carried), false);
  assert.equal(filesChanged(run(carried, setPaper([paper, page2]))), true);
});

test('before a reading, a file change works as today: no questions, nothing differs, the error clears', () => {
  const state = run({ ...initialStateV2, error: 'Reading failed.' }, setPaper([paper]), setKey([key]));
  assert.equal(state.config, null);
  assert.equal(state.error, null);
  assert.deepEqual(state.questionFiles, [paper]);
  assert.equal(filesChanged(state), false);
});

test('a retry keeps its questions; adding a file shows Read again, and removing it brings back editing', () => {
  const draft = { config: { ...reading, assessmentName: 'Year 6 science test' }, uploadMode: 'batch', files: [] };
  const retry = run(initialStateV2, { type: 'RESTORE_RETRY', payload: draft });
  assert.equal(filesChanged(retry), false);
  const added = run(retry, setPaper([paper]));
  assert.equal(added.config, draft.config);
  assert.equal(filesChanged(added), true);
  assert.equal(filesChanged(run(added, setPaper([]))), false);
});
