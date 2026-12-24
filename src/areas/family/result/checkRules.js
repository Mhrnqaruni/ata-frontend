// What a homework's result shows, and when (Phase 1.71, design B6, B13, C7; api-b 9 to 11): plain functions, so that
// every case is tested. The page and its printed paper say the same.
// Area: family

import { forChild, theirs } from '../familyWords.js';
import { fileWord } from '../photo/fileWords.js';
import { isHard, percentOf } from '../work/workWords.js';
import { headOf, rightWords } from './headRules.js';

// An empty answer, one rule with the server's (api-b 9): nothing, all of it in square brackets with no digit ("[2, 5]"
// is an answer), or saying there's none.
const BLANK = /^\s*($|\[[^\]\d]*\]\s*$|(no answers?|not answered|unanswered|blank|empty|not attempted)\b)/i;
// An old result's comment: its opening "Here is an overview …" says nothing, nor does one that only counts again.
const ANNOUNCES = /^here(’s|'s| is| are)\b[^.!?\n]*([.!?]+(\s+|$)|\n\s*|$)/i;
const COUNT_ONLY = /^[^.!?\n]{0,60}\b\d+\s*(of|out of|\/)\s*\d+\b[^.!?\n]{0,60}[.!?]?$/i;

// An old text may carry the two signs "\n" where a line ended (inside a formula they're LaTeX, like \neq).
const unescaped = (text) =>
  String(text ?? '')
    .split(/(\$[^$]*\$)/)
    .map((part, n) => (n % 2 ? part : part.replace(/\\n(?!eq\b|e\b|u\b)/g, '\n')))
    .join('');

const written = (check) => {
  const words = unescaped(check.studentAnswer).trim();
  return BLANK.test(words) ? '' : words;
};

/** 'right', 'not', 'none' (nothing written) or 'unsure': in this order. */
export function stateOf(check) {
  if (check.judgement === 'correct') return 'right';
  if (check.judgement === 'uncertain') return 'unsure';
  return written(check) ? 'not' : 'none';
}

/** "Question 3" and "Q3" are 3, "3a" stays; a label that's a sentence gives the place on the page. */
export function numberOf(label, index) {
  const short = String(label ?? '')
    .replace(/^\s*(question|q|number|no\.?)\s*/i, '')
    .replace(/[\s.):]+$/, '')
    .trim();
  return short && short.length <= 4 ? short : String(index + 1);
}

const lines = (text) =>
  String(text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

// "Photo 2" for each question, or "Page 2" of a file: two sheets may both begin with 1. '' when all of them stand on one,
// or when nobody knows it of each.
function sheetsOf(checks, files) {
  const photos = checks.map((check) => check.photo);
  const isKnown = photos.every(Number.isInteger) && new Set(photos).size > 1;
  const word = fileWord(files).startsWith('photo') ? 'Photo' : 'Page';
  return photos.map((photo) => (isKnown ? `${word} ${photo}` : ''));
}

/** `files` are what the parent sent, as the server names them. */
export function questionsOf(checks = [], files = []) {
  const sheets = sheetsOf(checks, files);
  return checks.map((check, index) => ({
    place: index, // the server's name for it
    number: numberOf(check.label, index),
    sheet: sheets[index],
    state: stateOf(check),
    question: unescaped(check.question),
    wrote: written(check),
    answer: unescaped(check.expectedAnswer),
    why: unescaped(check.feedback),
    say: lines(check.say),
    byParent: Boolean(check.aiJudgement), // the AI's own mark, kept beside the parent's word
  }));
}

/** The questions by the sheet they stand on, in their own order: [{ sheet, rows }]. */
export function bySheet(rows) {
  const sheets = [];
  for (const row of rows) {
    if (sheets.at(-1)?.sheet !== row.sheet) sheets.push({ sheet: row.sheet, rows: [] });
    sheets.at(-1).rows.push(row);
  }
  return sheets;
}

/** What a question is called in a sentence: "number 2", or "number 2 on photo 2". No line begins with its numbers. */
export const nameOf = ({ number, sheet }) =>
  `number\u00A0${number}${sheet && ` on ${sheet.toLowerCase().replace(' ', '\u00A0')}`}`;

// "Numbers 3 and 5 have", but on two photos a number that's there twice is no name for one of several.
function haveNone(empty, rows) {
  if (empty.length === 1) return `N${nameOf(empty[0]).slice(1)} has`;
  const numbers = empty.map((row) => row.number);
  const isTwice = ({ number, sheet }) => sheet && rows.filter((row) => row.number === number).length > 1;
  if (empty.some(isTwice)) return 'Some questions have';
  return `Numbers ${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]} have`;
}

// "1 has no answer yet." and "4 are not right yet.", each only when there are some.
const some = (count, one, many = one) => (count ? [`${count} ${count === 1 ? one : many}`] : []);
const stillEmpty = (empty) => some(empty.length, 'has no answer yet.', 'have no answer yet.');
const notYet = (unsure) => some(unsure.length, 'we can’t check yet.');
const notRight = (wrong) => some(wrong.length, 'is not right yet.', 'are not right yet.');

/**
 * What came out: which of the cases it is, the title, the number that stands small under it, and the sentences below.
 * While something is open, because it isn't done yet or can't be read, the title says how far it is. `needsPage`: the AI
 * says what isn't in the photo, and that takes the place of "3 we can't check yet." (D83).
 */
export function headline(rows, writing, name, needsPage = '') {
  if (writing || !rows.length) return { case: 'read', title: `We read ${theirs(name)} homework`, lead: [] };
  const [right, wrong, empty, unsure] = ['right', 'not', 'none', 'unsure'].map((state) =>
    rows.filter((row) => row.state === state)
  );
  const marks = { right: right.length, of: rows.length };
  const words = rightWords(marks);
  const start = { help: empty[0] && nameOf(empty[0]) };
  const open = needsPage ? [] : notYet(unsure);
  if (empty.length === rows.length)
    return { case: 'empty', title: 'No answers yet', lead: ['We can help you start.'], ...start };
  if (!right.length && unsure.length) {
    const lead = [...notRight(wrong), ...stillEmpty(empty), ...open];
    const title = needsPage && !wrong.length ? ONE_MORE_PHOTO : 'We’re not sure yet';
    return { case: wrong.length ? 'some' : 'unsure', title, lead };
  }
  if (right.length && empty.length) {
    const title = `${right.length} right, ${empty.length} not done yet`;
    if (wrong.length || unsure.length)
      return { case: wrong.length ? 'some' : 'unsure', title, lead: [...notRight(wrong), ...open] };
    return { case: 'almost', title, lead: [`${haveNone(empty, rows)} no answer yet.`], ...start };
  }
  if (unsure.length) return { case: wrong.length ? 'some' : 'unsure', title: `${words.number} so far`, lead: open };
  const { tone, title, number } = headOf(marks, words);
  if (tone !== 'hard') return { case: tone === 'all' ? 'all' : 'some', title, lead: [] };
  const together = `That’s OK. Look at ${rows.length === 1 ? 'it' : nameOf(wrong[0])} together.`;
  return { case: 'hard', title, number, lead: [together, ...stillEmpty(empty)] };
}

/** The title when a page is missing, here and where nothing at all could be made from it. */
export const ONE_MORE_PHOTO = 'We need one more photo';

// The main button first; 'help' and 'practise' carry what they need in the view.
const ACTIONS = {
  all: ['harder', 'enough'],
  almost: ['help', 'enough'],
  empty: ['help', 'enough'],
  some: ['practise', 'ask'],
  hard: ['practise', 'ask'],
  unsure: ['ask', 'enough'],
};

// Beside "Add a photo", the page's one blue button, there's a single white one: a talk doesn't have the page either.
function actionsOf({ writing, toPractise, needsPage, found }) {
  if (needsPage) return [toPractise ? 'practise' : 'enough'];
  if (writing) return toPractise ? ['practise', 'ask'] : ['ask', 'enough'];
  return ACTIONS[found] ?? ['ask', 'enough'];
}

const card = (kind, topic, text) =>
  topic?.trim() || text?.trim() ? { kind, topic: topic?.trim() ?? '', text: text?.trim() ?? '' } : null;

/** Everything the page shows for a completed check. `lines` are the paper's: the number, then `lead`. */
export function checkView({ result = {}, sourceFiles = [] }, name) {
  const rows = questionsOf(result.checks, sourceFiles).map((row) => ({ ...row, why: forChild(row.why, name) }));
  const writing = result.writing === true;
  // Only while an answer isn't sure: with the book in her hand she may have counted them all herself.
  const needsPage = rows.some(({ state }) => state === 'unsure') ? String(result.needsPage ?? '').trim() : '';
  const { number = '', ...head } = headline(rows, writing, name, needsPage);
  const count = (state) => rows.filter((row) => row.state === state).length;
  const [right, unsure, empty] = [count('right'), count('unsure'), count('none')];
  const old = !['say', 'can', 'hard'].some((part) => part in result);
  const comment =
    [result.message, result.explanation]
      .map((text) => unescaped(text).trim().replace(ANNOUNCES, '').trim())
      .find((text) => text && !COUNT_ONLY.test(text)) ?? '';
  const wrong = rows.filter((row) => row.state === 'not');
  const toPractise = writing ? rows.length > 0 || Boolean(result.hard) : wrong.length > 0;
  return {
    ...head,
    number,
    lines: [number && `${number}.`, ...head.lead].filter(Boolean),
    percent: percentOf({ state: 'ready', writing, right, of: rows.length, unsure, empty }),
    writing,
    rows,
    cards: [card('can', result.canTopic, result.can), card('more', result.hardTopic, result.hard)].filter(Boolean),
    say: lines(result.say),
    comment: old ? forChild(comment, name) : '',
    needsPage,
    actions: actionsOf({ writing, toPractise, needsPage, found: head.case }),
    practise: {
      focus: result.hardTopic
        ? [result.hardTopic, result.hard].filter(Boolean).join('. ')
        : (wrong.length ? wrong : rows).map((row) => row.question).join('; '),
      level: isHard({ right, of: right + wrong.length }) ? 'Easy' : 'Standard',
    },
    harder: [result.canTopic, result.can].filter(Boolean).join('. '),
  };
}
