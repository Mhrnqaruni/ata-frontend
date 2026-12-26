// What a homework's result shows, and when (Phase 1.71, design B6, B13, C7; api-b 9 to 11): plain functions, so that
// every case is tested. The page and its printed paper say the same.
// Area: family

import { forChild, theirs } from '../familyWords.js';
import { fileWord } from '../photo/fileWords.js';
import { isolated } from '../ui/inSentence.js';
import { isHard, percentOf } from '../work/workWords.js';
import { headOf, rightWords } from './headRules.js';
import { field, nameOf, ourField } from './segments.js';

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

// "10(b)", "12(b)(ii)": a number with its parts, however long.
const WITH_PARTS = /^\d+[a-z]?(\([a-z\d]{1,4}\)[a-z\d]{0,4})+$/i;

/**
 * What the sheet calls a question: "Question 3" and "Q3" are 3, "5)" is 5, "3a" and "3(b)" stay. A label that's a sentence
 * gives the place on the page.
 */
export function numberOf(label, index) {
  const said = String(label ?? '')
    .replace(/^\s*(question|q|number|no\.?)\s*/i, '')
    .replace(/[\s.:]+$/, '')
    .replace(/\s+(?=\()/g, '');
  const short = said.includes('(') ? said : said.replace(/[\s.):]+$/, '');
  return short && (short.length <= 4 || WITH_PARTS.test(short)) ? short : String(index + 1);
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
    photo: check.photo ?? null, // counted over all the pages
    byParent: Boolean(check.aiJudgement), // the AI's own mark, kept beside the parent's word
  }));
}

/**
 * What the child wrote and our answer, for the question's card. Where we aren't sure there's only what we read, and
 * a sentence of `writing` has a better one, not a right one.
 */
export function fieldsOf(row, name, writing = false) {
  const { state, wrote, answer, byParent } = row;
  const childs = `${isolated(name)} wrote`;
  if (writing) return [...field(childs, wrote), ...field('Better', answer, 'right')];
  if (state === 'unsure') return field('We read', wrote, state);
  const isAlone = state === 'right' && (wrote || !byParent); // the child's own is the right one
  return [...field(childs, wrote, state), ...(isAlone ? [] : ourField(row))];
}

const MOST_NAMES = 6;
// "Not right yet: 2(b), 3 and 5(a)." and "4 are not right yet.", each only when there are some.
const listed = (rows) =>
  [rows.slice(0, -1), rows.slice(-1)]
    .map((part) => part.map(({ number }) => number).join(', '))
    .filter(Boolean)
    .join(' and ');
const named = (state, rows) => (rows.length ? [`${state}: ${listed(rows)}.`] : []);
const counted = ({ length }, one, many = one) => (length ? [`${length} ${length === 1 ? one : many}`] : []);

/**
 * Which ones, each group with the word that stands on its questions. With more than six, or where two of them have the same
 * number (on two photos), only how many; and not even that of the empty ones where the `title` has said it.
 */
function whichOnes(rows, { wrong = [], empty = [], unsure = [] }, title = '') {
  const all = [...wrong, ...empty, ...unsure];
  const isName = ({ number }) => rows.filter((row) => row.number === number).length === 1;
  if (all.length <= MOST_NAMES && all.every(isName))
    return [...named('Not right yet', wrong), ...named('No answer yet', empty), ...named('We’re not sure', unsure)];
  return [
    ...counted(wrong, 'is not right yet.', 'are not right yet.'),
    ...(title ? [] : counted(empty, 'has no answer yet.', 'have no answer yet.')),
    ...counted(unsure, 'we can’t check yet.'),
  ];
}

/**
 * What came out: which of the cases it is, the title, the number that stands small under it, and the sentences below.
 * While something is open, because most of it isn't done yet or one can't be read, the title says how far it is; it never
 * hides the ones that aren't right. `needsPage`: the AI says what isn't in the photo, and that takes the place of
 * "We're not sure: 3." (D83).
 */
export function headline(rows, writing, name, needsPage = '') {
  if (writing || !rows.length) return { case: 'read', title: `We read ${theirs(name)} homework`, lead: [] };
  const [right, wrong, empty, unsure] = ['right', 'not', 'none', 'unsure'].map((state) =>
    rows.filter((row) => row.state === state)
  );
  const marks = { right: right.length, of: rows.length };
  const words = rightWords(marks);
  const start = { help: empty[0] };
  if (empty.length === rows.length)
    return { case: 'empty', title: 'No answers yet', lead: ['We can help you start.'], ...start };
  const found = wrong.length ? 'some' : unsure.length ? 'unsure' : 'almost';
  const groups = { wrong, empty, unsure: needsPage ? [] : unsure };
  if (!right.length && unsure.length) {
    const title = needsPage && !wrong.length ? ONE_MORE_PHOTO : 'We’re not sure yet';
    return { case: found, title, lead: whichOnes(rows, groups) };
  }
  if (right.length && empty.length && (!wrong.length || 2 * empty.length >= rows.length)) {
    const title = `${right.length} right, ${empty.length}\u00A0not\u00A0done\u00A0yet`;
    return { case: found, title, lead: whichOnes(rows, groups, title), ...start };
  }
  if (unsure.length) return { case: found, title: `${words.number} so far`, lead: whichOnes(rows, groups) };
  // Hard or not goes by what was answered.
  const { tone, title, number } = headOf({ right: right.length, of: right.length + wrong.length }, words);
  if (tone !== 'hard') return { case: tone === 'all' ? 'all' : 'some', title, lead: whichOnes(rows, groups) };
  const together = `That’s OK. Look at ${rows.length === 1 ? 'it' : nameOf(wrong[0])} together.`;
  return { case: 'hard', title, number, lead: [together, ...whichOnes(rows, { empty })] };
}

/** The title when a page is missing, here and where nothing at all could be made from it. */
export const ONE_MORE_PHOTO = 'We need one more photo';

// The main button; 'help' and 'practise' carry what they need in the view. Without one, asking is all there is to do.
const NEXT = { all: 'harder', almost: 'help', empty: 'help', some: 'practise', hard: 'practise', unsure: '' };

const card = (kind, topic, text) =>
  topic?.trim() || text?.trim() ? { kind, topic: topic?.trim() ?? '', text: text?.trim() ?? '' } : null;

/** Everything the page shows for a completed check. */
export function checkView({ result = {}, sourceFiles = [] }, name) {
  const rows = questionsOf(result.checks, sourceFiles).map((row) => ({ ...row, why: forChild(row.why, name) }));
  const writing = result.writing === true;
  // Only while an answer isn't sure: with the book in her hand she may have counted them all herself.
  const needsPage = rows.some(({ state }) => state === 'unsure') ? String(result.needsPage ?? '').trim() : '';
  const head = headline(rows, writing, name, needsPage);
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
    number: '',
    ...head,
    percent: percentOf({ state: 'ready', writing, right, of: rows.length, unsure, empty }),
    writing,
    rows,
    cards: [card('can', result.canTopic, result.can), card('more', result.hardTopic, result.hard)].filter(Boolean),
    say: lines(result.say),
    comment: old ? forChild(comment, name) : '',
    needsPage,
    next: writing || needsPage ? (toPractise ? 'practise' : '') : NEXT[head.case],
    practise: {
      focus: result.hardTopic
        ? [result.hardTopic, result.hard].filter(Boolean).join('. ')
        : (wrong.length ? wrong : rows).map((row) => row.question).join('; '),
      level: isHard({ right, of: right + wrong.length }) ? 'Easy' : 'Standard',
    },
    harder: [result.canTopic, result.can].filter(Boolean).join('. '),
  };
}
