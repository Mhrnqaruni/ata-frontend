// "Who needs help?" (Phase 1.71, design B10): each child's line says the year and what waits, as their Home would.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { childLine, otherStep, stepWords } from '../src/areas/family/home/childWords.js';

test('what waits is said in a few words', () => {
  const words = (row, kind = 'homework', more = {}) => stepWords({ row, kind, ...more });
  assert.equal(words('ready'), 'Homework: ready to look at');
  assert.equal(words('ready', 'quiz'), 'A quiz is ready');
  assert.equal(words('ready', 'flashcards'), 'Cards are ready');
  assert.equal(words('ready', 'mindmap'), 'A mind map is ready');
  assert.equal(words('ready', 'quiz', { serious: true }), 'We’ve looked at the homework');
  assert.equal(words('ready', 'homework', { writing: true }), 'We read the homework');
  assert.equal(words('making'), 'We’re checking the homework');
  assert.equal(words('making', 'story'), 'We’re making a story');
  assert.equal(words('making', 'test', { marking: null }), 'We’re making a test');
  assert.equal(words('making', 'test', { marking: 'k1' }), 'We’re marking the test');
  assert.equal(words('failed', 'test', { marking: 'k1' }), 'We couldn’t mark the test');
  assert.equal(words('onemore', 'test', { marking: 'k1' }), 'We need one more photo');
  assert.equal(words('paper', 'test'), 'A test on paper');
  assert.equal(words('ready', 'test'), 'A test is ready');
  assert.equal(words('goon', 'test'), 'A test to finish');
  assert.equal(words('ready', 'test', { serious: true }), 'We’ve looked at the test');
  assert.equal(words('failed'), 'We couldn’t check the homework');
  assert.equal(words('failed', 'quiz'), 'Something didn’t work');
  assert.equal(words('onemore'), 'We need one more photo');
  assert.equal(words('onemore', 'quiz'), 'We need a photo');
  assert.equal(words('gaps'), 'Homework to finish');
  assert.equal(words('mistakes'), 'Something to practise');
  assert.equal(words('today', 'quiz'), 'Done for today');
  assert.equal(words('unknown'), '');
  assert.equal(stepWords(null), '');
});

test('another child’s line leaves out what was opened here', () => {
  const ready = [{ row: 'ready', kind: 'quiz', activityId: 'q1' }];
  const other = { row: 'ready', kind: 'quiz', ready, then: { row: 'mistakes', kind: 'homework', activityId: 'h1' } };
  assert.equal(stepWords(otherStep(other, new Set())), 'A quiz is ready');
  assert.equal(stepWords(otherStep(other, new Set(['q1']))), 'Something to practise');
  assert.equal(otherStep({ row: null, kind: null, ready: [], then: null }, new Set()), null);
  const marked = { row: 'making', kind: 'test', marking: 'k1', ready: [], then: null };
  assert.equal(stepWords(otherStep(marked, new Set())), 'We’re marking the test');
  assert.equal(childLine({ gradeLevel: 'Reception' }, otherStep(other, new Set())), 'Reception · A quiz is ready');
  assert.equal(childLine({ gradeLevel: 'Year 4' }, null), 'Year 4');
  assert.equal(childLine({ gradeLevel: '' }, { row: 'goon', kind: 'quiz' }), 'A quiz to finish');
});
