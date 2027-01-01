// A quiz with no title yet (Phase 1.73, step 6.1; design.md 12.4): a new draft is kept from its first question on, under
// "Untitled quiz", the editor's field stays empty, and finishing, sharing and copying still ask for a real title.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/quizzes/untitled.js';
export { quizProblems } from './src/areas/quizzes/editor/draft.js';
export { newQuiz, payloadOf, quizFrom, reduce, initialState } from './src/areas/quizzes/editor/editorState.js';
export { blankQuestion } from './src/areas/quizzes/editor/questionModel.js';
export { sharingItems } from './src/areas/quizzes/library/sharing.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
});
const q = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

const { blankQuestion } = q;
const question = { key: 'k1', question_type: 'short_answer', question_text: 'What is osmosis?', correct_answer: [] };
const draft = (extra = {}) => ({ ...q.newQuiz(), ...extra });

test('a draft is kept from its first question on, and an empty form never is', () => {
  for (const [what, quiz, kept] of [
    ['nothing typed', draft(), false],
    ['only spaces in the title', draft({ title: '  ' }), false],
    ['a class chosen, but no title and no question', draft({ audience: { class_ids: ['c'], tag_ids: [] } }), false],
    ['a title alone', draft({ title: 'Cells' }), true],
    ['a new question with nothing written in it', draft({ questions: [blankQuestion()] }), false],
    ['a question alone', draft({ questions: [question] }), true],
    [
      'an answer typed before its question',
      draft({ questions: [{ ...blankQuestion(), options: ['', 'A cell'] }] }),
      true,
    ],
    ['saved before, then its questions and title taken out', draft({ id: 'q1' }), true],
  ]) {
    assert.equal(q.isKept(quiz), kept, what);
    // What holds a draft's save says the same, in today's words.
    const held = q.quizProblems(quiz, { draft: true }).map((problem) => problem.text);
    assert.deepEqual(held, kept ? [] : ['Give the quiz a title'], what);
  }
});

test('finishing still asks for a real title', () => {
  const finished = draft({ questions: [{ ...question, correct_answer: ['water moving'] }] });
  assert.deepEqual(q.quizProblems(finished), [{ text: 'Give the quiz a title', field: 'title' }]);
  assert.deepEqual(q.quizProblems({ ...finished, title: 'Osmosis' }), []);
});

test('it goes to the server under our name, and comes back to an empty field', () => {
  const sent = (title) => q.payloadOf(draft({ title, questions: [question] })).title;
  assert.deepEqual([sent(''), sent('  '), sent(' Osmosis ')], ['Untitled quiz', 'Untitled quiz', 'Osmosis']);
  const field = (status, title) => q.quizFrom({ id: 'q1', status, title, questions: [] }).title;
  assert.equal(field('draft', 'Untitled quiz'), '');
  assert.equal(field('draft', 'Osmosis'), 'Osmosis');
  assert.equal(field('published', 'Untitled quiz'), 'Untitled quiz', 'a quiz in use keeps whatever it is called');
  // Opened and saved again without a title it's still ours, and nothing counts as changed by opening it.
  const opened = q.reduce(q.initialState(), {
    type: 'load',
    quiz: q.quizFrom({ id: 'q1', status: 'draft', title: 'Untitled quiz', questions: [] }),
  });
  assert.deepEqual([q.payloadOf(opened.quiz).title, opened.version], ['Untitled quiz', 0]);
});

test('an untitled draft offers no Share, and may still be copied into the organisation or stop being shared', () => {
  const oak = { organization: { id: 'org-1', name: 'Oakfield' }, inOrganization: true };
  const row = { id: 'q1', status: 'draft', state: 'draft', title: 'Untitled quiz', question_count: 6 };
  assert.deepEqual(q.sharingItems(row, oak), []);
  assert.deepEqual(q.sharingItems({ ...row, title: 'Osmosis' }, oak), ['share']);
  assert.deepEqual(q.sharingItems({ ...row, shared_at: '2026-12-31T02:00:00Z' }, oak), ['share']);
  assert.deepEqual(q.sharingItems(row, { ...oak, inOrganization: false }), ['copyToOrg']);
});
