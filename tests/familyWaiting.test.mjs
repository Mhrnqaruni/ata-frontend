// The waiting page's words and steps (Phase 1.71, design B5): a step is ticked only when the server says it has begun.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  endWords,
  isOneUpload,
  photoOf,
  sentenceAfter,
  stepsOf,
  stillHere,
  waitingWords,
} from '../src/areas/family/result/waiting.js';

const marks = (activity) => stepsOf(activity, 'Kai').map((step) => [step.words, step.state]);

test('a homework check: two lines when nobody knows the step, four when the server says', () => {
  assert.deepEqual(marks({ kind: 'check', step: null }), [
    ['We have your photo', 'done'],
    ['Checking every answer', 'now'],
  ]);
  assert.deepEqual(marks({ kind: 'check', step: 'sent' }), [
    ['We have your photo', 'done'],
    ['Reading what Kai wrote', 'now'],
    ['Checking every answer', ''],
    ['Writing it in easy words', ''],
  ]);
  assert.deepEqual(marks({ kind: 'check', step: 'reading' }), marks({ kind: 'check', step: 'sent' }));
  assert.deepEqual(
    marks({ kind: 'check', step: 'checking' }).map(([, state]) => state),
    ['done', 'done', 'now', '']
  );
  assert.deepEqual(
    marks({ kind: 'check', step: 'writing' }).map(([, state]) => state),
    ['done', 'done', 'done', 'now']
  );
});

test('what’s made from photos or files says we have them; from a topic there’s nothing to have', () => {
  const fromPhoto = { kind: 'quiz', materialId: 'm1', count: 5, step: 'writing' };
  assert.deepEqual(marks(fromPhoto), [
    ['We have your photo', 'done'],
    ['Writing 5 questions', 'now'],
    ['Checking them', ''],
  ]);
  const sourceFiles = [
    { name: 'a.jpg', mime: 'image/jpeg' },
    { name: 'Plants worksheet.pdf', mime: 'application/pdf' },
  ];
  assert.deepEqual(marks({ kind: 'story', materialIds: ['m1', 'm2'], sourceFiles, step: 'checking' }), [
    ['We have your files', 'done'],
    ['Writing it', 'done'],
    ['Checking it', 'now'],
  ]);
  assert.equal(marks({ kind: 'check', materialId: 'm1', sourceFiles: [sourceFiles[1]] })[0][0], 'We have your file');
  assert.deepEqual(marks({ kind: 'quiz', materialId: null, materialIds: ['None'], count: 5, step: 'checking' }), [
    ['Writing 5 questions', 'done'],
    ['Checking them', 'now'],
  ]);
  assert.deepEqual(marks({ kind: 'story', step: 'sent' }), [
    ['Writing it', 'now'],
    ['Checking it', ''],
  ]);
});

test('the photo of a thing: its material, never the server’s "None"', () => {
  assert.equal(photoOf({ materialId: 'm1', materialIds: ['m1'] }), 'm1');
  assert.equal(photoOf({ materialId: null, materialIds: ['None'] }), '');
  assert.equal(photoOf({ materialIds: ['m2'] }), 'm2');
});

const JPEG = { name: 'a.jpg', mime: 'image/jpeg' };
const PDF = { name: 'Plants worksheet.pdf', mime: 'application/pdf' };

test('"Wrong photo?" stands only where all of it is one upload of photos', () => {
  const one = { materialIds: ['m1'], sourceFiles: [JPEG] };
  assert.equal(isOneUpload({ kind: 'check', ...one, sourceFiles: [JPEG, JPEG] }), true);
  assert.equal(isOneUpload({ kind: 'quiz', focus: '', ...one }), true); // "Make a quiz from it"
  assert.equal(isOneUpload({ kind: 'quiz', focus: 'halves', ...one }), false); // from a result, or with her words
  assert.equal(isOneUpload({ kind: 'quiz', focus: '', ...one, materialIds: ['m1', 'm2'] }), false);
  assert.equal(isOneUpload({ kind: 'test', focus: '', ...one }), false); // only "Practise" makes one
  assert.equal(isOneUpload({ kind: 'check', ...one, sourceFiles: [PDF] }), false);
  assert.equal(isOneUpload({ kind: 'quiz', focus: '', materialIds: ['None'], sourceFiles: [] }), false);
});

test('after something failed, what she sent is still here, and a file is never called a photo', () => {
  assert.equal(stillHere([JPEG]), 'Your photo is still here.');
  assert.equal(stillHere([JPEG, JPEG]), 'Your photos are still here.');
  assert.equal(stillHere([PDF]), 'Your file is still here.');
  assert.equal(stillHere([JPEG, PDF]), 'Your files are still here.');
});

test('the words by kind, and how the sentence changes with the wait', () => {
  const check = waitingWords({ kind: 'check' }, 'Kai');
  assert.equal(check.title, 'We’re checking Kai’s homework');
  assert.match(check.sentences[0], /about 20 seconds/);
  assert.match(waitingWords({ kind: 'quiz' }, 'Kai').sentences[0], /^This takes about 20 seconds\. You can leave/);
  const fromFiles = (kind) => waitingWords({ kind, materialIds: ['m1'] }, 'Kai').sentences[0];
  assert.match(fromFiles('quiz'), /^This takes about half a minute\. You can leave/);
  assert.match(fromFiles('test'), /^About a minute/);
  const hard = (count, difficulty = 'Challenge') =>
    waitingWords({ kind: 'quiz', count, difficulty }, 'Kai').sentences[0];
  assert.match(hard(10), /about half a minute/);
  assert.match(hard(5) + hard(10, 'Standard'), /about 20 seconds.*about 20 seconds/);
  assert.match(fromFiles('check'), /about 20 seconds/);
  assert.match(waitingWords({ kind: 'test' }, 'Kai').sentences[0], /^About a minute/);
  assert.equal(waitingWords({ kind: 'test' }, 'Kai').title, 'We’re making Kai’s test');
  assert.deepEqual(marks({ kind: 'test', count: 12, step: 'checking' }), [
    ['Writing 12 questions', 'done'],
    ['Checking them', 'now'],
  ]);
  assert.equal(waitingWords({ kind: 'mindmap' }, 'Kai').title, 'We’re making a mind map for Kai');
  assert.deepEqual([0, 39_999, 40_000, 119_999, 120_000, 9e9, NaN].map(sentenceAfter), [0, 0, 1, 1, 2, 2, 0]);
  assert.deepEqual(
    [79_999, 80_000, 120_000].map((waited) => sentenceAfter(waited, 'test')),
    [0, 1, 2]
  );
});

test('what is heard when the waiting is over', () => {
  assert.equal(endWords({ kind: 'check', status: 'completed' }, 'Kai'), 'Kai’s homework is checked.');
  assert.equal(endWords({ kind: 'quiz', status: 'completed' }, 'Kai'), 'Kai’s quiz is ready.');
  assert.equal(endWords({ kind: 'check', status: 'needs_input', materialId: 'm1' }, 'Kai'), 'We need one more photo.');
  assert.equal(endWords({ kind: 'quiz', status: 'needs_input', materialId: null }, 'Kai'), 'We need a photo of it.');
  const dark = { kind: 'check', status: 'needs_input', result: { unreadable: true } };
  assert.equal(endWords(dark, 'Kai'), 'We can’t check this yet.');
  assert.equal(endWords({ kind: 'check', status: 'failed' }, 'Kai'), 'That didn’t work.');
});

test('a child’s cry for help: the end of the waiting says only that we didn’t', () => {
  const serious = { kind: 'check', status: 'completed', serious: true, result: { explanation: 'Some words.' } };
  assert.equal(endWords(serious, 'Kai'), 'We didn’t check this one.');
  assert.equal(endWords({ ...serious, kind: 'story' }, 'Kai'), 'We didn’t make this one.');
});
