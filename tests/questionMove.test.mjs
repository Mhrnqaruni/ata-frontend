// Moving a question from its card (Phase 1.52, QA's L11 P2): any quiz of 2 or more questions can be reordered, Move up is
// off on the first question and Move down on the last, and a move is the same whole-quiz change the outline makes.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/quizzes/editor/questionModel.js';
export * from './src/areas/quizzes/editor/editorState.js';
export { CARD, QUESTIONS } from './src/areas/quizzes/editor/words.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
});
const m = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

const question = (text) => ({ ...m.blankQuestion('true_false'), key: `k-${text}`, question_text: text });
const quizOf = (...texts) => ({ ...m.newQuiz(), title: 'Cells', questions: texts.map(question) });
const stateOf = (...texts) => ({ ...m.initialState(quizOf(...texts)), version: 3, savedVersion: 3 });
const order = (state) => state.quiz.questions.map((each) => each.question_text);

test('the first question can only move down and the last only up, and one question cannot move at all', () => {
  assert.deepEqual(m.moveTargets(0, 1), { up: null, down: null }, 'a quiz of one question has nothing to move');
  assert.deepEqual(m.moveTargets(0, 2), { up: null, down: 1 });
  assert.deepEqual(m.moveTargets(1, 2), { up: 0, down: null });
  assert.deepEqual(m.moveTargets(0, 5), { up: null, down: 1 }, 'Move up is off on the first');
  assert.deepEqual(m.moveTargets(4, 5), { up: 3, down: null }, 'Move down is off on the last');
  assert.deepEqual(m.moveTargets(2, 5), { up: 1, down: 3 });
  for (let count = 2; count < 10; count += 1) {
    const ups = Array.from({ length: count }, (_, index) => m.moveTargets(index, count).up);
    const downs = Array.from({ length: count }, (_, index) => m.moveTargets(index, count).down);
    assert.equal(ups.filter((to) => to === null).length, 1, `${count} questions: exactly one can't go up`);
    assert.equal(downs.filter((to) => to === null).length, 1, `${count} questions: exactly one can't go down`);
  }
});

test('a move puts the question one place up or down, and is a change to save', () => {
  const state = stateOf('A', 'B', 'C', 'D');
  const up = m.reduce(state, { type: 'move', from: 2, to: m.moveTargets(2, 4).up });
  assert.deepEqual(order(up), ['A', 'C', 'B', 'D']);
  const down = m.reduce(state, { type: 'move', from: 1, to: m.moveTargets(1, 4).down });
  assert.deepEqual(order(down), ['A', 'C', 'B', 'D'], 'Move down on B is Move up on C');
  assert.equal(
    up.version,
    state.version + 1,
    'it counts as a change, so a draft autosaves and others offer Save changes'
  );
  assert.equal(up.savedVersion, state.savedVersion, 'and the server does not have it yet');
  assert.deepEqual(order(state), ['A', 'B', 'C', 'D'], 'the state it came from is untouched');
});

test('at an end a move does nothing, so a disabled button and the state agree', () => {
  const state = stateOf('A', 'B', 'C');
  const { up } = m.moveTargets(0, 3);
  assert.equal(up, null);
  assert.equal(m.moveItem(state.quiz.questions, 0, -1), state.quiz.questions, 'the first cannot go before itself');
  assert.equal(m.moveItem(state.quiz.questions, 2, 3), state.quiz.questions, 'the last cannot go past itself');
});

test('pressing Move down again and again takes a question to the end, and no further', () => {
  let state = stateOf('A', 'B', 'C', 'D');
  let index = 0;
  for (;;) {
    const { down } = m.moveTargets(index, state.quiz.questions.length);
    if (down === null) break;
    state = m.reduce(state, { type: 'move', from: index, to: down });
    index = down;
  }
  assert.deepEqual(order(state), ['B', 'C', 'D', 'A']);
  assert.equal(index, 3);
  assert.equal(state.version, 3 + 3, 'three moves, three changes');
});

test('two questions swap, and the saved quiz holds the new order', () => {
  const state = m.reduce(stateOf('A', 'B'), { type: 'move', from: 0, to: m.moveTargets(0, 2).down });
  assert.deepEqual(order(state), ['B', 'A']);
  const saved = m.payloadOf(state.quiz).questions;
  assert.deepEqual(
    saved.map((each) => [each.order_index, each.question_text]),
    [
      [0, 'B'],
      [1, 'A'],
    ],
    'the whole-quiz save the outline uses sends the order, with no route of its own'
  );
});

test('the buttons and what a screen reader hears say what they do', () => {
  assert.equal(m.CARD.moveUp, 'Move up');
  assert.equal(m.CARD.moveDown, 'Move down');
  assert.equal(m.QUESTIONS.movedTo(2, 5), 'Question moved to place 2 of 5');
});
