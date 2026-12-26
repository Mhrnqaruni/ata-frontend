// The chat beside cards, a story, a mind map and an explanation (Phase 1.71's follow-up 2, K24): what it's called there, what it
// offers to ask, and how her message shows the card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cardFields, cardFrom } from '../src/areas/family/ask/cardRules.js';
import { inField } from '../src/areas/family/ask/line.js';
import { buttonsOf, isSameCard } from '../src/areas/family/chat/nextRules.js';
import { askWords, isMade, seesWords, startsLeft, startsOf, staysWords } from '../src/areas/family/chat/thingWords.js';

const startsFor = (kind, rows = []) => startsOf({ kind, rows, name: 'Ben' });

test('every kind of thing has its own words, and never "this cards"', () => {
  assert.equal(askWords('cards'), 'Ask about these cards');
  assert.equal(askWords('mind map'), 'Ask about this mind map');
  assert.equal(askWords('homework'), 'Ask about this homework');
  assert.equal(seesWords('cards', 'Ruby'), 'I can see every card, which ones Ruby knew, and how Ruby has been doing.');
  assert.equal(seesWords('story', 'Ben'), 'I can see the whole story, and how Ben has been doing.');
  assert.equal(seesWords('quiz', 'Ben'), 'I can see every question, what Ben wrote, and how Ben has been doing.');
  assert.equal(staysWords('cards', 'Ruby'), 'Ruby’s cards stay as they are.');
  assert.equal(staysWords('mind map', 'Ben'), 'Ben’s mind map stays as it is.');
  assert.equal(staysWords('explanation', 'Ben'), 'The explanation stays as it is.');
  assert.equal(staysWords('homework', 'Ben'), 'Ben’s homework stays as it is.');
  assert.deepEqual(['cards', 'story', 'quiz', 'test'].map(isMade), [true, true, false, false]);
});

test('the first questions fit the thing, and how it went', () => {
  const hard = [{ isHard: false }, { isHard: true }];
  assert.equal(startsFor('cards', hard)[0], 'Which ones are still hard, and what helps?');
  assert.equal(startsFor('cards', [{ isHard: false }])[0], 'What could come next?');
  assert.equal(startsFor('story')[2], 'What can I ask Ben about it?');
  assert.equal(startsFor('explanation')[1], 'How can I show it to Ben?');
  assert.equal(startsFor('homework', [{ state: 'not' }])[1], 'What should Ben practise next?');
  assert.deepEqual(startsFor('quiz', [{ state: 'right' }]), ['What could come next?', 'How is Ben doing lately?']);
  const [first, ...others] = startsFor('story');
  assert.deepEqual(startsLeft(startsFor('story'), [{ text: first }, { text: 'Why is the fox alone?' }]), others);
});

const ROW = { number: 4, state: '', question: 'Half of 4?', isHard: true };
const CARD = cardFrom(ROW, 3, { kind: 'cards', files: undefined });

test('her message shows the card’s question only: the child sits beside her', () => {
  assert.deepEqual([CARD.question, CARD.place, CARD.number, CARD.answer], ['Half of 4?', 3, '4', '']);
  assert.deepEqual(cardFields(CARD, 'Ben'), []);
  assert.deepEqual(cardFields({ ...CARD, kind: 'flashcards' }, 'Ben'), []); // as the server sends it
});

test('one card stands there once, however many questions about it follow each other', () => {
  const about = (place) => ({ asked: place === null ? null : { ...CARD, place } });
  assert.equal(isSameCard(about(3), about(3)), true);
  assert.equal(isSameCard(about(4), about(3)), false);
  assert.equal(isSameCard(about(3), about(null)), false);
  assert.equal(isSameCard(about(3), undefined), false);
  assert.equal(isSameCard(about(null), about(null)), false);
});

test('under an answer about a card there’s only "another way"', () => {
  const parts = { text: 'Two and two.', serious: false };
  const asked = { place: 3, number: '4', state: '' };
  assert.deepEqual(buttonsOf({ text: 'Why?', asked, parts }, null, true), ['another', 'next']); // Talk.jsx gives no `next`
  assert.deepEqual(buttonsOf({ text: 'Why?', asked: null, parts }, null, true), []);
});

test('a question from an hour ago names its card, and not a number that has changed', () => {
  const text = 'Please explain this one to me.';
  assert.equal(inField({ text, asked: CARD }), 'Please explain this one to me. (Half of 4?)');
  assert.equal(inField({ text, asked: { kind: 'quiz', number: '3' } }), 'Please explain question 3 to me.');
});
