// The search in a child's work (Phase 1.71's follow-up, C4): what's enough to look for, and what the page says about
// what it found. Plain functions.
// Area: family

import { isolated } from '../ui/inSentence.js';

export const MOST_LETTERS = 100; // the server takes no more

/** The buttons under the field; `none` begins the sentence when a kind has nothing. "Other" is all that isn't here. */
export const KINDS = [
  { value: 'all', words: 'All' },
  { value: 'homework', words: 'Homework', none: 'No homework' },
  { value: 'quiz', words: 'Quizzes', none: 'No quizzes' },
  { value: 'test', words: 'Tests', none: 'No tests' },
  { value: 'question', words: 'Questions', none: 'No questions' },
  { value: 'other', words: 'Other', none: 'No cards, stories or mind maps' },
];

/** What's looked for, once there's enough of it: two letters or one number. '' until then. */
export function wordOf(typed) {
  const text = typed.trim().replace(/\s+/g, ' ');
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.length > 1 || /\p{N}/u.test(text) ? text : '';
}

/** "3 things found". `more`: there are more than the page shows, and nobody has counted them. */
export function foundWords(count, more) {
  if (more) return 'Many things found';
  return `${count} ${count === 1 ? 'thing' : 'things'} found`;
}

/** Nothing found: the card's words. `others`: how many things of other kinds have it, `more` when nobody counted them. */
export function nothingWords({ word, kind, others = 0, more = false }) {
  const asked = `“${isolated(word)}”`;
  if (!others)
    return {
      title: `Nothing with ${asked}`,
      text: 'Check the spelling, or try one word.',
      button: 'Show everything again',
    };
  const title = `${KINDS.find(({ value }) => value === kind).none} with ${asked}`;
  if (more) return { title, text: 'Many other things have it.', button: 'Show them' };
  if (others === 1) return { title, text: '1 other thing has it.', button: 'Show it' };
  return { title, text: `${others} other things have it.`, button: `Show those ${others}` };
}
