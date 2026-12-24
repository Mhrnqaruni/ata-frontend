// What a parent ticked as hard for a child (follow-up, design C11): which tick changes what.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import { biggerWriting, getsTired, noMinutes, quizCount, testCount, withCount } from '../src/areas/family/helps.js';

const ticked = (...helps) => ({ displayName: 'Kai', helps });

test('a child without the list, or with an empty one, has nothing ticked', () => {
  for (const child of [undefined, null, {}, { helps: null }, ticked()]) {
    assert.equal(biggerWriting(child), false);
    assert.equal(noMinutes(child), false);
    assert.equal(getsTired(child), false);
    assert.deepEqual([quizCount(child), testCount(child)], [5, 10]);
  }
});

test('each tick changes its own thing and nothing else', () => {
  const seen = (child) => [biggerWriting(child), noMinutes(child), getsTired(child)];
  assert.deepEqual(seen(ticked('writing')), [true, false, false]);
  assert.deepEqual(seen(ticked('nervous')), [false, true, false]);
  assert.deepEqual(seen(ticked('tired')), [false, false, true]);
  assert.deepEqual(seen(ticked('reading', 'steps')), [false, false, false]);
  assert.deepEqual(seen(ticked('reading', 'writing', 'nervous', 'tired', 'steps')), [true, true, true]);
});

test('a child who gets tired has 3 questions in a quiz and 5 in a test', () => {
  assert.deepEqual([quizCount(ticked('tired')), testCount(ticked('tired'))], [3, 5]);
});

test('a button that makes something at once asks for what is chosen already', () => {
  const tired = ticked('tired');
  assert.equal(withCount(tired, { kind: 'quiz' }).count, 3);
  assert.equal(withCount(ticked(), { kind: 'quiz' }).count, 5);
  assert.equal(withCount(tired, { kind: 'quiz', count: 10 }).count, 10, 'she chose more, or it is made like one of 10');
  for (const kind of ['flashcards', 'story', 'mindmap', 'test']) assert.equal(withCount(tired, { kind }).count, 5);
  assert.deepEqual(withCount(tired, { kind: 'quiz', topic: 'x' }), { kind: 'quiz', topic: 'x', count: 3 });
});
