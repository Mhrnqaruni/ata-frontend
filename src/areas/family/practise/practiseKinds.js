// What "Practise" can make besides a quiz and a test (Phase 1.71, design B7): cards, a story and a mind map, each with its
// own small page at …/practise/<key>. Plain data, tested in tests/familyPractise.test.mjs.
// Area: family

export const KINDS = {
  cards: {
    kind: 'flashcards',
    name: 'Cards',
    small: 'Question on the front, answer on the back',
    button: 'Make cards',
  },
  story: { kind: 'story', name: 'A story', small: 'You read it together', button: 'Make a story' },
  'mind-map': {
    kind: 'mindmap',
    name: 'A mind map',
    small: 'Everything about it on one page',
    button: 'Make a mind map',
  },
};

export const TEST_KEY = 'test'; // …/practise/test is the page's second half (follow-up, design C6)

/** The kind of an address's last part, or null when it has none (the quiz's half), is the test's or isn't known. */
export const kindAt = (key) => (key && Object.hasOwn(KINDS, key) ? KINDS[key] : null);

/** The last part of the address where this kind is made, or undefined for a quiz, which has no part of its own. */
export const practiseKey = (kind) =>
  kind === 'test' ? TEST_KEY : Object.keys(KINDS).find((key) => KINDS[key].kind === kind);

/** The line under the newest topic's button: what was hard is said only when it was. `count`: a quiz's questions. */
export const topicHint = ({ hard, made, count, busy }) => {
  if (busy) return 'One moment…';
  if (hard) return 'This was hard last time';
  return made ? made.button : `${count} questions about it`;
};
