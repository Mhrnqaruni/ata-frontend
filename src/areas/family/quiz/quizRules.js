// What a quiz shows when (Phase 1.71, design B7): which page, what stands on a question before and after "Check answer",
// and what the result says and offers. Plain functions, tested in tests/familyQuiz.test.mjs.
// Area: family

import { inSentence, isolated } from '../ask/talkRules.js';
import { theirs } from '../familyWords.js';
import { sourceOf } from '../photo/fileWords.js';
import { headOf, rightWords } from '../result/headRules.js';
import { field } from '../result/segments.js';
import { longestWord } from '../ui/bigger.js';
import { isEnglish } from '../ui/listen.js';
import { inWords } from '../ui/longLines.js';
import { withoutStars } from '../ui/sums.js';
import { percentOf, topicOf } from '../work/workWords.js';

export const STILL_MS = 500; // after the button changed it takes no press, so a double tap doesn't skip the answer
const LONG_ANSWER = 14; // letters: a longer answer gets a line of its own
const LONG_WORD = 7; // and so does one with a longer word: in half a line it's cut, "Precipitati|on"
// The same while the child reads in bigger writing (follow-up, design C11); on a 320 phone "Mammal" is cut already.
const IN_BIG = { answer: 8, word: 5 };

export const tooSoon = (since, now) => now - since < STILL_MS;
// Helps 2 and 3 are made behind a new quiz: how often the page looks for them, and how long it waits at most (K13).
export const HELPS_EVERY = 3000; // ms
export const HELPS_AT_MOST = 60000; // ms

export const freshDraft = (practising, attemptId) => ({ answers: {}, checked: {}, index: 0, attemptId, practising });

/** The questions an attempt got wrong, in the quiz's order. */
export function missedQuestions(questions, attempt) {
  return questions.filter((question) => attempt?.answers?.[question.id] !== question.correctIndex);
}

/** A text about as long as it is once it's drawn: a fraction is as wide as its longer number. */
export const shown = (text) =>
  String(text)
    .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, top, under) => (top.length > under.length ? top : under))
    .replace(/(\d+)\/(\d+)/g, (_, top, under) => (top.length > under.length ? top : under))
    .replace(/\\(?:text|mathrm)\{([^{}]*)\}/g, '$1')
    .replace(/\\[a-z]+/gi, 'x')
    .replace(/[${}]/g, '')
    .trim();

/** Short answers stand two in a row, long ones one under the other; in `bigger` writing only very short ones. */
export function oneColumn(options, bigger = false) {
  const [answer, word] = bigger ? [IN_BIG.answer, IN_BIG.word] : [LONG_ANSWER, LONG_WORD];
  // a line may end at "/"; a number keeps its unit, which with bigger letters makes "3000 kg" a long word
  const drawn = (option) => (bigger ? inWords(option) : option).replaceAll('/', ' ');
  return options.map(shown).some((option) => option.length > answer || longestWord(drawn(option)) > word);
}

// What the help's button says, press by press: a small push, a clearer one, how it's done (follow-up 2, K19).
const MOST_HELPS = 3;
const written = (text) => typeof text === 'string' && text.trim() !== '';

/** What a child can open on a question: `helps`, up to three texts, else its one `hint`. Empty ones don't count. */
export function helpsOf({ helps, hint }) {
  const three = (Array.isArray(helps) ? helps : []).filter(written).slice(0, MOST_HELPS);
  return three.length ? three : [hint].filter(written);
}

/** The help button's words when `opened` of `count` helps were asked for; '' when there's none left. */
export function moreHelp(opened, count) {
  if (opened >= count) return '';
  return opened ? 'More help' : 'Help with this one';
}

/** What the help at place `n` (from 0) is called: "Help 2 of 3", and just "Help" when there's one. */
export const helpName = (n, count) => (count === 1 ? 'Help' : `Help ${n + 1} of ${count}`);

/**
 * The help of one question: `count` helps are there, the child `asked` for so many, and `coming` says that helps 2 and 3
 * are still being made. Gives the help that stands there (`open`, 0 for none), the button's words (`more`, '' for no
 * button), whether a press `waits` for its help, and whether it's the `last` one, where "Still stuck?" stands.
 */
export function helpState({ count, asked, coming }) {
  const open = Math.min(asked, count);
  const waits = coming && asked > count;
  return {
    open,
    waits,
    more: waits ? 'One moment…' : moreHelp(open, coming ? MOST_HELPS : count),
    last: !coming && open > 0 && open === count,
  };
}

/**
 * One question as the page draws it. Before "Check answer" an option is pressed or not; after it each is `right`, `not`
 * or `rest`, and nothing else moves. `button` is what the one button does: check, next or result.
 */
export function questionView({ questions, draft, bigger = false }) {
  const index = Math.min(Math.max(draft.index || 0, 0), questions.length - 1);
  const question = questions[index];
  const chosen = draft.answers?.[question.id];
  const checked = Boolean(draft.checked?.[question.id]);
  const options = question.options.map((text, n) => {
    if (!checked) return { text, pressed: chosen === n };
    if (n === question.correctIndex) return { text, state: 'right', label: 'right' };
    if (n === chosen) return { text, state: 'not', label: 'theirs' };
    return { text, state: 'rest' };
  });
  return {
    index,
    question,
    chosen,
    checked,
    right: checked && chosen === question.correctIndex,
    count: `Question ${index + 1} of ${questions.length}`,
    options,
    oneColumn: oneColumn(question.options, bigger),
    button: !checked ? 'check' : index === questions.length - 1 ? 'result' : 'next',
    back: index > 0,
    helps: checked ? [] : helpsOf(question),
    say: (checked && question.explanation) || '',
  };
}

// How far a saved place has got: finished, then how many checked and answered, then which question.
const reach = (place) => [
  place.finishedAttempt && !place.practising ? 1 : 0,
  Object.keys(place.checked || {}).length,
  Object.keys(place.answers || {}).length,
  place.index || 0,
];

/** Two phones on one quiz: the place that's further goes on; when both are as far, the one already saved. */
export function furtherQuiz(mine, theirs) {
  const [own, other] = [reach(mine), reach(theirs)];
  const differs = own.findIndex((count, n) => count !== other[n]);
  return differs >= 0 && own[differs] > other[differs] ? mine : theirs;
}

/**
 * Which page of a quiz: practising the missed ones, its end, the result, the wait for it, or a question. A quiz that's
 * begun again shows its old result, as the list does; its questions stand at an address of their own (`again`).
 */
export function screenOf({ draft, recorded, practising, run, again = false }) {
  if (practising && run) return run.done ? 'practised' : 'practising';
  if (again && draft.practising) return 'question';
  if (draft.finishedAttempt && !recorded.some((attempt) => attempt.id === draft.finishedAttempt)) return 'saving';
  return recorded.length ? 'result' : 'question';
}

/** A quiz's tries, the newest first, with the one just finished here, which the server's answer may not have yet. */
export const triesOf = ({ attempts }, justDone) =>
  !justDone || attempts.some(({ id }) => id === justDone.id) ? attempts : [justDone, ...attempts];

/** What stands on the old result while a new try is under way; '' before its first answer. "Done" as the list counts. */
export function begunWords({ draft, questions, name }) {
  if (!draft.practising || !Object.keys(draft.answers).length) return '';
  const done = questions.filter(({ id }) => draft.checked?.[id]).length;
  return `${isolated(name)} has started it again${done ? `: ${done}\u00a0of\u00a0${questions.length} done` : ''}.`;
}

/** The result the parent sees: the one just finished, else the newest. */
export const shownAttempt = (recorded, draft) =>
  recorded.find((attempt) => attempt.id === draft.finishedAttempt) || recorded[0];

/** What this result is measured against: the try before it, else the check or quiz it was made from. */
export function lastResult(recorded, shownOne, made) {
  const earlier = recorded
    .filter((attempt) => attempt.id !== shownOne.id && attempt.createdAt < shownOne.createdAt)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  if (earlier) return { kind: 'quiz', right: earlier.score, of: earlier.total };
  return made ?? null;
}

const better = (attempt, before) => {
  if (!before?.of || !attempt.total || attempt.score / attempt.total <= before.right / before.of) return '';
  const what = before.kind === 'homework' ? 'the homework' : 'last time';
  return `That’s better than ${what}. It was ${before.right}\u00A0of\u00A0${before.of}.`;
};

/** The result: its circle and head, and a sentence under it: what it was better than, or a kind one after a hard quiz. */
export function resultView({ attempt, before }) {
  const marks = { right: attempt.score, of: attempt.total };
  const head = headOf(marks, rightWords(marks));
  return {
    ...head,
    percent: percentOf({ state: 'ready', ...marks }),
    lead: head.tone === 'hard' ? 'That’s OK. Look at it together first.' : better(attempt, before),
  };
}

/** Every question of a try for its card (result/segments.js): what the child picked, and beside it the right one. */
export function rowsOf({ questions, attempt }, name) {
  return questions.map(({ id, text, options, correctIndex, explanation }, index) => {
    const pick = attempt.answers?.[id];
    const wrote = options[pick] ?? '';
    const answer = options[correctIndex];
    const state = pick === correctIndex ? 'right' : wrote ? 'not' : 'none';
    const fields = field(`${theirs(isolated(name))} answer`, wrote, state);
    if (state !== 'right') fields.push(...field('Right answer', answer, 'right'));
    return {
      id: `question-${id}`,
      number: index + 1,
      question: text,
      state,
      fields,
      picked: true,
      wrote,
      answer,
      say: explanation ?? '',
    };
  });
}

export const practiseWords = (missed) =>
  missed === 1 ? 'Practise the one that was hard' : `Practise the ${missed} that were hard`;

/** The end of practising the missed ones. It isn't saved, so the quiz keeps its score. */
export function practiceEnd(run) {
  const total = run.questions.length;
  const right = run.questions.filter((question) => run.draft.answers[question.id] === question.correctIndex).length;
  if (right === total) return total === 1 ? 'Right this time!' : `All ${total} right this time!`;
  return right ? `${right} of ${total} right this time` : 'Not this time. That’s OK.';
}

/** "See another way to explain it": what's asked on the Ask page, about the topic, else about the first hard question. */
export function explainWords({ title = '', missed = [], name }) {
  const topic = inSentence(topicOf(title));
  const about = topic || `“${withoutStars(missed[0]?.text ?? '').trim()}”`;
  return `How can I explain ${about} in another way? ${isolated(name)} finds it hard.`;
}

/** "Try something a bit harder": new questions about the same, from the same files, chapters or topic, one level up. */
export function harderWish(activity) {
  const { materialIds, chapters, title } = sourceOf(activity);
  return {
    kind: 'quiz',
    materialIds,
    ...(chapters.length ? { chapters } : {}),
    topic: materialIds.length ? '' : activity.settings?.topic || title,
    focus: activity.focus || '',
    from: activity.id,
    level: 'Challenge',
  };
}

/** "Listen" is offered on a quiz in English; one of sums only is read in English, too (design B7). */
export function readsAloud(questions) {
  const words = questions
    .flatMap((question) => [question.text, ...question.options])
    .join(' ')
    .replace(/\$[^$]*\$/g, ' ');
  return isEnglish(words) || !/\p{L}/u.test(words);
}
