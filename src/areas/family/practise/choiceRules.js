// What a parent can choose for a quiz and for a test (follow-up, design C6): how many questions, how hard, and which kinds
// of answers, by the child's school year. Plain data and words, tested in tests/familyChoices.test.mjs.
// Area: family

import { YEARS } from '../familyWords.js';
import { quizCount, testCount } from '../helps.js';
import { numberIn } from '../numberIn.js';
import { counted } from '../photo/addRules.js';
import { tooLong } from '../photo/pageRules.js';
import { TEST } from '../test/testName.js';
import { isolated } from '../ui/inSentence.js';
import { countTyped, levelTyped } from './countTyped.js';

export const QUIZ_COUNTS = [3, 5, 10];
export const QUIZ_MOST = 10;
export const TEST_COUNTS = [5, 10, 15, 20];
export const OTHER = 'other'; // none of those four, but a number that she types
export const MOST = 20; // questions in a test

/** How hard, from the easiest on: `value` is the server's name for it, `words` is ours. */
export const LEVELS = [
  { value: 'Easy', words: 'Easy' },
  { value: 'Standard', words: 'Normal' },
  { value: 'Challenge', words: 'Hard' },
];

/** The kinds of answers of a test, from easy to hard: its questions come in this order. */
export const ANSWERS = [
  { value: 'pick', words: 'Pick an answer', small: 'A, B, C or D' },
  { value: 'short', words: 'Short answers', small: 'A word or a number' },
  { value: 'long', words: 'Long answers', small: 'A few sentences' },
];

// The example over the field "What about?", up to which year (Reception is 0): the same for a quiz and a test.
const EXAMPLES = [
  { upTo: 2, words: 'adding up to 20' },
  { upTo: 6, words: 'the 7 times table' },
  { upTo: 9, words: 'percentages' },
  { upTo: 11, words: 'quadratic equations' },
  { upTo: 13, words: 'acids and bases' },
];

// Up to which year which kinds are offered, and which of them are ticked at the start.
const STAGES = [
  { upTo: 2, offered: ['pick', 'short'], ticked: ['pick'] },
  { upTo: 9, offered: ['pick', 'short', 'long'], ticked: ['pick', 'short'] },
  { upTo: 13, offered: ['pick', 'short', 'long'], ticked: ['pick', 'short', 'long'] },
];

/** A table's row for a school year; the second one for a year that isn't on our list, such as an old child's "Grade 5". */
const rowFor = (table, year) => {
  const at = YEARS.indexOf(year);
  return at < 0 ? table[1] : table.find(({ upTo }) => at <= upTo);
};

/** What could be practised in a child's year. */
export const exampleFor = (year) => rowFor(EXAMPLES, year).words;

/** "What kind of answers?" in a child's year: { offered, ticked }, as parts of ANSWERS and as their values. */
export function answersFor(year) {
  const { offered, ticked } = rowFor(STAGES, year);
  return { offered: ANSWERS.filter(({ value }) => offered.includes(value)), ticked };
}

// What's chosen when the page opens; no number and no level yet, because she may write them ("10 hard questions on
// acids"). Nothing is remembered from one evening to the next (design C6).
export const QUIZ_START = { count: null, level: null };
export const testStart = (year) => ({ ...QUIZ_START, typed: '', answerKinds: answersFor(year).ticked });

const levelNow = ({ level }, text) => level ?? levelTyped(text) ?? 'Standard';

/** What a quiz would be now. The number: the one she picked, else the one in her `text` (D61), else 5, or 3 for a
 *  `child` who gets tired quickly. The level, too. Never fewer questions than `parts`: her chapters, and her files as one
 *  more (design C12). */
export const quizNow = (chosen, text = '', child, parts = 0) => ({
  count: Math.max(chosen.count ?? Math.min(countTyped(text) ?? quizCount(child), QUIZ_MOST), parts),
  level: levelNow(chosen, text),
});

/** The buttons for "How many questions?": the usual ones, and a number that was typed as one more. */
export const countsWith = (usual, count) =>
  [...usual, ...(usual.includes(count) ? [] : [count])].map((value) => ({ value }));

/** Why it isn't the number she typed, or '': there are never so many questions. */
export const tooMany = ({ count }, text, most, words) => (count || !(countTyped(text) > most) ? '' : words);
export const QUIZ_FULL = `A quiz has up to ${QUIZ_MOST} questions. ${TEST.name} can have ${MOST}.`;
export const TEST_FULL = `Up to ${MOST}.`;

/** What a test would be now, in the same way, else 10 (or 5). A number without a button stands in "Other"'s field. */
export function testNow(chosen, text, child, parts = 0) {
  const now = { ...chosen, level: levelNow(chosen, text) };
  if (chosen.count === OTHER || chosen.count >= Math.max(parts, 1)) return now;
  const count = Math.max(chosen.count ?? Math.min(countTyped(text) ?? testCount(child), MOST), parts);
  return TEST_COUNTS.includes(count) ? { ...now, count } : { ...now, count: OTHER, typed: String(count) };
}

/** What a quiz will be, in one line: "5 questions, normal". */
export const choiceLine = ({ count, level }) =>
  `${count} ${count === 1 ? 'question' : 'questions'}, ${LEVELS.find(({ value }) => value === level).words.toLowerCase()}`;

/**
 * The sentence under "How hard?": the questions stay in the child's own year, or in the year of her chapters' lists
 * (`years`, design C12).
 */
export function levelHint(level, year, years = [year]) {
  const than = `${level === 'Easy' ? 'Easier' : 'Harder'} than usual`;
  if (years.length > 1) {
    const each = years.length === 2 ? 'each of the two years' : 'each of the years';
    return level === 'Standard' ? `Fits ${each}.` : `${than}, for ${each}.`;
  }
  const own = years[0] ? isolated(years[0]) : '';
  if (level === 'Standard') return own ? `Fits ${own}.` : 'Not too easy and not too hard.';
  return `${than}${own ? `, but still ${own}` : ''}.`;
}

/** Nothing typed, no chapter and no file that can be used. `card` is what useCard.js keeps. */
export const isEmpty = ({ text, rows, chapters }) => !text.trim() && !chapters?.length && !counted(rows).length;

export const NO_TOPIC = 'Write a few words, or add a photo.';

/** What's missing in the card when a button is pressed: { topic } or { pages }, with the words for it. */
export function cardProblems(card) {
  if (isEmpty(card)) return { topic: NO_TOPIC };
  const long = tooLong(card.rows);
  return long ? { pages: long.words } : {};
}

/** What was missing in a test's choices: { count, answerKinds }, each with the words for it. */
export function testProblems({ count, typed, answerKinds }) {
  return {
    ...(count === OTHER && !numberIn(typed, MOST) ? { count: `Type a number from 1 to ${MOST}.` } : {}),
    ...(answerKinds.length ? {} : { answerKinds: 'Tick at least one.' }),
  };
}

/** A test's choices (testNow), as wish() takes them. */
export const testChoices = ({ count, typed, level, answerKinds }) => ({
  count: count === OTHER ? numberIn(typed, MOST) : count,
  level,
  answerKinds,
});
