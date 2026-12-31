// What the pages say about where a teacher's work is (Phase 1.58; design.md 3.1 to 3.4): the offer to bring it, "My work" in
// Settings, the line in Personal. Apart from words.js: these come with the pages, the window's words only with the window.
// Area: space_moves

import { longDayName } from '../settings/dates.js';

/** "8A", "8A and 8B", "8A, 8B, 8C, 8D and 8E"; `listed`, for a line that shall stay short: "8A, 8B, 8C and 2 more". */
export const all = (names) => new Intl.ListFormat('en-GB').format(names);
export const listed = (names) =>
  all(names.length > 3 ? [...names.slice(0, 3), `${names.length - 3}\u00a0more`] : names);

/** Class names in the order people count, 7A before 10A: `countUp` compares two of them, `sortedNames` sorts a list. */
export const countUp = (a, b) => a.localeCompare(b, 'en-GB', { numeric: true, sensitivity: 'base' });
export const sortedNames = (names) => [...names].sort(countUp);

/** Home's four numbers, in its order, each with its word for one and for many. */
export const COUNTED = [
  ['classes', 'class', 'classes'],
  ['students', 'student', 'students'],
  ['assessments', 'assessment', 'assessments'],
  ['quizzes', 'quiz', 'quizzes'],
];
const word = (what, n) => COUNTED.find(([key]) => key === what)[n === 1 ? 1 : 2];

/** Whoever can't add a plan there reads whom to ask. */
export const askAdmin = (admins) =>
  `Ask ${admins.length === 1 || admins.length === 2 ? admins.join(' or ') : 'an admin'} to add one.`;

/** The offer on the organisation's pages. `{ what, n }` is what it names: "Your 10 classes are in Personal". */
export const OFFER = {
  inPersonal: ({ what, n }) =>
    n === 1 ? `Your ${word(what, n)} is in Personal` : `Your ${n} ${word(what, n)} are in Personal`,
  withResults: ({ n }) => `Bring ${n === 1 ? 'it here, with all its' : 'them here, with all their'} results.`,
  withStudents: ({ n }) =>
    `Bring ${n === 1 ? 'it here, with its' : 'them here, with their'} students, quizzes and results.`,
  paused: 'AI work is paused here until there’s a plan.',
  elsewhere: ({ name, take_back_until: day }) =>
    `Your work is still in ${name}. Take it back by ${longDayName(day)}, then bring it here.`,
  bring: 'Bring my work',
  anyway: 'Bring my work anyway',
  voucher: 'Use a voucher',
};

/** The line at the top of Personal's pages; what follows `left` is WORK.until. */
export const LINE = {
  now: (name) => `Your work is in ${name} now.`,
  classesNow: (name, n) => `Your ${n === 1 ? 'class is' : 'classes are'} in ${name} now.`,
  left: (name) => `Your work is in ${name}.`,
};

const counted = (n, what) => `${n}\u00a0${word(what, n)}`;

/** "What’s new" on the organisation's page: a sentence for each kind of news, after the colleague's name. */
export const NEWS = {
  title: 'What’s new',
  brought: ({ count, on }) => ` brought ${counted(count, 'classes')} on ${longDayName(on)}.`,
  taken_back: ({ count, on }) => ` took ${counted(count, 'classes')} back on ${longDayName(on)}.`,
  teaches_yours: ({ count }) =>
    ` teaches ${count} of your students, too. You can both correct their ${count === 1 ? 'name and number' : 'names and numbers'}.`,
  stopped_sharing: ({ count, on }) => ` stopped sharing ${counted(count, 'quizzes')} on ${longDayName(on)}.`,
};

/** "My work" in Settings. `what` is "it", "them" or "your work". */
export const WORK = {
  failed: 'We couldn’t look up where your work is.',
  empty: 'Empty',
  nothing: 'Nothing yet',
  onlyYou: 'Only you can see it.',
  // "10 classes, 215 students": a number and its word never break apart
  numbers: (counts) =>
    COUNTED.filter(([what]) => counts[what])
      .map(([what]) => counted(counts[what], what))
      .join(', '),
  noClass: 'Work with no class',
  brought: (day) => `Brought on ${longDayName(day)}`,
  until: (what, day) => `You can take ${what} back until ${longDayName(day)}.`,
  takeBack: (what) => `Take ${what} back`,
  notInIt: (name) => `You’re no longer in ${name}.`,
  deleted: (name) => `${name} was deleted.`,
};
