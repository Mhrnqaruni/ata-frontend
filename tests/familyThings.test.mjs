// The parents' cards, story, mind map and explanation pages: what shows, also for old results with parts missing
// (Phase 1.71, design B8, B13).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aboutOf,
  cardRows,
  cardsOf,
  deckEnd,
  deckView,
  ideasOf,
  quizAbout,
  rated,
  savingNote,
  storyOf,
  titleOf,
} from '../src/areas/family/things/thingRules.js';

const NOW = new Date('2026-12-23T12:00:00');

test('a page is called as the lists call it, and never by a file name', () => {
  assert.equal(titleOf({ kind: 'flashcards', result: { title: '7 times table' } }, NOW), 'Cards: 7 times table');
  assert.equal(
    titleOf({ kind: 'story', title: 'IMG_4711.jpg', createdAt: '2026-12-12T09:00:00' }, NOW),
    'Story from 12\u00A0December'
  );
  assert.equal(titleOf({ kind: 'mindmap', result: {}, title: 'Fractions' }, NOW), 'Mind map: fractions');
  assert.equal(
    titleOf({ kind: 'learn', title: 'Romans', finishedAt: '2026-12-01T09:00:00' }, NOW),
    'Explanation: Romans'
  );
  assert.equal(aboutOf({ title: 'scan.pdf', settings: { topic: 'Magnets' } }), '');
  assert.equal(aboutOf({ settings: { topic: 'Magnets' } }), 'Magnets');
});

test('a quiz about it comes from the photo, else from the topic, else there is no button', () => {
  assert.deepEqual(quizAbout({ materialIds: ['m1'], title: 'Magnets' }), {
    kind: 'quiz',
    materialIds: ['m1'],
    topic: 'Magnets',
    focus: 'Magnets',
  });
  assert.deepEqual(quizAbout({ title: 'Magnets' }), { kind: 'quiz', materialIds: [], topic: 'Magnets', focus: '' });
  assert.equal(quizAbout({ materialId: 'm2' }).materialIds[0], 'm2');
  assert.equal(quizAbout({ materialIds: [], title: '' }), null);
});

const CARDS = cardsOf({
  cards: [
    { front: '7 × 2', back: '14' },
    { id: 'x', front: '7 × 3', back: '21', explanation: 'Three sevens.' },
    { front: 'No back', back: ' ' },
    { front: '7 × 4', back: '28' },
  ],
});

test('a card without both sides is left out, and marks keep their ids', () => {
  assert.deepEqual(
    CARDS.map((card) => card.id),
    ['c1', 'x', 'c4']
  );
  assert.equal(CARDS[1].why, 'Three sevens.');
  assert.deepEqual(cardsOf(undefined), []);
});

test('the chat gets the cards in the server’s order, without their backs', () => {
  assert.deepEqual(cardRows(CARDS, { ratings: { c1: 'got_it', c4: 'practise' } }), [
    { number: 1, state: '', question: '7 × 2', isHard: false },
    { number: 2, state: '', question: '7 × 3', isHard: false },
    { number: 3, state: '', question: '7 × 4', isHard: true },
  ]);
  assert.equal(cardRows(CARDS, {})[0].isHard, false);
});

test('the deck goes on card by card, and the hard ones come back', () => {
  let saved = { index: 0, ratings: {}, finished: false };
  for (const mark of ['practise', 'got_it', 'practise'])
    saved = { ...saved, ...rated(deckView(CARDS, saved), saved, mark) };
  const end = deckView(CARDS, saved);
  assert.equal(end.finished, true);
  assert.deepEqual(end.missed, ['c1', 'c4']);
  saved = { ...saved, order: end.missed, index: 0, finished: false };
  assert.equal(deckView(CARDS, saved).card.front, '7 × 2');
  assert.equal(deckView(CARDS, saved).round.length, 2);
  assert.equal(deckView(CARDS, { order: ['gone'], index: 9 }).round.length, 3);
});

test('the end of the deck says its result as the title, and one thing to do', () => {
  assert.deepEqual(deckEnd(4, 1, 'Kai'), {
    title: 'Kai knew 3 of 4',
    line: '',
    button: 'Practise the one that was hard',
  });
  assert.equal(deckEnd(5, 3, 'Kai').button, 'Practise the 3 that were hard');
  assert.deepEqual(deckEnd(4, 0, 'Kai'), {
    title: 'Kai knew all 4',
    line: 'Well done, Kai!',
    button: 'That’s enough for today',
  });
  assert.deepEqual(deckEnd(2, 2, 'Kai'), {
    title: 'These are new to Kai',
    line: 'That’s fine.',
    button: 'Practise the 2 that were hard',
  });
});

test('a save that failed has nothing to press, unless two phones clash', () => {
  assert.equal(savingNote({ error: '' }), null);
  assert.deepEqual(savingNote({ error: 'You can go on.' }), { words: 'You can go on.', press: false });
  assert.equal(savingNote({ error: 'Changed elsewhere.', conflict: true }).press, true);
});

test('old stories and maps show what they have, and no empty part', () => {
  assert.deepEqual(storyOf({ story: [{ title: 'One', text: 'Once.' }, { text: '  ' }, {}] }), ['Once.']);
  assert.deepEqual(storyOf(null), []);
  assert.deepEqual(
    ideasOf(['Halves', '', { label: 'Quarters', explanation: 'Four parts.', children: ['Quarter past'] }]),
    [
      { label: 'Halves', why: '', ideas: [] },
      { label: 'Quarters', why: 'Four parts.', ideas: [{ label: 'Quarter past', why: '', ideas: [] }] },
    ]
  );
  assert.equal(ideasOf([1, 2, 3, 4, 5].map((n) => ({ label: `Branch ${n}`, children: ['a'] }))).length, 5);
});

test('a quiz about a thing from chapters asks for the chapters and the parent’s words, not their names', () => {
  const thing = { title: 'Kinetics', materialIds: [], sourceChapters: [{ id: 'b/5' }], settings: { topic: 'graphs' } };
  assert.deepEqual(quizAbout(thing), { kind: 'quiz', materialIds: [], chapters: ['b/5'], topic: 'graphs', focus: '' });
});
