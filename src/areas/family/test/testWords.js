// What a test's pages say with numbers and names in it (Phase 1.71's follow-up, C7). Plain functions, tested in
// tests/familyTest.test.mjs.
// Area: family

import { theirs } from '../familyWords.js';
import { noMinutes } from '../helps.js';
import { NO_INTERNET, problemWords } from '../problemWords.js';
import { TEST } from './testName.js';
import { goesAgain } from './trySender.js';

const some = (count, one, more = `${one}s`) => `${count} ${count === 1 ? one : more}`;

/** "1 mark", "3 marks". */
export const marksWords = (marks) => some(marks, 'mark');

/** All the marks of a test. */
export const allMarks = (questions) => questions.reduce((sum, { marks }) => sum + marks, 0);

/** "about 20 minutes": a minute a mark, in fives. */
export const timeWords = (questions) => `about ${Math.max(5, Math.round(allMarks(questions) / 5) * 5)}\u00a0minutes`;

/**
 * "12 questions · 18 marks · about 20 minutes", the minutes always in one line; none for a `child` who gets nervous in
 * tests (design C11).
 */
export function sizeWords(questions, child) {
  const size = [some(questions.length, 'question'), marksWords(allMarks(questions))];
  return [...size, ...(noMinutes(child) ? [] : [timeWords(questions).replace(' ', '\u00a0')])].join(' · ');
}

/** What the paper page says about the writing: "About 20 minutes, without help.", or only "Without help.". */
export const writingWords = (questions, child) =>
  noMinutes(child) ? 'Without help.' : `A${timeWords(questions).slice(1)}, without help.`;

/** "Kai’s test". */
export const testOf = (name) => `${theirs(name)} ${TEST.word}`;

/** The same beside the arrow at the top. The sign in front keeps the words in order when the name runs from right to left. */
export const backToTest = (name) => `\u200E${testOf(name)}`;

/** The page that hands in: its title and the line to the child, for so many questions without an answer. */
export function gapWords(gaps, name) {
  if (!gaps) return { title: 'That was the last question', lead: '' };
  return {
    title: gaps === 1 ? '1 question has no answer yet' : `${gaps} questions have no answer yet`,
    lead: `You can still do ${gaps === 1 ? 'it' : 'them'}, ${name}.`,
  };
}

/**
 * The small line under "Your answer". One to three words for one mark are "a word"; nothing for a number, a list, a whole
 * sentence, a sum, or what needs more than two or three sentences: a wrong hint would cost marks.
 */
export function hintFor({ kind, answer = '', marks }, sums) {
  if (sums) return '';
  if (kind === 'long') return marks < 4 ? 'Two or three sentences.' : '';
  return marks === 1 && /^[^\d\s]+(?:\s[^\d\s]+){0,2}$/.test(answer.trim()) ? 'A word is enough.' : '';
}

/** "question 5", "questions 5 and 6", "questions 2, 5 and 9 to 12". */
export function questionsWords(numbers) {
  const runs = [];
  for (const number of numbers) {
    const run = runs.at(-1);
    if (run?.at(-1) === number - 1) run.push(number);
    else runs.push([number]);
  }
  const parts = runs.flatMap((run) => (run.length > 2 ? [`${run[0]} to ${run.at(-1)}`] : run.map(String)));
  return `${numbers.length === 1 ? 'question' : 'questions'} ${new Intl.ListFormat('en-GB').format(parts)}`;
}

/**
 * What's wrong with the photos of a test on paper (`marking.lacks`), and the two ways on: `take` one more photo, or go on as
 * it is, and what happens `then`.
 */
export function lacksWords({ other, missing, unreadable }, name, topic) {
  if (other)
    return {
      title: `Is this the right ${TEST.word}?`,
      lead: `This doesn’t look like ${testOf(name)} about ${topic}.`,
      take: 'Take another photo',
      enough: 'Use it anyway',
      then: '',
    };
  if (missing.length)
    return {
      title: 'Is there one more page?',
      lead: `We can’t find ${questionsWords(missing)} in your photos.`,
      take: 'Take one more photo',
      enough: 'No, that’s all',
      then: `Then ${questionsWords(missing)} ${missing.length === 1 ? 'counts' : 'count'} as empty.`,
    };
  return {
    title: `We can’t read ${questionsWords(unreadable)}`,
    lead: 'Take that page again, closer and in good light.',
    take: 'Take the photo again',
    enough: 'Go on without it',
    then: `Then you look at ${questionsWords(unreadable)} yourself.`,
  };
}

const ADDED = {
  'Take the photos': 'Add the photos',
  'Take one more photo': 'Add one more photo',
  'Take another photo': 'Add another photo',
  'Take the photo again': 'Add the new photo',
  'Take other photos': 'Add other photos',
};

/** A phone takes a photo. Without a touch screen the button opens a window with files, so there it's added, as homework is. */
export const photoWords = (words, touch) => (touch ? words : ADDED[words]);

/**
 * The page that waits after "I'm done". `childHere`: the child reads it, and gives the phone back; else it's the parent, who
 * came back to it. `sent`: the server has the answers.
 */
export function afterWords(name, { childHere = false, atComputer = false, sent = false }) {
  if (childHere)
    return {
      title: `Well done, ${name}!`,
      lead: `You’ve finished the ${TEST.word}. Please ${atComputer ? 'say that you’re done' : 'give the phone back now'}.`,
    };
  return { title: sent ? `We’re marking ${testOf(name)}` : `${name} has finished the ${TEST.word}`, lead: '' };
}

/**
 * When "I'm done" doesn't get through: what's safe, what's wrong, and in `small` what helps. A clear "no" waits for a press,
 * so it has no `small`; with photos nothing says that they're safe then, because the "no" may be about them.
 */
export function stuckWords(name, error, { paper = false, atComputer = false } = {}) {
  const wrong = problemWords(error);
  const safe = `${theirs(name)} answers are safe on this ${atComputer ? 'computer' : 'phone'}.`;
  if (!goesAgain(error)) return { words: paper ? wrong : `${safe} ${wrong}`, small: '' };
  const why = wrong === NO_INTERNET ? 'without the internet' : 'just now, and it’s not your fault';
  return {
    words: `${paper ? 'Your photos are safe.' : safe} We can’t mark them ${why}.`,
    small: `Leave this page open, and we try again. Or open the ${TEST.word} later.`,
  };
}

/** What's done, what's happening and what comes, as the server says it: [{ words, state }]. */
export function markingSteps(name, { sent, paper, step }) {
  const words = paper
    ? ['Your photos are here', `We read what ${name} wrote`, 'We mark it']
    : [`${theirs(name)} answers are here`, 'We mark them'];
  const now = !sent ? 0 : step === 'checking' ? words.length - 1 : 1;
  return words.map((line, n) => ({ words: line, state: n < now ? 'done' : n === now ? 'now' : '' }));
}
