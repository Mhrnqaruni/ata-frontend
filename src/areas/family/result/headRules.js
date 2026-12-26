// The head of every result (Phase 1.71's follow-up, C7): one rule for its title, the same for a test, a quiz and
// homework, and the line that says what it was. Head.jsx draws it.
// Area: family

import { isHard, kindAndTopic, whenWords } from '../work/workWords.js';

/**
 * What came out. `tone` is all, good or hard: after a hard one the title is kind, and the number stands small under it.
 * `all` and `number` are the words for this kind of work, as "All 18 marks!" and "14 of 18 marks".
 */
export function headOf({ right, of }, { all, number }) {
  if (right === of) return { tone: 'all', title: all, number: '' };
  if (isHard({ right, of })) return { tone: 'hard', title: 'This was a hard one', number };
  return { tone: 'good', title: number, number: '' };
}

/** The words for what's counted in questions, a quiz and homework: "4 of 5 are right". */
export function rightWords({ right, of }) {
  const some = `${right} of ${of} ${right === 1 ? 'is' : 'are'} right`;
  if (of === 1) return { all: 'It’s right!', number: right ? some : 'It isn’t right yet' };
  return {
    all: of === 2 ? 'Both are right!' : `All ${of} are right!`,
    number: right ? some : `None of the ${of} is right yet`,
  };
}

/** What it was, and when: "Quiz: adding fractions · today". */
export const whatItWas = ({ kind, title, ownName, at }, now = new Date()) =>
  [kindAndTopic(kind, title, ownName), whenWords(at, now)].filter(Boolean).join('\u00A0· '); // no line begins with the dot
