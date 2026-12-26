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

/** A day at the end of a small line: "25 Dec", with the year when it isn't this one. */
export const shortDate = (iso, now = new Date()) => dateWords(iso, now).replace(/(\p{L}{3})\p{L}+/u, '$1');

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

/** A day inside a line: "today", "yesterday" or "12 December". */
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

/** Its kind and what it's about: "Homework: fractions", or "Homework" alone. `ownName`, hers, stands as she typed it. */
export function kindAndTopic(kind, title, ownName) {
  const about = ownName ? isolated(ownName) : inSentence(topicOf(title));
  const name = NAMES[kind] ?? 'Page';
  return about ? `${name}: ${about}` : name;
}

/** A row's title says what it's about, never the file: "Homework: fractions", "Homework from 12 December". */
export function rowTitle({ kind, title, ownName, at, serious }, now = new Date()) {
  if (serious && kind !== 'question') return kind === 'test' ? NAMES.test : NAMES.homework; // not what, and not why
  const words = (title ?? '').trim();
  if (kind === 'question' && (ownName || words)) return ownName || words; // the parent's own, both
  const day = ownName || topicOf(words) ? '' : dateWords(at, now);
  return [kindAndTopic(kind, words, ownName), day].filter(Boolean).join(' from ');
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

const NOT_SURE = 'We’re not sure yet'; // nothing could be marked

/**
 * Homework where something is open, in parts that add up by themselves: "5 right, 3 not right, 2 not done yet". "5 of 10"
 * would say that the others are wrong. '' where every answer is there and could be marked.
 */
export function openWords({ right, of, unsure, empty }) {
  const [blank, unread] = [empty ?? 0, unsure ?? 0];
  if (!blank && !unread) return '';
  if (!right && blank + unread === of) return unread ? NOT_SURE : 'No answers yet';
  const wrong = of - right - blank - unread;
  return [
    right && `${right} right`,
    wrong && `${wrong} not right`,
    blank && `${blank} not done yet`,
    unread && `not sure about\u00a0${unread}`,
  ]
    .filter(Boolean)
    .join(', ');
}

// A test counts marks, and an empty answer has none. Without a single one that counts, nobody could mark it.
function marks({ right, of, unsure }) {
  if (!of) return NOT_SURE;
  const got = `${right} of ${of} ${of === 1 ? 'mark' : 'marks'}`;
  return unsure ? `${got}, not sure about\u00a0${unsure}` : got;
}

// What came out: the marks, or how many cards there are.
function result(item) {
  const { kind, right, of, cards } = item;
  if (right != null && (of || kind === 'test')) {
    const words = kind === 'test' ? marks(item) : openWords(item) || `${right} of ${of} right`;
    return { words, tone: percentOf(item) === 100 ? 'all' : 'some' };
  }
  return { words: cards ? `${cards} ${cards === 1 ? 'card' : 'cards'}` : '' };
}

const FOR_PARENT = { look: 'need', tone: 'need' };
const FOR_CHILD = { look: 'open', tone: 'need' };

// A test that has its questions is being marked; one without them is still being made.
const isMarking = ({ kind, questions }) => kind === 'homework' || (kind === 'test' && questions > 0);
const working = (item) => `We’re ${!isMarking(item) ? 'making' : item.kind === 'test' ? 'marking' : 'checking'} it…`;

// A quiz or a test that nobody has finished yet.
function begun({ kind, paper, done, of, questions }) {
  if (paper) return { ...FOR_CHILD, words: 'On paper', press: 'Add' };
  const all = kind === 'test' ? questions : of;
  return done > 0 && all
    ? { ...FOR_CHILD, words: `${done} of ${all} done`, press: 'Go on' }
    : { ...FOR_CHILD, words: 'Not started', press: 'Start' };
}

const HAS_RESULT = ['homework', 'quiz', 'test'];

/**
 * What a row says beside its title (design K17). `isNew`: nobody has opened it on this device.
 *
 * words, tone: what's true about it now; 'need' waits for somebody, 'all' is all right, 'some' are other marks.
 * news: "New result" before them, '' when it isn't. look: its sign, where that isn't the percentage or the kind's picture.
 * press: the words of its button. Without it an arrow stands there, and nothing while it's being made.
 */
export function rowOf(item, { isNew = false } = {}) {
  const { kind, state, ask } = item;
  if (state === 'failed' && ask)
    return { ...FOR_PARENT, words: isMarking(item) ? 'We need another photo' : 'We need a photo', press: 'Add' };
  if (state === 'failed') return { ...FOR_PARENT, words: 'It didn’t work', press: 'Try again' };
  if (kind === 'question') return { words: 'Question' }; // also while it's being answered
  if (state === 'making') return { look: 'turns', words: working(item) };
  if (item.serious) return { words: '' }; // nothing about it in a list
  if (item.finished === false) return begun(item);
  // Its own page says so in its title, too, where nothing could be marked (result/checkRules.js, `headline`).
  if (item.needsPage && openWords(item) === NOT_SURE)
    return { ...FOR_PARENT, words: 'We need one more photo', press: 'Add' };
  const news = isNew ? (HAS_RESULT.includes(kind) ? 'New result' : 'New') : '';
  // A piece of writing has no numbers, anywhere.
  return { news, ...(item.writing ? { words: '' } : result(item)) };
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
