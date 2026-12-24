// What a parent ticked as hard for a child (follow-up, design C11): `child.helps`, a list that is missing while nothing is
// ticked. Plain functions, tested in tests/familyHelps.test.mjs.
// Area: family

const ticked = (child, what) => child?.helps?.includes(what) === true;

/** "Small writing is hard to read": bigger writing on the child's own pages. */
export const biggerWriting = (child) => ticked(child, 'writing');

/** "Gets nervous in tests": how long the child needs stands nowhere. */
export const noMinutes = (child) => ticked(child, 'nervous');

/** "Gets tired quickly": shorter quizzes and tests. */
export const getsTired = (child) => ticked(child, 'tired');

/** The questions that are chosen already for a quiz of this child's, and for a test. */
export const quizCount = (child) => (getsTired(child) ? 3 : 5);
export const testCount = (child) => (getsTired(child) ? 5 : 10);

/** A wish that names no number, from a button that makes a thing at once, gets the one that's chosen already for a
 *  quiz; anything else gets five, as always. */
export const withCount = (child, wished) => ({
  ...wished,
  count: wished.count ?? (wished.kind === 'quiz' ? quizCount(child) : 5),
});
