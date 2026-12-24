// What the waiting page says, by what is being made (Phase 1.71, design B5): the title, how long it takes, what's done and
// what comes, and what to say to the child. A step is ticked only when the server says it has really begun.
// Area: family

import { theirs } from '../familyWords.js';
import { fileWord, materialsOf } from '../photo/fileWords.js';
import { seriousTitle } from '../ui/seriousWords.js';

const LONGER = 'This one takes a little longer. We’re still on it.';
const LEAVE = 'You don’t have to wait here. We’ll go on, and it will be on Home.';
// One time for every kind, measured: a check 7 to 15 seconds, a quiz 12, a mind map 17 (SOT-B, B2.3).
const TAKES = 'This takes about 20 seconds. You can leave this page, we don’t stop. It will be on Home.';
// From files it takes longer: a quiz from 40 pages 19 to 37 seconds (SOT, R5). A check has only the homework's few.
// And so do more than five questions at "Hard": ten of them 23 to 43 seconds.
const HALF_A_MINUTE = TAKES.replace('about 20 seconds', 'about half a minute');
const LONGER_AFTER = 40_000; // ms since it was asked for, so a reload doesn't start again
const LEAVE_AFTER = 120_000;
const KNOW = '“What do you know about it already?”';

const KINDS = {
  check: {
    title: (name) => `We’re checking ${theirs(name)} homework`,
    tab: 'Checking the homework',
    ready: (name) => `${theirs(name)} homework is checked.`,
    say: '“Which one was the hardest?”',
  },
  quiz: {
    title: (name) => `We’re making a quiz for ${name}`,
    tab: 'Making a quiz',
    ready: (name) => `${theirs(name)} quiz is ready.`,
    say: '“Get your pencil and some paper. We do this together.”',
  },
  test: {
    title: (name) => `We’re making ${theirs(name)} test`,
    tab: 'Making a test',
    ready: (name) => `${theirs(name)} test is ready.`,
    takes: 'About a minute. You can close the app, we don’t stop. It will be on Home.',
    longerAfter: 80_000,
  },
  flashcards: {
    title: (name) => `We’re making cards for ${name}`,
    tab: 'Making cards',
    ready: (name) => `${theirs(name)} cards are ready.`,
  },
  story: {
    title: (name) => `We’re making a story for ${name}`,
    tab: 'Making a story',
    ready: (name) => `${theirs(name)} story is ready.`,
  },
  mindmap: {
    title: (name) => `We’re making a mind map for ${name}`,
    tab: 'Making a mind map',
    ready: (name) => `${theirs(name)} mind map is ready.`,
  },
  learn: {
    title: (name) => `We’re writing an explanation for ${name}`,
    tab: 'Writing an explanation',
    ready: (name) => `${theirs(name)} explanation is ready.`,
  },
};

/** The photo it's about, the first one of several, or '' when it was made from a topic. */
export const photoOf = (activity) => materialsOf(activity)[0] ?? '';

/**
 * Whether all of it is one upload of photos: a homework, or a quiz made on the photo page. Only there does "Wrong photo? Take
 * a new one" lead back to where it came from. A quiz with a `focus` comes from a result, or from the card of "Practise".
 */
export function isOneUpload({ kind, focus, materialIds = [], sourceFiles = [] }) {
  const whole = kind === 'check' || (kind === 'quiz' && !focus);
  return whole && materialIds.length === 1 && sourceFiles.length > 0 && fileWord(sourceFiles).startsWith('photo');
}

/** "Your photo is still here.", "Your files are still here." */
export function stillHere(files = []) {
  const word = fileWord(files);
  return `Your ${word} ${word.endsWith('s') ? 'are' : 'is'} still here.`;
}

/** The title when nothing on it could be checked: too dark, or a clear page without a question. */
export const CANT_CHECK = 'We can’t check this yet';

const listed = (words, now) =>
  words.map((line, n) => ({ words: line, state: n < now ? 'done' : n === now ? 'now' : '' }));

/** The steps: [{ words, state }]. Without the server's `step` there are two lines only. */
export function stepsOf(activity, name) {
  const { kind, step, count = 5, sourceFiles = [] } = activity;
  const here = `We have your ${fileWord(sourceFiles)}`;
  if (kind === 'check') {
    if (!step) return listed([here, 'Checking every answer'], 1);
    const words = [here, `Reading what ${name} wrote`, 'Checking every answer', 'Writing it in easy words'];
    return listed(words, { checking: 2, writing: 3 }[step] ?? 1);
  }
  const now = step === 'checking' ? 1 : 0;
  const words =
    kind === 'quiz' || kind === 'test'
      ? [`Writing ${count} ${count === 1 ? 'question' : 'questions'}`, 'Checking them']
      : ['Writing it', 'Checking it'];
  return photoOf(activity) ? listed([here, ...words], now + 1) : listed(words, now);
}

/** What's said about an activity, by its kind. */
function wordsFor(activity) {
  const kind = KINDS[activity.kind] ?? KINDS.learn;
  const { count = 5, difficulty } = activity;
  const isLong = activity.kind === 'quiz' && count > 5 && difficulty === 'Challenge';
  return isLong || (activity.kind !== 'check' && photoOf(activity)) ? { takes: HALF_A_MINUTE, ...kind } : kind;
}

/** The title, the tab's name, the three sentences under the title and what to say, for the page that waits. */
export function waitingWords(activity, name) {
  const kind = wordsFor(activity);
  return {
    title: kind.title(name),
    tab: kind.tab,
    say: kind.say ?? KNOW,
    sentences: waitingSentences(kind.takes ?? TAKES),
  };
}

/** How long something takes, and what's said after a while instead: one of the three stands there. */
export const waitingSentences = (takes) => [takes, LONGER, LEAVE];

/** Which of the three sentences stands there after `waited` ms. `kind`: what's being made. */
export const sentenceAfter = (waited, kind) =>
  waited >= LEAVE_AFTER ? 2 : waited >= (KINDS[kind]?.longerAfter ?? LONGER_AFTER) ? 1 : 0;

/** What a screen reader hears when the waiting is over. */
export function endWords(activity, name) {
  if (activity.serious) return `${seriousTitle(activity.kind)}.`;
  if (activity.result?.unreadable) return `${CANT_CHECK}.`;
  if (activity.status === 'needs_input')
    return photoOf(activity) ? 'We need one more photo.' : 'We need a photo of it.';
  if (activity.status !== 'completed') return 'That didn’t work.';
  return (KINDS[activity.kind] ?? KINDS.learn).ready(name);
}
