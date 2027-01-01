// Every word of the window that brings a teacher's work into their organisation, or back (Phase 1.58; design.md sections 3.2,
// 4 and 5). Where a line begins in bold, `strong` holds that part. "Student", never "pupil".
// Area: space_moves

import { waitNow } from '../assessments/progress/waitRules.js';
import { longDayName } from '../settings/dates.js';
import { WORK, all, listed, sortedNames } from './offerWords.js';

const IS = (n) => (n === 1 ? 'is' : 'are');
const STUDENT = (n) => (n === 1 ? 'student' : 'students');
const COUNT = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const CLASSES = (n) => COUNT(n, 'class', 'classes');
const NOWHERE = 'in no class now';
// "an 8A", "an 11B", "an Art club", but "a 9B" and "a Maths club"
const an = (name) => (/^([aeio]|up|8|1[18](?!\d))/i.test(name) ? 'an' : 'a');
// "1 class and 3 quizzes": in the order of Home's numbers, without the zeros
const things = ({ classes, assessments, quizzes, drafts }) =>
  all(
    [
      classes && CLASSES(classes),
      assessments && COUNT(assessments, 'assessment'),
      quizzes && COUNT(quizzes, 'quiz', 'quizzes'),
      drafts && COUNT(drafts, 'draft'),
    ].filter(Boolean)
  );

/**
 * The words that change with the direction: `bring` is Personal to the organisation, `take_back` the other way round. `to` is
 * the place it goes to, `otherPlan` the plan that doesn't count there; `days` are those on which what goes back was brought.
 */
export const MOVE = {
  bring: {
    title: (org) => `Bring your work to ${org}?`,
    to: (org) => org,
    what: () => 'Everything in Personal',
    otherPlan: () => 'your Personal plan',
    nothing: { strong: 'There’s nothing left to bring.', text: 'Personal is empty now.' },
    button: 'Bring everything',
    busy: 'Bringing…',
    done: (org) => `Done. Everything is in ${org} now.`,
    partDone: (org, n) => (n ? `Done. ${CLASSES(n)} ${IS(n)} in ${org} now.` : `Done. It’s in ${org} now.`),
    back: (day) => `You can take it back until ${longDayName(day)}, in Settings under My work.`,
  },
  take_back: {
    title: () => 'Take your work back to Personal?',
    to: () => 'Personal',
    what: (org, days) => {
      if (!days.length) return `Everything of yours in ${org}`; // after a deletion, also what was made there
      if (days.length > 2) return `Everything you brought since ${longDayName(days[0])}`;
      return `Everything you brought on ${listed(days.map(longDayName))}`;
    },
    part: (what, day) => `${what}, brought on ${longDayName(day)}`, // one of several bringings
    otherPlan: (org) => `${org}’s plan`,
    nothing: { strong: 'There’s nothing left to take back.' },
    button: 'Take it back',
    busy: 'Taking it back…',
    done: () => 'Done. Your work is in Personal again.',
    partDone: (org, n) => (n ? `Done. ${CLASSES(n)} ${IS(n)} in Personal again.` : 'Done. It’s in Personal again.'),
  },
};

export const WINDOW = {
  looking: 'Looking at your work…',
  checking: 'Checking whether it worked…',
  cancel: 'Cancel',
  back: 'Back',
  next: 'Next',
  done: 'Done',
  toClasses: 'Go to my classes',
};

// ── "Choose classes" ─────────────────────────────────────────────────────────────────────────────

export const CHOOSE = {
  title: 'Choose classes',
  change: 'Change',
  count: (n, of) => `${n} of ${CLASSES(of)}`,
  all: 'Select all',
  none: 'Select none',
  names: (classes) => all(classes.map(({ name }) => name)),
  together: 'They did the same work, so they come together.', // a quiz or an assessment: the check doesn't say which
  students: (n) => COUNT(n, 'student'),
  noClass: WORK.noClass,
  work: things,
};

const YOUR = (n) => (n === 1 ? 'Your class' : `Your ${n} classes`);

const AND_NO_CLASS = ' and work with no class';

/** When only a part comes: `n` of `of` classes, or with `n` 0 only the work with no class. It comes, or stays, too. */
export const PART = {
  what: ({ n, of, noClass }) => {
    if (!n) return WORK.noClass;
    if (n === of) return YOUR(of);
    return noClass ? `${CLASSES(n)}${AND_NO_CLASS}` : `${n} of your ${of} classes`;
  },
  button: ({ n }) => (n ? `Bring ${CLASSES(n)}` : 'Bring it'),
  stays: ({ n, of, noClassStays }) => {
    const rest = of - n;
    let what = n ? `The other ${rest === 1 ? 'class' : CLASSES(rest)}` : YOUR(of);
    if (!rest) what = WORK.noClass;
    else if (noClassStays) what += AND_NO_CLASS;
    if (rest > 1 || (rest && noClassStays)) return `${what} stay in Personal. You can bring them later.`;
    return `${what} stays in Personal. You can bring it later.`;
  },
};

// ── Page 1: what comes ───────────────────────────────────────────────────────────────────────────

export const LINES = {
  keeps: 'Marks, comments, results and files stay as they are.',
  keepsAll: 'Marks, comments, results and files stay as they are, with everything added since.',
  homework: 'Open homework goes on, with the same links and numbers.',
  alreadyThere: (n) => `${n} of your students ${IS(n)} already there and won’t appear twice.`,
  correct: 'Their other teachers can correct the name and number, too.',
  allDifferent: (n) => `You said ${n} ${STUDENT(n)} there ${IS(n)} different from yours.`,
  showThem: 'Show them',
  mayBeThere: (n, more) => `${n} ${more ? 'more ' : ''}${STUDENT(n)} may already be there.`,
  decide: 'You decide on the next page.',
  newName: ({ name, new_name: next }) => `You already have ${an(name)} ${name} there, so this one becomes ${next}.`,
  newNames: (n) => `${n} classes get “(2)”, because you have the same names there.`,
  admins: (org) => ({
    strong: `Admins of ${org} will see`,
    text: 'class names, students’ names and overall grades, and how each quiz and assessment went.',
  }),
  nobody: { strong: 'Nobody there can open or change your work,', text: 'or read your chats.' },
  until: (org, day) =>
    `You can take it all back until ${longDayName(day)}. After that it stays in ${org}, even if you leave.`,
  // The way back: classes made since that did one of its quizzes (with no other class, or with `with_class`), what they made
  // there that stays, the shares that end, whom colleagues teach, too
  goAlong: (classes) => {
    const [{ class_name: name, title, with_class: other }] = classes;
    if (classes.length === 1) return `${name} goes with them: it did “${title}”${other ? ` with\u00a0${other}` : ''}.`;
    const names = sortedNames(classes.map((one) => one.class_name));
    return `${listed(names)} go with them: they did some of these quizzes or assessments.`;
  },
  staysThere: (org, what) =>
    `${things(what)} you made in ${org} ${what.classes + what.assessments + what.quizzes === 1 ? 'stays' : 'stay'} there.`,
  sharesEnd: (titles) =>
    `${titles.length === 1 ? '1 quiz stops' : `${titles.length} quizzes stop`} being shared: ${listed(titles.map((title) => `“${title}”`))}. Colleagues keep the copies they’ve made.`,
  bothTeach: (n) =>
    `Colleagues keep the ${n === 1 ? 'student' : `${n} students`} you both teach, with their own marks.`,
};

/** What it costs them; `to` is the place it goes to, by name. */
export const COSTS = {
  noPlan: 'AI work will pause.',
  noPlanWhy: (to, otherPlan) => `${to} has no plan yet${otherPlan ? `, and ${otherPlan} doesn’t count there` : ''}.`,
  oneQuick: 'A quick assessment is waiting for you.',
  oneQuickWhy: (to) => `Finish it first, or it needs ${to}’s credits.`,
  openQuick: 'Open it',
  quicks: (n) => `${n} quick assessments are waiting for you.`,
  quicksWhy: (to) => `Finish them first, or they need ${to}’s credits:`,
};

/** What still runs: the box's title, for each kind the words before and after its link, how it stands, and the last line. */
export const RUNNING = {
  title: (n) => (n === 1 ? 'Something is still running' : `${n} things are still running`),
  live_quiz: ['Live quiz ', ' is open.'],
  marking: ['', ' is being marked.'],
  question_paper: ['', ' is being read.'],
  quick: ['', ' is being prepared.'],
  feedback: ['The feedback for ', ' is being written.'],
  // Only a live quiz doesn't end by itself, unless its teacher has left: then the server is just ending it. '' when nobody
  // knows how long it takes; an older server never says.
  how: ({ ends_itself: byItself, wait }) => {
    if (!byItself) return 'Please end it.';
    const { left } = waitNow(wait);
    return left && `${left}.`;
  },
  comeBack: 'You can close this and come back later. Nothing is lost.',
};

/**
 * When it didn't work, by the server's code: the box's words (`next`: the last sentence, if there are two), its button
 * and what that presses ('look' again, 'chooseAgain', 'move' again or 'close'). LOOK: the look itself failed; LOST: the answer
 * to the press never came. `say` is the direction's own set, and `endedOn` the last day that the way back was open.
 */
export const troubleWords = ({ code, endedOn }, org, say) =>
  ({
    LOOK: {
      strong: 'Couldn’t look at your work.',
      text: 'Check your connection, then try again.',
      button: 'Try again',
      press: 'look',
    },
    LOST: {
      strong: 'The connection was lost.',
      text: 'Your work is safe.',
      next: 'You can try again, nothing is moved twice.',
      button: 'Try again',
      press: 'move',
    },
    WORK_RUNNING: { button: 'Check again', press: 'look' },
    CLASSES_GONE: {
      strong: 'These classes aren’t in Personal any more.',
      button: 'Choose again',
      press: 'chooseAgain',
    },
    TRY_AGAIN: {
      strong: 'Something else is being saved right now.',
      text: 'Nothing has changed.',
      next: 'Try again in a minute.',
      button: 'Try again',
      press: 'move',
    },
    MOVE_FAILED: {
      strong: 'It didn’t work.',
      text: 'Nothing has changed.',
      next: 'Please write to us.',
      contact: 'Contact us',
      button: 'Try again',
      press: 'move',
    },
    TOO_LATE: endedOn && {
      strong: `The time to take it back ended on ${longDayName(endedOn)}.`,
      text: `Your work stays in ${org}.`,
      button: 'Close',
      press: 'close',
    },
    NOTHING_TO_MOVE: { ...say?.nothing, button: 'Close', press: 'close' },
    ORG_NOT_FOUND: {
      strong: `You’re no longer in ${org}.`,
      text: 'Nothing has changed.',
      button: 'Close',
      press: 'close',
    },
    ORGANIZATION_DELETED: {
      strong: `${org} was deleted.`,
      text: 'Nothing has changed.',
      button: 'Close',
      press: 'close',
    },
  })[code];

/** Whether what the window looked at isn't so any more: another try wouldn't help, and no old numbers stand under the box. */
export const isOver = (words) => ['close', 'chooseAgain'].includes(words?.press);

// ── "Show them" and the questions ────────────────────────────────────────────────────────────────

/** Where a student is there: "with Priya Sample", "in your 8A", or in no class. */
export const withWhom = ({ classes, teachers }) =>
  [classes.length && `in your ${sortedNames(classes).join(', ')}`, teachers.length && `with ${teachers.join(', ')}`]
    .filter(Boolean)
    .join(', ') || NOWHERE;
export const inClasses = (classes) => sortedNames(classes).join(', ') || NOWHERE;

export const THERE = {
  title: (n) => `${n} ${STUDENT(n)} ${IS(n)} already there`,
  why: 'They have the same number and the same name, so they won’t appear twice.',
  yours: (classes) => `Yours: ${inClasses(classes)}`,
  there: ({ classes, teachers }) =>
    `There: ${[...sortedNames(classes).map((name) => `your ${name}`), ...teachers].join(', ') || NOWHERE}`,
  different: 'Different student',
  nowDifferent: 'Different.',
  undo: 'Undo',
};

export const QUESTIONS = {
  title: 'Is it the same student?',
  intro: (to, n) => `${to} already has ${n === 1 ? 'a student' : 'students'} like yours.`,
  open: (n) => `${n} still ${n === 1 ? 'needs' : 'need'} your answer.`,
  unclear: (n) =>
    n === 1 ? '1 name isn’t clear enough. Please look at it.' : `${n} names aren’t clear enough. Please look at them.`,
  yours: 'Yours',
  there: 'There',
  same: 'Same',
  different: 'Different',
  number: 'Same number',
  name: 'Same name',
  all: { same: 'All are the same', different: 'All are different' },
  others: { same: 'The others are the same', different: 'The others are different' },
  choose: 'Please choose one.',
  showNext: 'Show next',
  changed: 'Something changed there.',
  thisToo: (n) => (n === 1 ? 'Please answer this one, too.' : `Please answer these ${n}, too.`),
};

/** What an answer does, under it. */
export const EFFECT = {
  renamed: (name, there) => `Your ${name} will be called ${there}. Your marks stay.`,
  one: 'One student. Your marks stay.',
  bothNumbers: 'One student. Both numbers work.',
  newNumber: (number) => `Yours shows as ${number}. The old number still works.`,
  two: 'They stay two students.',
  taken: ({ name, number }) => `That student is ${name}, ${number}, now.`,
};
