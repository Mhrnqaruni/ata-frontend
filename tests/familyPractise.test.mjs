// "Practise" (Phase 1.71, design B7): which kinds have a page of their own, and what the newest topic's button says.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import { KINDS, kindAt, practiseKey, TEST_KEY, topicHint } from '../src/areas/family/practise/practiseKinds.js';

test('cards, a story and a mind map each have their own page; anything else is the quiz', () => {
  assert.deepEqual(
    Object.entries(KINDS).map(([key, made]) => [key, made.kind]),
    [
      ['cards', 'flashcards'],
      ['story', 'story'],
      ['mind-map', 'mindmap'],
    ]
  );
  assert.equal(kindAt('story').button, 'Make a story');
  assert.equal(kindAt(undefined), null);
  assert.equal(kindAt('toString'), null);
  assert.equal(kindAt(TEST_KEY), null, 'a test is the page’s second half, not a small page');
  // "Type it instead" leads back to the page where that kind is made; a quiz has the first one.
  assert.deepEqual(['mindmap', 'test', 'quiz', 'check'].map(practiseKey), ['mind-map', TEST_KEY, undefined, undefined]);
});

test('"This was hard last time" is said only when it was, and a press says it is working', () => {
  assert.equal(topicHint({ hard: true }), 'This was hard last time. Make a quiz about it');
  assert.equal(topicHint({ hard: false }), 'Make a quiz about it');
  assert.equal(topicHint({ hard: true, made: KINDS.cards }), 'This was hard last time. Make cards about it');
  assert.equal(topicHint({ hard: false, made: KINDS['mind-map'] }), 'Make a mind map about it');
  assert.equal(topicHint({ hard: true, busy: true }), 'One moment…');
});
