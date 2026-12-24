// The words of Home's card (follow-up, design C10), a short path: what was, and below it what comes next. One function for
// each of the server's rows; an AI's words stand there as they were stored, and without them our own.
// Area: family

import { noMinutes, quizCount } from '../helps.js';
import { headOfTest } from '../test/resultRules.js';
import { TEST } from '../test/testName.js';
import {
  dateWords,
  dayHeading,
  daysAgo,
  inSentence,
  isHard,
  isolated,
  kindAndTopic,
  percentOf,
} from '../work/workWords.js';

const THINGS = { quiz: 'quiz', test: TEST.word, flashcards: 'cards', story: 'story', mindmap: 'mind map' };
const SOME_THINGS = { quiz: 'a quiz', flashcards: 'cards', story: 'a story', mindmap: 'a mind map' };
// In these rows nothing has come out yet, so the kind's picture stands there, never a circle.
const NOTHING_YET = ['making', 'failed', 'onemore', 'goon', 'paper', 'gaps'];

// How many letters fit beside the circle on a phone of 390 px, measured with 9,000 real topics and sentences: one line of a
// title, two lines of a title, two lines of a sentence.
const [LINE, TWO_LINES, SENTENCE] = [23, 44, 62];
const short = (text, most = TWO_LINES) => (text.length > most ? '' : text);

/** What a step is about in words: what was hard, else what the thing is called; '' when nobody said it. */
export const topicOf = (step) => (step.title ?? '').trim();

/** The topic that comes next, as a title: an AI begins it with a small letter. '' without one, or when it's too long. */
export const nextTopic = ({ next }) =>
  short((next ?? '').trim().replace(/^\p{Ll}(?=\p{Ll})/u, (letter) => letter.toUpperCase()));

// "Today", "Yesterday", then the weekday; after seven days the date.
const dayOf = (at, now) => (daysAgo(at, now) < 7 ? dayHeading(at, now).split(',')[0] : dateWords(at, now));

// "4 of 5 were right.", and of homework "3 of 6 are right.", "3 of 6 right, 2 not done yet.", as the list counts.
function rights({ kind, right, of, unsure, empty }) {
  const [is, are] = kind === 'homework' ? ['is', 'are'] : ['was', 'were']; // the sheet is still there, a quiz is over
  if (unsure === of) return 'We’re not sure yet.'; // nobody could mark a single answer
  if (empty === of) return 'No answers yet.';
  if (right && empty) return `${right}${unsure ? '' : ` of ${of}`} right, ${empty} not done yet.`;
  if (of === 1) return right ? `It ${is} right.` : `It ${is}n’t right yet.`;
  if (!right) return `None of the ${of} ${is} right yet.`;
  if (right === of) return `All ${of} ${are} right.`;
  return `${right} of ${of} ${right === 1 ? is : are} right${unsure ? ' so far' : ''}.`;
}

// What came out; '' without a number.
function score(step) {
  if (step.right == null) return '';
  if (step.kind !== 'test') return step.of ? rights(step) : '';
  const { title, lines } = headOfTest({ ...step, open: step.unsure });
  return (lines[0] || title).replace(/[^!]$/, '$&.'); // a kind title has the number under it
}

// What it was: "Adding fractions" for a quiz, "Homework: fractions"; "Homework" alone when the name is too long.
function whatItWas({ kind }, name, most) {
  const title = kind === 'quiz' && name ? isolated(name) : kindAndTopic(kind, name);
  return short(title, most) || kindAndTopic(kind, '');
}

const questions = (count) => (count === 1 ? '1 question' : `${count || 'Some'} questions`);

function missing(numbers = []) {
  if (numbers.length === 0) return 'Some questions have no answer yet.';
  if (numbers.length === 1) return `Number ${numbers[0]} has no answer yet.`;
  if (numbers.length > 4) return `${numbers.length} questions have no answer yet.`;
  return `Numbers ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)} have no answer yet.`;
}

// How long it takes, as the page that waits says it. A test done on the screen is marked in five seconds, before anybody
// reads this, so the words are those for one on paper.
function takes({ kind, materialIds }) {
  if (kind === 'test') return 'About a minute.';
  return materialIds?.length && kind !== 'homework' ? 'About half a minute.' : 'About 20 seconds.';
}

const place = (small, title, text = '') => ({ small, title, text });
const open = (words, more) => ({ words, act: 'open', ...more });

// The "ready" card of each kind: what's ready and the button that opens it.
function ready(step, { child, theirs, topic }) {
  const card = (title, text = '', words = 'Look at it') => ({ was: place('Ready', title, text), action: open(words) });
  const { kind } = step;
  // Words that ask for help, and a piece of writing: no number, and no word about why (design B6).
  if (step.serious) return card(`We’ve looked at ${theirs} ${kind === 'test' ? TEST.word : 'homework'}`);
  if (step.writing) return card(`We read ${theirs} homework`);
  if (kind === 'homework') return card(`${theirs} homework is checked`, score(step) || 'See what we found.');
  if (kind === 'quiz' || kind === 'test') {
    const what = `${questions(step.questions ?? step.of)} ${topic ? `about ${topic}` : `for ${child}`}.`;
    return card(`${theirs} ${THINGS[kind]} is ready`, what, kind === 'quiz' ? 'Start the quiz' : undefined);
  }
  if (kind === 'flashcards')
    return card(`${theirs} cards are ready`, topic ? `Cards about ${topic}.` : `Cards for ${child}.`, 'Look at them');
  if (kind === 'story')
    return card(`${theirs} story is ready`, topic ? `A story about ${topic}.` : `A story for ${child}.`, 'Read it');
  if (kind === 'mindmap')
    return card(
      `${theirs} mind map is ready`,
      topic ? `Everything about ${topic} on one page.` : 'Everything on one page.'
    );
  return card(`${theirs} page is ready`, `It’s ready for ${child}.`);
}

// Whether one says what the other says, or holds it: then only what comes next is said.
function same(one, other) {
  const [a, b] = [one, other].map((words) => words.toLowerCase());
  return Boolean(a && b) && (a.includes(b) || b.includes(a));
}

// What went well today: the marking's own sentence, or the topic when there's none, or when it's a long one.
function wentWell({ can }, { name, child, next }) {
  if (!can?.topic || same(can.topic, next)) return '';
  const words = name === child ? can.words : can.words?.replaceAll(name, child);
  return short(words ?? '', SENTENCE) || short(`This went well: ${inSentence(can.topic)}.`, SENTENCE);
}

// A day that's over, and below it what comes next, with its button. `own`: our words for that where no AI has said any.
function onward(step, { child, called, next, now, size }, { small = 'Today', level = 'Standard', ...own }) {
  const quiz = {
    words: `Practise this with ${child}`,
    act: 'quiz',
    level: isHard(step) ? 'Easy' : next ? 'Standard' : level, // something new begins as usual
  };
  const { title, text = size, action = quiz } = next ? { title: next } : own;
  const most = title.length > LINE ? LINE : TWO_LINES; // two long titles would push the ways to help off the page
  const was = place(dayOf(step.at, now), whatItWas(step, called, most), score(step));
  return {
    was: called.toLowerCase() === title.toLowerCase() ? null : was, // the same words above and below
    next: place(small, title, text),
    action,
    later: true,
    ai: Boolean(next),
  };
}

// One function per row of the design's table. Each gets the step and what `stepCard` worked out about it.
const ROWS = {
  ready,
  making: (step, { child, theirs }) => {
    const { kind, marking } = step;
    let what = `making ${SOME_THINGS[kind] ?? 'something'} for ${child}`;
    if (kind === 'homework') what = `checking ${theirs} homework`;
    if (kind === 'test') what = `${marking ? 'marking' : 'making'} ${theirs} ${TEST.word}`;
    return {
      was: place('Right now', `We’re ${what}`, `${takes(step)} You can close the app, we don’t stop.`),
      action: open('See how far we are', { second: true }),
    };
  },
  failed: (step, { theirs }) => {
    // Making it again would give another test: the page of this one marks it once more.
    if (step.marking)
      return {
        was: place('', `We couldn’t mark ${theirs} ${TEST.word}`, `${theirs} answers are safe.`),
        action: open('Look at it'),
        later: true,
      };
    const isHomework = step.kind === 'homework';
    return {
      was: place(
        '',
        isHomework
          ? `We couldn’t check ${theirs} homework`
          : `We couldn’t make ${theirs} ${THINGS[step.kind] ?? 'page'}`,
        isHomework ? 'Everything is still here.' : 'It’s not your fault.' // it may be a PDF
      ),
      action: { words: 'Try again', act: 'again' },
      later: true,
    };
  },
  onemore: (step) => {
    const first = !step.materialIds?.length && !step.marking; // it was only named, as "page 24 of the book"
    const words = first
      ? ['We need a photo of it', 'Take a photo of the page.']
      : [
          'We need one more photo',
          step.marking ? 'We couldn’t find all the answers.' : 'Take a photo of the next page.',
        ];
    return { was: place('', words[0], step.ask?.trim() || words[1]), action: open('Add a photo'), later: true };
  },
  goon: (step, { child, theirs, called }) => {
    const { kind, done } = step;
    const isTest = kind === 'test';
    const all = step.questions ?? step.of;
    const waiting = `${questions(all)} ${all === 1 ? 'waits' : 'wait'} for ${child}.`;
    const words = done > 0 ? (isTest ? `Finish the ${TEST.word}` : 'Go on') : `Start the ${THINGS[kind]}`;
    return {
      was: place(
        isTest ? 'Not finished' : 'Go on',
        (called && short(kindAndTopic(kind, called))) || `${theirs} ${THINGS[kind]}`,
        done > 0 && all ? `${done} of ${all} done.` : waiting
      ),
      action: open(words),
      later: true,
    };
  },
  paper: (step, { child, theirs, called }) => {
    const title = `${theirs} ${TEST.word}`;
    return {
      was: place(
        'On paper',
        (called && short(`${title}: ${inSentence(called)}`)) || title,
        `Has ${child} finished? Take a photo of every page.`
      ),
      action: open('Take the photos', { photo: true }),
      later: true,
    };
  },
  gaps: (step, { child }) => ({
    was: place(`Next for ${child}`, 'Finish the homework', missing(step.missing)),
    action: { words: 'Show me how', act: 'help' },
    later: true,
  }),
  mistakes: (step, about) => onward(step, about, { small: 'Next', title: about.hard || 'Practise together' }),
  again: (step, about) => onward(step, about, { title: about.oneMore }),
  harder: (step, about) => onward(step, about, { title: 'Something a bit harder', level: 'Challenge' }),
  together: (step, about) =>
    onward(step, about, {
      title: short(`Look at ${about.topic || 'it'} together`) || 'Look at it together',
      text: 'See another way to explain it.',
      action: { words: 'See how', act: 'explain', ask: `Explain ${about.topic || 'it'} in another way.` },
    }),
  today: (step, about) => {
    const { child, called, next, minutes, size, oneMore } = about;
    if (step.writing) return { was: place('Done for today', `Well done, ${child}!`) }; // nothing to practise tomorrow
    // Until the parent has said what we couldn't read, nobody knows how it went.
    const isOpen = step.unsure > 0;
    if (!isOpen && isHard(step))
      return {
        was: place(
          'Today',
          'That was a hard one',
          step.empty
            ? `${step.empty} ${step.empty === 1 ? 'has' : 'have'} no answer.`
            : `${child} kept going to the end. That’s what counts.`
        ),
        next: place('Tomorrow', 'One example, together', minutes),
      };
    const well = isOpen ? '' : wentWell(step, about);
    const own = step.of > 0 && step.right === step.of ? 'Something a bit harder' : oneMore;
    return {
      was: place('Today', isOpen ? whatItWas(step, called, TWO_LINES) : `Well done, ${child}!`, well || score(step)),
      next: place('Tomorrow', next || own, next ? size : minutes),
      ai: Boolean(well || next),
    };
  },
};

/** Whether the server's row has a card here. */
export const hasCard = (row) => Object.hasOwn(ROWS, row);

/**
 * Home's card for a step: { was, next, action, later, ai, percent, kind }. `was` and `next` are { small, title, text } or
 * null; `percent` is the circle's, or null where the `kind`'s picture stands; `ai`: an AI's words are among them.
 */
export function stepCard(step, { displayName, helps }, now = new Date()) {
  const child = isolated(displayName);
  const count = quizCount({ helps });
  const isCalm = noMinutes({ helps }); // for a child who gets nervous no minutes are said (design C11)
  const topic = topicOf(step);
  const about = {
    child,
    theirs: `${child}’s`,
    name: displayName,
    now,
    called: (step.name ?? step.title ?? '').trim(),
    topic: topic && inSentence(topic),
    hard: short(isolated(topic)),
    next: nextTopic(step),
    oneMore: (topic && short(`${isolated(topic)}, one more time`)) || 'One more time',
    minutes: isCalm ? '' : `About\u00a0${count}\u00a0minutes`,
    size: `${count} questions${isCalm ? '' : `, about\u00a0${count}\u00a0minutes`}`,
  };
  const { was, next = null, action = null, later = false, ai = false } = ROWS[step.row](step, about);
  const percent = NOTHING_YET.includes(step.row) ? null : percentOf({ ...step, state: 'ready' });
  const kind = step.serious && step.kind !== 'test' ? 'homework' : step.kind; // as its title says
  return { was, next, action, later, ai, percent, kind };
}
