// The card of a question in her message (follow-up 2, K15): the facts are frozen at the press, by the server; the words are
// those of the question's card on the page. Plain functions, tested in tests/familyCard.test.mjs.
// Area: family
//
// A card is { kind, place, number, state, question, wrote, answer, byParent, picked, unread, photo, picture }: `place` is the
// question's in the result, 0, 1, 2 …; `state` is segments.js's; `picture` is its photo, { materialId, index }, null for a PDF.

import { FORMULA } from '../../../utils/formulas.js';
import { theirs } from '../familyWords.js';
import { shown } from '../quiz/quizRules.js';
import { field, ourField } from '../result/segments.js';
import { isolated } from '../ui/inSentence.js';

const UNREAD = 'We couldn’t read this one';
const only = (label) => [{ label, text: '', is: '' }]; // a grey field with nothing but these words

/** What the child wrote and the right answer, as fields of segments.js. */
export function cardFields(card, name) {
  const { kind, state, question, wrote, answer, picked } = card;
  const child = isolated(name);
  const verb = kind === 'quiz' ? `${theirs(child)} answer` : `${child} ${picked ? 'picked' : 'wrote'}`;
  if (!state) {
    // A sentence of a piece of writing: it may stand there as the question already.
    return [...(wrote.trim() === question.trim() ? [] : field(verb, wrote)), ...field('Better', answer, 'right')];
  }
  if (state === 'unsure') {
    const read = wrote ? field(kind === 'homework' ? 'We read' : verb, wrote) : only(UNREAD);
    return [...read, ...(kind === 'homework' ? [] : ourField(card))]; // as on the page
  }
  if (!wrote && state === 'right') return ourField(card);
  if (!wrote) return [...only(card.unread ? UNREAD : `${child} hasn’t answered it yet`), ...ourField(card)];
  return [...field(verb, wrote, state), ...(state === 'right' ? [] : ourField(card))];
}

const LONG = 40; // letters, as on the page
const LINES = 3;
const LINE = 14; // letters: about what half of this card holds
const STEP = /\n+|(?:[.;]|, so|[a-z]:)\s+/gi; // a new step begins after it: "4 : 5" stays one

// How many lines of half the card a text takes, about.
const linesOf = (text) =>
  text.split('\n').reduce((sum, line) => sum + Math.max(Math.ceil(shown(line).length / LINE), 1), 0);

// The last step of a long working, '' for any other text. No step begins inside a formula.
function lastStep(text) {
  const all = text.trim();
  const isLong = shown(all).length > LONG || linesOf(all) > LINES;
  if (!isLong || !all.includes('=')) return '';
  const endOf = (one) => one.index + one[0].length;
  const formulas = [...all.matchAll(FORMULA)];
  const isInside = (at) => formulas.some((one) => one.index < at && at < endOf(one));
  const start = [...all.matchAll(STEP)].map(endOf).findLast((at) => !isInside(at));
  const step = start ? all.slice(start).trim() : '';
  return /\d/.test(step) ? step : '';
}
const bare = (text) =>
  shown(text)
    .toLowerCase()
    .replace(/\s|\.$/g, '');

/** The fields on the closed card: of a long working its last step, where the answer stands. Not when both would say the same. */
export function inShort(fields) {
  const steps = fields.map(({ text }) => lastStep(text));
  const [first, second] = fields.map(({ text }, n) => bare(steps[n] || text));
  if (first === second) return fields;
  return fields.map((one, n) => (steps[n] ? { ...one, text: `… ${steps[n]}` } : one));
}

const WIDE = 24; // letters of a line
/** Whether they stand one under the other in this card. */
export const isWide = (fields) => fields.some(({ text }) => text.split('\n').some((line) => shown(line).length > WIDE));

// Which of the homework's files its photo is. They're counted page by page, and only a picture has a small one.
function pictureOf(files, photo) {
  let pages = 0;
  const file = files.find(({ pages: its = 1 }) => {
    pages += its;
    return pages >= photo;
  });
  return file?.mime?.startsWith('image/') ? { materialId: file.materialId, index: file.index ?? 0 } : null;
}

/** The same card from a question of the page, for the moment until the server's is there. `files` are the homework's. */
export function cardFrom(row, place, { kind, writing = false, files = [] }) {
  const { number, state, question, wrote = '', answer = '', photo } = row;
  return {
    kind,
    place,
    number: String(number),
    state: writing ? '' : state,
    question,
    wrote,
    answer,
    byParent: Boolean(row.byParent),
    picked: Boolean(row.picked),
    unread: Boolean(row.unread),
    photo: photo ?? null,
    picture: photo ? pictureOf(files, photo) : null,
  };
}
