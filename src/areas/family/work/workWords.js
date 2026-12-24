// Words for what was made or asked for a child (design B9): a row's title, its small line, the day it stands under, and
// how a topic reads inside a sentence. Plain functions, shared by Home and the child's work.
// Area: family

import { TEST } from '../test/testName.js';
import { inSentence, isolated } from '../ui/inSentence.js';

export { inSentence, isolated };

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = 'January February March April May June July August September October November December'.split(' ');

const midnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** How many days before `now` a server time was, by the phone's days; null when it isn't a time. */
export function daysAgo(iso, now = new Date()) {
  const at = new Date(iso);
  if (!iso || Number.isNaN(at.getTime())) return null;
  return Math.round((midnight(now) - midnight(at)) / 86400000); // rounded: a day can be 23 or 25 hours long
}

const HELD = '\u00A0'; // a space a line never breaks at, so that "12 December" stays together

/** "12 December", with the year when it isn't this one; '' when it isn't a time. */
export function dateWords(iso, now = new Date()) {
  if (daysAgo(iso, now) === null) return '';
  const at = new Date(iso);
  const year = at.getFullYear() === now.getFullYear() ? '' : `${HELD}${at.getFullYear()}`;
  return `${at.getDate()}${HELD}${MONTHS[at.getMonth()]}${year}`;
}

/** The day under a small photo: "Today", "Yesterday", "12 December". */
export function shortDay(iso, now = new Date()) {
  const words = whenWords(iso, now);
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The heading over one day's rows: "Today", "Yesterday", "Monday, 21 December". */
export function dayHeading(iso, now = new Date()) {
  const days = daysAgo(iso, now);
  if (days === null) return 'Earlier';
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${DAYS[new Date(iso).getDay()]}, ${dateWords(iso, now)}`;
}

/** The day at the end of a row: "today", "yesterday" or "12 December". */
export function whenWords(iso, now = new Date()) {
  const days = daysAgo(iso, now);
  if (days === null) return '';
  if (days <= 0) return 'today';
  return days === 1 ? 'yesterday' : dateWords(iso, now);
}

const NAMES = {
  homework: 'Homework',
  quiz: 'Quiz',
  test: TEST.one,
  flashcards: 'Cards',
  story: 'Story',
  mindmap: 'Mind map',
  explanation: 'Explanation',
  question: 'Question',
};

const FILE_NAME = /\.(jpe?g|png|pdf|heic|webp|docx?|pptx?)$/i;

/** What it's about; '' when nobody said it, or when there's only a file's name. */
export function topicOf(title) {
  const about = (title ?? '').trim();
  return FILE_NAME.test(about) ? '' : about;
}

/** Its kind and what it's about: "Homework: fractions", or "Homework" alone. */
export function kindAndTopic(kind, title) {
  const about = topicOf(title);
  const name = NAMES[kind] ?? 'Page';
  return about ? `${name}: ${inSentence(about)}` : name;
}

/** A row's title says what it's about, never the file: "Homework: fractions", "Homework from 12 December". */
export function rowTitle({ kind, title, at, serious }, now = new Date()) {
  if (serious && kind !== 'question') return kind === 'test' ? NAMES.test : NAMES.homework; // not what, and not why
  const words = (title ?? '').trim();
  if (kind === 'question' && words) return words; // the parent's own
  const day = topicOf(words) ? '' : dateWords(at, now);
  return [kindAndTopic(kind, words), day].filter(Boolean).join(' from ');
}

/**
 * The score in per cent, or null where no circle stands. There's one only where every question has an answer and each
 * could be marked: anything else would say something false about the child. Only a test is over with empty answers, too:
 * they have no marks (D50). 100 means all of them, 0 none; 199 of 200 is 99.
 */
export function percentOf({ kind, state, serious, writing, right, of, unsure, empty }) {
  const isOpen = unsure || (empty && kind !== 'test');
  if (state !== 'ready' || serious || writing || right == null || !of || isOpen) return null;
  if (right === of) return 100;
  return right && Math.min(99, Math.max(1, Math.round((100 * right) / of)));
}

const HARD_UNDER = 40; // per cent (follow-up, C7), the one number for every result and for Home's next step

/** Whether it was a hard one for the child: then the words are kind ones, and the next quiz is easy. */
export const isHard = ({ right, of }) => right != null && of > 0 && 100 * right < HARD_UNDER * of;

// "of 5" only where every given answer could be marked: else it would say that the other two are wrong.
function score(right, of, unsure, empty) {
  if (!right && unsure + empty === of) return unsure ? 'We’re not sure yet' : 'No answers yet';
  if (empty) return `${right}${unsure ? '' : ` of ${of}`} right · ${empty} not done yet`;
  return unsure ? `${right} right · not sure about\u00a0${unsure}` : `${right} of ${of} right`;
}

// A test counts marks, and an empty answer has none. Without a single one that counts, nobody could mark it.
function marks({ right, of, unsure }) {
  if (!of) return 'We’re not sure yet';
  const got = `${right} of ${of} ${of === 1 ? 'mark' : 'marks'}`;
  return unsure ? `${got} · not sure about\u00a0${unsure}` : got;
}

// What a finished row says: the score, how far it got, or how many cards.
function result(item) {
  const { right, of, unsure, empty, done, cards, kind, questions } = item;
  if (kind === 'test' && right != null) return marks(item);
  if (right != null && of) return score(right, of, unsure ?? 0, empty ?? 0);
  if (cards) return cards === 1 ? '1 card' : `${cards} cards`;
  const all = { quiz: of, test: questions }[kind];
  if (!all) return '';
  return done > 0 ? `${done} of ${all} done` : `${all} ${all === 1 ? 'question' : 'questions'}`;
}

// A test that has its questions is being marked; one without them is still being made.
const isMarking = ({ kind, questions }) => kind === 'homework' || (kind === 'test' && questions > 0);
const working = (item) =>
  !isMarking(item) ? 'Being made…' : item.kind === 'test' ? 'Being marked…' : 'Being checked…';

/** The small line under a row's title: what's true about it now. `isNew`: nobody has opened it on this device. */
export function rowSmall(item, { isNew = false } = {}) {
  if (item.state === 'failed' && item.ask) return isMarking(item) ? 'We need another photo' : 'We need a photo';
  if (item.state === 'failed') return 'Didn’t work. Try again';
  if (item.kind === 'question') return 'Question'; // also while it's being answered
  if (item.state === 'making') return working(item);
  if (item.serious) return ''; // nothing about it in a list
  // A piece of writing has no numbers, anywhere.
  return [isNew ? 'New' : '', item.writing ? '' : result(item)].filter(Boolean).join(' · ');
}

/** Rows that are newest first, gathered under their days: [{ day, items }]. */
export function byDay(items, now = new Date()) {
  const days = [];
  for (const item of items) {
    const day = dayHeading(item.at, now);
    if (days.at(-1)?.day !== day) days.push({ day, items: [] });
    days.at(-1).items.push(item);
  }
  return days;
}
